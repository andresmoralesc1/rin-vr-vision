export type WheelEllipse = {
  /** Normalized center X (0..1). */
  cx: number;
  /** Normalized center Y (0..1). */
  cy: number;
  /** Horizontal semi-axis in viewport-relative units. */
  rx: number;
  /** Vertical semi-axis in viewport-relative units. */
  ry: number;
};

export type PoseEstimate = {
  /** Estimated yaw angle in degrees (negative = angled right, positive = angled left). */
  yawDeg: number;
  /** Relative scale factor for the far/rear wheel in 3/4 views. */
  rearScale: number;
  /** Estimated axle roll angle in degrees between front and rear centers. */
  rollDeg: number;
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));

/**
 * Estimates 3D wheel yaw from a projected 2D wheel ellipse ratio (rx / ry).
 * When a car is photographed dead-on profile, rx ≈ ry => yaw ≈ 0°.
 * As the car rotates into a 3/4 view, cos(yaw) ≈ rx / ry.
 */
export function estimateYawFromEllipse(ellipse: Pick<WheelEllipse, 'rx' | 'ry'>, facingRight = false): number {
  if (ellipse.ry <= 0 || ellipse.rx <= 0) return 0;
  const ratio = clamp(ellipse.rx / ellipse.ry, 0.25, 1.0);
  const magDeg = (Math.acos(ratio) * 180) / Math.PI;
  const signed = facingRight ? -magDeg : magDeg;
  return clamp(Math.round(signed * 10) / 10, -72, 72);
}

/**
 * Estimates dual-wheel 3/4 perspective pose (yaw, rearScale, rollDeg) from two
 * detected wheel ellipses (front/left and rear/right) in screen space.
 */
export function estimateDualWheelPose(
  leftWheel: WheelEllipse,
  rightWheel: WheelEllipse,
  viewWidth: number,
  viewHeight: number,
): PoseEstimate {
  const safeW = Math.max(1, viewWidth);
  const safeH = Math.max(1, viewHeight);
  const dxPx = Math.max(12, (rightWheel.cx - leftWheel.cx) * safeW);
  const dyPx = -(rightWheel.cy - leftWheel.cy) * safeH;
  const rollDeg = clamp((Math.atan2(dyPx, dxPx) * 180) / Math.PI, -25, 25);

  const avgLeft = (leftWheel.rx + leftWheel.ry) / 2;
  const avgRight = (rightWheel.rx + rightWheel.ry) / 2;
  const rearScale = avgLeft > 0 ? clamp(avgRight / avgLeft, 0.65, 1.3) : 1.0;

  // Determine facing hint from which wheel appears farther away (smaller).
  const facingRight = rearScale < 0.96;
  const yawDeg = estimateYawFromEllipse(
    { rx: (leftWheel.rx + rightWheel.rx) / 2, ry: (leftWheel.ry + rightWheel.ry) / 2 },
    facingRight,
  );

  const normalizedRoll = Math.round(rollDeg * 10) / 10;

  return {
    yawDeg: yawDeg === 0 ? 0 : yawDeg,
    rearScale: Math.round(rearScale * 100) / 100,
    rollDeg: normalizedRoll === 0 ? 0 : normalizedRoll,
  };
}
