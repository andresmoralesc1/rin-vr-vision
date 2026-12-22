import { RIM_SIZE_SCALE_MAP } from '@/lib/detect/wheelGeometry';
import type { Calibration } from '@/lib/calibration/reducer';

export type ScreenWheelCircle = {
  cx: number;
  cy: number;
  rx: number;
  ry: number;
};

const CAMERA_Z = 3.6;
const CAMERA_FOV_DEG = 44;
const CAMERA_VP_HEIGHT = 2 * CAMERA_Z * Math.tan((CAMERA_FOV_DEG * Math.PI) / 360);
const BASE_TIRE_RADIUS_WORLD = (1.966 * 0.85) / 2;

/**
 * Projects active Three.js calibration state into exact viewport pixel wheel
 * circles using the exact same camera parameters as `RimViewer`.
 */
export function projectCalibrationWheelsToViewport(
  calibration: Pick<
    Calibration,
    'x' | 'y' | 'scale' | 'rimSize' | 'wheelSpacing' | 'dualMode' | 'roll' | 'yaw' | 'rearScale' | 'dropMm'
  >,
  viewWidth: number,
  viewHeight: number,
): ScreenWheelCircle[] {
  if (viewWidth <= 0 || viewHeight <= 0) return [];
  const vpHeight = CAMERA_VP_HEIGHT;
  const vpWidth = vpHeight * (viewWidth / viewHeight);
  const pxPerUnit = viewHeight / vpHeight;

  const dropOffsetY = -(calibration.dropMm / 40) * 0.085;
  const rigX = calibration.x * (vpWidth / 2);
  const rigY = -calibration.y * (vpHeight / 2) + dropOffsetY;

  const sizeMult = RIM_SIZE_SCALE_MAP[calibration.rimSize] ?? 1.0;
  const baseScale = calibration.scale * 0.85 * sizeMult;
  const rearMult = Math.max(0.65, Math.min(1.3, calibration.rearScale));
  const halfSpan = (calibration.wheelSpacing * vpWidth) / 2;
  const rotZ = (calibration.roll * Math.PI) / 180;
  const slopeY = calibration.dualMode ? Math.tan(rotZ) * halfSpan : 0;

  const yawCos = Math.max(0.45, Math.cos((calibration.yaw * Math.PI) / 180));
  const toScreen = (wx: number, wy: number, s: number): ScreenWheelCircle => {
    const ry = BASE_TIRE_RADIUS_WORLD * s * pxPerUnit;
    return {
      cx: viewWidth / 2 + wx * pxPerUnit,
      cy: viewHeight / 2 - wy * pxPerUnit,
      rx: ry * yawCos,
      ry,
    };
  };

  if (!calibration.dualMode) {
    return [toScreen(rigX, rigY, baseScale)];
  }
  return [
    toScreen(rigX - halfSpan, rigY - slopeY, baseScale),
    toScreen(rigX + halfSpan, rigY + slopeY, baseScale * rearMult),
  ];
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

function lum(data: Uint8ClampedArray, idx: number): number {
  return 0.2126 * (data[idx] ?? 0) + 0.7152 * (data[idx + 1] ?? 0) + 0.0722 * (data[idx + 2] ?? 0);
}

/**
 * Pure radial lip detector usable both in browser canvases and unit tests.
 * For each angle along the upper wheel arch (default -158° to -22°), finds
 * the radius ratio (0.80..1.18) where the dark wheel-well transitions to the
 * painted body panel above it.
 */
export function estimateFenderArchRatios(
  imageData: ImageData,
  wheel: ScreenWheelCircle,
  rayCount = 29,
): number[] {
  const { width, height, data } = imageData;
  const ratios: number[] = [];
  const startAngle = (-158 * Math.PI) / 180;
  const endAngle = (-22 * Math.PI) / 180;

  const sampleRgb = (x: number, y: number): [number, number, number] => {
    const px = clamp(Math.round(x), 0, width - 1);
    const py = clamp(Math.round(y), 0, height - 1);
    const idx = (py * width + px) * 4;
    return [data[idx] ?? 0, data[idx + 1] ?? 0, data[idx + 2] ?? 0];
  };

  const sampleLuma = (x: number, y: number): number => {
    const px = clamp(Math.round(x), 0, width - 1);
    const py = clamp(Math.round(y), 0, height - 1);
    return lum(data, (py * width + px) * 4);
  };

  for (let i = 0; i < rayCount; i++) {
    const t = rayCount > 1 ? i / (rayCount - 1) : 0.5;
    const angle = startAngle + (endAngle - startAngle) * t;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);

    let bestScore = -1;
    let bestRatio = 1.02;

    // Scan radially outward from upper tire shoulder to painted fender panel.
    for (let step = 0; step <= 18; step++) {
      const r = 0.8 + step * 0.02;
      const inX = wheel.cx + cosA * wheel.rx * (r - 0.04);
      const inY = wheel.cy + sinA * wheel.ry * (r - 0.04);
      const outX = wheel.cx + cosA * wheel.rx * (r + 0.05);
      const outY = wheel.cy + sinA * wheel.ry * (r + 0.05);

      const inLum = sampleLuma(inX, inY);
      const outLum = sampleLuma(outX, outY);
      const [ir, ig, ib] = sampleRgb(inX, inY);
      const [or, og, ob] = sampleRgb(outX, outY);

      const colorJump = Math.hypot(or - ir, og - ig, ob - ib) / 255;
      const lumJump = (outLum - inLum) / 255;
      // Strongly prefer dark-well -> brighter/painted-body transitions; still catch dark-car edges via color/gradient.
      const edgeScore = Math.max(0, lumJump) * 1.15 + colorJump * 0.65 - Math.abs(r - 0.99) * 0.35;

      if (edgeScore > bestScore) {
        bestScore = edgeScore;
        bestRatio = r;
      }
    }

    // If no clear boundary is present on this ray, stay gently just outside the tire crown.
    ratios.push(bestScore > 0.12 ? clamp(bestRatio, 0.82, 1.14) : 1.03);
  }

  // Smooth ratios with a 5-tap median-like weighted box filter to avoid jagged edge spikes.
  return ratios.map((_, idx) => {
    let sum = 0;
    let wSum = 0;
    for (let k = -2; k <= 2; k++) {
      const j = clamp(idx + k, 0, ratios.length - 1);
      const w = k === 0 ? 3 : Math.abs(k) === 1 ? 2 : 1;
      sum += (ratios[j] ?? 1.03) * w;
      wSum += w;
    }
    return sum / wSum;
  });
}

