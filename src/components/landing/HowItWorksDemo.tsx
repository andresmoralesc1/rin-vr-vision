'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { RimIcon } from '@/components/ar/RimIcon';
import { CATALOG } from '@/lib/rims/catalog';

import studioCoupe from '@/assets/images/gallery_ar_workshop_1797737200411.jpg';
import coupeAfter5SpokeBronze from '@/assets/images/coupe_after_5spoke_bronze_1797792964518.jpg';
import wheelDetail from '@/assets/images/gallery_wheel_detail_1797737200938.jpg';
import rimChrome from '@/assets/images/rim_finish_chrome_1797737199735.jpg';
import rimSilver from '@/assets/images/rim_finish_silver_1797737200393.jpg';
import rimGunmetal from '@/assets/images/rim_finish_gunmetal_1797739840955.jpg';
import rimBronze from '@/assets/images/rim_finish_bronze_1797739840546.jpg';
import rimCandyRed from '@/assets/images/rim_finish_candy_red_1797739840571.jpg';
import rimCobalt from '@/assets/images/rim_finish_cobalt_1797739841664.jpg';
import rimMatteBlack from '@/assets/images/rim_finish_matte_black_1797737200313.jpg';
import rimGold from '@/assets/images/rim_finish_gold_1797739839762.jpg';

const STEP_DURATION_MS = 3800;

interface DemoStep {
  id: 'detect' | 'model' | 'finish' | 'compare';
  number: string;
  title: string;
  description: string;
}

const STEPS: DemoStep[] = [
  {
    id: 'detect',
    number: '01',
    title: 'Detecta las 2 ruedas',
    description:
      'Apunta la cámara a tu auto o sube una foto. El detector ubica automáticamente el eje delantero y trasero.',
  },
  {
    id: 'model',
    number: '02',
    title: 'Cambia entre 10 diseños',
    description:
      'Prueba radios deportivos, malla Y-10, cóncavo 6, turbina aero, clásico BBS, bipala GT, estrella GT, rally multi, beadlock 4x4 y disco aero.',
  },
  {
    id: 'finish',
    number: '03',
    title: 'Compara 16 acabados metálicos',
    description:
      'Revisa las 8 vistas de estudio aquí y alterna los 16 acabados PBR en vivo dentro del probador AR.',
  },
  {
    id: 'compare',
    number: '04',
    title: 'Desliza Antes / Después',
    description:
      'Compara rines de serie contra un diseño completamente distinto, guarda favoritos y descarga la captura.',
  },
];

interface SwatchFrame {
  label: string;
  image: StaticImageData;
  swatchClass: string;
}

