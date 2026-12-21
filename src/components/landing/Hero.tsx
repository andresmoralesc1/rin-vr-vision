'use client';

import { useState } from 'react';
import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';

import heroBackdrop from '@/assets/images/hero_automotive_backdrop_1797737198976.jpg';
import rimChrome from '@/assets/images/rim_finish_chrome_1797737199735.jpg';
import rimMatteBlack from '@/assets/images/rim_finish_matte_black_1797737200313.jpg';
import rimSilver from '@/assets/images/rim_finish_silver_1797737200393.jpg';
import rimGunmetal from '@/assets/images/rim_finish_gunmetal_1797739840955.jpg';
import rimBronze from '@/assets/images/rim_finish_bronze_1797739840546.jpg';
import rimGold from '@/assets/images/rim_finish_gold_1797739839762.jpg';
import rimCandyRed from '@/assets/images/rim_finish_candy_red_1797739840571.jpg';
import rimCobalt from '@/assets/images/rim_finish_cobalt_1797739841664.jpg';

type FinishId =
  | 'chrome'
  | 'matte'
  | 'silver'
  | 'gunmetal'
  | 'bronze'
  | 'gold'
  | 'candy-red'
  | 'cobalt';

interface FinishOption {
  id: FinishId;
  label: string;
  spec: string;
  swatchClass: string;
  image: StaticImageData;
  alt: string;
}

const FINISHES: FinishOption[] = [
  {
    id: 'chrome',
    label: 'Chrome',
    spec: 'Acabado espejo · Reflexión alta',
    swatchClass: 'bg-gradient-to-br from-white via-zinc-300 to-zinc-500',
    image: rimChrome,
    alt: 'Rin forjado multirradio con acabado chrome espejo en estudio oscuro',
  },
  {
    id: 'matte',
    label: 'Negro mate',
    spec: 'Pintura satinada · Perfil discreto',
    swatchClass: 'bg-gradient-to-br from-zinc-600 via-zinc-800 to-zinc-950',
    image: rimMatteBlack,
    alt: 'Rin forjado multirradio con acabado negro mate satinado en estudio oscuro',
  },
  {
    id: 'silver',
    label: 'Plata',
    spec: 'Aluminio cepillado · Grano fino',
    swatchClass: 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-500',
    image: rimSilver,
    alt: 'Rin forjado multirradio con acabado plata cepillado en estudio oscuro',
  },
  {
    id: 'gunmetal',
    label: 'Grafito',
    spec: 'Titanio oscuro · Brillo metálico',
    swatchClass: 'bg-gradient-to-br from-zinc-400 via-zinc-600 to-zinc-800',
    image: rimGunmetal,
    alt: 'Rin forjado multirradio con acabado grafito titanio oscuro en estudio',
  },
  {
    id: 'bronze',
    label: 'Bronce',
    spec: 'Motorsport satinado · Tono cálido',
    swatchClass: 'bg-gradient-to-br from-amber-300/80 via-amber-700 to-stone-900',
    image: rimBronze,
    alt: 'Rin forjado multirradio con acabado bronce satinado en estudio oscuro',
  },
  {
    id: 'gold',
    label: 'Oro',
    spec: 'Anodizado clásico · Reflejo cálido',
    swatchClass: 'bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-700',
    image: rimGold,
    alt: 'Rin forjado multirradio con acabado oro anodizado en estudio oscuro',
  },
  {
    id: 'candy-red',
    label: 'Rojo candy',
    spec: 'Carmesí metalizado · Borde pulido',
    swatchClass: 'bg-gradient-to-br from-red-400 via-red-600 to-red-950',
    image: rimCandyRed,
    alt: 'Rin forjado multirradio con acabado rojo candy brillante y borde pulido',
  },
  {
    id: 'cobalt',
    label: 'Azul cobalto',
    spec: 'Anodizado eléctrico · Borde pulido',
    swatchClass: 'bg-gradient-to-br from-sky-300 via-blue-600 to-blue-950',
    image: rimCobalt,
    alt: 'Rin forjado multirradio con acabado azul cobalto metalizado y borde pulido',
  },
];

