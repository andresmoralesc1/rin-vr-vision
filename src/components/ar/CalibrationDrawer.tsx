'use client';
import { useEffect, useRef } from 'react';
import { Slider } from '@/components/ui/Slider';
import { useCalibration } from '@/lib/calibration/context';
import { CATALOG, formatPriceCop, getRim, type RimModelId } from '@/lib/rims/catalog';
import { FINISH_OPTIONS, type Finish } from '@/lib/three/materials';

const FIELDS = [
  { key: 'x', label: 'X', min: -1, max: 1, step: 0.01 },
  { key: 'y', label: 'Y', min: -1, max: 1, step: 0.01 },
  { key: 'scale', label: 'Tamaño', min: 0.2, max: 2, step: 0.01 },
  { key: 'pitch', label: 'Inclinación', min: -90, max: 90, step: 1 },
  { key: 'yaw', label: 'Rotación', min: -180, max: 180, step: 1 },
  { key: 'roll', label: 'Ladeo', min: -90, max: 90, step: 1 },
] as const;

const ANGLE_PRESETS = [
  { label: 'Perfil', yaw: 0, pitch: 0, roll: 0, rearScale: 1.0, dualMode: true },
  { label: '3/4 Izq', yaw: 24, pitch: 4, roll: 0, rearScale: 0.88, dualMode: true },
  { label: '3/4 Der', yaw: -24, pitch: 4, roll: 0, rearScale: 0.88, dualMode: true },
  { label: 'Toma baja', yaw: 14, pitch: -8, roll: 0, rearScale: 0.94, dualMode: true },
  { label: 'Detalle', yaw: 20, pitch: 4, roll: 0, rearScale: 1.0, dualMode: false },
] as const;

type Props = {
  open: boolean;
  onClose: () => void;
  customGlbName?: string | null;
  onSelectGlb?: (file: File) => void;
  onUseBundledGlb?: () => void;
  onClearGlb?: () => void;
};

