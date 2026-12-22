/**
 * MediaPipe-based car & dual-wheel detector.
 *
 * Pipeline (browser-only):
 *   1. `loadDetector()` resolves the WASM runtime + downloads the
 *      EfficientDet-Lite0 model once, then caches the detector.
 *   2. `detectWheel(detector, video)` runs detection on the current
 *      `<video>` frame and projects both front and rear wheel anchors
 *      inside the detected car bounding box.
 *   3. `detectWheelInImage(image)` runs detection on an uploaded static
 *      car photo by drawing it to an offscreen canvas.
 */

import {
  FilesetResolver,
  ObjectDetector,
  type Detection,
} from '@mediapipe/tasks-vision';
import { refineWheelsFromImageData } from '@/lib/detect/wheelRefine';

const WASM_BASE =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@1.0.1/wasm';
const MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/object_detector/efficientdet_lite0/float16/1/efficientdet_lite0.tflite';

export type NormalizedBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

/** Normalized wheel position in the camera/image frame (0..1 each axis). */
export type WheelAnchor = {
  /** Center X between front and rear wheel (or single wheel anchor). */
  x: number;
  /** Wheel axle Y coordinate (0 = top, 1 = bottom). */
  y: number;
  /** Approximate wheel radius in normalized units (relative to frame width). */
  radius: number;
  /** 0..1 detector confidence. UI can drop below 0.35. */
  confidence: number;
  source: 'detected' | 'fallback' | 'ai';
  /** Optional detected front wheel coordinate (0..1). */
  frontWheel?: { x: number; y: number };
  /** Optional detected rear wheel coordinate (0..1). */
  rearWheel?: { x: number; y: number };
  /** Normalized wheelbase distance between front and rear wheels (0..1). */
  wheelSpacing?: number;
  /** True when only a single close-up wheel was detected. */
  singleWheel?: boolean;
  /** Optional short vehicle label from vision AI (e.g. "Sedán negro"). */
  vehicleLabel?: string;
  /** Optional vehicle body type inferred by vision AI (e.g. "suv", "sedan"). */
  vehicleType?: 'sedan' | 'hatchback' | 'suv' | 'pickup' | 'coupe' | 'other';
  /** Optional car bounding box for visual AR tracking reticle overlay. */
  carBox?: NormalizedBox;
  /** Optional CV-estimated 3/4 yaw angle in degrees. */
  yawDeg?: number;
  /** Optional CV-estimated road axle roll angle in degrees. */
  rollDeg?: number;
  /** Optional CV-estimated rear/far wheel relative scale. */
  rearScale?: number;
  /** Optional projected wheel ellipse ratio (rx / ry) for visual reticle. */
  ellipseRatio?: number;
};

let cachedDetector: ObjectDetector | null = null;
let cachedPromise: Promise<ObjectDetector> | null = null;

export async function loadDetector(): Promise<ObjectDetector> {
  if (cachedDetector) return cachedDetector;
  if (cachedPromise) return cachedPromise;

  cachedPromise = (async () => {
    try {
      const vision = await FilesetResolver.forVisionTasks(WASM_BASE);
      let detector: ObjectDetector;
      try {
        // Prefer WebGL/GPU delegate for lower mobile inference latency.
        detector = await ObjectDetector.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL, delegate: 'GPU' },
          scoreThreshold: 0.28,
          runningMode: 'VIDEO',
        });
      } catch {
        // Gracefully fall back to CPU WASM on browsers/GPUs without GPU delegate support.
        detector = await ObjectDetector.createFromOptions(vision, {
          baseOptions: { modelAssetPath: MODEL_URL },
          scoreThreshold: 0.28,
          runningMode: 'VIDEO',
        });
      }
      cachedDetector = detector;
      return detector;
    } catch (err) {
      cachedPromise = null;
      throw err;
    }
  })();

  return cachedPromise;
}

export async function disposeDetector(): Promise<void> {
  if (cachedDetector) {
    cachedDetector.close();
    cachedDetector = null;
  }
  cachedPromise = null;
}

let refineCanvas: HTMLCanvasElement | null = null;

