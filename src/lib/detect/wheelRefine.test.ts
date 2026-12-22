import { describe, expect, it } from 'vitest';
import { refineWheelsFromImageData } from './wheelRefine';

/**
 * Generates a synthetic studio side-profile car frame with two dark tires and bright
 * alloy rims shifted off the naive 23%/77% heuristic to verify true visual tracking.
 */
function makeSyntheticCarImage(
  w: number,
  h: number,
  leftWheel: { cx: number; cy: number; r: number; rxScale?: number },
  rightWheel: { cx: number; cy: number; r: number; rxScale?: number },
): ImageData {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      // Bright neutral studio backdrop
      let v = y > h * 0.8 ? 190 : 215;
      // Car body silhouette
      if (x > 20 && x < w - 20 && y > h * 0.25 && y < h * 0.78) {
        v = 135;
      }

      for (const wh of [leftWheel, rightWheel]) {
        const rxScale = wh.rxScale ?? 1;
        const dist = Math.hypot((x - wh.cx) / rxScale, y - wh.cy);
        if (dist <= wh.r && dist >= wh.r * 0.66) {
          v = 18; // Dark rubber tire band
        } else if (dist < wh.r * 0.66 && dist >= wh.r * 0.18) {
          v = 195; // Bright metallic alloy rim
        } else if (dist < wh.r * 0.18) {
          v = 40; // Dark hub cap
        }
      }

      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  return { width: w, height: h, data, colorSpace: 'srgb' } as ImageData;
}

describe('refineWheelsFromImageData', () => {
  it('locks onto the true shifted tire/rim centers instead of hardcoded 23%/77%', () => {
    const img = makeSyntheticCarImage(
      320,
      180,
      { cx: 96, cy: 132, r: 26 }, // 30% X instead of 23%
      { cx: 230, cy: 134, r: 26 }, // ~72% X instead of 77%
    );

    const refined = refineWheelsFromImageData(img, { x: 20, y: 40, width: 280, height: 120 });
    expect(refined).not.toBeNull();
    expect(refined!.frontWheel.cx).toBeCloseTo(96 / 320, 1);
    expect(refined!.rearWheel.cx).toBeCloseTo(230 / 320, 1);
    expect(refined!.frontWheel.cy).toBeCloseTo(132 / 180, 1);
    expect(refined!.featureConfidence).toBeGreaterThan(0.25);
  });

  it('estimates the outer tire radius instead of shrinking to the bright inner rim lip', () => {
    const img = makeSyntheticCarImage(
      320,
      180,
      { cx: 92, cy: 130, r: 28 },
      { cx: 228, cy: 130, r: 28 },
    );

    const refined = refineWheelsFromImageData(img, { x: 20, y: 40, width: 280, height: 120 });
    expect(refined).not.toBeNull();
    const ryPx = refined!.frontWheel.ry * 180;
    // Must stay near the real outer tire radius (28px), NOT shrink to the inner alloy lip (18px).
    expect(ryPx).toBeGreaterThanOrEqual(23);
    expect(ryPx).toBeLessThanOrEqual(33);
  });

  it('returns null on blank uniform frames with no wheel features', () => {
    const blank = {
      width: 160,
      height: 100,
      data: new Uint8ClampedArray(160 * 100 * 4).fill(180),
      colorSpace: 'srgb',
    } as ImageData;
    expect(refineWheelsFromImageData(blank, { x: 10, y: 10, width: 140, height: 80 })).toBeNull();
  });
});
