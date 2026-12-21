'use client';
import { useEffect, useRef } from 'react';
import { formatPriceCop, getRim } from '@/lib/rims/catalog';
import { CALIPER_OPTIONS, FINISH_OPTIONS } from '@/lib/three/materials';
import { buildWhatsAppQuoteUrl, type SavedLook } from '@/lib/rims/favorites';
import { RimIcon } from './RimIcon';

type Props = {
  open: boolean;
  looks: SavedLook[];
  onClose: () => void;
  onApply: (look: SavedLook) => void;
  onDelete: (id: string) => void;
  onSaveCurrent: () => void;
  onCopyShareUrl?: () => void;
  currentQuoteUrl: string;
};

/** Slide-up sheet showing saved rim configurations persisted in localStorage. */
export function FavoritesDrawer({
  open,
  looks,
  onClose,
  onApply,
  onDelete,
  onSaveCurrent,
  onCopyShareUrl,
  currentQuoteUrl,
}: Props) {
  const dialogRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    dialogRef.current?.toggleAttribute('inert', !open);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <>
      <button
        type="button"
        aria-label="Cerrar favoritos"
        onClick={onClose}
        tabIndex={open ? 0 : -1}
        className={`absolute inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-label="Combinaciones guardadas"
        aria-hidden={!open}
        className={`absolute inset-x-0 bottom-0 z-40 mx-auto flex max-h-[82dvh] w-full max-w-md flex-col rounded-t-2xl border-t border-white/10 bg-bg-surface shadow-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        <div className="shrink-0 border-b border-white/10 px-5 py-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" aria-hidden="true" />
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-sm font-semibold text-text-primary">Combinaciones guardadas</h2>
              <p className="text-xs text-text-muted">Compara tus looks, copia el enlace o cotiza.</p>
            </div>
            <button
              type="button"
              onClick={onSaveCurrent}
              className="min-h-[38px] shrink-0 whitespace-nowrap rounded-lg bg-accent-solid px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-accent-solid-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Guardar actual
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {looks.length === 0 ? (
            <div className="rounded-xl border border-dashed border-white/15 px-4 py-8 text-center">
              <p className="text-sm font-medium text-text-primary">Aún no guardaste ninguna combinación</p>
              <p className="mt-1 text-xs text-text-muted">
                Prueba un modelo, color y medida, y toca “Guardar actual”.
              </p>
            </div>
          ) : (
            <ul className="space-y-2.5">
              {looks.map((look) => {
                const rim = getRim(look.modelId);
                const finish = FINISH_OPTIONS.find((f) => f.key === look.finish) ?? FINISH_OPTIONS[0]!;
                const caliper =
                  CALIPER_OPTIONS.find((c) => c.key === look.caliper) ?? CALIPER_OPTIONS[0]!;
                const quoteUrl = buildWhatsAppQuoteUrl({
                  modelLabel: rim.label,
                  finishLabel: finish.label,
                  caliperLabel: caliper.label,
                  rimSize: look.rimSize,
                  dualMode: look.dualMode,
                });

                return (
                  <li
                    key={look.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-white/10 bg-bg-primary/70 p-3"
                  >
                    <button
                      type="button"
                      onClick={() => {
                        onApply(look);
                        onClose();
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                    >
                      <div className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-white/5 text-text-primary">
                        <RimIcon style={rim.style} size={24} />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-text-primary">
                          {rim.label} · {look.rimSize}&quot;
                        </p>
                        <p className="flex items-center gap-1.5 truncate text-xs text-text-muted">
                          <span
                            aria-hidden="true"
                            className={`inline-block size-2.5 rounded-full ring-1 ring-white/25 ${finish.swatchClass}`}
                          />
                          {finish.label}
                          <span aria-hidden="true">·</span>
                          Mordaza {caliper.label.toLowerCase()}
                        </p>
                        <p className="truncate text-[11px] tabular-nums text-zinc-400">
                          {rim.pcd} · {rim.offsetEt} · {formatPriceCop(rim.priceSetCop)}
                        </p>
                      </div>
                    </button>

                    <div className="flex shrink-0 items-center gap-1">
                      <a
                        href={quoteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label={`Cotizar ${rim.label} por WhatsApp`}
                        className="inline-flex size-10 items-center justify-center rounded-lg bg-emerald-600/20 text-emerald-400 transition-colors hover:bg-emerald-600/30 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                      >
                        <svg
                          width="16"
                          height="16"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8v.5z" />
                        </svg>
                      </a>
                      <button
                        type="button"
                        onClick={() => onDelete(look.id)}
                        aria-label={`Eliminar ${rim.label}`}
                        className="inline-flex size-10 items-center justify-center rounded-lg bg-white/5 text-text-muted transition-colors hover:bg-white/10 hover:text-accent-danger focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6l-1 14H6L5 6" />
                          <path d="M10 11v6M14 11v6" />
                        </svg>
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="pb-safe shrink-0 border-t border-white/10 bg-bg-surface px-5 pt-3">
          <div className="flex flex-wrap gap-2">
            <a
              href={currentQuoteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[44px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-emerald-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Cotizar actual
            </a>
            {onCopyShareUrl && (
              <button
                type="button"
                onClick={onCopyShareUrl}
                className="min-h-[44px] rounded-lg border border-white/20 bg-white/5 px-3.5 py-2 text-sm font-medium text-text-primary hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
              >
                Copiar enlace
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] rounded-lg border border-white/20 bg-bg-primary px-4 py-2 text-sm font-medium text-text-primary hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Cerrar
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
