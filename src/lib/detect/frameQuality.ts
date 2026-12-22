export type FrameQualityIssue = 'dark' | 'overexposed' | 'tilted' | null;

export type FrameQualityStatus = {
  avgLuma: number;
  issue: FrameQualityIssue;
  hint: string | null;
};

/**
 * Classifies quick frame exposure & optional device roll tilt into a single
 * non-intrusive coaching hint for better first-try AI/AR wheel locks.
 */
export function evaluateFrameQuality(avgLuma: number, tiltDeg = 0): FrameQualityStatus {
  const safeLuma = Math.max(0, Math.min(1, avgLuma));
  if (safeLuma < 0.22) {
    return { avgLuma: safeLuma, issue: 'dark', hint: 'Poca luz · busca un sitio iluminado' };
  }
  if (safeLuma > 0.86) {
    return { avgLuma: safeLuma, issue: 'overexposed', hint: 'Mucha contraluz · muévete un poco' };
  }
  if (Math.abs(tiltDeg) > 12) {
    return { avgLuma: safeLuma, issue: 'tilted', hint: 'Endereza el teléfono' };
  }
  return { avgLuma: safeLuma, issue: null, hint: null };
}

/**
 * Fast 24×16 luminance sampler for active camera `<video>` frames.
 */
export function sampleVideoLuminance(video: HTMLVideoElement | null): number | null {
  if (!video || typeof document === 'undefined' || video.readyState < 2 || video.videoWidth <= 0) {
    return null;
  }
  const w = 24;
  const h = 16;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  try {
    ctx.drawImage(video, 0, 0, w, h);
    const { data } = ctx.getImageData(0, 0, w, h);
    let sum = 0;
    const count = data.length / 4;
    for (let i = 0; i < data.length; i += 4) {
      sum += (0.2126 * (data[i] ?? 0) + 0.7152 * (data[i + 1] ?? 0) + 0.0722 * (data[i + 2] ?? 0)) / 255;
    }
    return count > 0 ? sum / count : null;
  } catch {
    return null;
  }
}
