'use client';

/**
 * Subtle hint strip positioned cleanly above the expanded bottom sheet so it
 * remains readable over live camera, uploaded photos, and studio demo views.
 */
export function GestureHints() {
  return (
    <div className="pointer-events-none mb-1 flex items-center justify-center gap-3 rounded-full border border-white/10 bg-black/50 px-4 py-1.5 text-[11px] font-medium text-white/85 backdrop-blur-xl">
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14M12 5l-7 7 7 7" />
        </svg>
        arrastra
      </span>
      <span aria-hidden="true" className="text-white/30">·</span>
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12l7-7 7 7M5 12l7 7 7-7" />
        </svg>
        pellizca / rueda
      </span>
      <span aria-hidden="true" className="text-white/30">·</span>
      <span className="inline-flex items-center gap-1 whitespace-nowrap">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9" />
          <polyline points="3 5 3 12 10 12" />
        </svg>
        gira
      </span>
    </div>
  );
}
