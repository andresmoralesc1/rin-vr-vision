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

type Peak = {
  cx: number;
  cy: number;
  r: number;
  rxScale: number;
  score: number;
};

function scoreWheelCandidate(
  frame: GrayFrame,
  cx: number,
  cy: number,
  r: number,
  rxScale: number,
  priorX: number,
  priorY: number,
  boxW: number,
  boxH: number,
): number {
  const { width, height, luma, gradMag, gradX, gradY } = frame;
  const samples = 24;
  let tireDarkness = 0;
  let tireWeightSum = 0;
  let radialEdgeAlign = 0;
  let spokeEnergy = 0;
  let rimContrast = 0;
  let innerRimContrast = 0;
  let valid = 0;

  for (let i = 0; i < samples; i++) {
    const a = (i / samples) * Math.PI * 2;
    const cosA = Math.cos(a);
    const sinA = Math.sin(a);
    const arcX = cosA * rxScale;
    const arcY = sinA;
    // Lower and side arcs are less corrupted by pitch-black upper fender-arch shadows.
    const arcWeight = sinA < -0.35 ? 0.6 : 1.0;

    // Outer tire rubber band (~0.89r)
    const tx = Math.round(cx + arcX * r * 0.89);
    const ty = Math.round(cy + arcY * r * 0.89);
    // Test both standard sidewall (~0.68r) and low-profile 19"/20" rim lip (~0.77r)
    const rx1 = Math.round(cx + arcX * r * 0.68);
    const ry1 = Math.round(cy + arcY * r * 0.68);
    const rx2 = Math.round(cx + arcX * r * 0.77);
    const ry2 = Math.round(cy + arcY * r * 0.77);
    // Inner alloy face / spoke texture (~0.45r)
    const ix = Math.round(cx + arcX * r * 0.45);
    const iy = Math.round(cy + arcY * r * 0.45);
    // Context just outside tire (~1.13r)
    const ox = Math.round(cx + arcX * r * 1.13);
    const oy = Math.round(cy + arcY * r * 1.13);

    if (
      tx <= 1 || tx >= width - 1 || ty <= 1 || ty >= height - 1 ||
      rx1 <= 1 || rx1 >= width - 1 || ry1 <= 1 || ry1 >= height - 1 ||
      rx2 <= 1 || rx2 >= width - 1 || ry2 <= 1 || ry2 >= height - 1
    ) {
      continue;
    }

    const tIdx = ty * width + tx;
    const tLum = luma[tIdx] ?? 0.5;
    tireDarkness += (1 - tLum) * arcWeight;
    tireWeightSum += arcWeight;

    // Strongest radial gradient across normal and low-profile rim-lip rings
    let bestRingAlign = 0;
    for (const [rx, ry] of [
      [rx1, ry1],
      [rx2, ry2],
    ] as const) {
      const rIdx = ry * width + rx;
      const mag = gradMag[rIdx] ?? 0;
      if (mag > 0.04) {
        const gx = gradX[rIdx] ?? 0;
        const gy = gradY[rIdx] ?? 0;
        const dot = Math.abs(gx * cosA + gy * sinA) / mag;
        const align = Math.min(1, mag) * dot;
        if (align > bestRingAlign) bestRingAlign = align;
      }
    }
    radialEdgeAlign += bestRingAlign * arcWeight;

    if (ix > 1 && ix < width - 1 && iy > 1 && iy < height - 1) {
      const iIdx = iy * width + ix;
      const iLum = luma[iIdx] ?? 0.5;
      innerRimContrast += Math.max(0, iLum - tLum) * arcWeight;
      // Matte-black/gunmetal rims still show rich spoke/lug/brake gradient energy vs flat paint.
      spokeEnergy += Math.min(0.65, gradMag[iIdx] ?? 0) * arcWeight;
    }

    if (ox > 0 && ox < width && oy > 0 && oy < height) {
      const oLum = luma[oy * width + ox] ?? 0.5;
      rimContrast += Math.max(0, oLum - tLum) * arcWeight;
    }

    valid++;
  }

  if (valid < samples * 0.6 || tireWeightSum <= 0) return -1;

  const avgDark = tireDarkness / tireWeightSum;
  const avgRadial = radialEdgeAlign / tireWeightSum;
  const avgContrast = rimContrast / tireWeightSum;
  const avgInnerContrast = innerRimContrast / tireWeightSum;
  const avgSpokeEnergy = spokeEnergy / tireWeightSum;

  // Mild spatial prior discourages snapping onto wheel-less dark bumpers or ground shadows.
  const dx = (cx - priorX) / Math.max(1, boxW);
  const dy = (cy - priorY) / Math.max(1, boxH);
  const priorPenalty = dx * dx * 0.95 + dy * dy * 2.1;

  return (
    avgDark * 0.34 +
    avgRadial * 0.78 +
    avgContrast * 0.24 +
    avgInnerContrast * 0.26 +
    avgSpokeEnergy * 0.38 -
    priorPenalty * 0.22
  );
}

