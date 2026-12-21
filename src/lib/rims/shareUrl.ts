import { CATALOG, type RimModelId } from '@/lib/rims/catalog';
import { RIM_SIZES, type Calibration, type RimSizeInches } from '@/lib/calibration/reducer';
import { CALIPER_OPTIONS, FINISH_OPTIONS, type CaliperColor, type Finish } from '@/lib/three/materials';

const VALID_MODELS = new Set<string>(CATALOG.map((r) => r.id));
const VALID_FINISHES = new Set<string>(FINISH_OPTIONS.map((f) => f.key));
const VALID_CALIPERS = new Set<string>(CALIPER_OPTIONS.map((c) => c.key));
const VALID_SIZES = new Set<number>(RIM_SIZES);

function clampNumber(raw: string | null, min: number, max: number): number | undefined {
  if (raw === null || raw.trim() === '') return undefined;
  const n = Number(raw);
  if (!Number.isFinite(n)) return undefined;
  return Math.max(min, Math.min(max, n));
}

/** Encodes the active wheel setup into a clean URL query string. */
export function encodeCalibrationToQuery(calibration: Calibration): string {
  const params = new URLSearchParams();
  params.set('model', calibration.modelId);
  params.set('finish', calibration.finish);
  params.set('caliper', calibration.caliper);
  params.set('size', String(calibration.rimSize));
  if (calibration.dualMode) params.set('dual', '1');
  if (Math.abs(calibration.yaw) >= 1) params.set('yaw', String(Math.round(calibration.yaw)));
  if (Math.abs(calibration.roll) >= 1) params.set('roll', String(Math.round(calibration.roll)));
  if (Math.abs(calibration.rearScale - 1) >= 0.02) {
    params.set('rear', calibration.rearScale.toFixed(2));
  }
  if (Math.abs(calibration.dropMm) >= 5) params.set('drop', String(Math.round(calibration.dropMm)));
  if (Math.abs(calibration.camber) >= 0.5) params.set('camber', calibration.camber.toFixed(1));
  if (calibration.fenderCut >= 0.01) params.set('cut', calibration.fenderCut.toFixed(2));
  if (calibration.compareModelId) params.set('modelB', calibration.compareModelId);
  if (calibration.compareFinish) params.set('finishB', calibration.compareFinish);
  return params.toString();
}

/** Builds a full shareable URL for the current origin and configuration. */
export function buildShareUrl(calibration: Calibration, origin?: string): string {
  const base =
    origin ?? (typeof window !== 'undefined' ? window.location.origin : 'https://rinvr.vision');
  const query = encodeCalibrationToQuery(calibration);
  return `${base}/app?${query}`;
}

/**
 * Safely parses shared query parameters back into a partial Calibration.
 * Unrecognized or out-of-range values are silently ignored.
 */
export function parseCalibrationFromQuery(search: string): Partial<Calibration> {
  const params = new URLSearchParams(search.startsWith('?') ? search.slice(1) : search);
  const partial: Partial<Calibration> = {};

  const model = params.get('model');
  if (model && VALID_MODELS.has(model)) {
    partial.modelId = model as RimModelId;
  }

  const finish = params.get('finish');
  if (finish && VALID_FINISHES.has(finish)) {
    partial.finish = finish as Finish;
  }

  const caliper = params.get('caliper');
  if (caliper && VALID_CALIPERS.has(caliper)) {
    partial.caliper = caliper as CaliperColor;
  }

  const sizeParam = params.get('size');
  if (sizeParam !== null && sizeParam.trim() !== '') {
    const sizeNum = Number(sizeParam);
    if (Number.isInteger(sizeNum) && VALID_SIZES.has(sizeNum)) {
      partial.rimSize = sizeNum as RimSizeInches;
    }
  }

  const dual = params.get('dual');
  if (dual === '1' || dual === 'true') partial.dualMode = true;
  if (dual === '0' || dual === 'false') partial.dualMode = false;

  const yaw = clampNumber(params.get('yaw'), -180, 180);
  if (yaw !== undefined) partial.yaw = yaw;

  const roll = clampNumber(params.get('roll'), -90, 90);
  if (roll !== undefined) partial.roll = roll;

  const rear = clampNumber(params.get('rear'), 0.65, 1.3);
  if (rear !== undefined) partial.rearScale = rear;

  const drop = clampNumber(params.get('drop'), -40, 40);
  if (drop !== undefined) partial.dropMm = drop;

  const camber = clampNumber(params.get('camber'), -8, 4);
  if (camber !== undefined) partial.camber = camber;

  const cut = clampNumber(params.get('cut'), 0, 0.48);
  if (cut !== undefined) partial.fenderCut = cut;

  const modelB = params.get('modelB');
  if (modelB && VALID_MODELS.has(modelB)) {
    partial.compareModelId = modelB as RimModelId;
  }

  const finishB = params.get('finishB');
  if (finishB && VALID_FINISHES.has(finishB)) {
    partial.compareFinish = finishB as Finish;
  }

  return partial;
}
