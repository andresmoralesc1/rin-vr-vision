'use client';
import { useCallback, useRef } from 'react';

type Props = {
  percent: number;
  onChange: (next: number) => void;
};

/**
 * Interactive vertical divider for Antes / Después wheel comparison.
 * Left side shows the car's original wheels; right side reveals the 3D rims.
 */
export function SplitCompareSlider({ percent, onChange }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  const updateFromClientX = useCallback(
    (clientX: number) => {
      const rect = containerRef.current?.getBoundingClientRect();
      const left = rect?.left ?? 0;
      const width = Math.max(1, rect?.width ?? window.innerWidth);
      const next = ((clientX - left) / width) * 100;
      onChange(Math.max(4, Math.min(96, next)));
    },
    [onChange],
  );

  return (
    <div ref={containerRef} className="pointer-events-none absolute inset-0 z-20" aria-hidden="false">
      {/* Labels positioned cleanly beneath single-row top bar */}
      <span className="pointer-events-none absolute left-4 top-[calc(max(0.75rem,env(safe-area-inset-top))+64px)] rounded-full border border-white/10 bg-black/55 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xl">
        Antes
      </span>
      <span className="pointer-events-none absolute right-4 top-[calc(max(0.75rem,env(safe-area-inset-top))+64px)] rounded-full bg-white px-3 py-1 text-[11px] font-semibold text-black shadow-lg">
        Después
      </span>

      {/* Draggable vertical bar with 44px touch width */}
      <div
        role="slider"
        tabIndex={0}
        aria-label="Comparar antes y después"
        aria-valuemin={4}
        aria-valuemax={96}
        aria-valuenow={Math.round(percent)}
        style={{ left: `${percent}%` }}
        onPointerDown={(e) => {
          e.stopPropagation();
          draggingRef.current = true;
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // Synthetic or cancelled pointer events may reject capture.
          }
          updateFromClientX(e.clientX);
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          e.stopPropagation();
          updateFromClientX(e.clientX);
        }}
        onPointerUp={(e) => {
          e.stopPropagation();
          draggingRef.current = false;
        }}
        onPointerCancel={() => {
          draggingRef.current = false;
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowLeft') {
            e.preventDefault();
            e.stopPropagation();
            onChange(Math.max(4, percent - 4));
          }
          if (e.key === 'ArrowRight') {
            e.preventDefault();
            e.stopPropagation();
            onChange(Math.min(96, percent + 4));
          }
        }}
        className="pointer-events-auto absolute inset-y-0 w-11 -translate-x-1/2 cursor-ew-resize touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
      >
        <div className="mx-auto h-full w-0.5 bg-white/90 shadow-[0_0_12px_rgba(0,0,0,0.85)]" />
        <div className="absolute left-1/2 top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-white/90 bg-black/65 text-white shadow-xl backdrop-blur-xl">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polyline points="9 18 3 12 9 6" />
            <polyline points="15 6 21 12 15 18" />
          </svg>
        </div>
      </div>
    </div>
  );
}
