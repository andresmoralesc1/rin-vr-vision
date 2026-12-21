/**
 * Browser-only short video reel exporter built on MediaRecorder + offscreen Canvas.
 * Composites the live camera/photo/demo background, animated Antes/Después wipe,
 * live 3D WebGL rim canvas, and a sleek bottom spec bar into a shareable clip.
 */

export type ReelSpecMeta = {
  title: string;
  subtitle: string;
  showSpecCard: boolean;
};

export function isReelRecordingSupported(): boolean {
  if (typeof window === 'undefined' || typeof MediaRecorder === 'undefined') return false;
  const testCanvas = document.createElement('canvas');
  return typeof testCanvas.captureStream === 'function';
}

function pickSupportedMimeType(): string {
  const candidates = [
    'video/webm;codecs=vp9',
    'video/webm;codecs=vp8',
    'video/webm',
    'video/mp4',
  ];
  for (const mime of candidates) {
    try {
      if (MediaRecorder.isTypeSupported(mime)) return mime;
    } catch {
      // Ignore probe error.
    }
  }
  return '';
}

export type ReelRecorderHandle = {
  stop: () => void;
};

export function recordComparisonReel(opts: {
  glCanvas: HTMLCanvasElement;
  bgSource: HTMLVideoElement | HTMLImageElement | null;
  contain: boolean;
  canvasFilter?: string;
  spec: ReelSpecMeta;
  durationMs?: number;
  onComplete: (blob: Blob, extension: string) => void;
  onError: (message: string) => void;
}): ReelRecorderHandle {
  const durationMs = opts.durationMs ?? 4500;
  // Cap output width at 1280px so mobile encoders stay smooth & fast.
  const srcW = opts.glCanvas.width || window.innerWidth;
  const srcH = opts.glCanvas.height || window.innerHeight;
  const scaleOut = Math.min(1, 1280 / Math.max(1, srcW));
  const width = Math.max(320, Math.round((srcW * scaleOut) / 2) * 2);
  const height = Math.max(240, Math.round((srcH * scaleOut) / 2) * 2);

  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) {
    opts.onError('No se pudo inicializar el lienzo de video');
    return { stop: () => {} };
  }

  let stream: MediaStream;
  let recorder: MediaRecorder;
  const mimeType = pickSupportedMimeType();

  try {
    stream = out.captureStream(30);
    recorder = mimeType
      ? new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 3_500_000 })
      : new MediaRecorder(stream);
  } catch {
    opts.onError('Tu navegador no permite grabar video aquí');
    return { stop: () => {} };
  }

  const chunks: BlobPart[] = [];
  let rafId = 0;
  let stopped = false;
  const startTime = performance.now();

  recorder.ondataavailable = (ev) => {
    if (ev.data && ev.data.size > 0) chunks.push(ev.data);
  };

  recorder.onerror = () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    stream.getTracks().forEach((t) => t.stop());
    opts.onError('Falló la grabación del video');
  };

  recorder.onstop = () => {
    stopped = true;
    cancelAnimationFrame(rafId);
    stream.getTracks().forEach((t) => t.stop());
    const finalMime = recorder.mimeType || mimeType || 'video/webm';
    const ext = finalMime.includes('mp4') ? 'mp4' : 'webm';
    const blob = new Blob(chunks, { type: finalMime });
    if (blob.size > 0) {
      opts.onComplete(blob, ext);
    } else {
      opts.onError('No se grabaron cuadros de video');
    }
  };

  const drawFrame = (now: number) => {
    if (stopped) return;
    const elapsed = now - startTime;
    const t = Math.min(1, elapsed / durationMs);

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, width, height);

    // Draw background photo/video
    const bg = opts.bgSource;
    if (bg) {
      const sw = bg instanceof HTMLVideoElement ? bg.videoWidth : bg.naturalWidth;
      const sh = bg instanceof HTMLVideoElement ? bg.videoHeight : bg.naturalHeight;
      const ready = bg instanceof HTMLVideoElement ? bg.readyState >= 2 : bg.complete;
      if (ready && sw > 0 && sh > 0) {
        const s = opts.contain
          ? Math.min(width / sw, height / sh)
          : Math.max(width / sw, height / sh);
        const dw = sw * s;
        const dh = sh * s;
        ctx.save();
        if (opts.canvasFilter && opts.canvasFilter !== 'none') {
          ctx.filter = opts.canvasFilter;
        }
        ctx.drawImage(bg, (width - dw) / 2, (height - dh) / 2, dw, dh);
        ctx.restore();
      }
    }

    // Smooth cinematic Antes -> Después wipe across the first 40%, hold After until 85%, settle at 100%
    let cutFrac = 0;
    if (t < 0.12) {
      cutFrac = 1; // Brief "Antes" opening shot
    } else if (t < 0.42) {
      const p = (t - 0.12) / 0.3;
      const eased = 1 - Math.pow(1 - p, 3);
      cutFrac = 1 - eased;
    } else {
      cutFrac = 0;
    }

    const cutX = cutFrac * width;
    if (cutX < width - 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(cutX, 0, width - cutX, height);
      ctx.clip();
      ctx.drawImage(opts.glCanvas, 0, 0, width, height);
      ctx.restore();
    }

    // Clean vertical divider during sweep
    if (cutFrac > 0.01 && cutFrac < 0.99) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(cutX - 1.5, 0, 3, height);
    }

    // Subtle spec footer overlay
    if (opts.spec.showSpecCard) {
      const barH = Math.max(54, Math.min(92, Math.round(height * 0.1)));
      const padX = Math.max(16, Math.round(width * 0.03));
      const yTop = height - barH;
      const grad = ctx.createLinearGradient(0, yTop - 20, 0, height);
      grad.addColorStop(0, 'rgba(10,10,12,0)');
      grad.addColorStop(0.32, 'rgba(10,10,12,0.88)');
      grad.addColorStop(1, 'rgba(10,10,12,0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, yTop - 20, width, barH + 20);

      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(padX, yTop + barH * 0.24, 3, barH * 0.52);

      const titleSize = Math.max(13, Math.round(barH * 0.26));
      const subSize = Math.max(10, Math.round(barH * 0.18));
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(opts.spec.title, padX + 14, yTop + barH * 0.39);
      ctx.fillStyle = '#A1A1AA';
      ctx.font = `500 ${subSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(opts.spec.subtitle, padX + 14, yTop + barH * 0.67);
    }

    if (elapsed >= durationMs) {
      if (recorder.state !== 'inactive') recorder.stop();
      return;
    }
    rafId = requestAnimationFrame(drawFrame);
  };

  recorder.start(120);
  rafId = requestAnimationFrame(drawFrame);

  return {
    stop: () => {
      if (recorder.state !== 'inactive') recorder.stop();
    },
  };
}