export function CalibrationDrawer({
  open,
  onClose,
  customGlbName = null,
  onSelectGlb,
  onUseBundledGlb,
  onClearGlb,
}: Props) {
  const { calibration, dispatch } = useCalibration();
  const dialogRef = useRef<HTMLDivElement>(null);
  const firstFieldRef = useRef<HTMLInputElement>(null);
  const glbInputRef = useRef<HTMLInputElement>(null);

  const rim = getRim(calibration.modelId);

  useEffect(() => {
    dialogRef.current?.toggleAttribute('inert', !open);
    if (open) firstFieldRef.current?.focus();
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
        aria-label="Cerrar ajustes"
        onClick={onClose}
        tabIndex={open ? 0 : -1}
        className={`absolute inset-0 z-30 bg-black/60 backdrop-blur-sm transition-opacity ${
          open ? 'pointer-events-auto opacity-100' : 'pointer-events-none opacity-0'
        }`}
      />

      <div
        ref={dialogRef}
        role="dialog"
        aria-label="Ajustes de calibración"
        aria-hidden={!open}
        className={`absolute inset-x-0 bottom-0 z-40 mx-auto flex max-h-[84dvh] w-full max-w-md flex-col rounded-t-2xl border-t border-white/10 bg-bg-surface shadow-2xl transition-transform duration-300 ease-out ${
          open ? 'translate-y-0' : 'translate-y-full'
        }`}
      >
        {/* Sticky handle & header */}
        <div className="shrink-0 border-b border-white/10 px-5 py-3">
          <div className="mx-auto mb-3 h-1 w-10 rounded-full bg-white/20" aria-hidden="true" />
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-text-primary">Calibración fina</h2>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => dispatch({ type: 'dualMode', value: !calibration.dualMode })}
                aria-pressed={calibration.dualMode}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                  calibration.dualMode
                    ? 'bg-accent-solid text-white'
                    : 'bg-white/5 text-text-muted hover:text-white'
                }`}
              >
                {calibration.dualMode ? '2 ruedas' : '1 rueda'}
              </button>
              <button
                type="button"
                onClick={() => dispatch({ type: 'spin', value: !calibration.spin })}
                aria-pressed={calibration.spin}
                className={`min-h-[34px] rounded-md px-3 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                  calibration.spin
                    ? 'bg-accent-solid text-white'
                    : 'bg-white/5 text-text-muted hover:text-white'
                }`}
              >
                {calibration.spin ? 'Girando' : 'Girar'}
              </button>
            </div>
          </div>
        </div>

        {/* Scrollable controls body */}
        <div className="flex-1 overflow-y-auto px-5 py-4">

        {/* Quick perspective angle presets */}
        <div className="mb-3">
          <p className="mb-1.5 text-[11px] font-medium text-text-muted">Ángulo rápido</p>
          <div className="flex flex-wrap gap-1.5">
            {ANGLE_PRESETS.map((preset) => {
              const active =
                Math.round(calibration.yaw) === preset.yaw &&
                Math.round(calibration.pitch) === preset.pitch &&
                calibration.dualMode === preset.dualMode;
              return (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    dispatch({
                      type: 'prefill',
                      partial: {
                        yaw: preset.yaw,
                        pitch: preset.pitch,
                        roll: preset.roll,
                        rearScale: preset.rearScale,
                        dualMode: preset.dualMode,
                      },
                    })
                  }
                  className={`min-h-[34px] rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                    active
                      ? 'bg-accent-solid text-white'
                      : 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          {FIELDS.map((f, i) => (
            <Slider
              key={f.key}
              label={f.label}
              value={calibration[f.key]}
              min={f.min}
              max={f.max}
              step={f.step}
              onChange={(v) => dispatch({ type: 'set', field: f.key, value: v })}
              {...(i === 0 ? { inputRef: firstFieldRef } : {})}
            />
          ))}

          {calibration.dualMode && (
            <>
              <Slider
                label="Distancia entre ejes"
                value={calibration.wheelSpacing}
                min={0.18}
                max={0.9}
                step={0.01}
                onChange={(v) => dispatch({ type: 'set', field: 'wheelSpacing', value: v })}
              />
              <Slider
                label="Perspectiva trasera"
                value={calibration.rearScale}
                min={0.65}
                max={1.3}
                step={0.01}
                onChange={(v) => dispatch({ type: 'set', field: 'rearScale', value: v })}
              />
            </>
          )}

          <Slider
            label="Sombra de arco y piso"
            value={calibration.fenderShadow}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => dispatch({ type: 'set', field: 'fenderShadow', value: v })}
          />

          <Slider
            label="Recorte guardabarros"
            value={calibration.fenderCut}
            min={0}
            max={0.48}
            step={0.01}
            onChange={(v) => dispatch({ type: 'set', field: 'fenderCut', value: v })}
          />

          <Slider
            label="Máscara rin viejo"
            value={calibration.maskOpacity}
            min={0}
            max={1}
            step={0.05}
            onChange={(v) => dispatch({ type: 'set', field: 'maskOpacity', value: v })}
          />
        </div>

        {/* Suspension lowering / lift + camber stance controls */}
        <div className="mt-4 rounded-xl border border-white/10 bg-bg-primary/60 p-3">
          <div className="mb-2 flex items-center justify-between gap-2">
            <p className="text-xs font-semibold text-text-primary">Suspensión y caída</p>
            <div className="flex items-center gap-1">
              {[
                { label: 'Stock', dropMm: 0, camber: 0 },
                { label: 'Sport', dropMm: -25, camber: -1.5 },
                { label: 'Stance', dropMm: -40, camber: -3.5 },
              ].map((st) => {
                const active = calibration.dropMm === st.dropMm && calibration.camber === st.camber;
                return (
                  <button
                    key={st.label}
                    type="button"
                    onClick={() =>
                      dispatch({
                        type: 'prefill',
                        partial: { dropMm: st.dropMm, camber: st.camber },
                      })
                    }
                    className={`min-h-[32px] rounded-md px-2.5 py-1 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                      active ? 'bg-accent-solid text-white' : 'bg-white/5 text-zinc-300 hover:bg-white/10'
                    }`}
                  >
                    {st.label}
                  </button>
                );
              })}
            </div>
          </div>
          <div className="space-y-2.5">
            <Slider
              label="Altura (mm)"
              value={calibration.dropMm}
              min={-40}
              max={40}
              step={5}
              onChange={(v) => dispatch({ type: 'set', field: 'dropMm', value: v })}
            />
            <Slider
              label="Camber (°)"
              value={calibration.camber}
              min={-8}
              max={4}
              step={0.5}
              onChange={(v) => dispatch({ type: 'set', field: 'camber', value: v })}
            />
          </div>
        </div>

        {/* Live A vs B wheel comparison on front vs rear axle */}
        {calibration.dualMode && (
          <div className="mt-3 rounded-xl border border-white/10 bg-bg-primary/60 p-3">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-text-primary">Comparar A vs B</p>
              {(calibration.compareModelId || calibration.compareFinish) && (
                <button
                  type="button"
                  onClick={() => dispatch({ type: 'compare', modelId: null, finish: null })}
                  className="text-[11px] font-medium text-accent-primary hover:underline"
                >
                  Igualar ambos
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                aria-label="Rin B para rueda trasera"
                value={calibration.compareModelId ?? ''}
                onChange={(e) =>
                  dispatch({
                    type: 'compare',
                    modelId: (e.target.value || null) as RimModelId | null,
                  })
                }
                className="min-h-[40px] rounded-lg border border-white/15 bg-bg-surface px-2.5 py-1.5 text-base text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary sm:text-xs"
              >
                <option value="">Igual a delantera</option>
                {CATALOG.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
              <select
                aria-label="Acabado B para rueda trasera"
                value={calibration.compareFinish ?? ''}
                onChange={(e) =>
                  dispatch({
                    type: 'compare',
                    modelId: calibration.compareModelId,
                    finish: (e.target.value || null) as Finish | null,
                  })
                }
                className="min-h-[40px] rounded-lg border border-white/15 bg-bg-surface px-2.5 py-1.5 text-base text-text-primary focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary sm:text-xs"
              >
                <option value="">Mismo acabado</option>
                {FINISH_OPTIONS.map((f) => (
                  <option key={f.key} value={f.key}>
                    {f.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}

        {/* Export spec card toggle */}
        <div className="mt-4 flex items-center justify-between rounded-lg border border-white/10 bg-bg-primary/60 px-3 py-2.5">
          <div>
            <p className="text-xs font-medium text-text-primary">Ficha técnica en captura</p>
            <p className="text-[11px] text-text-muted">Incluye medida, PCD y precio estimado al guardar foto</p>
          </div>
          <button
            type="button"
            onClick={() => dispatch({ type: 'showSpecCard', value: !calibration.showSpecCard })}
            aria-pressed={calibration.showSpecCard}
            className={`min-h-[36px] rounded-md px-3 py-1 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
              calibration.showSpecCard ? 'bg-accent-solid text-white' : 'bg-white/10 text-zinc-300'
            }`}
          >
            {calibration.showSpecCard ? 'Activa' : 'Oculta'}
          </button>
        </div>

        {/* Real-world fitment card for active rim */}
        <div className="mt-3 rounded-xl border border-white/10 bg-bg-primary/60 p-3 text-xs">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <p className="font-semibold text-text-primary">{rim.label}</p>
            <span className="font-semibold tabular-nums text-accent-primary">
              {formatPriceCop(rim.priceSetCop)}
            </span>
          </div>
          <p className="text-zinc-300">
            PCD {rim.pcd} · Ancho {rim.widthRange} · {rim.offsetEt} · {rim.sizes.join('/')} &quot;
          </p>
          <p className="mt-1 text-[11px] text-text-muted">
            Compatible con: {rim.compatibleCars.join(', ')}
          </p>
        </div>

        {/* Optional local GLB custom wheel uploader (zero network 404s) */}
        {onSelectGlb && (
          <div className="mt-3 flex items-center justify-between gap-2 rounded-lg border border-dashed border-white/15 px-3 py-2">
            <input
              ref={glbInputRef}
              type="file"
              accept=".glb"
              className="sr-only"
              aria-label="Cargar modelo 3D GLB local"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) onSelectGlb(file);
                e.target.value = '';
              }}
            />
            <span className="truncate text-xs text-text-muted">
              {customGlbName ? `GLB: ${customGlbName}` : '¿Tienes un rin .glb propio?'}
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              {!customGlbName && onUseBundledGlb && (
                <button
                  type="button"
                  onClick={onUseBundledGlb}
                  className="min-h-[34px] rounded-md bg-accent-primary/20 px-2.5 py-1 text-xs font-medium text-accent-primary hover:bg-accent-primary/30"
                >
                  Probar GLB
                </button>
              )}
              {customGlbName && onClearGlb && (
                <button
                  type="button"
                  onClick={onClearGlb}
                  className="min-h-[34px] rounded-md bg-white/10 px-2.5 py-1 text-xs font-medium text-zinc-200 hover:bg-white/20"
                >
                  Quitar
                </button>
              )}
              <button
                type="button"
                onClick={() => glbInputRef.current?.click()}
                className="min-h-[34px] rounded-md bg-white/10 px-2.5 py-1 text-xs font-semibold text-white hover:bg-white/20"
              >
                Cargar .glb
              </button>
            </div>
          </div>
        )}
        </div>

        {/* Sticky footer actions always reachable on mobile */}
        <div className="pb-safe shrink-0 border-t border-white/10 bg-bg-surface px-5 pt-3">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => dispatch({ type: 'reset' })}
              className="min-h-[44px] flex-1 rounded-lg border border-white/20 bg-bg-primary py-2 text-sm font-medium text-text-primary hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Resetear
            </button>
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-lg bg-accent-solid py-2 text-sm font-semibold text-white hover:bg-accent-solid-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
