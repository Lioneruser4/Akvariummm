import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import { assetUrl } from './paths';
import { buildProceduralApexRig } from './proceduralSharks3d';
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
  const isLight = n.includes('light') || n.includes('belly') || n.includes('white') || n.includes('bottom');
  const isDark = n.includes('dark') || n.includes('stripe') || n.includes('spot');
  const isFin = n.includes('fin');
  const isTeeth = n.includes('teeth') || n.includes('tooth');
  const isGlow = n.includes('glow') || n.includes('lure');

  mat.flatShading = false;

  if (isEye) {
    mat.map = null;
    mat.color.set('#090d14');
    mat.roughness = 0.04;
    mat.metalness = 0.25;
    mat.envMapIntensity = 2.4;
    mat.emissive.set('#000000');
    mat.needsUpdate = true;
    return;
  }

  if (isTeeth) {
    mat.map = null;
    mat.color.set('#f8fafc');
    mat.roughness = 0.28;
    mat.metalness = 0.05;
    mat.needsUpdate = true;
    return;
  }

  // Never smear 2D canvas stripes across UV-less Quaternius fish slots!
  // Crisp, vivid, high-contrast per-slot coloring produces razor-sharp aquarium fish!
  const pCol = new THREE.Color(species.primaryColor);
  const sCol = new THREE.Color(species.secondaryColor);

  let customEnvMap = 0;
  if (species.modelPattern === 'gold_metallic') {
    mat.map = null;
    mat.color.set(isLight ? '#fef9c3' : isDark ? '#b45309' : '#facc15');
    mat.metalness = 0.88;
    mat.roughness = 0.16;
    mat.emissive.set('#78350f');
    mat.emissiveIntensity = 0.22;
    customEnvMap = 2.0;
  } else if (species.modelPattern === 'tiger') {
    mat.map = null;
    mat.color.set(isLight ? '#f4efe6' : isDark ? '#291f14' : '#8d7252');
    mat.metalness = 0.12;
    mat.roughness = 0.22;
  } else if (species.modelPattern === 'mako') {
    mat.map = null;
    mat.color.set(isLight ? '#f8fafc' : isDark ? '#0f2d5e' : '#0284c7');
    mat.metalness = 0.28;
    mat.roughness = 0.16;
  } else if (species.modelPattern === 'megalodon') {
    mat.map = null;
    mat.color.set(isLight ? '#e2e8f0' : isDark ? '#0f172a' : '#3b4f66');
    mat.metalness = 0.2;
    mat.roughness = 0.26;
    mat.emissive.set('#0c4a6e');
    mat.emissiveIntensity = 0.12;
  } else if (species.modelPattern === 'blacktip_shark') {
    mat.map = null;
    mat.color.set(isLight ? '#f8fafc' : isDark || isFin ? '#111827' : '#8d8676');
    mat.metalness = 0.14;
    mat.roughness = 0.22;
  } else if (species.modelPattern === 'black_clown') {
    mat.map = null;
    mat.color.set(isLight ? '#ffffff' : isFin ? '#f97316' : '#111827');
    mat.metalness = 0.12;
    mat.roughness = 0.16;
  } else if (species.modelPattern === 'flame_angel') {
    mat.map = null;
    mat.color.set(isDark ? '#1e3a8a' : isFin ? '#2563eb' : isLight ? '#fde047' : '#ff5a1f');
    mat.metalness = 0.18;
    mat.roughness = 0.16;
  } else if (species.modelPattern === 'kohaku_koi') {
    mat.map = null;
    mat.color.set(isDark ? '#dc2626' : isFin ? '#fff7ed' : isLight ? '#ffffff' : '#ef4444');
    mat.metalness = 0.1;
    mat.roughness = 0.18;
  } else if (species.modelPattern === 'ruby_betta') {
    mat.map = null;
    mat.color.set(isFin ? '#e11d48' : isDark ? '#3b0764' : isLight ? '#60a5fa' : '#dc2626');
    mat.metalness = 0.42;
    mat.roughness = 0.14;
    mat.emissive.set('#881337');
    mat.emissiveIntensity = 0.16;
  } else if (species.modelPattern === 'regal_butterfly') {
    mat.map = null;
    mat.color.set(isDark ? '#1e3a8a' : isLight ? '#ffffff' : isFin ? '#f59e0b' : '#facc15');
    mat.metalness = 0.16;
    mat.roughness = 0.18;
  } else if (species.modelPattern === 'blue_marlin') {
    mat.map = null;
    mat.color.set(isLight ? '#f1f5f9' : isDark ? '#172554' : isFin ? '#0284c7' : '#2563eb');
    mat.metalness = 0.42;
    mat.roughness = 0.14;
  } else if (species.modelPattern === 'chrome_mirror') {
    mat.map = null;
    mat.color.set(isLight ? '#ffffff' : isDark ? '#64748b' : isFin ? '#bae6fd' : '#e2e8f0');
    mat.metalness = 0.96;
    mat.roughness = 0.06;
    mat.emissive.set('#0284c7');
    mat.emissiveIntensity = isFin ? 0.28 : 0.12;
    customEnvMap = 2.4;
  } else if (species.modelPattern === 'iridescent_pearl') {
    mat.map = null;
    mat.color.set(isLight ? '#f8fafc' : isDark ? '#a855f7' : isFin ? '#f472b6' : '#7dd3fc');
    mat.metalness = 0.8;
    mat.roughness = 0.08;
    mat.emissive.set(isDark ? '#7e22ce' : isFin ? '#db2777' : '#06b6d4');
    mat.emissiveIntensity = 0.3;
    customEnvMap = 2.25;
  } else if (species.modelPattern === 'neon_aurora') {
    mat.map = null;
    mat.color.set(isLight ? '#e0faff' : isDark ? '#7e22ce' : isFin ? '#c084fc' : '#22d3ee');
    mat.metalness = 0.72;
    mat.roughness = 0.09;
    mat.emissive.set(isFin || isDark ? '#a855f7' : '#06b6d4');
    mat.emissiveIntensity = isFin ? 1.1 : 0.62;
    customEnvMap = 2.4;
  } else if (species.modelPattern === 'solar_phoenix') {
    mat.map = null;
    mat.color.set(isLight ? '#fef9c3' : isDark ? '#c2410c' : isFin ? '#fb923c' : '#facc15');
    mat.metalness = 0.82;
    mat.roughness = 0.1;
    mat.emissive.set(isFin ? '#f97316' : '#eab308');
    mat.emissiveIntensity = isFin ? 1.15 : 0.58;
    customEnvMap = 2.35;
  } else if (species.modelPattern === 'celestial_diamond') {
    mat.map = null;
    mat.color.set(isLight ? '#ffffff' : isDark ? '#9333ea' : isFin ? '#e879f9' : '#e0f2fe');
    mat.metalness = 0.88;
    mat.roughness = 0.06;
    mat.emissive.set(isFin ? '#d946ef' : '#38bdf8');
    mat.emissiveIntensity = isFin ? 1.25 : 0.55;
    customEnvMap = 2.5;
  } else if (species.modelPattern === 'crimson_inferno') {
    mat.map = null;
    mat.color.set(isLight ? '#fed7aa' : isDark ? '#0f172a' : isFin ? '#f97316' : '#991b1b');
    mat.metalness = 0.74;
    mat.roughness = 0.14;
    mat.emissive.set(isFin || isLight ? '#fb923c' : '#dc2626');
    mat.emissiveIntensity = isFin ? 1.25 : 0.48;
    customEnvMap = 2.15;
  } else if (species.modelPattern === 'cyber_abyss') {
    mat.map = null;
    mat.color.set(isLight ? '#bae6fd' : isDark ? '#0b1930' : isFin ? '#22d3ee' : '#1d4ed8');
    mat.metalness = 0.84;
    mat.roughness = 0.08;
    mat.emissive.set(isFin ? '#38bdf8' : '#4f46e5');
    mat.emissiveIntensity = isFin ? 1.2 : 0.6;
    customEnvMap = 2.45;
  } else {
    // Preserve native GLB material colors, enriched with vivid aquarium clarity & wet sheen!
    const hsl = { h: 0, s: 0, l: 0 };
    mat.color.getHSL(hsl);
    if (hsl.l > 0.02 && hsl.l < 0.78) {
      mat.color.setHSL(hsl.h, Math.min(0.98, hsl.s * 1.32), Math.min(0.72, hsl.l * 1.48));
    }
    if (species.modelTint) {
      mat.color.lerp(new THREE.Color(species.modelTint), 0.55);
    } else if (isFin && species.secondaryColor) {
      mat.color.lerp(sCol, 0.25);
    } else if (!isLight && !isDark && hsl.s < 0.05) {
      mat.color.lerp(pCol, 0.35);
    }
    mat.metalness = 0.18;
    mat.roughness = 0.16;
  }

  if (species.emissiveColor && (isGlow || (isLight && !customEnvMap))) {
    mat.emissive.set(species.emissiveColor);
    mat.emissiveIntensity = isGlow ? 1.85 : 0.45;
  } else if (!species.modelPattern) {
    mat.emissive = mat.color.clone().multiplyScalar(0.11);
    mat.emissiveIntensity = 1.0;
  }

  mat.envMapIntensity = customEnvMap > 0 ? customEnvMap : isMobileDevice ? 1.2 : 1.5;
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
export function styleRigAsCarcass(rig: FishRigInstance, cause: 'shark' | 'starvation' | 'fight'): void {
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
          sm.emissive = new THREE.Color(
            cause === 'shark' ? '#7f1d1d' : cause === 'fight' ? '#881337' : '#1e293b'
          );
          sm.emissiveIntensity = cause === 'shark' ? 0.35 : cause === 'fight' ? 0.22 : 0.12;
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
