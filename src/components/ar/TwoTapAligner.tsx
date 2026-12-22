'use client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { computeScaleFromRadiusNorm, estimateDualWheelPose } from '@/lib/detect/wheelGeometry';

export type TwoTapResult = {
  x: number;
  y: number;
  wheelSpacing: number;
  scale: number;
  roll: number;
};

type Point = { x: number; y: number };

type Props = {
  sourceRef: React.RefObject<HTMLVideoElement | HTMLImageElement | null>;
  contain: boolean;
  rimSize?: 17 | 18 | 19 | 20;
  onApply: (result: TwoTapResult) => void;
  onCancel: () => void;
};

const LOUPE_SIZE = 108;
const LOUPE_ZOOM = 2.2;

/**
 * Interactive 2-tap axle aligner with a live 2.2x precision magnifier loupe.
 * Users tap/drag the center of the front and rear wheels to lock dual-wheel
 * placement, wheelbase spacing, viewport-accurate scale, and road-tilt angle.
 */
export function TwoTapAligner({ sourceRef, contain, rimSize = 19, onApply, onCancel }: Props) {
  const [p1, setP1] = useState<Point | null>(null);
  const [p2, setP2] = useState<Point | null>(null);
  const [dragging, setDragging] = useState<'p1' | 'p2' | null>(null);
  const [loupePos, setLoupePos] = useState<Point | null>(null);
  const [stageSize, setStageSize] = useState({ width: 1280, height: 720 });

  const stageRef = useRef<HTMLDivElement | null>(null);
  const loupeCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const syncSize = () => {
      const rect = stageRef.current?.getBoundingClientRect();
      if (rect && rect.width > 0 && rect.height > 0) {
        setStageSize({ width: rect.width, height: rect.height });
      }
    };
    syncSize();
    window.addEventListener('resize', syncSize);
    window.addEventListener('orientationchange', syncSize);
    return () => {
      window.removeEventListener('resize', syncSize);
      window.removeEventListener('orientationchange', syncSize);
    };
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCancel();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onCancel]);

  const toNormalized = useCallback((clientX: number, clientY: number): Point => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0 || rect.height === 0) return { x: 0.5, y: 0.5 };
    return {
      x: Math.max(0.02, Math.min(0.98, (clientX - rect.left) / rect.width)),
      y: Math.max(0.02, Math.min(0.98, (clientY - rect.top) / rect.height)),
    };
  }, []);

  // Draw zoomed source frame into the circular loupe canvas while dragging.
  useEffect(() => {
    if (!loupePos) return;
    const canvas = loupeCanvasRef.current;
    const source = sourceRef.current;
    const rect = stageRef.current?.getBoundingClientRect();
    if (!canvas || !source || !rect) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isVideo = source instanceof HTMLVideoElement;
    const sw = isVideo ? source.videoWidth : source.naturalWidth;
    const sh = isVideo ? source.videoHeight : source.naturalHeight;
    if (!sw || !sh) return;

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, LOUPE_SIZE, LOUPE_SIZE);

    const fitScale = contain
      ? Math.min(rect.width / sw, rect.height / sh)
      : Math.max(rect.width / sw, rect.height / sh);
    const renderedW = sw * fitScale;
    const renderedH = sh * fitScale;
    const offsetX = (rect.width - renderedW) / 2;
    const offsetY = (rect.height - renderedH) / 2;

    const viewX = loupePos.x * rect.width;
    const viewY = loupePos.y * rect.height;
    const srcCenterX = (viewX - offsetX) / fitScale;
    const srcCenterY = (viewY - offsetY) / fitScale;
    const sampleW = LOUPE_SIZE / (fitScale * LOUPE_ZOOM);
    const sampleH = LOUPE_SIZE / (fitScale * LOUPE_ZOOM);

    try {
      ctx.drawImage(
        source,
        srcCenterX - sampleW / 2,
        srcCenterY - sampleH / 2,
        sampleW,
        sampleH,
        0,
        0,
        LOUPE_SIZE,
        LOUPE_SIZE,
      );
    } catch {
      // Ignore tainted canvas draws if any.
    }
  }, [loupePos, sourceRef, contain]);

  const handleStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture is unavailable.
    }
    const pt = toNormalized(e.clientX, e.clientY);
    if (!p1) {
      setP1(pt);
      setDragging('p1');
      setLoupePos(pt);
      return;
    }
    if (!p2) {
      setP2(pt);
      setDragging('p2');
      setLoupePos(pt);
      return;
    }
    const d1 = Math.hypot(pt.x - p1.x, pt.y - p1.y);
    const d2 = Math.hypot(pt.x - p2.x, pt.y - p2.y);
    if (d1 <= d2) {
      setP1(pt);
      setDragging('p1');
    } else {
      setP2(pt);
      setDragging('p2');
    }
    setLoupePos(pt);
  };

  const handleStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!dragging) return;
    const pt = toNormalized(e.clientX, e.clientY);
    if (dragging === 'p1') setP1(pt);
    else setP2(pt);
    setLoupePos(pt);
  };

  const handleStagePointerUp = () => {
    setDragging(null);
    setLoupePos(null);
  };

  const livePose = useMemo(() => {
    if (!p1 || !p2) return null;
    const left = p1.x <= p2.x ? p1 : p2;
    const right = p1.x <= p2.x ? p2 : p1;
    const defaultRadius = Math.max(0.05, Math.min(0.18, (right.x - left.x) * 0.14));
    return estimateDualWheelPose(
      { cx: left.x, cy: left.y, rx: defaultRadius, ry: defaultRadius },
      { cx: right.x, cy: right.y, rx: defaultRadius, ry: defaultRadius },
      stageSize.width,
      stageSize.height,
    );
  }, [p1, p2, stageSize]);

  const liveRadiusNorm = useMemo(() => {
    if (!p1 || !p2) return 0;
    const spacing = Math.max(0.18, Math.min(0.9, Math.abs(p2.x - p1.x)));
    return Math.max(0.045, Math.min(0.16, spacing * 0.125));
  }, [p1, p2]);

  const handleApply = () => {
    if (!p1 || !p2) return;
    const rect = stageRef.current?.getBoundingClientRect();
    const viewW = rect?.width || stageSize.width;
    const viewH = rect?.height || stageSize.height;

    const left = p1.x <= p2.x ? p1 : p2;
    const right = p1.x <= p2.x ? p2 : p1;

    const centerX = (left.x + right.x) / 2;
    const centerY = (left.y + right.y) / 2;
    const wheelSpacing = Math.max(0.18, Math.min(0.9, right.x - left.x));
    const estRadiusNorm = Math.max(0.045, Math.min(0.16, wheelSpacing * 0.125));
    const pose = estimateDualWheelPose(
      { cx: left.x, cy: left.y, rx: estRadiusNorm, ry: estRadiusNorm },
      { cx: right.x, cy: right.y, rx: estRadiusNorm, ry: estRadiusNorm },
      viewW,
      viewH,
    );

    const scale = computeScaleFromRadiusNorm(estRadiusNorm, viewW, viewH, rimSize);

    onApply({
      x: centerX * 2 - 1,
      y: centerY * 2 - 1,
      wheelSpacing,
      scale,
      roll: pose.rollDeg,
    });
  };

  const instruction = !p1
    ? 'Toca el centro de la rueda delantera'
    : !p2
      ? 'Ahora toca el centro de la rueda trasera'
      : 'Arrastra los puntos para afinar o aplica la alineación';

  return (
    <div
      ref={stageRef}
      role="application"
      aria-label="Alineación táctil de dos ruedas"
      onPointerDown={handleStagePointerDown}
      onPointerMove={handleStagePointerMove}
      onPointerUp={handleStagePointerUp}
      onPointerCancel={handleStagePointerUp}
      className="absolute inset-0 z-40 cursor-crosshair touch-none bg-black/25"
    >
      {/* Connecting axle guide line */}
      {p1 && p2 && (
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
          <line
            x1={`${p1.x * 100}%`}
            y1={`${p1.y * 100}%`}
            x2={`${p2.x * 100}%`}
            y2={`${p2.y * 100}%`}
            stroke="rgba(255,255,255,0.85)"
            strokeWidth="1.5"
            strokeDasharray="6 5"
          />
        </svg>
      )}

      {/* Draggable wheel center pins + live estimated wheel preview rings */}
      {[
        { key: 'p1', pt: p1, label: '1' },
        { key: 'p2', pt: p2, label: '2' },
      ].map(({ key, pt, label }) =>
        pt ? (
          <div key={key}>
            {p1 && p2 && liveRadiusNorm > 0 && (
              <div
                aria-hidden="true"
                style={{
                  left: `${pt.x * 100}%`,
                  top: `${pt.y * 100}%`,
                  width: `${liveRadiusNorm * 200}%`,
                }}
                className="pointer-events-none absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-dashed border-white/55 bg-white/5"
              />
            )}
            <div
              style={{ left: `${pt.x * 100}%`, top: `${pt.y * 100}%` }}
              className="pointer-events-none absolute flex size-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white bg-black/50 text-xs font-semibold text-white shadow-lg backdrop-blur-sm"
            >
              {label}
            </div>
          </div>
        ) : null,
      )}

      {/* Precision 2.2x magnifier loupe positioned clear of notched top instruction bar */}
      {loupePos && (
        <div
          style={{
            left: `clamp(64px, ${loupePos.x * 100}%, calc(100% - 64px))`,
            top: `max(calc(env(safe-area-inset-top, 0px) + 140px), calc(${loupePos.y * 100}% - 84px))`,
            width: LOUPE_SIZE,
            height: LOUPE_SIZE,
          }}
          className="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 overflow-hidden rounded-full border-2 border-white shadow-2xl"
        >
          <canvas ref={loupeCanvasRef} width={LOUPE_SIZE} height={LOUPE_SIZE} className="size-full" />
          <div
            aria-hidden="true"
            className="absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-white/80"
          />
          <div
            aria-hidden="true"
            className="absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-white/80"
          />
        </div>
      )}

      {/* Top instruction bar */}
      <div className="pt-safe pointer-events-none absolute inset-x-4 top-2 flex flex-col items-center gap-1.5">
        <div className="rounded-full border border-white/10 bg-black/60 px-4 py-2 text-center text-xs font-medium text-white shadow-xl backdrop-blur-xl">
          {instruction}
        </div>
        {livePose && (
          <div className="rounded-full border border-white/10 bg-black/60 px-3 py-1 text-[11px] font-medium tabular-nums text-white/90 backdrop-blur-xl">
            Inclinación eje: {livePose.rollDeg > 0 ? `+${livePose.rollDeg.toFixed(1)}` : livePose.rollDeg.toFixed(1)}°
          </div>
        )}
      </div>

      {/* Bottom confirm / reset / cancel bar */}
      <div
        onPointerDown={(e) => e.stopPropagation()}
        className="absolute inset-x-4 bottom-[max(1.25rem,env(safe-area-inset-bottom))] mx-auto flex max-w-sm items-center justify-center gap-2 rounded-full border border-white/10 bg-black/60 p-1.5 shadow-2xl backdrop-blur-xl"
      >
        <button
          type="button"
          onClick={onCancel}
          className="min-h-[44px] flex-1 rounded-full px-4 py-2 text-xs font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
        >
          Cancelar
        </button>
        {(p1 || p2) && (
          <button
            type="button"
            onClick={() => {
              setP1(null);
              setP2(null);
            }}
            className="min-h-[44px] rounded-full bg-white/10 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
          >
            Reiniciar
          </button>
        )}
        <button
          type="button"
          onClick={handleApply}
          disabled={!p1 || !p2}
          className="min-h-[44px] flex-1 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black transition-colors hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-40"
        >
          Aplicar
        </button>
      </div>
    </div>
  );
}
