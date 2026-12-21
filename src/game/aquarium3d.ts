import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import {
  formatCoins,
  getDecorById,
  getFoodById,
  getSpeciesById,
  RARITIES,
} from './catalog';
import { buildDecorInstance, DecorInstance } from './decorBuilder3d';
import {
  buildFishRig,
  FishRigInstance,
  loadFishTemplate,
  playRigAction,
  styleRigAsCarcass,
} from './fishModels3d';
import { pickSharkTarget } from './rules';
import { GameScreenState, OwnedFish, TankCarcass, TankEgg } from './types';

export interface Aquarium3DCallbacks {
  onFishClick: (fishUid: string) => void;
  onEggClick: (eggUid: string) => void;
  onCarcassClick: (carcassUid: string) => void;
  onWaterTapFeed: (x: number, y: number, z: number) => string | null; // returns foodId actually consumed or null if empty
  onFishFedWithFood: (fishUid: string, foodId: string) => void;
  onSharkAttack: (sharkUid: string, targetUid: string) => void;
}

export interface Aquarium3DController {
  syncFish: (fishList: OwnedFish[]) => void;
  syncEggs: (eggList: TankEgg[]) => void;
  syncCarcasses: (carcassList: TankCarcass[]) => void;
  syncDecorations: (activeIds: string[]) => void;
  setScreenState: (state: GameScreenState) => void;
  setSelectedFish: (fishUid: string | null) => void;
  setTankBounds: (halfWidth: number, maxY: number) => void;
  setQualityMode: (mode: 'auto' | 'low' | 'high') => void;
  setSuspended: (suspended: boolean) => void;
  dropFoodAt: (foodId: string, x?: number, y?: number) => void;
  zoomIn: () => void;
  zoomOut: () => void;
  resetCamera: () => void;
  dispose: () => void;
}

const TANK_CENTER_Y = 7.4;

const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _v3 = new THREE.Vector3();
const _proj = new THREE.Vector3();
const _quat = new THREE.Quaternion();
const _euler = new THREE.Euler();
const _mat4 = new THREE.Matrix4();
const _rayPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const _hitPoint = new THREE.Vector3();

function createSandTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;
  const base = ctx.createLinearGradient(0, 0, 512, 512);
  base.addColorStop(0, '#c8b288');
  base.addColorStop(0.5, '#b69c70');
  base.addColorStop(1, '#c3ab7e');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 512, 512);

  // Soft sunlit underwater sand ripples
  for (let i = 0; i < 28; i++) {
    const y = (i / 28) * 512;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(248, 236, 204, 0.24)' : 'rgba(72, 62, 42, 0.17)';
    ctx.lineWidth = 7 + (i % 3) * 2.8;
    ctx.beginPath();
    for (let x = 0; x <= 512; x += 8) {
      const yy =
        y +
        Math.sin((x / 512) * Math.PI * 4 + (i / 28) * Math.PI * 4) * 8 +
        Math.cos((x / 512) * Math.PI * 2 + i * 0.4) * 3.5;
      if (x === 0) ctx.moveTo(x, yy);
      else ctx.lineTo(x, yy);
    }
    ctx.stroke();
  }

  // Fine coral sand grains & tiny white shell flecks
  for (let i = 0; i < 6500; i++) {
    const x = Math.random() * 512;
    const y = Math.random() * 512;
    const pick = Math.random();
    if (pick > 0.96) {
      ctx.fillStyle = 'rgba(255, 250, 240, 0.55)';
      ctx.fillRect(x, y, 2.5, 1.8);
    } else if (pick > 0.5) {
      ctx.fillStyle = 'rgba(240, 224, 184, 0.22)';
      ctx.fillRect(x, y, 2, 2);
    } else {
      ctx.fillStyle = 'rgba(66, 52, 34, 0.2)';
      ctx.fillRect(x, y, 2, 2);
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(9, 7);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createReefRockTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#475f69';
  ctx.fillRect(0, 0, 256, 256);

  // Porous volcanic / limestone patches
  for (let i = 0; i < 420; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 4 + Math.random() * 14;
    const tone = Math.random();
    ctx.fillStyle =
      tone > 0.78
        ? 'rgba(130, 148, 128, 0.28)' // mossy olive tint
        : tone > 0.65
        ? 'rgba(176, 108, 142, 0.16)' // coralline algae pink
        : tone > 0.35
        ? 'rgba(98, 122, 130, 0.26)'
        : 'rgba(24, 38, 46, 0.32)';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Fine crevices
  ctx.strokeStyle = 'rgba(16, 28, 36, 0.38)';
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 28; i++) {
    let x = Math.random() * 256;
    let y = Math.random() * 256;
    ctx.beginPath();
    ctx.moveTo(x, y);
    for (let s = 0; s < 5; s++) {
      x += (Math.random() - 0.5) * 32;
      y += (Math.random() - 0.5) * 26;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBrainCoralTexture(baseHex: string, grooveHex: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.strokeStyle = grooveHex;
  ctx.lineWidth = 4.2;
  ctx.lineCap = 'round';
  for (let row = 0; row < 8; row++) {
    const y0 = row * 16 + 8;
    ctx.beginPath();
    for (let x = 0; x <= 256; x += 8) {
      const y = y0 + Math.sin(x * 0.09 + row * 1.8) * 5.2 + Math.cos(x * 0.04 - row) * 2.2;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createCausticsTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, 256, 256);
  // Crisp Voronoi-like sunlit ripple web rings
  for (let i = 0; i < 30; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 18 + Math.random() * 34;
    for (const ox of [-256, 0, 256]) {
      for (const oy of [-256, 0, 256]) {
        const px = x + ox;
        const py = y + oy;
        if (px + r < 0 || px - r > 256 || py + r < 0 || py - r > 256) continue;
        const g = ctx.createRadialGradient(px, py, r * 0.58, px, py, r);
        g.addColorStop(0, 'rgba(130, 240, 255, 0)');
        g.addColorStop(0.72, 'rgba(175, 250, 255, 0.24)');
        g.addColorStop(0.88, 'rgba(255, 252, 224, 0.28)');
        g.addColorStop(1, 'rgba(120, 228, 248, 0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(6, 5);
  return tex;
}

function createRayTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 96;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0, 'rgba(235, 255, 255, 0.34)');
  g.addColorStop(0.35, 'rgba(135, 238, 255, 0.16)');
  g.addColorStop(0.78, 'rgba(60, 200, 230, 0.05)');
  g.addColorStop(1, 'rgba(40, 170, 210, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 96, 256);
  const fadeX = ctx.createLinearGradient(0, 0, 96, 0);
  fadeX.addColorStop(0, 'rgba(0,0,0,0)');
  fadeX.addColorStop(0.45, 'rgba(255,255,255,1)');
  fadeX.addColorStop(0.55, 'rgba(255,255,255,1)');
  fadeX.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalCompositeOperation = 'destination-in';
  ctx.fillStyle = fadeX;
  ctx.fillRect(0, 0, 96, 256);
  return new THREE.CanvasTexture(c);
}

function createOceanBackdropDome(): THREE.Mesh {
  const geo = new THREE.SphereGeometry(115, 32, 22);
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTop: { value: new THREE.Color('#4be0eb') },
      uUpperMid: { value: new THREE.Color('#0c89b2') },
      uMid: { value: new THREE.Color('#07587e') },
      uBottom: { value: new THREE.Color('#052a45') },
    },
    vertexShader: `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: `
      uniform vec3 uTop;
      uniform vec3 uUpperMid;
      uniform vec3 uMid;
      uniform vec3 uBottom;
      varying vec3 vWorldPos;
      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = dir.y;
        float sunGlow = pow(max(dot(dir, normalize(vec3(0.2, 0.85, -0.35))), 0.0), 6.0);
        vec3 col = h >= 0.0
          ? mix(uUpperMid, uTop, smoothstep(0.0, 0.45, h))
          : mix(uUpperMid, uMid, smoothstep(0.0, -0.25, h));
        col = mix(col, uBottom, smoothstep(-0.22, -0.72, h));
        col += vec3(0.26, 0.42, 0.36) * sunGlow * 0.45;
        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
  return new THREE.Mesh(geo, mat);
}

/** Realistic curved branching staghorn coral built with TubeGeometry */
function createStaghornCoral(
  x: number,
  y: number,
  z: number,
  colorHex: string,
  tipHex: string,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  group.position.set(x, y, z);
  const bodyMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.72,
    metalness: 0.02,
    emissive: colorHex,
    emissiveIntensity: 0.06,
  });
  const tipMat = new THREE.MeshStandardMaterial({
    color: tipHex,
    roughness: 0.45,
    emissive: tipHex,
    emissiveIntensity: 0.16,
  });
  const branchCount = 5;
  for (let i = 0; i < branchCount; i++) {
    const ang = (i / branchCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.4;
    const h = (1.6 + Math.random() * 1.4) * scale;
    const spread = (0.55 + Math.random() * 0.5) * scale;
    const curve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(Math.cos(ang) * spread * 0.55, h * 0.42, Math.sin(ang) * spread * 0.55),
      new THREE.Vector3(Math.cos(ang) * spread, h, Math.sin(ang) * spread),
    ]);
    const tube = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 8, 0.12 * scale, 7, false),
      bodyMat
    );
    group.add(tube);

    const endPt = curve.getPoint(1);
    const tip = new THREE.Mesh(new THREE.SphereGeometry(0.11 * scale, 7, 7), tipMat);
    tip.position.copy(endPt);
    group.add(tip);

    // Secondary fork branch
    const midPt = curve.getPoint(0.55);
    const fAng = ang + (Math.random() > 0.5 ? 0.8 : -0.8);
    const forkCurve = new THREE.CatmullRomCurve3([
      midPt,
      new THREE.Vector3(
        midPt.x + Math.cos(fAng) * 0.35 * scale,
        midPt.y + 0.45 * scale,
        midPt.z + Math.sin(fAng) * 0.35 * scale
      ),
      new THREE.Vector3(
        midPt.x + Math.cos(fAng) * 0.55 * scale,
        midPt.y + 0.85 * scale,
        midPt.z + Math.sin(fAng) * 0.55 * scale
      ),
    ]);
    group.add(
      new THREE.Mesh(new THREE.TubeGeometry(forkCurve, 6, 0.08 * scale, 6, false), bodyMat)
    );
    const fTip = new THREE.Mesh(new THREE.SphereGeometry(0.08 * scale, 6, 6), tipMat);
    fTip.position.copy(forkCurve.getPoint(1));
    group.add(fTip);
  }
  return group;
}

/** Layered flat reef table / plate coral */
function createPlateCoral(
  x: number,
  y: number,
  z: number,
  colorHex: string,
  edgeHex: string,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const stemMat = new THREE.MeshStandardMaterial({ color: '#6b7280', roughness: 0.9 });
  const plateMat = new THREE.MeshStandardMaterial({
    color: colorHex,
    roughness: 0.62,
    emissive: colorHex,
    emissiveIntensity: 0.08,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: edgeHex,
    roughness: 0.48,
    emissive: edgeHex,
    emissiveIntensity: 0.14,
  });
  const tiers = [
    { h: 0.5 * scale, r: 1.45 * scale, ox: 0, oz: 0 },
    { h: 1.05 * scale, r: 1.05 * scale, ox: 0.45 * scale, oz: 0.2 * scale },
    { h: 1.55 * scale, r: 0.72 * scale, ox: -0.35 * scale, oz: -0.15 * scale },
  ];
  for (const tier of tiers) {
    const stem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18 * scale, 0.28 * scale, tier.h, 8),
      stemMat
    );
    stem.position.set(tier.ox, tier.h * 0.5, tier.oz);
    g.add(stem);
    const plate = new THREE.Mesh(
      new THREE.CylinderGeometry(tier.r, tier.r * 0.72, 0.16 * scale, 16),
      plateMat
    );
    plate.position.set(tier.ox, tier.h, tier.oz);
    g.add(plate);
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(tier.r * 0.98, 0.055 * scale, 6, 18),
      rimMat
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.set(tier.ox, tier.h + 0.04 * scale, tier.oz);
    g.add(rim);
  }
  return g;
}

