import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { assetUrl } from './paths';
import { buildProceduralApexRig, getPatternTexture } from './proceduralSharks3d';
import { FishSpecies } from './types';

export interface LoadedFishTemplate {
  gltf: GLTF | null;
  procedural?: boolean;
  normScale: number;
  centerOffset: THREE.Vector3;
}

export interface FishRigInstance {
  root: THREE.Group;
  inner: THREE.Group;
  mixer: THREE.AnimationMixer | null;
  customUpdate?: (dt: number, speedMult?: number) => void;
  actions: {
    normal?: THREE.AnimationAction;
    fast?: THREE.AnimationAction;
    attack?: THREE.AnimationAction;
    death?: THREE.AnimationAction;
  };
  currentAction: THREE.AnimationAction | null;
}

const isMobileDevice =
  typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (typeof window !== 'undefined' && window.innerWidth <= 900));

const loader = new GLTFLoader();
const templateCache = new Map<string, Promise<LoadedFishTemplate>>();
const thumbnailCache = new Map<string, string>();
const thumbnailListeners = new Map<string, Set<(url: string) => void>>();

/**
 * Computes welded smooth vertex normals across shared 3D positions WITHOUT altering
 * vertex order, UVs, skinIndex, or skinWeights — turns faceted GLB meshes into
 * silky smooth curved 3D fish bodies while keeping skeletal animations intact!
 */
function smoothGeometryNormals(geo: THREE.BufferGeometry): void {
  const pos = geo.attributes.position as THREE.BufferAttribute | undefined;
  if (!pos || pos.count < 3) return;
  geo.computeVertexNormals();
  const norm = geo.attributes.normal as THREE.BufferAttribute | undefined;
  if (!norm) return;

  const accum = new Map<number, [number, number, number]>();
  const q = 500;
  const hashCoord = (x: number, y: number, z: number) => {
    const ix = Math.round(x * q) + 4096;
    const iy = Math.round(y * q) + 4096;
    const iz = Math.round(z * q) + 4096;
    return ix * 67108864 + iy * 8192 + iz;
  };

  for (let i = 0; i < pos.count; i++) {
    const key = hashCoord(pos.getX(i), pos.getY(i), pos.getZ(i));
    let sum = accum.get(key);
    if (!sum) {
      sum = [0, 0, 0];
      accum.set(key, sum);
    }
    sum[0] += norm.getX(i);
    sum[1] += norm.getY(i);
    sum[2] += norm.getZ(i);
  }

  for (let i = 0; i < pos.count; i++) {
    const key = hashCoord(pos.getX(i), pos.getY(i), pos.getZ(i));
    const sum = accum.get(key);
    if (!sum) continue;
    const len = Math.hypot(sum[0], sum[1], sum[2]) || 1;
    norm.setXYZ(i, sum[0] / len, sum[1] / len, sum[2] / len);
  }
  norm.needsUpdate = true;
}