function extractRefinedImageData(
  source: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
  width: number,
  height: number,
): { imageData: ImageData; scale: number } | null {
  if (typeof document === 'undefined' || width <= 0 || height <= 0) return null;
  const maxW = 420;
  const scale = width > maxW ? maxW / width : 1;
  const rw = Math.max(48, Math.round(width * scale));
  const rh = Math.max(32, Math.round(height * scale));
  if (!refineCanvas) refineCanvas = document.createElement('canvas');
  if (refineCanvas.width !== rw) refineCanvas.width = rw;
  if (refineCanvas.height !== rh) refineCanvas.height = rh;
  const ctx = refineCanvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  try {
    ctx.drawImage(source, 0, 0, rw, rh);
    return { imageData: ctx.getImageData(0, 0, rw, rh), scale };
  } catch {
    return null;
  }
}

function buildAnchorFromDetection(
  car: Detection,
  width: number,
  height: number,
  source?: HTMLVideoElement | HTMLCanvasElement | HTMLImageElement,
): WheelAnchor | null {
  const bbox = car.boundingBox;
  if (!bbox) return null;

  const boxX = bbox.originX / width;
  const boxY = bbox.originY / height;
  const boxW = bbox.width / width;
  const boxH = bbox.height / height;

  // Baseline heuristic prior inside the car bounding box
  let frontX = boxX + boxW * 0.23;
  let frontY = boxY + boxH * 0.76;
  let rearX = boxX + boxW * 0.77;
  let rearY = boxY + boxH * 0.76;
  let radius = Math.min(bbox.width * 0.145, bbox.height * 0.34) / width;
  let confidence = bestCarScore(car);
  let yawDeg: number | undefined;
  let rollDeg: number | undefined;
  let rearScale: number | undefined;
  let ellipseRatio: number | undefined;

  // Refine hub centers, true radius, and 3/4 ellipse pose against real image pixels
  if (source) {
    const sample = extractRefinedImageData(source, width, height);
    if (sample) {
      const refined = refineWheelsFromImageData(sample.imageData, {
        x: bbox.originX * sample.scale,
        y: bbox.originY * sample.scale,
        width: bbox.width * sample.scale,
        height: bbox.height * sample.scale,
      });
      if (refined) {
        frontX = refined.frontWheel.cx;
        frontY = refined.frontWheel.cy;
        rearX = refined.rearWheel.cx;
        rearY = refined.rearWheel.cy;
        const aspectRatio = width / Math.max(1, height);
        const hToW = height / Math.max(1, width);
        // Convert vertical radii (height-normalized) into width-normalized units for consistent scaling.
        const avgRxW = (refined.frontWheel.rx + refined.rearWheel.rx) / 2;
        const avgRyW = ((refined.frontWheel.ry + refined.rearWheel.ry) / 2) * hToW;
        const avgR = Math.max(avgRxW, avgRyW);
        radius = Math.max(0.035, Math.min(0.22, avgR));
        yawDeg = refined.pose.yawDeg;
        rollDeg = refined.pose.rollDeg;
        rearScale = refined.pose.rearScale;
        const fRatio =
          refined.frontWheel.ry > 0 ? (refined.frontWheel.rx * aspectRatio) / refined.frontWheel.ry : 1;
        ellipseRatio = Math.max(0.55, Math.min(1.05, fRatio));
        confidence = Math.min(0.99, confidence * 0.75 + refined.featureConfidence * 0.35);
      }
    }
  }

  const centerX = (frontX + rearX) * 0.5;
  const centerY = (frontY + rearY) * 0.5;
  const wheelSpacing = Math.max(0.18, rearX - frontX);

  return {
    x: centerX,
    y: centerY,
    radius,
    confidence,
    source: 'detected',
    frontWheel: { x: frontX, y: frontY },
    rearWheel: { x: rearX, y: rearY },
    wheelSpacing,
    carBox: { x: boxX, y: boxY, width: boxW, height: boxH },
    ...(yawDeg !== undefined ? { yawDeg } : {}),
    ...(rollDeg !== undefined ? { rollDeg } : {}),
    ...(rearScale !== undefined ? { rearScale } : {}),
    ...(ellipseRatio !== undefined ? { ellipseRatio } : {}),
  };
}

