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

  // Shared tail & pectoral refs for silky procedural swimming motion
  const tailPivot = new THREE.Group();
  const midTailPivot = new THREE.Group();
  const leftPec = new THREE.Group();
  const rightPec = new THREE.Group();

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
      phase += dt * 4.4 * speedMult;
      const sway = Math.sin(phase);
      if (isHorizontalTail) {
        midTailPivot.rotation.x = sway * 0.14;
        tailPivot.rotation.x = Math.sin(phase - 0.7) * 0.24;
        bodyPivot.rotation.x = Math.sin(phase + 0.3) * 0.035;
      } else {
        midTailPivot.rotation.y = sway * 0.18;
        tailPivot.rotation.y = Math.sin(phase - 0.75) * 0.28;
        bodyPivot.rotation.y = Math.sin(phase + 0.4) * 0.045;
      }
      leftPec.rotation.z = Math.sin(phase * 0.65) * 0.1;
      rightPec.rotation.z = -Math.sin(phase * 0.65) * 0.1;
    },
  };
}
