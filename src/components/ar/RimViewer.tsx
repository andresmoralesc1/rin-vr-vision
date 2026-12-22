'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import {
  ACESFilmicToneMapping,
  CanvasTexture,
  Color,
  Group,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  PMREMGenerator,
  SRGBColorSpace,
  Shape,
  ShapeGeometry,
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  isDiamondCutFinish,
  makeCaliperMaterial,
  makeRotorMaterial,
  makeTireMaterial,
  materialForFinish,
  type CaliperColor,
  type Finish,
} from '@/lib/three/materials';
import {
  buildWheelAssembly,
  disposeWheelAssembly,
  type WheelMaterials,
} from '@/lib/three/rimGeometry';
import { applyMaterialsToWheel, disposeGlbGroup, loadNormalizedGlb } from '@/lib/three/customGlb';
import { createWheelTextureSet } from '@/lib/three/proceduralTextures';
import { createEquirectEnvTexture } from '@/lib/three/envFromSource';
import {
  DEFAULT_LIGHT_ESTIMATE,
  type SceneLightEstimate,
} from '@/lib/three/lightSampler';
import { useCalibration } from '@/lib/calibration/context';
import { getRim, type RimStyle } from '@/lib/rims/catalog';
import { RIM_SIZE_SCALE_MAP } from '@/lib/detect/wheelGeometry';

const RIM_SIZE_SCALE = RIM_SIZE_SCALE_MAP;

function StudioEnvironment({ lightEstimate }: { lightEstimate: SceneLightEstimate }) {
  const { gl, scene } = useThree();

  // Memoize rounded tint key so PMREM only re-bakes on meaningful light changes
  const envKey = `${lightEstimate.skyHex}|${lightEstimate.horizonHex}|${lightEstimate.groundHex}|${Math.round(lightEstimate.keyLightPos[0])}|${Math.round(lightEstimate.contrast * 10)}|${lightEstimate.colorTemp}|${lightEstimate.sceneMood}`;

  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    let envTarget: ReturnType<PMREMGenerator['fromEquirectangular']> | null = null;
    let equirect: ReturnType<typeof createEquirectEnvTexture> | null = null;
    let room: RoomEnvironment | null = null;
    const prevEnv = scene.environment;

    try {
      equirect = createEquirectEnvTexture(lightEstimate);
      envTarget = pmrem.fromEquirectangular(equirect);
      scene.environment = envTarget.texture;
    } catch {
      room = new RoomEnvironment();
      envTarget = pmrem.fromScene(room, 0.032);
      scene.environment = envTarget.texture;
    }

    return () => {
      scene.environment = prevEnv;
      envTarget?.dispose();
      equirect?.dispose();
      room?.dispose();
      pmrem.dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [gl, scene, envKey]);

  useEffect(() => {
    if ('environmentIntensity' in scene) {
      (scene as unknown as { environmentIntensity: number }).environmentIntensity =
        lightEstimate.envIntensity;
    }
  }, [scene, lightEstimate.envIntensity]);

  return null;
}

/**
 * Sculpted dual-layer wheel-arch occlusion shadow curved across the top edge
 * of the tire so the wheel visually tucks inside the fender well.
 */