function boostMaterialColor(mat: THREE.MeshStandardMaterial, species: FishSpecies): void {
  const n = mat.name.toLowerCase();
  const isEye = n.includes('eye');

  mat.flatShading = false;

  if (isEye) {
    mat.roughness = 0.05;
    mat.metalness = 0.14;
    mat.envMapIntensity = 2.2;
    mat.needsUpdate = true;
    return;
  }

  // Enrich slightly muted linear base colors exported in GLB packs
  const hsl = { h: 0, s: 0, l: 0 };
  mat.color.getHSL(hsl);
  if (hsl.l > 0.02 && hsl.l < 0.72) {
    const targetL = Math.min(0.66, hsl.l * 1.44);
    const targetS = Math.min(0.95, hsl.s * 1.28);
    mat.color.setHSL(hsl.h, targetS, targetL);
  }

  if (species.modelPattern === 'gold_metallic') {
    mat.map = getPatternTexture('gold_metallic');
    mat.color.set('#ffd558');
    mat.metalness = 0.88;
    mat.roughness = 0.2;
    mat.emissive = new THREE.Color('#78350f');
    mat.emissiveIntensity = 0.24;
  } else if (species.modelPattern === 'tiger') {
    mat.map = getPatternTexture('tiger');
    if (n.includes('light')) {
      mat.color.set('#f5ede0');
    } else {
      mat.color.set('#d2b086');
    }
    mat.metalness = 0.14;
    mat.roughness = 0.26;
  } else if (species.modelPattern === 'mako') {
    mat.map = getPatternTexture('mako');
    if (n.includes('light')) {
      mat.color.set('#f8fafc');
    } else {
      mat.color.set('#38bdf8');
    }
    mat.metalness = 0.28;
    mat.roughness = 0.18;
  } else if (species.modelPattern === 'megalodon') {
    mat.map = getPatternTexture('megalodon');
    if (n.includes('light')) {
      mat.color.set('#cbd5e1');
    } else {
      mat.color.set('#475569');
    }
    mat.metalness = 0.2;
    mat.roughness = 0.34;
    mat.emissive = new THREE.Color('#0c4a6e');
    mat.emissiveIntensity = 0.16;
  } else if (species.modelPattern === 'flame_angel') {
    mat.map = getPatternTexture('flame_angel');
    mat.color.set('#fb923c');
    mat.metalness = 0.22;
    mat.roughness = 0.2;
    mat.emissive = new THREE.Color('#7c2d12');
    mat.emissiveIntensity = 0.16;
  } else if (species.modelPattern === 'black_clown') {
    mat.map = getPatternTexture('black_clown');
    mat.color.set(n.includes('light') ? '#f8fafc' : '#334155');
    mat.metalness = 0.18;
    mat.roughness = 0.18;
  } else if (species.modelPattern === 'kohaku_koi') {
    mat.map = getPatternTexture('kohaku_koi');
    mat.color.set('#fff1f2');
    mat.metalness = 0.12;
    mat.roughness = 0.2;
  } else if (species.modelPattern === 'ruby_betta') {
    mat.map = getPatternTexture('ruby_betta');
    mat.color.set('#fb7185');
    mat.metalness = 0.42;
    mat.roughness = 0.18;
    mat.emissive = new THREE.Color('#881337');
    mat.emissiveIntensity = 0.2;
  } else if (species.modelPattern === 'regal_butterfly') {
    mat.map = getPatternTexture('regal_butterfly');
    mat.color.set('#fef08a');
    mat.metalness = 0.2;
    mat.roughness = 0.22;
  } else if (species.modelPattern === 'blue_marlin') {
    mat.map = getPatternTexture('blue_marlin');
    mat.color.set(n.includes('light') ? '#e0f2fe' : '#60a5fa');
    mat.metalness = 0.45;
    mat.roughness = 0.16;
  } else if (species.modelPattern === 'blacktip_shark') {
    mat.map = getPatternTexture('blacktip_shark');
    mat.color.set(n.includes('light') ? '#f8fafc' : '#a8a29e');
    mat.metalness = 0.14;
    mat.roughness = 0.28;
  } else if (species.modelTint) {
    const tint = new THREE.Color(species.modelTint);
    mat.color.lerp(tint, 0.56);
    mat.metalness = 0.28;
    mat.roughness = 0.22;
  } else {
    // Sleek glossy wet-scale PBR finish
    mat.metalness = 0.12;
    mat.roughness = 0.26;
  }

  if (species.emissiveColor && (n.includes('light') || n.includes('glow') || n.includes('lure'))) {
    mat.emissive = new THREE.Color(species.emissiveColor);
    mat.emissiveIntensity = 1.65;
  } else if (!species.modelPattern) {
    mat.emissive = mat.color.clone().multiplyScalar(0.08);
    mat.emissiveIntensity = 1.0;
  }

  mat.envMapIntensity = isMobileDevice ? 0.9 : 1.2;
  mat.side = isMobileDevice ? THREE.FrontSide : THREE.DoubleSide;
  mat.needsUpdate = true;
}

