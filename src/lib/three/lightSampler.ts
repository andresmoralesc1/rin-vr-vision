/**
 * Samples average brightness, directional light angle, horizon/sky/ground tints,
 * and scene contrast directly from the active video frame or car image so 3D
 * rim lighting physically adapts to daylight, sunset, side-lit, or garage scenes.
 */
export type SceneColorTemp = 'warm' | 'neutral' | 'cool';
export type SceneMood = 'sol' | 'nublado' | 'atardecer' | 'garaje';

export type SceneLightEstimate = {
  /** Normalized luminance multiplier roughly in [0.65, 1.55]. */
  intensity: number;
  /** CSS hex tint matching the scene's ambient color cast. */
  tintHex: string;
  /** Average upper-frame color (sky / ceiling softbox) for hemisphere & envMap tint. */
  skyHex: string;
  /** Average mid-frame horizon color (walls / surroundings) for reflections. */
  horizonHex: string;
  /** Average lower-frame color (asphalt / studio floor) for bounce light tint. */
  groundHex: string;
  /** Rough scene warmth indicator for environment intensity scaling. */
  envIntensity: number;
  /** Estimated 3D key-light position matching left/right/top light balance in photo. */
  keyLightPos: readonly [number, number, number];
  /** Relative contrast score roughly in [0.7, 1.4]. */
  contrast: number;
  /** Color temperature bias (-1 = cool blue, 0 = neutral, +1 = warm amber). */
  warmth: number;
  /** Coarse color temperature bucket used for adaptive metallic specular tints. */
  colorTemp: SceneColorTemp;
  /** Detected lighting environment mood for UI hint & reflection tuning. */
  sceneMood: SceneMood;
};

export const DEFAULT_LIGHT_ESTIMATE: SceneLightEstimate = {
  intensity: 1.0,
  tintHex: '#e2e8f0',
  skyHex: '#e5e7eb',
  horizonHex: '#71717a',
  groundHex: '#18181b',
  envIntensity: 1.0,
  keyLightPos: [4.2, 5.4, 4.8],
  contrast: 1.0,
  warmth: 0,
  colorTemp: 'neutral',
  sceneMood: 'nublado',
};

function toHex(n: number): string {
  return Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0');
}

function rgbToHex(r: number, g: number, b: number): string {
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
}

