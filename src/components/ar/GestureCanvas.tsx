'use client';
import { useRef, useCallback, useEffect } from 'react';
import { useCalibration } from '@/lib/calibration/context';

type Point = { x: number; y: number };

const clamp = (val: number, min: number, max: number) => Math.max(min, Math.min(max, val));

export function GestureCanvas() {
  const { calibration, dispatch } = useCalibration();
  const calibRef = useRef(calibration);
  useEffect(() => {
    calibRef.current = calibration;
  }, [calibration]);

  const activePointers = useRef<Map<number, Point>>(new Map());
  const isPinching = useRef(false);
  const lastDist = useRef<number | null>(null);
  const lastAngle = useRef<number | null>(null);

  const onDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    try {
      (e.target as Element).setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unsupported for synthetic events.
    }
    activePointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (activePointers.current.size >= 2) {
      isPinching.current = true;
      lastDist.current = null;
      lastAngle.current = null;
    }
  }, []);

  const onMove = useCallback(
    (e: React.PointerEvent) => {
      const pointers = activePointers.current;
      const prev = pointers.get(e.pointerId);
      if (!prev) return;
      const nextPt = { x: e.clientX, y: e.clientY };
      pointers.set(e.pointerId, nextPt);

      // Defer strictly to 2-finger pinch/tilt whenever more than one pointer is active.
      if (isPinching.current || pointers.size >= 2) {
        return;
      }

      const dx = (nextPt.x - prev.x) / Math.max(1, window.innerWidth);
      const dy = (nextPt.y - prev.y) / Math.max(1, window.innerHeight);
      const current = calibRef.current;
      // Exact 1:1 NDC delta (viewport spans [-1, 1] across screen width/height).
      const nextX = clamp(current.x + dx * 2.0, -1, 1);
      const nextY = clamp(current.y + dy * 2.0, -1, 1);
      calibRef.current = { ...current, x: nextX, y: nextY };
      dispatch({ type: 'set', field: 'x', value: nextX });
      dispatch({ type: 'set', field: 'y', value: nextY });
    },
    [dispatch],
  );

  const endPointer = useCallback((e: React.PointerEvent) => {
    const pointers = activePointers.current;
    pointers.delete(e.pointerId);
    if (pointers.size < 2) {
      lastDist.current = null;
      lastAngle.current = null;
    }
    if (pointers.size === 0) {
      isPinching.current = false;
    }
  }, []);

  const onWheel = useCallback(
    (e: React.WheelEvent) => {
      const current = calibRef.current;
      const step = e.deltaY > 0 ? -0.06 : 0.06;
      const nextScale = clamp(current.scale + step, 0.2, 2);
      calibRef.current = { ...current, scale: nextScale };
      dispatch({ type: 'set', field: 'scale', value: nextScale });
    },
    [dispatch],
  );

  const onTouchStart = useCallback((e: React.TouchEvent) => {
    if (e.touches.length >= 2) {
      isPinching.current = true;
      lastDist.current = null;
      lastAngle.current = null;
    }
  }, []);

  const onTouchMove = useCallback(
    (e: React.TouchEvent) => {
      if (e.touches.length !== 2) return;
      const a = e.touches[0];
      const b = e.touches[1];
      if (!a || !b) return;
      isPinching.current = true;

      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const angle =
        (Math.atan2(b.clientY - a.clientY, b.clientX - a.clientX) * 180) / Math.PI;
      const current = calibRef.current;
      let nextScale = current.scale;
      let nextRoll = current.roll;

      if (lastDist.current !== null && lastDist.current > 0) {
        const ratio = dist / lastDist.current;
        nextScale = clamp(current.scale * ratio, 0.2, 2);
        dispatch({ type: 'set', field: 'scale', value: nextScale });
      }
      if (lastAngle.current !== null) {
        let delta = angle - lastAngle.current;
        if (delta > 180) delta -= 360;
        if (delta < -180) delta += 360;
        // Negate screen-plane angle delta so clockwise twist lowers the right wheel (matches Three.js +Y up).
        nextRoll = clamp(current.roll - delta, -45, 45);
        dispatch({ type: 'set', field: 'roll', value: nextRoll });
      }

      calibRef.current = { ...current, scale: nextScale, roll: nextRoll };
      lastDist.current = dist;
      lastAngle.current = angle;
    },
    [dispatch],
  );

  const onTouchEnd = useCallback((e: React.TouchEvent) => {
    if (e.touches.length < 2) {
      lastDist.current = null;
      lastAngle.current = null;
    }
    if (e.touches.length === 0) {
      isPinching.current = false;
      activePointers.current.clear();
    }
  }, []);

  return (
    <div
      className="absolute inset-0 z-10 cursor-grab touch-none active:cursor-grabbing"
      aria-hidden="true"
      tabIndex={-1}
      onPointerDown={onDown}
      onPointerMove={onMove}
      onPointerUp={endPointer}
      onPointerCancel={endPointer}
      onWheel={onWheel}
      onTouchStart={onTouchStart}
      onTouchMove={onTouchMove}
      onTouchEnd={onTouchEnd}
      onTouchCancel={onTouchEnd}
    />
  );
}
