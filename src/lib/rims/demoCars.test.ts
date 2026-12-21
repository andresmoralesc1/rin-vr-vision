import { describe, it, expect } from 'vitest';
import { DEMO_CARS, getDemoCar } from './demoCars';

describe('DEMO_CARS studio presets', () => {
  it('provides 4 distinct studio vehicles with valid normalized wheel anchors', () => {
    expect(DEMO_CARS).toHaveLength(4);
    const ids = new Set(DEMO_CARS.map((c) => c.id));
    expect(ids.size).toBe(4);

    for (const car of DEMO_CARS) {
      expect(car.naturalWidth).toBeGreaterThan(0);
      expect(car.naturalHeight).toBeGreaterThan(0);
      expect(car.anchor.x).toBeGreaterThan(0.1);
      expect(car.anchor.x).toBeLessThan(0.9);
      expect(car.anchor.y).toBeGreaterThan(0.3);
      expect(car.anchor.y).toBeLessThan(0.9);
      expect(car.anchor.wheelSpacing).toBeGreaterThan(0.25);
      expect(car.rearScale).toBeGreaterThan(0.6);
      expect(car.rearScale).toBeLessThanOrEqual(1.1);
    }
  });

  it('resolves sedan 3/4 with perspective yaw and rear wheel scaling', () => {
    const sedan = getDemoCar('sedan-3q');
    expect(sedan.id).toBe('sedan-3q');
    expect(Math.abs(sedan.yawDeg)).toBeGreaterThan(15);
    expect(sedan.rearScale).toBeLessThan(0.95);
  });
});
