import * as THREE from 'three';
import { GLTF, GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { assetUrl } from './paths';
import { DecorDefinition } from './types';

const loader = new GLTFLoader();
const glbCache = new Map<string, Promise<GLTF>>();
const isMobileDevice =
  typeof navigator !== 'undefined' &&
  (/Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    (typeof window !== 'undefined' && window.innerWidth <= 900));

function loadDecorGlb(file: string): Promise<GLTF> {
  const url = assetUrl(file);
  let p = glbCache.get(url);
  if (!p) {
    p = new Promise<GLTF>((resolve, reject) => {
      loader.load(url, resolve, undefined, reject);
    });
    glbCache.set(url, p);
  }
  return p;
}

export interface DecorInstance {
  group: THREE.Group;
  update?: (elapsed: number) => void;
}

function createCarMesh(isLit: boolean): THREE.Group {
  const g = new THREE.Group();
  const bodyColor = isLit ? '#0284c7' : '#64748b';
  const bodyMat = new THREE.MeshStandardMaterial({
    color: bodyColor,
    roughness: isLit ? 0.22 : 0.72,
    metalness: isLit ? 0.7 : 0.25,
  });
  const cabinMat = new THREE.MeshStandardMaterial({
    color: isLit ? '#bae6fd' : '#334155',
    roughness: 0.15,
    metalness: 0.3,
    transparent: true,
    opacity: isLit ? 0.78 : 0.85,
  });
  const wheelMat = new THREE.MeshStandardMaterial({ color: '#18181b', roughness: 0.9 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: '#e2e8f0', metalness: 0.88, roughness: 0.2 });

  // Lower chassis
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.85, 2.0), bodyMat);
  base.position.y = 0.72;
  g.add(base);

  // Sporty sloped cabin
  const cabin = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.72, 1.72), cabinMat);
  cabin.position.set(-0.25, 1.42, 0);
  g.add(cabin);

  // Roof cap
  const roof = new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.16, 1.65), bodyMat);
  roof.position.set(-0.25, 1.8, 0);
  g.add(roof);

  // Spoiler on lit sports car
  if (isLit) {
    const sp = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.1, 1.9), bodyMat);
    sp.position.set(-1.92, 1.42, 0);
    g.add(sp);
    const st1 = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.35, 0.12), chromeMat);
    st1.position.set(-1.88, 1.24, 0.65);
    const st2 = st1.clone();
    st2.position.z = -0.65;
    g.add(st1, st2);
  }

  // Wheels
  const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.34, 16);
  wheelGeo.rotateX(Math.PI / 2);
  const wheelPositions: [number, number][] = [
    [-1.28, 1.02],
    [-1.28, -1.02],
    [1.28, 1.02],
    [1.28, -1.02],
  ];
  for (const [wx, wz] of wheelPositions) {
    const w = new THREE.Mesh(wheelGeo, wheelMat);
    w.position.set(wx, 0.45, wz);
    g.add(w);
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(0.22, 0.22, 0.36, 10).rotateX(Math.PI / 2),
      chromeMat
    );
    rim.position.set(wx, 0.45, wz);
    g.add(rim);
  }

  // Headlights & glowing underwater beams on illuminated car!
  const hlMat = new THREE.MeshStandardMaterial({
    color: isLit ? '#fef9c3' : '#94a3b8',
    emissive: isLit ? '#fde047' : '#000000',
    emissiveIntensity: isLit ? 2.4 : 0,
  });
  for (const hz of [-0.62, 0.62]) {
    const hl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.26, 0.42), hlMat);
    hl.position.set(2.12, 0.82, hz);
    g.add(hl);
    if (isLit) {
      const cone = new THREE.Mesh(
        new THREE.ConeGeometry(0.95, 3.6, 12, 1, true),
        new THREE.MeshBasicMaterial({
          color: '#fef08a',
          transparent: true,
          opacity: 0.16,
          side: THREE.DoubleSide,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
        })
      );
      cone.rotation.z = Math.PI / 2;
      cone.position.set(3.9, 0.72, hz);
      g.add(cone);
    }
  }

  // Neon underglow + taillights for lit car
  if (isLit) {
    const tailMat = new THREE.MeshStandardMaterial({
      color: '#f87171',
      emissive: '#ef4444',
      emissiveIntensity: 2.1,
    });
    const tail = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.2, 1.45), tailMat);
    tail.position.set(-2.12, 0.85, 0);
    g.add(tail);

    const glowPad = new THREE.Mesh(
      new THREE.PlaneGeometry(4.4, 2.2),
      new THREE.MeshBasicMaterial({
        color: '#22d3ee',
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      })
    );
    glowPad.rotation.x = -Math.PI / 2;
    glowPad.position.y = 0.08;
    g.add(glowPad);
  }

  g.rotation.z = 0.04;
  return g;
}

