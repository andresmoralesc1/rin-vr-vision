import type { CaliperColor, Finish } from '@/lib/three/materials';
import type { RimModelId } from '@/lib/rims/catalog';
import type { RimSizeInches } from '@/lib/calibration/reducer';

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

export function loadSavedLooks(): SavedLook[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedLook[]) : [];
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
