import { describe, it, expect } from 'vitest';
import { mapAnchorToViewport, type WheelAnchor } from './wheelDetector';

const SAMPLE_ANCHOR: WheelAnchor = {
  x: 0.5,
  y: 0.5,
  radius: 0.1,
  confidence: 0.9,
  source: 'detected',
  wheelSpacing: 0.4,
  frontWheel: { x: 0.3, y: 0.5 },
  rearWheel: { x: 0.7, y: 0.5 },
  carBox: { x: 0.2, y: 0.3, width: 0.6, height: 0.4 },
};

describe('mapAnchorToViewport', () => {
  it('preserves center point when aspect ratios match', () => {
    const mapped = mapAnchorToViewport(SAMPLE_ANCHOR, 1600, 900, 800, 450, false);
    expect(mapped.x).toBeCloseTo(0.5, 4);
    expect(mapped.y).toBeCloseTo(0.5, 4);
    expect(mapped.wheelSpacing).toBeCloseTo(0.4, 4);
  });

  it('maps wide source into letterboxed portrait viewport when contain=true', () => {
    // 1000x500 image inside 500x500 box => rendered 500x250 centered vertically (offsetY=125).
    const mapped = mapAnchorToViewport(
      { ...SAMPLE_ANCHOR, y: 0 },
      1000,
      500,
      500,
      500,
      true,
    );
    expect(mapped.y).toBeCloseTo(0.25, 4);
    expect(mapped.carBox?.height).toBeCloseTo(0.2, 4);
  });

  it('expands horizontal coordinates when cropped by object-cover (contain=false)', () => {
    // 1000x500 image inside 500x500 box => rendered 1000x500 centered horizontally (offsetX=-250).
    const mapped = mapAnchorToViewport(SAMPLE_ANCHOR, 1000, 500, 500, 500, false);
    expect(mapped.x).toBeCloseTo(0.5, 4);
    expect(mapped.wheelSpacing).toBeCloseTo(0.8, 4);
  });
});
