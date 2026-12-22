'use client';
import Link from 'next/link';

/**
 * Back link to the landing page. Used by both the AR view's
 * pre-grant CameraStage (no header yet) and the granted-state TopBar.
 * Single source of truth so the icon, label and destination never
 * drift between the two surfaces.
 */
export function BackButton() {
  return (
    <Link
      href="/"
      aria-label="Volver al inicio"
      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full border border-white/10 bg-black/45 text-white backdrop-blur-xl transition-all hover:bg-black/65 focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95"
    >
      <svg
        width="20"
        height="20"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <line x1="19" y1="12" x2="5" y2="12" />
        <polyline points="12 19 5 12 12 5" />
      </svg>
    </Link>
  );
}