let lastTimestampMs = 0;
function nextTimestampMs(): number {
  const now = Math.floor(performance.now());
  lastTimestampMs = now > lastTimestampMs ? now : lastTimestampMs + 1;
  return lastTimestampMs;
}

export function detectWheel(detector: ObjectDetector, video: HTMLVideoElement): WheelAnchor | null {
  const width = video.videoWidth;
  const height = video.videoHeight;
  if (width === 0 || height === 0) return null;

  const result = detector.detectForVideo(video, nextTimestampMs());
  const car = pickBestCar(result.detections, width, height);
  if (!car) return null;

  return buildAnchorFromDetection(car, width, height, video);
}

function detectWheelsOfflineFallback(
  source: HTMLImageElement | HTMLCanvasElement,
  width: number,
  height: number,
): WheelAnchor | null {
  const maxW = 240;
  const scale = Math.min(1, maxW / Math.max(1, width));
  const sw = Math.max(48, Math.round(width * scale));
  const sh = Math.max(32, Math.round(height * scale));
  const work = document.createElement('canvas');
  work.width = sw;
  work.height = sh;
  const wctx = work.getContext('2d');
  if (!wctx) return null;
  wctx.drawImage(source, 0, 0, sw, sh);
  const imgData = wctx.getImageData(0, 0, sw, sh);
  // Assume vehicle fills the central 84% horizontally and lower-mid 56% vertically.
  const carBoxPx = {
    x: Math.round(sw * 0.08),
    y: Math.round(sh * 0.24),
    width: Math.round(sw * 0.84),
    height: Math.round(sh * 0.56),
  };
  const refined = refineWheelsFromImageData(imgData, carBoxPx);
  if (!refined) return null;

  const frontX = refined.frontWheel.cx;
  const frontY = refined.frontWheel.cy;
  const rearX = refined.rearWheel.cx;
  const rearY = refined.rearWheel.cy;
  const aspectRatio = sw / Math.max(1, sh);
  const hToW = sh / Math.max(1, sw);
  const radius = Math.max(
    0.045,
    Math.min(0.16, Math.max(refined.frontWheel.rx, refined.frontWheel.ry * hToW)),
  );
  const fRatio =
    refined.frontWheel.ry > 0 ? (refined.frontWheel.rx * aspectRatio) / refined.frontWheel.ry : 1;

  return {
    x: (frontX + rearX) * 0.5,
    y: (frontY + rearY) * 0.5,
    radius,
    confidence: Math.max(0.35, Math.min(0.85, refined.featureConfidence)),
    source: 'fallback',
    frontWheel: { x: frontX, y: frontY },
    rearWheel: { x: rearX, y: rearY },
    wheelSpacing: Math.max(0.18, rearX - frontX),
    carBox: { x: 0.08, y: 0.24, width: 0.84, height: 0.56 },
    yawDeg: refined.pose.yawDeg,
    rollDeg: refined.pose.rollDeg,
    rearScale: refined.pose.rearScale,
    ellipseRatio: Math.max(0.55, Math.min(1.05, fRatio)),
  };
}

/**
 * Run car/wheel detection against a static `<img>` (uploaded photo or studio demo).
 * Falls back cleanly to local pure-TS Sobel wheel refinement if MediaPipe CDN
 * is unreachable (offline / blocked network).
 */
