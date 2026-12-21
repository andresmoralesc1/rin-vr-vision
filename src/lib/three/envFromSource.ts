import { CanvasTexture, EquirectangularReflectionMapping, SRGBColorSpace } from 'three';
import type { SceneLightEstimate } from './lightSampler';

/**
 * Synthesizes a procedural 256×128 equirectangular reflection texture directly
 * from the active car photo's sky / horizon / asphalt colors, combined with
 * soft automotive showroom highlight strips oriented toward the detected key light.
 * Zero external HDRI downloads, zero APIs, runs locally in milliseconds.
 */
export function buildEquirectEnvCanvas(light: SceneLightEstimate): HTMLCanvasElement {
  const w = 256;
  const h = 128;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) return canvas;

  // Vertical sky -> horizon -> asphalt base gradient derived directly from photo pixels
  const baseGrad = ctx.createLinearGradient(0, 0, 0, h);
  baseGrad.addColorStop(0.0, light.skyHex);
  baseGrad.addColorStop(0.42, light.skyHex);
  baseGrad.addColorStop(0.5, light.horizonHex);
  baseGrad.addColorStop(0.56, light.groundHex);
  baseGrad.addColorStop(1.0, '#09090b');
  ctx.fillStyle = baseGrad;
  ctx.fillRect(0, 0, w, h);

  // Subtle dark horizon occlusion band mimics realistic building/curb reflections
  const horBand = ctx.createLinearGradient(0, h * 0.44, 0, h * 0.57);
  horBand.addColorStop(0, 'rgba(0,0,0,0)');
  horBand.addColorStop(0.5, 'rgba(10,12,16,0.42)');
  horBand.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = horBand;
  ctx.fillRect(0, h * 0.44, w, h * 0.13);

  // Elongated overhead showroom softbox strip shifted smoothly by scene light direction
  const keyShift = Math.max(-0.28, Math.min(0.28, light.keyLightPos[0] / 22));
  const softboxAlpha = Math.max(0.45, Math.min(0.92, 0.52 * light.contrast + 0.12));

  const mainStrip = ctx.createRadialGradient(
    w * (0.5 + keyShift),
    h * 0.2,
    4,
    w * (0.5 + keyShift),
    h * 0.2,
    w * 0.28,
  );
  mainStrip.addColorStop(0, `rgba(255,255,255,${softboxAlpha.toFixed(2)})`);
  mainStrip.addColorStop(0.45, `rgba(245,248,255,${(softboxAlpha * 0.55).toFixed(2)})`);
  mainStrip.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = mainStrip;
  ctx.fillRect(0, 0, w, h * 0.52);

  // Crisp secondary linear specular strip for curved chrome & concave spokes
  ctx.fillStyle = `rgba(255,252,245,${(softboxAlpha * 0.65).toFixed(2)})`;
  ctx.fillRect(w * (0.28 + keyShift * 0.5), h * 0.12, w * 0.44, 5);

  // Cool opposite fill bounce panel
  const coolSide = ctx.createRadialGradient(
    w * (0.5 - keyShift * 1.1),
    h * 0.34,
    2,
    w * (0.5 - keyShift * 1.1),
    h * 0.34,
    w * 0.22,
  );
  coolSide.addColorStop(0, 'rgba(205,224,255,0.48)');
  coolSide.addColorStop(1, 'rgba(205,224,255,0)');
  ctx.fillStyle = coolSide;
  ctx.fillRect(0, 0, w, h * 0.56);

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
