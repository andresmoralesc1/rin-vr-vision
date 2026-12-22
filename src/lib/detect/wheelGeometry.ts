export type WheelEllipse = {
  /** Normalized center X (0..1 of frame width). */
  cx: number;
  /** Normalized center Y (0..1 of frame height). */
  cy: number;
  /** Horizontal semi-axis normalized to frame width (0..1). */
  rx: number;
  /** Vertical semi-axis normalized to frame height (0..1). */
  ry: number;
};

export type PoseEstimate = {
  /** Estimated yaw angle in degrees (negative = faces camera left, positive = faces camera right). */
  yawDeg: number;
  /** Relative scale factor for the far/rear wheel in 3/4 views. */
  rearScale: number;
  /** Estimated axle roll angle in degrees between front and rear centers. */
  rollDeg: number;
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Estimates 3D wheel yaw from a projected 2D wheel ellipse ratio (rxPx / ryPx).
 * Pass `aspectRatio = viewWidth / viewHeight` when `rx` and `ry` are normalized
 * to frame width and frame height respectively (default `1` for pixel/square coords).
 *
 * Sign matches Three.js `rotation.y`:
 *  - negative yaw turns the +Z wheel face toward -X (camera left, nose pointing left)
 *  - positive yaw turns the +Z wheel face toward +X (camera right, nose pointing right)
 */
export function estimateYawFromEllipse(
  ellipse: Pick<WheelEllipse, 'rx' | 'ry'>,
  facingLeft = false,
  aspectRatio = 1,
): number {
  if (ellipse.ry <= 0 || ellipse.rx <= 0 || aspectRatio <= 0) return 0;
  const rxInHeightUnits = ellipse.rx * aspectRatio;
  const ratio = clamp(rxInHeightUnits / ellipse.ry, 0.25, 1.0);
  // Deadzone suppresses tiny ±3–5° jitter on dead-on profile shots.
  if (ratio >= 0.992) return 0;
  const magDeg = (Math.acos(ratio) * 180) / Math.PI;
  const signed = facingLeft ? -magDeg : magDeg;
  return clamp(Math.round(signed * 10) / 10, -72, 72);
}

/**
 * Estimates dual-wheel 3/4 perspective pose (yaw, rearScale, rollDeg) from two
 * detected wheel ellipses in normalized frame coordinates, converting axes to
 * pixel space so non-square frames (4:3, 16:9, portrait) never produce false yaw.
 */
export function estimateDualWheelPose(
  leftWheel: WheelEllipse,
  rightWheel: WheelEllipse,
  viewWidth: number,
  viewHeight: number,
): PoseEstimate {
  const safeW = Math.max(1, viewWidth);
  const safeH = Math.max(1, viewHeight);
  const aspectRatio = safeW / safeH;

  const dxPx = Math.max(12, (rightWheel.cx - leftWheel.cx) * safeW);
  const dyPx = -(rightWheel.cy - leftWheel.cy) * safeH;
  const rollDeg = clamp((Math.atan2(dyPx, dxPx) * 180) / Math.PI, -25, 25);

  // Average true pixel radii instead of mixing width-normalized and height-normalized axes.
  const avgLeftPx = (leftWheel.rx * safeW + leftWheel.ry * safeH) / 2;
  const avgRightPx = (rightWheel.rx * safeW + rightWheel.ry * safeH) / 2;
  const rearScale = avgLeftPx > 0 ? clamp(avgRightPx / avgLeftPx, 0.65, 1.3) : 1.0;

  // Smaller right wheel means right side is farther away -> nose faces left (negative yaw in Three.js).
  const facingLeft = rearScale < 0.96;
  const yawDeg = estimateYawFromEllipse(
    { rx: (leftWheel.rx + rightWheel.rx) / 2, ry: (leftWheel.ry + rightWheel.ry) / 2 },
    facingLeft,
    aspectRatio,
  );

  const normalizedRoll = Math.round(rollDeg * 10) / 10;

  return {
    yawDeg: yawDeg === 0 ? 0 : yawDeg,
    rearScale: Math.round(rearScale * 100) / 100,
    rollDeg: normalizedRoll === 0 ? 0 : normalizedRoll,
  };
}

/** Matches RimViewer camera (`z = 3.6`, `fov = 44°`) and LatheGeometry outer tire diameter (`1.966 * 0.85`). */
const CAMERA_VP_HEIGHT = 2 * 3.6 * Math.tan((22 * Math.PI) / 180);
const BASE_TIRE_WORLD_DIAMETER = 1.966 * 0.85;

export const RIM_SIZE_SCALE_MAP: Record<17 | 18 | 19 | 20, number> = {
  17: 0.91,
  18: 0.96,
  19: 1.0,
  20: 1.06,
};

/**
 * Computes exact calibration `scale` so a rendered 3D wheel matches a detected
 * normalized wheel radius (`radiusNorm` relative to viewport width), accounting
 * for viewport aspect ratio and the selected rim diameter preset (17"–20").
 */
export function computeScaleFromRadiusNorm(
  radiusNorm: number,
  viewWidth: number,
  viewHeight: number,
  rimSize: 17 | 18 | 19 | 20 = 19,
  extraMultiplier = 1,
): number {
  const safeW = Math.max(1, viewWidth);
  const safeH = Math.max(1, viewHeight);
  const vpWidth = CAMERA_VP_HEIGHT * (safeW / safeH);
  const sizeMult = RIM_SIZE_SCALE_MAP[rimSize] ?? 1.0;
  const raw = ((radiusNorm * 2 * vpWidth) / (BASE_TIRE_WORLD_DIAMETER * sizeMult)) * extraMultiplier;
  return clamp(raw, 0.2, 2.0);
}