/**
 * Estimates outer tire semi-axes by scanning from 0.80r to 1.20r (avoiding the
 * bright inner alloy rim lip ~0.68r that previously made AR wheels ~25% too small).
 */
function estimateEllipseAxes(
  frame: GrayFrame,
  cx: number,
  cy: number,
  r: number,
  rxHint = 1,
): { rx: number; ry: number } {
  const { width, height, luma, gradMag, gradX, gradY } = frame;

  const scanOuterTireArc = (baseAngle: number, baseR: number): number => {
    const minD = Math.max(4, Math.round(baseR * 0.8));
    const maxD = Math.round(baseR * 1.2);
    const fanOffsets = [-0.22, -0.11, 0, 0.11, 0.22];
    let weightedSum = 0;
    let totalWeight = 0;

    for (const offset of fanOffsets) {
      const a = baseAngle + offset;
      const cosA = Math.cos(a);
      const sinA = Math.sin(a);
      let bestD = baseR;
      let bestScore = -1;

      for (let d = minD; d <= maxD; d++) {
        const sx = Math.round(cx + cosA * d);
        const sy = Math.round(cy + sinA * d);
        if (sx <= 2 || sx >= width - 2 || sy <= 2 || sy >= height - 2) continue;
        const idx = sy * width + sx;
        const mag = gradMag[idx] ?? 0;
        if (mag <= 0.045) continue;
        const gx = gradX[idx] ?? 0;
        const gy = gradY[idx] ?? 0;
        const radialAlign = Math.abs(gx * cosA + gy * sinA) / mag;

        // Reward transitions from dark rubber inside to brighter fender/road outside.
        const inX = Math.round(cx + cosA * (d - 2));
        const inY = Math.round(cy + sinA * (d - 2));
        const outX = Math.round(cx + cosA * (d + 2));
        const outY = Math.round(cy + sinA * (d + 2));
        let transitionBonus = 0;
        if (inX >= 0 && inX < width && inY >= 0 && inY < height && outX >= 0 && outX < width && outY >= 0 && outY < height) {
          const inLum = luma[inY * width + inX] ?? 0.5;
          const outLum = luma[outY * width + outX] ?? 0.5;
          transitionBonus = Math.max(0, outLum - inLum) * 0.45;
        }

        const proximityPrior = 1 - Math.abs(d - baseR) / (baseR * 0.55);
        const score = (mag * (0.45 + 0.55 * radialAlign) + transitionBonus) * Math.max(0.55, proximityPrior);
        if (score > bestScore) {
          bestScore = score;
          bestD = d;
        }
      }

      if (bestScore > 0.07) {
        weightedSum += bestD * bestScore;
        totalWeight += bestScore;
      }
    }

    return totalWeight > 0 ? weightedSum / totalWeight : baseR;
  };

  const ryTop = scanOuterTireArc(-Math.PI / 2, r);
  const ryBot = scanOuterTireArc(Math.PI / 2, r);
  const ryRaw = ryTop * 0.3 + ryBot * 0.7;
  const ry = Math.max(r * 0.86, Math.min(r * 1.15, ryRaw));

  const rxEstBase = r * rxHint;
  const rxRaw = (scanOuterTireArc(Math.PI, rxEstBase) + scanOuterTireArc(0, rxEstBase)) / 2;
  const rx = Math.max(ry * 0.58, Math.min(ry * 1.04, rxRaw));

  return { rx, ry };
}

function collectTopPeaks(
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
  limit = 6,
): Peak[] {
  const stepXY = Math.max(2, Math.round(boxW * 0.024));
  const stepR = Math.max(2, Math.round((rMax - rMin) / 6));
  const rxScales = [1.0, 0.8];
  const candidates: Peak[] = [];

  for (const rxScale of rxScales) {
    for (let r = rMin; r <= rMax; r += stepR) {
      for (let cy = yMin; cy <= yMax; cy += stepXY) {
        for (let cx = xMin; cx <= xMax; cx += stepXY) {
          const s = scoreWheelCandidate(frame, cx, cy, r, rxScale, priorX, priorY, boxW, boxH);
          if (s > 0.12) {
            candidates.push({ cx, cy, r, rxScale, score: s });
          }
        }
      }
    }
  }

  candidates.sort((a, b) => b.score - a.score);
  const minDist = Math.max(8, boxW * 0.065);
  const picked: Peak[] = [];
  for (const c of candidates) {
    if (picked.some((p) => Math.hypot(p.cx - c.cx, p.cy - c.cy) < minDist)) continue;
    picked.push(c);
    if (picked.length >= limit) break;
  }

  if (picked.length === 0) {
    return [{ cx: priorX, cy: priorY, r: (rMin + rMax) / 2, rxScale: 1.0, score: -1 }];
  }
  return picked;
}

