'use client';

export type FramingGuideProps = {
  /** Optional subtle lighting or tilt coaching hint (only shown when needed). */
  qualityHint?: string | null;
};

/**
 * Whisper-quiet side-profile silhouette guide shown while scanning for a car
 * in live camera mode so users frame both wheels straight and at the right distance.
 */
export function FramingGuide({ qualityHint }: FramingGuideProps) {
  return (
    <div
      className="pointer-events-none absolute inset-0 z-10 flex flex-col items-center justify-center px-6"
      aria-hidden="true"
    >
      <div className="relative flex w-full max-w-md flex-col items-center">
        {/* Corner brackets */}
        <svg
          viewBox="0 0 360 160"
          fill="none"
          className="h-auto w-full max-w-[340px] opacity-40"
        >
          {/* Minimal 4 corner brackets */}
          <path d="M8 38V14a6 6 0 0 1 6-6h26" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M352 38V14a6 6 0 0 0-6-6h-26" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M8 122v24a6 6 0 0 0 6 6h26" stroke="white" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M352 122v24a6 6 0 0 1-6 6h-26" stroke="white" strokeWidth="1.8" strokeLinecap="round" />

          {/* Ghost side-profile car contour */}
          <path
            d="M42 108 L46 84 C52 76 74 72 102 68 L138 40 C152 32 212 31 236 42 L268 68 C294 72 312 78 318 90 L320 108"
            stroke="white"
            strokeWidth="1.25"
            strokeDasharray="5 5"
            strokeLinecap="round"
            opacity="0.65"
          />
          {/* Subtle road baseline */}
          <line
            x1="34"
            y1="130"
            x2="326"
            y2="130"
            stroke="white"
            strokeWidth="1"
            strokeDasharray="3 5"
            opacity="0.35"
          />
          {/* Target wheel rings */}
          <circle
            cx="98"
            cy="112"
            r="22"
            stroke="white"
            strokeWidth="1.4"
            strokeDasharray="4 4"
            opacity="0.85"
          />
          <circle cx="98" cy="112" r="3" fill="white" opacity="0.6" />
          <circle
            cx="262"
            cy="112"
            r="22"
            stroke="white"
            strokeWidth="1.4"
            strokeDasharray="4 4"
            opacity="0.85"
          />
          <circle cx="262" cy="112" r="3" fill="white" opacity="0.6" />
        </svg>

        {qualityHint && (
          <div className="mt-3 inline-flex items-center gap-1.5 rounded-full border border-amber-300/25 bg-black/65 px-3 py-1 text-[11px] font-medium text-amber-200 backdrop-blur-xl">
            <span className="size-1.5 rounded-full bg-amber-300" />
            <span>{qualityHint}</span>
          </div>
        )}
      </div>
    </div>
  );
}