function FenderArchShadow({ opacity, dropMm = 0 }: { opacity: number; dropMm?: number }) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Inner curved fender-well shadow hugging the upper tire perimeter
      const grad = ctx.createRadialGradient(128, 134, 58, 128, 134, 122);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.5, 'rgba(0,0,0,0.42)');
      grad.addColorStop(0.84, 'rgba(0,0,0,0.92)');
      grad.addColorStop(0.96, 'rgba(0,0,0,0.96)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(128, 134, 122, Math.PI * 0.88, Math.PI * 2.12, false);
      ctx.lineTo(128, 134);
      ctx.closePath();
      ctx.fill();

      // Deep upper lip occlusion band directly beneath the painted fender edge
      const lipGrad = ctx.createLinearGradient(0, 4, 0, 96);
      lipGrad.addColorStop(0, 'rgba(0,0,0,0.95)');
      lipGrad.addColorStop(0.32, 'rgba(0,0,0,0.72)');
      lipGrad.addColorStop(0.68, 'rgba(0,0,0,0.22)');
      lipGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lipGrad;
      ctx.beginPath();
      ctx.arc(128, 130, 118, Math.PI * 1.0, Math.PI * 2.0, false);
      ctx.closePath();
      ctx.fill();
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, []);

  const mat = useMemo(() => {
    return new MeshBasicMaterial({
      map: texture ?? undefined,
      transparent: true,
      opacity,
      depthWrite: false,
    });
  }, [texture, opacity]);

  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture || opacity <= 0.01) return null;

  // Lowered stance pulls the fender shadow slightly further over the upper tire sidewall.
  const tuckShift = dropMm < 0 ? Math.max(-0.08, (dropMm / 40) * 0.07) : 0;

  return (
    <mesh position={[0, 0.075 + tuckShift, 0.37]} material={mat}>
      <planeGeometry args={[2.18, 2.18]} />
    </mesh>
  );
}

/**
 * Hardware WebGL depth-buffer fender-arch occluder.
 * Writes ONLY to the depth buffer (colorWrite: false) before the wheel renders
 * (renderOrder: -1) so pixels above the curved arch curve are physically
 * erased behind the car's real painted fender in both 2D profile and 3/4 views.
 */
function FenderArchOccluder({ cut, dropMm = 0 }: { cut: number; dropMm?: number }) {
  const effectiveCut =
    cut > 0.005 ? Math.min(0.55, cut + (dropMm < 0 ? (-dropMm / 40) * 0.05 : 0)) : 0;

  const geometry = useMemo(() => {
    if (effectiveCut <= 0) return null;
    const rx = 1.16;
    const ry = 0.92;
    const apexY = 1.02 - effectiveCut * 1.15;
    const centerY = apexY - ry;
    const topY = 1.45;
    const sideX = 1.32;
    const steps = 40;

    const s = new Shape();
    s.moveTo(-sideX, centerY);
    s.lineTo(-rx, centerY);
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI - (i / steps) * Math.PI;
      s.lineTo(Math.cos(a) * rx, centerY + Math.sin(a) * ry);
    }
    s.lineTo(sideX, centerY);
    s.lineTo(sideX, topY);
    s.lineTo(-sideX, topY);
    s.closePath();

    return new ShapeGeometry(s);
  }, [effectiveCut]);

  const mat = useMemo(
    () =>
      new MeshBasicMaterial({
        colorWrite: false,
        depthWrite: true,
        depthTest: true,
      }),
    [],
  );

  useEffect(() => () => geometry?.dispose(), [geometry]);
  useEffect(() => () => mat.dispose(), [mat]);

  if (!geometry) return null;

  return <mesh position={[0, 0, 0.48]} renderOrder={-1} geometry={geometry} material={mat} />;
}

/**
 * Dark inner backing disc seated behind the spokes so the original stock wheel
 * never peeks through open spoke patterns or while spinning.
 */
function OriginalRimMask({ opacity }: { opacity: number }) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 128, 52, 128, 128, 124);
      grad.addColorStop(0, 'rgba(5,6,8,0.98)');
      grad.addColorStop(0.74, 'rgba(7,8,11,0.95)');
      grad.addColorStop(0.92, 'rgba(7,8,11,0.55)');
      grad.addColorStop(1, 'rgba(7,8,11,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(128, 128, 124, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, []);

  const mat = useMemo(() => {
    return new MeshBasicMaterial({
      map: texture ?? undefined,
      transparent: true,
      opacity,
      depthWrite: false,
    });
  }, [texture, opacity]);

  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture || opacity <= 0.01) return null;

  return (
    <mesh position={[0, 0, -0.14]} material={mat}>
      <planeGeometry args={[2.04, 2.04]} />
    </mesh>
  );
}

/**
 * Two-stage ground contact shadow (tight dark rubber contact core + soft ambient
 * penumbra) so wheels feel physically planted on concrete or asphalt.
 */