function refinePeak(
  frame: GrayFrame,
  peak: Peak,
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
): Peak {
  const stepXY = Math.max(2, Math.round(boxW * 0.024));
  const fineXY = Math.max(1, Math.floor(stepXY / 2));
  const fineR = Math.max(1, Math.round((rMax - rMin) / 14));
  let best = { ...peak };

  for (let dr = -fineR * 2; dr <= fineR * 2; dr += fineR) {
    const r = best.r + dr;
    if (r < rMin || r > rMax) continue;
    for (let dy = -stepXY; dy <= stepXY; dy += fineXY) {
      for (let dx = -stepXY; dx <= stepXY; dx += fineXY) {
        const cx = peak.cx + dx;
        const cy = peak.cy + dy;
        if (cx < xMin || cx > xMax || cy < yMin || cy > yMax) continue;
        const s = scoreWheelCandidate(frame, cx, cy, r, peak.rxScale, priorX, priorY, boxW, boxH);
        if (s > best.score) best = { cx, cy, r, rxScale: peak.rxScale, score: s };
      }
    }
  }

  return best;
}

/**
 * Refines front and rear wheel centers, radii, and projected 3/4 ellipse pose
 * inside a detected vehicle bounding box using real pixel analysis with joint
 * dual-wheel geometric consistency (stops bumper vents/shadows stealing locks).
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

  const rMin = Math.max(6, Math.round(Math.min(bw * 0.08, bh * 0.19)));
  const rMax = Math.max(rMin + 2, Math.round(Math.min(bw * 0.175, bh * 0.41)));

  const yMin = Math.round(by + bh * 0.56);
  const yMax = Math.round(by + bh * 0.9);
  const priorY = by + bh * 0.76;

  const lxMin = Math.round(bx + bw * 0.1);
  const lxMax = Math.round(bx + bw * 0.43);
  const lPriorX = bx + bw * 0.23;

  const rxMin = Math.round(bx + bw * 0.57);
  const rxMax = Math.round(bx + bw * 0.9);
  const rPriorX = bx + bw * 0.77;

  const leftPeaks = collectTopPeaks(frame, lxMin, lxMax, yMin, yMax, rMin, rMax, lPriorX, priorY, bw, bh);
  const rightPeaks = collectTopPeaks(frame, rxMin, rxMax, yMin, yMax, rMin, rMax, rPriorX, priorY, bw, bh);

  // Select the best geometrically consistent pair (same ground plane, plausible radius ratio & wheelbase).
  let bestPair: { left: Peak; right: Peak; combined: number } | null = null;
  for (const l of leftPeaks) {
    for (const r of rightPeaks) {
      if (l.score < 0 || r.score < 0) continue;
      const ratio = r.r / Math.max(1, l.r);
      if (ratio < 0.65 || ratio > 1.54) continue;
      const sep = (r.cx - l.cx) / Math.max(1, bw);
      if (sep < 0.3) continue;
      const dyNorm = Math.abs(r.cy - l.cy) / Math.max(1, bh);
      if (dyNorm > 0.24) continue;

      const radiusPenalty = Math.abs(Math.log(ratio)) * 0.28;
      const slopePenalty = dyNorm * 0.85;
      const combined = l.score + r.score - radiusPenalty - slopePenalty;

      if (!bestPair || combined > bestPair.combined) {
        bestPair = { left: l, right: r, combined };
      }
    }
  }

  if (!bestPair) return null;

  const left = refinePeak(frame, bestPair.left, lxMin, lxMax, yMin, yMax, rMin, rMax, lPriorX, priorY, bw, bh);
  const right = refinePeak(frame, bestPair.right, rxMin, rxMax, yMin, yMax, rMin, rMax, rPriorX, priorY, bw, bh);

  const avgScore = (left.score + right.score) / 2;
  if (avgScore < 0.19) return null;

  const leftAxes = estimateEllipseAxes(frame, left.cx, left.cy, left.r, left.rxScale);
  const rightAxes = estimateEllipseAxes(frame, right.cx, right.cy, right.r, right.rxScale);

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
