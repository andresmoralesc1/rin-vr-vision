import { estimateDualWheelPose, type PoseEstimate, type WheelEllipse } from '@/lib/detect/wheelGeometry';

export type RefinedWheelPair = {
  frontWheel: WheelEllipse;
  rearWheel: WheelEllipse;
  pose: PoseEstimate;
  /** How strongly real dark-tire + radial-spoke image features matched (0..1). */
  featureConfidence: number;
};

type BoxPx = {
  x: number;
  y: number;
  width: number;
  height: number;
};

type GrayFrame = {
  width: number;
  height: number;
  luma: Float32Array;
  gradMag: Float32Array;
  gradX: Float32Array;
  gradY: Float32Array;
};

function computeGrayAndSobel(imageData: ImageData): GrayFrame {
  const { width, height, data } = imageData;
  const n = width * height;
  const luma = new Float32Array(n);

  for (let i = 0; i < n; i++) {
    const p = i * 4;
    luma[i] = (0.299 * (data[p] ?? 0) + 0.587 * (data[p + 1] ?? 0) + 0.114 * (data[p + 2] ?? 0)) / 255;
  }

  const gradMag = new Float32Array(n);
  const gradX = new Float32Array(n);
  const gradY = new Float32Array(n);

  for (let y = 1; y < height - 1; y++) {
    const row = y * width;
    for (let x = 1; x < width - 1; x++) {
      const idx = row + x;
      const tl = luma[idx - width - 1] ?? 0;
      const tc = luma[idx - width] ?? 0;
      const tr = luma[idx - width + 1] ?? 0;
      const ml = luma[idx - 1] ?? 0;
      const mr = luma[idx + 1] ?? 0;
      const bl = luma[idx + width - 1] ?? 0;
      const bc = luma[idx + width] ?? 0;
      const br = luma[idx + width + 1] ?? 0;

      const gx = -tl + tr - 2 * ml + 2 * mr - bl + br;
      const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
      gradX[idx] = gx;
      gradY[idx] = gy;
      gradMag[idx] = Math.hypot(gx, gy);
    }
  }

  return { width, height, luma, gradMag, gradX, gradY };
}

function scoreWheelCandidate(
  frame: GrayFrame,
  cx: number,
  cy: number,
  r: number,
  priorX: number,
  priorY: number,
  boxW: number,
  boxH: number,
): number {
  const { width, height, luma, gradMag, gradX, gradY } = frame;
  const samples = 24;
  let tireDarkness = 0;
  let radialEdgeAlign = 0;
  let rimContrast = 0;
  let valid = 0;

  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);

    // Sample outer tire ring (dark rubber band at ~0.88r)
    const tx = Math.round(cx + cosA * r * 0.88);
    const ty = Math.round(cy + sinA * r * 0.88);
    // Sample rim-to-tire lip boundary (~0.66r) where metallic edge meets dark tire
    const rx = Math.round(cx + cosA * r * 0.66);
    const ry = Math.round(cy + sinA * r * 0.66);
    // Sample outside-tire context (~1.16r) above lower half
    const ox = Math.round(cx + cosA * r * 1.14);
    const oy = Math.round(cy + sinA * r * 1.14);

    if (
      tx <= 1 || tx >= width - 1 || ty <= 1 || ty >= height - 1 ||
      rx <= 1 || rx >= width - 1 || ry <= 1 || ry >= height - 1
    ) {
      continue;
    }

    const tIdx = ty * width + tx;
    const rIdx = ry * width + rx;
    const tLum = luma[tIdx] ?? 0.5;
    tireDarkness += 1 - tLum;

    // Radial alignment of Sobel gradient at rim lip (ignores horizontal door lines!)
    const gx = gradX[rIdx] ?? 0;
    const gy = gradY[rIdx] ?? 0;
    const mag = gradMag[rIdx] ?? 0;
    if (mag > 0.04) {
      const dot = Math.abs(gx * cosA + gy * sinA) / mag;
      radialEdgeAlign += Math.min(1, mag) * dot;
    }

    if (ox > 0 && ox < width && oy > 0 && oy < height) {
      const oLum = luma[oy * width + ox] ?? 0.5;
      rimContrast += Math.max(0, oLum - tLum);
    }

    valid++;
  }

  if (valid < samples * 0.6) return -1;

  const avgDark = tireDarkness / valid;
  const avgRadial = radialEdgeAlign / valid;
  const avgContrast = rimContrast / valid;

  // Mild spatial prior prevents snapping onto wheel-less dark bumpers or ground shadows.
  const dx = (cx - priorX) / Math.max(1, boxW);
  const dy = (cy - priorY) / Math.max(1, boxH);
  const priorPenalty = dx * dx * 1.15 + dy * dy * 2.4;

  return avgDark * 0.42 + avgRadial * 0.85 + avgContrast * 0.35 - priorPenalty * 0.25;
}

