'use client';
import { useEffect, type RefObject } from 'react';
import { useWheelDetector } from '@/lib/detect/useWheelDetector';
import { useCalibration } from '@/lib/calibration/context';
import { mapAnchorToViewport, type WheelAnchor } from '@/lib/detect/wheelDetector';

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  onDetected?: (anchor: WheelAnchor) => void;
  onDone?: () => void;
};

/**
 * Lazy-loaded panel that drives MediaPipe over the live `<video>` stream.
 * On accepted vehicle detection it projects front and rear wheels inside the
 * car bounding box, enables dual-wheel AR placement, and dispatches
 * `autoCalibrate`.
 */
export default function WheelDetectorPanel({ videoRef, onDetected, onDone }: Props) {
  const { anchor, status, start, stop } = useWheelDetector(videoRef);
  const { dispatch } = useCalibration();

  useEffect(() => {
    void start();
    return () => stop();
  }, [start, stop]);

  useEffect(() => {
    if (status !== 'detected' || !anchor) return;
    const video = videoRef.current;
    const mapped =
      video && video.clientWidth > 0 && video.clientHeight > 0
        ? mapAnchorToViewport(
            anchor,
            video.videoWidth,
            video.videoHeight,
            video.clientWidth,
            video.clientHeight,
            false,
          )
        : anchor;
    const x = mapped.x * 2 - 1;
    const y = mapped.y * 2 - 1;
    const viewW = video?.clientWidth || 1280;
    const viewH = video?.clientHeight || 720;
    const vpHeight = 2 * 3.6 * Math.tan((22 * Math.PI) / 180);
    const vpWidth = vpHeight * (Math.max(1, viewW) / Math.max(1, viewH));
    const scale = Math.max(0.2, Math.min(2, (mapped.radius * 2 * vpWidth) / 1.67));
    const wheelSpacing =
      mapped.wheelSpacing !== undefined
        ? Math.max(0.18, Math.min(0.9, mapped.wheelSpacing))
        : undefined;

    dispatch({
      type: 'autoCalibrate',
      x,
      y,
      scale,
      confidence: mapped.confidence,
      ...(wheelSpacing !== undefined ? { wheelSpacing, dualMode: true } : {}),
      ...(mapped.rollDeg !== undefined ? { roll: mapped.rollDeg } : {}),
      ...(mapped.rearScale !== undefined ? { rearScale: mapped.rearScale } : {}),
      ...(mapped.yawDeg !== undefined && Math.abs(mapped.yawDeg) > 10 ? { yaw: mapped.yawDeg } : {}),
    });
    onDetected?.(mapped);
    onDone?.();
  }, [status, anchor, videoRef, dispatch, onDetected, onDone]);

  const showBanner = status === 'loading' || status === 'detecting';
  if (!showBanner) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none absolute left-1/2 top-[calc(max(0.75rem,env(safe-area-inset-top))+104px)] z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/10 bg-black/80 px-3.5 py-1.5 text-xs font-semibold text-text-primary shadow-lg backdrop-blur"
    >
      <svg
        className="size-3 animate-spin"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinecap="round"
        aria-hidden="true"
      >
        <path d="M21 12a9 9 0 1 1-6.219-8.56" />
      </svg>
      Buscando rueda…
      <button
        type="button"
        onClick={onDone}
        aria-label="Cancelar detección"
        className="pointer-events-auto -mr-1.5 ml-0.5 inline-flex size-7 items-center justify-center rounded-full bg-white/10 text-text-primary transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
      >
        <svg
          width="10"
          height="10"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
          aria-hidden="true"
        >
          <line x1="18" y1="6" x2="6" y2="18" />
          <line x1="6" y1="6" x2="18" y2="18" />
        </svg>
      </button>
    </div>
  );
}