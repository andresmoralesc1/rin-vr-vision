import type { WheelAnchor } from '@/lib/detect/wheelDetector';
import { normalizeVehicleType, type VehicleType } from '@/lib/rims/vehicleRecommend';

export type AiWheelEntry = {
  cx: number;
  cy: number;
  radiusX: number;
  radiusY: number;
};

export type AiDetectionResponse = {
  detected: boolean;
  vehicleLabel?: string;
  vehicleType?: VehicleType;
  carBox?: { x: number; y: number; width: number; height: number };
  wheels: AiWheelEntry[];
  yawDeg?: number;
  rollDeg?: number;
  rearScale?: number;
  confidence?: number;
};

export type AiDetectResult = {
  anchor: WheelAnchor;
  vehicleLabel?: string;
  vehicleType?: VehicleType;
};

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, v));
const isFiniteNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);

/**
 * Validates and converts the JSON returned by `/api/detect-wheels` into a
 * normalized `WheelAnchor` ready for `mapAnchorToViewport()`.
 */
export function buildAnchorFromAiResult(
  raw: unknown,
  frameWidth: number,
  frameHeight: number,
): AiDetectResult | null {
  if (!raw || typeof raw !== 'object') return null;
  const data = raw as Record<string, unknown>;
  if (!data.detected || !Array.isArray(data.wheels) || data.wheels.length === 0) return null;

  const wheels: AiWheelEntry[] = [];
  for (const item of data.wheels.slice(0, 2)) {
    if (!item || typeof item !== 'object') continue;
    const w = item as Record<string, unknown>;
    if (!isFiniteNum(w.cx) || !isFiniteNum(w.cy) || !isFiniteNum(w.radiusX) || !isFiniteNum(w.radiusY)) {
      continue;
    }
    if (w.cx < 0 || w.cx > 1 || w.cy < 0 || w.cy > 1 || w.radiusX <= 0.015 || w.radiusY <= 0.02) {
      continue;
    }
    wheels.push({
      cx: clamp(w.cx, 0, 1),
      cy: clamp(w.cy, 0, 1),
      radiusX: clamp(w.radiusX, 0.02, 0.35),
      radiusY: clamp(w.radiusY, 0.025, 0.48),
    });
  }
  if (wheels.length === 0) return null;

  wheels.sort((a, b) => a.cx - b.cx);

  const safeW = Math.max(1, frameWidth);
  const safeH = Math.max(1, frameHeight);
  const aspectRatio = safeW / safeH;
  const hToW = safeH / safeW;

  const left = wheels[0]!;
  const right = wheels[1];
  const isSingle = !right;

  const avgRxW = right ? (left.radiusX + right.radiusX) / 2 : left.radiusX;
  const avgRyW = right ? ((left.radiusY + right.radiusY) / 2) * hToW : left.radiusY * hToW;
  const radius = clamp(Math.max(avgRxW, avgRyW), 0.035, 0.28);

  const ellipseRatio = clamp((left.radiusX * aspectRatio) / Math.max(0.001, left.radiusY), 0.5, 1.05);

  const centerX = right ? (left.cx + right.cx) * 0.5 : left.cx;
  const centerY = right ? (left.cy + right.cy) * 0.5 : left.cy;
  const wheelSpacing = right ? clamp(right.cx - left.cx, 0.14, 0.9) : undefined;

  let rollDeg = isFiniteNum(data.rollDeg) ? clamp(data.rollDeg, -25, 25) : 0;
  if (right) {
    const dxPx = Math.max(12, (right.cx - left.cx) * safeW);
    const dyPx = -(right.cy - left.cy) * safeH;
    // Derive exact axle slope straight from the two AI hub centers.
    rollDeg = clamp(Math.round(((Math.atan2(dyPx, dxPx) * 180) / Math.PI) * 10) / 10, -25, 25);
  }
  rollDeg = rollDeg === 0 ? 0 : rollDeg;

  let rearScale = isFiniteNum(data.rearScale) ? clamp(data.rearScale, 0.65, 1.3) : 1.0;
  if (right) {
    const leftAvgPx = (left.radiusX * safeW + left.radiusY * safeH) / 2;
    const rightAvgPx = (right.radiusX * safeW + right.radiusY * safeH) / 2;
    if (leftAvgPx > 0) {
      rearScale = clamp(Math.round((rightAvgPx / leftAvgPx) * 100) / 100, 0.65, 1.3);
    }
  }

  const rawYaw = isFiniteNum(data.yawDeg) ? clamp(data.yawDeg, -65, 65) : 0;
  const yawDeg = rawYaw === 0 ? 0 : rawYaw;
  const confidence = isFiniteNum(data.confidence) ? clamp(data.confidence, 0.1, 0.99) : 0.9;

  const rawBox = data.carBox && typeof data.carBox === 'object' ? (data.carBox as Record<string, unknown>) : null;
  const carBox =
    rawBox &&
    isFiniteNum(rawBox.x) &&
    isFiniteNum(rawBox.y) &&
    isFiniteNum(rawBox.width) &&
    isFiniteNum(rawBox.height) &&
    rawBox.width > 0.05 &&
    rawBox.height > 0.05
      ? {
          x: clamp(rawBox.x, 0, 1),
          y: clamp(rawBox.y, 0, 1),
          width: clamp(rawBox.width, 0.05, 1),
          height: clamp(rawBox.height, 0.05, 1),
        }
      : undefined;

  const vehicleLabel =
    typeof data.vehicleLabel === 'string' && data.vehicleLabel.trim().length > 0
      ? data.vehicleLabel.trim().slice(0, 40)
      : undefined;
  const vehicleType = normalizeVehicleType(data.vehicleType);

  const anchor: WheelAnchor = {
    x: centerX,
    y: centerY,
    radius,
    confidence,
    source: 'ai',
    frontWheel: { x: left.cx, y: left.cy },
    ...(right ? { rearWheel: { x: right.cx, y: right.cy } } : {}),
    ...(wheelSpacing !== undefined ? { wheelSpacing } : {}),
    ...(isSingle ? { singleWheel: true } : {}),
    ...(vehicleLabel ? { vehicleLabel } : {}),
    ...(vehicleType ? { vehicleType } : {}),
    ...(carBox ? { carBox } : {}),
    yawDeg,
    rollDeg,
    rearScale,
    ellipseRatio,
  };

  return {
    anchor,
    ...(vehicleLabel ? { vehicleLabel } : {}),
    ...(vehicleType ? { vehicleType } : {}),
  };
}

