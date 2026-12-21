import type { WheelEllipse, PoseEstimate } from '@/lib/detect/wheelGeometry';
import { estimateDualWheelPose } from '@/lib/detect/wheelGeometry';

export type WorkerDetectRequest = {
  id: number;
  width: number;
  height: number;
  imageBitmap?: ImageBitmap;
  timestampMs: number;
};

export type WorkerDetectResponse = {
  id: number;
  wheels: WheelEllipse[];
  confidence: number;
  backend: 'onnx-worker' | 'fallback';
};

export type WheelDetectorBridgeResult = {
  wheels: WheelEllipse[];
  confidence: number;
  pose: PoseEstimate | null;
  backend: 'onnx-worker' | 'fallback';
};

export type WheelDetectorBridgeOptions = {
  /** Optional custom worker URL (e.g., an ONNX Runtime Web wheel-detector worker). */
  workerFactory?: () => Worker;
  /** Optional main-thread fallback detector invoked when no worker is configured or fails. */
  fallbackDetect: (width: number, height: number, timestampMs: number) => Promise<WheelEllipse[]>;
  /** Minimum interval in ms between consecutive detections to keep UI smooth. */
  minIntervalMs?: number;
};

/**
 * Typed bridge that offloads wheel detection to a dedicated Web Worker when available
 * (e.g., future ONNX/WebGPU YOLOv8n-wheel model) and seamlessly falls back to the
 * existing main-thread MediaPipe detector with zero external 404 requests.
 */
export function createWheelDetectorBridge(options: WheelDetectorBridgeOptions) {
  const minIntervalMs = options.minIntervalMs ?? 250;
  let worker: Worker | null = null;
  let workerFailed = false;
  let lastRunMs = 0;
  let requestSeq = 0;
  let active = false;
  const pending = new Map<
    number,
    { resolve: (res: WorkerDetectResponse) => void; reject: (err: Error) => void }
  >();

  const ensureWorker = (): Worker | null => {
    if (workerFailed || !options.workerFactory || typeof Worker === 'undefined') {
      return null;
    }
    if (worker) return worker;
    try {
      const instance = options.workerFactory();
      instance.onmessage = (event: MessageEvent<WorkerDetectResponse>) => {
        const msg = event.data;
        const entry = pending.get(msg.id);
        if (!entry) return;
        pending.delete(msg.id);
        entry.resolve(msg);
      };
      instance.onerror = () => {
        workerFailed = true;
        pending.forEach(({ reject }) => reject(new Error('Wheel worker failed')));
        pending.clear();
        instance.terminate();
        worker = null;
      };
      worker = instance;
      return worker;
    } catch {
      workerFailed = true;
      return null;
    }
  };

  const toResult = (
    wheels: WheelEllipse[],
    width: number,
    height: number,
    confidence: number,
    backend: 'onnx-worker' | 'fallback',
  ): WheelDetectorBridgeResult => {
    let pose: PoseEstimate | null = null;
    if (wheels.length >= 2) {
      const sorted = [...wheels].sort((a, b) => a.cx - b.cx);
      pose = estimateDualWheelPose(sorted[0]!, sorted[sorted.length - 1]!, width, height);
    }
    return { wheels, confidence, pose, backend };
  };

  return {
    /** Runs detection while skipping overlapping or overly frequent frames. */
    async detect(
      width: number,
      height: number,
      timestampMs: number,
      imageBitmap?: ImageBitmap,
    ): Promise<WheelDetectorBridgeResult | null> {
      if (active || timestampMs - lastRunMs < minIntervalMs) {
        imageBitmap?.close?.();
        return null;
      }
      active = true;
      lastRunMs = timestampMs;

      try {
        const w = ensureWorker();
        if (w) {
          const id = ++requestSeq;
          const req: WorkerDetectRequest = { id, width, height, timestampMs, imageBitmap };
          const response = await new Promise<WorkerDetectResponse>((resolve, reject) => {
            pending.set(id, { resolve, reject });
            if (imageBitmap) {
              w.postMessage(req, [imageBitmap]);
            } else {
              w.postMessage(req);
            }
          });
          return toResult(response.wheels, width, height, response.confidence, response.backend);
        }

        imageBitmap?.close?.();
        const fallbackWheels = await options.fallbackDetect(width, height, timestampMs);
        return toResult(fallbackWheels, width, height, fallbackWheels.length > 0 ? 0.75 : 0, 'fallback');
      } catch {
        const fallbackWheels = await options.fallbackDetect(width, height, timestampMs);
        return toResult(fallbackWheels, width, height, fallbackWheels.length > 0 ? 0.75 : 0, 'fallback');
      } finally {
        active = false;
      }
    },

    dispose() {
      pending.forEach(({ reject }) => reject(new Error('Wheel worker disposed')));
      pending.clear();
      worker?.terminate();
      worker = null;
    },
  };
}
