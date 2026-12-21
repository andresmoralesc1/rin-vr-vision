export type RimStyle =
  | 'sport'
  | 'mesh'
  | 'concave'
  | 'turbine'
  | 'classic'
  | 'split'
  | 'star'
  | 'rally'
  | 'beadlock'
  | 'monodisc';

export type RimModel = {
  /** Stable identifier used by the reducer and as React key. */
  id: string;
  /** Display label in the picker. */
  label: string;
  /** Short design description shown in the active bar. */
  description: string;
  /** Visual style bucket — maps directly to procedural 3D geometry. */
  style: RimStyle;
  /** Catalog model path / identifier (unique across entries). */
  glbUrl: string;
  /**
   * Native scale multiplier applied to the unit bounding box.
   * 1.0 = render at the unit size; higher = larger tire.
   */
  defaultScale: number;
  /** Bolt pattern / apernadura (e.g. 5x114.3, 5x112). */
  pcd: string;
  /** Typical wheel width range. */
  widthRange: string;
  /** Nominal offset. */
  offsetEt: string;
  /** Available diameters in inches. */
  sizes: readonly number[];
  /** Example compatible vehicles. */
  compatibleCars: readonly string[];
  /** Estimated set-of-4 price in COP for quote reference. */
  priceSetCop: number;
  /** Attribution for the source asset. */
  attribution?: string;
};

export function formatPriceCop(amount: number): string {
  return `$${amount.toLocaleString('es-CO')} COP`;
}

/**
 * Curated catalog of 10 distinct 3D forged alloy rim models.
 * Every model has bespoke procedural 3D geometry with realistic barrel lip,
 * drilled brake rotor, painted caliper, lug nuts, and low-profile rubber tire.
 */