export function loadFishTemplate(modelFile: string): Promise<LoadedFishTemplate> {
  if (modelFile.startsWith('procedural:')) {
    return Promise.resolve({
      gltf: null,
      procedural: true,
      normScale: 1,
      centerOffset: new THREE.Vector3(),
    });
  }
  const resolvedUrl = assetUrl(modelFile);
  let promise = templateCache.get(resolvedUrl);
  if (!promise) {
    promise = new Promise<LoadedFishTemplate>((resolve, reject) => {
      loader.load(
        resolvedUrl,
        (gltf) => {
          // Smooth all mesh normals once on template load so every instance is silky smooth!
          const smoothed = new Set<THREE.BufferGeometry>();
          gltf.scene.traverse((obj) => {
            if ((obj as THREE.Mesh).isMesh) {
              const mesh = obj as THREE.Mesh;
              if (mesh.geometry && !smoothed.has(mesh.geometry)) {
                smoothed.add(mesh.geometry);
                smoothGeometryNormals(mesh.geometry);
              }
            }
          });

          gltf.scene.updateMatrixWorld(true);
          const box = new THREE.Box3().setFromObject(gltf.scene);
          const size = new THREE.Vector3();
          const center = new THREE.Vector3();
          box.getSize(size);
          box.getCenter(center);
          const maxDim = Math.max(0.001, size.x, size.y, size.z);
          resolve({
            gltf,
            normScale: 1.0 / maxDim,
            centerOffset: center.negate(),
          });
        },
        undefined,
        (err) => {
          templateCache.delete(resolvedUrl);
          reject(err);
        }
      );
    });
    templateCache.set(resolvedUrl, promise);
  }
  return promise;
}

export function buildFishRig(
  tpl: LoadedFishTemplate,
  species: FishSpecies,
  worldScale: number,
  castShadow: boolean
): FishRigInstance {
  if (tpl.procedural || !tpl.gltf) {
    const proc = buildProceduralApexRig(species, worldScale, castShadow);
    return {
      root: proc.root,
      inner: proc.inner,
      mixer: null,
      customUpdate: proc.update,
      actions: {},
      currentAction: null,
    };
  }

  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const cloned = SkeletonUtils.clone(tpl.gltf.scene) as THREE.Object3D;

  cloned.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const mesh = obj as THREE.Mesh;
      mesh.castShadow = castShadow;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      if (Array.isArray(mesh.material)) {
        mesh.material = mesh.material.map((m) => {
          const c = m.clone();
          if ((c as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
            boostMaterialColor(c as THREE.MeshStandardMaterial, species);
          }
          return c;
        });
      } else if (mesh.material) {
        const c = mesh.material.clone();
        if ((c as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          boostMaterialColor(c as THREE.MeshStandardMaterial, species);
        }
        mesh.material = c;
      }
    }
  });

  const s = tpl.normScale * worldScale;
  cloned.scale.setScalar(s);
  cloned.position.copy(tpl.centerOffset).multiplyScalar(s);
  if (species.modelForwardYaw) {
    inner.rotation.y = species.modelForwardYaw;
  }
  inner.add(cloned);

  let mixer: THREE.AnimationMixer | null = null;
  const actions: FishRigInstance['actions'] = {};
  const clips = tpl.gltf.animations || [];

  if (clips.length > 0) {
    mixer = new THREE.AnimationMixer(cloned);
    const findClip = (keys: string[]) =>
      clips.find((c) => keys.some((k) => c.name.toLowerCase().includes(k)));

    const normalClip = findClip(['swimming_normal', 'swim', 'idle']) ?? clips[0];
    const fastClip = findClip(['swimming_fast', 'swimming_impulse']) ?? normalClip;
    const attackClip = findClip(['attack']);
    const deathClip = findClip(['death']);

    if (normalClip) {
      actions.normal = mixer.clipAction(normalClip);
      actions.normal.setLoop(THREE.LoopRepeat, Infinity);
    }
    if (fastClip) {
      actions.fast = mixer.clipAction(fastClip);
      actions.fast.setLoop(THREE.LoopRepeat, Infinity);
      if (fastClip === normalClip) actions.fast.timeScale = 1.6;
    }
    if (attackClip) {
      actions.attack = mixer.clipAction(attackClip);
      actions.attack.setLoop(THREE.LoopOnce, 1);
      actions.attack.clampWhenFinished = false;
    }
    if (deathClip) {
      actions.death = mixer.clipAction(deathClip);
      actions.death.setLoop(THREE.LoopOnce, 1);
      actions.death.clampWhenFinished = true;
    }

    if (actions.normal) {
      actions.normal.play();
      actions.normal.time = Math.random() * normalClip.duration;
    }
  }

  return {
    root,
    inner,
    mixer,
    actions,
    currentAction: actions.normal ?? null,
  };
}

