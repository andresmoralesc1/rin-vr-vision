import { describe, expect, it } from 'vitest';
import {
  estimateFenderArchRatios,
  projectCalibrationWheelsToViewport,
} from './fenderOcclusion';

describe('fenderOcclusion', () => {
  it('projects dual wheels symmetrically around calibration center', () => {
    const wheels = projectCalibrationWheelsToViewport(
      {
        x: 0,
        y: 0,
        scale: 0.45,
        rimSize: 19,
        wheelSpacing: 0.5,
        dualMode: true,
        roll: 0,
        yaw: 0,
        rearScale: 1,
        dropMm: 0,
      },
      1000,
      500,
    );
    expect(wheels).toHaveLength(2);
    expect(wheels[0]!.cx).toBeCloseTo(250, 0);
    expect(wheels[1]!.cx).toBeCloseTo(750, 0);
    expect(wheels[0]!.cy).toBeCloseTo(250, 0);
    expect(wheels[0]!.ry).toBeGreaterThan(40);
  });

  it('detects bright painted fender transition above a dark wheel well', () => {
    const w = 160;
    const h = 160;
    const data = new Uint8ClampedArray(w * h * 4);
    const cx = 80;
    const cy = 90;
    const archR = 44;

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const d = Math.hypot(x - cx, y - cy);
        const idx = (y * w + x) * 4;
        if (d < archR) {
          // Dark tire / wheel well
          data[idx] = 18;
          data[idx + 1] = 20;
          data[idx + 2] = 24;
        } else {
          // Bright silver painted fender
          data[idx] = 215;
          data[idx + 1] = 220;
          data[idx + 2] = 228;
        }
        data[idx + 3] = 255;
      }
    }

    const fakeImg = { width: w, height: h, data } as unknown as ImageData;
    const ratios = estimateFenderArchRatios(fakeImg, { cx, cy, rx: 45, ry: 45 }, 15);
    expect(ratios).toHaveLength(15);
    const avgRatio = ratios.reduce((s, r) => s + r, 0) / ratios.length;
    expect(avgRatio).toBeGreaterThan(0.88);
    expect(avgRatio).toBeLessThan(1.1);
  });
});
