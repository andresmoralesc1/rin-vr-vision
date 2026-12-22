export type CompareCardOptions = {
  glCanvas: HTMLCanvasElement;
  bgSource: HTMLVideoElement | HTMLImageElement | null;
  occlusionCanvas?: HTMLCanvasElement | null;
  contain: boolean;
  canvasFilter?: string;
  splitPercent?: number;
  vehicleLabel?: string;
  titleLine: string;
  subtitleLine: string;
  priceLabel: string;
};

/**
 * Renders a crisp high-resolution split Antes / Después comparison PNG ready
 * for WhatsApp, Instagram Stories, or sharing to a wheel shop.
 */
export function buildComparisonCardCanvas(opts: CompareCardOptions): HTMLCanvasElement | null {
  const {
    glCanvas,
    bgSource,
    occlusionCanvas,
    contain,
    canvasFilter = 'none',
    splitPercent = 50,
    vehicleLabel,
    titleLine,
    subtitleLine,
    priceLabel,
  } = opts;

  const width = Math.max(640, glCanvas.width || 1280);
  const height = Math.max(400, glCanvas.height || 720);
  const out = document.createElement('canvas');
  out.width = width;
  out.height = height;
  const ctx = out.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#09090B';
  ctx.fillRect(0, 0, width, height);

  // 1. Original background (Antes)
  if (bgSource) {
    const sw = bgSource instanceof HTMLVideoElement ? bgSource.videoWidth : bgSource.naturalWidth;
    const sh = bgSource instanceof HTMLVideoElement ? bgSource.videoHeight : bgSource.naturalHeight;
    if (sw > 0 && sh > 0) {
      const scale = contain ? Math.min(width / sw, height / sh) : Math.max(width / sw, height / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.save();
      if (canvasFilter !== 'none') ctx.filter = canvasFilter;
      ctx.drawImage(bgSource, (width - dw) / 2, (height - dh) / 2, dw, dh);
      ctx.restore();
    }
  }

  // 2. Right half clipped with 3D wheels + real fender occlusion (Después)
  const cutX = Math.max(width * 0.12, Math.min(width * 0.88, (splitPercent / 100) * width));
  ctx.save();
  ctx.beginPath();
  ctx.rect(cutX, 0, width - cutX, height);
  ctx.clip();
  ctx.drawImage(glCanvas, 0, 0, width, height);
  if (occlusionCanvas && occlusionCanvas.width > 0 && occlusionCanvas.height > 0) {
    ctx.drawImage(occlusionCanvas, 0, 0, width, height);
  }
  ctx.restore();

  // 3. Sharp vertical divider line with center emblem dot
  ctx.fillStyle = 'rgba(255,255,255,0.95)';
  ctx.fillRect(cutX - 2, 0, 4, height);
  ctx.beginPath();
  ctx.arc(cutX, height * 0.46, Math.max(12, Math.round(height * 0.018)), 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(9,9,11,0.88)';
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = '#FFFFFF';
  ctx.stroke();

  // 4. Crisp top labels ("Antes" / "Después" + optional vehicle badge)
  const badgeFont = Math.max(13, Math.round(height * 0.021));
  const pad = Math.max(18, Math.round(width * 0.024));
  const pillH = Math.round(badgeFont * 1.95);
  ctx.font = `700 ${badgeFont}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';

  const drawPill = (x: number, y: number, text: string, bg: string, fg: string) => {
    const tw = ctx.measureText(text).width;
    const pw = tw + badgeFont * 1.5;
    const r = pillH / 2;
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.roundRect(x, y, pw, pillH, r);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.fillText(text, x + badgeFont * 0.75, y + pillH / 2 + 0.5);
    return pw;
  };

  drawPill(pad, pad, 'ANTES', 'rgba(0,0,0,0.72)', '#FFFFFF');
  const afterLabel = 'DESPUÉS';
  const afterW = ctx.measureText(afterLabel).width + badgeFont * 1.5;
  drawPill(width - afterW - pad, pad, afterLabel, '#FFFFFF', '#09090B');

  if (vehicleLabel) {
    const vText = vehicleLabel.toUpperCase();
    const vFont = Math.max(11, Math.round(badgeFont * 0.85));
    ctx.font = `600 ${vFont}px system-ui, -apple-system, sans-serif`;
    const vw = ctx.measureText(vText).width + vFont * 1.5;
    drawPill((width - vw) / 2, pad, vText, 'rgba(0,0,0,0.62)', '#E4E4E7');
  }

  // 5. Sleek studio footer card
  const barH = Math.max(76, Math.min(126, Math.round(height * 0.125)));
  const yTop = height - barH;
  const grad = ctx.createLinearGradient(0, yTop - 32, 0, height);
  grad.addColorStop(0, 'rgba(9,9,11,0)');
  grad.addColorStop(0.32, 'rgba(9,9,11,0.9)');
  grad.addColorStop(1, 'rgba(9,9,11,0.98)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, yTop - 32, width, barH + 32);

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(pad, yTop + barH * 0.25, 3, barH * 0.5);

  const titleSize = Math.max(16, Math.round(barH * 0.25));
  const subSize = Math.max(12, Math.round(barH * 0.16));

  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
  ctx.textBaseline = 'middle';
  ctx.fillText(titleLine, pad + 16, yTop + barH * 0.39);

  ctx.fillStyle = '#A1A1AA';
  ctx.font = `500 ${subSize}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(subtitleLine, pad + 16, yTop + barH * 0.67);

  ctx.textAlign = 'right';
  ctx.fillStyle = '#FFFFFF';
  ctx.font = `700 ${Math.max(13, Math.round(barH * 0.19))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText(priceLabel, width - pad, yTop + barH * 0.41);
  ctx.fillStyle = '#A1A1AA';
  ctx.font = `600 ${Math.max(10, Math.round(barH * 0.14))}px system-ui, -apple-system, sans-serif`;
  ctx.fillText('RIN VR VISION', width - pad, yTop + barH * 0.67);
  ctx.textAlign = 'left';

  return out;
}