/**
 * Applies a realistic half-eaten / lifeless carcass look to a dead fish rig.
 */
export function styleRigAsCarcass(rig: FishRigInstance, cause: 'shark' | 'starvation'): void {
  rig.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) {
      const m = obj as THREE.Mesh;
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      mats.forEach((mat) => {
        if ((mat as THREE.MeshStandardMaterial).isMeshStandardMaterial) {
          const sm = mat as THREE.MeshStandardMaterial;
          const hsl = { h: 0, s: 0, l: 0 };
          sm.color.getHSL(hsl);
          sm.color.setHSL(hsl.h, hsl.s * 0.28, Math.max(0.32, hsl.l * 0.78));
          sm.emissive = new THREE.Color(cause === 'shark' ? '#7f1d1d' : '#1e293b');
          sm.emissiveIntensity = cause === 'shark' ? 0.35 : 0.12;
          sm.roughness = 0.85;
          sm.metalness = 0.0;
          sm.needsUpdate = true;
        }
      });
    }
  });

  if (cause === 'shark') {
    // Visual half-eaten bite chunk missing effect + subtle dark crimson bite sphere
    rig.inner.scale.set(0.95, 0.88, 0.74);
    const biteMark = new THREE.Mesh(
      new THREE.SphereGeometry(0.42, 12, 10),
      new THREE.MeshStandardMaterial({
        color: '#991b1b',
        roughness: 0.72,
        emissive: '#450a0a',
        emissiveIntensity: 0.4,
      })
    );
    biteMark.position.set(0.08, 0.06, -0.35);
    biteMark.scale.set(0.75, 0.9, 0.85);
    rig.root.add(biteMark);
  }
  playRigAction(rig, 'death');
  rig.mixer?.update(0.9);
}

export function playRigAction(
  rig: FishRigInstance,
  mode: 'normal' | 'fast' | 'attack' | 'death'
): void {
  const next = rig.actions[mode] ?? rig.actions.normal;
  if (!next || next === rig.currentAction) return;
  const prev = rig.currentAction;
  next.reset();
  if (mode === 'attack') {
    next.setEffectiveTimeScale(1.45);
    next.fadeIn(0.08).play();
  } else if (mode === 'death') {
    next.fadeIn(0.18).play();
  } else {
    next.fadeIn(0.22).play();
  }
  if (prev) prev.fadeOut(mode === 'attack' ? 0.08 : 0.22);
  rig.currentAction = next;
}

// --- Shared single-context offscreen WebGL thumbnail generator ---
let thumbRenderer: THREE.WebGLRenderer | null = null;
let thumbScene: THREE.Scene | null = null;
let thumbCam: THREE.PerspectiveCamera | null = null;
let thumbQueueRunning = false;
const thumbQueue: FishSpecies[] = [];
const queuedIds = new Set<string>();

