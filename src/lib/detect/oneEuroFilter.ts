/**
 * One-Euro adaptive low-pass filter (Casiez et al., 2012).
 * Rock-steady when the camera is nearly still (eliminates AR wheel jitter)
 * while reacting immediately when the user pans around the vehicle.
 */
export class OneEuroFilter {
  private minCutoff: number;
  private beta: number;
  private dCutoff: number;
  private xPrev: number | null = null;
  private dxPrev = 0;
  private tPrev: number | null = null;

  constructor(minCutoff = 1.1, beta = 0.25, dCutoff = 1.0) {
    this.minCutoff = minCutoff;
    this.beta = beta;
    this.dCutoff = dCutoff;
  }

  private alpha(cutoff: number, dt: number): number {
    const tau = 1.0 / (2 * Math.PI * cutoff);
    return 1.0 / (1.0 + tau / Math.max(1e-4, dt));
  }

  filter(value: number, timestampSec: number): number {
    if (this.xPrev === null || this.tPrev === null) {
      this.xPrev = value;
      this.tPrev = timestampSec;
      this.dxPrev = 0;
      return value;
    }

    const dt = Math.max(1 / 240, timestampSec - this.tPrev);
    this.tPrev = timestampSec;

    const dx = (value - this.xPrev) / dt;
    const aD = this.alpha(this.dCutoff, dt);
    const edx = aD * dx + (1 - aD) * this.dxPrev;
    this.dxPrev = edx;

    const cutoff = this.minCutoff + this.beta * Math.abs(edx);
    const a = this.alpha(cutoff, dt);
    const filtered = a * value + (1 - a) * this.xPrev;
    this.xPrev = filtered;
    return filtered;
  }

  reset() {
    this.xPrev = null;
    this.tPrev = null;
    this.dxPrev = 0;
  }
}

export class WheelPoseSmoother {
  private x = new OneEuroFilter(1.1, 0.45);
  private y = new OneEuroFilter(1.1, 0.45);
  private scale = new OneEuroFilter(0.9, 0.35);
  private spacing = new OneEuroFilter(0.8, 0.25);
  private roll = new OneEuroFilter(0.75, 0.2);
  private rearScale = new OneEuroFilter(0.7, 0.18);
  private yaw = new OneEuroFilter(0.65, 0.2);

  update(
    raw: {
      x: number;
      y: number;
      scale: number;
      wheelSpacing: number;
      roll?: number;
      rearScale?: number;
      yaw?: number;
    },
    timestampSec: number,
  ) {
    return {
      x: this.x.filter(raw.x, timestampSec),
      y: this.y.filter(raw.y, timestampSec),
      scale: this.scale.filter(raw.scale, timestampSec),
      wheelSpacing: this.spacing.filter(raw.wheelSpacing, timestampSec),
      ...(raw.roll !== undefined ? { roll: this.roll.filter(raw.roll, timestampSec) } : {}),
      ...(raw.rearScale !== undefined
        ? { rearScale: this.rearScale.filter(raw.rearScale, timestampSec) }
        : {}),
      ...(raw.yaw !== undefined ? { yaw: this.yaw.filter(raw.yaw, timestampSec) } : {}),
    };
  }

  reset() {
    this.x.reset();
    this.y.reset();
    this.scale.reset();
    this.spacing.reset();
    this.roll.reset();
    this.rearScale.reset();
    this.yaw.reset();
  }
}