export async function detectWheelInImage(img: HTMLImageElement): Promise<WheelAnchor | null> {
  const natW = img.naturalWidth;
  const natH = img.naturalHeight;
  if (natW === 0 || natH === 0) return null;

  // Downscale huge phone photos before inference for speed & memory safety (EfficientDet runs at 320px).
  const maxDetectW = 960;
  const detectScale = natW > maxDetectW ? maxDetectW / natW : 1;
  const width = Math.max(64, Math.round(natW * detectScale));
  const height = Math.max(48, Math.round(natH * detectScale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(img, 0, 0, width, height);

  try {
    const detector = await loadDetector();
    const result = detector.detectForVideo(canvas, nextTimestampMs());
    const car = pickBestCar(result.detections, width, height);
    if (car) return buildAnchorFromDetection(car, width, height, canvas);
  } catch {
    // Fall through to pure local CV detector when offline or CDN fails.
  }

  return detectWheelsOfflineFallback(canvas, width, height);
}

const VEHICLE_CLASSES = new Set(['car', 'truck', 'bus']);

function pickBestCar(detections: Detection[], frameW = 1, frameH = 1): Detection | null {
  let best: Detection | null = null;
  let bestRank = -1;
  const invArea = 1 / Math.max(1, frameW * frameH);

  for (const d of detections) {
    const isVehicle = d.categories?.some((c) => VEHICLE_CLASSES.has(c.categoryName));
    if (!isVehicle) continue;
    const score = bestCarScore(d);
    const bbox = d.boundingBox;
    let rank = score;
    if (bbox && frameW > 1 && frameH > 1) {
      const areaNorm = (bbox.width * bbox.height) * invArea;
      const cxNorm = (bbox.originX + bbox.width * 0.5) / frameW;
      const cyNorm = (bbox.originY + bbox.height * 0.5) / frameH;
      const centerDist = Math.hypot(cxNorm - 0.5, cyNorm - 0.55);
      const centerBoost = Math.max(0.65, 1.15 - centerDist * 0.7);
      // Prefer the prominent centered car in front of the camera over tiny distant background cars.
      rank = score * Math.sqrt(Math.max(0.02, areaNorm)) * centerBoost;
    }
    if (!best || rank > bestRank) {
      best = d;
      bestRank = rank;
    }
  }
  return best;
}

function bestCarScore(d: Detection): number {
  const cat = d.categories?.find((c) => VEHICLE_CLASSES.has(c.categoryName));
  return cat?.score ?? 0;
}

/**
 * Remaps normalized MediaPipe coordinates from the natural image/video frame
 * into the rendered viewport box after CSS `object-cover` or `object-contain`.
 */
export function mapAnchorToViewport(
  anchor: WheelAnchor,
  sourceWidth: number,
  sourceHeight: number,
  viewWidth: number,
  viewHeight: number,
  contain: boolean,
): WheelAnchor {
  if (sourceWidth <= 0 || sourceHeight <= 0 || viewWidth <= 0 || viewHeight <= 0) {
    return anchor;
  }

  const fitScale = contain
    ? Math.min(viewWidth / sourceWidth, viewHeight / sourceHeight)
    : Math.max(viewWidth / sourceWidth, viewHeight / sourceHeight);
  const renderedW = sourceWidth * fitScale;
  const renderedH = sourceHeight * fitScale;
  const offsetX = (viewWidth - renderedW) / 2;
  const offsetY = (viewHeight - renderedH) / 2;

  const mapX = (nx: number) => (nx * renderedW + offsetX) / viewWidth;
  const mapY = (ny: number) => (ny * renderedH + offsetY) / viewHeight;
  const mapW = (nw: number) => (nw * renderedW) / viewWidth;
  const mapH = (nh: number) => (nh * renderedH) / viewHeight;

  return {
    ...anchor,
    x: mapX(anchor.x),
    y: mapY(anchor.y),
    radius: mapW(anchor.radius),
    ...(anchor.wheelSpacing !== undefined ? { wheelSpacing: mapW(anchor.wheelSpacing) } : {}),
    ...(anchor.frontWheel
      ? { frontWheel: { x: mapX(anchor.frontWheel.x), y: mapY(anchor.frontWheel.y) } }
      : {}),
    ...(anchor.rearWheel
      ? { rearWheel: { x: mapX(anchor.rearWheel.x), y: mapY(anchor.rearWheel.y) } }
      : {}),
    ...(anchor.carBox
      ? {
          carBox: {
            x: mapX(anchor.carBox.x),
            y: mapY(anchor.carBox.y),
            width: mapW(anchor.carBox.width),
            height: mapH(anchor.carBox.height),
          },
        }
      : {}),
  };
}
