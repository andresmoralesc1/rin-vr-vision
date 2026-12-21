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
import { GestureCanvas } from '@/components/ar/GestureCanvas';
import { GestureHints } from '@/components/ar/GestureHints';
import { RimCarousel } from '@/components/ar/RimCarousel';
import { RimPicker } from '@/components/ar/RimPicker';
import { SplitCompareSlider } from '@/components/ar/SplitCompareSlider';
import { TopBar } from '@/components/ar/TopBar';
import { TwoTapAligner, type TwoTapResult } from '@/components/ar/TwoTapAligner';
import { Logo } from '@/components/ui/Logo';
import { mapAnchorToViewport, type WheelAnchor } from '@/lib/detect/wheelDetector';
import { WheelPoseSmoother } from '@/lib/detect/oneEuroFilter';

import studioCarBackdrop from '@/assets/images/gallery_ar_workshop_1797737200411.jpg';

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
  const { calibration, dispatch } = useCalibration();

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
  const [dockCollapsed, setDockCollapsed] = useState(false);
  const [studioPreset, setStudioPreset] = useState<StudioPreset>('taller');
  const [customGlbUrl, setCustomGlbUrl] = useState<string | null>(null);
  const [customGlbName, setCustomGlbName] = useState<string | null>(null);
  const [peekOriginal, setPeekOriginal] = useState(false);
  const [photoContain, setPhotoContain] = useState(true);
  const [demoContain, setDemoContain] = useState(false);
  const [webglLost, setWebglLost] = useState(false);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const bgImgRef = useRef<HTMLImageElement | null>(null);
  const webglCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const reticleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const peekStartRef = useRef<{ x: number; y: number } | null>(null);
  const smootherRef = useRef<WheelPoseSmoother>(new WheelPoseSmoother());
  const trackingPrevRef = useRef<{ x: number; wheelSpacing: number } | null>(null);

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

  // Load saved looks, HTTPS state, and optional shared URL configuration on mount.
  useEffect(() => {
    setSavedLooks(loadSavedLooks());
    setIsHttps(isHttpsContext());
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
      if (key === 'h') {
        setDockCollapsed((c) => !c);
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
  }, [mode, dispatch, calibration.spin, calibration.x, calibration.y]);

  // Clean up local blob GLB object URL on change/unmount.
  useEffect(() => {
    return () => {
      if (customGlbUrl && customGlbUrl.startsWith('blob:')) {
        URL.revokeObjectURL(customGlbUrl);
      }
    };
  }, [customGlbUrl]);

  useEffect(() => {
    if (status === 'granted') setMode('camera');
  }, [status]);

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
  }, [mode, photoUrl, studioPreset, sampleSceneLight]);

  // Continuous 1€-smoothed vehicle tracking when "Seguir" is enabled in live camera mode.
  useEffect(() => {
    if (mode !== 'camera' || !tracking) {
      smootherRef.current.reset();
      trackingPrevRef.current = null;
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | null = null;

    (async () => {
      try {
        const { loadDetector, detectWheel } = await import('@/lib/detect/wheelDetector');
        const detector = await loadDetector();
        if (cancelled) return;
        timer = setInterval(() => {
          const video = videoRef.current;
          if (!video || video.readyState < 2) return;
          try {
            const rawAnchor = detectWheel(detector, video);
            if (rawAnchor && rawAnchor.confidence >= 0.4) {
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
              const vpHeight = 2 * 3.6 * Math.tan((22 * Math.PI) / 180);
              const vpWidth =
                vpHeight * (Math.max(1, video.clientWidth) / Math.max(1, video.clientHeight));
              const rawScale = Math.max(0.2, Math.min(2, (anchor.radius * 2 * vpWidth) / 1.67));
              const rawSpacing =
                anchor.wheelSpacing !== undefined
                  ? Math.max(0.18, Math.min(0.9, anchor.wheelSpacing))
                  : (trackingPrevRef.current?.wheelSpacing ?? 0.52);

              const prev = trackingPrevRef.current;
              // Reject wild single-frame jumps from background passing cars.
              if (prev && Math.abs(rawX - prev.x) > 0.75 && anchor.confidence < 0.65) {
                return;
              }

              const smoothed = smootherRef.current.update(
                { x: rawX, y: rawY, scale: rawScale, wheelSpacing: rawSpacing },
                performance.now() / 1000,
              );
              trackingPrevRef.current = { x: smoothed.x, wheelSpacing: smoothed.wheelSpacing };

              dispatch({
                type: 'autoCalibrate',
                x: smoothed.x,
                y: smoothed.y,
                scale: smoothed.scale,
                confidence: anchor.confidence,
                wheelSpacing: smoothed.wheelSpacing,
                dualMode: true,
                ...(anchor.rollDeg !== undefined ? { roll: anchor.rollDeg } : {}),
                ...(anchor.rearScale !== undefined ? { rearScale: anchor.rearScale } : {}),
                ...(anchor.yawDeg !== undefined && Math.abs(anchor.yawDeg) > 10
                  ? { yaw: anchor.yawDeg }
                  : {}),
              });
              setDetectedAnchor(anchor);
            }
          } catch {
            // Skip single failed frame silently.
          }
        }, 320);
      } catch {
        if (!cancelled) {
          setTracking(false);
          showToast('No se pudo activar seguimiento continuo');
        }
      }
    })();

    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
    };
  }, [mode, tracking, dispatch, showToast]);

  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
      if (reticleTimerRef.current) clearTimeout(reticleTimerRef.current);
      if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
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
    setTracking(false);
    setPhotoUrl(url);
    setMode('photo');
    dispatch({
      type: 'prefill',
      partial: { x: 0, y: 0.14, scale: 0.42, pitch: 0, yaw: 0, roll: 0, dualMode: true, wheelSpacing: 0.52 },
    });
    showToast('Foto cargada · Toca "Auto" para alinear');
    e.target.value = '';
  };

  const alignDemoToViewport = useCallback(() => {
    const viewW = typeof window !== 'undefined' ? window.innerWidth : 1200;
    const viewH = typeof window !== 'undefined' ? window.innerHeight : 896;
    // Use object-contain on portrait viewports so both front and rear wheels remain fully visible.
    const contain = viewW < viewH;
    setDemoContain(contain);

    const rawDemoAnchor: WheelAnchor = {
      x: 0.5025,
      y: 0.63,
      radius: 0.068,
      confidence: 1,
      source: 'detected',
      wheelSpacing: 0.555,
      frontWheel: { x: 0.225, y: 0.63 },
      rearWheel: { x: 0.78, y: 0.63 },
    };
    const mapped = mapAnchorToViewport(rawDemoAnchor, 1200, 896, viewW, viewH, contain);
    const vpHeight = 2 * 3.6 * Math.tan((22 * Math.PI) / 180);
    const vpWidth = vpHeight * (viewW / Math.max(1, viewH));
    const exactScale = Math.max(0.2, Math.min(2, (mapped.radius * 2 * vpWidth) / 1.666));

    dispatch({
      type: 'prefill',
      partial: {
        x: mapped.x * 2 - 1,
        y: mapped.y * 2 - 1,
        scale: exactScale,
        pitch: 0,
        yaw: 0,
        roll: 0,
        rearScale: 1,
        dualMode: true,
        wheelSpacing: Math.max(0.18, Math.min(0.9, mapped.wheelSpacing ?? 0.555)),
      },
    });
  }, [dispatch]);

  // Keep Studio Demo wheels locked cleanly to the coupé across phone rotations / resizes.
  useEffect(() => {
    if (mode !== 'demo') return;
    const onResize = () => alignDemoToViewport();
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, [mode, alignDemoToViewport]);

  const enterDemoMode = () => {
    stop();
    setTracking(false);
    setMode('demo');
    alignDemoToViewport();
  };

  const exitToPicker = () => {
    stop();
    setTracking(false);
    setMode('none');
    setSettingsOpen(false);
    setFavoritesOpen(false);
    setSplitActive(false);
    setDetectedAnchor(null);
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
        ...(look.compareModelId !== undefined ? { compareModelId: look.compareModelId } : {}),
        ...(look.compareFinish !== undefined ? { compareFinish: look.compareFinish } : {}),
        ...(look.showSpecCard !== undefined ? { showSpecCard: look.showSpecCard } : {}),
      },
    });
    showToast('Combinación aplicada');
  };

  const handleDeleteLook = (id: string) => {
    setSavedLooks(deleteSavedLook(id));
  };

  const handleDetectPhoto = async () => {
    if (scanning) return;
    const img = bgImgRef.current;
    if (!img || !img.complete) {
      showToast('Espera a que cargue la imagen');
      return;
    }
    setScanning(true);
    try {
      const { detectWheelInImage } = await import('@/lib/detect/wheelDetector');
      const rawAnchor = await detectWheelInImage(img);
      if (rawAnchor) {
        const useContain = mode === 'photo' ? photoContain : demoContain;
        const anchor = mapAnchorToViewport(
          rawAnchor,
          img.naturalWidth,
          img.naturalHeight,
          img.clientWidth || window.innerWidth,
          img.clientHeight || window.innerHeight,
          useContain,
        );
        const x = anchor.x * 2 - 1;
        const y = anchor.y * 2 - 1;
        const viewW = img.clientWidth || window.innerWidth;
        const viewH = img.clientHeight || window.innerHeight;
        const vpHeight = 2 * 3.6 * Math.tan((22 * Math.PI) / 180);
        const vpWidth = vpHeight * (Math.max(1, viewW) / Math.max(1, viewH));
        const scale = Math.max(0.2, Math.min(2, (anchor.radius * 2 * vpWidth) / 1.67));
        const wheelSpacing =
          anchor.wheelSpacing !== undefined
            ? Math.max(0.18, Math.min(0.9, anchor.wheelSpacing))
            : calibration.wheelSpacing;
        dispatch({
          type: 'autoCalibrate',
          x,
          y,
          scale,
          confidence: anchor.confidence,
          wheelSpacing,
          dualMode: true,
          ...(anchor.rollDeg !== undefined ? { roll: anchor.rollDeg } : {}),
          ...(anchor.rearScale !== undefined ? { rearScale: anchor.rearScale } : {}),
          ...(anchor.yawDeg !== undefined && Math.abs(anchor.yawDeg) > 10
            ? { yaw: anchor.yawDeg }
            : {}),
        });
        flashAnchor(anchor);
        const angleNote =
          anchor.yawDeg !== undefined && Math.abs(anchor.yawDeg) > 10
            ? ` · Ángulo ${Math.round(anchor.yawDeg)}°`
            : '';
        showToast(`Auto detectado · Rines alineados${angleNote}`);
      } else {
        showToast('No se detectó un auto · Ajústalos manualmente');
      }
    } catch (err) {
      // eslint-disable-next-line no-console
      console.warn('Auto-detect image failed:', err);
      showToast('Error al detectar · Arrastra manualmente');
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
    showToast('Ejes alineados con precisión');
  };

  const cycleStudioPreset = () => {
    setStudioPreset((prev) => (prev === 'taller' ? 'dia' : prev === 'dia' ? 'noche' : 'taller'));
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
      ctx.fillStyle = '#2563EB';
      ctx.fillRect(width - afterW - 16, 16, afterW, badgeFont * 1.9);
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('Después', width - afterW - 4, 22);
    } else {
      ctx.drawImage(glCanvas, 0, 0, width, height);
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

      ctx.fillStyle = '#3B82F6';
      ctx.fillRect(padX, yTop + barH * 0.24, 4, barH * 0.52);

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
        ctx.fillStyle = '#3B82F6';
        ctx.font = `700 ${Math.max(11, Math.round(barH * 0.17))}px system-ui, -apple-system, sans-serif`;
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
            if (el && stream) el.srcObject = stream;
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
          onLoad={sampleSceneLight}
          className={`absolute inset-0 size-full bg-black ${photoContain ? 'object-contain' : 'object-cover'}`}
        />
      )}

      {/* Built-in studio coupe demo layer (uses contain + blurred backdrop on portrait phones) */}
      {mode === 'demo' && (
        <div className="absolute inset-0 bg-bg-primary">
          {demoContain && (
            <Image
              src={studioCarBackdrop}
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
            src={studioCarBackdrop}
            alt="Coupé oscuro en estudio arquitectónico para prueba de rines"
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
        <div className="relative flex size-full flex-col items-center justify-center px-6 text-center">
          <Image
            src={studioCarBackdrop}
            alt=""
            fill
            priority
            sizes="100vw"
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="object-cover opacity-35"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-b from-bg-primary/80 via-bg-primary/70 to-bg-primary"
          />

          <div className="relative z-10 flex w-full max-w-sm flex-col items-center">
            <div className="mb-5 flex size-16 items-center justify-center rounded-2xl border border-white/10 bg-bg-surface/80 shadow-xl backdrop-blur">
              <Logo size={44} className="text-text-primary" />
            </div>

            <h1 className="mb-2 text-2xl font-bold tracking-tight text-text-primary">
              Probador AR de rines
            </h1>
            <p className="mb-6 text-sm leading-relaxed text-zinc-300">
              10 modelos 3D, 14 acabados metálicos, mordazas pintables, comparador Antes/Después y favoritos.
            </p>

            {status === 'requesting' && (
              <p className="mb-4 text-sm font-medium text-accent-primary">
                Pidiendo permiso de cámara…
              </p>
            )}

            {status === 'denied' && (
              <div className="mb-4 w-full rounded-lg border border-white/10 bg-bg-surface/90 p-3 text-left text-xs text-zinc-300">
                <p className="font-semibold text-text-primary">No se pudo acceder a la cámara.</p>
                <p className="mt-1 text-text-muted">
                  Activa el permiso en tu navegador o usa una foto de tu auto.
                </p>
                {error && <p className="mt-1 text-accent-danger">{error.message}</p>}
              </div>
            )}

            {status === 'unsupported' && (
              <p className="mb-4 text-xs text-text-muted">
                Este navegador no expone cámara en vivo. Puedes subir una foto o abrir el estudio.
              </p>
            )}

            <div className="flex w-full flex-col gap-3">
              <button
                type="button"
                onClick={request}
                disabled={status === 'requesting'}
                className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-accent-solid px-6 py-3 text-sm font-semibold text-white shadow-lg shadow-blue-900/40 transition-colors hover:bg-accent-solid-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary disabled:opacity-60"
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

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl border border-white/15 bg-bg-surface/90 px-6 py-2.5 text-sm font-semibold text-text-primary backdrop-blur transition-colors hover:border-white/25 hover:bg-white/10 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
              >
                <svg
                  width="17"
                  height="17"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                  <circle cx="8.5" cy="8.5" r="1.5" />
                  <polyline points="21 15 16 10 5 21" />
                </svg>
                Subir foto de tu auto
              </button>

              <button
                type="button"
                onClick={enterDemoMode}
                className="inline-flex min-h-[40px] w-full items-center justify-center rounded-lg px-4 py-2 text-sm font-medium text-zinc-300 underline-offset-4 transition-colors hover:text-text-primary hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
              >
                Probar en estudio con auto demo
              </button>
            </div>

            <p className="mt-6 max-w-xs text-xs text-text-muted">
              Todo se procesa en tu dispositivo. No subimos fotos ni video a ningún servidor.
            </p>
          </div>
        </div>
      )}

      {/* Active AR / Photo / Demo stage */}
      {active && (
        <>
          <GestureCanvas />
          <RimViewer
            hidden={peekOriginal}
            splitPercent={splitActive ? splitPercent : null}
            lightEstimate={lightEstimate}
            customGlbUrl={customGlbUrl}
            onGlbError={() => showToast('No se pudo cargar el .glb · Usando catálogo')}
            onContextLostChange={(lost) => setWebglLost(lost)}
            onCanvasReady={(c) => {
              webglCanvasRef.current = c;
            }}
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
                className="mt-4 inline-flex min-h-[44px] items-center justify-center rounded-xl bg-accent-solid px-5 py-2 text-sm font-semibold text-white hover:bg-accent-solid-hover focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-primary"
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
                className="absolute rounded-xl border border-accent-primary/80 transition-all duration-300"
                style={{
                  left: `${detectedAnchor.carBox.x * 100}%`,
                  top: `${detectedAnchor.carBox.y * 100}%`,
                  width: `${detectedAnchor.carBox.width * 100}%`,
                  height: `${detectedAnchor.carBox.height * 100}%`,
                }}
              >
                <span className="absolute -top-5 left-0 whitespace-nowrap text-[10px] font-medium text-accent-primary drop-shadow">
                  Auto · {Math.round(detectedAnchor.confidence * 100)}%
                  {detectedAnchor.yawDeg !== undefined && Math.abs(detectedAnchor.yawDeg) > 8
                    ? ` · ${Math.round(detectedAnchor.yawDeg)}°`
                    : ''}
                </span>
              </div>
              {detectedAnchor.frontWheel && (
                <div
                  className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent-success/90 bg-accent-success/10 transition-all duration-300"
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
                  className="absolute aspect-square -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-accent-success/90 bg-accent-success/10 transition-all duration-300"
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
              className="pointer-events-none absolute left-1/2 top-[calc(max(0.75rem,env(safe-area-inset-top))+142px)] z-40 -translate-x-1/2 whitespace-nowrap rounded-full border border-white/15 bg-black/80 px-4 py-1.5 text-xs font-medium text-white shadow-lg backdrop-blur"
            >
              {toast}
            </div>
          )}

          <TopBar
            videoRef={videoRef}
            settingsOpen={settingsOpen}
            onSettingsClick={() => setSettingsOpen(true)}
            onDetected={(anchor) => {
              flashAnchor(anchor);
              showToast('Auto detectado · Rines alineados');
            }}
            {...(mode === 'photo' || mode === 'demo'
              ? { onDetectImage: () => void handleDetectPhoto(), detectingImage: scanning }
              : {})}
          />

          {/* Compact AR quick-action toolbar right under TopBar */}
          <div className="pointer-events-none absolute inset-x-3 top-[calc(max(0.75rem,env(safe-area-inset-top))+50px)] z-20 flex justify-center">
            <div className="scroll-fade-x pointer-events-auto inline-flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto rounded-full border border-white/10 bg-black/65 px-4 py-1 text-xs backdrop-blur-md [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              <button
                type="button"
                onClick={() => dispatch({ type: 'dualMode', value: !calibration.dualMode })}
                aria-pressed={calibration.dualMode}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                  calibration.dualMode ? 'bg-accent-solid text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {calibration.dualMode ? '2 ruedas' : '1 rueda'}
              </button>

              <button
                type="button"
                onClick={() => dispatch({ type: 'spin', value: !calibration.spin })}
                aria-pressed={calibration.spin}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                  calibration.spin ? 'bg-accent-solid text-white' : 'text-zinc-300 hover:text-white'
                }`}
              >
                {calibration.spin ? 'Girando' : 'Girar'}
              </button>

              {mode === 'camera' && (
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
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                    tracking ? 'bg-accent-success text-black' : 'text-zinc-300 hover:text-white'
                  }`}
                >
                  Seguir
                </button>
              )}

              {mode === 'photo' && (
                <button
                  type="button"
                  onClick={() => setPhotoContain((v) => !v)}
                  aria-pressed={!photoContain}
                  className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                    !photoContain ? 'bg-white text-black' : 'text-zinc-200 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {photoContain ? 'Llenar' : 'Ajustar'}
                </button>
              )}

              <button
                type="button"
                onClick={() => setAlignMode(true)}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                2 toques
              </button>

              {mode === 'demo' && (
                <button
                  type="button"
                  onClick={cycleStudioPreset}
                  className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
                >
                  {STUDIO_PRESETS[studioPreset].label}
                </button>
              )}

              <button
                type="button"
                onClick={() => setSplitActive((v) => !v)}
                aria-pressed={splitActive}
                className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                  splitActive ? 'bg-white text-black' : 'text-zinc-300 hover:text-white'
                }`}
              >
                Comparar
              </button>

              <button
                type="button"
                onPointerDown={(e) => {
                  peekStartRef.current = { x: e.clientX, y: e.clientY };
                  if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
                  // Short delay prevents flickering while horizontally scrolling the toolbar.
                  peekTimerRef.current = setTimeout(() => setPeekOriginal(true), 180);
                }}
                onPointerMove={(e) => {
                  if (!peekStartRef.current) return;
                  if (
                    Math.hypot(e.clientX - peekStartRef.current.x, e.clientY - peekStartRef.current.y) > 8
                  ) {
                    if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
                    peekStartRef.current = null;
                    setPeekOriginal(false);
                  }
                }}
                onPointerUp={() => {
                  if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
                  peekStartRef.current = null;
                  setPeekOriginal(false);
                }}
                onPointerLeave={() => {
                  if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
                  peekStartRef.current = null;
                  setPeekOriginal(false);
                }}
                onPointerCancel={() => {
                  if (peekTimerRef.current) clearTimeout(peekTimerRef.current);
                  peekStartRef.current = null;
                  setPeekOriginal(false);
                }}
                aria-pressed={peekOriginal}
                className={`min-h-[36px] shrink-0 select-none whitespace-nowrap rounded-full px-3 py-1.5 font-medium transition-colors ${
                  peekOriginal ? 'bg-accent-warning text-black' : 'text-zinc-200 hover:bg-white/10 hover:text-white'
                }`}
              >
                Original
              </button>

              <button
                type="button"
                onClick={() => setFavoritesOpen(true)}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium tabular-nums text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                Guardados{savedLooks.length > 0 ? ` (${savedLooks.length})` : ''}
              </button>

              <button
                type="button"
                onClick={handleCapture}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-zinc-200 transition-colors hover:bg-white/10 hover:text-white"
              >
                Foto
              </button>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-zinc-300 transition-colors hover:text-white"
              >
                {mode === 'photo' ? 'Otra' : 'Subir'}
              </button>

              <button
                type="button"
                onClick={mode === 'demo' ? exitToPicker : enterDemoMode}
                className="min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-3 py-1.5 font-medium text-zinc-300 transition-colors hover:text-white"
              >
                {mode === 'demo' ? 'Salir' : 'Estudio'}
              </button>
            </div>
          </div>

          {/* Collapsible bottom sheet — keeps center viewport clean on demand */}
          <div className="pb-safe pointer-events-none absolute inset-x-3 bottom-0 z-20 mx-auto flex max-w-lg flex-col items-center">
            {!dockCollapsed && <GestureHints />}

            <button
              type="button"
              onClick={() => setDockCollapsed((c) => !c)}
              aria-expanded={!dockCollapsed}
              className="pointer-events-auto mb-1.5 inline-flex min-h-[34px] items-center gap-1.5 rounded-full border border-white/10 bg-black/75 px-3.5 py-1.5 text-[11px] font-medium text-zinc-200 transition-colors hover:bg-black/90 hover:text-white"
            >
              {dockCollapsed ? 'Mostrar controles ▲' : 'Ocultar controles ▼'}
            </button>

            {!dockCollapsed && (
              <div className="pointer-events-auto flex max-h-[42dvh] w-full flex-col items-stretch gap-1.5 overflow-y-auto rounded-2xl border border-white/10 bg-bg-surface/90 p-2 shadow-2xl backdrop-blur-md">
                <RimPicker />
                <div className="mx-2 h-px shrink-0 bg-white/10" aria-hidden="true" />
                <RimCarousel />
              </div>
            )}
          </div>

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