export function estimateLightFromSource(
  source: HTMLVideoElement | HTMLImageElement | null,
): SceneLightEstimate {
  if (!source || typeof document === 'undefined') return DEFAULT_LIGHT_ESTIMATE;

  const isVideo = source instanceof HTMLVideoElement;
  const sw = isVideo ? source.videoWidth : source.naturalWidth;
  const sh = isVideo ? source.videoHeight : source.naturalHeight;
  if (!sw || !sh) return DEFAULT_LIGHT_ESTIMATE;

  const sampleSize = 24;
  const canvas = document.createElement('canvas');
  canvas.width = sampleSize;
  canvas.height = sampleSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) return DEFAULT_LIGHT_ESTIMATE;

  try {
    ctx.drawImage(source, 0, 0, sampleSize, sampleSize);
    const { data } = ctx.getImageData(0, 0, sampleSize, sampleSize);
    let rSum = 0;
    let gSum = 0;
    let bSum = 0;
    let lumaSum = 0;
    let lumaSqSum = 0;

    let skyR = 0;
    let skyG = 0;
    let skyB = 0;
    let skyN = 0;
    let horR = 0;
    let horG = 0;
    let horB = 0;
    let horN = 0;
    let gndR = 0;
    let gndG = 0;
    let gndB = 0;
    let gndN = 0;

    let leftLuma = 0;
    let rightLuma = 0;
    let halfCount = 0;

    const topCut = Math.floor(sampleSize / 3);
    const botCut = Math.floor((sampleSize * 2) / 3);
    const midX = Math.floor(sampleSize / 2);
    const pixels = data.length / 4;

    for (let y = 0; y < sampleSize; y++) {
      for (let x = 0; x < sampleSize; x++) {
        const i = (y * sampleSize + x) * 4;
        const r = data[i] ?? 0;
        const g = data[i + 1] ?? 0;
        const b = data[i + 2] ?? 0;
        const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;

        rSum += r;
        gSum += g;
        bSum += b;
        lumaSum += lum;
        lumaSqSum += lum * lum;

        if (y < botCut) {
          if (x < midX) leftLuma += lum;
          else rightLuma += lum;
          halfCount += 1;
        }

        if (y < topCut) {
          skyR += r;
          skyG += g;
          skyB += b;
          skyN += 1;
        } else if (y < botCut) {
          horR += r;
          horG += g;
          horB += b;
          horN += 1;
        } else {
          gndR += r;
          gndG += g;
          gndB += b;
          gndN += 1;
        }
      }
    }

    const rAvg = rSum / pixels;
    const gAvg = gSum / pixels;
    const bAvg = bSum / pixels;
    const luma = lumaSum / pixels;
    const variance = Math.max(0, lumaSqSum / pixels - luma * luma);
    const stdDev = Math.sqrt(variance);

    // Derive horizontal key-light direction from left vs right upper-scene luminance
    const avgLeft = halfCount > 0 ? leftLuma / (halfCount / 2) : luma;
    const avgRight = halfCount > 0 ? rightLuma / (halfCount / 2) : luma;
    const bias = Math.max(-1, Math.min(1, (avgRight - avgLeft) * 3.8));
    const keyX = Number((bias * 5.2 + (bias >= 0 ? 1.2 : -1.2)).toFixed(2));
    const skyLum = skyN > 0 ? (0.2126 * (skyR / skyN) + 0.7152 * (skyG / skyN) + 0.0722 * (skyB / skyN)) / 255 : luma;
    const keyY = Number((3.6 + skyLum * 3.0).toFixed(2));

    // Gently blend average scene tint toward neutral white so rims stay true-to-color
    const blend = 0.35;
    const tr = 232 * (1 - blend) + rAvg * blend;
    const tg = 236 * (1 - blend) + gAvg * blend;
    const tb = 242 * (1 - blend) + bAvg * blend;

    const sBlend = 0.55;
    const sr = 228 * (1 - sBlend) + (skyN ? skyR / skyN : rAvg) * sBlend;
    const sg = 234 * (1 - sBlend) + (skyN ? skyG / skyN : gAvg) * sBlend;
    const sb = 244 * (1 - sBlend) + (skyN ? skyB / skyN : bAvg) * sBlend;

    const hBlend = 0.75;
    const hr = 115 * (1 - hBlend) + (horN ? horR / horN : rAvg) * hBlend;
    const hg = 118 * (1 - hBlend) + (horN ? horG / horN : gAvg) * hBlend;
    const hb = 124 * (1 - hBlend) + (horN ? horB / horN : bAvg) * hBlend;

    const gBlend = 0.6;
    const gr = 28 * (1 - gBlend) + (gndN ? gndR / gndN : rAvg * 0.4) * gBlend;
    const gg = 30 * (1 - gBlend) + (gndN ? gndG / gndN : gAvg * 0.4) * gBlend;
    const gb = 34 * (1 - gBlend) + (gndN ? gndB / gndN : bAvg * 0.4) * gBlend;

    const contrast = Math.max(0.75, Math.min(1.38, 0.8 + stdDev * 1.6));
    const intensity = Math.max(0.65, Math.min(1.55, 0.7 + luma * 0.95));
    const envIntensity = Math.max(0.62, Math.min(1.48, 0.68 + luma * 0.88));

    // Normalized red-vs-blue temperature bias for realistic metallic reflection warmth
    const rbDenom = Math.max(30, rAvg + bAvg);
    const warmth = Math.max(-1, Math.min(1, Number((((rAvg - bAvg) / rbDenom) * 3.1).toFixed(2))));
    const colorTemp: SceneColorTemp =
      warmth > 0.18 ? 'warm' : warmth < -0.16 ? 'cool' : 'neutral';

    let sceneMood: SceneMood = 'nublado';
    if (luma < 0.34) sceneMood = 'garaje';
    else if (warmth > 0.24 && luma < 0.68) sceneMood = 'atardecer';
    else if (contrast >= 1.06 && luma >= 0.48) sceneMood = 'sol';

    return {
      intensity,
      tintHex: rgbToHex(tr, tg, tb),
      skyHex: rgbToHex(sr, sg, sb),
      horizonHex: rgbToHex(hr, hg, hb),
      groundHex: rgbToHex(gr, gg, gb),
      envIntensity,
      keyLightPos: [keyX, keyY, 4.8],
      contrast,
      warmth,
      colorTemp,
      sceneMood,
    };
  } catch {
    return DEFAULT_LIGHT_ESTIMATE;
  }
}
