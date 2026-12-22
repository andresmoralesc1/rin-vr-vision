import { Box3, Group, Mesh, MeshStandardMaterial, Vector3, type Material, type Texture } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { WheelMaterials } from '@/lib/three/rimGeometry';

function classifyGlbPart(mesh: Mesh): keyof WheelMaterials {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  const label = `${mesh.name} ${mat?.name ?? ''}`.toLowerCase();

  if (/tire|tyre|rubber|neumatic|llanta/.test(label)) return 'tire';
  if (/caliper|brake|mordaza|pinza/.test(label)) return 'caliper';
  if (/rotor|disc|disco/.test(label)) return 'rotor';
  if (/hub|cap|center|logo|nut|bolt/.test(label)) return 'lip';

  // Heuristic fallback: very dark, matte materials are typically tires.
  if (mat instanceof MeshStandardMaterial) {
    const lum = 0.2126 * mat.color.r + 0.7152 * mat.color.g + 0.0722 * mat.color.b;
    if (lum < 0.08 && mat.metalness < 0.25 && mat.roughness > 0.55) {
      return 'tire';
    }
  }

  return 'rim';
}

/**
 * Applies the active PBR material palette to any wheel group (procedural or GLB)
 * by matching each mesh's `userData.part`.
 */
export function applyMaterialsToWheel(group: Group, mats: WheelMaterials) {
  group.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const part = mesh.userData.part as keyof WheelMaterials | undefined;
    if (part && mats[part]) {
      mesh.material = mats[part];
    }
  });
}

/**
 * Loads a local `.glb` wheel model (ObjectURL or bundled `/models/wheel.glb`),
 * normalizes its bounding box to diameter ~1.96 units, and tags each mesh so
 * all 16 metallic finishes and 5 caliper colors apply live.
 */
export async function loadNormalizedGlb(url: string, mats?: WheelMaterials): Promise<Group> {
  const loader = new GLTFLoader();
  const gltf = await loader.loadAsync(url);

  const wrapper = new Group();
  wrapper.name = 'custom-glb-wheel';
  const scene = gltf.scene;

  scene.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    const part = classifyGlbPart(mesh);
    mesh.userData.part = part;
    // Save original GLB material references so disposeGlbGroup cleans them up safely.
    mesh.userData.originalMaterial = mesh.material;
  });

  if (mats) {
    applyMaterialsToWheel(scene, mats);
  }

  const box = new Box3().setFromObject(scene);
  const size = new Vector3();
  const center = new Vector3();
  box.getSize(size);
  box.getCenter(center);

  const maxDim = Math.max(size.x, size.y, size.z, 0.001);
  const normalizeScale = 1.96 / maxDim;

  scene.position.sub(center);
  wrapper.scale.setScalar(normalizeScale);
  wrapper.add(scene);

  return wrapper;
}

const TEXTURE_SLOTS = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'bumpMap',
  'alphaMap',
] as const;

export function disposeGlbGroup(group: Group) {
  const disposedTextures = new Set<Texture>();
  const disposedMaterials = new Set<Material>();
  group.traverse((obj) => {
    const mesh = obj as Mesh;
    if (!mesh.isMesh) return;
    mesh.geometry?.dispose();
    const original = mesh.userData.originalMaterial as Material | Material[] | undefined;
    const mats: Material[] = Array.isArray(original)
      ? original
      : original
        ? [original]
        : [];
    for (const m of mats) {
      if (disposedMaterials.has(m)) continue;
      disposedMaterials.add(m);
      const record = m as unknown as Record<string, unknown>;
      for (const slot of TEXTURE_SLOTS) {
        const tex = record[slot];
        if (tex && typeof (tex as Texture).dispose === 'function' && !disposedTextures.has(tex as Texture)) {
          disposedTextures.add(tex as Texture);
          (tex as Texture).dispose();
        }
      }
      m.dispose();
    }
  });
}
