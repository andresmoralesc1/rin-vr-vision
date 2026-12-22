'use client';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useCamera } from '@/lib/camera/useCamera';
import { isHttpsContext } from '@/lib/camera/permissionStates';
import { useCalibration } from '@/lib/calibration/context';
import { formatPriceCop, getRim } from '@/lib/rims/catalog';
import { buildShareUrl, parseCalibrationFromQuery } from '@/lib/rims/shareUrl';
import { CALIPER_OPTIONS, FINISH_OPTIONS } from '@/lib/three/materials';
import {
  DEFAULT_LIGHT_ESTIMATE,
  estimateLightFromSource,
  type SceneLightEstimate,
} from '@/lib/three/lightSampler';
import {
  buildWhatsAppQuoteUrl,
  deleteSavedLook,
  loadSavedLooks,
  saveLook,
  type SavedLook,
} from '@/lib/rims/favorites';
import { BackButton } from '@/components/ar/BackButton';
import { CalibrationDrawer } from '@/components/ar/CalibrationDrawer';
import { FavoritesDrawer } from '@/components/ar/FavoritesDrawer';
import { FramingGuide } from '@/components/ar/FramingGuide';
import { GestureCanvas } from '@/components/ar/GestureCanvas';
import { GestureHints } from '@/components/ar/GestureHints';
import { RimCarousel } from '@/components/ar/RimCarousel';
import { RimPicker } from '@/components/ar/RimPicker';
import { SplitCompareSlider } from '@/components/ar/SplitCompareSlider';
import { TopBar } from '@/components/ar/TopBar';
import { TwoTapAligner, type TwoTapResult } from '@/components/ar/TwoTapAligner';
import { Logo } from '@/components/ui/Logo';
import { PWAInstallButton } from '@/components/pwa/PWAInstallButton';
import { DEMO_CARS, getDemoCar, type DemoCarId } from '@/lib/rims/demoCars';
import { buildComparisonCardCanvas } from '@/lib/capture/compareCard';
import {
  isReelRecordingSupported,
  recordComparisonReel,
  type ReelRecorderHandle,
} from '@/lib/capture/reelRecorder';
import {
  projectCalibrationWheelsToViewport,
  renderFenderOcclusionOverlay,
} from '@/lib/detect/fenderOcclusion';
import { evaluateFrameQuality, sampleVideoLuminance } from '@/lib/detect/frameQuality';
import { mapAnchorToViewport, type WheelAnchor } from '@/lib/detect/wheelDetector';
import { detectWheelWithAi } from '@/lib/detect/aiWheelDetect';
import { computeScaleFromRadiusNorm } from '@/lib/detect/wheelGeometry';
import { WheelPoseSmoother } from '@/lib/detect/oneEuroFilter';
import {
  getVehicleRecommendation,
  type VehicleRecommendation,
} from '@/lib/rims/vehicleRecommend';

const STUDIO_ENTRY_BG = getDemoCar('coupe').image;

const RimViewer = dynamic(
  () => import('@/components/ar/RimViewer').then((m) => m.RimViewer),
  { ssr: false },
);

type StageMode = 'none' | 'camera' | 'photo' | 'demo';
type StudioPreset = 'taller' | 'dia' | 'noche';

const STUDIO_PRESETS: Record<
  StudioPreset,
  { label: string; imgClass: string; canvasFilter: string; light: Partial<SceneLightEstimate> }
> = {
  taller: {
    label: 'Taller',
    imgClass: '',
    canvasFilter: 'none',
    light: { intensity: 1.0, envIntensity: 1.05, skyHex: '#e2e8f0', groundHex: '#18181b', tintHex: '#e5e7eb' },
  },
  dia: {
    label: 'Día',
    imgClass: 'brightness-125 saturate-150',
    canvasFilter: 'brightness(1.25) saturate(1.5)',
    light: { intensity: 1.32, envIntensity: 1.3, skyHex: '#f8fafc', groundHex: '#3f3f46', tintHex: '#fff7ed' },
  },
  noche: {
    label: 'Noche',
    imgClass: 'brightness-75 contrast-125 saturate-50',
    canvasFilter: 'brightness(0.75) contrast(1.25) saturate(0.5)',
    light: { intensity: 0.72, envIntensity: 0.85, skyHex: '#93c5fd', groundHex: '#09090b', tintHex: '#dbeafe' },
  },
};

