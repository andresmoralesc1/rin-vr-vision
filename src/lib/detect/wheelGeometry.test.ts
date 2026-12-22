import { describe, it, expect } from 'vitest';
import {
  computeScaleFromRadiusNorm,
  estimateDualWheelPose,
  estimateYawFromEllipse,
} from './wheelGeometry';

describe('wheelGeometry', () => {
  it('returns 0° yaw for a circular profile wheel', () => {
    expect(estimateYawFromEllipse({ rx: 0.1, ry: 0.1 })).toBe(0);
  });

  it('estimates ~60° yaw when horizontal radius is half the vertical radius', () => {
    expect(estimateYawFromEllipse({ rx: 0.05, ry: 0.1 }, false)).toBeCloseTo(60, 0);
    expect(estimateYawFromEllipse({ rx: 0.05, ry: 0.1 }, true)).toBeCloseTo(-60, 0);
  });

  it('returns 0° yaw for a circular profile wheel on a 16:9 non-square frame', () => {
    const pose = estimateDualWheelPose(
      { cx: 0.25, cy: 0.65, rx: 100 / 1600, ry: 100 / 900 },
      { cx: 0.75, cy: 0.65, rx: 100 / 1600, ry: 100 / 900 },
      1600,
      900,
    );
    expect(pose.yawDeg).toBe(0);
    expect(pose.rearScale).toBeCloseTo(1.0, 2);
    expect(pose.rollDeg).toBe(0);
  });

  it('computes rearScale, rollDeg, and yawDeg for a tilted 3/4 dual-wheel shot', () => {
    const pose = estimateDualWheelPose(
      { cx: 0.25, cy: 0.62, rx: 0.08, ry: 0.1 },
      { cx: 0.75, cy: 0.57, rx: 0.064, ry: 0.08 },
      1000,
      1000,
    );
    expect(pose.rearScale).toBeCloseTo(0.8, 2);
    expect(pose.rollDeg).toBeGreaterThan(0);
    expect(pose.yawDeg).toBeLessThan(0);
  });

  it('scales detected wheel radius accurately across rim diameter presets', () => {
    const s17 = computeScaleFromRadiusNorm(0.1, 1280, 720, 17);
    const s19 = computeScaleFromRadiusNorm(0.1, 1280, 720, 19);
    const s20 = computeScaleFromRadiusNorm(0.1, 1280, 720, 20);
    expect(s17).toBeGreaterThan(s19);
    expect(s19).toBeGreaterThan(s20);
  });
});