function createLitVilla(): THREE.Group {
  const g = new THREE.Group();
  const wallMat = new THREE.MeshStandardMaterial({ color: '#f1e7d5', roughness: 0.72 });
  const roofMat = new THREE.MeshStandardMaterial({ color: '#c2410c', roughness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: '#78350f', roughness: 0.8 });
  const glowWinMat = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 2.2,
    roughness: 0.2,
  });

  // Main two-story cozy underwater villa
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.6, 3.2), wallMat);
  base.position.y = 1.8;
  g.add(base);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(3.8, 2.1, 4), roofMat);
  roof.rotation.y = Math.PI / 4;
  roof.position.y = 4.6;
  g.add(roof);

  // Glowing front windows
  const winPositions: [number, number][] = [
    [-1.4, 2.4],
    [1.4, 2.4],
    [-1.4, 1.1],
    [1.4, 1.1],
  ];
  for (const [wx, wy] of winPositions) {
    const win = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.82, 0.14), glowWinMat);
    win.position.set(wx, wy, 1.62);
    g.add(win);
  }

  // Warm glowing doorway
  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.45, 0.16), woodMat);
  door.position.set(0, 0.72, 1.61);
  g.add(door);
  const porchLantern = new THREE.Mesh(new THREE.SphereGeometry(0.2, 10, 10), glowWinMat);
  porchLantern.position.set(0, 1.85, 1.85);
  g.add(porchLantern);

  if (!isMobileDevice) {
    const point = new THREE.PointLight('#fbbf24', 18, 12, 2);
    point.position.set(0, 2.5, 2.4);
    g.add(point);
  }

  return g;
}

function createTreasureChestLit(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: '#5c3a21', roughness: 0.85 });
  const gold = new THREE.MeshStandardMaterial({ color: '#d49d24', roughness: 0.26, metalness: 0.9 });
  const glow = new THREE.MeshStandardMaterial({
    color: '#fef08a',
    emissive: '#f59e0b',
    emissiveIntensity: 2.0,
  });

  const base = new THREE.Mesh(new THREE.BoxGeometry(3.0, 1.4, 1.9), wood);
  base.position.y = 0.7;
  g.add(base);

  [-1.2, 0, 1.2].forEach((bx) => {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.22, 1.46, 1.98), gold);
    band.position.set(bx, 0.72, 0);
    g.add(band);
  });

  const coins = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.42, 1.45), glow);
  coins.position.y = 1.4;
  g.add(coins);

  const lidPivot = new THREE.Group();
  lidPivot.position.set(0, 1.4, -0.95);
  lidPivot.rotation.x = -0.62;
  const lidGeo = new THREE.CylinderGeometry(0.95, 0.95, 3.04, 16, 1, false, 0, Math.PI);
  lidGeo.rotateZ(Math.PI / 2);
  const lid = new THREE.Mesh(lidGeo, wood);
  lid.position.set(0, 0, 0.95);
  lidPivot.add(lid);
  const lock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.48, 0.2), gold);
  lock.position.set(0, 0.1, 1.9);
  lidPivot.add(lock);
  g.add(lidPivot);

  if (!isMobileDevice) {
    const light = new THREE.PointLight('#f59e0b', 14, 9, 2);
    light.position.set(0, 2.2, 0.5);
    g.add(light);
  }

  return g;
}

