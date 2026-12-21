import { describe, it, expect } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { CalibrationProvider, useCalibration } from './context';

describe('useCalibration', () => {
  it('returns the default calibration state inside a provider', () => {
    const { result } = renderHook(() => useCalibration(), { wrapper: CalibrationProvider });
    expect(result.current.calibration.x).toBe(0);
    expect(result.current.calibration.scale).toBe(0.6);
    expect(result.current.calibration.finish).toBe('chrome');
    expect(result.current.calibration.modelId).toBeTruthy();
  });

  it('exposes a working dispatch', () => {
    const { result } = renderHook(() => useCalibration(), { wrapper: CalibrationProvider });
    act(() => {
      result.current.dispatch({ type: 'finish', value: 'silver' });
    });
    expect(result.current.calibration.finish).toBe('silver');
  });

  it('supports undo and redo across calibration edits', () => {
    const { result } = renderHook(() => useCalibration(), { wrapper: CalibrationProvider });
    expect(result.current.canUndo).toBe(false);
    expect(result.current.canRedo).toBe(false);

    act(() => {
      result.current.dispatch({ type: 'finish', value: 'bronze' });
    });
    expect(result.current.calibration.finish).toBe('bronze');
    expect(result.current.canUndo).toBe(true);

    act(() => {
      result.current.undo();
    });
    expect(result.current.calibration.finish).toBe('chrome');
    expect(result.current.canRedo).toBe(true);

    act(() => {
      result.current.redo();
    });
    expect(result.current.calibration.finish).toBe('bronze');
  });

  it('throws when used outside a CalibrationProvider', () => {
    // Suppress the React error boundary log — this throw is expected.
    const consoleErr = console.error;
    console.error = () => {};
    expect(() => renderHook(() => useCalibration())).toThrow(/CalibrationProvider/);
    console.error = consoleErr;
  });
});
