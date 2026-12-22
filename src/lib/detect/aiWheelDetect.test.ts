import { describe, expect, it } from 'vitest';
import { buildAnchorFromAiResult } from './aiWheelDetect';

describe('buildAnchorFromAiResult', () => {
  it('converts a valid 2-wheel AI response into a normalized WheelAnchor with pose geometry', () => {
    const result = buildAnchorFromAiResult(
      {
        detected: true,
        vehicleLabel: 'Sedán negro',
        carBox: { x: 0.1, y: 0.28, width: 0.8, height: 0.48 },
        wheels: [
          // Intentionally reversed order to confirm left-to-right sorting
          { cx: 0.74, cy: 0.64, radiusX: 0.08, radiusY: 0.13 },
          { cx: 0.28, cy: 0.64, radiusX: 0.08, radiusY: 0.13 },
        ],
        yawDeg: 18,
        rollDeg: 0,
        rearScale: 1,
        confidence: 0.94,
      },
      1600,
      900,
    );

    expect(result).not.toBeNull();
    expect(result!.vehicleLabel).toBe('Sedán negro');
    expect(result!.anchor.source).toBe('ai');
    expect(result!.anchor.singleWheel).toBeUndefined();
    expect(result!.anchor.x).toBeCloseTo(0.51, 3);
    expect(result!.anchor.y).toBeCloseTo(0.64, 3);
    expect(result!.anchor.wheelSpacing).toBeCloseTo(0.46, 3);
    expect(result!.anchor.frontWheel?.x).toBeCloseTo(0.28, 3);
    expect(result!.anchor.rearWheel?.x).toBeCloseTo(0.74, 3);
    expect(result!.anchor.yawDeg).toBe(18);
    expect(result!.anchor.rollDeg).toBe(0);
    expect(result!.anchor.rearScale).toBe(1);
    expect(result!.anchor.confidence).toBeCloseTo(0.94, 3);
  });

  it('marks single-wheel close-up detections cleanly', () => {
    const result = buildAnchorFromAiResult(
      {
        detected: true,
        vehicleLabel: 'Coupé rojo',
        wheels: [{ cx: 0.5, cy: 0.52, radiusX: 0.18, radiusY: 0.24 }],
        yawDeg: -8,
        confidence: 0.9,
      },
      1200,
      900,
    );

    expect(result).not.toBeNull();
    expect(result!.anchor.singleWheel).toBe(true);
    expect(result!.anchor.wheelSpacing).toBeUndefined();
    expect(result!.anchor.rearWheel).toBeUndefined();
  });

  it('returns null on detected=false, empty wheels, or invalid coordinates', () => {
    expect(buildAnchorFromAiResult({ detected: false, wheels: [] }, 1280, 720)).toBeNull();
    expect(buildAnchorFromAiResult({ detected: true, wheels: [] }, 1280, 720)).toBeNull();
    expect(
      buildAnchorFromAiResult(
        { detected: true, wheels: [{ cx: 1.4, cy: 0.5, radiusX: 0.1, radiusY: 0.1 }] },
        1280,
        720,
      ),
    ).toBeNull();
    expect(buildAnchorFromAiResult(null, 1280, 720)).toBeNull();
  });
});
