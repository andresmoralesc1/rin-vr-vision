'use client';
import { useState } from 'react';
import { useCalibration } from '@/lib/calibration/context';
import { RIM_SIZES } from '@/lib/calibration/reducer';
import { CALIPER_OPTIONS, FINISH_OPTIONS } from '@/lib/three/materials';

/**
 * Selector for all PBR metallic rim finishes, 5 brake caliper colors,
 * and 4 visual rim diameter presets (17"–20").
 */
export function RimCarousel({ compact = false }: { compact?: boolean }) {
  const { calibration, dispatch } = useCalibration();
  const [detailsOpen, setDetailsOpen] = useState(!compact);
  const activeCaliper =
    CALIPER_OPTIONS.find((c) => c.key === calibration.caliper) ?? CALIPER_OPTIONS[0]!;

  return (
    <div className="flex flex-col gap-1.5">
      {/* Metallic rim finishes */}
      <div className="flex items-center gap-1">
        {compact && (
          <button
            type="button"
            onClick={() => setDetailsOpen((v) => !v)}
            aria-expanded={detailsOpen}
            aria-label="Cambiar medida de rin y color de mordaza"
            className={`inline-flex min-h-[48px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-2.5 text-[10px] font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
              detailsOpen
                ? 'bg-white/15 text-text-primary'
                : 'bg-white/5 text-text-muted hover:bg-white/10 hover:text-text-primary'
            }`}
          >
            <span className="flex items-center gap-1">
              <span
                aria-hidden="true"
                className={`size-2.5 rounded-full ring-1 ring-white/40 ${activeCaliper.swatchClass}`}
              />
              <span>{calibration.rimSize}&quot;</span>
            </span>
            <span className="whitespace-nowrap">Medida</span>
          </button>
        )}

        <div
          className="scroll-fade-x flex flex-1 items-center gap-1 overflow-x-auto px-2 pb-0.5 pt-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="radiogroup"
          aria-label="Acabado"
        >
          {FINISH_OPTIONS.map((f) => {
            const selected = calibration.finish === f.key;
            return (
              <button
                key={f.key}
                type="button"
                onClick={() => dispatch({ type: 'finish', value: f.key })}
                aria-pressed={selected}
                className="flex min-h-[48px] min-w-[54px] shrink-0 flex-col items-center justify-center gap-1 rounded-lg px-1.5 py-1 transition-opacity hover:opacity-90 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
              >
                <span
                  aria-hidden="true"
                  className={`size-8 rounded-full ring-offset-2 ring-offset-bg-surface ${f.swatchClass} ${
                    selected ? 'ring-2 ring-accent-primary' : 'ring-1 ring-white/20'
                  }`}
                />
                <span
                  className={`whitespace-nowrap text-[10px] font-medium ${
                    selected ? 'text-text-primary' : 'text-text-muted'
                  }`}
                >
                  {f.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Brake caliper + rim diameter row */}
      {(!compact || detailsOpen) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-1 pt-1.5">
          <div className="flex items-center gap-0.5" role="group" aria-label="Color de mordaza">
            <span className="mr-1 shrink-0 text-[11px] font-medium text-text-muted">Mordaza</span>
            {CALIPER_OPTIONS.map((c) => {
              const active = calibration.caliper === c.key;
              return (
                <button
                  key={c.key}
                  type="button"
                  aria-label={`Mordaza ${c.label}`}
                  aria-pressed={active}
                  onClick={() => dispatch({ type: 'caliper', value: c.key })}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                >
                  <span
                    aria-hidden="true"
                    className={`size-5 rounded-full transition-transform hover:scale-110 ${c.swatchClass} ${
                      active
                        ? 'ring-2 ring-white ring-offset-2 ring-offset-bg-surface'
                        : 'ring-1 ring-white/25'
                    }`}
                  />
                </button>
              );
            })}
          </div>

          <div
            className="flex items-center gap-0.5 rounded-md bg-white/5 p-0.5"
            role="group"
            aria-label="Medida de rin"
          >
            {RIM_SIZES.map((sz) => {
              const active = calibration.rimSize === sz;
              return (
                <button
                  key={sz}
                  type="button"
                  aria-pressed={active}
                  onClick={() => dispatch({ type: 'rimSize', value: sz })}
                  className={`min-h-[34px] min-w-[38px] rounded-sm px-2 py-1 text-[11px] font-semibold tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                    active ? 'bg-accent-solid text-white' : 'text-text-muted hover:text-white'
                  }`}
                >
                  {sz}&quot;
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
