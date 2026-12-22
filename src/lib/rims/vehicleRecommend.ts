export type VehicleType = 'sedan' | 'hatchback' | 'suv' | 'pickup' | 'coupe' | 'other';
export type RimSizeOption = 17 | 18 | 19 | 20;

export type VehicleRecommendation = {
  type: VehicleType;
  label: string;
  recommendedSize: RimSizeOption;
  rangeLabel: string;
  note: string;
};

const TYPE_META: Record<
  VehicleType,
  { label: string; preferred: RimSizeOption; rangeLabel: string; note: string }
> = {
  hatchback: {
    label: 'Hatchback',
    preferred: 17,
    rangeLabel: '17"–18"',
    note: 'Equilibrio ágil y perfil cómodo',
  },
  sedan: {
    label: 'Sedán',
    preferred: 18,
    rangeLabel: '17"–19"',
    note: 'Proporción limpia de calle',
  },
  coupe: {
    label: 'Coupé',
    preferred: 19,
    rangeLabel: '18"–20"',
    note: 'Look deportivo más lleno',
  },
  suv: {
    label: 'SUV',
    preferred: 20,
    rangeLabel: '19"–20"',
    note: 'Llena mejor el guardabarros alto',
  },
  pickup: {
    label: 'Pickup',
    preferred: 20,
    rangeLabel: '18"–20"',
    note: 'Presencia robusta para trocha o ciudad',
  },
  other: {
    label: 'Auto',
    preferred: 18,
    rangeLabel: '17"–19"',
    note: 'Medida balanceada sugerida',
  },
};

export function normalizeVehicleType(raw: unknown): VehicleType | undefined {
  if (typeof raw !== 'string') return undefined;
  const v = raw.trim().toLowerCase();
  if (
    v === 'sedan' ||
    v === 'hatchback' ||
    v === 'suv' ||
    v === 'pickup' ||
    v === 'coupe' ||
    v === 'other'
  ) {
    return v;
  }
  return undefined;
}

export function inferVehicleTypeFromLabel(label?: string): VehicleType | undefined {
  if (!label) return undefined;
  const text = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');

  if (/\b(pickup|pick-up|camioneta\s+plat[oó]n|hilux|ranger|amarok|tacoma|f-?150|frontier|l200|d-?max)\b/.test(text)) {
    return 'pickup';
  }
  if (/\b(suv|camioneta|crossover|4x4|rav4|prado|fortuner|tucson|sportage|cx-?5|q5|x5|wrangler|cr-?v)\b/.test(text)) {
    return 'suv';
  }
  if (/\b(coupe|deportivo|mustang|camaro|porsche|911|gt|supra|brz|370z|m4|corvette)\b/.test(text)) {
    return 'coupe';
  }
  if (/\b(hatch|hatchback|compacto|golf|gti|polo|swift|picanto|sandero|clio|mini|fiesta)\b/.test(text)) {
    return 'hatchback';
  }
  if (/\b(sedan|berlina|civic|corolla|mazda\s*3|mazda\s*6|jetta|audi\s*a4|serie\s*3|clase\s*c|accord)\b/.test(text)) {
    return 'sedan';
  }
  return undefined;
}

export function getVehicleRecommendation(
  vehicleType?: VehicleType,
  vehicleLabel?: string,
  availableSizes: readonly number[] = [17, 18, 19, 20],
): VehicleRecommendation | null {
  const resolvedType = vehicleType ?? inferVehicleTypeFromLabel(vehicleLabel);
  if (!resolvedType) return null;

  const meta = TYPE_META[resolvedType];
  const validAvailable = availableSizes.filter(
    (s): s is RimSizeOption => s === 17 || s === 18 || s === 19 || s === 20,
  );

  let recommendedSize: RimSizeOption = meta.preferred;
  if (validAvailable.length > 0 && !validAvailable.includes(meta.preferred)) {
    recommendedSize = validAvailable.reduce((best, curr) =>
      Math.abs(curr - meta.preferred) < Math.abs(best - meta.preferred) ? curr : best,
    );
  }

  return {
    type: resolvedType,
    label: meta.label,
    recommendedSize,
    rangeLabel: meta.rangeLabel,
    note: meta.note,
  };
}
