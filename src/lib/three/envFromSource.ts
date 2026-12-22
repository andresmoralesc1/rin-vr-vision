import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import type { SceneLightEstimate } from './lightSampler';

/**
 * Synthesizes an adaptive 512×256 equirectangular HDRI-style reflection map
 * directly from the active car photo/video frame (sky, horizon, asphalt tints,
 * key-light direction, and contrast). Adds crisp automotive showroom light strips,
 * architectural pillar reflections, and warm/cool fill lobes so chrome, brushed
 * alloys, and clearcoat candy finishes look grounded with zero external HDRIs.
 */
export function buildEquirectEnvCanvas(light: SceneLightEstimate): HTMLCanvasElement {
  const w = 512;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // 1. Vertical sky -> horizon -> asphalt base gradient derived from photo pixels
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, light.skyHex);
  baseGrad.addColorStop(0.36, light.skyHex);
  baseGrad.addColorStop(0.49, light.horizonHex);
  baseGrad.addColorStop(0.55, light.groundHex);
  baseGrad.addColorStop(1.0, '#07080a');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // 2. Dark horizon silhouette band (gives curved spokes realistic light/dark contrast)
  const horBand = ctx.createLinearGradient(0, h * 0.42, 0, h * 0.58);
  horBand.addColorStop(0, 'rgba(0,0,0,0)');
  horBand.addColorStop(0.48, 'rgba(6,8,12,0.58)');
  horBand.addColorStop(0.75, 'rgba(10,12,18,0.42)');
  horBand.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = horBand;
  ctx.fillRect(0, h * 0.42, w, h * 0.16);

  // 3. Bright horizon rim bounce just above the ground line
  ctx.fillStyle = 'rgba(240,245,255,0.16)';
  ctx.fillRect(0, h * 0.495, w, 3);

  // 4. Primary directional overhead softbox shifted toward detected key light
  const keyShift = Math.max(-0.26, Math.min(0.26, light.keyLightPos[0] / 22));
  const moodBoost =
    light.sceneMood === 'sol' ? 0.14 : light.sceneMood === 'garaje' ? -0.08 : light.sceneMood === 'atardecer' ? 0.06 : 0;
  const softboxAlpha = Math.max(0.42, Math.min(0.96, 0.56 * light.contrast + 0.12 + moodBoost));

  const mainRgb =
    light.colorTemp === 'warm'
      ? '255,244,224'
      : light.colorTemp === 'cool'
        ? '226,240,255'
        : '248,250,255';

  const mainStrip = ctx.createRadialGradient(
    w * (0.5 + keyShift),
    h * 0.21,
    8,
    w * (0.5 + keyShift),
    h * 0.21,
    w * (light.sceneMood === 'sol' ? 0.22 : 0.3),
  );
  mainStrip.addColorStop(0, `rgba(${mainRgb},${softboxAlpha.toFixed(2)})`);
  mainStrip.addColorStop(0.42, `rgba(${mainRgb},${(softboxAlpha * 0.56).toFixed(2)})`);
  mainStrip.addColorStop(1, `rgba(${mainRgb},0)`);
  ctx.fillStyle = mainStrip;
  ctx.fillRect(0, 0, w, h * 0.5);

  // 5. Twin razor-sharp showroom LED strips (brighter in garage/showroom, softer in overcast)
  const stripY1 = h * 0.12;
  const stripY2 = h * 0.24;
  const ledFactor = light.sceneMood === 'garaje' ? 0.94 : light.sceneMood === 'nublado' ? 0.58 : 0.84;
  ctx.save();
  ctx.fillStyle = `rgba(${mainRgb},${Math.min(0.96, softboxAlpha * ledFactor).toFixed(2)})`;
  ctx.fillRect(w * (0.12 + keyShift * 0.35), stripY1, w * 0.76, light.sceneMood === 'sol' ? 6 : 4);
  ctx.fillStyle = `rgba(${light.colorTemp === 'warm' ? '255,232,196' : '228,241,255'},${Math.min(0.88, softboxAlpha * ledFactor * 0.78).toFixed(2)})`;
  ctx.fillRect(w * (0.18 + keyShift * 0.28), stripY2, w * 0.64, 4);
  ctx.restore();

  // 6. Vertical studio pillar specular highlights for radial spoke bevels
  for (const px of [0.18, 0.82]) {
    const pillar = ctx.createLinearGradient(w * (px - 0.03), 0, w * (px + 0.03), 0);
    pillar.addColorStop(0, `rgba(${mainRgb},0)`);
    pillar.addColorStop(0.5, `rgba(${mainRgb},${light.sceneMood === 'sol' ? '0.34' : '0.24'})`);
    pillar.addColorStop(1, `rgba(${mainRgb},0)`);
    ctx.fillStyle = pillar;
    ctx.fillRect(w * (px - 0.03), h * 0.16, w * 0.06, h * 0.34);
  }

  // 7. Key lobe tinted by real scene warmth + cool opposite fill bounce
  const keyWarm = light.warmth >= 0 ? '255,244,218' : '232,243,255';
  const keyCore = ctx.createRadialGradient(
    w * (0.5 + keyShift * 1.15),
    h * (light.sceneMood === 'atardecer' ? 0.39 : 0.32),
    4,
    w * (0.5 + keyShift * 1.15),
    h * (light.sceneMood === 'atardecer' ? 0.39 : 0.32),
    w * (light.sceneMood === 'sol' ? 0.12 : 0.16),
  );
  keyCore.addColorStop(0, `rgba(${keyWarm},${light.sceneMood === 'sol' ? '0.92' : '0.78'})`);
  keyCore.addColorStop(0.45, `rgba(${keyWarm},0.28)`);
  keyCore.addColorStop(1, `rgba(${keyWarm},0)`);
  ctx.fillStyle = keyCore;
  ctx.fillRect(0, h * 0.12, w, h * 0.42);

  const oppTint = light.colorTemp === 'warm' ? '186,214,255' : light.colorTemp === 'cool' ? '220,234,255' : '196,220,255';
  const coolSide = ctx.createRadialGradient(
    w * (0.5 - keyShift * 1.1),
    h * 0.34,
    4,
    w * (0.5 - keyShift * 1.1),
    h * 0.34,
    w * 0.22,
  );
  coolSide.addColorStop(0, `rgba(${oppTint},0.5)`);
  coolSide.addColorStop(1, `rgba(${oppTint},0)`);
  ctx.fillStyle = coolSide;
  ctx.fillRect(0, 0, w, h * 0.56);

  // 8. Subtle lower floor bounce strip tinted by ground warmth
  const floorTint = light.colorTemp === 'warm' ? '185,170,152' : '160,175,195';
  const floorBounce = ctx.createLinearGradient(0, h * 0.56, 0, h * 0.78);
  floorBounce.addColorStop(0, `rgba(${floorTint},0.16)`);
  floorBounce.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = floorBounce;
  ctx.fillRect(w * 0.15, h * 0.56, w * 0.7, h * 0.22);

  return canvas;
}

export function createEquirectEnvTexture(light: SceneLightEstimate): CanvasTexture {
  const canvas = buildEquirectEnvCanvas(light);
  const texture = new CanvasTexture(canvas);
  texture.mapping = EquirectangularReflectionMapping;
  texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}
