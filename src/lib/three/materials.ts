import { MeshPhysicalMaterial, Color } from 'three';

export function makeChrome() {
  return new MeshPhysicalMaterial({
    color: new Color('#E5E7EB'),
    metalness: 1.0,
    roughness: 0.05,
    clearcoat: 0.35,
    clearcoatRoughness: 0.04,
    envMapIntensity: 1.65,
  });
}

export function makeMatteBlack() {
  return new MeshPhysicalMaterial({
    color: new Color('#1F2937'),
    metalness: 0.4,
    roughness: 0.85,
    envMapIntensity: 0.55,
  });
}

export function makeSilver() {
  return new MeshPhysicalMaterial({
    color: new Color('#CBD5E1'),
    metalness: 0.9,
    roughness: 0.2,
    clearcoat: 0.45,
    clearcoatRoughness: 0.14,
    anisotropy: 0.55,
    envMapIntensity: 1.2,
  });
}

export function makeGunmetal() {
  return new MeshPhysicalMaterial({
    color: new Color('#4B5563'),
    metalness: 0.88,
    roughness: 0.24,
    clearcoat: 0.6,
    clearcoatRoughness: 0.14,
    anisotropy: 0.6,
    envMapIntensity: 1.3,
  });
}

export function makeBronze() {
  return new MeshPhysicalMaterial({
    color: new Color('#A67C46'),
    metalness: 0.86,
    roughness: 0.26,
    clearcoat: 0.55,
    clearcoatRoughness: 0.16,
    anisotropy: 0.65,
    envMapIntensity: 1.28,
  });
}

export function makeGold() {
  return new MeshPhysicalMaterial({
    color: new Color('#D4A843'),
    metalness: 0.92,
    roughness: 0.19,
    clearcoat: 0.6,
    clearcoatRoughness: 0.12,
    anisotropy: 0.6,
    envMapIntensity: 1.4,
  });
}