/** Textured brain coral boulder dome */
function createBrainCoral(
  x: number,
  y: number,
  z: number,
  baseHex: string,
  grooveHex: string,
  radius = 1.05
): THREE.Mesh {
  const geo = new THREE.SphereGeometry(radius, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.6);
  const mat = new THREE.MeshStandardMaterial({
    map: createBrainCoralTexture(baseHex, grooveHex),
    roughness: 0.74,
    metalness: 0.04,
    emissive: baseHex,
    emissiveIntensity: 0.06,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y - 0.1, z);
  mesh.scale.set(1.15, 0.85, 1.0);
  return mesh;
}

/** Soft swaying sea anemone cluster with glowing rounded tips */
function createAnemoneCluster(
  x: number,
  y: number,
  z: number,
  colorHex: string,
  tipHex: string,
  scale = 1
): THREE.Group {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  const base = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5 * scale, 0.72 * scale, 0.35 * scale, 10),
    new THREE.MeshStandardMaterial({ color: '#4c1d95', roughness: 0.8 })
  );
  base.position.y = 0.16 * scale;
  g.add(base);
  const stemMat = new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.5 });
  const tipMat = new THREE.MeshStandardMaterial({
    color: tipHex,
    emissive: tipHex,
    emissiveIntensity: 0.65,
    roughness: 0.25,
  });
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const rad = (0.15 + (i % 3) * 0.14) * scale;
    const h = (0.65 + (i % 2) * 0.32) * scale;
    const tent = new THREE.Mesh(new THREE.CylinderGeometry(0.045 * scale, 0.08 * scale, h, 6), stemMat);
    tent.position.set(Math.cos(ang) * rad, 0.26 * scale + h * 0.45, Math.sin(ang) * rad);
    tent.rotation.set(Math.sin(ang) * 0.32, 0, -Math.cos(ang) * 0.32);
    g.add(tent);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.068 * scale, 6, 6), tipMat);
    bulb.position.y = h * 0.52;
    tent.add(bulb);
  }
  return g;
}

interface SimFish {
  data: OwnedFish;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  rig: FishRigInstance | null;
  rigBaseScale: number;
  currentGrowth: number;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  target: THREE.Vector3;
  wanderTimer: number;
  attackCooldown: number;
  attackAnimTimer: number;
  tagEl: HTMLDivElement;
  lastTagHtml: string;
  lastTagVisible: boolean;
}

interface EggActor {
  data: TankEgg;
  group: THREE.Group;
  ring: THREE.Mesh;
  hitMesh: THREE.Mesh;
  baseY: number;
  phase: number;
  labelEl: HTMLButtonElement;
}

interface CarcassActor {
  data: TankCarcass;
  group: THREE.Group;
  hitMesh: THREE.Mesh;
  baseY: number;
  phase: number;
  labelEl: HTMLButtonElement;
}

interface FoodPellet {
  foodId: string;
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
}