export function CameraStage({ children }: { children?: React.ReactNode }) {
  const { status, stream, error, request, stop } = useCamera();
  const { calibration, dispatch, canUndo, canRedo, undo, redo } = useCalibration();

  const [settingsOpen, setSettingsOpen] = useState(false);
  const [favoritesOpen, setFavoritesOpen] = useState(false);
  const [savedLooks, setSavedLooks] = useState<SavedLook[]>([]);
  const [mode, setMode] = useState<StageMode>('none');
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const [splitActive, setSplitActive] = useState(false);
  const [splitPercent, setSplitPercent] = useState(50);
  const [scanning, setScanning] = useState(false);
  const [tracking, setTracking] = useState(false);
  const [lightEstimate, setLightEstimate] = useState<SceneLightEstimate>(DEFAULT_LIGHT_ESTIMATE);
  const [toast, setToast] = useState<string | null>(null);
  const [detectedAnchor, setDetectedAnchor] = useState<WheelAnchor | null>(null);
  const [isHttps, setIsHttps] = useState(true);
  const [alignMode, setAlignMode] = useState(false);
  const [activePanel, setActivePanel] = useState<'none' | 'rims' | 'finish' | 'tools'>('none');
  const [carLocked, setCarLocked] = useState(false);
  const [showHints, setShowHints] = useState(false);
  const [studioPreset, setStudioPreset] = useState<StudioPreset>('taller');
  const [demoCarId, setDemoCarId] = useState<DemoCarId>('coupe');
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const [peekOriginal, setPeekOriginal] = useState(false);
  const [photoContain, setPhotoContain] = useState(true);
  const [demoContain, setDemoContain] = useState(false);
  const [webglLost, setWebglLost] = useState(false);
  const [recordingReel, setRecordingReel] = useState(false);
  const [reelSupported, setReelSupported] = useState(false);
  const [frozenFrame, setFrozenFrame] = useState(false);
  const [qualityHint, setQualityHint] = useState<string | null>(null);
  const [detectedVehicleLabel, setDetectedVehicleLabel] = useState<string | null>(null);
  const [vehicleRec, setVehicleRec] = useState<VehicleRecommendation | null>(null);
  const [occlusionReady, setOcclusionReady] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const occlusionCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reticleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hintTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reelRecorderRef = useRef<ReelRecorderHandle | null>(null);
  const smootherRef = useRef<WheelPoseSmoother>(new WheelPoseSmoother());
  const trackingPrevRef = useRef<{ x: number; wheelSpacing: number } | null>(null);
  const lockConfirmRef = useRef<{ x: number; y: number; at: number; count: number } | null>(null);
  const skipAutoDetectPhotoRef = useRef(false);
  const tiltDegRef = useRef(0);
  const rimSizeRef = useRef(calibration.rimSize);
  const modelIdRef = useRef(calibration.modelId);
  useEffect(() => {
    rimSizeRef.current = calibration.rimSize;
  }, [calibration.rimSize]);
  useEffect(() => {
    modelIdRef.current = calibration.modelId;
  }, [calibration.modelId]);

  const activeDemoCar = useMemo(() => getDemoCar(demoCarId), [demoCarId]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => setToast(null), 2600);
  }, []);

  const flashAnchor = useCallback((anchor: WheelAnchor) => {
    setDetectedAnchor(anchor);
    if (reticleTimerRef.current) clearTimeout(reticleTimerRef.current);
    reticleTimerRef.current = setTimeout(() => setDetectedAnchor(null), 2800);
  }, []);

  // Load saved looks, HTTPS state, reel support, and optional shared URL configuration on mount.
  useEffect(() => {
    setSavedLooks(loadSavedLooks());
    setIsHttps(isHttpsContext());
    setReelSupported(isReelRecordingSupported());
    const shared = parseCalibrationFromQuery(window.location.search);
    if (Object.keys(shared).length > 0) {
      dispatch({ type: 'prefill', partial: shared });
      showToast('Configuración compartida cargada');
    }
  }, [dispatch, showToast]);

  // Keyboard shortcuts for precision alignment and quick preview controls.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement ||
        mode === 'none'
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if ((e.metaKey || e.ctrlKey) && key === 'z') {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if ((e.metaKey || e.ctrlKey) && key === 'y') {
        e.preventDefault();
        redo();
        return;
      }
      if (key === 'escape') {
        if (alignMode) setAlignMode(false);
        else if (favoritesOpen) setFavoritesOpen(false);
        else if (settingsOpen) setSettingsOpen(false);
        else if (activePanel !== 'none') setActivePanel('none');
        return;
      }
      if (!carLocked || settingsOpen || favoritesOpen || alignMode) return;
      if (key === 'h') {
        setActivePanel((p) => (p === 'none' ? 'rims' : 'none'));
      } else if (key === 'r') {
        dispatch({ type: 'spin', value: !calibration.spin });
      } else if (key === 'c') {
        setSplitActive((v) => !v);
      } else if (key === 'o') {
        setPeekOriginal(true);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowRight' || e.key === 'ArrowUp' || e.key === 'ArrowDown') {
        e.preventDefault();
        const step = e.shiftKey ? 0.03 : 0.008;
        if (e.key === 'ArrowLeft') dispatch({ type: 'set', field: 'x', value: Math.max(-1, calibration.x - step) });
        if (e.key === 'ArrowRight') dispatch({ type: 'set', field: 'x', value: Math.min(1, calibration.x + step) });
        if (e.key === 'ArrowUp') dispatch({ type: 'set', field: 'y', value: Math.max(-1, calibration.y - step) });
        if (e.key === 'ArrowDown') dispatch({ type: 'set', field: 'y', value: Math.min(1, calibration.y + step) });
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() === 'o') setPeekOriginal(false);
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [
    mode,
    carLocked,
    settingsOpen,
    favoritesOpen,
    alignMode,
    activePanel,
    dispatch,
    undo,
    redo,
    calibration.spin,
    calibration.x,
    calibration.y,
  ]);

  // Clean up local blob GLB object URL on change/unmount.
  useEffect(() => {
    return () => {
      if (customGlbUrl && customGlbUrl.startsWith('blob:')) {
        URL.revokeObjectURL(customGlbUrl);
      }
    };
  }, [customGlbUrl]);

  useEffect(() => {
    if (status === 'granted') {
      setFrozenFrame(false);
      setCarLocked(false);
      setTracking(false);
      setActivePanel('none');
      setDetectedVehicleLabel(null);
      setVehicleRec(null);
      setMode('camera');
    }
  }, [status]);

  // Brief gesture hint once rims actually appear, auto-dismissed so the car stays clear.
  useEffect(() => {
    if (mode === 'none' || !carLocked) {
      setShowHints(false);
      if (mode === 'none') setActivePanel('none');
      return;
    }
    setShowHints(true);
    if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    hintTimerRef.current = setTimeout(() => setShowHints(false), 3400);
    return () => {
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
    };
  }, [mode, carLocked]);

  // Sample ambient scene light, direction, and reflections from the photo/video.
  const sampleSceneLight = useCallback(() => {
    if (mode === 'none') return;
    const source = mode === 'camera' ? videoRef.current : bgImgRef.current;
    const measured = source ? estimateLightFromSource(source) : DEFAULT_LIGHT_ESTIMATE;
    if (mode === 'demo') {
      const presetLight = STUDIO_PRESETS[studioPreset].light;
      setLightEstimate({
        ...measured,
        intensity: (presetLight.intensity ?? 1.0) * (measured.intensity * 0.65 + 0.35),
        envIntensity: presetLight.envIntensity ?? measured.envIntensity,
        skyHex: studioPreset === 'noche' ? presetLight.skyHex ?? measured.skyHex : measured.skyHex,
        tintHex: studioPreset === 'dia' ? presetLight.tintHex ?? measured.tintHex : measured.tintHex,
      });
    } else {
      setLightEstimate(measured);
    }
  }, [mode, studioPreset]);

  useEffect(() => {
    if (mode === 'none') return;
    const first = setTimeout(sampleSceneLight, 450);
    const interval = mode === 'camera' ? setInterval(sampleSceneLight, 1600) : null;
    return () => {
      clearTimeout(first);
      if (interval) clearInterval(interval);
    };
  }, [mode, photoUrl, studioPreset, demoCarId, sampleSceneLight]);

  // Subtle camera lighting & tilt hint while searching for a vehicle
  useEffect(() => {
    if (mode !== 'camera' || carLocked) {
      setQualityHint(null);
      return;
    }
    const onOrientation = (e: DeviceOrientationEvent) => {
      const beta = typeof e.beta === 'number' ? e.beta : 90;
      // Portrait upright ~90°, landscape ~0°; measure deviation from nearest level axis.
      const portraitTilt = Math.abs(Math.abs(beta) - 90);
      const gamma = typeof e.gamma === 'number' ? Math.abs(e.gamma) : 0;
      tiltDegRef.current = Math.min(portraitTilt, gamma);
    };
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    const check = () => {
      const luma = sampleVideoLuminance(videoRef.current);
      if (luma === null) return;
      const result = evaluateFrameQuality(luma, tiltDegRef.current);
      setQualityHint(result.hint);
    };
    const timer = setInterval(check, 950);
    return () => {
      window.removeEventListener('deviceorientation', onOrientation);
      clearInterval(timer);
    };
  }, [mode, carLocked]);

  // Real painted fender-arch pixel occlusion over 3D wheels for static photos, frozen frames, and studio demo
  useEffect(() => {
    const canOcclude =
      (mode === 'photo' || mode === 'demo') &&
      carLocked &&
      !peekOriginal &&
      calibration.maskOpacity > 0.02;
    const overlay = occlusionCanvasRef.current;
    if (!canOcclude || !overlay) {
      if (overlay) {
        const ctx = overlay.getContext('2d');
        ctx?.clearRect(0, 0, overlay.width, overlay.height);
      }
      setOcclusionReady(false);
      return;
    }

    const paint = () => {
      const img = bgImgRef.current;
      if (!img || !img.complete || img.naturalWidth <= 0) return;
      const viewW = img.clientWidth || window.innerWidth;
      const viewH = img.clientHeight || window.innerHeight;
      const wheels = projectCalibrationWheelsToViewport(calibration, viewW, viewH);
      const ok = renderFenderOcclusionOverlay(overlay, img, wheels, {
        viewWidth: viewW,
        viewHeight: viewH,
        contain: mode === 'photo' ? photoContain : demoContain,
        opacity: Math.min(1, calibration.maskOpacity * 0.92),
        canvasFilter: mode === 'demo' ? STUDIO_PRESETS[studioPreset].canvasFilter : 'none',
        fenderCut: calibration.fenderCut,
      });
      setOcclusionReady(ok);
    };

    const timer = setTimeout(paint, 90);
    const onResize = () => paint();
    window.addEventListener('resize', onResize);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', onResize);
    };
  }, [
    mode,
    carLocked,
    peekOriginal,
    photoUrl,
    demoCarId,
    photoContain,
    demoContain,
    studioPreset,
    calibration,
  ]);

  // Auto-detect car on camera start (while !carLocked) AND continuous tracking when "Seguir" is enabled.
  useEffect(() => {
    const shouldScan = mode === 'camera' && (!carLocked || tracking);
    if (!shouldScan) {
      smootherRef.current.reset();
      trackingPrevRef.current = null;
      return;
    }
    let cancelled = false;
    let rafId = 0;
    let rvfcId = 0;
    let lastDetectAt = 0;
    const MIN_DETECT_MS = carLocked ? 140 : 320;

    type VideoWithRvfc = HTMLVideoElement & {
      requestVideoFrameCallback?: (cb: () => void) => number;
      cancelVideoFrameCallback?: (id: number) => void;
    };

    (async () => {
      try {
        const { loadDetector, detectWheel } = await import('@/lib/detect/wheelDetector');
        const detector = await loadDetector();
        if (cancelled) return;

        const processFrame = () => {
          if (cancelled) return;
          const now = performance.now();
          const video = videoRef.current as VideoWithRvfc | null;

          if (video && video.readyState >= 2 && now - lastDetectAt >= MIN_DETECT_MS) {
            lastDetectAt = now;
            try {
              const rawAnchor = detectWheel(detector, video);
              const minConf = carLocked ? 0.4 : 0.35;
              if (rawAnchor && rawAnchor.confidence >= minConf) {
                const anchor = mapAnchorToViewport(
                  rawAnchor,
                  video.videoWidth,
                  video.videoHeight,
                  video.clientWidth,
                  video.clientHeight,
                  false,
                );
                const rawX = anchor.x * 2 - 1;
                const rawY = anchor.y * 2 - 1;
                const rawScale = computeScaleFromRadiusNorm(
                  anchor.radius,
                  video.clientWidth,
                  video.clientHeight,
                  rimSizeRef.current,
                );
                const rawSpacing =
                  anchor.wheelSpacing !== undefined
                    ? Math.max(0.18, Math.min(0.9, anchor.wheelSpacing))
                    : (trackingPrevRef.current?.wheelSpacing ?? 0.52);

                const prev = trackingPrevRef.current;
                // Reject wild single-frame jumps from background passing cars.
                if (!(prev && Math.abs(rawX - prev.x) > 0.55 && anchor.confidence < 0.65)) {
                  const smoothed = smootherRef.current.update(
                    {
                      x: rawX,
                      y: rawY,
                      scale: rawScale,
                      wheelSpacing: rawSpacing,
                      ...(anchor.rollDeg !== undefined ? { roll: anchor.rollDeg } : {}),
                      ...(anchor.rearScale !== undefined ? { rearScale: anchor.rearScale } : {}),
                      ...(anchor.yawDeg !== undefined ? { yaw: anchor.yawDeg } : {}),
                    },
                    now / 1000,
                  );
                  trackingPrevRef.current = { x: smoothed.x, wheelSpacing: smoothed.wheelSpacing };

                  if (!carLocked) {
                    const lastConfirm = lockConfirmRef.current;
                    const consistent =
                      lastConfirm &&
                      now - lastConfirm.at < 1400 &&
                      Math.abs(smoothed.x - lastConfirm.x) < 0.22 &&
                      Math.abs(smoothed.y - lastConfirm.y) < 0.18;
                    const count = consistent ? lastConfirm.count + 1 : 1;
                    lockConfirmRef.current = { x: smoothed.x, y: smoothed.y, at: now, count };

                    // Require 2 consistent frames unless confidence is very high to prevent false first locks.
                    if (anchor.confidence < 0.78 && count < 2) {
                      const nextVideo = videoRef.current as VideoWithRvfc | null;
                      if (nextVideo?.requestVideoFrameCallback) {
                        rvfcId = nextVideo.requestVideoFrameCallback(processFrame);
                      } else {
                        rafId = requestAnimationFrame(processFrame);
                      }
                      return;
                    }
                  }

                  dispatch({
                    type: 'autoCalibrate',
                    x: smoothed.x,
                    y: smoothed.y,
                    scale: smoothed.scale,
                    confidence: anchor.confidence,
                    wheelSpacing: smoothed.wheelSpacing,
                    dualMode: true,
                    ...(smoothed.roll !== undefined ? { roll: smoothed.roll } : {}),
                    ...(smoothed.rearScale !== undefined ? { rearScale: smoothed.rearScale } : {}),
                    ...(smoothed.yaw !== undefined && Math.abs(smoothed.yaw) > 14
                      ? { yaw: smoothed.yaw }
                      : {}),
                  });

                  if (!carLocked) {
                    lockConfirmRef.current = null;
                    setCarLocked(true);
                    flashAnchor(anchor);
                    showToast('Auto detectado');
                    return;
                  }
                  setDetectedAnchor(anchor);
                }
              }
            } catch {
              // Skip single failed frame silently.
            }
          }

          const nextVideo = videoRef.current as VideoWithRvfc | null;
          if (nextVideo?.requestVideoFrameCallback) {
            rvfcId = nextVideo.requestVideoFrameCallback(processFrame);
          } else {
            rafId = requestAnimationFrame(processFrame);
          }
        };

        const initialVideo = videoRef.current as VideoWithRvfc | null;
        if (initialVideo?.requestVideoFrameCallback) {
          rvfcId = initialVideo.requestVideoFrameCallback(processFrame);
        } else {
          rafId = requestAnimationFrame(processFrame);
        }
      } catch {
        if (!cancelled) {
          if (tracking) {
            setTracking(false);
            showToast('No se pudo activar seguimiento continuo');
          } else if (!carLocked) {
            showToast('Detección auto no disponible · Usa "2 toques"');
          }
        }
      }
    })();

    return () => {
      cancelled = true;
      if (rafId) cancelAnimationFrame(rafId);
      const video = videoRef.current as VideoWithRvfc | null;
      if (rvfcId && video?.cancelVideoFrameCallback) {
        video.cancelVideoFrameCallback(rvfcId);
      }
    };
  }, [mode, carLocked, tracking, dispatch, flashAnchor, showToast]);

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (reticleTimerRef.current) clearTimeout(reticleTimerRef.current);
      if (hintTimerRef.current) clearTimeout(hintTimerRef.current);
      reelRecorderRef.current?.stop();
    };
  }, []);

  const active = mode !== 'none';

  const currentQuoteUrl = useMemo(() => {
    const rim = getRim(calibration.modelId);
    const finish = FINISH_OPTIONS.find((f) => f.key === calibration.finish) ?? FINISH_OPTIONS[0]!;
    const caliper =
      CALIPER_OPTIONS.find((c) => c.key === calibration.caliper) ?? CALIPER_OPTIONS[0]!;
    const compareLabel =
      calibration.compareModelId || calibration.compareFinish
        ? `${getRim(calibration.compareModelId ?? calibration.modelId).label} (${
            (FINISH_OPTIONS.find((f) => f.key === (calibration.compareFinish ?? calibration.finish)) ?? finish).label
          })`
        : undefined;
    return buildWhatsAppQuoteUrl({
      modelLabel: rim.label,
      finishLabel: finish.label,
      caliperLabel: caliper.label,
      rimSize: calibration.rimSize,
      dualMode: calibration.dualMode,
      ...(compareLabel ? { compareLabel } : {}),
      ...(calibration.dropMm !== 0 ? { dropMm: calibration.dropMm } : {}),
    });
  }, [
    calibration.modelId,
    calibration.finish,
    calibration.caliper,
    calibration.rimSize,
    calibration.dualMode,
    calibration.compareModelId,
    calibration.compareFinish,
    calibration.dropMm,
  ]);

  const handlePhotoSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (photoUrl) URL.revokeObjectURL(photoUrl);
    const url = URL.createObjectURL(file);
    stop();
    skipAutoDetectPhotoRef.current = false;
    smootherRef.current.reset();
    trackingPrevRef.current = null;
    lockConfirmRef.current = null;
    setFrozenFrame(false);
    setPhotoContain(true);
    setTracking(false);
    setCarLocked(false);
    setDetectedAnchor(null);
    setDetectedVehicleLabel(null);
    setVehicleRec(null);
    setSplitActive(false);
    setAlignMode(false);
    setActivePanel('none');
    setPhotoUrl(url);
    setMode('photo');
    dispatch({
      type: 'prefill',
      partial: { x: 0, y: 0.14, scale: 0.42, pitch: 0, yaw: 0, roll: 0, dualMode: true, wheelSpacing: 0.52 },
    });
    e.target.value = '';
  };

  const handleFreezeFrame = () => {
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth <= 0) {
      showToast('Esperando señal de cámara…');
      return;
    }
    const snap = document.createElement('canvas');
    snap.width = video.videoWidth;
    snap.height = video.videoHeight;
    const ctx = snap.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, snap.width, snap.height);

    snap.toBlob(
      (blob) => {
        if (!blob) {
          showToast('No se pudo congelar la toma');
          return;
        }
        if (photoUrl) URL.revokeObjectURL(photoUrl);
        const url = URL.createObjectURL(blob);
        const alreadyLocked = carLocked;
        skipAutoDetectPhotoRef.current = alreadyLocked;
        stop();
        smootherRef.current.reset();
        trackingPrevRef.current = null;
        lockConfirmRef.current = null;
        setTracking(false);
        setPhotoContain(false);
        setFrozenFrame(true);
        setPhotoUrl(url);
        setMode('photo');
        showToast(alreadyLocked ? 'Toma congelada · Ajusta con calma' : 'Toma congelada · Analizando…');
      },
      'image/jpeg',
      0.92,
    );
  };

  const handleResumeCamera = () => {
    skipAutoDetectPhotoRef.current = false;
    setFrozenFrame(false);
    setSplitActive(false);
    setActivePanel('none');
    void request();
  };

  const alignDemoToViewport = useCallback(
    (carId: DemoCarId = demoCarId) => {
      const car = getDemoCar(carId);
      const viewW = typeof window !== 'undefined' ? window.innerWidth : car.naturalWidth;
      const viewH = typeof window !== 'undefined' ? window.innerHeight : car.naturalHeight;
      // Use object-contain on portrait viewports so both front and rear wheels remain fully visible.
      const contain = viewW < viewH;
      setDemoContain(contain);

      const mapped = mapAnchorToViewport(
        car.anchor,
        car.naturalWidth,
        car.naturalHeight,
        viewW,
        viewH,
        contain,
      );
      const exactScale = computeScaleFromRadiusNorm(
        mapped.radius,
        viewW,
        viewH,
        calibration.rimSize,
        car.scaleFactor,
      );

      dispatch({
        type: 'prefill',
        partial: {
          x: mapped.x * 2 - 1,
          y: mapped.y * 2 - 1,
          scale: exactScale,
          pitch: 0,
          yaw: car.yawDeg,
          roll: car.rollDeg,
          rearScale: car.rearScale,
          dualMode: true,
          wheelSpacing: Math.max(0.18, Math.min(0.9, mapped.wheelSpacing ?? 0.555)),
        },
      });
    },
    [demoCarId, calibration.rimSize, dispatch],
  );

  // Keep Studio Demo wheels locked cleanly to the active vehicle across phone rotations / resizes.
  useEffect(() => {
    if (mode !== 'demo') return;
    const onResize = () => alignDemoToViewport(demoCarId);
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [mode, demoCarId, alignDemoToViewport]);

  const enterDemoMode = (carId: DemoCarId = demoCarId) => {
    stop();
    smootherRef.current.reset();
    trackingPrevRef.current = null;
    lockConfirmRef.current = null;
    setTracking(false);
    setFrozenFrame(false);
    setDetectedAnchor(null);
    setAlignMode(false);
    setSplitActive(false);
    setActivePanel('none');
    setCarLocked(true);
    setDemoCarId(carId);
    const car = getDemoCar(carId);
    setDetectedVehicleLabel(car.label);
    setVehicleRec(getVehicleRecommendation(undefined, car.label, getRim(calibration.modelId).sizes));
    setMode('demo');
    alignDemoToViewport(carId);
  };

  const handleSelectDemoCar = (carId: DemoCarId) => {
    setDemoCarId(carId);
    setCarLocked(true);
    setDetectedAnchor(null);
    alignDemoToViewport(carId);
    const car = getDemoCar(carId);
    setDetectedVehicleLabel(car.label);
    setVehicleRec(getVehicleRecommendation(undefined, car.label, getRim(calibration.modelId).sizes));
    showToast(`Estudio: ${car.label} (${car.angleLabel})`);
  };

  const exitToPicker = () => {
    stop();
    skipAutoDetectPhotoRef.current = false;
    smootherRef.current.reset();
    trackingPrevRef.current = null;
    lockConfirmRef.current = null;
    setTracking(false);
    setFrozenFrame(false);
    setCarLocked(false);
    setAlignMode(false);
    setActivePanel('none');
    setMode('none');
    setSettingsOpen(false);
    setFavoritesOpen(false);
    setSplitActive(false);
    setDetectedAnchor(null);
    setDetectedVehicleLabel(null);
    setVehicleRec(null);
  };

  const handleSaveCurrentLook = () => {
    const updated = saveLook({
      modelId: calibration.modelId,
      finish: calibration.finish,
      caliper: calibration.caliper,
      rimSize: calibration.rimSize,
      dualMode: calibration.dualMode,
      wheelSpacing: calibration.wheelSpacing,
      x: calibration.x,
      y: calibration.y,
      scale: calibration.scale,
      pitch: calibration.pitch,
      yaw: calibration.yaw,
      roll: calibration.roll,
      dropMm: calibration.dropMm,
      camber: calibration.camber,
      rearScale: calibration.rearScale,
      fenderCut: calibration.fenderCut,
      compareModelId: calibration.compareModelId,
      compareFinish: calibration.compareFinish,
      showSpecCard: calibration.showSpecCard,
    });
    setSavedLooks(updated);
    showToast('Combinación guardada');
  };

  const handleApplyLook = (look: SavedLook) => {
    dispatch({
      type: 'prefill',
      partial: {
        modelId: look.modelId,
        finish: look.finish,
        caliper: look.caliper,
        rimSize: look.rimSize,
        dualMode: look.dualMode,
        wheelSpacing: look.wheelSpacing,
        x: look.x,
        y: look.y,
        scale: look.scale,
        pitch: look.pitch,
        yaw: look.yaw,
        roll: look.roll,
        ...(look.dropMm !== undefined ? { dropMm: look.dropMm } : {}),
        ...(look.camber !== undefined ? { camber: look.camber } : {}),
        ...(look.rearScale !== undefined ? { rearScale: look.rearScale } : {}),
        ...(look.fenderCut !== undefined ? { fenderCut: look.fenderCut } : {}),
        ...(look.compareModelId !== undefined ? { compareModelId: look.compareModelId } : {}),
        ...(look.compareFinish !== undefined ? { compareFinish: look.compareFinish } : {}),
        ...(look.showSpecCard !== undefined ? { showSpecCard: look.showSpecCard } : {}),
      },
    });
    setCarLocked(true);
    showToast('Combinación aplicada');
  };

  const handleDeleteLook = (id: string) => {
    setSavedLooks(deleteSavedLook(id));
  };

  const applyDetectedAnchor = useCallback(
    (
      rawAnchor: WheelAnchor,
      sourceW: number,
      sourceH: number,
      viewW: number,
      viewH: number,
      contain: boolean,
    ) => {
      const anchor = mapAnchorToViewport(rawAnchor, sourceW, sourceH, viewW, viewH, contain);
      const x = anchor.x * 2 - 1;
      const y = anchor.y * 2 - 1;
      const scale = computeScaleFromRadiusNorm(anchor.radius, viewW, viewH, rimSizeRef.current);
      const dualMode = !anchor.singleWheel;
      const wheelSpacing =
        anchor.wheelSpacing !== undefined
          ? Math.max(0.14, Math.min(0.9, anchor.wheelSpacing))
          : calibration.wheelSpacing;

      smootherRef.current.reset();
      lockConfirmRef.current = null;
      trackingPrevRef.current = { x, wheelSpacing };

      dispatch({
        type: 'autoCalibrate',
        x,
        y,
        scale,
        confidence: anchor.confidence,
        wheelSpacing,
        dualMode,
        ...(anchor.rollDeg !== undefined ? { roll: anchor.rollDeg } : {}),
        ...(anchor.rearScale !== undefined ? { rearScale: anchor.rearScale } : {}),
        ...(anchor.yawDeg !== undefined && Math.abs(anchor.yawDeg) > 6
          ? { yaw: anchor.yawDeg }
          : { yaw: 0 }),
      });

      setCarLocked(true);
      flashAnchor(anchor);

      if (rawAnchor.vehicleLabel || rawAnchor.vehicleType) {
        setDetectedVehicleLabel(rawAnchor.vehicleLabel ?? null);
        const rec = getVehicleRecommendation(
          rawAnchor.vehicleType,
          rawAnchor.vehicleLabel,
          getRim(modelIdRef.current).sizes,
        );
        setVehicleRec(rec);
      }

      const angleNote =
        anchor.yawDeg !== undefined && Math.abs(anchor.yawDeg) > 10
          ? ` · ${Math.round(anchor.yawDeg)}°`
          : '';
      if (rawAnchor.source === 'ai') {
        const label = rawAnchor.vehicleLabel ? `IA: ${rawAnchor.vehicleLabel}` : 'IA: Auto detectado';
        showToast(`${label}${angleNote}`);
      } else if (rawAnchor.source === 'fallback') {
        showToast(`Alineado local · Ajusta si hace falta${angleNote}`);
      } else {
        showToast(`Auto detectado · Rines alineados${angleNote}`);
      }
    },
    [calibration.wheelSpacing, dispatch, flashAnchor, showToast],
  );

  const handleDetectPhoto = async () => {
    if (scanning) return;
    const img = bgImgRef.current;
    if (!img || !img.complete) {
      showToast('Espera a que cargue la imagen');
      return;
    }
    setScanning(true);
    try {
      const useContain = mode === 'photo' ? photoContain : demoContain;
      const viewW = img.clientWidth || window.innerWidth;
      const viewH = img.clientHeight || window.innerHeight;

      // Hybrid step 1: precise server-side AI vision lock.
      const aiResult = await detectWheelWithAi(img);
      if (aiResult) {
        applyDetectedAnchor(aiResult.anchor, img.naturalWidth, img.naturalHeight, viewW, viewH, useContain);
        return;
      }

      // Hybrid fallback: local MediaPipe + CV refinement if AI is unavailable/offline.
      const { detectWheelInImage } = await import('@/lib/detect/wheelDetector');
      const rawAnchor = await detectWheelInImage(img);
      if (rawAnchor) {
        applyDetectedAnchor(rawAnchor, img.naturalWidth, img.naturalHeight, viewW, viewH, useContain);
      } else {
        showToast('No se detectó un auto · Usa "2 toques"');
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('Auto-detect image failed:', err);
      showToast('Error al detectar · Arrastra manualmente');
    } finally {
      setScanning(false);
    }
  };

  const handleDetectAiCamera = async () => {
    if (scanning) return;
    const video = videoRef.current;
    if (!video || video.readyState < 2 || video.videoWidth <= 0) {
      showToast('Esperando señal de cámara…');
      return;
    }
    setScanning(true);
    showToast('Analizando con IA…');
    try {
      const viewW = video.clientWidth || window.innerWidth;
      const viewH = video.clientHeight || window.innerHeight;

      // Hybrid step 1: AI vision analyzes one crisp snapshot to lock wheels & 3/4 pose.
      const aiResult = await detectWheelWithAi(video);
      if (aiResult) {
        applyDetectedAnchor(aiResult.anchor, video.videoWidth, video.videoHeight, viewW, viewH, false);
        return;
      }

      // Hybrid fallback: run local MediaPipe detector once on current frame.
      const { loadDetector, detectWheel } = await import('@/lib/detect/wheelDetector');
      const detector = await loadDetector();
      const rawAnchor = detectWheel(detector, video);
      if (rawAnchor) {
        applyDetectedAnchor(rawAnchor, video.videoWidth, video.videoHeight, viewW, viewH, false);
      } else {
        showToast('No se detectó un carro · Apunta de lado o usa "2 toques"');
      }
    } catch {
      showToast('IA no disponible · Usa "2 toques"');
    } finally {
      setScanning(false);
    }
  };

  const handleCopyShareUrl = async () => {
    const url = buildShareUrl(calibration);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url);
        showToast('Enlace copiado al portapapeles');
        return;
      }
      throw new Error('Clipboard API unavailable');
    } catch {
      try {
        const ta = document.createElement('textarea');
        ta.value = url;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        const ok = document.execCommand('copy');
        document.body.removeChild(ta);
        showToast(ok ? 'Enlace copiado al portapapeles' : 'No se pudo copiar el enlace');
      } catch {
        showToast('No se pudo copiar el enlace');
      }
    }
  };

  const handleSelectGlb = (file: File) => {
    if (customGlbUrl && customGlbUrl.startsWith('blob:')) URL.revokeObjectURL(customGlbUrl);
    setCustomGlbUrl(URL.createObjectURL(file));
    setCustomGlbName(file.name);
    showToast(`Modelo 3D cargado: ${file.name}`);
  };

  const handleUseBundledGlb = () => {
    if (customGlbUrl && customGlbUrl.startsWith('blob:')) URL.revokeObjectURL(customGlbUrl);
    setCustomGlbUrl('/models/wheel.glb');
    setCustomGlbName('wheel.glb (real)');
    showToast('Modelo 3D real wheel.glb activado');
  };

  const handleClearGlb = () => {
    if (customGlbUrl && customGlbUrl.startsWith('blob:')) URL.revokeObjectURL(customGlbUrl);
    setCustomGlbUrl(null);
    setCustomGlbName(null);
    showToast('Volviste al catálogo integrado');
  };

  const handleApplyTwoTap = (result: TwoTapResult) => {
    smootherRef.current.reset();
    trackingPrevRef.current = null;
    setDetectedAnchor(null);
    dispatch({
      type: 'autoCalibrate',
      x: result.x,
      y: result.y,
      scale: result.scale,
      wheelSpacing: result.wheelSpacing,
      roll: result.roll,
      dualMode: true,
      confidence: 1,
    });
    setAlignMode(false);
    setCarLocked(true);
    showToast('Ejes alineados con precisión');
  };

  const cycleStudioPreset = () => {
    setStudioPreset((prev) => (prev === 'taller' ? 'dia' : prev === 'dia' ? 'noche' : 'taller'));
  };

  const handleToggleReel = () => {
    if (recordingReel) {
      reelRecorderRef.current?.stop();
      setRecordingReel(false);
      return;
    }
    const glCanvas = webglCanvasRef.current;
    if (!glCanvas) {
      showToast('Preparando vista 3D…');
      return;
    }
    const model = getRim(calibration.modelId);
    const finish = FINISH_OPTIONS.find((f) => f.key === calibration.finish) ?? FINISH_OPTIONS[0]!;
    const caliper =
      CALIPER_OPTIONS.find((c) => c.key === calibration.caliper) ?? CALIPER_OPTIONS[0]!;

    setRecordingReel(true);
    showToast('Grabando reel Antes/Después (4.5s)…');

    reelRecorderRef.current = recordComparisonReel({
      glCanvas,
      bgSource: mode === 'camera' ? videoRef.current : bgImgRef.current,
      contain: mode === 'photo' ? photoContain : mode === 'demo' ? demoContain : false,
      canvasFilter: mode === 'demo' ? STUDIO_PRESETS[studioPreset].canvasFilter : 'none',
      spec: {
        title: `${model.label} · ${finish.label} · ${calibration.rimSize}"`,
        subtitle: `Mordaza ${caliper.label} · PCD ${model.pcd} · ${model.offsetEt} · Rin VR Vision`,
        showSpecCard: calibration.showSpecCard,
      },
      durationMs: 4500,
      onComplete: async (blob, ext) => {
        setRecordingReel(false);
        reelRecorderRef.current = null;
        const filename = `rin-vr-vision-reel-${model.style}-${calibration.finish}.${ext}`;
        if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const file = new File([blob], filename, { type: blob.type || `video/${ext}` });
          if (navigator.canShare?.({ files: [file] })) {
            try {
              await navigator.share({ files: [file], title: `Rin VR Vision · ${model.label}` });
              showToast('Reel listo para compartir');
              return;
            } catch (err) {
              if (err instanceof Error && err.name === 'AbortError') return;
            }
          }
        }
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = filename;
        link.click();
        setTimeout(() => URL.revokeObjectURL(url), 6000);
        showToast('Reel guardado');
      },
      onError: (msg) => {
        setRecordingReel(false);
        reelRecorderRef.current = null;
        showToast(msg);
      },
    });
  };

  const handleCapture = () => {
    const glCanvas = webglCanvasRef.current;
    if (!glCanvas) {
      showToast('Preparando vista 3D…');
      return;
    }
    const width = glCanvas.width || window.innerWidth;
    const height = glCanvas.height || window.innerHeight;
    const out = document.createElement('canvas');
    out.width = width;
    out.height = height;
    const ctx = out.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0A0A0A';
    ctx.fillRect(0, 0, width, height);

    const drawFrame = (
      source: HTMLVideoElement | HTMLImageElement,
      sw: number,
      sh: number,
      contain = false,
    ) => {
      if (!sw || !sh) return;
      const scale = contain ? Math.min(width / sw, height / sh) : Math.max(width / sw, height / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.drawImage(source, (width - dw) / 2, (height - dh) / 2, dw, dh);
    };

    if (mode === 'camera' && videoRef.current) {
      drawFrame(videoRef.current, videoRef.current.videoWidth, videoRef.current.videoHeight, false);
    } else if (bgImgRef.current && bgImgRef.current.complete) {
      ctx.save();
      if (mode === 'demo' && STUDIO_PRESETS[studioPreset].canvasFilter !== 'none') {
        ctx.filter = STUDIO_PRESETS[studioPreset].canvasFilter;
      }
      drawFrame(
        bgImgRef.current,
        bgImgRef.current.naturalWidth,
        bgImgRef.current.naturalHeight,
        mode === 'photo' ? photoContain : demoContain,
      );
      ctx.restore();
    }

    if (splitActive) {
      const cutX = (splitPercent / 100) * width;
      ctx.save();
      ctx.beginPath();
      ctx.rect(cutX, 0, width - cutX, height);
      ctx.clip();
      ctx.drawImage(glCanvas, 0, 0, width, height);
      if (occlusionReady && occlusionCanvasRef.current) {
        ctx.drawImage(occlusionCanvasRef.current, 0, 0, width, height);
      }
      ctx.restore();

      // Subtle vertical divider and labels on split captures
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillRect(cutX - 1.5, 0, 3, height);
      const badgeFont = Math.max(12, Math.round(height * 0.022));
      ctx.font = `700 ${badgeFont}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = 'top';
      ctx.fillStyle = 'rgba(0,0,0,0.72)';
      ctx.fillRect(16, 16, badgeFont * 4.4, badgeFont * 1.9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Antes', 28, 22);
      const afterW = badgeFont * 5.6;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(width - afterW - 16, 16, afterW, badgeFont * 1.9);
      ctx.fillStyle = '#09090B';
      ctx.fillText('Después', width - afterW - 4, 22);
    } else {
      ctx.drawImage(glCanvas, 0, 0, width, height);
      if (occlusionReady && occlusionCanvasRef.current) {
        ctx.drawImage(occlusionCanvasRef.current, 0, 0, width, height);
      }
    }

    const model = getRim(calibration.modelId);
    const finish = FINISH_OPTIONS.find((f) => f.key === calibration.finish) ?? FINISH_OPTIONS[0]!;
    const caliper =
      CALIPER_OPTIONS.find((c) => c.key === calibration.caliper) ?? CALIPER_OPTIONS[0]!;

    // Optional clean spec-card footer ready for WhatsApp / Instagram sharing
    if (calibration.showSpecCard) {
      const barH = Math.max(64, Math.min(112, Math.round(height * 0.1)));
      const padX = Math.max(18, Math.round(width * 0.03));
      const yTop = height - barH;

      const grad = ctx.createLinearGradient(0, yTop - 24, 0, height);
      grad.addColorStop(0, 'rgba(10, 10, 12, 0)');
      grad.addColorStop(0.28, 'rgba(10, 10, 12, 0.88)');
      grad.addColorStop(1, 'rgba(10, 10, 12, 0.96)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, yTop - 24, width, barH + 24);

      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(padX, yTop + barH * 0.24, 3, barH * 0.52);

      const titleSize = Math.max(14, Math.round(barH * 0.25));
      const subSize = Math.max(11, Math.round(barH * 0.17));
      const isCompare = Boolean(calibration.compareModelId || calibration.compareFinish);
      const rearModel = calibration.compareModelId ? getRim(calibration.compareModelId) : model;
      const rearFinish =
        FINISH_OPTIONS.find((f) => f.key === (calibration.compareFinish ?? calibration.finish)) ?? finish;
      const titleLine = isCompare
        ? `A: ${model.label} (${finish.label}) · B: ${rearModel.label} (${rearFinish.label})`
        : `${model.label} · ${finish.label} · ${calibration.rimSize}"`;

      const suspText =
        Math.abs(calibration.dropMm) >= 5
          ? ` · Altura ${calibration.dropMm > 0 ? `+${calibration.dropMm}` : calibration.dropMm}mm`
          : '';
      const camberText =
        Math.abs(calibration.camber) >= 0.5 ? ` · Camber ${calibration.camber.toFixed(1)}°` : '';

      ctx.fillStyle = '#FFFFFF';
      ctx.font = `700 ${titleSize}px system-ui, -apple-system, sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText(titleLine, padX + 16, yTop + barH * 0.39);

      ctx.fillStyle = '#A1A1AA';
      ctx.font = `500 ${subSize}px system-ui, -apple-system, sans-serif`;
      ctx.fillText(
        `Mordaza ${caliper.label} · PCD ${model.pcd} · ${model.offsetEt}${suspText}${camberText} · ${formatPriceCop(model.priceSetCop)}`,
        padX + 16,
        yTop + barH * 0.67,
      );

      if (width >= 480) {
        ctx.fillStyle = '#E4E4E7';
        ctx.font = `600 ${Math.max(11, Math.round(barH * 0.16))}px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'right';
        ctx.fillText('RIN VR VISION', width - padX, yTop + barH * 0.5);
        ctx.textAlign = 'left';
      }
    }

    const filename = `rin-vr-vision-${model.style}-${calibration.finish}-${calibration.rimSize}in.png`;
    const downloadFallback = (blob: Blob | null) => {
      try {
        const link = document.createElement('a');
        link.download = filename;
        const objUrl = blob ? URL.createObjectURL(blob) : out.toDataURL('image/png');
        link.href = objUrl;
        link.click();
        if (blob) setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
        showToast(calibration.showSpecCard ? 'Foto guardada con ficha técnica' : 'Foto guardada');
      } catch {
        showToast('No se pudo exportar la foto');
      }
    };

    try {
      out.toBlob(async (blob) => {
        if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
          const file = new File([blob], filename, { type: 'image/png' });
          if (navigator.canShare?.({ files: [file] })) {
            try {
              await navigator.share({
                files: [file],
                title: `Rin VR Vision · ${model.label}`,
              });
              showToast('Imagen lista para compartir');
              return;
            } catch (err) {
              // User cancelled native share sheet; skip redundant download.
              if (err instanceof Error && err.name === 'AbortError') return;
            }
          }
        }
        downloadFallback(blob);
      }, 'image/png');
    } catch {
      downloadFallback(null);
    }
  };

  const handleExportComparison = () => {
    const glCanvas = webglCanvasRef.current;
    if (!glCanvas) {
      showToast('Preparando vista 3D…');
      return;
    }
    const model = getRim(calibration.modelId);
    const finish = FINISH_OPTIONS.find((f) => f.key === calibration.finish) ?? FINISH_OPTIONS[0]!;
    const caliper =
      CALIPER_OPTIONS.find((c) => c.key === calibration.caliper) ?? CALIPER_OPTIONS[0]!;
    const isCompare = Boolean(calibration.compareModelId || calibration.compareFinish);
    const rearModel = calibration.compareModelId ? getRim(calibration.compareModelId) : model;
    const rearFinish =
      FINISH_OPTIONS.find((f) => f.key === (calibration.compareFinish ?? calibration.finish)) ?? finish;

    const card = buildComparisonCardCanvas({
      glCanvas,
      bgSource: mode === 'camera' ? videoRef.current : bgImgRef.current,
      occlusionCanvas: occlusionReady ? occlusionCanvasRef.current : null,
      contain: mode === 'photo' ? photoContain : mode === 'demo' ? demoContain : false,
      canvasFilter: mode === 'demo' ? STUDIO_PRESETS[studioPreset].canvasFilter : 'none',
      splitPercent: splitActive ? splitPercent : 50,
      ...(detectedVehicleLabel ? { vehicleLabel: detectedVehicleLabel } : {}),
      titleLine: isCompare
        ? `A: ${model.label} (${finish.label}) · B: ${rearModel.label} (${rearFinish.label})`
        : `${model.label} · ${finish.label} · ${calibration.rimSize}"`,
      subtitleLine: `Mordaza ${caliper.label} · PCD ${model.pcd} · ${model.offsetEt}`,
      priceLabel: formatPriceCop(model.priceSetCop),
    });

    if (!card) {
      showToast('No se pudo generar la comparativa');
      return;
    }
    const filename = `rin-vr-comparativa-${model.style}-${calibration.finish}.png`;
    card.toBlob(async (blob) => {
      if (blob && typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
        const file = new File([blob], filename, { type: 'image/png' });
        if (navigator.canShare?.({ files: [file] })) {
          try {
            await navigator.share({
              files: [file],
              title: `Antes y Después · ${model.label}`,
            });
            showToast('Comparativa lista para compartir');
            return;
          } catch (err) {
            if (err instanceof Error && err.name === 'AbortError') return;
          }
        }
      }
      const link = document.createElement('a');
      link.download = filename;
      const objUrl = blob ? URL.createObjectURL(blob) : card.toDataURL('image/png');
      link.href = objUrl;
      link.click();
      if (blob) setTimeout(() => URL.revokeObjectURL(objUrl), 5000);
      showToast('Comparativa Antes/Después guardada');
    }, 'image/png');
  };

  return (
    <div className="relative h-dvh w-full overflow-hidden bg-bg-primary">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handlePhotoSelected}
        className="sr-only"
        aria-label="Seleccionar foto de tu auto"
      />

      {!isHttps && !active && (
        <div className="pt-safe sticky top-0 z-50 bg-accent-warning px-4 pb-2 text-center text-sm text-black">
          La cámara en vivo requiere HTTPS. También puedes subir una foto o probar el modo estudio.
        </div>
      )}

      {!active && (
        <div className="pt-safe absolute inset-x-0 top-0 z-30 flex items-center justify-between px-4">
          <BackButton />
        </div>
      )}

      {/* Live camera video layer */}
      {mode === 'camera' && stream && (
        <video
          ref={(el) => {
            videoRef.current = el;
            if (el && stream && el.srcObject !== stream) el.srcObject = stream;
          }}
          autoPlay
          playsInline
          muted
          className="absolute inset-0 size-full object-cover"
        />
      )}

      {/* Uploaded user car photo layer */}
      {mode === 'photo' && photoUrl && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={bgImgRef}
          src={photoUrl}
          alt="Foto de tu vehículo"
          onLoad={() => {
            sampleSceneLight();
            if (skipAutoDetectPhotoRef.current) {
              skipAutoDetectPhotoRef.current = false;
              return;
            }
            void handleDetectPhoto();
          }}
          className={`absolute inset-0 size-full bg-black ${photoContain ? 'object-contain' : 'object-cover'}`}
        />
      )}

      {/* Built-in studio demo layer (uses contain + blurred backdrop on portrait phones) */}
      {mode === 'demo' && (
        <div className="absolute inset-0 bg-bg-primary">
          {demoContain && (
            <Image
              src={activeDemoCar.image}
              alt=""
              fill
              sizes="100vw"
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className={`scale-110 object-cover opacity-30 blur-2xl ${STUDIO_PRESETS[studioPreset].imgClass}`}
            />
          )}
          <Image
            ref={bgImgRef}
            src={activeDemoCar.image}
            alt={activeDemoCar.alt}
            fill
            priority
            sizes="100vw"
            onLoad={sampleSceneLight}
            referrerPolicy="no-referrer"
            className={`${demoContain ? 'object-contain' : 'object-cover'} object-center transition-all duration-300 ${STUDIO_PRESETS[studioPreset].imgClass}`}
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/55 via-transparent to-black/30"
          />
        </div>
      )}

      {/* Entry / permission / fallback stage */}
      {!active && (
        <div className="relative flex size-full flex-col items-center justify-end px-6 pb-10 text-center sm:justify-center sm:pb-0">
          <Image
            src={STUDIO_ENTRY_BG}
            alt=""
            fill
            priority
            sizes="100vw"
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="object-cover opacity-50"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-black/60 via-black/45 to-black/95"
          />

          <div className="relative z-10 flex w-full max-w-sm flex-col items-center">
            <Logo size={42} className="mb-4 text-white" />

            <h1 className="text-3xl font-semibold tracking-tight text-white">Rin VR</h1>
            <p className="mt-1.5 text-sm text-zinc-300">Prueba rines 3D en tu auto.</p>

            {status === 'requesting' && (
              <p className="mt-5 text-xs font-medium text-white/80">Pidiendo permiso de cámara…</p>
            )}

            {status === 'denied' && (
              <div className="mt-5 w-full rounded-2xl border border-white/10 bg-black/55 px-4 py-3 text-left text-xs text-zinc-300 backdrop-blur-xl">
                <p className="font-medium text-white">Sin acceso a la cámara</p>
                <p className="mt-0.5 text-zinc-400">
                  Activa el permiso en tu navegador o sube una foto.
                </p>
                {error && <p className="mt-1 text-red-400">{error.message}</p>}
              </div>
            )}

            {status === 'unsupported' && (
              <p className="mt-5 text-xs text-zinc-400">
                Este navegador no tiene cámara en vivo. Sube una foto o prueba un auto demo.
              </p>
            )}

            <div className="mt-8 flex w-full flex-col gap-2.5">
              <button
                type="button"
                onClick={request}
                disabled={status === 'requesting'}
                className="inline-flex min-h-[50px] w-full items-center justify-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-black shadow-xl transition-transform hover:bg-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 disabled:opacity-60"
              >
                <svg
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                  <circle cx="12" cy="13" r="4" />
                </svg>
                {status === 'denied' ? 'Reintentar cámara' : 'Iniciar cámara'}
              </button>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-full border border-white/15 bg-black/45 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
                >
                  <svg
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.9"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                    <circle cx="8.5" cy="8.5" r="1.5" />
                    <polyline points="21 15 16 10 5 21" />
                  </svg>
                  Subir foto
                </button>

                <button
                  type="button"
                  onClick={() => enterDemoMode('coupe')}
                  className="inline-flex min-h-[46px] items-center justify-center rounded-full border border-white/15 bg-black/45 px-4 py-2.5 text-sm font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
                >
                  Auto demo
                </button>
              </div>

              <div
                className="flex items-center justify-center gap-1 pt-2 text-[11px] text-zinc-400"
                role="group"
                aria-label="Elegir auto demo"
              >
                {DEMO_CARS.map((car, index) => (
                  <span key={car.id} className="inline-flex items-center">
                    <button
                      type="button"
                      onClick={() => enterDemoMode(car.id)}
                      className="rounded-full px-2 py-1 font-medium text-zinc-300 transition-colors hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      {car.label}
                    </button>
                    {index < DEMO_CARS.length - 1 && (
                      <span aria-hidden="true" className="text-zinc-600">
                        ·
                      </span>
                    )}
                  </span>
                ))}
              </div>
            </div>

            <p className="mt-5 text-[11px] text-zinc-500">Detección con IA + respaldo local</p>
            <div className="mt-3">
              <PWAInstallButton compact />
            </div>
          </div>
        </div>
      )}

      {/* Active AR / Photo / Demo stage */}
      {active && (
        <>
          <div
            className="absolute inset-0"
            onPointerDown={() => {
              if (showHints) setShowHints(false);
              if (!tracking && detectedAnchor) setDetectedAnchor(null);
            }}
          >
            {carLocked && <GestureCanvas />}
          </div>
          <RimViewer
            hidden={peekOriginal || !carLocked}
            splitPercent={carLocked && splitActive ? splitPercent : null}
            lightEstimate={lightEstimate}
            customGlbUrl={customGlbUrl}
            onGlbError={() => {
              setCustomGlbUrl(null);
              setCustomGlbName(null);
              showToast('No se pudo cargar el .glb · Usando catálogo');
            }}
            onContextLostChange={(lost) => setWebglLost(lost)}
            onCanvasReady={(c) => {
              webglCanvasRef.current = c;
            }}
          />
          {/* Real painted fender-arch pixel occlusion layer (photos, frozen frames & demo) */}
          <canvas
            ref={occlusionCanvasRef}
            aria-hidden="true"
            style={
              carLocked && splitActive
                ? { clipPath: `inset(0 0 0 ${Math.max(0, Math.min(100, splitPercent))}%)` }
                : undefined
            }
            className={`pointer-events-none absolute inset-0 size-full transition-opacity duration-200 ${
              carLocked && !peekOriginal && (mode === 'photo' || mode === 'demo') && occlusionReady
                ? 'opacity-100'
                : 'opacity-0'
            }`}
          />
          {children}

          {webglLost && (
            <div
              role="alert"
              className="absolute inset-0 z-50 flex flex-col items-center justify-center bg-bg-primary/90 p-6 text-center backdrop-blur"
            >
              <p className="text-base font-semibold text-text-primary">
                La vista 3D se pausó para liberar memoria
              </p>
              <p className="mt-1 max-w-xs text-xs text-text-muted">
                Tu navegador suspendió WebGL. Recarga la página para restaurar los rines 3D.
              </p>
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-full bg-white px-6 py-2 text-sm font-semibold text-black transition-colors hover:bg-zinc-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                Recargar vista 3D
              </button>
            </div>
          )}

          {/* Interactive 2-tap wheel aligner with live 2.2x loupe */}
          {alignMode && (
            <TwoTapAligner
              sourceRef={mode === 'camera' ? videoRef : bgImgRef}
              contain={mode === 'photo' ? photoContain : demoContain}
              rimSize={calibration.rimSize}
              onApply={handleApplyTwoTap}
              onCancel={() => setAlignMode(false)}
            />
          )}

          {/* Interactive draggable Antes / Después curtain */}
          {splitActive && (
            <SplitCompareSlider percent={splitPercent} onChange={setSplitPercent} />
          )}

          {/* Transient AR vehicle tracking reticle overlay sized to real detected wheels */}
          {detectedAnchor?.carBox && (
            <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden" aria-hidden="true">
              <div
                className="absolute rounded-2xl border border-white/60 transition-all duration-300"
                style={{
                  left: `${detectedAnchor.carBox.x * 100}%`,
                  top: `${detectedAnchor.carBox.y * 100}%`,
                  width: `${detectedAnchor.carBox.width * 100}%`,
                  height: `${detectedAnchor.carBox.height * 100}%`,
                }}
              >
                <span className="absolute -top-5 left-0 whitespace-nowrap rounded-full bg-black/55 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-md">
                  Auto · {Math.round(detectedAnchor.confidence * 100)}%
                  {detectedAnchor.yawDeg !== undefined && Math.abs(detectedAnchor.yawDeg) > 8
                    ? ` · ${Math.round(detectedAnchor.yawDeg)}°`
                    : ''}
                </span>
              </div>
              {detectedAnchor.frontWheel && (
                <div
                  className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 bg-white/10 transition-all duration-300"
                  style={{
                    left: `${detectedAnchor.frontWheel.x * 100}%`,
                    top: `${detectedAnchor.frontWheel.y * 100}%`,
                    width: `${Math.max(5, Math.min(28, detectedAnchor.radius * 200))}%`,
                    transform: `translate(-50%, -50%) scaleX(${detectedAnchor.ellipseRatio ?? 1})`,
                  }}
                />
              )}
              {detectedAnchor.rearWheel && (
                <div
                  className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border border-white/80 bg-white/10 transition-all duration-300"
                  style={{
                    left: `${detectedAnchor.rearWheel.x * 100}%`,
                    top: `${detectedAnchor.rearWheel.y * 100}%`,
                    width: `${Math.max(
                      4.5,
                      Math.min(26, detectedAnchor.radius * 200 * (detectedAnchor.rearScale ?? 1)),
                    )}%`,
                    transform: `translate(-50%, -50%) scaleX(${detectedAnchor.ellipseRatio ?? 1})`,
                  }}
                />
              )}
            </div>
          )}

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className="pointer-events-none absolute left-1/2 top-[calc(max(0.75rem,env(safe-area-inset-top))+58px)] z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/10 bg-black/70 px-4 py-1.5 text-xs font-medium text-white shadow-xl backdrop-blur-xl"
            >
              {toast}
            </div>
          )}

          {!carLocked && (
            <>
              <div className="pt-safe absolute inset-x-0 top-0 z-30 flex items-center justify-between px-3">
                <BackButton />
              </div>

              {mode === 'camera' && <FramingGuide qualityHint={qualityHint} />}

              <div className="pb-safe pointer-events-none absolute inset-x-4 bottom-8 z-20 flex flex-col items-center gap-2">
                <p
                  role="status"
                  aria-live="polite"
                  className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/55 px-4 py-2 text-xs font-medium text-white backdrop-blur-xl"
                >
                  <svg
                    width="14"
                    height="14"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                    className="text-white/75"
                  >
                    <path d="M4 8V6a2 2 0 0 1 2-2h2" />
                    <path d="M16 4h2a2 2 0 0 1 2 2v2" />
                    <path d="M20 16v2a2 2 0 0 1-2 2h-2" />
                    <path d="M8 20H6a2 2 0 0 1-2-2v-2" />
                  </svg>
                  <span>
                    {mode === 'photo'
                      ? scanning
                        ? 'Analizando con IA…'
                        : 'No se detectó un carro'
                      : scanning
                        ? 'Analizando con IA…'
                        : 'Apunta de lado hacia un carro'}
                  </span>
                </p>
                <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
                  {mode === 'camera' && (
                    <>
                      <button
                        type="button"
                        onClick={() => void handleDetectAiCamera()}
                        disabled={scanning}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-black shadow-xl transition-all hover:bg-zinc-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 disabled:opacity-60"
                      >
                        <svg
                          width="13"
                          height="13"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3L12 3z" />
                        </svg>
                        {scanning ? 'Analizando…' : 'Detectar con IA'}
                      </button>
                      <button
                        type="button"
                        onClick={handleFreezeFrame}
                        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
                      >
                        Congelar
                      </button>
                    </>
                  )}
                  {frozenFrame && (
                    <button
                      type="button"
                      onClick={handleResumeCamera}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-white/15 bg-black/55 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/15 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
                    >
                      Volver a cámara
                    </button>
                  )}
                  {!alignMode && (
                    <button
                      type="button"
                      onClick={() => setAlignMode(true)}
                      className="rounded-full px-3 py-1.5 text-[11px] font-medium text-white/75 underline-offset-4 transition-colors hover:text-white hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                    >
                      2 toques
                    </button>
                  )}
                </div>
              </div>
            </>
          )}

          {carLocked && (
            <>
              <TopBar
                videoRef={videoRef}
                settingsOpen={settingsOpen}
                onSettingsClick={() => setSettingsOpen(true)}
                onDetected={(anchor) => {
                  setCarLocked(true);
                  flashAnchor(anchor);
                  showToast('Auto detectado · Rines alineados');
                }}
                onDetectImage={() =>
                  void (mode === 'camera' ? handleDetectAiCamera() : handleDetectPhoto())
                }
                detectingImage={scanning}
              />

              {/* Contextual micro-controls ONLY when recording, splitting, frozen, or suggesting size */}
              {(recordingReel || splitActive || frozenFrame || vehicleRec) && (
                <div className="pointer-events-none absolute inset-x-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+54px)] z-20 flex flex-wrap justify-center gap-2">
                  {recordingReel && (
                    <button
                      type="button"
                      onClick={handleToggleReel}
                      className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-accent-danger px-4 py-1.5 text-xs font-semibold text-white shadow-lg transition-colors hover:bg-red-700"
                    >
                      Detener reel
                    </button>
                  )}
                  {frozenFrame && !recordingReel && (
                    <button
                      type="button"
                      onClick={handleResumeCamera}
                      className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xl transition-colors hover:bg-black/80"
                    >
                      Volver a cámara
                    </button>
                  )}
                  {splitActive && (
                    <>
                      <button
                        type="button"
                        onClick={handleExportComparison}
                        className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-xs font-semibold text-black shadow-lg transition-colors hover:bg-zinc-200"
                      >
                        Exportar A/B
                      </button>
                      <button
                        type="button"
                        onClick={() => setSplitActive(false)}
                        className="pointer-events-auto inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3.5 py-1.5 text-xs font-medium text-white backdrop-blur-xl transition-colors hover:bg-black/80"
                      >
                        Salir comparar
                      </button>
                    </>
                  )}
                  {vehicleRec && !splitActive && !recordingReel && calibration.rimSize !== vehicleRec.recommendedSize && (
                    <button
                      type="button"
                      onClick={() => {
                        dispatch({ type: 'rimSize', value: vehicleRec.recommendedSize });
                        showToast(`${vehicleRec.label}: ${vehicleRec.recommendedSize}" · ${vehicleRec.note}`);
                      }}
                      className="pointer-events-auto inline-flex min-h-[32px] items-center gap-1.5 rounded-full border border-white/15 bg-black/60 px-3 py-1 text-[11px] font-medium text-white backdrop-blur-xl transition-colors hover:bg-white/15"
                    >
                      <span className="text-zinc-300">{vehicleRec.label}</span>
                      <span className="text-white/40">·</span>
                      <span>Sug. {vehicleRec.recommendedSize}&quot;</span>
                    </button>
                  )}
                </div>
              )}

              {/* Minimal thumb-zone dock */}
              <div className="pb-safe pointer-events-none absolute inset-x-3 bottom-0 z-20 mx-auto flex max-w-md flex-col items-center gap-2">
                {showHints && activePanel === 'none' && <GestureHints />}

                {/* Expandable single-row panels */}
                {activePanel === 'rims' && (
                  <div className="pointer-events-auto w-full rounded-3xl border border-white/10 bg-zinc-950/90 p-2 shadow-2xl backdrop-blur-2xl">
                    <RimPicker compact />
                  </div>
                )}

                {activePanel === 'finish' && (
                  <div className="pointer-events-auto w-full rounded-3xl border border-white/10 bg-zinc-950/90 p-2 shadow-2xl backdrop-blur-2xl">
                    <RimCarousel compact />
                  </div>
                )}

                {activePanel === 'tools' && (
                  <div
                    role="dialog"
                    aria-label="Más opciones"
                    className="pointer-events-auto flex max-h-[54dvh] w-full flex-col gap-3.5 overflow-y-auto rounded-3xl border border-white/10 bg-zinc-950/95 p-4 shadow-2xl backdrop-blur-2xl"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <p className="text-xs font-semibold tracking-wide text-white">Herramientas</p>
                        <span className="rounded-full bg-white/10 px-2 py-0.5 text-[10px] font-medium capitalize text-zinc-300">
                          Luz: {lightEstimate.sceneMood}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => setActivePanel('none')}
                        aria-label="Cerrar herramientas"
                        className="inline-flex size-8 items-center justify-center rounded-full bg-white/10 text-zinc-300 transition-colors hover:bg-white/20 hover:text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                      >
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                          <line x1="18" y1="6" x2="6" y2="18" />
                          <line x1="6" y1="6" x2="18" y2="18" />
                        </svg>
                      </button>
                    </div>

                    {/* View controls */}
                    <div>
                      <p className="mb-2 text-[11px] font-medium text-zinc-400">Vista</p>
                      <div className="grid grid-cols-3 gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'dualMode', value: !calibration.dualMode })}
                          aria-pressed={calibration.dualMode}
                          className={`min-h-[40px] rounded-2xl px-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                            calibration.dualMode
                              ? 'bg-white text-black'
                              : 'bg-white/5 text-zinc-200 hover:bg-white/10'
                          }`}
                        >
                          {calibration.dualMode ? '2 ruedas' : '1 rueda'}
                        </button>
                        <button
                          type="button"
                          onClick={() => dispatch({ type: 'spin', value: !calibration.spin })}
                          aria-pressed={calibration.spin}
                          className={`min-h-[40px] rounded-2xl px-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                            calibration.spin
                              ? 'bg-white text-black'
                              : 'bg-white/5 text-zinc-200 hover:bg-white/10'
                          }`}
                        >
                          {calibration.spin ? 'Girando' : 'Girar'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePanel('none');
                            setAlignMode(true);
                          }}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          2 toques
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSplitActive((v) => !v);
                            setActivePanel('none');
                          }}
                          aria-pressed={splitActive}
                          className={`min-h-[40px] rounded-2xl px-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                            splitActive
                              ? 'bg-white text-black'
                              : 'bg-white/5 text-zinc-200 hover:bg-white/10'
                          }`}
                        >
                          Comparar
                        </button>
                        {mode === 'camera' && (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setActivePanel('none');
                                handleFreezeFrame();
                              }}
                              className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                              Congelar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setTracking((t) => {
                                  const next = !t;
                                  if (!next) setDetectedAnchor(null);
                                  showToast(next ? 'Seguimiento continuo activo' : 'Seguimiento pausado');
                                  return next;
                                });
                              }}
                              aria-pressed={tracking}
                              className={`min-h-[40px] rounded-2xl px-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                                tracking
                                  ? 'bg-white text-black'
                                  : 'bg-white/5 text-zinc-200 hover:bg-white/10'
                              }`}
                            >
                              Seguir
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                lockConfirmRef.current = null;
                                setTracking(false);
                                setDetectedAnchor(null);
                                setActivePanel('none');
                                setCarLocked(false);
                              }}
                              className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                            >
                              Buscar carro
                            </button>
                          </>
                        )}
                        {mode === 'photo' && (
                          <>
                            {frozenFrame && (
                              <button
                                type="button"
                                onClick={handleResumeCamera}
                                className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                              >
                                Cámara viva
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setDetectedAnchor(null);
                                setPhotoContain((v) => !v);
                              }}
                              aria-pressed={!photoContain}
                              className={`min-h-[40px] rounded-2xl px-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                                !photoContain
                                  ? 'bg-white text-black'
                                  : 'bg-white/5 text-zinc-200 hover:bg-white/10'
                              }`}
                            >
                              {photoContain ? 'Llenar' : 'Ajustar'}
                            </button>
                          </>
                        )}
                        {mode === 'demo' && (
                          <button
                            type="button"
                            onClick={cycleStudioPreset}
                            className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                          >
                            {STUDIO_PRESETS[studioPreset].label}
                          </button>
                        )}
                      </div>
                    </div>

                    {/* Demo vehicle switcher */}
                    {mode === 'demo' && (
                      <div>
                        <p className="mb-2 text-[11px] font-medium text-zinc-400">Auto demo</p>
                        <div className="grid grid-cols-4 gap-1.5 text-xs" role="group" aria-label="Cambiar auto demo">
                          {DEMO_CARS.map((car) => {
                            const selected = car.id === demoCarId;
                            return (
                              <button
                                key={car.id}
                                type="button"
                                onClick={() => handleSelectDemoCar(car.id)}
                                aria-pressed={selected}
                                className={`min-h-[38px] whitespace-nowrap rounded-2xl px-2 text-[11px] font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                                  selected
                                    ? 'bg-white text-black'
                                    : 'bg-white/5 text-zinc-300 hover:bg-white/10 hover:text-white'
                                }`}
                              >
                                {car.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* History & actions */}
                    <div>
                      <p className="mb-2 text-[11px] font-medium text-zinc-400">Acciones</p>
                      <div className="grid grid-cols-3 gap-1.5 text-xs">
                        <button
                          type="button"
                          onClick={undo}
                          disabled={!canUndo}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30"
                        >
                          Deshacer
                        </button>
                        <button
                          type="button"
                          onClick={redo}
                          disabled={!canRedo}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white disabled:opacity-30"
                        >
                          Rehacer
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePanel('none');
                            setFavoritesOpen(true);
                          }}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium tabular-nums text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          Guardados{savedLooks.length > 0 ? ` (${savedLooks.length})` : ''}
                        </button>
                        {reelSupported && (
                          <button
                            type="button"
                            onClick={() => {
                              setActivePanel('none');
                              handleToggleReel();
                            }}
                            aria-pressed={recordingReel}
                            className={`min-h-[40px] rounded-2xl px-2 font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-white ${
                              recordingReel
                                ? 'bg-accent-danger text-white'
                                : 'bg-white/5 text-zinc-200 hover:bg-white/10'
                            }`}
                          >
                            {recordingReel ? 'Detener' : 'Grabar reel'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setActivePanel('none');
                            handleExportComparison();
                          }}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          Exportar A/B
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePanel('none');
                            fileInputRef.current?.click();
                          }}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          {mode === 'photo' ? 'Otra foto' : 'Subir foto'}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setActivePanel('none');
                            if (mode === 'demo') exitToPicker();
                            else enterDemoMode(demoCarId);
                          }}
                          className="min-h-[40px] rounded-2xl bg-white/5 px-2 font-medium text-zinc-200 transition-colors hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
                        >
                          {mode === 'demo' ? 'Salir' : 'Estudio'}
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {/* Primary sleek 5-item bottom bar */}
                <div className="pointer-events-auto mb-2 grid w-full grid-cols-5 items-center rounded-3xl border border-white/10 bg-black/60 p-1.5 shadow-2xl backdrop-blur-xl">
                  <button
                    type="button"
                    onClick={() => setActivePanel((p) => (p === 'rims' ? 'none' : 'rims'))}
                    aria-expanded={activePanel === 'rims'}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 ${
                      activePanel === 'rims'
                        ? 'bg-white text-black'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" aria-hidden="true">
                      <circle cx="12" cy="12" r="9" />
                      <circle cx="12" cy="12" r="2.5" />
                      <line x1="12" y1="3" x2="12" y2="9.5" />
                      <line x1="12" y1="14.5" x2="12" y2="21" />
                      <line x1="4.2" y1="7.5" x2="9.8" y2="10.7" />
                      <line x1="14.2" y1="13.3" x2="19.8" y2="16.5" />
                      <line x1="19.8" y1="7.5" x2="14.2" y2="10.7" />
                      <line x1="9.8" y1="13.3" x2="4.2" y2="16.5" />
                    </svg>
                    <span>Rines</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePanel((p) => (p === 'finish' ? 'none' : 'finish'))}
                    aria-expanded={activePanel === 'finish'}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 ${
                      activePanel === 'finish'
                        ? 'bg-white text-black'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <span
                      aria-hidden="true"
                      className={`size-5 rounded-full ring-1 ${
                        activePanel === 'finish' ? 'ring-black/25' : 'ring-white/40'
                      } ${
                        (FINISH_OPTIONS.find((f) => f.key === calibration.finish) ?? FINISH_OPTIONS[0]!)
                          .swatchClass
                      }`}
                    />
                    <span>Acabado</span>
                  </button>

                  <div className="flex items-center justify-center">
                    <button
                      type="button"
                      onClick={handleCapture}
                      aria-label="Tomar foto"
                      className="flex size-12 items-center justify-center rounded-full border-2 border-white/80 bg-transparent p-0.5 shadow-lg transition-transform hover:scale-105 focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95"
                    >
                      <span className="flex size-full items-center justify-center rounded-full bg-white text-black" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                          <circle cx="12" cy="13" r="4" />
                        </svg>
                      </span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onPointerDown={() => setPeekOriginal(true)}
                    onPointerUp={() => setPeekOriginal(false)}
                    onPointerLeave={() => setPeekOriginal(false)}
                    onPointerCancel={() => setPeekOriginal(false)}
                    aria-pressed={peekOriginal}
                    aria-label="Mantener para ver auto original"
                    className={`flex min-h-[48px] select-none flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 ${
                      peekOriginal ? 'bg-white text-black' : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                      <circle cx="12" cy="12" r="3" />
                    </svg>
                    <span>Original</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActivePanel((p) => (p === 'tools' ? 'none' : 'tools'))}
                    aria-expanded={activePanel === 'tools'}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-[10px] font-medium transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-white active:scale-95 ${
                      activePanel === 'tools'
                        ? 'bg-white text-black'
                        : 'text-zinc-300 hover:text-white'
                    }`}
                  >
                    <svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.85" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                    <span>Más</span>
                  </button>
                </div>
              </div>
            </>
          )}

          <CalibrationDrawer
            open={settingsOpen}
            onClose={() => setSettingsOpen(false)}
            customGlbName={customGlbName}
            onSelectGlb={handleSelectGlb}
            onUseBundledGlb={handleUseBundledGlb}
            onClearGlb={handleClearGlb}
          />

          <FavoritesDrawer
            open={favoritesOpen}
            looks={savedLooks}
            onClose={() => setFavoritesOpen(false)}
            onApply={handleApplyLook}
            onDelete={handleDeleteLook}
            onSaveCurrent={handleSaveCurrentLook}
            onCopyShareUrl={() => void handleCopyShareUrl()}
            currentQuoteUrl={currentQuoteUrl}
          />
        </>
      )}
    </div>
  );
}