export function makeCandyRed() {
  return new MeshPhysicalMaterial({
    color: new Color('#B91C1C'),
    metalness: 0.72,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
}

export function makeCobalt() {
  return new MeshPhysicalMaterial({
    color: new Color('#2563EB'),
    metalness: 0.78,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
}

export function makeSatinTitanium() {
  return new MeshPhysicalMaterial({
    color: new Color('#9CA0A6'),
    metalness: 0.92,
    roughness: 0.24,
    clearcoat: 0.35,
    clearcoatRoughness: 0.16,
    anisotropy: 0.7,
    envMapIntensity: 1.32,
  });
}

export function makeCopper() {
  return new MeshPhysicalMaterial({
    color: new Color('#B86B3B'),
    metalness: 0.88,
    roughness: 0.22,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    anisotropy: 0.55,
    envMapIntensity: 1.36,
  });
}

export function makeEmerald() {
  return new MeshPhysicalMaterial({
    color: new Color('#14532D'),
    metalness: 0.72,
    roughness: 0.18,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.35,
  });
}

export function makeWhiteGloss() {
  return new MeshPhysicalMaterial({
    color: new Color('#F1F5F9'),
    metalness: 0.12,
    roughness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
    envMapIntensity: 1.1,
  });
}

export function makeRoseGold() {
  return new MeshPhysicalMaterial({
    color: new Color('#C98E7C'),
    metalness: 0.9,
    roughness: 0.21,
    clearcoat: 0.5,
    clearcoatRoughness: 0.14,
    anisotropy: 0.6,
    envMapIntensity: 1.38,
  });
}

export function makeCarbonDark() {
  return new MeshPhysicalMaterial({
    color: new Color('#363B45'),
    metalness: 0.48,
    roughness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.07,
    envMapIntensity: 1.35,
  });
}

export function makeMachinedBlack() {
  return new MeshPhysicalMaterial({
    color: new Color('#111317'),
    metalness: 0.55,
    roughness: 0.22,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    envMapIntensity: 1.25,
  });
}

export function makeMachinedBronze() {
  return new MeshPhysicalMaterial({
    color: new Color('#5C4327'),
    metalness: 0.85,
    roughness: 0.28,
    clearcoat: 0.7,
    clearcoatRoughness: 0.14,
    anisotropy: 0.65,
    envMapIntensity: 1.22,
  });
}

export type Finish =
  | 'chrome'
  | 'matte-black'
  | 'silver'
  | 'gunmetal'
  | 'bronze'
  | 'gold'
  | 'candy-red'
  | 'cobalt'
  | 'satin-titanium'
  | 'copper'
  | 'emerald'
  | 'white-gloss'
  | 'rose-gold'
  | 'carbon-dark'
  | 'machined-black'
  | 'machined-bronze';

export type FinishMeta = {
  key: Finish;
  label: string;
  swatchClass: string;
};

export const FINISH_OPTIONS: readonly FinishMeta[] = [
  {
    key: 'chrome',
    label: 'Chrome',
    swatchClass: 'bg-gradient-to-br from-white via-zinc-300 to-zinc-500',
  },
  {
    key: 'matte-black',
    label: 'Negro mate',
    swatchClass: 'bg-gradient-to-br from-zinc-600 via-zinc-800 to-zinc-950',
  },
  {
    key: 'silver',
    label: 'Plata',
    swatchClass: 'bg-gradient-to-br from-slate-200 via-slate-300 to-slate-500',
  },
  {
    key: 'gunmetal',
    label: 'Grafito',
    swatchClass: 'bg-gradient-to-br from-zinc-400 via-zinc-600 to-zinc-800',
  },
  {
    key: 'bronze',
    label: 'Bronce',
    swatchClass: 'bg-gradient-to-br from-amber-300/80 via-amber-700 to-stone-900',
  },
  {
    key: 'gold',
    label: 'Oro',
    swatchClass: 'bg-gradient-to-br from-yellow-200 via-amber-400 to-amber-700',
  },
  {
    key: 'candy-red',
    label: 'Rojo candy',
    swatchClass: 'bg-gradient-to-br from-red-400 via-red-600 to-red-950',
  },
  {
    key: 'cobalt',
    label: 'Azul cobalto',
    swatchClass: 'bg-gradient-to-br from-sky-300 via-blue-600 to-blue-950',
  },
  {
    key: 'satin-titanium',
    label: 'Titanio satinado',
    swatchClass: 'bg-gradient-to-br from-stone-200 via-neutral-400 to-zinc-600',
  },
  {
    key: 'copper',
    label: 'Cobre forjado',
    swatchClass: 'bg-gradient-to-br from-orange-200 via-orange-600 to-amber-950',
  },
  {
    key: 'emerald',
    label: 'Verde británico',
    swatchClass: 'bg-gradient-to-br from-emerald-400 via-emerald-700 to-emerald-950',
  },
  {
    key: 'white-gloss',
    label: 'Blanco rally',
    swatchClass: 'bg-gradient-to-br from-white via-slate-100 to-slate-300',
  },
  {
    key: 'rose-gold',
    label: 'Oro rosa',
    swatchClass: 'bg-gradient-to-br from-rose-200 via-rose-300 to-amber-800',
  },
  {
    key: 'carbon-dark',
    label: 'Carbono oscuro',
    swatchClass: 'bg-gradient-to-br from-zinc-500 via-zinc-800 to-black',
  },
  {
    key: 'machined-black',
    label: 'Cara diamantada',
    swatchClass: 'bg-gradient-to-br from-zinc-100 via-zinc-800 to-black',
  },
  {
    key: 'machined-bronze',
    label: 'Bronce diamantado',
    swatchClass: 'bg-gradient-to-br from-zinc-100 via-amber-800 to-stone-950',
  },
] as const;

export function isDiamondCutFinish(finish: Finish): boolean {
  return finish === 'machined-black' || finish === 'machined-bronze';
}

export function materialForFinish(finish: Finish): MeshPhysicalMaterial {
  switch (finish) {
    case 'chrome':
      return makeChrome();
    case 'matte-black':
      return makeMatteBlack();
    case 'silver':
      return makeSilver();
    case 'gunmetal':
      return makeGunmetal();
    case 'bronze':
      return makeBronze();
    case 'gold':
      return makeGold();
    case 'candy-red':
      return makeCandyRed();
    case 'cobalt':
      return makeCobalt();
    case 'satin-titanium':
      return makeSatinTitanium();
    case 'copper':
      return makeCopper();
    case 'emerald':
      return makeEmerald();
    case 'white-gloss':
      return makeWhiteGloss();
    case 'rose-gold':
      return makeRoseGold();
    case 'carbon-dark':
      return makeCarbonDark();
    case 'machined-black':
      return makeMachinedBlack();
    case 'machined-bronze':
      return makeMachinedBronze();
  }
}

export type CaliperColor = 'red' | 'yellow' | 'blue' | 'black' | 'silver';

export type CaliperMeta = {
  key: CaliperColor;
  label: string;
  hex: string;
  swatchClass: string;
};

export const CALIPER_OPTIONS: readonly CaliperMeta[] = [
  { key: 'red', label: 'Rojo', hex: '#DC2626', swatchClass: 'bg-red-600' },
  { key: 'yellow', label: 'Amarillo', hex: '#EAB308', swatchClass: 'bg-yellow-500' },
  { key: 'blue', label: 'Azul', hex: '#2563EB', swatchClass: 'bg-blue-600' },
  { key: 'black', label: 'Negro', hex: '#18181B', swatchClass: 'bg-zinc-900' },
  { key: 'silver', label: 'Plata', hex: '#94A3B8', swatchClass: 'bg-slate-400' },
] as const;

export function makeCaliperMaterial(color: CaliperColor): MeshPhysicalMaterial {
  const meta = CALIPER_OPTIONS.find((c) => c.key === color) ?? CALIPER_OPTIONS[0]!;
  return new MeshPhysicalMaterial({
    color: new Color(meta.hex),
    metalness: 0.45,
    roughness: 0.25,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 0.9,
  });
}

export function makeTireMaterial(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: new Color('#161618'),
    metalness: 0.05,
    roughness: 0.88,
    envMapIntensity: 0.35,
  });
}

export function makeRotorMaterial(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: new Color('#6B7280'),
    metalness: 0.82,
    roughness: 0.38,
    envMapIntensity: 0.85,
  });
}