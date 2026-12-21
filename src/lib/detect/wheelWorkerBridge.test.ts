import { describe, expect, it, vi } from 'vitest';
import { createWheelDetectorBridge } from './wheelWorkerBridge';

describe('createWheelDetectorBridge', () => {
  it('falls back to main-thread detector and computes dual-wheel pose when no worker is configured', async () => {
    const fallbackDetect = vi.fn(async () => [
      { cx: 0.22, cy: 0.63, rx: 0.068, ry: 0.07 },
      { cx: 0.78, cy: 0.63, rx: 0.065, ry: 0.068 },
    ]);

    const bridge = createWheelDetectorBridge({ fallbackDetect, minIntervalMs: 100 });
    const res = await bridge.detect(1200, 896, 1000);

    expect(res).not.toBeNull();
    expect(res?.backend).toBe('fallback');
    expect(res?.wheels).toHaveLength(2);
    expect(res?.pose).not.toBeNull();
    expect(res?.pose?.rollDeg).toBe(0);
    expect(fallbackDetect).toHaveBeenCalledTimes(1);

    // Frame inside minIntervalMs is skipped cleanly.
    const skipped = await bridge.detect(1200, 896, 1040);
    expect(skipped).toBeNull();
    expect(fallbackDetect).toHaveBeenCalledTimes(1);

    bridge.dispose();
  });

  it('uses custom workerFactory when available and gracefully falls back on error', async () => {
    const fallbackDetect = vi.fn(async () => [{ cx: 0.5, cy: 0.6, rx: 0.08, ry: 0.08 }]);
    const bridge = createWheelDetectorBridge({
      workerFactory: () => {
        throw new Error('Worker blocked');
      },
      fallbackDetect,
      minIntervalMs: 0,
    });

    const res = await bridge.detect(1280, 720, 500);
    expect(res?.backend).toBe('fallback');
    expect(res?.wheels).toHaveLength(1);
    expect(res?.pose).toBeNull();
    expect(fallbackDetect).toHaveBeenCalledTimes(1);

    bridge.dispose();
  });
});