export function createAquarium3D(
  container: HTMLElement,
  callbacks: Aquarium3DCallbacks,
  initialFish: OwnedFish[],
  initialEggs: TankEgg[],
  initialCarcasses: TankCarcass[],
  initialDecorIds: string[],
  initialScreenState: GameScreenState
): Aquarium3DController {
  const isSoftwareGl = (() => {
    const gl = document.createElement('canvas').getContext('webgl2');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param));
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
  })();

  const isMobileDevice =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) ||
    window.innerWidth <= 900 ||
    ('ontouchstart' in window && navigator.maxTouchPoints > 1);

  let currentQualityMode: 'auto' | 'low' | 'high' = 'auto';
  const getTargetDpr = () => {
    if (isSoftwareGl) return 1;
    const raw = window.devicePixelRatio || 1;
    if (currentQualityMode === 'low') return Math.min(raw, 1.0);
    if (currentQualityMode === 'high') return Math.min(raw, 1.75);
    return Math.min(raw, isMobileDevice ? 1.25 : 1.5);
  };

  let width = Math.max(320, container.clientWidth || window.innerWidth);
  let height = Math.max(240, container.clientHeight || window.innerHeight);

  const renderer = new THREE.WebGLRenderer({
    antialias: !isSoftwareGl && !isMobileDevice,
    powerPreference: isMobileDevice ? 'low-power' : 'high-performance',
    stencil: false,
  });
  const BOUNDS = {
    minX: -16.5,
    maxX: 16.5,
    minY: 1.5,
    maxY: 12.8,
    minZ: -4.8,
    maxZ: 2.2,
  };
  let tankWorldWidth = 35.0;

  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.12;
  renderer.setPixelRatio(getTargetDpr());
  // Disable dynamic shadow map on mobile / software GL for massive FPS gain!
  renderer.shadowMap.enabled = !isSoftwareGl && !isMobileDevice;
  renderer.shadowMap.type = THREE.BasicShadowMap;
  renderer.setSize(width, height);
  renderer.domElement.style.display = 'block';
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  renderer.domElement.style.touchAction = 'none';
  container.appendChild(renderer.domElement);

  const overlayLayer = document.createElement('div');
  overlayLayer.style.position = 'absolute';
  overlayLayer.style.inset = '0';
  overlayLayer.style.pointerEvents = 'none';
  overlayLayer.style.overflow = 'hidden';
  container.appendChild(overlayLayer);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color('#096a91');
  // Far linear fog ONLY fades distant ocean horizon — fish & props remain 100% razor-sharp at ALL zoom levels!
  scene.fog = new THREE.Fog('#096a91', 62, 145);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  pmrem.dispose();

  scene.add(createOceanBackdropDome());

  // Flat 2D Front-Facing Aquarium Camera showing ENTIRE aquarium with smooth zoom & pan!
  const FOV_DEG = 38;
  const camera = new THREE.PerspectiveCamera(FOV_DEG, width / height, 0.2, 220);

  const computeFitDistance = (w: number, h: number) => {
    const aspect = Math.max(0.6, w / Math.max(1, h));
    const halfFovRad = THREE.MathUtils.degToRad(FOV_DEG / 2);
    const distForHeight = 7.6 / Math.tan(halfFovRad);
    const distForWidth = (tankWorldWidth * 0.5) / (Math.tan(halfFovRad) * aspect);
    return Math.max(distForHeight, distForWidth);
  };

  let defaultZ = computeFitDistance(width, height);
  camera.position.set(0, TANK_CENTER_Y, defaultZ);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, TANK_CENTER_Y, 0);
  controls.enableRotate = false; // STRICTLY flat 2D camera view!
  controls.enableZoom = true;
  controls.enablePan = true;
  controls.screenSpacePanning = true;
  controls.enableDamping = !isSoftwareGl;
  controls.dampingFactor = 0.07;
  controls.minDistance = 11;
  controls.maxDistance = Math.max(defaultZ * 1.15, 52);
  controls.touches = {
    ONE: THREE.TOUCH.PAN,
    TWO: THREE.TOUCH.DOLLY_PAN,
  };
  controls.update();

  // Crisp High-Clarity Underwater Three-Point Lighting (Warm Sun Key + Cool Reef Fill + Subtle Rim)
  scene.add(new THREE.HemisphereLight('#c4f8ff', '#164b63', 1.45));
  const sunKey = new THREE.DirectionalLight('#fff2d1', 2.45);
  sunKey.position.set(10, 32, 16);
  scene.add(sunKey);
  const frontFill = new THREE.DirectionalLight('#7dd3fc', 1.15);
  frontFill.position.set(-14, 12, 26);
  scene.add(frontFill);
  const reefRim = new THREE.DirectionalLight('#22d3ee', 0.85);
  reefRim.position.set(0, 14, -18);
  scene.add(reefRim);

  // Seamless Sculpted Coral Sandbed (rises softly toward rear & flanks for rich depth)
  const sandTex = createSandTexture();
  const seabedGeo = new THREE.PlaneGeometry(180, 120, 48, 32);
  seabedGeo.rotateX(-Math.PI / 2);
  const sPos = seabedGeo.attributes.position;
  for (let i = 0; i < sPos.count; i++) {
    const x = sPos.getX(i);
    const z = sPos.getZ(i);
    const rearSlope = z < -5 ? Math.min(2.4, (-z - 5) * 0.14) : 0;
    const flankLift = Math.abs(x) > 16 ? Math.min(1.8, (Math.abs(x) - 16) * 0.11) : 0;
    const ripple = Math.sin(x * 0.24) * 0.24 + Math.cos(z * 0.3 + x * 0.12) * 0.18;
    sPos.setY(i, ripple + rearSlope + flankLift);
  }
  seabedGeo.computeVertexNormals();
  const seabed = new THREE.Mesh(
    seabedGeo,
    new THREE.MeshStandardMaterial({ map: sandTex, roughness: 0.92, metalness: 0.02 })
  );
  scene.add(seabed);

  // Dual overlapping shimmering sunlit caustics webs
  const causticsTex = createCausticsTexture();
  const causticsTex2 = causticsTex.clone();
  causticsTex2.needsUpdate = true;
  causticsTex2.repeat.set(4.5, 4);
  const causticsPlane = new THREE.Mesh(
    seabedGeo,
    new THREE.MeshBasicMaterial({
      map: causticsTex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  causticsPlane.position.y = 0.08;
  scene.add(causticsPlane);

  const causticsPlane2 = new THREE.Mesh(
    seabedGeo,
    new THREE.MeshBasicMaterial({
      map: causticsTex2,
      color: '#fef08a',
      transparent: true,
      opacity: 0.12,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      polygonOffset: true,
      polygonOffsetFactor: -2,
    })
  );
  causticsPlane2.position.y = 0.12;
  scene.add(causticsPlane2);

  // Soft overhead sunlit surface line
  const surfaceGeo = new THREE.PlaneGeometry(180, 100, 24, 16);
  surfaceGeo.rotateX(Math.PI / 2);
  const surface = new THREE.Mesh(
    surfaceGeo,
    new THREE.MeshBasicMaterial({
      color: '#9bf8ff',
      transparent: true,
      opacity: 0.22,
      side: THREE.DoubleSide,
      depthWrite: false,
    })
  );
  surface.position.y = 16.6;
  scene.add(surface);

  // Volumetric sun rays (scaled for mobile smoothness)
  const rayTex = createRayTexture();
  const rayPlanes: THREE.Mesh[] = [];
  const RAY_COUNT = isMobileDevice ? 4 : 6;
  for (let i = 0; i < RAY_COUNT; i++) {
    const rMesh = new THREE.Mesh(
      new THREE.PlaneGeometry(7.2 + (i % 2) * 2.8, 17.5),
      new THREE.MeshBasicMaterial({
        map: rayTex,
        color: i % 2 === 0 ? '#e0faff' : '#fef3c7',
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
      })
    );
    rMesh.position.set(-16 + (i * 32) / Math.max(1, RAY_COUNT - 1), 10.2, -7.2 + (i % 2) * 2.4);
    rMesh.rotation.z = -0.18 + (i % 2) * 0.05;
    scene.add(rMesh);
    rayPlanes.push(rMesh);
  }

  // Drifting underwater marine snow / sunlit plankton motes
  const MOTE_COUNT = isMobileDevice ? 55 : 110;
  const motePositions = new Float32Array(MOTE_COUNT * 3);
  for (let i = 0; i < MOTE_COUNT; i++) {
    motePositions[i * 3] = (Math.random() - 0.5) * 48;
    motePositions[i * 3 + 1] = 1.0 + Math.random() * 14.8;
    motePositions[i * 3 + 2] = -9 + Math.random() * 14;
  }
  const moteGeo = new THREE.BufferGeometry();
  moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions, 3));
  const motePoints = new THREE.Points(
    moteGeo,
    new THREE.PointsMaterial({
      color: '#e0faff',
      size: 0.14,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  scene.add(motePoints);

  // Realistic Textured Reef Rock Shelves & Outcrops (kept behind center lane so fish & decor shine)
  const rockTex = createReefRockTexture();
  const rockMat = new THREE.MeshStandardMaterial({
    map: rockTex,
    roughness: 0.9,
    metalness: 0.04,
  });
  const bgRocks: [number, number, number, number, number][] = [
    [-20.5, 1.3, -9.2, 4.4, 0.72],
    [-15.8, 0.5, -9.6, 3.1, 0.55],
    [-10.5, 0.4, -10.8, 2.7, 0.52],
    [20.5, 1.4, -9.0, 4.6, 0.76],
    [15.6, 0.6, -9.5, 3.2, 0.58],
    [10.2, 0.35, -10.8, 2.8, 0.5],
    [0, 0.55, -11.4, 3.6, 0.56],
    [-19.2, 0.3, -4.5, 2.2, 0.44],
    [19.2, 0.3, -4.5, 2.2, 0.44],
  ];
  for (const [bx, by, bz, br, sy] of bgRocks) {
    const rGeo = new THREE.IcosahedronGeometry(br, 2);
    const rp = rGeo.attributes.position;
    for (let i = 0; i < rp.count; i++) {
      const px = rp.getX(i);
      const py = rp.getY(i);
      const pz = rp.getZ(i);
      const crag = 0.88 + Math.sin(px * 0.7 + bx) * 0.08 + Math.cos(pz * 0.8 + by) * 0.07;
      rp.setXYZ(i, px * crag * 1.18, Math.max(-0.5, py * sy * crag), pz * 0.75 * crag);
    }
    rGeo.computeVertexNormals();
    const rock = new THREE.Mesh(rGeo, rockMat);
    rock.position.set(bx, by, bz);
    scene.add(rock);
  }

  // Diverse Great Barrier Reef Corals (staghorn + plate + brain + anemones!)
  scene.add(createStaghornCoral(-17.8, 0.5, -7.2, '#f97316', '#fde047', 1.25));
  scene.add(createStaghornCoral(-14.2, 0.2, -7.9, '#ec4899', '#fbcfe8', 1.0));
  scene.add(createStaghornCoral(15.2, 0.3, -7.6, '#fb7185', '#fef08a', 1.15));
  scene.add(createStaghornCoral(18.6, 0.7, -6.9, '#14b8a6', '#99f6e4', 1.25));
  scene.add(createPlateCoral(-11.8, 0.2, -8.8, '#e11d48', '#fda4af', 1.05));
  scene.add(createPlateCoral(11.6, 0.2, -8.6, '#0284c7', '#7dd3fc', 1.1));
  scene.add(createPlateCoral(-3.2, 0.3, -9.8, '#d97706', '#fde68a', 0.95));
  scene.add(createBrainCoral(-16.2, 0.1, -5.8, '#f59e0b', '#78350f', 1.15));
  scene.add(createBrainCoral(16.6, 0.1, -5.9, '#10b981', '#064e3b', 1.1));
  scene.add(createBrainCoral(3.5, 0.1, -9.2, '#a855f7', '#3b0764', 1.05));
  const anemoneGroups = [
    createAnemoneCluster(-14.0, 0.1, -5.4, '#db2777', '#fde047', 1.05),
    createAnemoneCluster(13.8, 0.1, -5.6, '#7c3aed', '#67e8f9', 1.0),
    createAnemoneCluster(0.2, 0.15, -9.1, '#06b6d4', '#fbcfe8', 0.95),
  ];
  anemoneGroups.forEach((ag) => scene.add(ag));

  // Instanced Smooth River & Reef Pebbles grounding the entire seabed
  const PEBBLE_COUNT = isMobileDevice ? 40 : 72;
  const pebbleGeo = new THREE.DodecahedronGeometry(0.42, 1);
  const pebbleInst = new THREE.InstancedMesh(
    pebbleGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.85, metalness: 0.04 }),
    PEBBLE_COUNT
  );
  const pebbleColors = ['#7c8b92', '#b29b7a', '#526872', '#a89173', '#6b7e76', '#c6b494'];
  const _pColor = new THREE.Color();
  for (let i = 0; i < PEBBLE_COUNT; i++) {
    const px = (Math.random() - 0.5) * 44;
    const pz = -9.5 + Math.random() * 14.5;
    const sx = 0.7 + Math.random() * 1.4;
    const sy = 0.32 + Math.random() * 0.42;
    const sz = 0.7 + Math.random() * 1.2;
    _v1.set(px, 0.06 + (pz < -5 ? (-pz - 5) * 0.1 : 0), pz);
    _euler.set((Math.random() - 0.5) * 0.2, Math.random() * Math.PI, (Math.random() - 0.5) * 0.2);
    _quat.setFromEuler(_euler);
    _v2.set(sx, sy, sz);
    _mat4.compose(_v1, _quat, _v2);
    pebbleInst.setMatrixAt(i, _mat4);
    _pColor.set(pebbleColors[i % pebbleColors.length]);
    pebbleInst.setColorAt(i, _pColor);
  }
  pebbleInst.instanceMatrix.needsUpdate = true;
  if (pebbleInst.instanceColor) pebbleInst.instanceColor.needsUpdate = true;
  pebbleInst.computeBoundingSphere();
  scene.add(pebbleInst);

  // Instanced multi-tone seagrass & kelp fronds (lightweight count on mobile)
  const KELP_COUNT = isMobileDevice ? 30 : 54;
  const kelpShape = new THREE.Shape();
  kelpShape.moveTo(-0.2, 0);
  kelpShape.quadraticCurveTo(-0.36, 2.2, -0.06, 4.6);
  kelpShape.quadraticCurveTo(0, 5.4, 0.08, 4.6);
  kelpShape.quadraticCurveTo(0.32, 2.2, 0.2, 0);
  kelpShape.closePath();
  const kelpGeo = new THREE.ShapeGeometry(kelpShape, 5);
  const kelpInst = new THREE.InstancedMesh(
    kelpGeo,
    new THREE.MeshStandardMaterial({ roughness: 0.72, side: THREE.DoubleSide }),
    KELP_COUNT
  );
  const kelpPalette = ['#0d7a5f', '#15936a', '#0f5c4a', '#1f8a6e', '#0d6b58'];
  const kelpMeta: { x: number; z: number; scale: number; phase: number; yaw: number }[] = [];
  for (let i = 0; i < KELP_COUNT; i++) {
    const side = i < KELP_COUNT * 0.36 ? -1 : i < KELP_COUNT * 0.72 ? 1 : 0;
    const x = side === 0 ? (Math.random() - 0.5) * 34 : side * (14.5 + Math.random() * 8);
    const z = side === 0 ? -8.4 - Math.random() * 4 : -8.5 + Math.random() * 9;
    const sc = 0.65 + Math.random() * 1.15;
    kelpMeta.push({ x, z, scale: sc, phase: Math.random() * Math.PI * 2, yaw: Math.random() * Math.PI });
    _pColor.set(kelpPalette[i % kelpPalette.length]);
    kelpInst.setColorAt(i, _pColor);
  }
  if (kelpInst.instanceColor) kelpInst.instanceColor.needsUpdate = true;
  kelpInst.frustumCulled = false;
  scene.add(kelpInst);

  // Rising bubbles — fast MeshBasicMaterial instead of heavy MeshPhysicalMaterial for 60 FPS on phones!
  const BUBBLE_COUNT = isMobileDevice ? 30 : 60;
  const bubbleInst = new THREE.InstancedMesh(
    new THREE.SphereGeometry(0.15, 6, 6),
    new THREE.MeshBasicMaterial({
      color: '#d8f9ff',
      transparent: true,
      opacity: 0.38,
      depthWrite: false,
    }),
    BUBBLE_COUNT
  );
  const bubbles = Array.from({ length: BUBBLE_COUNT }, () => ({
    x: (Math.random() - 0.5) * 40,
    y: Math.random() * 16,
    z: (Math.random() - 0.5) * 10,
    r: 0.4 + Math.random() * 1.0,
    speed: 1.2 + Math.random() * 2.0,
    phase: Math.random() * Math.PI * 2,
  }));
  bubbleInst.frustumCulled = false;
  scene.add(bubbleInst);

  // Particle burst pool
  const burstParticles: { mesh: THREE.Mesh; vel: THREE.Vector3; life: number; maxLife: number }[] = [];
  const particleGeo = new THREE.SphereGeometry(0.13, 6, 6);
  const emitBurst3D = (pos: THREE.Vector3, colorHex: string, count = 8) => {
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(
        particleGeo,
        new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 1 })
      );
      m.position.copy(pos);
      scene.add(m);
      burstParticles.push({
        mesh: m,
        vel: new THREE.Vector3(
          (Math.random() - 0.5) * 6,
          (Math.random() - 0.1) * 4.5,
          (Math.random() - 0.5) * 3.5
        ),
        life: 0,
        maxLife: 0.4 + Math.random() * 0.35,
      });
    }
  };

  // Dynamic actor collections
  const decorMap = new Map<string, DecorInstance>();
  const fishMap = new Map<string, SimFish>();
  const eggsMap = new Map<string, EggActor>();
  const carcassMap = new Map<string, CarcassActor>();
  const pellets: FoodPellet[] = [];

  const fishHitGroup = new THREE.Group();
  const eggHitGroup = new THREE.Group();
  const carcassHitGroup = new THREE.Group();
  scene.add(fishHitGroup, eggHitGroup, carcassHitGroup);

  const hitSphereGeo = new THREE.SphereGeometry(1, 8, 8);
  const invisibleMat = new THREE.MeshBasicMaterial({ visible: false });
  const pelletGeo = new THREE.SphereGeometry(0.2, 10, 10);

  const selectRing = new THREE.Mesh(
    new THREE.TorusGeometry(1.15, 0.06, 8, 32),
    new THREE.MeshBasicMaterial({ color: '#fde047', transparent: true, opacity: 0.85 })
  );
  selectRing.rotation.x = Math.PI / 2;
  selectRing.visible = false;
  scene.add(selectRing);

  let screenState: GameScreenState = initialScreenState;
  let selectedFishUid: string | null = null;
  let suspended = false;
  let elapsed = 0;
  let disposed = false;
  let frameId = 0;
  let lastTime = performance.now();
  let lastProjUpdate = 0;
  let cachedFishArray: SimFish[] = [];
  let cachedOwnedData: OwnedFish[] = [];
  const rebuildFishCaches = () => {
    cachedFishArray = Array.from(fishMap.values());
    cachedOwnedData = cachedFishArray.map((f) => f.data);
  };

  const pickTarget = (sim: SimFish) => {
    sim.target.set(
      BOUNDS.minX + 2 + Math.random() * (BOUNDS.maxX - BOUNDS.minX - 4),
      BOUNDS.minY + 1 + Math.random() * (BOUNDS.maxY - BOUNDS.minY - 2),
      BOUNDS.minZ + 1 + Math.random() * (BOUNDS.maxZ - BOUNDS.minZ - 2)
    );
    sim.wanderTimer = 3.5 + Math.random() * 4.5;
  };

  function createTagEl(): HTMLDivElement {
    const el = document.createElement('div');
    el.style.position = 'absolute';
    el.style.transform = 'translate(-50%, -100%)';
    el.style.pointerEvents = 'none';
    el.style.fontFamily = 'Outfit, sans-serif';
    el.style.fontSize = '11px';
    el.style.fontWeight = '800';
    el.style.textShadow = '0 1px 4px rgba(0,0,0,0.9)';
    el.style.whiteSpace = 'nowrap';
    el.style.display = 'none';
    overlayLayer.appendChild(el);
    return el;
  }

  function createEggLabel(egg: TankEgg): HTMLButtonElement {
    const sp = getSpeciesById(egg.speciesId);
    const r = RARITIES[sp.rarity];
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.position = 'absolute';
    btn.style.transform = 'translate(-50%, 10px)';
    btn.style.pointerEvents = 'auto';
    btn.style.cursor = 'pointer';
    btn.style.padding = '2px 8px';
    btn.style.borderRadius = '999px';
    btn.style.fontFamily = '"JetBrains Mono", monospace';
    btn.style.fontSize = '11px';
    btn.style.fontWeight = '700';
    btn.style.color = '#fefce8';
    btn.style.backgroundColor = 'rgba(6, 24, 38, 0.9)';
    btn.style.border = `1.5px solid ${r.color}`;
    btn.style.whiteSpace = 'nowrap';
    btn.textContent = formatCoins(egg.value);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onEggClick(egg.uid);
    });
    overlayLayer.appendChild(btn);
    return btn;
  }

  function createCarcassLabel(c: TankCarcass): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.style.position = 'absolute';
    btn.style.transform = 'translate(-50%, 10px)';
    btn.style.pointerEvents = 'auto';
    btn.style.cursor = 'pointer';
    btn.style.padding = '3px 9px';
    btn.style.borderRadius = '999px';
    btn.style.fontFamily = 'Outfit, sans-serif';
    btn.style.fontSize = '11px';
    btn.style.fontWeight = '700';
    btn.style.color = '#fecaca';
    btn.style.backgroundColor = 'rgba(69, 10, 10, 0.94)';
    btn.style.border = '1.5px solid #ef4444';
    btn.style.whiteSpace = 'nowrap';
    btn.textContent = c.cause === 'shark' ? '🗑 Yenmiş · Çöpe At' : '🗑 Ölü · Çöpe At';
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      callbacks.onCarcassClick(c.uid);
    });
    overlayLayer.appendChild(btn);
    return btn;
  }

  function syncDecorations(activeIds: string[]) {
    const wanted = new Set(activeIds);
    for (const [id, inst] of decorMap.entries()) {
      if (!wanted.has(id)) {
        scene.remove(inst.group);
        decorMap.delete(id);
      }
    }
    for (const id of activeIds) {
      if (decorMap.has(id)) continue;
      const def = getDecorById(id);
      const inst = buildDecorInstance(def);
      scene.add(inst.group);
      decorMap.set(id, inst);
    }
  }

  function syncFish(list: OwnedFish[]) {
    const incoming = new Set(list.map((f) => f.uid));
    for (const [uid, sim] of fishMap.entries()) {
      if (!incoming.has(uid)) {
        scene.remove(sim.group);
        fishHitGroup.remove(sim.hitMesh);
        sim.tagEl.remove();
        fishMap.delete(uid);
        if (selectedFishUid === uid) selectedFishUid = null;
      }
    }

    const total = Math.max(1, list.length);
    list.forEach((data, idx) => {
      const existing = fishMap.get(data.uid);
      if (existing) {
        existing.data = data;
        return;
      }

      const sp = getSpeciesById(data.speciesId);
      const group = new THREE.Group();
      const spreadX = -14 + (idx / Math.max(1, total - 1)) * 28;
      const spreadY = 3.8 + (idx % 4) * 2.2 + (Math.random() - 0.5) * 0.8;
      const spreadZ = -2.2 + (idx % 3) * 1.4;
      const pos = new THREE.Vector3(spreadX, spreadY, spreadZ);
      group.position.copy(pos);

      const hitMesh = new THREE.Mesh(hitSphereGeo, invisibleMat);
      hitMesh.scale.setScalar(Math.max(1.0, sp.scale * 0.8 * data.growth));
      hitMesh.userData = { fishUid: data.uid };
      fishHitGroup.add(hitMesh);

      const sim: SimFish = {
        data,
        group,
        hitMesh,
        rig: null,
        rigBaseScale: 1,
        currentGrowth: data.growth,
        pos,
        vel: new THREE.Vector3((idx % 2 === 0 ? 1 : -1) * sp.swimSpeed * 0.45, 0, 0),
        target: new THREE.Vector3(),
        wanderTimer: 2 + Math.random() * 3,
        attackCooldown: 2.0 + Math.random() * 2.0,
        attackAnimTimer: 0,
        tagEl: createTagEl(),
        lastTagHtml: '',
        lastTagVisible: false,
      };
      pickTarget(sim);
      scene.add(group);
      fishMap.set(data.uid, sim);

      loadFishTemplate(sp.modelFile)
        .then((tpl) => {
          if (disposed || !fishMap.has(data.uid)) return;
          const worldLen = sp.scale * 2.15;
          const rig = buildFishRig(tpl, sp, worldLen, !isSoftwareGl && !isMobileDevice);
          rig.root.scale.setScalar(data.growth);
          sim.rig = rig;
          sim.rigBaseScale = 1;
          sim.currentGrowth = data.growth;
          sim.group.add(rig.root);
        })
        .catch(() => {});
    });
    rebuildFishCaches();
  }

  function syncEggs(list: TankEgg[]) {
    const active = list.filter((e) => !e.collected);
    const activeIds = new Set(active.map((e) => e.uid));
    for (const [uid, actor] of eggsMap.entries()) {
      if (!activeIds.has(uid)) {
        scene.remove(actor.group);
        eggHitGroup.remove(actor.hitMesh);
        actor.labelEl.remove();
        eggsMap.delete(uid);
      }
    }
    for (const egg of active) {
      if (eggsMap.has(egg.uid)) continue;
      const sp = getSpeciesById(egg.speciesId);
      const r = RARITIES[sp.rarity];
      const group = new THREE.Group();
      const ex = (egg.x - 0.5) * 34;
      const ey = 2.8 + (1 - egg.y) * 9.0;
      const ez = 0.6 + egg.z * 3.0;
      group.position.set(ex, ey, ez);

      const shell = new THREE.Mesh(
        new THREE.SphereGeometry(0.62, 18, 16),
        new THREE.MeshPhysicalMaterial({
          color: '#e6f9ff',
          transparent: true,
          opacity: 0.72,
          roughness: 0.08,
          clearcoat: 1.0,
          emissive: r.color,
          emissiveIntensity: 0.28,
          depthWrite: false,
        })
      );
      shell.scale.set(0.92, 1.12, 0.92);
      group.add(shell);

      const yolk = new THREE.Mesh(
        new THREE.SphereGeometry(0.28, 14, 12),
        new THREE.MeshStandardMaterial({
          color: sp.primaryColor,
          emissive: sp.primaryColor,
          emissiveIntensity: 0.95,
          roughness: 0.3,
        })
      );
      group.add(yolk);

      const ring = new THREE.Mesh(
        new THREE.TorusGeometry(0.94, 0.055, 8, 28),
        new THREE.MeshBasicMaterial({ color: r.color, transparent: true, opacity: 0.85 })
      );
      group.add(ring);

      const hitMesh = new THREE.Mesh(hitSphereGeo, invisibleMat);
      hitMesh.scale.setScalar(1.3);
      hitMesh.position.copy(group.position);
      hitMesh.userData = { eggUid: egg.uid };
      eggHitGroup.add(hitMesh);

      scene.add(group);
      eggsMap.set(egg.uid, {
        data: egg,
        group,
        ring,
        hitMesh,
        baseY: ey,
        phase: Math.random() * Math.PI * 2,
        labelEl: createEggLabel(egg),
      });
    }
  }

  function syncCarcasses(list: TankCarcass[]) {
    const activeIds = new Set(list.map((c) => c.uid));
    for (const [uid, actor] of carcassMap.entries()) {
      if (!activeIds.has(uid)) {
        emitBurst3D(actor.group.position, '#fca5a5', 8);
        scene.remove(actor.group);
        carcassHitGroup.remove(actor.hitMesh);
        actor.labelEl.remove();
        carcassMap.delete(uid);
      }
    }

    for (const c of list) {
      if (carcassMap.has(c.uid)) continue;
      const sp = getSpeciesById(c.speciesId);
      const group = new THREE.Group();
      const cx = (c.x - 0.5) * 32;
      const cy = 0.85 + c.y * 4.2;
      group.position.set(cx, cy, 0.9);
      group.rotation.set(0.15, Math.PI * 0.45, Math.PI * 0.95); // flipped lifelessly sideways/upside-down

      const hitMesh = new THREE.Mesh(hitSphereGeo, invisibleMat);
      hitMesh.scale.setScalar(Math.max(1.25, sp.scale * 0.9 * c.growth));
      hitMesh.position.copy(group.position);
      hitMesh.userData = { carcassUid: c.uid };
      carcassHitGroup.add(hitMesh);

      scene.add(group);
      const actor: CarcassActor = {
        data: c,
        group,
        hitMesh,
        baseY: cy,
        phase: Math.random() * Math.PI * 2,
        labelEl: createCarcassLabel(c),
      };
      carcassMap.set(c.uid, actor);

      loadFishTemplate(sp.modelFile)
        .then((tpl) => {
          if (disposed || !carcassMap.has(c.uid)) return;
          const rig = buildFishRig(tpl, sp, sp.scale * 1.65 * c.growth, false);
          styleRigAsCarcass(rig, c.cause);
          group.add(rig.root);
        })
        .catch(() => {});
    }
  }

  function dropFood(foodId: string, x: number, y: number, z: number) {
    const food = getFoodById(foodId);
    const mat = new THREE.MeshStandardMaterial({
      color: food.color,
      emissive: food.emissiveColor ?? food.color,
      emissiveIntensity: food.emissiveColor ? 0.85 : 0.2,
      roughness: 0.4,
    });
    const count = 4;
    for (let i = 0; i < count; i++) {
      const m = new THREE.Mesh(pelletGeo, mat);
      const pos = new THREE.Vector3(
        x + (Math.random() - 0.5) * 2.2,
        Math.min(14.6, y + Math.random() * 0.8),
        z + (Math.random() - 0.5) * 1.2
      );
      m.position.copy(pos);
      scene.add(m);
      pellets.push({
        foodId: food.id,
        mesh: m,
        pos,
        vel: new THREE.Vector3((Math.random() - 0.5) * 0.4, -1.35 - Math.random() * 0.5, 0),
        life: 0,
      });
    }
  }

  // Click / Tap Picking
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  let downX = 0;
  let downY = 0;

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (screenState !== 'playing') return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 7) return;

    const rect = renderer.domElement.getBoundingClientRect();
    ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);

    // 1. Half-eaten carcasses (trash discard)
    const cHits = raycaster.intersectObjects(carcassHitGroup.children, false);
    if (cHits.length > 0) {
      const uid = cHits[0].object.userData.carcassUid as string;
      if (uid) {
        callbacks.onCarcassClick(uid);
        return;
      }
    }

    // 2. Floating eggs
    const eggHits = raycaster.intersectObjects(eggHitGroup.children, false);
    if (eggHits.length > 0) {
      const uid = eggHits[0].object.userData.eggUid as string;
      if (uid) {
        emitBurst3D(eggHits[0].object.position, '#fde047', 10);
        callbacks.onEggClick(uid);
        return;
      }
    }

    // 3. Fish selection
    const fishHits = raycaster.intersectObjects(fishHitGroup.children, false);
    if (fishHits.length > 0) {
      const uid = fishHits[0].object.userData.fishUid as string;
      if (uid) {
        callbacks.onFishClick(uid);
        return;
      }
    }

    // 4. Water tap -> drop currently selected food!
    if (raycaster.ray.intersectPlane(_rayPlane, _hitPoint)) {
      const tx = THREE.MathUtils.clamp(_hitPoint.x, BOUNDS.minX + 1.5, BOUNDS.maxX - 1.5);
      const ty = THREE.MathUtils.clamp(_hitPoint.y + 1.5, 4, 14.5);
      const tz = 0;
      const usedFoodId = callbacks.onWaterTapFeed(tx, ty, tz);
      if (usedFoodId) {
        dropFood(usedFoodId, tx, ty, tz);
      }
    }
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);

  const onResize = () => {
    width = Math.max(320, container.clientWidth || window.innerWidth);
    height = Math.max(240, container.clientHeight || window.innerHeight);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    defaultZ = computeFitDistance(width, height);
    controls.maxDistance = Math.max(defaultZ * 1.15, 48);
    if (camera.position.z > controls.maxDistance) {
      camera.position.z = defaultZ;
    }
    renderer.setSize(width, height);
  };
  const resizeObserver = new ResizeObserver(onResize);
  resizeObserver.observe(container);

  function clampPan() {
    const panLimitX = Math.max(12, BOUNDS.maxX - 3);
    controls.target.x = THREE.MathUtils.clamp(controls.target.x, -panLimitX, panLimitX);
    controls.target.y = THREE.MathUtils.clamp(controls.target.y, 2.5, BOUNDS.maxY - 0.5);
    controls.target.z = 0;
    camera.position.x = controls.target.x;
    camera.position.y = controls.target.y;
  }

  function updateProjections() {
    for (const actor of eggsMap.values()) {
      _proj.copy(actor.group.position).project(camera);
      if (_proj.z > 1 || _proj.z < -1) {
        actor.labelEl.style.display = 'none';
      } else {
        actor.labelEl.style.display = screenState === 'playing' ? 'block' : 'none';
        actor.labelEl.style.left = `${(_proj.x * 0.5 + 0.5) * width}px`;
        actor.labelEl.style.top = `${(-_proj.y * 0.5 + 0.5) * height + 14}px`;
      }
    }

    for (const actor of carcassMap.values()) {
      _proj.copy(actor.group.position).project(camera);
      if (_proj.z > 1 || _proj.z < -1) {
        actor.labelEl.style.display = 'none';
      } else {
        actor.labelEl.style.display = screenState === 'playing' ? 'block' : 'none';
        actor.labelEl.style.left = `${(_proj.x * 0.5 + 0.5) * width}px`;
        actor.labelEl.style.top = `${(-_proj.y * 0.5 + 0.5) * height + 12}px`;
      }
    }

    for (let i = 0; i < cachedFishArray.length; i++) {
      const sim = cachedFishArray[i];
      const sp = getSpeciesById(sim.data.speciesId);
      const isHungry = sim.data.hunger < 50;
      const isStarving = sim.data.hunger < 22;
      const isInjured = sim.data.hp < sp.maxHp;

      if (screenState !== 'playing' || (!isHungry && !isInjured)) {
        if (sim.lastTagVisible) {
          sim.tagEl.style.display = 'none';
          sim.lastTagVisible = false;
        }
        continue;
      }
      _proj.copy(sim.pos);
      _proj.y += Math.max(0.95, sp.scale * 0.72 * sim.data.growth);
      _proj.project(camera);
      if (_proj.z > 1 || _proj.z < -1) {
        if (sim.lastTagVisible) {
          sim.tagEl.style.display = 'none';
          sim.lastTagVisible = false;
        }
      } else {
        if (!sim.lastTagVisible) {
          sim.tagEl.style.display = 'block';
          sim.lastTagVisible = true;
        }
        sim.tagEl.style.left = `${(_proj.x * 0.5 + 0.5) * width}px`;
        sim.tagEl.style.top = `${(-_proj.y * 0.5 + 0.5) * height}px`;
        let html = '';
        if (isStarving) html += `<span style="color:#f87171">ÇOK AÇ!</span>`;
        else if (isHungry) html += `<span style="color:#fbbf24">AÇ %${Math.round(sim.data.hunger)}</span>`;
        if (isInjured) html += `${html ? ' ' : ''}<span style="color:#f87171">♥ ${Math.round(sim.data.hp)}</span>`;
        if (html !== sim.lastTagHtml) {
          sim.tagEl.innerHTML = html;
          sim.lastTagHtml = html;
        }
      }
    }
  }

  function update(dt: number) {
    elapsed += dt;

    causticsTex.offset.set(elapsed * 0.032, Math.sin(elapsed * 0.16) * 0.035);
    causticsTex2.offset.set(-elapsed * 0.022, Math.cos(elapsed * 0.14) * 0.03);
    // Smooth lightweight surface shimmer — zero per-frame vertex buffer re-uploads!
    surface.position.y = 16.6 + Math.sin(elapsed * 1.1) * 0.18;
    motePoints.position.y = Math.sin(elapsed * 0.28) * 0.35;
    motePoints.position.x = Math.cos(elapsed * 0.19) * 0.55;

    for (let i = 0; i < anemoneGroups.length; i++) {
      anemoneGroups[i].rotation.z = Math.sin(elapsed * 1.2 + i * 2.1) * 0.06;
    }

    for (let i = 0; i < rayPlanes.length; i++) {
      rayPlanes[i].rotation.z = -0.18 + Math.sin(elapsed * 0.32 + i) * 0.045;
    }

    for (let i = 0; i < KELP_COUNT; i++) {
      const k = kelpMeta[i];
      const sway = Math.sin(elapsed * 1.3 + k.phase) * 0.16;
      _v1.set(k.x, 0, k.z);
      _euler.set(sway * 0.35, k.yaw, sway);
      _quat.setFromEuler(_euler);
      _v2.setScalar(k.scale);
      _mat4.compose(_v1, _quat, _v2);
      kelpInst.setMatrixAt(i, _mat4);
    }
    kelpInst.instanceMatrix.needsUpdate = true;

    for (let i = 0; i < BUBBLE_COUNT; i++) {
      const b = bubbles[i];
      b.y += b.speed * dt;
      if (b.y > 16.4) b.y = 0.5;
      _v1.set(b.x + Math.sin(elapsed * 2.1 + b.phase) * 0.28, b.y, b.z);
      _quat.identity();
      _v2.setScalar(b.r);
      _mat4.compose(_v1, _quat, _v2);
      bubbleInst.setMatrixAt(i, _mat4);
    }
    bubbleInst.instanceMatrix.needsUpdate = true;

    for (const inst of decorMap.values()) {
      inst.update?.(elapsed);
    }

    for (const actor of eggsMap.values()) {
      actor.group.position.y = actor.baseY + Math.sin(elapsed * 2.1 + actor.phase) * 0.32;
      actor.group.rotation.y = elapsed * 0.55 + actor.phase;
      actor.ring.rotation.x = elapsed * 1.35 + actor.phase;
      actor.hitMesh.position.copy(actor.group.position);
    }

    for (const actor of carcassMap.values()) {
      actor.group.position.y = actor.baseY + Math.sin(elapsed * 1.1 + actor.phase) * 0.14;
      actor.hitMesh.position.copy(actor.group.position);
    }

    for (let i = pellets.length - 1; i >= 0; i--) {
      const p = pellets[i];
      p.life += dt;
      p.pos.addScaledVector(p.vel, dt);
      if (p.pos.y < 0.35) {
        p.pos.y = 0.35;
        p.vel.set(0, 0, 0);
      }
      p.mesh.position.copy(p.pos);
      if (p.life > 18) {
        scene.remove(p.mesh);
        pellets.splice(i, 1);
      }
    }

    for (let i = burstParticles.length - 1; i >= 0; i--) {
      const bp = burstParticles[i];
      bp.life += dt;
      bp.mesh.position.addScaledVector(bp.vel, dt);
      const s = Math.max(0.01, 1 - bp.life / bp.maxLife);
      bp.mesh.scale.setScalar(s);
      (bp.mesh.material as THREE.MeshBasicMaterial).opacity = s;
      if (bp.life >= bp.maxLife) {
        scene.remove(bp.mesh);
        (bp.mesh.material as THREE.MeshBasicMaterial).dispose();
        burstParticles.splice(i, 1);
      }
    }

    // Living fish steering + eating + SHARK-ONLY weakest-first hunting (cached arrays — zero GC!)
    let selectedSim: SimFish | null = null;

    for (let fIdx = 0; fIdx < cachedFishArray.length; fIdx++) {
      const sim = cachedFishArray[fIdx];
      const sp = getSpeciesById(sim.data.speciesId);
      sim.attackCooldown = Math.max(0, sim.attackCooldown - dt);
      sim.attackAnimTimer = Math.max(0, sim.attackAnimTimer - dt);
      sim.wanderTimer -= dt;
      if (sim.data.uid === selectedFishUid) selectedSim = sim;

      // Smooth visual growth transition when eating rarer food!
      if (sim.rig && Math.abs(sim.currentGrowth - sim.data.growth) > 0.005) {
        sim.currentGrowth = THREE.MathUtils.lerp(sim.currentGrowth, sim.data.growth, Math.min(1, dt * 4));
        sim.rig.root.scale.setScalar(sim.currentGrowth);
        sim.hitMesh.scale.setScalar(Math.max(1.0, sp.scale * 0.8 * sim.currentGrowth));
      }

      let speedMult = 1.0;
      let desiredTarget = sim.target;
      let fastMode = false;

      // 1. Seek food pellets (highest priority)
      if (pellets.length > 0 && sim.data.hunger < 99) {
        let nearestIdx = -1;
        let bestDist = 18;
        for (let i = 0; i < pellets.length; i++) {
          const d = sim.pos.distanceTo(pellets[i].pos);
          if (d < bestDist) {
            bestDist = d;
            nearestIdx = i;
          }
        }
        if (nearestIdx >= 0) {
          desiredTarget = pellets[nearestIdx].pos;
          speedMult = 1.55;
          fastMode = true;
          if (bestDist < 1.15 + sp.scale * 0.45) {
            const eaten = pellets.splice(nearestIdx, 1)[0];
            scene.remove(eaten.mesh);
            const fDef = getFoodById(eaten.foodId);
            emitBurst3D(sim.pos, fDef.color, 7);
            callbacks.onFishFedWithFood(sim.data.uid, eaten.foodId);
          }
        }
      } else if (screenState === 'playing' && sp.isShark && sim.data.hunger < 55) {
        // 2. ONLY Sharks hunt, ALWAYS targeting the lowest rarity / cheapest non-shark fish!
        const targetData = pickSharkTarget(sim.data, cachedOwnedData);
        if (targetData) {
          const preySim = fishMap.get(targetData.uid);
          if (preySim) {
            desiredTarget = preySim.pos;
            speedMult = 1.6;
            fastMode = true;
            const d = sim.pos.distanceTo(preySim.pos);
            if (d < 1.85 + sp.scale * 0.45 && sim.attackCooldown <= 0) {
              sim.attackCooldown = 2.6;
              sim.attackAnimTimer = 0.65;
              if (sim.rig) playRigAction(sim.rig, 'attack');
              emitBurst3D(preySim.pos, '#f87171', 10);
              callbacks.onSharkAttack(sim.data.uid, preySim.data.uid);
            }
          }
        }
      }

      if (sim.wanderTimer <= 0 || sim.pos.distanceTo(sim.target) < 2.2) {
        pickTarget(sim);
      }

      _v1.subVectors(desiredTarget, sim.pos);
      const dist = _v1.length();
      if (dist > 0.05) _v1.divideScalar(dist);
      _v1.multiplyScalar(sp.swimSpeed * speedMult);

      const damp = 1 - Math.exp(-dt * (fastMode ? 4.4 : 2.2));
      sim.vel.lerp(_v1, damp);
      sim.pos.addScaledVector(sim.vel, dt);

      if (sim.pos.x < BOUNDS.minX) { sim.pos.x = BOUNDS.minX; sim.vel.x = Math.abs(sim.vel.x); }
      if (sim.pos.x > BOUNDS.maxX) { sim.pos.x = BOUNDS.maxX; sim.vel.x = -Math.abs(sim.vel.x); }
      if (sim.pos.y < BOUNDS.minY) { sim.pos.y = BOUNDS.minY; sim.vel.y = Math.abs(sim.vel.y); }
      if (sim.pos.y > BOUNDS.maxY) { sim.pos.y = BOUNDS.maxY; sim.vel.y = -Math.abs(sim.vel.y); }
      if (sim.pos.z < BOUNDS.minZ) { sim.pos.z = BOUNDS.minZ; sim.vel.z = Math.abs(sim.vel.z); }
      if (sim.pos.z > BOUNDS.maxZ) { sim.pos.z = BOUNDS.maxZ; sim.vel.z = -Math.abs(sim.vel.z); }

      sim.group.position.copy(sim.pos);
      sim.hitMesh.position.copy(sim.pos);

      const speedLen = sim.vel.length();
      if (speedLen > 0.15) {
        _v2.copy(sim.vel).divideScalar(speedLen);
        _v3.copy(sim.pos).add(_v2);
        sim.group.lookAt(_v3);
      }

      if (sim.rig) {
        if (sim.rig.customUpdate) {
          sim.rig.customUpdate(dt, fastMode ? 1.48 : 1.0);
        } else {
          if (sim.attackAnimTimer <= 0) {
            playRigAction(sim.rig, fastMode ? 'fast' : 'normal');
          }
          sim.rig.mixer?.update(dt * (fastMode ? 1.35 : 1.0));
        }
      }
    }

    if (selectedSim) {
      const sp = getSpeciesById(selectedSim.data.speciesId);
      selectRing.visible = true;
      selectRing.position.set(
        selectedSim.pos.x,
        selectedSim.pos.y - sp.scale * 0.45 * selectedSim.data.growth,
        selectedSim.pos.z
      );
      selectRing.scale.setScalar(Math.max(0.8, sp.scale * 0.9 * selectedSim.data.growth));
      selectRing.rotation.z = elapsed * 1.4;
    } else {
      selectRing.visible = false;
    }

    controls.update();
    clampPan();
  }

  // Initial sync
  syncDecorations(initialDecorIds);
  syncFish(initialFish);
  syncEggs(initialEggs);
  syncCarcasses(initialCarcasses);

  function afterDraw(cb: () => void) {
    const gl = renderer.getContext() as WebGL2RenderingContext;
    if (typeof gl.fenceSync !== 'function') {
      frameId = window.setTimeout(cb, 80);
      return;
    }
    const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
    gl.flush();
    const poll = () => {
      if (disposed) {
        if (sync) gl.deleteSync(sync);
        return;
      }
      const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
      if (state === gl.UNSIGNALED) {
        frameId = window.setTimeout(poll, 6);
      } else {
        if (sync) gl.deleteSync(sync);
        frameId = window.setTimeout(cb, 80);
      }
    };
    frameId = window.setTimeout(poll, 6);
  }

  const onVisibilityChange = () => {
    lastTime = performance.now();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  function tick() {
    if (disposed) return;
    if (document.hidden || suspended) {
      lastTime = performance.now();
      frameId = window.setTimeout(tick, 220);
      return;
    }
    const now = performance.now();
    const dt = Math.min(Math.max((now - lastTime) * 0.001, 0.001), 0.08);
    lastTime = now;
    if (screenState !== 'paused') update(dt);
    if (now - lastProjUpdate >= (isMobileDevice ? 65 : 42)) {
      lastProjUpdate = now;
      updateProjections();
    }
    renderer.render(scene, camera);
    if (isSoftwareGl) afterDraw(tick);
    else frameId = requestAnimationFrame(tick);
  }
  tick();

  return {
    syncFish,
    syncEggs,
    syncCarcasses,
    syncDecorations,
    setScreenState(state) {
      screenState = state;
    },
    setSelectedFish(uid) {
      selectedFishUid = uid;
    },
    setQualityMode(mode) {
      currentQualityMode = mode;
      renderer.setPixelRatio(getTargetDpr());
      renderer.shadowMap.enabled = !isSoftwareGl && mode === 'high' && !isMobileDevice;
      renderer.setSize(width, height);
    },
    setSuspended(nextSuspended) {
      suspended = nextSuspended;
      if (!nextSuspended) {
        lastTime = performance.now();
      }
    },
    setTankBounds(halfWidth: number, maxY: number) {
      BOUNDS.minX = -halfWidth;
      BOUNDS.maxX = halfWidth;
      BOUNDS.maxY = maxY;
      tankWorldWidth = halfWidth * 2 + 2.5;
      defaultZ = computeFitDistance(width, height);
      controls.maxDistance = Math.max(defaultZ * 1.15, 58);
      if (camera.position.z > controls.maxDistance) {
        camera.position.z = defaultZ;
      }
      controls.update();
    },
    dropFoodAt(foodId, x = (Math.random() - 0.5) * 14, y = 13.5) {
      dropFood(foodId, x, y, 0);
    },
    zoomIn() {
      camera.position.z = Math.max(controls.minDistance, camera.position.z * 0.8);
      controls.update();
    },
    zoomOut() {
      camera.position.z = Math.min(controls.maxDistance, camera.position.z * 1.25);
      controls.update();
    },
    resetCamera() {
      defaultZ = computeFitDistance(width, height);
      controls.target.set(0, TANK_CENTER_Y, 0);
      camera.position.set(0, TANK_CENTER_Y, defaultZ);
      controls.update();
    },
    dispose() {
      disposed = true;
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      resizeObserver.disconnect();
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      controls.dispose();
      renderer.dispose();
      overlayLayer.remove();
      if (renderer.domElement.parentElement === container) {
        container.removeChild(renderer.domElement);
      }
    },
  };
}