const FINISH_CYCLE: SwatchFrame[] = [
  { label: 'Chrome', image: rimChrome, swatchClass: 'bg-gradient-to-br from-white via-zinc-300 to-zinc-500' },
  { label: 'Negro mate', image: rimMatteBlack, swatchClass: 'bg-gradient-to-br from-zinc-600 via-zinc-800 to-zinc-950' },
  { label: 'Plata', image: rimSilver, swatchClass: 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-500' },
  { label: 'Grafito', image: rimGunmetal, swatchClass: 'bg-gradient-to-br from-zinc-400 via-zinc-600 to-zinc-800' },
  { label: 'Bronce', image: rimBronze, swatchClass: 'bg-gradient-to-br from-amber-300/80 via-amber-700 to-stone-900' },
  { label: 'Oro', image: rimGold, swatchClass: 'bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-700' },
  { label: 'Rojo candy', image: rimCandyRed, swatchClass: 'bg-gradient-to-br from-red-400 via-red-600 to-red-950' },
  { label: 'Azul cobalto', image: rimCobalt, swatchClass: 'bg-gradient-to-br from-sky-300 via-blue-600 to-blue-950' },
];

export function HowItWorksDemo() {
  const [viewMode, setViewMode] = useState<'interactive' | 'video'>('interactive');
  const [stepIndex, setStepIndex] = useState(0);
  const [playing, setPlaying] = useState(true);
  const [finishIdx, setFinishIdx] = useState(0);
  const [modelIdx, setModelIdx] = useState(0);
  const [comparePos, setComparePos] = useState(50);
  const [draggingCompare, setDraggingCompare] = useState(false);
  const compareRef = useRef<HTMLDivElement | null>(null);

  const updateCompareFromClientX = useCallback((clientX: number) => {
    const rect = compareRef.current?.getBoundingClientRect();
    if (!rect || rect.width === 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setComparePos(Math.max(4, Math.min(96, pct)));
  }, []);

  const handleComparePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setPlaying(false);
    setDraggingCompare(true);
    e.currentTarget.setPointerCapture(e.pointerId);
    updateCompareFromClientX(e.clientX);
  };

  const handleComparePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!draggingCompare) return;
    updateCompareFromClientX(e.clientX);
  };

  const handleComparePointerUp = () => {
    setDraggingCompare(false);
  };

  const handleCompareKeyDown = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setPlaying(false);
      setComparePos((p) => Math.max(4, p - 4));
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setPlaying(false);
      setComparePos((p) => Math.min(96, p + 4));
    }
  };

  // Respect user's reduced-motion preference on first mount.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    if (mq.matches) setPlaying(false);
  }, []);

  // Auto-advance storyboard steps.
  useEffect(() => {
    if (!playing || viewMode !== 'interactive') return;
    const timer = setInterval(() => {
      setStepIndex((prev) => (prev + 1) % STEPS.length);
    }, STEP_DURATION_MS);
    return () => clearInterval(timer);
  }, [playing, viewMode]);

  // Sub-animations synced to active step.
  useEffect(() => {
    if (!playing || viewMode !== 'interactive') return;
    const activeId = STEPS[stepIndex]!.id;

    if (activeId === 'model') {
      const t = setInterval(() => {
        setModelIdx((i) => (i + 1) % CATALOG.length);
      }, 650);
      return () => clearInterval(t);
    }

    if (activeId === 'finish') {
      const t = setInterval(() => {
        setFinishIdx((i) => (i + 1) % FINISH_CYCLE.length);
      }, 750);
      return () => clearInterval(t);
    }

    if (activeId === 'compare') {
      let frame = 0;
      const t = setInterval(() => {
        frame += 1;
        // Smooth pendulum sweep between 20% and 80%.
        setComparePos(50 + Math.sin(frame * 0.14) * 32);
      }, 45);
      return () => clearInterval(t);
    }

    return undefined;
  }, [playing, stepIndex, viewMode]);

  const activeStep = STEPS[stepIndex]!;
  const activeFinish = FINISH_CYCLE[finishIdx]!;
  const activeModel = CATALOG[modelIdx]!;

  return (
    <section
      id="demo"
      aria-label="Demo interactivo de cómo funciona"
      className="scroll-mt-16 border-b border-white/10 bg-bg-primary py-20"
    >
      <div className="mx-auto max-w-6xl px-4">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="mb-2 text-sm font-medium text-accent-primary">Así funciona</p>
            <h2 className="text-3xl font-bold tracking-tight text-text-primary [text-wrap:balance]">
              De la cámara a tu próximo rin en cuatro pasos
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div
              role="tablist"
              aria-label="Modo de demostración"
              className="inline-flex items-center rounded-lg border border-white/10 bg-bg-surface p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'interactive'}
                onClick={() => setViewMode('interactive')}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                  viewMode === 'interactive'
                    ? 'bg-accent-solid text-white'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                Demo interactivo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={viewMode === 'video'}
                onClick={() => setViewMode('video')}
                className={`min-h-[36px] whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                  viewMode === 'video'
                    ? 'bg-accent-solid text-white'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                Video demo
              </button>
            </div>

            {viewMode === 'interactive' && (
              <button
                type="button"
                onClick={() => setPlaying((p) => !p)}
                aria-pressed={playing}
                className="inline-flex min-h-[38px] items-center gap-2 rounded-md border border-white/15 bg-bg-surface px-3.5 py-1.5 text-xs font-semibold text-text-primary transition-colors hover:border-white/25 hover:bg-white/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
              >
                {playing ? (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <rect x="6" y="4" width="4" height="16" rx="1" />
                      <rect x="14" y="4" width="4" height="16" rx="1" />
                    </svg>
                    Pausar demo
                  </>
                ) : (
                  <>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                      <polygon points="5 3 19 12 5 21 5 3" />
                    </svg>
                    Reproducir demo
                  </>
                )}
              </button>
            )}

            <Link
              href="/app"
              className="shrink-0 whitespace-nowrap text-sm font-semibold text-accent-primary underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Abrir probador →
            </Link>
          </div>
        </div>

        {viewMode === 'video' ? (
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="flex justify-center lg:col-span-5">
              <div className="relative aspect-[9/16] max-h-[560px] w-full max-w-[315px] overflow-hidden rounded-2xl border border-white/15 bg-[#0D0D0F] shadow-2xl shadow-black/60">
                <video
                  src="/assets/aistudio/gemini_generated_video_4930bf65_c874dc0d.mp4"
                  controls
                  playsInline
                  muted
                  loop
                  preload="metadata"
                  aria-label="Video demo de Rin VR Vision mostrando detección AR, cambio de acabados y comparador Antes y Después"
                  className="size-full object-cover"
                />
              </div>
            </div>

            <div className="flex flex-col gap-6 lg:col-span-7">
              <div>
                <h3 className="text-2xl font-bold tracking-tight text-text-primary">
                  Flujo real en pantalla vertical
                </h3>
                <p className="mt-3 max-w-xl text-sm leading-relaxed text-zinc-300">
                  Mira cómo el probador detecta los rines sobre el vehículo, alterna acabados metálicos en tiempo real y permite deslizar la cortina Antes y Después antes de guardar o cotizar tu combinación.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                {STEPS.map((step) => (
                  <div
                    key={step.id}
                    className="rounded-xl border border-white/10 bg-bg-surface/60 p-4"
                  >
                    <p className="mb-1 text-xs font-semibold tabular-nums text-accent-primary">
                      {step.number}
                    </p>
                    <p className="text-sm font-semibold text-text-primary">{step.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-text-muted">{step.description}</p>
                  </div>
                ))}
              </div>

              <div>
                <Link
                  href="/app"
                  className="inline-flex min-h-[44px] items-center justify-center whitespace-nowrap rounded-xl bg-accent-solid px-6 py-2.5 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition-colors hover:bg-accent-solid-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                >
                  Probar con mi auto
                </Link>
              </div>
            </div>
          </div>
        ) : (
        <div className="grid items-stretch gap-8 lg:grid-cols-12">
          {/* Interactive animated viewport */}
          <div className="lg:col-span-7">
            <div className="relative aspect-[4/3] w-full overflow-hidden rounded-xl border border-white/10 bg-[#0D0D0F] shadow-2xl shadow-black/50">
              {/* Step 01: Auto wheel detection */}
              <div
                aria-hidden={activeStep.id !== 'detect'}
                className={`absolute inset-0 transition-opacity duration-500 ${
                  activeStep.id === 'detect' ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                <Image
                  src={studioCoupe}
                  alt="Detección automática de ruedas delantera y trasera en coupé oscuro"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  referrerPolicy="no-referrer"
                  className="object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-transparent to-black/35" />

                {/* Vehicle bounding box aligned to coupe silhouette (1200x896) */}
                <div className="absolute left-[7%] top-[35.6%] h-[36.6%] w-[88.5%] rounded-lg border border-accent-primary/80">
                  <span className="absolute -top-7 left-0 rounded-sm bg-black/75 px-2 py-0.5 text-[11px] font-medium text-zinc-100 backdrop-blur-sm">
                    Vehículo detectado · 2 ejes
                  </span>
                </div>

                {/* Axle alignment guide line connecting both wheel hubs */}
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute left-[22.5%] top-[63%] h-px w-[55.5%] border-t border-dashed border-accent-success/75"
                />

                {/* Front wheel target reticle (responsive % size tracks photo at any viewport) */}
                <div className="absolute left-[22.5%] top-[63%] flex aspect-square w-[13.6%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-accent-success bg-accent-success/10">
                  <div className="aspect-square w-[74%] rounded-full border border-accent-success/60" />
                  <div className="absolute size-2 rounded-full bg-accent-success" />
                </div>

                {/* Rear wheel target reticle */}
                <div className="absolute left-[78%] top-[63%] flex aspect-square w-[13.6%] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-accent-success bg-accent-success/10">
                  <div className="aspect-square w-[74%] rounded-full border border-accent-success/60" />
                  <div className="absolute size-2 rounded-full bg-accent-success" />
                </div>
              </div>

              {/* Step 02: Swap between 10 forged models */}
              <div
                aria-hidden={activeStep.id !== 'model'}
                className={`absolute inset-0 transition-opacity duration-500 ${
                  activeStep.id === 'model' ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                <Image
                  src={wheelDetail}
                  alt="Detalle de radios forjados durante cambio de diseño"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  referrerPolicy="no-referrer"
                  className="object-cover opacity-55"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/45 to-black/60" />

                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-4 text-center sm:gap-5 sm:p-6">
                  <div className="flex size-24 items-center justify-center rounded-full border border-white/20 bg-black/55 text-white backdrop-blur transition-transform duration-300 sm:size-32">
                    <RimIcon style={activeModel.style} size={68} className="transition-all duration-300" />
                  </div>
                  <div>
                    <p className="text-base font-bold text-white sm:text-lg">{activeModel.label}</p>
                    <p className="mt-0.5 max-w-md text-xs text-zinc-300">{activeModel.description}</p>
                  </div>
                  <div className="flex max-w-lg flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                    {CATALOG.map((r, i) => (
                      <button
                        key={r.id}
                        type="button"
                        aria-label={r.label}
                        title={r.label}
                        tabIndex={activeStep.id === 'model' ? 0 : -1}
                        onClick={() => {
                          setPlaying(false);
                          setModelIdx(i);
                        }}
                        className={`inline-flex min-h-[42px] items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                          i === modelIdx
                            ? 'bg-accent-solid text-white'
                            : 'bg-white/10 text-zinc-200 hover:bg-white/20'
                        }`}
                      >
                        <RimIcon style={r.style} size={15} />
                        <span className="hidden sm:inline">{r.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 03: Live 8-finish studio cycling */}
              <div
                aria-hidden={activeStep.id !== 'finish'}
                className={`absolute inset-0 transition-opacity duration-500 ${
                  activeStep.id === 'finish' ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                {FINISH_CYCLE.map((frame, i) => (
                  <Image
                    key={frame.label}
                    src={frame.image}
                    alt={`Vista de estudio con acabado ${frame.label}`}
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    referrerPolicy="no-referrer"
                    className={`object-cover transition-opacity duration-500 ${
                      i === finishIdx ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  />
                ))}
                <div className="absolute inset-x-0 bottom-0 flex flex-wrap items-end justify-between gap-3 bg-gradient-to-t from-black/90 via-black/60 to-transparent p-4 sm:items-center sm:p-5">
                  <div>
                    <p className="text-xs text-zinc-300">Acabado en estudio</p>
                    <p className="text-base font-bold text-white">{activeFinish.label}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-0.5">
                    {FINISH_CYCLE.map((frame, i) => (
                      <button
                        key={frame.label}
                        type="button"
                        aria-label={`Ver ${frame.label}`}
                        title={frame.label}
                        aria-pressed={i === finishIdx}
                        tabIndex={activeStep.id === 'finish' ? 0 : -1}
                        onClick={() => {
                          setPlaying(false);
                          setFinishIdx(i);
                        }}
                        className="inline-flex size-11 items-center justify-center rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                      >
                        <span
                          aria-hidden="true"
                          className={`size-6 rounded-full transition-transform hover:scale-110 ${frame.swatchClass} ${
                            i === finishIdx ? 'ring-2 ring-accent-primary ring-offset-2 ring-offset-black' : 'ring-1 ring-white/30'
                          }`}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 04: Interactive photorealistic Antes / Después curtain */}
              <div
                ref={compareRef}
                aria-hidden={activeStep.id !== 'compare'}
                onPointerDown={handleComparePointerDown}
                onPointerMove={handleComparePointerMove}
                onPointerUp={handleComparePointerUp}
                onPointerCancel={handleComparePointerUp}
                className={`absolute inset-0 cursor-ew-resize touch-none select-none transition-opacity duration-500 ${
                  activeStep.id === 'compare' ? 'opacity-100' : 'pointer-events-none opacity-0'
                }`}
              >
                {/* Original image ("Antes") */}
                <Image
                  src={studioCoupe}
                  alt="Vista original del vehículo antes del cambio de rines"
                  fill
                  sizes="(max-width: 1024px) 100vw, 58vw"
                  referrerPolicy="no-referrer"
                  draggable={false}
                  className="pointer-events-none object-cover"
                />
                {/* Photorealistic redesigned 5-spoke forged bronze view ("Después") */}
                <div
                  className="pointer-events-none absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 0 0 ${comparePos}%)` }}
                >
                  <Image
                    src={coupeAfter5SpokeBronze}
                    alt="Coupé con rines forjados de 5 radios estrella en bronce satinado y mordazas rojas"
                    fill
                    sizes="(max-width: 1024px) 100vw, 58vw"
                    referrerPolicy="no-referrer"
                    draggable={false}
                    className="object-cover"
                  />
                </div>

                {/* Draggable curtain bar */}
                <div
                  style={{ left: `${comparePos}%` }}
                  className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-white shadow-[0_0_12px_rgba(0,0,0,0.85)]"
                >
                  <div
                    role="slider"
                    tabIndex={activeStep.id === 'compare' ? 0 : -1}
                    aria-label="Deslizar comparador Antes y Después"
                    aria-valuemin={4}
                    aria-valuemax={96}
                    aria-valuenow={Math.round(comparePos)}
                    onKeyDown={handleCompareKeyDown}
                    className="pointer-events-auto absolute left-1/2 top-1/2 flex size-11 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize items-center justify-center rounded-full border-2 border-white bg-black/80 text-white shadow-xl focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                  >
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" aria-hidden="true">
                      <polyline points="9 18 3 12 9 6" />
                      <polyline points="15 6 21 12 15 18" />
                    </svg>
                  </div>
                </div>

                <span className="pointer-events-none absolute left-4 top-4 rounded-sm bg-black/70 px-2.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
                  Antes · 10 radios de serie
                </span>
                <span className="pointer-events-none absolute right-4 top-4 rounded-sm bg-black/70 px-2.5 py-1 text-xs font-semibold text-amber-300 backdrop-blur-sm">
                  Después · 5 radios bronce
                </span>
                <span className="pointer-events-none absolute bottom-4 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-sm bg-black/70 px-3 py-1 text-[11px] font-medium text-zinc-100 backdrop-blur-sm">
                  Arrastra para comparar diseño y color
                </span>
              </div>
            </div>
          </div>

          {/* Interactive 4-step storyboard column */}
          <div className="flex flex-col justify-between gap-3 lg:col-span-5">
            {STEPS.map((step, i) => {
              const isActive = i === stepIndex;
              return (
                <button
                  key={step.id}
                  type="button"
                  onClick={() => {
                    setPlaying(false);
                    setStepIndex(i);
                  }}
                  aria-current={isActive ? 'step' : undefined}
                  className={`group flex flex-1 flex-col justify-center rounded-xl border p-5 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary ${
                    isActive
                      ? 'border-accent-primary/60 bg-bg-surface'
                      : 'border-white/10 bg-transparent hover:border-white/20 hover:bg-white/[0.03]'
                  }`}
                >
                  <div className="mb-1.5 flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isActive ? 'text-accent-primary' : 'text-text-muted'
                      }`}
                    >
                      {step.number}
                    </span>
                    <h3 className="text-base font-semibold text-text-primary">{step.title}</h3>
                  </div>
                  <p className="pl-7 text-sm leading-relaxed text-text-muted">{step.description}</p>
                </button>
              );
            })}
          </div>
        </div>
        )}
      </div>
    </section>
  );
}
