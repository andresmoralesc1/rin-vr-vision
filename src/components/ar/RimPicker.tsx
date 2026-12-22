'use client';
import { useState } from 'react';
import { useCalibration } from '@/lib/calibration/context';
import { CATALOG } from '@/lib/rims/catalog';
import {
  getVehicleById,
  isRimCompatibleWithVehicle,
  VEHICLES,
} from '@/lib/rims/vehicles';
import { RimIcon } from './RimIcon';

const PCD_FILTERS = ['Todos', '5x112', '5x114.3', '5x120', '6x139.7'] as const;
type PcdFilter = (typeof PCD_FILTERS)[number];

/**
 * Scrollable model selector displaying all 10 forged rim designs with crisp
 * vector spoke previews, bolt-pattern (PCD) filtering, and a compact vehicle
 * fitment dropdown (YMM style) that filters guaranteed-compatible wheels.
 */
export function RimPicker({ compact = false }: { compact?: boolean }) {
  const { calibration, dispatch } = useCalibration();
  const [pcd, setPcd] = useState<PcdFilter>('Todos');
  const [vehicleId, setVehicleId] = useState<string>('');
  const [filtersOpen, setFiltersOpen] = useState(!compact);

  const selectedVehicle = getVehicleById(vehicleId || null);
  const hasActiveFilter = Boolean(selectedVehicle) || pcd !== 'Todos';

  const visible = selectedVehicle
    ? CATALOG.filter((r) => isRimCompatibleWithVehicle(r, selectedVehicle))
    : pcd === 'Todos'
      ? CATALOG
      : CATALOG.filter((r) => r.pcd.includes(pcd));

  return (
    <div className="flex flex-col gap-1.5">
      {(!compact || filtersOpen) && (
        <div className="flex items-center justify-between gap-2 overflow-x-auto px-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <div
            className="flex shrink-0 items-center gap-1"
            role="group"
            aria-label="Filtrar por apernadura PCD"
          >
            <span className="mr-0.5 shrink-0 text-[11px] font-medium text-zinc-400">PCD</span>
            {PCD_FILTERS.map((opt) => {
              const active = !selectedVehicle && pcd === opt;
              return (
                <button
                  key={opt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setVehicleId('');
                    setPcd(opt);
                  }}
                  className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-2.5 py-1 text-[11px] font-medium tabular-nums transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                    active
                      ? 'bg-white text-black'
                      : 'text-zinc-400 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          <label className="flex shrink-0 items-center gap-1 text-zinc-400">
            <span className="sr-only">Filtrar por vehículo</span>
            <select
              value={vehicleId}
              onChange={(e) => {
                const nextId = e.target.value;
                setVehicleId(nextId);
                const found = getVehicleById(nextId || null);
                if (found) {
                  setPcd('Todos');
                  const firstMatch = CATALOG.find((r) => isRimCompatibleWithVehicle(r, found));
                  if (
                    firstMatch &&
                    !isRimCompatibleWithVehicle(
                      CATALOG.find((c) => c.id === calibration.modelId) ?? CATALOG[0]!,
                      found,
                    )
                  ) {
                    dispatch({ type: 'model', value: firstMatch.id });
                  }
                }
              }}
              aria-label="Mi auto"
              className="min-h-[34px] max-w-[148px] rounded-full border border-white/10 bg-zinc-900 px-3 py-1 text-base font-medium text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:text-[11px]"
            >
              <option value="">Mi auto (todos)</option>
              {VEHICLES.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.label} ({v.pcd})
                </option>
              ))}
            </select>
          </label>
        </div>
      )}

      {selectedVehicle && (!compact || filtersOpen) && (
        <p className="px-1 text-[11px] text-emerald-400">
          Compatible {selectedVehicle.label} · {selectedVehicle.pcd} · {selectedVehicle.offsetNote} ·{' '}
          {selectedVehicle.recommendedSizes.join('/')} &quot;
        </p>
      )}

      <div className="flex items-center gap-1.5">
        {compact && (
          <button
            type="button"
            onClick={() => setFiltersOpen((v) => !v)}
            aria-expanded={filtersOpen}
            aria-label="Filtrar rines por PCD o vehículo"
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-1 rounded-2xl px-2.5 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
              filtersOpen || hasActiveFilter
                ? 'bg-white text-black'
                : 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
            }`}
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3" />
            </svg>
            <span>Filtro</span>
          </button>
        )}

        <div
          className="scroll-fade-x flex flex-1 items-center gap-1.5 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          aria-label="Elegir rin"
        >
          {visible.map((r) => {
            const active = calibration.modelId === r.id;
            return (
              <button
                key={r.id}
                type="button"
                onClick={() => dispatch({ type: 'model', value: r.id })}
                aria-label={r.label}
                aria-pressed={active}
                data-style={r.style}
                className={`flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-2xl px-3 py-2 text-xs font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 ${
                  active
                    ? 'bg-white text-black shadow-sm'
                    : 'bg-white/5 text-zinc-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                <RimIcon
                  style={r.style}
                  size={18}
                  className={active ? 'text-black' : 'text-zinc-300'}
                />
                <span>{r.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
