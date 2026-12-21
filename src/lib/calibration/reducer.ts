import type { CaliperColor, Finish } from '@/lib/three/materials';
import type { RimModelId } from '@/lib/rims/catalog';

export type RimSizeInches = 17 | 18 | 19 | 20;
export const RIM_SIZES: readonly RimSizeInches[] = [17, 18, 19, 20] as const;

export type Calibration = {
  x: number;
  y: number;
  scale: number;
  pitch: number;
  yaw: number;
  roll: number;
  finish: Finish;
  caliper: CaliperColor;
  /** Visual rim diameter preset (17"–20"). */
  rimSize: RimSizeInches;
  /** Soft curved shadow arch over the top edge of the tire for wheel-arch depth. */
  fenderShadow: number;
  /** Depth-buffer upper wheel-arch clip (0–0.48) so wheels tuck behind the car fender. */
  fenderCut: number;
  /** Dark backing disc opacity behind spokes to hide the original rim. */
  maskOpacity: number;
  /** Perspective scale multiplier for the second (rear/far) wheel in 3/4 views. */
  rearScale: number;
  /** Toggle between single-wheel AR and dual-wheel (front + rear axle) mode. */
  dualMode: boolean;
  /** Normalized horizontal spacing between front and rear wheel in dual mode. */
  wheelSpacing: number;
  /** Smoothly spin wheel(s) to preview metallic reflections in motion. */
  spin: boolean;
  /** Suspension ride height adjustment in mm (negative = lowered, positive = lifted). */
  dropMm: number;
  /** Wheel camber angle in degrees (negative = top tilted inward for lowered stance). */
  camber: number;
  /** Optional second rim model id for live A vs B comparison on the rear wheel. */
  compareModelId: RimModelId | null;
  /** Optional second finish for live A vs B comparison on the rear wheel. */
  compareFinish: Finish | null;
  /** Embed a compact spec card footer when exporting PNG snapshots. */
  showSpecCard: boolean;
  /** Catalog id of the currently-loaded rim model. See `@/lib/rims/catalog`. */
  modelId: RimModelId;
};

export const INITIAL_CALIBRATION: Calibration = {
  x: 0,
  y: 0,
  scale: 0.6,
  pitch: 0,
  yaw: 0,
  roll: 0,
  finish: 'chrome',
  caliper: 'red',
  rimSize: 19,
  fenderShadow: 0.45,
  fenderCut: 0,
  maskOpacity: 0.72,
  rearScale: 1.0,
  dualMode: false,
  wheelSpacing: 0.56,
  spin: false,
  dropMm: 0,
  camber: 0,
  compareModelId: null,
  compareFinish: null,
  showSpecCard: true,
  modelId: 'quaternius-5spoke',
};

export type CalibrationAction =
  | {
      type: 'set';
      field: keyof Omit<
        Calibration,
        | 'finish'
        | 'caliper'
        | 'modelId'
        | 'dualMode'
        | 'spin'
        | 'rimSize'
        | 'showSpecCard'
        | 'compareModelId'
        | 'compareFinish'
      >;
      value: number;
    }
  | { type: 'finish'; value: Finish }
  | { type: 'caliper'; value: CaliperColor }
  | { type: 'rimSize'; value: RimSizeInches }
  | { type: 'dualMode'; value: boolean }
  | { type: 'spin'; value: boolean }
  | { type: 'showSpecCard'; value: boolean }
  | { type: 'compare'; modelId: RimModelId | null; finish?: Finish | null }
  | { type: 'model'; value: RimModelId }
  | { type: 'reset' }
  | { type: 'prefill'; partial: Partial<Calibration> }
  | {
      type: 'autoCalibrate';
      x: number;
      y: number;
      scale: number;
      confidence: number;
      wheelSpacing?: number;
      dualMode?: boolean;
      roll?: number;
      rearScale?: number;
      yaw?: number;
      pitch?: number;
    };

export function calibrationReducer(state: Calibration, action: CalibrationAction): Calibration {
  switch (action.type) {
    case 'set':
      return { ...state, [action.field]: action.value };
    case 'finish':
      return { ...state, finish: action.value };
    case 'caliper':
      return { ...state, caliper: action.value };
    case 'rimSize':
      return { ...state, rimSize: action.value };
    case 'dualMode':
      return { ...state, dualMode: action.value };
    case 'spin':
      return { ...state, spin: action.value };
    case 'showSpecCard':
      return { ...state, showSpecCard: action.value };
    case 'compare':
      return {
        ...state,
        compareModelId: action.modelId,
        compareFinish: action.finish !== undefined ? action.finish : state.compareFinish,
      };
    case 'model':
      return { ...state, modelId: action.value };
    case 'reset':
      return INITIAL_CALIBRATION;
    case 'prefill':
      return { ...state, ...action.partial };
    case 'autoCalibrate':
      return {
        ...state,
        x: action.x,
        y: action.y,
        scale: action.scale,
        ...(action.wheelSpacing !== undefined ? { wheelSpacing: action.wheelSpacing } : {}),
        ...(action.dualMode !== undefined ? { dualMode: action.dualMode } : {}),
        ...(action.roll !== undefined ? { roll: action.roll } : {}),
        ...(action.rearScale !== undefined ? { rearScale: action.rearScale } : {}),
        ...(action.yaw !== undefined ? { yaw: action.yaw } : {}),
        ...(action.pitch !== undefined ? { pitch: action.pitch } : {}),
      };
    default:
      return state;
  }
}
