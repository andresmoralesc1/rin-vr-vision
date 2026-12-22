import { describe, expect, it } from 'vitest';
import {
  getVehicleRecommendation,
  inferVehicleTypeFromLabel,
  normalizeVehicleType,
} from './vehicleRecommend';

describe('vehicleRecommend', () => {
  it('normalizes valid vehicle types and rejects unknown strings', () => {
    expect(normalizeVehicleType('SUV')).toBe('suv');
    expect(normalizeVehicleType('pickup')).toBe('pickup');
    expect(normalizeVehicleType('spaceship')).toBeUndefined();
  });

  it('infers body type from Spanish labels or common model names', () => {
    expect(inferVehicleTypeFromLabel('SUV blanca')).toBe('suv');
    expect(inferVehicleTypeFromLabel('Toyota Hilux')).toBe('pickup');
    expect(inferVehicleTypeFromLabel('Sedán negro')).toBe('sedan');
    expect(inferVehicleTypeFromLabel('Golf GTI')).toBe('hatchback');
    expect(inferVehicleTypeFromLabel('Mustang GT')).toBe('coupe');
  });

  it('clamps recommended rim size to available catalog sizes', () => {
    const suv = getVehicleRecommendation('suv', 'SUV', [17, 18, 19]);
    expect(suv?.recommendedSize).toBe(19);
    const hatch = getVehicleRecommendation('hatchback', 'Hatchback', [18, 19, 20]);
    expect(hatch?.recommendedSize).toBe(18);
  });

  it('returns null when neither type nor label maps to a known vehicle', () => {
    expect(getVehicleRecommendation(undefined, 'Objeto raro')).toBeNull();
  });
});