/**
 * Composites real painted fender pixels directly above each 3D wheel arch onto
 * `overlayCanvas`, with soft radial feathering so the tire tucks cleanly
 * behind the car body instead of floating on top.
 */
export function renderFenderOcclusionOverlay(
  overlayCanvas: HTMLCanvasElement,
  source: HTMLImageElement | HTMLVideoElement,
  wheels: ScreenWheelCircle[],
  options: {
    viewWidth: number;
    viewHeight: number;
    contain: boolean;
    opacity: number;
    canvasFilter?: string;
    fenderCut?: number;
  },
): boolean {
  const { viewWidth, viewHeight, contain, opacity, canvasFilter, fenderCut = 0 } = options;
  if (viewWidth <= 0 || viewHeight <= 0 || wheels.length === 0 || opacity <= 0.02) {
    return false;
  }

  const natW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const natH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (natW <= 0 || natH <= 0) return false;

  const dpr = Math.min(2, typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1);
  const targetW = Math.max(1, Math.round(viewWidth * dpr));
  const targetH = Math.max(1, Math.round(viewHeight * dpr));
  if (overlayCanvas.width !== targetW) overlayCanvas.width = targetW;
  if (overlayCanvas.height !== targetH) overlayCanvas.height = targetH;

  const outCtx = overlayCanvas.getContext('2d');
  if (!outCtx) return false;
  outCtx.clearRect(0, 0, targetW, targetH);

  // Draw the source image matched to viewport cover/contain into an offscreen buffer.
  const srcCanvas = document.createElement('canvas');
  srcCanvas.width = Math.max(1, Math.round(viewWidth));
  srcCanvas.height = Math.max(1, Math.round(viewHeight));
  const srcCtx = srcCanvas.getContext('2d', { willReadFrequently: true });
  if (!srcCtx) return false;

  const fitScale = contain
    ? Math.min(viewWidth / natW, viewHeight / natH)
    : Math.max(viewWidth / natW, viewHeight / natH);
  const dw = natW * fitScale;
  const dh = natH * fitScale;
  const dx = (viewWidth - dw) / 2;
  const dy = (viewHeight - dh) / 2;

  srcCtx.save();
  if (canvasFilter && canvasFilter !== 'none') srcCtx.filter = canvasFilter;
  try {
    srcCtx.drawImage(source, dx, dy, dw, dh);
  } catch {
    srcCtx.restore();
    return false;
  }
  srcCtx.restore();

  let imageData: ImageData;
  try {
    imageData = srcCtx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
  } catch {
    return false;
  }

  // Paint a soft alpha mask of ONLY the body arch above each wheel's detected fender curve.
  const maskCanvas = document.createElement('canvas');
  maskCanvas.width = srcCanvas.width;
  maskCanvas.height = srcCanvas.height;
  const maskCtx = maskCanvas.getContext('2d');
  if (!maskCtx) return false;

  const rayCount = 29;
  const startAngle = (-158 * Math.PI) / 180;
  const endAngle = (-22 * Math.PI) / 180;
  const tuckBias = clamp(fenderCut * 0.25, 0, 0.14);

  maskCtx.fillStyle = `rgba(255,255,255,${clamp(opacity, 0, 1).toFixed(2)})`;
  maskCtx.filter = 'blur(3.5px)';

  for (const wheel of wheels) {
    if (wheel.rx < 12 || wheel.ry < 12) continue;
    const ratios = estimateFenderArchRatios(imageData, wheel, rayCount);

    maskCtx.beginPath();
    // Outer upper arch cap covering painted fender sheet metal right above the lip
    const outerRx = wheel.rx * 1.24;
    const outerRy = wheel.ry * 1.24;
    maskCtx.moveTo(
      wheel.cx + Math.cos(startAngle) * outerRx,
      wheel.cy + Math.sin(startAngle) * outerRy,
    );
    maskCtx.lineTo(
      wheel.cx + Math.cos(startAngle) * outerRx,
      wheel.cy - wheel.ry * 1.38,
    );
    maskCtx.lineTo(
      wheel.cx + Math.cos(endAngle) * outerRx,
      wheel.cy - wheel.ry * 1.38,
    );
    maskCtx.lineTo(
      wheel.cx + Math.cos(endAngle) * outerRx,
      wheel.cy + Math.sin(endAngle) * outerRy,
    );

    // Return along the real detected fender curve (right-to-left)
    for (let i = rayCount - 1; i >= 0; i--) {
      const t = i / (rayCount - 1);
      const angle = startAngle + (endAngle - startAngle) * t;
      const r = clamp((ratios[i] ?? 1.03) - tuckBias, 0.78, 1.15);
      maskCtx.lineTo(
        wheel.cx + Math.cos(angle) * wheel.rx * r,
        wheel.cy + Math.sin(angle) * wheel.ry * r,
      );
    }
    maskCtx.closePath();
    maskCtx.fill();
  }

  // Composite: keep ONLY the real source pixels inside the masked upper fender arch.
  maskCtx.filter = 'none';
  maskCtx.globalCompositeOperation = 'source-in';
  maskCtx.drawImage(srcCanvas, 0, 0);

  outCtx.save();
  outCtx.scale(dpr, dpr);
  outCtx.drawImage(maskCanvas, 0, 0);
  outCtx.restore();
  return true;
}
