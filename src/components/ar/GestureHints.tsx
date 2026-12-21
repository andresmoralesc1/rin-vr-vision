'use client';

/**
 * Subtle hint strip positioned cleanly above the expanded bottom sheet so it
 * remains readable over live camera, uploaded photos, and studio demo views.
 */
export function GestureHints() {
  return (
    <div className="pointer-events-none mb-1.5 flex flex-wrap justify-center gap-2 text-[11px] text-white/85 drop-shadow">
      <span className="inline-flex items-center gap-1 rounded-sm bg-black/60 px-2 py-0.5 backdrop-blur-sm">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M5 12h14M12 5l-7 7 7 7" />
        </svg>
        arrastra
      </span>
      <span className="inline-flex items-center gap-1 rounded-sm bg-black/60 px-2 py-0.5 backdrop-blur-sm">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M12 5v14M5 12l7-7 7 7M5 12l7 7 7-7" />
        </svg>
        pellizca / rueda
      </span>
      <span className="inline-flex items-center gap-1 rounded-sm bg-black/60 px-2 py-0.5 backdrop-blur-sm">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M3 12a9 9 0 1 0 9-9" />
          <polyline points="3 5 3 12 10 12" />
        </svg>
        gira
      </span>
    </div>
  );
}