function GroundContactShadow({ opacity }: { opacity: number }) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Soft outer penumbra
      const outer = ctx.createRadialGradient(128, 64, 16, 128, 64, 122);
      outer.addColorStop(0, 'rgba(0,0,0,0.62)');
      outer.addColorStop(0.55, 'rgba(0,0,0,0.28)');
      outer.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = outer;
      ctx.fillRect(0, 0, 256, 128);

      // Sharp tight contact strip right underneath tire patch
      const core = ctx.createRadialGradient(128, 60, 6, 128, 60, 74);
      core.addColorStop(0, 'rgba(0,0,0,0.95)');
      core.addColorStop(0.42, 'rgba(0,0,0,0.52)');
      core.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = core;
      ctx.beginPath();
      ctx.ellipse(128, 60, 76, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, []);

  const mat = useMemo(() => {
    return new MeshBasicMaterial({
      map: texture ?? undefined,
      transparent: true,
      opacity: Math.min(0.92, opacity * 1.25),
      depthWrite: false,
    });
  }, [texture, opacity]);

  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture || opacity <= 0.01) return null;

  return (
    <mesh position={[0, -0.955, -0.05]} material={mat}>
      <planeGeometry args={[2.32, 0.56]} />
    </mesh>
  );
}

function makeLipMaterial(finish: Finish): MeshPhysicalMaterial {
  if (isDiamondCutFinish(finish)) {
    return new MeshPhysicalMaterial({
      color: new Color('#E5E7EB'),
      metalness: 0.96,
      roughness: 0.12,
      anisotropy: 0.75,
      clearcoat: 0.5,
      clearcoatRoughness: 0.08,
      envMapIntensity: 1.5,
    });
  }
  if (
    finish === 'matte-black' ||
    finish === 'candy-red' ||
    finish === 'cobalt' ||
    finish === 'emerald' ||
    finish === 'white-gloss' ||
    finish === 'carbon-dark'
  ) {
    return new MeshPhysicalMaterial({
      color: new Color('#D1D5DB'),
      metalness: 0.95,
      roughness: 0.14,
      envMapIntensity: 1.35,
    });
  }
  return materialForFinish(finish);
}

function makeDarkHubMaterial(): MeshPhysicalMaterial {
  return new MeshPhysicalMaterial({
    color: new Color('#111216'),
    metalness: 0.5,
    roughness: 0.55,
    envMapIntensity: 0.5,
  });
}

function useWheelTextures() {
  const { gl } = useThree();
  const maxAniso = useMemo(() => {
    try {
      return gl.capabilities.getMaxAnisotropy();
    } catch {
      return 4;
    }
  }, [gl]);

  const textures = useMemo(() => {
    if (typeof document === 'undefined') return null;
    return createWheelTextureSet(maxAniso);
  }, [maxAniso]);

  useEffect(() => {
    return () => {
      textures?.dispose();
    };
  }, [textures]);

  return textures;
}

function useWheelMaterials(
  finish: Finish,
  caliper: CaliperColor,
  textures: ReturnType<typeof createWheelTextureSet> | null,
  enabled = true,
) {
  const mats = useMemo<WheelMaterials | null>(() => {
    if (!enabled) return null;
    const rim = materialForFinish(finish);
    const lip = makeLipMaterial(finish);
    const tire = makeTireMaterial();
    const rotor = makeRotorMaterial();

    if (textures) {
      tire.map = textures.tireColor;
      tire.bumpMap = textures.tireBump;
      tire.bumpScale = 0.025;
      tire.roughness = 0.84;
      tire.envMapIntensity = 0.42;

      rotor.map = textures.rotorColor;
      rotor.bumpMap = textures.rotorBump;
      rotor.bumpScale = 0.018;
      rotor.roughness = 0.34;
      rotor.metalness = 0.86;
      rotor.envMapIntensity = 1.0;

      // Apply procedural 2x2 twill 3K carbon-fiber weave under clearcoat
      if (finish === 'carbon-dark') {
        rim.map = textures.carbonColor;
        rim.bumpMap = textures.carbonBump;
        rim.bumpScale = 0.016;
      } else if (
        finish === 'silver' ||
        finish === 'gunmetal' ||
        finish === 'bronze' ||
        finish === 'gold' ||
        finish === 'satin-titanium' ||
        finish === 'copper' ||
        finish === 'rose-gold' ||
        finish === 'machined-bronze'
      ) {
        // Apply subtle machined brushing micro-detail on satin/brushed finishes
        rim.bumpMap = textures.metalBrush;
        rim.bumpScale = 0.004;
      }
      if (finish !== 'matte-black' && finish !== 'white-gloss') {
        lip.bumpMap = textures.metalBrush;
        lip.bumpScale = isDiamondCutFinish(finish) ? 0.005 : 0.003;
      }
    }

    return {
      rim,
      lip,
      tire,
      rotor,
      caliper: makeCaliperMaterial(caliper),
      darkHub: makeDarkHubMaterial(),
    };
  }, [finish, caliper, textures, enabled]);

  useEffect(() => {
    if (!mats) return;
    return () => {
      Object.values(mats).forEach((m) => (m as Material).dispose());
    };
  }, [mats]);

  return mats;
}

