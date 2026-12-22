import Image, { type StaticImageData } from 'next/image';
import Link from 'next/link';
import { Button } from '@/components/ui/Button';

import rimChrome from '@/assets/images/rim_finish_chrome_1797737199735.jpg';
import rimMatteBlack from '@/assets/images/rim_finish_matte_black_1797737200313.jpg';
import rimSilver from '@/assets/images/rim_finish_silver_1797737200393.jpg';
import rimGunmetal from '@/assets/images/rim_finish_gunmetal_1797739840955.jpg';
import rimBronze from '@/assets/images/rim_finish_bronze_1797739840546.jpg';
import rimGold from '@/assets/images/rim_finish_gold_1797739839762.jpg';
import rimCandyRed from '@/assets/images/rim_finish_candy_red_1797739840571.jpg';
import rimCobalt from '@/assets/images/rim_finish_cobalt_1797739841664.jpg';

interface StudioShot {
  id: string;
  finishParam: string;
  title: string;
  subtitle: string;
  image: StaticImageData;
  alt: string;
}

const STUDIO_SHOTS: StudioShot[] = [
  {
    id: 'chrome',
    finishParam: 'chrome',
    title: 'Chrome espejo',
    subtitle: 'Reflexión alta',
    image: rimChrome,
    alt: 'Rin forjado multirradio con acabado chrome espejo',
  },
  {
    id: 'matte',
    finishParam: 'matte-black',
    title: 'Negro mate',
    subtitle: 'Satinado discreto',
    image: rimMatteBlack,
    alt: 'Rin forjado multirradio con acabado negro mate',
  },
  {
    id: 'silver',
    finishParam: 'silver',
    title: 'Plata cepillado',
    subtitle: 'Aluminio fino',
    image: rimSilver,
    alt: 'Rin forjado multirradio con acabado plata cepillado',
  },
  {
    id: 'gunmetal',
    finishParam: 'gunmetal',
    title: 'Grafito titanio',
    subtitle: 'Brillo metálico',
    image: rimGunmetal,
    alt: 'Rin forjado multirradio con acabado grafito titanio',
  },
  {
    id: 'bronze',
    finishParam: 'bronze',
    title: 'Bronce satinado',
    subtitle: 'Motorsport cálido',
    image: rimBronze,
    alt: 'Rin forjado multirradio con acabado bronce satinado',
  },
  {
    id: 'gold',
    finishParam: 'gold',
    title: 'Oro anodizado',
    subtitle: 'Clásico rally',
    image: rimGold,
    alt: 'Rin forjado multirradio con acabado oro anodizado',
  },
  {
    id: 'candy-red',
    finishParam: 'candy-red',
    title: 'Rojo candy',
    subtitle: 'Carmesí y borde pulido',
    image: rimCandyRed,
    alt: 'Rin forjado multirradio con acabado rojo candy brillante',
  },
  {
    id: 'cobalt',
    finishParam: 'cobalt',
    title: 'Azul cobalto',
    subtitle: 'Eléctrico y borde pulido',
    image: rimCobalt,
    alt: 'Rin forjado multirradio con acabado azul cobalto metalizado',
  },
];

export function Gallery() {
  return (
    <>
      <section aria-label="Galería de acabados" className="mx-auto max-w-6xl px-4 py-20">
        <div className="mb-10 flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-3xl font-bold tracking-tight text-text-primary [text-wrap:balance]">
              Los 8 acabados en estudio
            </h2>
            <p className="mt-2 max-w-xl text-sm text-text-muted">
              Toca cualquier acabado para abrirlo directo en el probador AR, donde también tienes
              titanio, cobre, verde británico, blanco rally, oro rosa, carbono, cara diamantada y
              bronce diamantado.
            </p>
          </div>
          <Link
            href="/app"
            className="shrink-0 whitespace-nowrap text-sm font-semibold text-accent-primary underline-offset-4 transition-colors hover:underline focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
          >
            Ver los 16 en AR →
          </Link>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {STUDIO_SHOTS.map((shot) => (
            <Link
              key={shot.id}
              href={`/app?finish=${shot.finishParam}`}
              aria-label={`Probar acabado ${shot.title} en cámara`}
              className="group relative block aspect-[4/3] overflow-hidden rounded-lg border border-white/10 bg-bg-surface transition-colors hover:border-accent-primary/60 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              <Image
                src={shot.image}
                alt={shot.alt}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
                referrerPolicy="no-referrer"
                className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent"
              />
              <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-text-primary">{shot.title}</p>
                  <p className="truncate text-xs text-zinc-300">{shot.subtitle}</p>
                </div>
                <span
                  aria-hidden="true"
                  className="shrink-0 text-xs font-semibold text-white/75 transition-transform duration-200 group-hover:translate-x-0.5 group-hover:text-white"
                >
                  →
                </span>
              </div>
            </Link>
          ))}
        </div>
      </section>

      <section
        aria-label="Comenzar prueba en AR"
        className="border-t border-white/10 bg-bg-surface/60"
      >
        <div className="mx-auto flex max-w-6xl flex-col items-start justify-between gap-6 px-4 py-16 md:flex-row md:items-center">
          <div className="max-w-xl">
            <h2 className="text-2xl font-bold tracking-tight text-text-primary [text-wrap:balance] sm:text-3xl">
              ¿Listo para ver cómo quedan en tu auto?
            </h2>
            <p className="mt-2 text-sm text-text-muted">
              Abre el probador desde tu celular o sube una foto de perfil lateral. Guarda tus
              combinaciones favoritas y descarga la ficha lista para compartir.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button href="/app" size="hero">
              Probar en cámara
            </Button>
            <Link
              href="/contacto"
              className="inline-flex min-h-[44px] items-center whitespace-nowrap px-2 text-sm font-semibold text-text-primary underline-offset-4 transition-colors hover:text-zinc-300 hover:underline focus:outline-none focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-accent-primary"
            >
              Contacto
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}