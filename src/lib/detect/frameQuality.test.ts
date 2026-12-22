import { describe, expect, it } from 'vitest';
import { evaluateFrameQuality } from './frameQuality';

describe('frameQuality', () => {
  it('flags dark scenes', () => {
    const res = evaluateFrameQuality(0.12, 0);
    expect(res.issue).toBe('dark');
    expect(res.hint).toContain('Poca luz');
  });

  it('flags overexposed scenes', () => {
    const res = evaluateFrameQuality(0.92, 0);
    expect(res.issue).toBe('overexposed');
    expect(res.hint).toContain('contraluz');
  });

  it('flags tilted phone when lighting is good', () => {
    const res = evaluateFrameQuality(0.5, 18);
    expect(res.issue).toBe('tilted');
    expect(res.hint).toContain('Endereza');
  });

  it('returns null hint when lighting and level are good', () => {
    const res = evaluateFrameQuality(0.52, 4);
    expect(res.issue).toBeNull();
    expect(res.hint).toBeNull();
  });
});
