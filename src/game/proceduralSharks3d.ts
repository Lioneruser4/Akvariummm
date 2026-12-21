import * as THREE from 'three';
import { FishSpecies } from './types';

export interface ProceduralFishRig {
  root: THREE.Group;
  inner: THREE.Group;
  update: (dt: number, speedMult?: number) => void;
}

const patternTexCache = new Map<string, THREE.CanvasTexture>();

export function getPatternTexture(pattern: NonNullable<FishSpecies['modelPattern']>): THREE.CanvasTexture {
  const cached = patternTexCache.get(pattern);
  if (cached) return cached;

  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d')!;

  if (pattern === 'tiger') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#5a432b');
    g.addColorStop(0.55, '#8c6d46');
    g.addColorStop(1, '#e8dcc8');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(28, 19, 10, 0.72)';
    for (let i = 0; i < 14; i++) {
      const x = 18 + i * 17;
      ctx.beginPath();
      ctx.ellipse(x, 22 + (i % 2) * 8, 4.5, 36 + (i % 3) * 8, -0.18, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pattern === 'mako') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#0c2d5e');
    g.addColorStop(0.45, '#0284c7');
    g.addColorStop(0.68, '#bae6fd');
    g.addColorStop(1, '#f8fafc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    for (let i = 0; i < 18; i++) {
      ctx.fillRect(i * 15, 0, 3, 56);
    }
  } else if (pattern === 'megalodon') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#111827');
    g.addColorStop(0.48, '#334155');
    g.addColorStop(0.7, '#94a3b8');
    g.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Ancient battle scars
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.52)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const sx = 30 + i * 28;
      ctx.beginPath();
      ctx.moveTo(sx, 26);
      ctx.lineTo(sx + 10, 62);
      ctx.stroke();
    }
  } else if (pattern === 'gold_metallic') {
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, '#b45309');
    g.addColorStop(0.35, '#fbbf24');
    g.addColorStop(0.55, '#fef08a');
    g.addColorStop(0.75, '#f59e0b');
    g.addColorStop(1, '#92400e');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(255, 251, 235, 0.2)';
    for (let y = 0; y < 128; y += 6) {
      ctx.fillRect(0, y, 256, 2);
    }
  } else if (pattern === 'leviathan') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#020617');
    g.addColorStop(0.55, '#0f172a');
    g.addColorStop(1, '#1e293b');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(0, 60);
    for (let x = 0; x <= 256; x += 16) {
      ctx.lineTo(x, 60 + Math.sin(x * 0.08) * 6);
    }
    ctx.stroke();
  } else if (pattern === 'flame_angel') {
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, '#ea580c');
    g.addColorStop(0.45, '#f97316');
    g.addColorStop(0.85, '#dc2626');
    g.addColorStop(1, '#b91c1c');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Crisp dark vertical flame bars
    ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
    for (let i = 0; i < 6; i++) {
      const bx = 38 + i * 32;
      ctx.beginPath();
      ctx.ellipse(bx, 62, 7.5 + (i % 2) * 2, 48, 0.08, 0, Math.PI * 2);
      ctx.fill();
    }
    // Electric cobalt fin margin stripes
    ctx.fillStyle = '#1d4ed8';
    ctx.fillRect(0, 0, 256, 8);
    ctx.fillRect(0, 120, 256, 8);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(0, 8, 256, 2.5);
    ctx.fillRect(0, 117.5, 256, 2.5);
  } else if (pattern === 'black_clown') {
    ctx.fillStyle = '#111827';
    ctx.fillRect(0, 0, 256, 128);
    // Subtle dark-amber face tint at edges
    const faceG = ctx.createLinearGradient(0, 0, 48, 0);
    faceG.addColorStop(0, 'rgba(234, 88, 12, 0.72)');
    faceG.addColorStop(1, 'rgba(17, 24, 39, 0)');
    ctx.fillStyle = faceG;
    ctx.fillRect(0, 0, 48, 128);
    // Three iconic Darwin clownfish pearl-white saddle bars
    const drawBand = (cx: number, w: number) => {
      ctx.fillStyle = '#030712';
      ctx.fillRect(cx - w / 2 - 4, 0, w + 8, 128);
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(cx - w / 2, 0, w, 128);
    };
    drawBand(58, 20);
    drawBand(132, 24);
    drawBand(206, 16);
  } else if (pattern === 'kohaku_koi') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.6, '#f8fafc');
    g.addColorStop(1, '#e2e8f0');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Bold organic crimson-vermilion hi koi patches
    ctx.fillStyle = '#dc2626';
    const patches = [
      [34, 48, 30, 28, -0.25],
      [98, 42, 42, 34, 0.18],
      [158, 66, 36, 30, -0.15],
      [212, 50, 26, 22, 0.3],
      [62, 88, 20, 18, 0.1],
    ];
    for (const [px, py, rx, ry, rot] of patches) {
      ctx.beginPath();
      ctx.ellipse(px, py, rx, ry, rot, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = 'rgba(249, 115, 22, 0.35)';
    ctx.beginPath();
    ctx.ellipse(98, 42, 28, 20, 0.18, 0, Math.PI * 2);
    ctx.fill();
  } else if (pattern === 'ruby_betta') {
    const g = ctx.createLinearGradient(0, 0, 256, 128);
    g.addColorStop(0, '#7f1d1d');
    g.addColorStop(0.38, '#dc2626');
    g.addColorStop(0.7, '#e11d48');
    g.addColorStop(1, '#4c1d95');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Iridescent overlapping ruby scales
    ctx.strokeStyle = 'rgba(251, 113, 133, 0.42)';
    ctx.lineWidth = 1.4;
    for (let y = 0; y < 136; y += 10) {
      const off = ((y / 10) % 2) * 8;
      for (let x = -8; x < 264; x += 16) {
        ctx.beginPath();
        ctx.arc(x + off, y, 7, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
      }
    }
    // Electric royal blue fin sheen edge
    ctx.fillStyle = 'rgba(59, 130, 246, 0.35)';
    ctx.fillRect(0, 0, 256, 14);
    ctx.fillRect(0, 114, 256, 14);
  } else if (pattern === 'regal_butterfly') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#f59e0b');
    g.addColorStop(0.42, '#facc15');
    g.addColorStop(0.85, '#fef08a');
    g.addColorStop(1, '#fef9c3');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Diagonal sapphire-blue & pearl stripes
    ctx.lineWidth = 7;
    for (let i = -2; i < 12; i++) {
      const x = i * 26;
      ctx.strokeStyle = '#1e3a8a';
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 42, 128);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(x + 6, 0);
      ctx.lineTo(x + 48, 128);
      ctx.stroke();
      ctx.lineWidth = 7;
    }
    // Crisp dark eye-mask bar
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(28, 0, 16, 128);
  } else if (pattern === 'blue_marlin') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#1e3a8a');
    g.addColorStop(0.28, '#2563eb');
    g.addColorStop(0.55, '#38bdf8');
    g.addColorStop(0.75, '#e0f2fe');
    g.addColorStop(1, '#f8fafc');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Subtle iridescent pale cobalt vertical flank bars
    ctx.fillStyle = 'rgba(186, 230, 253, 0.42)';
    for (let i = 0; i < 13; i++) {
      ctx.fillRect(16 + i * 18, 18, 5, 58);
    }
  } else if (pattern === 'blacktip_shark') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#6b6557');
    g.addColorStop(0.45, '#9c927d');
    g.addColorStop(0.65, '#f1ece2');
    g.addColorStop(1, '#ffffff');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Iconic dark charcoal flank band + fin-tip accent
    ctx.fillStyle = 'rgba(17, 24, 39, 0.85)';
    ctx.fillRect(0, 0, 256, 10);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.48)';
    ctx.beginPath();
    ctx.moveTo(40, 56);
    ctx.lineTo(220, 48);
    ctx.lineTo(220, 62);
    ctx.lineTo(40, 74);
    ctx.closePath();
    ctx.fill();
  } else if (pattern === 'discus_blue') {
    const g = ctx.createRadialGradient(128, 64, 14, 128, 64, 128);
    g.addColorStop(0, '#b45309');
    g.addColorStop(0.5, '#c2410c');
    g.addColorStop(0.85, '#7c2d12');
    g.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Undulating electric turquoise royal discus striations
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 3.6;
    for (let row = 8; row < 124; row += 10) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y = row + Math.sin(x * 0.055 + row * 0.14) * 4.5;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(224, 242, 254, 0.55)';
    ctx.lineWidth = 1.4;
    for (let row = 13; row < 120; row += 20) {
      ctx.beginPath();
      for (let x = 0; x <= 256; x += 8) {
        const y = row + Math.cos(x * 0.048 + row * 0.2) * 3.8;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  } else if (pattern === 'arowana_gold') {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#92400e');
    g.addColorStop(0.32, '#d97706');
    g.addColorStop(0.62, '#fbbf24');
    g.addColorStop(1, '#fef08a');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Overlapping 24k Asian Dragonfish scales
    for (let y = 6; y < 128; y += 16) {
      const off = ((y / 16) % 2) * 11;
      for (let x = -11; x < 268; x += 22) {
        ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
        ctx.beginPath();
        ctx.arc(x + off, y, 9.5, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.fill();
        ctx.strokeStyle = 'rgba(120, 53, 15, 0.72)';
        ctx.lineWidth = 1.8;
        ctx.stroke();
      }
    }
  } else if (pattern === 'eagle_ray') {
    const g = ctx.createRadialGradient(128, 64, 10, 128, 64, 138);
    g.addColorStop(0, '#0f2547');
    g.addColorStop(0.55, '#173664');
    g.addColorStop(1, '#091529');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
    // Crisp white eagle-ray ocelli & spots
    for (let i = 0; i < 64; i++) {
      const px = ((i * 53 + 17) % 236) + 10;
      const py = ((i * 31 + 11) % 108) + 10;
      const r = 2.6 + (i % 4) * 1.1;
      ctx.fillStyle = i % 5 === 0 ? 'rgba(224, 242, 254, 0.92)' : 'rgba(248, 250, 252, 0.85)';
      ctx.beginPath();
      ctx.ellipse(px, py, r * 1.15, r * 0.85, (i % 6) * 0.5, 0, Math.PI * 2);
      ctx.fill();
      if (i % 4 === 0) {
        ctx.fillStyle = '#0f2547';
        ctx.beginPath();
        ctx.ellipse(px, py, r * 0.48, r * 0.36, (i % 6) * 0.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  } else {
    const g = ctx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#1e293b');
    g.addColorStop(0.6, '#475569');
    g.addColorStop(1, '#f1f5f9');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 256, 128);
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.ClampToEdgeWrapping;
  patternTexCache.set(pattern, tex);
  return tex;
}

/** Builds a smooth tapered streamlined torpedo body along +Z (head at +Z, tail at -Z). */
function createStreamlinedBodyGeo(
  length: number,
  maxRadius: number,
  verticalAspect: number,
  segmentsZ = 18,
  radialSegs = 14
): THREE.BufferGeometry {
  const pts: THREE.Vector2[] = [];
  for (let i = 0; i <= segmentsZ; i++) {
    const t = i / segmentsZ; // 0 = tail, 1 = nose
    let r: number;
    if (t < 0.72) {
      // Smooth taper from tail peduncle to thick shoulder
      r = Math.pow(Math.sin((t / 0.72) * (Math.PI / 2)), 0.78) * 0.92 + 0.08;
    } else {
      // Sleek nose curve
      const nt = (t - 0.72) / 0.28;
      r = Math.cos(nt * (Math.PI / 2)) * 0.99 + 0.01;
    }
    const y = (t - 0.52) * length;
    pts.push(new THREE.Vector2(Math.max(0.012, r * maxRadius), y));
  }
  const geo = new THREE.LatheGeometry(pts, radialSegs);
  geo.rotateX(Math.PI / 2); // Lathe Y axis -> +Z head!
  geo.scale(0.86, verticalAspect, 1.0);
  geo.computeVertexNormals();
  return geo;
}

function createFinShapeGeo(points: [number, number][], depth = 0.04): THREE.ExtrudeGeometry {
  const s = new THREE.Shape();
  s.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) {
    s.lineTo(points[i][0], points[i][1]);
  }
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, {
    depth,
    bevelEnabled: true,
    bevelThickness: depth * 0.35,
    bevelSize: depth * 0.25,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

export function buildProceduralApexRig(
  species: FishSpecies,
  worldScale: number,
  castShadow: boolean
): ProceduralFishRig {
  const root = new THREE.Group();
  const inner = new THREE.Group();
  root.add(inner);

  const bodyPivot = new THREE.Group();
  inner.add(bodyPivot);

  const pattern = species.modelPattern ?? 'hammerhead';
  const eyeMat = new THREE.MeshStandardMaterial({
    color: pattern === 'leviathan' ? '#22d3ee' : '#09090b',
    emissive: pattern === 'leviathan' ? '#06b6d4' : '#000000',
    emissiveIntensity: pattern === 'leviathan' ? 2.1 : 0,
    roughness: 0.05,
    metalness: 0.2,
  });

  // Shared tail, wing & tentacle refs for silky procedural swimming motion
  const tailPivot = new THREE.Group();
  const midTailPivot = new THREE.Group();
  const leftPec = new THREE.Group();
  const rightPec = new THREE.Group();
  const jellyBell = new THREE.Group();
  const tentacleGroups: THREE.Group[] = [];
  const dorsalFlutter = new THREE.Group();

  const applyShadow = (obj: THREE.Object3D) => {
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        child.castShadow = castShadow;
        child.receiveShadow = false;
      }
    });
  };

  if (pattern === 'orca') {
    const blackMat = new THREE.MeshStandardMaterial({
      color: '#0d1420',
      roughness: 0.16,
      metalness: 0.14,
      envMapIntensity: 1.4,
    });
    const whiteMat = new THREE.MeshStandardMaterial({
      color: '#f8fafc',
      roughness: 0.22,
      metalness: 0.05,
    });

    // Main glossy body
    const hull = new THREE.Mesh(createStreamlinedBodyGeo(1.0, 0.23, 0.98, 20, 16), blackMat);
    hull.scale.set(0.92, 1.0, 1.0);
    bodyPivot.add(hull);

    // Iconic white ventral belly & chin
    const belly = new THREE.Mesh(createStreamlinedBodyGeo(0.84, 0.19, 0.56, 14, 12), whiteMat);
    belly.position.set(0, -0.095, 0.06);
    bodyPivot.add(belly);

    // Iconic white eye patches (left & right)
    const patchGeo = new THREE.SphereGeometry(0.058, 10, 8);
    patchGeo.scale(0.32, 0.62, 1.65);
    const lp = new THREE.Mesh(patchGeo, whiteMat);
    lp.position.set(0.145, 0.045, 0.27);
    lp.rotation.y = 0.22;
    const rp = lp.clone();
    rp.position.x = -0.145;
    rp.rotation.y = -0.22;
    bodyPivot.add(lp, rp);

    // Saddle patch behind dorsal fin
    const saddle = new THREE.Mesh(new THREE.SphereGeometry(0.12, 10, 8), new THREE.MeshStandardMaterial({ color: '#cbd5e1', roughness: 0.3 }));
    saddle.scale.set(1.2, 0.45, 1.15);
    saddle.position.set(0, 0.14, -0.06);
    bodyPivot.add(saddle);

    // Glossy eyes
    const eyeGeo = new THREE.SphereGeometry(0.018, 8, 8);
    const le = new THREE.Mesh(eyeGeo, eyeMat);
    le.position.set(0.145, 0.015, 0.34);
    const re = le.clone();
    re.position.x = -0.145;
    bodyPivot.add(le, re);

    // Tall iconic Orca dorsal fin
    const dorsalGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.08, 0.34],
        [0.14, 0.36],
        [0.19, 0.0],
      ],
      0.032
    );
    dorsalGeo.rotateY(Math.PI / 2);
    const dorsal = new THREE.Mesh(dorsalGeo, blackMat);
    dorsal.position.set(0, 0.28, 0.02);
    bodyPivot.add(dorsal);

    // Paddle-shaped pectoral flippers
    const pecGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.2, -0.08],
        [0.28, -0.18],
        [0.09, -0.15],
      ],
      0.024
    );
    const lpm = new THREE.Mesh(pecGeo, blackMat);
    lpm.rotation.set(Math.PI * 0.4, 0.1, -0.22);
    leftPec.position.set(0.13, -0.1, 0.14);
    leftPec.add(lpm);

    const rpm = lpm.clone();
    rpm.scale.x = -1;
    rpm.rotation.z = 0.22;
    rightPec.position.set(-0.13, -0.1, 0.14);
    rightPec.add(rpm);
    bodyPivot.add(leftPec, rightPec);

    // Animated horizontal fluke tail
    midTailPivot.position.set(0, 0, -0.34);
    const peduncle = new THREE.Mesh(createStreamlinedBodyGeo(0.28, 0.095, 0.9, 10, 10), blackMat);
    peduncle.position.set(0, 0, -0.08);
    midTailPivot.add(peduncle);

    tailPivot.position.set(0, 0, -0.17);
    const flukeGeo = createFinShapeGeo(
      [
        [-0.28, -0.07],
        [0, 0.06],
        [0.28, -0.07],
        [0.05, -0.02],
        [0, -0.05],
        [-0.05, -0.02],
      ],
      0.02
    );
    flukeGeo.rotateX(Math.PI / 2);
    const fluke = new THREE.Mesh(flukeGeo, blackMat);
    fluke.position.set(0, 0, -0.06);
    tailPivot.add(fluke);
    midTailPivot.add(tailPivot);
    bodyPivot.add(midTailPivot);
  } else if (pattern === 'hammerhead') {
    const topMat = new THREE.MeshStandardMaterial({
      color: '#4f6272',
      roughness: 0.28,
      metalness: 0.18,
      envMapIntensity: 1.3,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: '#e6edf3',
      roughness: 0.34,
      metalness: 0.05,
    });

    const hull = new THREE.Mesh(createStreamlinedBodyGeo(1.0, 0.16, 0.92, 18, 14), topMat);
    bodyPivot.add(hull);
    const belly = new THREE.Mesh(createStreamlinedBodyGeo(0.84, 0.135, 0.45, 12, 10), bellyMat);
    belly.position.set(0, -0.065, 0.04);
    bodyPivot.add(belly);

    // Iconic wide T-shaped cephalofoil hammerhead!
    const hammerGeo = new THREE.BoxGeometry(0.46, 0.058, 0.13);
    const hammer = new THREE.Mesh(hammerGeo, topMat);
    hammer.position.set(0, 0.015, 0.44);
    bodyPivot.add(hammer);

    // Rounded lateral eye pods
    const podGeo = new THREE.SphereGeometry(0.036, 8, 8);
    const lpod = new THREE.Mesh(podGeo, topMat);
    lpod.position.set(0.23, 0.015, 0.44);
    const rpod = lpod.clone();
    rpod.position.x = -0.23;
    bodyPivot.add(lpod, rpod);

    const eyeGeo = new THREE.SphereGeometry(0.02, 8, 8);
    const le = new THREE.Mesh(eyeGeo, eyeMat);
    le.position.set(0.258, 0.018, 0.452);
    const re = le.clone();
    re.position.x = -0.258;
    bodyPivot.add(le, re);

    // Tall sickle dorsal fin
    const dorsalGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.08, 0.32],
        [0.14, 0.34],
        [0.17, 0.0],
      ],
      0.02
    );
    dorsalGeo.rotateY(Math.PI / 2);
    const dorsal = new THREE.Mesh(dorsalGeo, topMat);
    dorsal.position.set(0, 0.21, 0.04);
    bodyPivot.add(dorsal);

    // Gill slits
    const gillMat = new THREE.MeshBasicMaterial({ color: '#1e293b' });
    for (let i = 0; i < 4; i++) {
      const gz = 0.22 - i * 0.034;
      const lg = new THREE.Mesh(new THREE.BoxGeometry(0.008, 0.085, 0.012), gillMat);
      lg.position.set(0.132, -0.005, gz);
      const rg = lg.clone();
      rg.position.x = -0.132;
      bodyPivot.add(lg, rg);
    }

    // Swept pectoral fins
    const pecGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.28, -0.08],
        [0.22, -0.16],
        [0.06, -0.08],
      ],
      0.018
    );
    const lpm = new THREE.Mesh(pecGeo, topMat);
    lpm.rotation.set(Math.PI * 0.44, 0.2, -0.18);
    leftPec.position.set(0.1, -0.075, 0.14);
    leftPec.add(lpm);
    const rpm = lpm.clone();
    rpm.scale.x = -1;
    rpm.rotation.z = 0.18;
    rightPec.position.set(-0.1, -0.075, 0.14);
    rightPec.add(rpm);
    bodyPivot.add(leftPec, rightPec);

    // Vertical crescent shark tail
    midTailPivot.position.set(0, 0, -0.34);
    const tailGeo = createFinShapeGeo(
      [
        [0, 0.04],
        [0.26, 0.3],
        [0.14, 0.0],
        [0.22, -0.18],
        [0, -0.04],
      ],
      0.018
    );
    tailGeo.rotateY(Math.PI / 2);
    tailPivot.position.set(0, 0, -0.08);
    const tailMesh = new THREE.Mesh(tailGeo, topMat);
    tailMesh.position.set(0, 0.05, -0.1);
    tailPivot.add(tailMesh);
    midTailPivot.add(tailPivot);
    bodyPivot.add(midTailPivot);
  } else if (pattern === 'discus_blue') {
    const discMat = new THREE.MeshStandardMaterial({
      map: getPatternTexture('discus_blue'),
      roughness: 0.18,
      metalness: 0.25,
      envMapIntensity: 1.4,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: '#0891b2',
      emissive: '#0e7490',
      emissiveIntensity: 0.22,
      roughness: 0.24,
      transparent: true,
      opacity: 0.88,
      side: THREE.DoubleSide,
    });
    const rimMat = new THREE.MeshStandardMaterial({
      color: '#e11d48',
      roughness: 0.28,
      metalness: 0.15,
    });

    // Laterally compressed high circular disc body
    const hull = new THREE.Mesh(new THREE.SphereGeometry(0.36, 22, 18), discMat);
    hull.scale.set(0.28, 1.06, 1.08);
    bodyPivot.add(hull);

    // Subtle snout contour
    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), discMat);
    snout.scale.set(0.55, 0.78, 1.05);
    snout.position.set(0, -0.02, 0.36);
    bodyPivot.add(snout);

    // Glowing ruby-ringed discus eyes
    const rubyRingGeo = new THREE.TorusGeometry(0.036, 0.011, 8, 14);
    rubyRingGeo.rotateY(Math.PI / 2);
    const pupilGeo = new THREE.SphereGeometry(0.026, 8, 8);
    const lr = new THREE.Mesh(rubyRingGeo, rimMat);
    lr.position.set(0.072, 0.06, 0.25);
    const rr = lr.clone();
    rr.position.x = -0.072;
    const le = new THREE.Mesh(pupilGeo, eyeMat);
    le.position.set(0.078, 0.06, 0.25);
    const re = le.clone();
    re.position.x = -0.078;
    bodyPivot.add(lr, rr, le, re);

    // Sweeping curved dorsal & anal ribbon fins
    const dorsalArc = createFinShapeGeo(
      [
        [0.2, 0.28],
        [0.02, 0.44],
        [-0.24, 0.46],
        [-0.4, 0.34],
        [-0.3, 0.18],
        [0.14, 0.22],
      ],
      0.016
    );
    dorsalArc.rotateY(Math.PI / 2);
    const dm = new THREE.Mesh(dorsalArc, finMat);
    dm.position.set(0, 0.32, -0.08);
    bodyPivot.add(dm);

    const analArc = dm.clone();
    analArc.scale.y = -0.92;
    analArc.position.y = -0.3;
    bodyPivot.add(analArc);

    // Delicate trailing ventral filaments
    const feelerGeo = new THREE.ConeGeometry(0.012, 0.28, 6);
    const lf = new THREE.Mesh(feelerGeo, finMat);
    lf.position.set(0.025, -0.38, 0.1);
    lf.rotation.x = Math.PI - 0.36;
    const rf = lf.clone();
    rf.position.x = -0.025;
    bodyPivot.add(lf, rf);

    // Delicate side pectoral fins
    const pecGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.16, -0.04],
        [0.13, -0.14],
        [0.02, -0.1],
      ],
      0.009
    );
    const lp = new THREE.Mesh(pecGeo, finMat);
    lp.rotation.set(0, -0.45, 0);
    leftPec.position.set(0.085, -0.04, 0.1);
    leftPec.add(lp);
    const rp = lp.clone();
    rp.scale.x = -1;
    rp.rotation.y = 0.45;
    rightPec.position.set(-0.085, -0.04, 0.1);
    rightPec.add(rp);
    bodyPivot.add(leftPec, rightPec);

    // Translucent fan tail
    midTailPivot.position.set(0, 0, -0.35);
    tailPivot.position.set(0, 0, -0.02);
    const tailFan = createFinShapeGeo(
      [
        [0, 0.04],
        [0.24, 0.2],
        [0.28, 0],
        [0.24, -0.2],
        [0, -0.04],
      ],
      0.012
    );
    tailFan.rotateY(Math.PI / 2);
    const tm = new THREE.Mesh(tailFan, finMat);
    tm.position.set(0, 0, -0.14);
    tailPivot.add(tm);
    midTailPivot.add(tailPivot);
    bodyPivot.add(midTailPivot);
  } else if (pattern === 'arowana_gold') {
    const scaleMat = new THREE.MeshStandardMaterial({
      map: getPatternTexture('arowana_gold'),
      color: '#fde68a',
      roughness: 0.18,
      metalness: 0.72,
      emissive: '#78350f',
      emissiveIntensity: 0.18,
      envMapIntensity: 1.5,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      emissive: '#b45309',
      emissiveIntensity: 0.24,
      roughness: 0.28,
      metalness: 0.35,
      transparent: true,
      opacity: 0.9,
      side: THREE.DoubleSide,
    });

    // Sleek elongated muscular dragonfish body
    const hull = new THREE.Mesh(createStreamlinedBodyGeo(1.08, 0.14, 1.38, 22, 16), scaleMat);
    hull.scale.set(0.76, 1.0, 1.0);
    bodyPivot.add(hull);

    // Upturned dragon jaw
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.055, 0.14), scaleMat);
    jaw.position.set(0, 0.025, 0.49);
    jaw.rotation.x = -0.35;
    bodyPivot.add(jaw);

    // Twin iconic chin barbels
    const barbelGeo = new THREE.ConeGeometry(0.01, 0.14, 5);
    const lb = new THREE.Mesh(barbelGeo, finMat);
    lb.position.set(0.035, 0.025, 0.56);
    lb.rotation.set(Math.PI * 0.42, 0.25, -0.2);
    const rb = lb.clone();
    rb.position.x = -0.035;
    rb.rotation.y = -0.25;
    rb.rotation.z = 0.2;
    bodyPivot.add(lb, rb);

    // Golden-rimmed glossy eyes
    const irisMat = new THREE.MeshStandardMaterial({ color: '#fbbf24', metalness: 0.6, roughness: 0.2 });
    const leRing = new THREE.Mesh(new THREE.SphereGeometry(0.03, 8, 8), irisMat);
    leRing.position.set(0.072, 0.065, 0.37);
    const reRing = leRing.clone();
    reRing.position.x = -0.072;
    const le = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 8), eyeMat);
    le.position.set(0.088, 0.065, 0.378);
    const re = le.clone();
    re.position.x = -0.088;
    bodyPivot.add(leRing, reRing, le, re);

    // Sweeping golden pectoral wing-fins
    const pecGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.24, -0.04],
        [0.28, -0.14],
        [0.05, -0.08],
      ],
      0.01
    );
    const lp = new THREE.Mesh(pecGeo, finMat);
    lp.rotation.set(Math.PI * 0.36, 0.28, -0.15);
    leftPec.position.set(0.075, -0.065, 0.22);
    leftPec.add(lp);
    const rp = lp.clone();
    rp.scale.x = -1;
    rp.rotation.y = -0.28;
    rp.rotation.z = 0.15;
    rightPec.position.set(-0.075, -0.065, 0.22);
    rightPec.add(rp);
    bodyPivot.add(leftPec, rightPec);

    // Rear rippling ribbon fins + fan tail
    midTailPivot.position.set(0, 0, -0.2);
    const dorsalRib = createFinShapeGeo(
      [
        [0.04, 0.09],
        [0.34, 0.18],
        [0.38, 0.08],
        [0.04, 0.06],
      ],
      0.012
    );
    dorsalRib.rotateY(Math.PI / 2);
    const dr = new THREE.Mesh(dorsalRib, finMat);
    dr.position.set(0, 0.14, -0.16);
    midTailPivot.add(dr);

    const analRib = createFinShapeGeo(
      [
        [0.0, -0.07],
        [0.36, -0.19],
        [0.42, -0.07],
        [0.0, -0.05],
      ],
      0.012
    );
    analRib.rotateY(Math.PI / 2);
    const ar = new THREE.Mesh(analRib, finMat);
    ar.position.set(0, -0.14, -0.14);
    midTailPivot.add(ar);

    const seg2 = new THREE.Mesh(createStreamlinedBodyGeo(0.26, 0.09, 1.35, 10, 10), scaleMat);
    seg2.scale.set(0.7, 1, 1);
    seg2.position.set(0, 0, -0.14);
    midTailPivot.add(seg2);

    tailPivot.position.set(0, 0, -0.26);
    const fanGeo = createFinShapeGeo(
      [
        [0, 0.06],
        [0.2, 0.18],
        [0.26, 0],
        [0.2, -0.18],
        [0, -0.06],
      ],
      0.012
    );
    fanGeo.rotateY(Math.PI / 2);
    const fan = new THREE.Mesh(fanGeo, finMat);
    fan.position.set(0, 0, -0.12);
    tailPivot.add(fan);
    midTailPivot.add(tailPivot);
    bodyPivot.add(midTailPivot);
  } else if (pattern === 'seahorse_gold') {
    const bodyMat = new THREE.MeshStandardMaterial({
      color: '#f59e0b',
      roughness: 0.3,
      metalness: 0.28,
      emissive: '#78350f',
      emissiveIntensity: 0.14,
      envMapIntensity: 1.25,
    });
    const ridgeMat = new THREE.MeshStandardMaterial({
      color: '#fde047',
      roughness: 0.28,
      metalness: 0.35,
    });
    const finMat = new THREE.MeshStandardMaterial({
      color: '#fef08a',
      transparent: true,
      opacity: 0.72,
      roughness: 0.22,
      side: THREE.DoubleSide,
    });

    // Iconic upright S-curve armored seahorse body
    const spineCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.34, 0.08),
      new THREE.Vector3(0, 0.18, 0.04),
      new THREE.Vector3(0, 0.02, 0.11),
      new THREE.Vector3(0, -0.16, 0.03),
      new THREE.Vector3(0, -0.32, -0.04),
      new THREE.Vector3(0, -0.42, 0.05),
      new THREE.Vector3(0, -0.38, 0.14),
      new THREE.Vector3(0, -0.3, 0.11),
    ]);
    const tubePts = spineCurve.getPoints(26);
    const radii = [
      0.085, 0.072, 0.068, 0.078, 0.095, 0.112, 0.122, 0.126, 0.125, 0.118,
      0.106, 0.092, 0.078, 0.064, 0.054, 0.046, 0.04, 0.035, 0.03, 0.026,
      0.022, 0.019, 0.016, 0.014, 0.012, 0.01, 0.008,
    ];
    for (let i = 0; i < tubePts.length - 1; i++) {
      const r = radii[Math.min(i, radii.length - 1)];
      const seg = new THREE.Mesh(
        new THREE.SphereGeometry(r, 10, 8),
        i % 3 === 0 ? ridgeMat : bodyMat
      );
      seg.position.copy(tubePts[i]);
      seg.scale.set(0.88, 0.96, 1.02);
      bodyPivot.add(seg);
    }

    // Horse-like arched head & tubular snout pointing forward (+Z)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), bodyMat);
    head.position.set(0, 0.36, 0.1);
    head.scale.set(0.78, 0.9, 1.12);
    bodyPivot.add(head);

    const snout = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.038, 0.24, 10), bodyMat);
    snout.rotation.x = Math.PI * 0.52;
    snout.position.set(0, 0.34, 0.27);
    bodyPivot.add(snout);

    const snoutTip = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.007, 6, 10), ridgeMat);
    snoutTip.position.set(0, 0.335, 0.39);
    bodyPivot.add(snoutTip);

    // Coronet crown
    const crown = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.09, 6), ridgeMat);
    crown.position.set(0, 0.46, 0.06);
    crown.rotation.x = -0.3;
    bodyPivot.add(crown);

    // Glossy side eyes
    const le = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 8), eyeMat);
    le.position.set(0.072, 0.38, 0.14);
    const re = le.clone();
    re.position.x = -0.072;
    bodyPivot.add(le, re);

    // Fluttering translucent dorsal fan fin
    const dGeo = createFinShapeGeo(
      [
        [0, 0.08],
        [0.14, 0.12],
        [0.16, -0.04],
        [0.02, -0.08],
      ],
      0.008
    );
    dGeo.rotateY(Math.PI / 2);
    const dm = new THREE.Mesh(dGeo, finMat);
    dm.position.set(0, 0, -0.06);
    dorsalFlutter.position.set(0, -0.04, -0.03);
    dorsalFlutter.add(dm);
    bodyPivot.add(dorsalFlutter);

    // Tiny ear-like pectoral fins
    const earGeo = new THREE.CircleGeometry(0.045, 8);
    const lp = new THREE.Mesh(earGeo, finMat);
    lp.rotation.y = Math.PI * 0.4;
    leftPec.position.set(0.078, 0.28, 0.02);
    leftPec.add(lp);
    const rp = lp.clone();
    rp.rotation.y = -Math.PI * 0.4;
    rightPec.position.set(-0.078, 0.28, 0.02);
    rightPec.add(rp);
    bodyPivot.add(leftPec, rightPec);
  } else if (pattern === 'jellyfish_moon') {
    const bellMat = new THREE.MeshStandardMaterial({
      color: '#bae6fd',
      emissive: '#38bdf8',
      emissiveIntensity: 0.65,
      roughness: 0.1,
      metalness: 0.08,
      transparent: true,
      opacity: 0.64,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    const gonadMat = new THREE.MeshStandardMaterial({
      color: '#f9a8d4',
      emissive: '#ec4899',
      emissiveIntensity: 0.95,
      roughness: 0.15,
      transparent: true,
      opacity: 0.9,
    });
    const tentMat = new THREE.MeshStandardMaterial({
      color: '#e0f2fe',
      emissive: '#67e8f9',
      emissiveIntensity: 0.72,
      roughness: 0.2,
      transparent: true,
      opacity: 0.68,
      side: THREE.DoubleSide,
    });

    // Translucent hemispherical dome bell
    const domePts: THREE.Vector2[] = [];
    for (let i = 0; i <= 14; i++) {
      const a = (i / 14) * (Math.PI * 0.56);
      domePts.push(new THREE.Vector2(Math.sin(a) * 0.34, Math.cos(a) * 0.26));
    }
    const bellGeo = new THREE.LatheGeometry(domePts, 24);
    const bellMesh = new THREE.Mesh(bellGeo, bellMat);
    bellMesh.position.y = 0.08;
    jellyBell.add(bellMesh);

    // Subtle glowing bell rim ring
    const rim = new THREE.Mesh(
      new THREE.TorusGeometry(0.328, 0.014, 8, 28),
      new THREE.MeshStandardMaterial({
        color: '#e0f2fe',
        emissive: '#38bdf8',
        emissiveIntensity: 1.15,
        transparent: true,
        opacity: 0.78,
      })
    );
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.03;
    jellyBell.add(rim);

    // Iconic 4-leaf clover glowing moon-jelly gonad rings inside the bell
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
      const gRing = new THREE.Mesh(new THREE.TorusGeometry(0.068, 0.015, 8, 16), gonadMat);
      gRing.rotation.x = Math.PI / 2;
      gRing.position.set(Math.cos(a) * 0.095, 0.14, Math.sin(a) * 0.095);
      jellyBell.add(gRing);
    }

    bodyPivot.add(jellyBell);

    // 4 frilly flowing oral arms
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const grp = new THREE.Group();
      grp.position.set(Math.cos(a) * 0.06, 0.04, Math.sin(a) * 0.06);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * 0.04, -0.18, Math.sin(a) * 0.04),
        new THREE.Vector3(-Math.cos(a) * 0.03, -0.38, -Math.sin(a) * 0.03),
        new THREE.Vector3(Math.cos(a) * 0.02, -0.58, Math.sin(a) * 0.02),
      ]);
      const arm = new THREE.Mesh(new THREE.TubeGeometry(curve, 12, 0.022, 6, false), gonadMat);
      arm.scale.set(0.6, 1, 1.3);
      grp.add(arm);
      bodyPivot.add(grp);
      tentacleGroups.push(grp);
    }

    // 10 slender trailing tentacles around the bell edge
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const grp = new THREE.Group();
      grp.position.set(Math.cos(a) * 0.3, 0.03, Math.sin(a) * 0.3);
      const len = 0.42 + (i % 3) * 0.1;
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(Math.cos(a) * 0.03, -len * 0.35, Math.sin(a) * 0.03),
        new THREE.Vector3(-Math.cos(a) * 0.02, -len * 0.72, -Math.sin(a) * 0.02),
        new THREE.Vector3(0, -len, 0),
      ]);
      const tMesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.0085, 5, false), tentMat);
      grp.add(tMesh);
      bodyPivot.add(grp);
      tentacleGroups.push(grp);
    }
  } else if (pattern === 'eagle_ray') {
    const topMat = new THREE.MeshStandardMaterial({
      map: getPatternTexture('eagle_ray'),
      roughness: 0.24,
      metalness: 0.18,
      envMapIntensity: 1.3,
    });
    const bellyMat = new THREE.MeshStandardMaterial({
      color: '#f1f5f9',
      roughness: 0.32,
      metalness: 0.04,
    });

    // Sleek central body
    const core = new THREE.Mesh(createStreamlinedBodyGeo(0.76, 0.125, 0.56, 16, 12), topMat);
    core.scale.set(1.25, 0.85, 1.0);
    bodyPivot.add(core);
    const belly = new THREE.Mesh(createStreamlinedBodyGeo(0.68, 0.11, 0.34, 12, 10), bellyMat);
    belly.position.set(0, -0.045, 0.02);
    belly.scale.set(1.2, 0.8, 1.0);
    bodyPivot.add(belly);

    // Iconic raised duckbill snout & head
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), topMat);
    head.position.set(0, 0.038, 0.32);
    head.scale.set(1.0, 0.64, 1.35);
    bodyPivot.add(head);

    const snout = new THREE.Mesh(new THREE.SphereGeometry(0.068, 10, 8), topMat);
    snout.position.set(0, 0.012, 0.45);
    snout.scale.set(1.05, 0.42, 1.2);
    bodyPivot.add(snout);

    const le = new THREE.Mesh(new THREE.SphereGeometry(0.022, 8, 8), eyeMat);
    le.position.set(0.095, 0.052, 0.34);
    const re = le.clone();
    re.position.x = -0.095;
    bodyPivot.add(le, re);

    // Sweeping diamond wings (left & right animated flapping pivots)
    const wingGeo = createFinShapeGeo(
      [
        [0, 0.22],
        [0.14, 0.16],
        [0.58, -0.1],
        [0.44, -0.22],
        [0.08, -0.28],
        [0, -0.2],
      ],
      0.032
    );
    wingGeo.rotateX(Math.PI / 2);

    const lw = new THREE.Mesh(wingGeo, topMat);
    lw.position.set(0.28, -0.005, 0.02);
    leftPec.position.set(0.06, 0, 0);
    leftPec.add(lw);

    const rw = lw.clone();
    rw.scale.x = -1;
    rw.position.set(-0.28, -0.005, 0.02);
    rightPec.position.set(-0.06, 0, 0);
    rightPec.add(rw);
    bodyPivot.add(leftPec, rightPec);

    // Long slender graceful whip tail
    midTailPivot.position.set(0, 0, -0.3);
    const tailCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, -0.01, -0.32),
      new THREE.Vector3(0, 0.01, -0.68),
      new THREE.Vector3(0, -0.015, -1.04),
    ]);
    const whip = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 14, 0.014, 6, false), topMat);
    const tipGeo = new THREE.ConeGeometry(0.014, 0.18, 6);
    tipGeo.rotateX(-Math.PI / 2);
    const tip = new THREE.Mesh(tipGeo, topMat);
    tip.position.set(0, -0.015, -1.12);
    midTailPivot.add(whip, tip);
    bodyPivot.add(midTailPivot);
  } else {
    // Abyssal Leviathan ★ — bioluminescent deep-sea dragon-shark
    const skinMat = new THREE.MeshStandardMaterial({
      color: '#0d1526',
      map: getPatternTexture('leviathan'),
      roughness: 0.22,
      metalness: 0.45,
      emissive: '#083344',
      emissiveIntensity: 0.45,
    });
    const glowMat = new THREE.MeshStandardMaterial({
      color: '#67e8f9',
      emissive: '#06b6d4',
      emissiveIntensity: 1.9,
      roughness: 0.12,
    });

    const hull = new THREE.Mesh(createStreamlinedBodyGeo(1.06, 0.19, 0.94, 20, 14), skinMat);
    bodyPivot.add(hull);

    // Glowing dorsal crest spines
    for (let i = 0; i < 6; i++) {
      const spH = i === 1 ? 0.34 : Math.max(0.11, 0.26 - i * 0.032);
      const spine = new THREE.Mesh(new THREE.ConeGeometry(0.028, spH, 6), i % 2 === 0 ? glowMat : skinMat);
      spine.position.set(0, 0.14 + spH * 0.38, 0.2 - i * 0.13);
      spine.rotation.x = -0.35;
      bodyPivot.add(spine);
    }

    // Glowing eyes
    const eyeGeo = new THREE.SphereGeometry(0.028, 8, 8);
    const le = new THREE.Mesh(eyeGeo, eyeMat);
    le.position.set(0.115, 0.055, 0.36);
    const re = le.clone();
    re.position.x = -0.115;
    bodyPivot.add(le, re);

    // Winged pectoral fins with glowing edge
    const wingGeo = createFinShapeGeo(
      [
        [0, 0],
        [0.42, -0.05],
        [0.34, -0.2],
        [0.08, -0.1],
      ],
      0.02
    );
    const lw = new THREE.Mesh(wingGeo, skinMat);
    lw.rotation.set(Math.PI * 0.42, 0.16, -0.14);
    leftPec.position.set(0.12, -0.06, 0.14);
    leftPec.add(lw);
    const rw = lw.clone();
    rw.scale.x = -1;
    rw.rotation.z = 0.14;
    rightPec.position.set(-0.12, -0.06, 0.14);
    rightPec.add(rw);
    bodyPivot.add(leftPec, rightPec);

    // Glowing jaw horns / feelers
    const hGeo = new THREE.ConeGeometry(0.018, 0.18, 5);
    const lh = new THREE.Mesh(hGeo, glowMat);
    lh.position.set(0.08, 0.08, 0.42);
    lh.rotation.set(0.9, 0, -0.35);
    const rh = lh.clone();
    rh.position.x = -0.08;
    rh.rotation.z = 0.35;
    bodyPivot.add(lh, rh);

    // Massive split glowing tail
    midTailPivot.position.set(0, 0, -0.38);
    const tailGeo = createFinShapeGeo(
      [
        [0, 0.05],
        [0.34, 0.34],
        [0.14, 0.02],
        [0.3, -0.26],
        [0, -0.04],
      ],
      0.022
    );
    tailGeo.rotateY(Math.PI / 2);
    tailPivot.position.set(0, 0, -0.08);
    const tm = new THREE.Mesh(tailGeo, glowMat);
    tm.position.set(0, 0.04, -0.12);
    tailPivot.add(tm);
    midTailPivot.add(tailPivot);
    bodyPivot.add(midTailPivot);
  }

  applyShadow(inner);
  inner.scale.setScalar(worldScale);

  let phase = Math.random() * Math.PI * 2;
  const isHorizontalTail = pattern === 'orca';

  return {
    root,
    inner,
    update(dt: number, speedMult = 1) {
      phase += dt * 4.2 * speedMult;
      const sway = Math.sin(phase);
      if (pattern === 'jellyfish_moon') {
        const pulse = Math.sin(phase * 0.58);
        const sx = 1 + pulse * 0.11;
        const sy = 1 - pulse * 0.09;
        jellyBell.scale.set(sx, sy, sx);
        bodyPivot.position.y = Math.sin(phase * 0.58 - 0.5) * 0.07;
        bodyPivot.rotation.z = Math.sin(phase * 0.25) * 0.08;
        for (let i = 0; i < tentacleGroups.length; i++) {
          const tg = tentacleGroups[i];
          tg.rotation.x = Math.sin(phase * 0.65 + i * 0.7) * 0.14;
          tg.rotation.z = Math.cos(phase * 0.55 + i * 0.9) * 0.12;
        }
      } else if (pattern === 'eagle_ray') {
        const flap = Math.sin(phase * 0.65);
        leftPec.rotation.z = flap * 0.34;
        rightPec.rotation.z = -flap * 0.34;
        bodyPivot.position.y = Math.sin(phase * 0.65 - 0.4) * 0.035;
        bodyPivot.rotation.x = Math.cos(phase * 0.65) * 0.045;
        midTailPivot.rotation.y = Math.sin(phase * 0.85) * 0.12;
        midTailPivot.rotation.x = Math.sin(phase * 0.65 - 0.6) * 0.08;
      } else if (pattern === 'seahorse_gold') {
        bodyPivot.position.y = Math.sin(phase * 0.5) * 0.05;
        bodyPivot.rotation.x = Math.sin(phase * 0.4) * 0.06;
        dorsalFlutter.rotation.y = Math.sin(phase * 3.2) * 0.4;
        leftPec.rotation.y = Math.sin(phase * 2.6) * 0.3;
        rightPec.rotation.y = -Math.sin(phase * 2.6) * 0.3;
      } else if (isHorizontalTail) {
        midTailPivot.rotation.x = sway * 0.14;
        tailPivot.rotation.x = Math.sin(phase - 0.7) * 0.24;
        bodyPivot.rotation.x = Math.sin(phase + 0.3) * 0.035;
        leftPec.rotation.z = Math.sin(phase * 0.65) * 0.1;
        rightPec.rotation.z = -Math.sin(phase * 0.65) * 0.1;
      } else {
        midTailPivot.rotation.y = sway * (pattern === 'discus_blue' ? 0.13 : 0.18);
        tailPivot.rotation.y = Math.sin(phase - 0.75) * (pattern === 'arowana_gold' ? 0.3 : 0.24);
        bodyPivot.rotation.y = Math.sin(phase + 0.4) * (pattern === 'arowana_gold' ? 0.055 : 0.038);
        leftPec.rotation.z = Math.sin(phase * 0.85) * 0.14;
        rightPec.rotation.z = -Math.sin(phase * 0.85) * 0.14;
      }
    },
  };
}