function ensureThumbStudio() {
  if (thumbRenderer) return;
  const tw = isMobileDevice ? 144 : 192;
  const th = isMobileDevice ? 96 : 128;
  thumbRenderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isMobileDevice,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  thumbRenderer.setSize(tw, th);
  thumbRenderer.setPixelRatio(1);
  thumbRenderer.outputColorSpace = THREE.SRGBColorSpace;
  thumbRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  thumbRenderer.toneMappingExposure = 1.15;
  thumbRenderer.setClearColor(0x000000, 0);

  thumbScene = new THREE.Scene();
  if (!isMobileDevice) {
    const pmrem = new THREE.PMREMGenerator(thumbRenderer);
    thumbScene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();
  }

  thumbScene.add(new THREE.HemisphereLight(0xbbeeff, 0x0e3b4e, isMobileDevice ? 1.65 : 1.25));
  const key = new THREE.DirectionalLight(0xfff7e6, isMobileDevice ? 2.4 : 2.1);
  key.position.set(3.2, 2.2, 1.6);
  thumbScene.add(key);
  const rim = new THREE.DirectionalLight(0x67e8f9, 0.95);
  rim.position.set(-2.5, 1.0, -2.0);
  thumbScene.add(rim);

  thumbCam = new THREE.PerspectiveCamera(32, tw / th, 0.1, 20);
  thumbCam.position.set(2.15, 0.2, 0.25);
  thumbCam.lookAt(0, 0, 0);
}

async function processThumbQueue() {
  if (thumbQueueRunning) return;
  thumbQueueRunning = true;
  while (thumbQueue.length > 0) {
    const sp = thumbQueue.shift()!;
    queuedIds.delete(sp.id);
    if (thumbnailCache.has(sp.id)) continue;
    try {
      ensureThumbStudio();
      const tpl = await loadFishTemplate(sp.modelFile);
      const rig = buildFishRig(tpl, sp, 1.26, false);
      if (rig.mixer && rig.actions.normal) {
        rig.actions.normal.time = 0.25;
        rig.mixer.update(0.01);
      }

    if (rig.customUpdate) {
      rig.customUpdate(0.18, 1);
    }

    if (sp.id === 'manta_ray' || sp.id === 'spotted_eagle_ray') {
      thumbCam!.position.set(1.75, 1.05, 1.25);
      thumbCam!.lookAt(0, 0, 0);
      rig.root.rotation.set(0.12, 0.35, -0.08);
    } else if (sp.id === 'moon_jellyfish') {
      thumbCam!.position.set(2.05, -0.1, 0.42);
      thumbCam!.lookAt(0, -0.12, 0);
      rig.root.rotation.set(0.08, 0.2, 0);
    } else if (sp.modelFile.startsWith('procedural:')) {
      thumbCam!.position.set(2.15, 0.25, 0.45);
      thumbCam!.lookAt(0, 0, 0);
      rig.root.rotation.set(0, 0.28, 0);
    } else {
      thumbCam!.position.set(2.15, 0.2, 0.28);
      thumbCam!.lookAt(0, 0, 0);
      rig.root.rotation.set(0, 0.1, 0);
    }

    thumbScene!.add(rig.root);
    thumbRenderer!.render(thumbScene!, thumbCam!);
    const dataUrl = thumbRenderer!.domElement.toDataURL('image/png');
    thumbScene!.remove(rig.root);

    rig.root.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        const m = obj as THREE.Mesh;
        if (Array.isArray(m.material)) m.material.forEach((x) => x.dispose());
        else m.material?.dispose();
      }
    });

    thumbnailCache.set(sp.id, dataUrl);
    const subs = thumbnailListeners.get(sp.id);
    if (subs) {
      subs.forEach((cb) => cb(dataUrl));
      thumbnailListeners.delete(sp.id);
    }
    } catch {
      // ignore failed thumbnail gracefully
    }
    await new Promise((r) => window.setTimeout(r, isMobileDevice ? 28 : 10));
  }
  thumbQueueRunning = false;
}

export function getCachedFishThumbnail(speciesId: string): string | null {
  return thumbnailCache.get(speciesId) ?? null;
}

export function subscribeFishThumbnail(
  species: FishSpecies,
  cb: (url: string) => void
): () => void {
  const existing = thumbnailCache.get(species.id);
  if (existing) {
    cb(existing);
    return () => {};
  }
  let set = thumbnailListeners.get(species.id);
  if (!set) {
    set = new Set();
    thumbnailListeners.set(species.id, set);
  }
  set.add(cb);

  if (!queuedIds.has(species.id)) {
    queuedIds.add(species.id);
    thumbQueue.push(species);
    void processThumbQueue();
  }

  return () => {
    thumbnailListeners.get(species.id)?.delete(cb);
  };
}
