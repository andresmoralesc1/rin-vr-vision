import { describe, it, expect, vi, beforeEach } from 'vitest';
import { renderHook, act } from '@testing-library/react';
import { useCamera } from './useCamera';

const mockStream = { getTracks: () => [] } as unknown as MediaStream;

beforeEach(() => {
  Object.defineProperty(global.navigator, 'mediaDevices', {
    value: { getUserMedia: vi.fn() },
    writable: true,
    configurable: true,
  });
});

describe('useCamera', () => {
  it('starts at idle', () => {
    const { result } = renderHook(() => useCamera());
    expect(result.current.status).toBe('idle');
  });

  it('transitions to granted on success', async () => {
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockResolvedValue(mockStream);
    const { result } = renderHook(() => useCamera());
    await act(async () => { await result.current.request(); });
    expect(result.current.status).toBe('granted');
    expect(result.current.stream).toBe(mockStream);
  });

  it('transitions to denied on error', async () => {
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockRejectedValue(new Error('denied'));
    const { result } = renderHook(() => useCamera());
    await act(async () => { await result.current.request(); });
    expect(result.current.status).toBe('denied');
    expect(result.current.error?.message).toBe('denied');
  });

  it('stops late tracks and stays idle if stop() runs before getUserMedia resolves', async () => {
    const stopTrack = vi.fn();
    const lateStream = { getTracks: () => [{ stop: stopTrack }] } as unknown as MediaStream;
    let resolveMedia!: (s: MediaStream) => void;
    (navigator.mediaDevices.getUserMedia as ReturnType<typeof vi.fn>).mockReturnValue(
      new Promise<MediaStream>((resolve) => {
        resolveMedia = resolve;
      }),
    );

    const { result } = renderHook(() => useCamera());
    let pending!: Promise<void>;
    act(() => {
      pending = result.current.request();
    });
    expect(result.current.status).toBe('requesting');

    act(() => {
      result.current.stop();
    });
    expect(result.current.status).toBe('idle');

    await act(async () => {
      resolveMedia(lateStream);
      await pending;
    });

    expect(stopTrack).toHaveBeenCalledTimes(1);
    expect(result.current.status).toBe('idle');
    expect(result.current.stream).toBeNull();
  });
});