function SingleWheel({
  style,
  mats,
  spin,
  fenderShadow,
  fenderCut,
  maskOpacity,
  dropMm,
  glbTemplate,
}: {
  style: RimStyle;
  mats: WheelMaterials;
  spin: boolean;
  fenderShadow: number;
  fenderCut: number;
  maskOpacity: number;
  dropMm: number;
  glbTemplate?: Group | null;
}) {
  const containerRef = useRef<Group>(null);
  const wheelRef = useRef<Group | null>(null);
  const spinAngleRef = useRef(0);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let mountedGlb: Group | null = null;
    let mountedProc: Group | null = null;

    if (glbTemplate) {
      const cloned = glbTemplate.clone(true);
      applyMaterialsToWheel(cloned, mats);
      mountedGlb = cloned;
      wheelRef.current = cloned;
      container.clear();
      container.add(cloned);
    } else {
      const assembly = buildWheelAssembly(style, mats);
      mountedProc = assembly;
      wheelRef.current = assembly;
      container.clear();
      container.add(assembly);
    }

    return () => {
      if (mountedGlb) {
        // Clones share geometry/original materials with the cached template; only detach here.
        mountedGlb.removeFromParent();
      }
      if (mountedProc) disposeWheelAssembly(mountedProc);
      wheelRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [style, glbTemplate]);

  useEffect(() => {
    const group = wheelRef.current;
    if (!group) return;
    applyMaterialsToWheel(group, mats);
  }, [mats]);

  useFrame((_, delta) => {
    const group = wheelRef.current;
    if (!group || !spin) return;
    const target = group.getObjectByName('spin-group') ?? group;
    spinAngleRef.current -= delta * 2.1;
    target.rotation.z = spinAngleRef.current;
  });

  return (
    <group>
      <FenderArchOccluder cut={fenderCut} dropMm={dropMm} />
      <GroundContactShadow opacity={fenderShadow} />
      <OriginalRimMask opacity={maskOpacity} />
      <group ref={containerRef} />
      <FenderArchShadow opacity={fenderShadow} dropMm={dropMm} />
    </group>
  );
}

