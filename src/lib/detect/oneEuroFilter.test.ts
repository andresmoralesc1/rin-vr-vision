import { describe, expect, it } from 'vitest';
import { OneEuroFilter, WheelPoseSmoother } from './oneEuroFilter';

describe('OneEuroFilter', () => {
  it('suppresses tiny high-frequency jitter while still tracking large fast pans', () => {
    const f = new OneEuroFilter(1.0, 0.3);
    // Feed noisy signal around 0.50
    const samples = [0.5, 0.52, 0.48, 0.515, 0.485, 0.51, 0.49];
    let last = 0;
    samples.forEach((v, i) => {
      last = f.filter(v, i * 0.05);
    });
    expect(Math.abs(last - 0.5)).toBeLessThan(0.015);

    // Sudden pan to 0.90 moves responsively toward target
    const afterPan = f.filter(0.9, samples.length * 0.05);
    expect(afterPan).toBeGreaterThan(0.6);
  });

  it('smooths full wheel pose and resets cleanly', () => {
    const s = new WheelPoseSmoother();
    const a = s.update({ x: 0.1, y: 0.2, scale: 0.5, wheelSpacing: 0.52 }, 1.0);
    expect(a.x).toBe(0.1);
    const b = s.update({ x: 0.14, y: 0.2, scale: 0.5, wheelSpacing: 0.52 }, 1.1);
    expect(b.x).toBeGreaterThan(0.1);
    expect(b.x).toBeLessThan(0.14);
    s.reset();
    const c = s.update({ x: -0.4, y: 0.0, scale: 0.8, wheelSpacing: 0.6 }, 2.0);
    expect(c.x).toBe(-0.4);
  });

  it('smooths optional roll, rearScale, and yaw angles', () => {
    const s = new WheelPoseSmoother();
    const first = s.update(
      { x: 0, y: 0, scale: 0.6, wheelSpacing: 0.5, roll: 0, rearScale: 1, yaw: 0 },
      0,
    );
    expect(first.roll).toBe(0);
    const second = s.update(
      { x: 0, y: 0, scale: 0.6, wheelSpacing: 0.5, roll: 8, rearScale: 0.85, yaw: 20 },
      0.1,
    );
    expect(second.roll!).toBeGreaterThan(0);
    expect(second.roll!).toBeLessThan(8);
    expect(second.rearScale!).toBeGreaterThan(0.85);
    expect(second.rearScale!).toBeLessThan(1);
    expect(second.yaw!).toBeGreaterThan(0);
    expect(second.yaw!).toBeLessThan(20);
  });
});
