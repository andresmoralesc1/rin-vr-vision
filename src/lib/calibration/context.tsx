'use client';
import { createContext, useCallback, useContext, useRef, useState } from 'react';
import {
  calibrationReducer,
  INITIAL_CALIBRATION,
  type Calibration,
  type CalibrationAction,
} from './reducer';

type HistoryState = {
  past: Calibration[];
  present: Calibration;
  future: Calibration[];
};

const MAX_HISTORY = 25;
const COALESCE_MS = 380;

type Ctx = {
  calibration: Calibration;
  dispatch: React.Dispatch<CalibrationAction>;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
};

const CalibrationCtx = createContext<Ctx | null>(null);

export function CalibrationProvider({ children }: { children: React.ReactNode }) {
  const [history, setHistory] = useState<HistoryState>({
    past: [],
    present: INITIAL_CALIBRATION,
    future: [],
  });
  const lastActionRef = useRef<{ type: string; field?: string; at: number } | null>(null);

  const dispatch = useCallback((action: CalibrationAction) => {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    setHistory((prev) => {
      const next = calibrationReducer(prev.present, action);
      if (Object.is(next, prev.present)) return prev;

      // Don't clutter undo history with continuous spin toggle states.
      if (action.type === 'spin') {
        return { ...prev, present: next };
      }

      const last = lastActionRef.current;
      const actionField = action.type === 'set' ? action.field : undefined;
      const coalesceWindow = action.type === 'autoCalibrate' ? 800 : COALESCE_MS;
      const shouldCoalesce =
        last !== null &&
        now - last.at < coalesceWindow &&
        last.type === action.type &&
        last.field === actionField &&
        (action.type === 'set' || action.type === 'autoCalibrate');

      lastActionRef.current = { type: action.type, field: actionField, at: now };

      if (shouldCoalesce) {
        return { ...prev, present: next, future: [] };
      }

      const nextPast = [...prev.past, prev.present].slice(-MAX_HISTORY);
      return { past: nextPast, present: next, future: [] };
    });
  }, []);

  const undo = useCallback(() => {
    lastActionRef.current = null;
    setHistory((prev) => {
      if (prev.past.length === 0) return prev;
      const previous = prev.past[prev.past.length - 1]!;
      return {
        past: prev.past.slice(0, -1),
        present: previous,
        future: [prev.present, ...prev.future].slice(0, MAX_HISTORY),
      };
    });
  }, []);

  const redo = useCallback(() => {
    lastActionRef.current = null;
    setHistory((prev) => {
      if (prev.future.length === 0) return prev;
      const next = prev.future[0]!;
      return {
        past: [...prev.past, prev.present].slice(-MAX_HISTORY),
        present: next,
        future: prev.future.slice(1),
      };
    });
  }, []);

  return (
    <CalibrationCtx.Provider
      value={{
        calibration: history.present,
        dispatch,
        canUndo: history.past.length > 0,
        canRedo: history.future.length > 0,
        undo,
        redo,
      }}
    >
      {children}
    </CalibrationCtx.Provider>
  );
}

export function useCalibration() {
  const ctx = useContext(CalibrationCtx);
  if (!ctx) throw new Error('useCalibration must be used within CalibrationProvider');
  return ctx;
}
