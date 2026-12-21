import { describe, expect, it } from 'vitest';
import { CATALOG } from './catalog';
import { getVehicleById, isRimCompatibleWithVehicle, VEHICLES } from './vehicles';

describe('vehicle fitment lookup', () => {
  it('filters catalog rims matching bolt pattern and recommended sizes', () => {
    const gti = getVehicleById('vw-golf-gti')!;
    expect(gti.pcd).toBe('5x112');
    const compatible = CATALOG.filter((r) => isRimCompatibleWithVehicle(r, gti));
    expect(compatible.length).toBeGreaterThanOrEqual(3);
    expect(compatible.every((r) => r.pcd.includes('5x112'))).toBe(true);
  });

  it('finds compatible wheels for every vehicle in the lookup list', () => {
    for (const v of VEHICLES) {
      const matches = CATALOG.filter((r) => isRimCompatibleWithVehicle(r, v));
      expect(matches.length).toBeGreaterThan(0);
    }
  });
});