/**
 * Captures and downscales an `<img>` or `<video>` frame to compact JPEG base64
 * for fast mobile upload to `/api/detect-wheels`.
 */
export function encodeFrameForAi(
  source: HTMLImageElement | HTMLVideoElement,
): { imageBase64: string; mimeType: 'image/jpeg'; width: number; height: number } | null {
  if (typeof document === 'undefined') return null;

  const natW = source instanceof HTMLVideoElement ? source.videoWidth : source.naturalWidth;
  const natH = source instanceof HTMLVideoElement ? source.videoHeight : source.naturalHeight;
  if (natW <= 0 || natH <= 0) return null;

  const maxDim = 1024;
  const scale = Math.max(natW, natH) > maxDim ? maxDim / Math.max(natW, natH) : 1;
  const width = Math.max(64, Math.round(natW * scale));
  const height = Math.max(64, Math.round(natH * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  try {
    ctx.drawImage(source, 0, 0, width, height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.84);
    const commaIdx = dataUrl.indexOf(',');
    if (commaIdx < 0) return null;
    const imageBase64 = dataUrl.slice(commaIdx + 1);
    return { imageBase64, mimeType: 'image/jpeg', width: natW, height: natH };
  } catch {
    return null;
  }
}

export async function detectWheelWithAi(
  source: HTMLImageElement | HTMLVideoElement,
  options?: { signal?: AbortSignal; timeoutMs?: number },
): Promise<AiDetectResult | null> {
  const encoded = encodeFrameForAi(source);
  if (!encoded) return null;

  const controller = new AbortController();
  const timeoutMs = options?.timeoutMs ?? 12000;
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  const onExternalAbort = () => controller.abort();
  options?.signal?.addEventListener('abort', onExternalAbort, { once: true });

  try {
    const res = await fetch('/api/detect-wheels', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(encoded),
      signal: controller.signal,
    });
    if (!res.ok) return null;
    const payload = (await res.json()) as unknown;
    return buildAnchorFromAiResult(payload, encoded.width, encoded.height);
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    options?.signal?.removeEventListener('abort', onExternalAbort);
  }
}
