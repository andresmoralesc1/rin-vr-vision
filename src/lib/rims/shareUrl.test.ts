import { describe, it, expect } from 'vitest';
import { INITIAL_CALIBRATION } from '@/lib/calibration/reducer';
import { buildShareUrl, encodeCalibrationToQuery, parseCalibrationFromQuery } from './shareUrl';

describe('shareUrl', () => {
  it('round-trips a custom configuration through URL query parameters', () => {
    const custom = {
      ...INITIAL_CALIBRATION,
      modelId: 'mesh-y10' as const,
      finish: 'bronze' as const,
      caliper: 'yellow' as const,
      rimSize: 20 as const,
      dualMode: true,
      yaw: -14,
      roll: 4,
      rearScale: 0.88,
    };

    const query = encodeCalibrationToQuery(custom);
    const parsed = parseCalibrationFromQuery(`?${query}`);

    expect(parsed.modelId).toBe('mesh-y10');
    expect(parsed.finish).toBe('bronze');
    expect(parsed.caliper).toBe('yellow');
    expect(parsed.rimSize).toBe(20);
    expect(parsed.dualMode).toBe(true);
    expect(parsed.yaw).toBe(-14);
    expect(parsed.roll).toBe(4);
    expect(parsed.rearScale).toBeCloseTo(0.88, 2);
  });

  it('ignores invalid model, finish, caliper, and out-of-range numeric values', () => {
    const parsed = parseCalibrationFromQuery(
      '?model=fake&finish=rainbow&caliper=neon&size=99&yaw=999&rear=5',
    );
    expect(parsed.modelId).toBeUndefined();
    expect(parsed.finish).toBeUndefined();
    expect(parsed.caliper).toBeUndefined();
    expect(parsed.rimSize).toBeUndefined();
    expect(parsed.yaw).toBe(180);
    expect(parsed.rearScale).toBe(1.3);
  });

  it('builds a complete share URL with the provided origin', () => {
    const url = buildShareUrl(INITIAL_CALIBRATION, 'https://example.com');
    expect(url).toMatch(/^https:\/\/example\.com\/app\?/);
    expect(url).toContain('model=quaternius-5spoke');
  });
});