export function Hero() {
  const [selectedId, setSelectedId] = useState<FinishId>('chrome');
  const activeIndex = Math.max(
    0,
    FINISHES.findIndex((f) => f.id === selectedId),
  );
  const activeFinish = FINISHES[activeIndex]!;

  const handleTabKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex = -1;
    if (e.key === 'ArrowRight') nextIndex = (index + 1) % FINISHES.length;
    else if (e.key === 'ArrowLeft') nextIndex = (index - 1 + FINISHES.length) % FINISHES.length;
    else if (e.key === 'Home') nextIndex = 0;
    else if (e.key === 'End') nextIndex = FINISHES.length - 1;
    if (nextIndex < 0) return;
    e.preventDefault();
    const nextFinish = FINISHES[nextIndex]!;
    setSelectedId(nextFinish.id);
    document.getElementById(`finish-tab-${nextFinish.id}`)?.focus();
  };

  return (
    <section
      aria-label="Presentación principal"
      className="relative flex min-h-[82vh] items-center overflow-hidden border-b border-white/10 bg-bg-primary"
    >
      {/* Full-bleed architectural automotive backdrop */}
      <Image
        src={heroBackdrop}
        alt="Coupé deportivo oscuro estacionado en pabellón minimalista de concreto al atardecer"
        fill
        priority
        sizes="100vw"
        referrerPolicy="no-referrer"
        className="object-cover object-[72%_center] opacity-70"
      />

      {/* Directional contrast scrims for crisp legibility */}
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-r from-bg-primary via-bg-primary/85 to-bg-primary/30"
      />
      <div
        aria-hidden="true"
        className="absolute inset-0 bg-gradient-to-t from-bg-primary via-transparent to-bg-primary/45"
      />

      <div className="relative z-10 mx-auto grid w-full max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-12 lg:gap-12 lg:py-20">
        {/* Left column: clear editorial hierarchy & single primary action */}
        <div className="flex flex-col items-start lg:col-span-6">
          <p className="mb-4 text-sm font-medium text-text-muted">
            WebAR · 10 modelos 3D · 14 acabados metálicos
          </p>

          <h1 className="mb-5 text-[clamp(2.25rem,4.4vw,3.75rem)] font-bold leading-[1.06] tracking-tight text-text-primary [text-wrap:balance]">
            Visualiza tus rines en AR antes de elegir
          </h1>

          <p className="mb-8 max-w-lg text-base leading-relaxed text-zinc-300 sm:text-lg">
            Apunta la cámara a tu auto o sube una foto y prueba 10 diseños forjados en 14 acabados
            con comparador Antes y Después, directo desde el navegador.
          </p>

          <div className="flex flex-wrap items-center gap-6">
            <Button
              href="/app"
              size="hero"
              className="group relative shrink-0 overflow-hidden"
            >
              <span className="relative">Probar en cámara</span>
              <svg
                className="relative transition-transform duration-200 group-hover:translate-x-1"
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <line x1="5" y1="12" x2="19" y2="12" />
                <polyline points="12 5 19 12 12 19" />
              </svg>
            </Button>

            <a
              href="#demo"
              className="inline-flex min-h-[44px] shrink-0 items-center whitespace-nowrap text-sm font-semibold text-text-primary underline-offset-4 transition-colors hover:text-zinc-300 hover:underline focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Cómo funciona
            </a>
          </div>

          <div className="mt-10 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/15 pt-5 text-sm tabular-nums text-text-muted">
            <span>Sin descargas</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>Procesamiento local</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>iPhone y Android</span>
          </div>
        </div>

        {/* Right column: interactive 8-finish studio showcase */}
        <div className="lg:col-span-6">
          <div className="overflow-hidden rounded-xl border border-white/10 bg-[#0D0D0F]/90 shadow-2xl shadow-black/60 backdrop-blur-md">
            <div
              id={`finish-panel-${activeFinish.id}`}
              role="tabpanel"
              aria-labelledby={`finish-tab-${activeFinish.id}`}
              className="relative aspect-[4/3] w-full overflow-hidden bg-[#0D0D0F]"
            >
              {FINISHES.map((finish) => {
                const isActive = finish.id === activeFinish.id;
                return (
                  <Image
                    key={finish.id}
                    src={finish.image}
                    alt={finish.alt}
                    fill
                    priority={finish.id === 'chrome'}
                    sizes="(max-width: 1024px) 100vw, 50vw"
                    referrerPolicy="no-referrer"
                    className={`object-cover transition-opacity duration-300 ${
                      isActive ? 'opacity-100' : 'pointer-events-none opacity-0'
                    }`}
                  />
                );
              })}
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0D0D0F]/85 to-transparent"
              />
            </div>

            <div className="flex flex-col gap-3 border-t border-white/10 p-4">
              <div className="flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">
                    {activeFinish.label}
                  </p>
                  <p className="truncate text-xs text-text-muted">{activeFinish.spec}</p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="text-xs font-medium tabular-nums text-text-muted">
                    {activeIndex + 1} / {FINISHES.length} vistas
                  </span>
                  <Link
                    href={`/app?finish=${activeFinish.id === 'matte' ? 'matte-black' : activeFinish.id}`}
                    className="whitespace-nowrap text-xs font-semibold text-accent-primary underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
                  >
                    Ver los 14 →
                  </Link>
                </div>
              </div>

              <div
                role="tablist"
                aria-label="Seleccionar acabado de rin"
                className="flex flex-wrap items-center gap-0.5"
              >
                {FINISHES.map((finish, index) => {
                  const isSelected = finish.id === selectedId;
                  return (
                    <button
                      key={finish.id}
                      id={`finish-tab-${finish.id}`}
                      type="button"
                      role="tab"
                      tabIndex={isSelected ? 0 : -1}
                      title={finish.label}
                      aria-label={finish.label}
                      aria-selected={isSelected}
                      aria-controls={`finish-panel-${finish.id}`}
                      onClick={() => setSelectedId(finish.id)}
                      onKeyDown={(e) => handleTabKeyDown(e, index)}
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
                    >
                      <span
                        aria-hidden="true"
                        className={`size-8 rounded-full ${finish.swatchClass} ${
                          isSelected
                            ? 'ring-2 ring-accent-primary ring-offset-2 ring-offset-[#0D0D0F]'
                            : 'ring-1 ring-white/25 hover:ring-white/50'
                        }`}
                      />
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}