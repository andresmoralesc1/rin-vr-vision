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
  type Material,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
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
import type { RimSizeInches } from '@/lib/calibration/reducer';

const RIM_SIZE_SCALE: Record<RimSizeInches, number> = {
  17: 0.91,
  18: 0.96,
  19: 1.0,
  20: 1.06,
};

function StudioEnvironment({ lightEstimate }: { lightEstimate: SceneLightEstimate }) {
  const { gl, scene } = useThree();

  // Memoize rounded tint key so PMREM only re-bakes on meaningful light changes
  const envKey = `${lightEstimate.skyHex}|${lightEstimate.horizonHex}|${lightEstimate.groundHex}|${Math.round(lightEstimate.keyLightPos[0])}|${Math.round(lightEstimate.contrast * 10)}`;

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
 * Soft curved wheel-arch occlusion shadow layered delicately across the top
 * edge of the wheel so it sits naturally inside the fender.
 */
function FenderArchShadow({ opacity }: { opacity: number }) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 256;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      // Sculpted curved fender-arch crescent shadow that hugs the top of the tire
      const grad = ctx.createRadialGradient(128, 128, 66, 128, 128, 122);
      grad.addColorStop(0, 'rgba(0,0,0,0)');
      grad.addColorStop(0.55, 'rgba(0,0,0,0.46)');
      grad.addColorStop(0.88, 'rgba(0,0,0,0.92)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(128, 128, 122, Math.PI * 0.92, Math.PI * 2.08, false);
      ctx.lineTo(128, 128);
      ctx.closePath();
      ctx.fill();

      // Deeper lip contact band right beneath upper fender edge
      const lipGrad = ctx.createLinearGradient(0, 6, 0, 88);
      lipGrad.addColorStop(0, 'rgba(0,0,0,0.9)');
      lipGrad.addColorStop(0.45, 'rgba(0,0,0,0.45)');
      lipGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = lipGrad;
      ctx.beginPath();
      ctx.arc(128, 128, 118, Math.PI * 1.05, Math.PI * 1.95, false);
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

  return (
    <mesh position={[0, 0.055, 0.37]} material={mat}>
      <planeGeometry args={[2.16, 2.16]} />
    </mesh>
  );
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
      const grad = ctx.createRadialGradient(128, 128, 56, 128, 128, 122);
      grad.addColorStop(0, 'rgba(6,7,9,0.96)');
      grad.addColorStop(0.76, 'rgba(8,9,12,0.92)');
      grad.addColorStop(1, 'rgba(8,9,12,0)');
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
      <planeGeometry args={[2.02, 2.02]} />
    </mesh>
  );
}

/**
 * Soft elliptical ground contact shadow under each tire so wheels feel
 * firmly planted on asphalt or studio floors.
 */
function GroundContactShadow({ opacity }: { opacity: number }) {
  const texture = useMemo(() => {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      const grad = ctx.createRadialGradient(128, 64, 12, 128, 64, 118);
      grad.addColorStop(0, 'rgba(0,0,0,0.85)');
      grad.addColorStop(0.48, 'rgba(0,0,0,0.42)');
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 256, 128);
    }
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    return tex;
  }, []);

  const mat = useMemo(() => {
    return new MeshBasicMaterial({
      map: texture ?? undefined,
      transparent: true,
      opacity: Math.min(0.85, opacity * 1.15),
      depthWrite: false,
    });
  }, [texture, opacity]);

  useEffect(() => () => mat.dispose(), [mat]);
  useEffect(() => () => texture?.dispose(), [texture]);

  if (!texture || opacity <= 0.01) return null;

  return (
    <mesh position={[0, -0.96, -0.05]} material={mat}>
      <planeGeometry args={[2.25, 0.56]} />
    </mesh>
  );
}

function makeLipMaterial(finish: Finish): MeshPhysicalMaterial {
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

      // Apply subtle machined brushing micro-detail on satin/brushed finishes
      if (
        finish === 'silver' ||
        finish === 'gunmetal' ||
        finish === 'bronze' ||
        finish === 'gold' ||
        finish === 'satin-titanium' ||
        finish === 'copper' ||
        finish === 'rose-gold'
      ) {
        rim.bumpMap = textures.metalBrush;
        rim.bumpScale = 0.004;
      }
      if (finish !== 'matte-black' && finish !== 'white-gloss') {
        lip.bumpMap = textures.metalBrush;
        lip.bumpScale = 0.003;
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
  maskOpacity,
  glbTemplate,
}: {
  style: RimStyle;
  mats: WheelMaterials;
  spin: boolean;
  fenderShadow: number;
  maskOpacity: number;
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
      <GroundContactShadow opacity={fenderShadow} />
      <OriginalRimMask opacity={maskOpacity} />
      <group ref={containerRef} />
      <FenderArchShadow opacity={fenderShadow} />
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

    const targetX = calibration.x * (viewport.width / 2);
    const targetY = -calibration.y * (viewport.height / 2) + dropOffsetY;
    const smooth = 1 - Math.exp(-Math.min(delta, 0.08) * 18);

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
          maskOpacity={calibration.maskOpacity}
          glbTemplate={activeGlb}
        />
      </group>
      <group ref={rightRef} visible={calibration.dualMode}>
        <SingleWheel
          style={compareModel.style}
          mats={rearMats}
          spin={calibration.spin}
          fenderShadow={effectiveShadow}
          maskOpacity={calibration.maskOpacity}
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
