import Link from 'next/link';

export function Features() {
  return (
    <section aria-label="Capacidades principales" className="mx-auto max-w-6xl px-4 py-20">
      <div className="mb-10 max-w-xl">
        <p className="mb-2 text-sm font-medium text-accent-primary">Por qué probar aquí</p>
        <h2 className="text-3xl font-bold tracking-tight text-text-primary [text-wrap:balance]">
          Precisión visual y compatibilidad real antes de comprar
        </h2>
        <p className="mt-2 text-sm text-text-muted">
          Funciona directo desde tu navegador en iPhone, Android o escritorio, sin instalar apps ni
          subir tus fotos a servidores externos.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-12">
        {/* Lead capability spanning 7 cols */}
        <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-bg-surface p-7 transition-colors hover:border-white/20 md:col-span-7">
          <div>
            <p className="mb-3 text-xs font-semibold tabular-nums text-accent-primary">01</p>
            <h3 className="mb-2 text-xl font-semibold text-text-primary">
              Compatibilidad por vehículo y apernadura
            </h3>
            <p className="max-w-lg text-sm leading-relaxed text-zinc-300">
              Filtra los 10 diseños 3D por medidas de PCD (5x112, 5x114.3, 5x120 y 6x139.7) o elige
              tu vehículo para ver solo rines compatibles, con ajuste visual de 17&quot; a 20&quot;.
            </p>
          </div>
          <div className="mt-6 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-white/10 pt-4 text-xs tabular-nums text-text-muted">
            <span>10 modelos 3D</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>16 referencias de autos</span>
            <span aria-hidden="true" className="text-white/25">
              ·
            </span>
            <span>Filtro PCD en vivo</span>
          </div>
        </div>

        {/* Secondary capability spanning 5 cols */}
        <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-bg-surface p-7 transition-colors hover:border-white/20 md:col-span-5">
          <div>
            <p className="mb-3 text-xs font-semibold tabular-nums text-accent-primary">02</p>
            <h3 className="mb-2 text-xl font-semibold text-text-primary">
              Iluminación, altura y A vs B
            </h3>
            <p className="text-sm leading-relaxed text-zinc-300">
              Compara dos modelos o acabados distintos a la vez (rueda delantera vs trasera), ajusta
              mordazas, altura de suspensión y camber desde tu foto.
            </p>
          </div>
          <p className="mt-6 border-t border-white/10 pt-4 text-xs tabular-nums text-text-muted">
            14 acabados PBR · 5 mordazas
          </p>
        </div>

        {/* Wide quiet proof strip spanning full width */}
        <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-white/10 bg-white/[0.02] p-6 sm:flex-row sm:items-center md:col-span-12">
          <div>
            <p className="text-sm font-semibold text-text-primary">
              100 % privado: procesamiento local en tu navegador
            </p>
            <p className="mt-1 text-xs text-text-muted">
              La detección de ruedas y el renderizado 3D corren en tu dispositivo. Ninguna imagen se
              envía a terceros.
            </p>
          </div>
          <Link
            href="/app"
            className="shrink-0 whitespace-nowrap text-sm font-semibold text-accent-primary underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            Abrir probador →
          </Link>
        </div>
      </div>
    </section>
  );
}