function estimateEllipseAxes(frame: GrayFrame, cx: number, cy: number, r: number): { rx: number; ry: number } {
  const { width, height, gradMag, gradX, gradY } = frame;

  // Scan a small ±14° fan around each cardinal angle and weight gradient strength
  // by radial alignment so curved tire sidewalls beat horizontal door/bumper lines.
  const scanArcPeak = (baseAngle: number): number => {
    const minD = Math.max(3, Math.round(r * 0.48));
    const maxD = Math.round(r * 1.18);
    const fanOffsets = [-0.24, -0.12, 0, 0.12, 0.24];
    let weightedSum = 0;
    let totalWeight = 0;

    for (const offset of fanOffsets) {
      const a = baseAngle + offset;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      let bestD = r;
      let bestScore = -1;

      for (let d = minD; d <= maxD; d++) {
        const sx = Math.round(cx + cosA * d);
        const sy = Math.round(cy + sinA * d);
        if (sx <= 1 || sx >= width - 1 || sy <= 1 || sy >= height - 1) continue;
        const idx = sy * width + sx;
        const mag = gradMag[idx] ?? 0;
        if (mag <= 0.05) continue;
        const gx = gradX[idx] ?? 0;
        const gy = gradY[idx] ?? 0;
        const radialAlign = Math.abs(gx * cosA + gy * sinA) / mag;
        const score = mag * (0.45 + 0.55 * radialAlign);
        if (score > bestScore) {
          bestScore = score;
          bestD = d;
        }
      }

      if (bestScore > 0.08) {
        weightedSum += bestD * bestScore;
        totalWeight += bestScore;
      }
    }

    return totalWeight > 0 ? weightedSum / totalWeight : r;
  };

  const rx = (scanArcPeak(Math.PI) + scanArcPeak(0)) / 2;
  const ry = (scanArcPeak(-Math.PI / 2) + scanArcPeak(Math.PI / 2)) / 2;

  // Keep plausible projected wheel proportions (profile ~1.0, steep 3/4 ~0.58)
  const clampedRx = Math.max(ry * 0.55, Math.min(ry * 1.05, rx));
  return { rx: clampedRx, ry };
}

function searchWindow(
  frame: GrayFrame,
  xMin: number,
  xMax: number,
  yMin: number,
  yMax: number,
  rMin: number,
  rMax: number,
  priorX: number,
  priorY: number,
  boxW: number,
  boxH: number,
): { cx: number; cy: number; r: number; score: number } {
  const stepXY = Math.max(2, Math.round(boxW * 0.025));
  const stepR = Math.max(2, Math.round((rMax - rMin) / 4));

  let best = { cx: priorX, cy: priorY, r: (rMin + rMax) / 2, score: -1 };

  for (let r = rMin; r <= rMax; r += stepR) {
    for (let cy = yMin; cy <= yMax; cy += stepXY) {
      for (let cx = xMin; cx <= xMax; cx += stepXY) {
        const s = scoreWheelCandidate(frame, cx, cy, r, priorX, priorY, boxW, boxH);
        if (s > best.score) best = { cx, cy, r, score: s };
      }
    }
  }

  // Local fine refinement pass around peak
  const fineStep = Math.max(1, Math.floor(stepXY / 2));
  for (let dy = -stepXY; dy <= stepXY; dy += fineStep) {
    for (let dx = -stepXY; dx <= stepXY; dx += fineStep) {
      const cx = best.cx + dx;
      const cy = best.cy + dy;
      if (cx < xMin || cx > xMax || cy < yMin || cy > yMax) continue;
      const s = scoreWheelCandidate(frame, cx, cy, best.r, priorX, priorY, boxW, boxH);
      if (s > best.score) best = { cx, cy, r: best.r, score: s };
    }
  }

  return best;
}

/**
 * Refines front and rear wheel centers, radii, and projected 3/4 ellipse pose
 * inside a detected vehicle bounding box using real pixel analysis (dark tire
 * annulus + radially aligned Sobel rim-lip edges).
 */
export function refineWheelsFromImageData(imageData: ImageData, carBoxPx: BoxPx): RefinedWheelPair | null {
  const { width, height } = imageData;
  if (width < 48 || height < 32 || carBoxPx.width < 40 || carBoxPx.height < 24) {
    return null;
  }

  const frame = computeGrayAndSobel(imageData);
  const bx = Math.max(0, carBoxPx.x);
  const by = Math.max(0, carBoxPx.y);
  const bw = Math.min(width - bx, carBoxPx.width);
  const bh = Math.min(height - by, carBoxPx.height);

  const rMin = Math.max(6, Math.round(Math.min(bw * 0.085, bh * 0.2)));
  const rMax = Math.max(rMin + 2, Math.round(Math.min(bw * 0.165, bh * 0.36)));

  const yMin = Math.round(by + bh * 0.56);
  const yMax = Math.round(by + bh * 0.9);
  const priorY = by + bh * 0.76;

  // Front (left in image) search band
  const left = searchWindow(
    frame,
    Math.round(bx + bw * 0.1),
    Math.round(bx + bw * 0.42),
    yMin,
    yMax,
    rMin,
    rMax,
    bx + bw * 0.23,
    priorY,
    bw,
    bh,
  );

  // Rear (right in image) search band
  const right = searchWindow(
    frame,
    Math.round(bx + bw * 0.58),
    Math.round(bx + bw * 0.9),
    yMin,
    yMax,
    rMin,
    rMax,
    bx + bw * 0.77,
    priorY,
    bw,
    bh,
  );

  // Require meaningful feature match; otherwise let caller fall back cleanly.
  const avgScore = (left.score + right.score) / 2;
  if (avgScore < 0.2) return null;

  const leftAxes = estimateEllipseAxes(frame, left.cx, left.cy, left.r);
  const rightAxes = estimateEllipseAxes(frame, right.cx, right.cy, right.r);

  const frontWheel: WheelEllipse = {
    cx: left.cx / width,
    cy: left.cy / height,
    rx: leftAxes.rx / width,
    ry: leftAxes.ry / height,
  };
  const rearWheel: WheelEllipse = {
    cx: right.cx / width,
    cy: right.cy / height,
    rx: rightAxes.rx / width,
    ry: rightAxes.ry / height,
  };

  const pose = estimateDualWheelPose(frontWheel, rearWheel, width, height);
  const featureConfidence = Math.max(0, Math.min(1, avgScore));

  return { frontWheel, rearWheel, pose, featureConfidence };
}