function createLighthouseLit(): DecorInstance {
  const g = new THREE.Group();
  const whiteMat = new THREE.MeshStandardMaterial({ color: '#f8fafc', roughness: 0.65 });
  const redMat = new THREE.MeshStandardMaterial({ color: '#dc2626', roughness: 0.6 });
  const darkMat = new THREE.MeshStandardMaterial({ color: '#1e293b', roughness: 0.5 });
  const lampMat = new THREE.MeshStandardMaterial({
    color: '#fef9c3',
    emissive: '#f5b727',
    emissiveIntensity: 3.0,
  });

  // Striped tapered tower
  for (let i = 0; i < 4; i++) {
    const rBot = 1.55 - i * 0.16;
    const rTop = 1.55 - (i + 1) * 0.16;
    const seg = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, 1.65, 18), i % 2 === 0 ? whiteMat : redMat);
    seg.position.y = 0.82 + i * 1.65;
    g.add(seg);
  }

  const balcony = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.12, 0.25, 18), darkMat);
  balcony.position.y = 6.7;
  g.add(balcony);

  const lantern = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 1.1, 16), lampMat);
  lantern.position.y = 7.35;
  g.add(lantern);

  const cap = new THREE.Mesh(new THREE.ConeGeometry(0.96, 1.0, 16), redMat);
  cap.position.y = 8.4;
  g.add(cap);

  // Rotating golden beam!
  const beamPivot = new THREE.Group();
  beamPivot.position.y = 7.35;
  const beamMat = new THREE.MeshBasicMaterial({
    color: '#fde047',
    transparent: true,
    opacity: 0.2,
    side: THREE.DoubleSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const cone1 = new THREE.Mesh(new THREE.ConeGeometry(1.9, 10, 16, 1, true), beamMat);
  cone1.rotation.z = Math.PI / 2;
  cone1.position.x = 5.2;
  const cone2 = cone1.clone();
  cone2.rotation.z = -Math.PI / 2;
  cone2.position.x = -5.2;
  beamPivot.add(cone1, cone2);
  g.add(beamPivot);

  const light = new THREE.PointLight('#fde047', 22, 16, 2);
  light.position.set(0, 7.4, 0.8);
  g.add(light);

  return {
    group: g,
    update(elapsed: number) {
      beamPivot.rotation.y = elapsed * 0.85;
    },
  };
}

export function buildDecorInstance(def: DecorDefinition): DecorInstance {
  const root = new THREE.Group();
  root.position.set(def.defaultX, 0.05, def.defaultZ);
  root.scale.setScalar(def.scale);

  if (def.kind === 'car_plain') {
    root.add(createCarMesh(false));
    return { group: root };
  }
  if (def.kind === 'car_lit') {
    root.add(createCarMesh(true));
    return { group: root };
  }
  if (def.kind === 'house_lit') {
    root.add(createLitVilla());
    return { group: root };
  }
  if (def.kind === 'chest_lit') {
    root.add(createTreasureChestLit());
    return { group: root };
  }
  if (def.kind === 'lighthouse_lit') {
    const inst = createLighthouseLit();
    root.add(inst.group);
    return { group: root, update: inst.update };
  }

  // GLB-backed real CC0 props (house, castle bell tower, ships, boat, streetlight)
  if (def.modelFile) {
    loadDecorGlb(def.modelFile)
      .then((gltf) => {
        const clone = gltf.scene.clone(true);
        const box = new THREE.Box3().setFromObject(clone);
        const size = new THREE.Vector3();
        const center = new THREE.Vector3();
        box.getSize(size);
        box.getCenter(center);

        const targetH =
          def.kind === 'castle_lit'
            ? 8.5
            : def.kind === 'sail_ship'
            ? 6.4
            : def.kind === 'streetlight_lit'
            ? 6.2
            : def.kind === 'house_plain'
            ? 5.0
            : def.kind === 'viking_boat'
            ? 3.8
            : 2.2;

        const scaleFactor = targetH / Math.max(0.01, size.y);
        clone.scale.setScalar(scaleFactor);
        clone.position.set(
          -center.x * scaleFactor,
          -box.min.y * scaleFactor,
          -center.z * scaleFactor
        );
        root.add(clone);

        // Add warm underwater lights onto lit GLB props!
        if (def.kind === 'streetlight_lit') {
          const bulb = new THREE.Mesh(
            new THREE.SphereGeometry(0.42, 12, 10),
            new THREE.MeshBasicMaterial({ color: '#fef9c3' })
          );
          bulb.position.set(0.6, targetH - 0.5, 0);
          root.add(bulb);
          const p = new THREE.PointLight('#fde047', 22, 14, 2);
          p.position.copy(bulb.position);
          root.add(p);
        } else if (def.kind === 'castle_lit') {
          const lantern = new THREE.Mesh(
            new THREE.SphereGeometry(0.45, 12, 10),
            new THREE.MeshBasicMaterial({ color: '#e9d5ff' })
          );
          lantern.position.set(0, targetH * 0.72, 1.4);
          root.add(lantern);
          const p = new THREE.PointLight('#c084fc', 24, 15, 2);
          p.position.copy(lantern.position);
          root.add(p);
        }
      })
      .catch(() => {
        // graceful fallback
      });
  }

  return { group: root };
}

// --- Shared single-context offscreen 3D thumbnail generator for ALL decorations ---
const decorThumbCache = new Map<string, string>();
const decorThumbListeners = new Map<string, Set<(url: string) => void>>();
const decorThumbQueue: DecorDefinition[] = [];
const decorQueuedIds = new Set<string>();
let decorThumbRunning = false;
let decorRenderer: THREE.WebGLRenderer | null = null;
let decorScene: THREE.Scene | null = null;
let decorCam: THREE.PerspectiveCamera | null = null;

function ensureDecorThumbStudio() {
  if (decorRenderer) return;
  const dw = isMobileDevice ? 144 : 192;
  const dh = isMobileDevice ? 96 : 128;
  decorRenderer = new THREE.WebGLRenderer({
    alpha: true,
    antialias: !isMobileDevice,
    preserveDrawingBuffer: true,
    powerPreference: 'low-power',
  });
  decorRenderer.setSize(dw, dh);
  decorRenderer.setPixelRatio(1);
  decorRenderer.outputColorSpace = THREE.SRGBColorSpace;
  decorRenderer.toneMapping = THREE.ACESFilmicToneMapping;
  decorRenderer.toneMappingExposure = 1.45;
  decorRenderer.setClearColor(0x000000, 0);

  decorScene = new THREE.Scene();
  decorScene.add(new THREE.HemisphereLight('#e0faff', '#235e78', 1.85));
  const key = new THREE.DirectionalLight('#fff8e6', 2.4);
  key.position.set(5, 7, 6);
  decorScene.add(key);
  const front = new THREE.DirectionalLight('#bae6fd', 1.35);
  front.position.set(-2, 2, 7);
  decorScene.add(front);
  const rim = new THREE.DirectionalLight('#67e8f9', 1.0);
  rim.position.set(-5, 3, -4);
  decorScene.add(rim);

  decorCam = new THREE.PerspectiveCamera(34, dw / dh, 0.1, 60);
}

async function buildDecorPreviewGroup(def: DecorDefinition): Promise<THREE.Group> {
  const wrapper = new THREE.Group();
  let model: THREE.Object3D;

  if (def.kind === 'car_plain') {
    model = createCarMesh(false);
  } else if (def.kind === 'car_lit') {
    model = createCarMesh(true);
  } else if (def.kind === 'house_lit') {
    model = createLitVilla();
  } else if (def.kind === 'chest_lit') {
    model = createTreasureChestLit();
  } else if (def.kind === 'lighthouse_lit') {
    model = createLighthouseLit().group;
  } else if (def.modelFile) {
    const gltf = await loadDecorGlb(def.modelFile);
    model = gltf.scene.clone(true);
  } else {
    model = createTreasureChestLit();
  }

  // Strip PointLights for crisp clean studio thumbnail without blowing out tiny subjects
  model.traverse((obj) => {
    if ((obj as THREE.Light).isLight) {
      obj.visible = false;
    }
  });

  // Normalize & center model into a uniform cube for crisp framing
  const box = new THREE.Box3().setFromObject(model);
  const size = new THREE.Vector3();
  const center = new THREE.Vector3();
  box.getSize(size);
  box.getCenter(center);
  const maxDim = Math.max(0.01, size.x, size.y, size.z);
  const s = 2.6 / maxDim;
  model.scale.setScalar(s);
  model.position.set(-center.x * s, -center.y * s, -center.z * s);
  wrapper.add(model);

  if (def.kind === 'car_plain' || def.kind === 'car_lit') {
    wrapper.rotation.set(0.08, -0.58, 0);
  } else if (def.kind === 'lighthouse_lit' || def.kind === 'streetlight_lit' || def.kind === 'castle_lit') {
    wrapper.rotation.set(0.05, 0.35, 0);
  } else {
    wrapper.rotation.set(0.08, 0.45, 0);
  }
  return wrapper;
}

async function processDecorThumbQueue() {
  if (decorThumbRunning) return;
  decorThumbRunning = true;
  while (decorThumbQueue.length > 0) {
    const def = decorThumbQueue.shift()!;
    decorQueuedIds.delete(def.id);
    if (decorThumbCache.has(def.id)) continue;
    try {
      ensureDecorThumbStudio();
      const group = await buildDecorPreviewGroup(def);
      decorScene!.add(group);
      decorCam!.position.set(0, 0.55, 4.15);
      decorCam!.lookAt(0, 0, 0);
      decorRenderer!.render(decorScene!, decorCam!);
      const dataUrl = decorRenderer!.domElement.toDataURL('image/png');
      decorScene!.remove(group);

      decorThumbCache.set(def.id, dataUrl);
      const subs = decorThumbListeners.get(def.id);
      if (subs) {
        subs.forEach((cb) => cb(dataUrl));
        decorThumbListeners.delete(def.id);
      }
    } catch {
      // gracefully ignore thumbnail error
    }
    await new Promise((r) => window.setTimeout(r, 12));
  }
  decorThumbRunning = false;
}

export function getCachedDecorThumbnail(decorId: string): string | null {
  return decorThumbCache.get(decorId) ?? null;
}

export function subscribeDecorThumbnail(
  def: DecorDefinition,
  cb: (url: string) => void
): () => void {
  const existing = decorThumbCache.get(def.id);
  if (existing) {
    cb(existing);
    return () => {};
  }
  let set = decorThumbListeners.get(def.id);
  if (!set) {
    set = new Set();
    decorThumbListeners.set(def.id, set);
  }
  set.add(cb);

  if (!decorQueuedIds.has(def.id)) {
    decorQueuedIds.add(def.id);
    decorThumbQueue.push(def);
    void processDecorThumbQueue();
  }
  return () => {
    decorThumbListeners.get(def.id)?.delete(cb);
  };
}