export const CATALOG: readonly RimModel[] = [
  {
    id: 'quaternius-5spoke',
    label: '5-spoke Sport',
    description: '5 radios cóncavos deportivos con labio profundo',
    style: 'sport',
    glbUrl: '/models/wheel.glb',
    defaultScale: 1.0,
    pcd: '5x114.3',
    widthRange: '8.5J – 9.5J',
    offsetEt: 'ET35',
    sizes: [17, 18, 19, 20],
    compatibleCars: ['Mazda 3 / 6', 'Civic / Accord', 'Mustang', 'Kia Stinger'],
    priceSetCop: 4200000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'mesh-y10',
    label: 'Malla Y-10',
    description: '10 radios en Y forjados estilo competición',
    style: 'mesh',
    glbUrl: '/models/mesh-y10.glb',
    defaultScale: 1.0,
    pcd: '5x112',
    widthRange: '8.5J – 10J',
    offsetEt: 'ET38',
    sizes: [18, 19, 20],
    compatibleCars: ['Golf GTI / R', 'Audi A3 / A4', 'Mercedes Clase C', 'BMW Serie 3'],
    priceSetCop: 5100000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'concave-6',
    label: 'Cóncavo 6',
    description: '6 radios gruesos JDM con aro pernado',
    style: 'concave',
    glbUrl: '/models/concave-6.glb',
    defaultScale: 1.0,
    pcd: '5x114.3 / 6x139.7',
    widthRange: '9.0J – 10.5J',
    offsetEt: 'ET28',
    sizes: [17, 18, 19, 20],
    compatibleCars: ['WRX / BRZ', '350Z / 370Z', 'Lancer', 'Tacoma / Hilux'],
    priceSetCop: 4850000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'turbine-aero',
    label: 'Turbina Aero',
    description: '12 aspas direccionales de inspiración GT/EV',
    style: 'turbine',
    glbUrl: '/models/turbine-aero.glb',
    defaultScale: 1.0,
    pcd: '5x112 / 5x114.3',
    widthRange: '8.0J – 9.5J',
    offsetEt: 'ET40',
    sizes: [18, 19, 20],
    compatibleCars: ['Tesla Model 3 / Y', 'BYD Seal', 'Cupra Formentor', 'Audi e-tron'],
    priceSetCop: 5400000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'classic-cross',
    label: 'Clásico BBS',
    description: 'Malla retro con tuerca central y borde escalonado',
    style: 'classic',
    glbUrl: '/models/classic-cross.glb',
    defaultScale: 1.0,
    pcd: '5x120 / 5x112',
    widthRange: '8.5J – 9.5J',
    offsetEt: 'ET32',
    sizes: [17, 18, 19],
    compatibleCars: ['BMW E30 / E46 / E90', 'Jetta / Golf', 'Porsche 911', 'Mini Cooper'],
    priceSetCop: 5600000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'split-twin',
    label: 'Bipala GT',
    description: '5 radios gemelos afilados estilo superdeportivo',
    style: 'split',
    glbUrl: '/models/split-twin.glb',
    defaultScale: 1.0,
    pcd: '5x112 / 5x120',
    widthRange: '9.0J – 10.5J',
    offsetEt: 'ET30',
    sizes: [19, 20],
    compatibleCars: ['BMW M3 / M4', 'AMG C63', 'Camaro SS', 'Porsche Cayman'],
    priceSetCop: 6100000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'star-monoblock',
    label: 'Estrella GT',
    description: '5 aspas estrella esculpidas con canal rebajado',
    style: 'star',
    glbUrl: '/models/star-monoblock.glb',
    defaultScale: 1.0,
    pcd: '5x112 / 5x120 / 5x130',
    widthRange: '9.0J – 11.0J',
    offsetEt: 'ET34',
    sizes: [19, 20],
    compatibleCars: ['Porsche 911 / Cayman', 'AMG C63', 'BMW M3 / M4', 'Audi R8'],
    priceSetCop: 6400000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'rally-multi',
    label: 'Rally Multi',
    description: '15 radios finos WRC con anillo central reforzado',
    style: 'rally',
    glbUrl: '/models/rally-multi.glb',
    defaultScale: 1.0,
    pcd: '5x114.3 / 5x112',
    widthRange: '7.5J – 9.0J',
    offsetEt: 'ET38',
    sizes: [17, 18, 19],
    compatibleCars: ['Subaru WRX / BRZ', 'Golf GTI / R', 'Civic Type R', 'Mini Cooper'],
    priceSetCop: 4650000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'offroad-beadlock',
    label: 'Beadlock 4x4',
    description: '8 brazos blindados con aro beadlock de 16 pernos',
    style: 'beadlock',
    glbUrl: '/models/offroad-beadlock.glb',
    defaultScale: 1.0,
    pcd: '6x139.7 / 5x114.3',
    widthRange: '8.5J – 9.5J',
    offsetEt: 'ET0',
    sizes: [17, 18],
    compatibleCars: ['Toyota Hilux / Tacoma', 'Ford Ranger', '4Runner', 'Ford Bronco'],
    priceSetCop: 5200000,
    attribution: 'Rin VR Studio · 3D',
  },
  {
    id: 'monodisc-aero',
    label: 'Disco Aero',
    description: 'Disco turbofan retro-futuro con 16 ranuras radiales',
    style: 'monodisc',
    glbUrl: '/models/monodisc-aero.glb',
    defaultScale: 1.0,
    pcd: '5x112 / 5x114.3 / 5x120',
    widthRange: '8.5J – 9.5J',
    offsetEt: 'ET35',
    sizes: [18, 19, 20],
    compatibleCars: ['Golf GTI / R', 'BMW E30 / E46', 'Tesla Model 3 / Y', 'Porsche 911'],
    priceSetCop: 5950000,
    attribution: 'Rin VR Studio · 3D',
  },
] as const;

export type RimModelId = (typeof CATALOG)[number]['id'];

export function getRim(id: string): RimModel {
  return CATALOG.find((r) => r.id === id) ?? CATALOG[0]!;
}