function WheelRig({
  hidden,
  customGlbUrl,
  onGlbError,
}: {
  hidden: boolean;
  customGlbUrl?: string | null;
  onGlbError?: () => void;
}) {
  const rigRef = useRef<Group>(null);
  const leftRef = useRef<Group>(null);
  const rightRef = useRef<Group>(null);
  const wasHiddenRef = useRef(true);
  const [loadedGlb, setLoadedGlb] = useState<{ url: string; group: Group } | null>(null);
  const { calibration } = useCalibration();
  const { viewport } = useThree();
  const model = getRim(calibration.modelId);
  const compareModel = calibration.compareModelId ? getRim(calibration.compareModelId) : model;
  const isComparing = Boolean(calibration.compareModelId || calibration.compareFinish);
  const compareFinish = calibration.compareFinish ?? calibration.finish;
  const sharedTextures = useWheelTextures();
  const mats = useWheelMaterials(calibration.finish, calibration.caliper, sharedTextures, true)!;
  const compareMats = useWheelMaterials(
    compareFinish,
    calibration.caliper,
    sharedTextures,
    isComparing,
  );

  // Load any custom GLB model exactly once and share clones across front & rear wheels.
  useEffect(() => {
    if (!customGlbUrl) {
      setLoadedGlb(null);
      return;
    }
    let cancelled = false;
    loadNormalizedGlb(customGlbUrl, mats)
      .then((group) => {
        if (cancelled) {
          disposeGlbGroup(group);
          return;
        }
        setLoadedGlb({ url: customGlbUrl, group });
      })
      .catch(() => {
        if (!cancelled) {
          setLoadedGlb(null);
          onGlbError?.();
        }
      });

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [customGlbUrl]);

  useEffect(() => {
    const template = loadedGlb?.group;
    if (!template) return;
    return () => {
      disposeGlbGroup(template);
    };
  }, [loadedGlb]);

  // Subtle realistic lowering visual shift & deepened arch shadow when dropMm < 0
  const dropOffsetY = -(calibration.dropMm / 40) * 0.085;
  const effectiveShadow = Math.max(
    0,
    Math.min(1, calibration.fenderShadow + (calibration.dropMm < 0 ? (-calibration.dropMm / 40) * 0.28 : 0)),
  );
  // Real multi-link suspensions gain subtle negative camber as they lower
  const autoCamberDeg = calibration.dropMm < 0 ? (calibration.dropMm / 40) * 2.4 : 0;
  const totalCamberRad = ((calibration.camber + autoCamberDeg) * Math.PI) / 180;

  useFrame((_, delta) => {
    if (!rigRef.current) return;
    rigRef.current.visible = !hidden;
    if (hidden) {
      wasHiddenRef.current = true;
      return;
    }

    const snap = wasHiddenRef.current;
    wasHiddenRef.current = false;

    const targetX = calibration.x * (viewport.width / 2);
    const targetY = -calibration.y * (viewport.height / 2) + dropOffsetY;
    const smooth = snap ? 1 : 1 - Math.exp(-Math.min(delta, 0.08) * 18);

    rigRef.current.position.x += (targetX - rigRef.current.position.x) * smooth;
    rigRef.current.position.y += (targetY - rigRef.current.position.y) * smooth;

    const rotX = (calibration.pitch * Math.PI) / 180 + totalCamberRad;
    const rotY = (calibration.yaw * Math.PI) / 180;
    const rotZ = (calibration.roll * Math.PI) / 180;

    const sizeMult = RIM_SIZE_SCALE[calibration.rimSize] ?? 1.0;
    const baseScale = calibration.scale * model.defaultScale * 0.85 * sizeMult;
    const rearMult = Math.max(0.65, Math.min(1.3, calibration.rearScale));
    const halfSpan = (calibration.wheelSpacing * viewport.width) / 2;
    const slopeY = calibration.dualMode ? Math.tan(rotZ) * halfSpan : 0;
    // Farther wheel in a 3/4 view sits at a slightly steeper perspective yaw.
    const farYaw = calibration.dualMode && Math.abs(calibration.yaw) > 4 ? rotY * 1.08 : rotY;

    if (leftRef.current) {
      const targetLX = calibration.dualMode ? -halfSpan : 0;
      const targetLY = calibration.dualMode ? -slopeY : 0;
      leftRef.current.position.x += (targetLX - leftRef.current.position.x) * smooth;
      leftRef.current.position.y += (targetLY - leftRef.current.position.y) * smooth;
      leftRef.current.scale.setScalar(baseScale);
      leftRef.current.rotation.order = 'YXZ';
      leftRef.current.rotation.set(rotX, rotY, 0);
    }
    if (rightRef.current) {
      rightRef.current.visible = calibration.dualMode;
      const targetRY = calibration.dualMode ? slopeY : 0;
      rightRef.current.position.x += (halfSpan - rightRef.current.position.x) * smooth;
      rightRef.current.position.y += (targetRY - rightRef.current.position.y) * smooth;
      rightRef.current.scale.setScalar(baseScale * rearMult);
      rightRef.current.rotation.order = 'YXZ';
      rightRef.current.rotation.set(rotX, farYaw, 0);
    }
  });

  const rearMats = isComparing && compareMats ? compareMats : mats;
  const activeGlb = customGlbUrl && loadedGlb?.url === customGlbUrl ? loadedGlb.group : null;

  return (
    <group ref={rigRef}>
      <group ref={leftRef}>
        <SingleWheel
          style={model.style}
          mats={mats}
          spin={calibration.spin}
          fenderShadow={effectiveShadow}
          fenderCut={calibration.fenderCut}
          maskOpacity={calibration.maskOpacity}
          dropMm={calibration.dropMm}
          glbTemplate={activeGlb}
        />
      </group>
      <group ref={rightRef} visible={calibration.dualMode}>
        <SingleWheel
          style={compareModel.style}
          mats={rearMats}
          spin={calibration.spin}
          fenderShadow={effectiveShadow}
          fenderCut={calibration.fenderCut}
          maskOpacity={calibration.maskOpacity}
          dropMm={calibration.dropMm}
          glbTemplate={calibration.compareModelId ? null : activeGlb}
        />
      </group>
    </group>
  );
}

export type RimViewerProps = {
  /** Temporarily hide 3D rims for hold-to-compare. */
  hidden?: boolean;
  /** Optional split percentage (0–100) for draggable Antes/Después curtain. */
  splitPercent?: number | null;
  /** Optional ambient scene light estimate matched to camera/photo frame. */
  lightEstimate?: SceneLightEstimate;
  /** Optional local ObjectURL to a user-uploaded real `.glb` 3D wheel model. */
  customGlbUrl?: string | null;
  /** Called if a custom `.glb` fails to load. */
  onGlbError?: () => void;
  /** Called if the mobile browser drops/restores the WebGL context. */
  onContextLostChange?: (lost: boolean) => void;
  /** Callback delivering the underlying WebGL canvas for snapshot export. */
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
};

export function RimViewer({
  hidden = false,
  splitPercent = null,
  lightEstimate = DEFAULT_LIGHT_ESTIMATE,
  customGlbUrl = null,
  onGlbError,
  onContextLostChange,
  onCanvasReady,
}: RimViewerProps) {
  const wrapperStyle =
    splitPercent !== null
      ? { clipPath: `inset(0 0 0 ${Math.max(0, Math.min(100, splitPercent))}%)` }
      : undefined;

  return (
    <div style={wrapperStyle} className="pointer-events-none absolute inset-0">
      <Canvas
        dpr={[1, 2]}
        camera={{ position: [0, 0, 3.6], fov: 44, near: 0.2, far: 20 }}
        gl={{
          alpha: true,
          antialias: true,
          preserveDrawingBuffer: true,
          toneMapping: ACESFilmicToneMapping,
          toneMappingExposure: 1.05,
        }}
        onCreated={({ gl }) => {
          gl.outputColorSpace = SRGBColorSpace;
          const dom = gl.domElement;
          dom.addEventListener('webglcontextlost', (e) => {
            e.preventDefault();
            onContextLostChange?.(true);
          });
          dom.addEventListener('webglcontextrestored', () => {
            onContextLostChange?.(false);
          });
          onCanvasReady?.(dom);
        }}
      >
        <StudioEnvironment lightEstimate={lightEstimate} />
        <hemisphereLight
          args={[lightEstimate.skyHex, lightEstimate.groundHex, 0.92 * lightEstimate.intensity]}
        />
        <directionalLight
          position={lightEstimate.keyLightPos}
          intensity={2.25 * lightEstimate.intensity * lightEstimate.contrast}
          color={lightEstimate.tintHex}
        />
        <directionalLight
          position={[-lightEstimate.keyLightPos[0], -1.6, 3.2]}
          intensity={0.85}
          color={lightEstimate.skyHex}
        />
        <directionalLight position={[0.6, 4.2, -3.8]} intensity={0.62} color={lightEstimate.horizonHex} />
        <WheelRig hidden={hidden} customGlbUrl={customGlbUrl} onGlbError={onGlbError} />
      </Canvas>
    </div>
  );
}
