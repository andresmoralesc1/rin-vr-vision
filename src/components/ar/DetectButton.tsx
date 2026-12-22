'use client';
import dynamic from 'next/dynamic';
import { useState, type RefObject } from 'react';
import type { WheelAnchor } from '@/lib/detect/wheelDetector';

// Lazy-load: the panel pulls in MediaPipe (~9 MB WASM + tflite). Only
// fetch when the user actually presses the button.
const WheelDetectorPanel = dynamic(() => import('./WheelDetectorPanel'), {
  ssr: false,
  loading: () => null,
});

type Props = {
  videoRef: RefObject<HTMLVideoElement | null>;
  onDetected?: (anchor: WheelAnchor) => void;
  /** Optional static-image handler for photo/demo modes where videoRef is null. */
  onDetectImage?: () => void;
  /** Loading flag for static-image detection mode. */
  detectingImage?: boolean;
};

export function DetectButton({
  videoRef,
  onDetected,
  onDetectImage,
  detectingImage = false,
}: Props) {
  const [active, setActive] = useState(false);
  const isImageMode = Boolean(onDetectImage);
  const isBusy = isImageMode ? detectingImage : active;

  return (
    <>
      <button
        type="button"
        onClick={() => {
          if (onDetectImage) {
            onDetectImage();
          } else {
            setActive((a) => !a);
          }
        }}
        disabled={isImageMode && detectingImage}
        aria-pressed={isBusy}
        aria-label="Detectar rueda automáticamente"
        className={`inline-flex min-h-[40px] items-center gap-2 rounded-full border px-4 py-2 text-xs font-medium backdrop-blur-xl transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white/60 active:scale-95 disabled:opacity-70 ${
          isBusy
            ? 'border-white bg-white text-black'
            : 'border-white/10 bg-black/45 text-white hover:bg-black/65'
        }`}
      >
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <circle cx="12" cy="12" r="9" />
          <circle cx="12" cy="12" r="4" />
          <line x1="12" y1="2" x2="12" y2="5" />
          <line x1="12" y1="19" x2="12" y2="22" />
          <line x1="2" y1="12" x2="5" y2="12" />
          <line x1="19" y1="12" x2="22" y2="12" />
        </svg>
        {isBusy ? 'Detectando…' : 'Auto'}
      </button>
      {!isImageMode && active && (
        <WheelDetectorPanel
          videoRef={videoRef}
          onDetected={onDetected}
          onDone={() => setActive(false)}
        />
      )}
    </>
  );
}