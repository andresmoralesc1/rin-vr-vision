import {
  CALIPER_OPTIONS,
  FINISH_OPTIONS,
  type CaliperColor,
  type Finish,
} from '@/lib/three/materials';
import { CATALOG, type RimModelId } from '@/lib/rims/catalog';
import { RIM_SIZES, type RimSizeInches } from '@/lib/calibration/reducer';

export type SavedLook = {
  id: string;
  createdAt: number;
  modelId: RimModelId;
  finish: Finish;
  caliper: CaliperColor;
  rimSize: RimSizeInches;
  dualMode: boolean;
  wheelSpacing: number;
  x: number;
  y: number;
  scale: number;
  pitch: number;
  yaw: number;
  roll: number;
  dropMm?: number;
  camber?: number;
  rearScale?: number;
  fenderCut?: number;
  compareModelId?: RimModelId | null;
  compareFinish?: Finish | null;
  showSpecCard?: boolean;
};

const STORAGE_KEY = 'rin-vr-vision:saved-looks:v1';
const MAX_SAVED = 12;

const VALID_MODELS = new Set<string>(CATALOG.map((r) => r.id));
const VALID_FINISHES = new Set<string>(FINISH_OPTIONS.map((f) => f.key));
const VALID_CALIPERS = new Set<string>(CALIPER_OPTIONS.map((c) => c.key));
const VALID_RIM_SIZES = new Set<number>(RIM_SIZES);

function isFiniteNumber(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v);
}

function isValidSavedLook(value: unknown): value is SavedLook {
  if (!value || typeof value !== 'object') return false;
  const item = value as Record<string, unknown>;
  if (typeof item.id !== 'string' || item.id.length === 0) return false;
  if (!isFiniteNumber(item.createdAt)) return false;
  if (typeof item.modelId !== 'string' || !VALID_MODELS.has(item.modelId)) return false;
  if (typeof item.finish !== 'string' || !VALID_FINISHES.has(item.finish)) return false;
  if (typeof item.caliper !== 'string' || !VALID_CALIPERS.has(item.caliper)) return false;
  if (typeof item.rimSize !== 'number' || !VALID_RIM_SIZES.has(item.rimSize)) return false;
  if (typeof item.dualMode !== 'boolean') return false;
  if (
    !isFiniteNumber(item.wheelSpacing) ||
    !isFiniteNumber(item.x) ||
    !isFiniteNumber(item.y) ||
    !isFiniteNumber(item.scale) ||
    !isFiniteNumber(item.pitch) ||
    !isFiniteNumber(item.yaw) ||
    !isFiniteNumber(item.roll)
  ) {
    return false;
  }
  if (item.dropMm !== undefined && !isFiniteNumber(item.dropMm)) return false;
  if (item.camber !== undefined && !isFiniteNumber(item.camber)) return false;
  if (item.rearScale !== undefined && !isFiniteNumber(item.rearScale)) return false;
  if (item.fenderCut !== undefined && !isFiniteNumber(item.fenderCut)) return false;
  if (
    item.compareModelId !== undefined &&
    item.compareModelId !== null &&
    (typeof item.compareModelId !== 'string' || !VALID_MODELS.has(item.compareModelId))
  ) {
    return false;
  }
  if (
    item.compareFinish !== undefined &&
    item.compareFinish !== null &&
    (typeof item.compareFinish !== 'string' || !VALID_FINISHES.has(item.compareFinish))
  ) {
    return false;
  }
  if (item.showSpecCard !== undefined && typeof item.showSpecCard !== 'boolean') return false;
  return true;
}

export function loadSavedLooks(): SavedLook[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter(isValidSavedLook) : [];
  } catch {
    return [];
  }
}

export function saveLook(entry: Omit<SavedLook, 'id' | 'createdAt'>): SavedLook[] {
  const nextItem: SavedLook = {
    ...entry,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    createdAt: Date.now(),
  };
  const existing = loadSavedLooks();
  const updated = [nextItem, ...existing].slice(0, MAX_SAVED);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore quota / private browsing storage errors.
    }
  }
  return updated;
}

export function deleteSavedLook(id: string): SavedLook[] {
  const updated = loadSavedLooks().filter((item) => item.id !== id);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
    } catch {
      // Ignore storage errors.
    }
  }
  return updated;
}

export function buildWhatsAppQuoteUrl(params: {
  modelLabel: string;
  finishLabel: string;
  caliperLabel: string;
  rimSize: RimSizeInches;
  dualMode: boolean;
  compareLabel?: string;
  dropMm?: number;
}): string {
  const lines = [
    'Hola! Probé estos rines en Rin VR Vision y quiero cotizarlos:',
    `• Modelo: ${params.modelLabel}`,
    `• Acabado: ${params.finishLabel}`,
    `• Mordaza: ${params.caliperLabel}`,
    `• Medida: ${params.rimSize}"`,
    `• Vista: ${params.dualMode ? 'Juego (2 ruedas en perfil)' : '1 rueda'}`,
  ];
  if (params.compareLabel) lines.push(`• Comparando con: ${params.compareLabel}`);
  if (params.dropMm && Math.abs(params.dropMm) >= 5) {
    lines.push(`• Suspensión: ${params.dropMm > 0 ? `+${params.dropMm}` : params.dropMm} mm`);
  }
  lines.push('• Paquete sugerido: juego de 4 rines + válvulas y centradores');
  return `https://wa.me/573000000000?text=${encodeURIComponent(lines.join('\n'))}`;
}
