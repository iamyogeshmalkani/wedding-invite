/**
 * Shaadi: a mandap of four pillars, marigold valances and garlands, a sacred
 * fire (a banded, hard-edged shader flame plus a few rising sparks and a
 * flickering point light), and the seven pheras: seven rings of dots that are
 * laid down around the fire as you scroll, with the couple walking the leading edge.
 * As the rounds begin the camera lifts to look down on the circle.
 */
import * as THREE from 'three';
import {
  clamp, lerp, smoothstep, rng, lambert, standard, put, lathe, BRASS, blob, makeRangoli, rangoliDecal,
  garlandPoints, marigoldStrands, cullByStation,
} from './common.js';

const FLAME_VERT = /* glsl */`
uniform float uTime, uSeed;
varying vec2 vUv;
void main() {
  vUv = uv;
  vec3 p = position;
  p.x *= 1.0 - uv.y * 0.6;
  p.x += sin(uv.y * 4.5 + uTime * 5.0 + uSeed) * 0.09 * uv.y + sin(uv.y * 9.0 - uTime * 7.0 + uSeed * 2.0) * 0.03 * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}`;
const FLAME_FRAG = /* glsl */`
uniform float uTime, uSeed;
uniform vec3 uC0, uC1, uC2, uC3;
varying vec2 vUv;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main() {
  float d = abs(vUv.x - 0.5) * 2.0;
  float n = noise(vec2(vUv.x * 3.0 + uSeed, vUv.y * 2.6 - uTime * 2.4)) - 0.5;
  float f = (1.0 - vUv.y) * (1.0 - d * (0.55 + 0.9 * vUv.y)) + n * 0.5;
  if (f < 0.16) discard;
  vec3 col = uC3;
  if (f > 0.30) col = uC2;
  if (f > 0.52) col = uC1;
  if (f > 0.74) col = uC0;
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

export function createShaadi(ctx) {
  const { scene, reduced, world, ids, tier, lights, n } = ctx;
  const Z = world.setZ.shaadi;
  const k = ids.indexOf('shaadi');
  const R = rng(947);
  const g = new THREE.Group();
  scene.add(g);
  const brass = standard(BRASS, { metalness: 0.5, roughness: 0.4 });
  const ivory = lambert('#ece0c4');
  const dummy = new THREE.Object3D();
  const PLAT = 0.35;

  /* ---- floor rangoli and platform */
  const rg = makeRangoli(tier.name === 'low' ? 512 : 1024, ['#b3261e', '#f2c14e', '#fbecd0', '#e8860f'], 16, 9);
  g.add(rangoliDecal(8.4, rg, 0, Z));
  put(g, new THREE.BoxGeometry(8.6, PLAT, 8.6), ivory, 0, PLAT / 2, Z);
  put(g, new THREE.BoxGeometry(8.8, 0.07, 8.8), brass, 0, PLAT - 0.02, Z);
  put(g, new THREE.BoxGeometry(3.4, 0.18, 0.9), ivory, 0, 0.09, Z + 4.9);
  put(g, new THREE.RingGeometry(3.3, 3.38, 64).rotateX(-Math.PI / 2), lambert('#c9993a', { side: THREE.DoubleSide }), 0, PLAT + 0.012, Z);
  g.add(blob(0, Z, 11, 11, 0.35));

  /* ---- pillars */
  const pillarGeo = lathe([[0.4, 0], [0.4, 0.18], [0.27, 0.34], [0.27, 1.3], [0.34, 1.46], [0.27, 1.62], [0.27, 3.5], [0.34, 3.66], [0.27, 3.82], [0.27, 4.45], [0.44, 4.7], [0.52, 5.0]], 12);
  const pillarXZ = [[-3.5, -3.5], [3.5, -3.5], [-3.5, 3.5], [3.5, 3.5]];
  const spiral = [];
  pillarXZ.forEach(([x, z]) => {
    put(g, new THREE.BoxGeometry(1.0, 0.4, 1.0), ivory, x, PLAT + 0.2, Z + z);
    put(g, pillarGeo, ivory, x, PLAT + 0.4, Z + z);
    put(g, new THREE.BoxGeometry(1.15, 0.26, 1.15), brass, x, PLAT + 0.4 + 5.1, Z + z);
    const strand = [];
    const turns = 4, steps = n(34, 14);
    for (let i = 0; i < steps; i++) {
      const t = i / (steps - 1), a = t * turns * Math.PI * 2;
      strand.push({ x: x + Math.cos(a) * 0.36, y: PLAT + 0.8 + t * 3.7, z: Z + z + Math.sin(a) * 0.36, s: 0.82 });
    }
    spiral.push(strand);
  });
  const TOP = PLAT + 5.6;

  /* ---- roof frame, red perimeter cloth, valances and fringes
     (the frame and cloth sit in one group that dissolves while the camera
     lifts to look down on the pheras) */
  const roof = new THREE.Group();
  g.add(roof);
  const roofMats = [];
  const roofMat = (m) => { m.transparent = true; roofMats.push(m); return m; };
  const beamMat = roofMat(lambert('#b8892f'));
  const roofBrass = roofMat(standard(BRASS, { metalness: 0.5, roughness: 0.4 }));
  for (const sx of [-1, 1]) {
    put(roof, new THREE.BoxGeometry(8.0, 0.3, 0.3), beamMat, 0, TOP + 0.15, Z + sx * 3.5);
    put(roof, new THREE.BoxGeometry(0.3, 0.3, 8.0), beamMat, sx * 3.5, TOP + 0.15, Z);
  }
  put(roof, new THREE.BoxGeometry(0.2, 0.2, 7.2), beamMat, 0, TOP + 0.1, Z);
  put(roof, new THREE.BoxGeometry(7.2, 0.2, 0.2), beamMat, 0, TOP + 0.1, Z);
  const clothMat = roofMat(lambert('#a3231f', { side: THREE.DoubleSide }));
  const cloth = [[0, 1], [0, -1], [1, 0], [-1, 0]];
  cloth.forEach(([cx, cz]) => {
    const along = 8.0;
    put(roof, new THREE.BoxGeometry(cx ? 1.5 : along, 0.06, cx ? along : 1.5), clothMat, cx * 2.8, TOP + 0.32, Z + cz * 2.8);
    put(roof, new THREE.BoxGeometry(cx ? 0.12 : along, 0.1, cx ? along : 0.12), roofBrass, cx * 2.05, TOP + 0.34, Z + cz * 2.05);
  });
  // valance: alternating pennants hanging from each outer beam
  const palette = ['#f08a1c', '#fbecd0', '#b3261e', '#f2c14e'].map((c) => new THREE.Color(c));
  const PER = 15, sides = 4;
  const stripGeo = new THREE.BoxGeometry(0.5, 0.8, 0.05).translate(0, -0.4, 0);
  const tipGeo = new THREE.ConeGeometry(0.355, 0.5, 4).rotateY(Math.PI / 4).rotateX(Math.PI).scale(1, 1, 0.14).translate(0, -1.05, 0);
  const strips = new THREE.InstancedMesh(stripGeo, roofMat(lambert('#ffffff')), PER * sides);
  const tips = new THREE.InstancedMesh(tipGeo, roofMat(lambert('#ffffff')), PER * sides);
  const fringe = [];
  let idx = 0;
  for (let s = 0; s < sides; s++) {
    const alongX = s < 2;
    const sign = s % 2 ? -1 : 1;
    for (let i = 0; i < PER; i++) {
      const t = lerp(-3.75, 3.75, i / (PER - 1));
      dummy.position.set(alongX ? t : sign * 3.5, TOP, alongX ? Z + sign * 3.5 : Z + t);
      dummy.rotation.set(0, alongX ? 0 : Math.PI / 2, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      strips.setMatrixAt(idx, dummy.matrix); tips.setMatrixAt(idx, dummy.matrix);
      const c = palette[i % 4];
      strips.setColorAt(idx, c); tips.setColorAt(idx, c);
      idx++;
      // marigold fringe hanging a little below each pennant
      if (i % 2 === 0) {
        const strand = [];
        for (let q = 0; q < 3; q++) strand.push({ x: dummy.position.x, y: TOP - 1.35 - q * 0.22, z: dummy.position.z, s: 0.8 });
        fringe.push(strand);
      }
    }
  }
  roof.add(strips, tips);
  // garlands swagged between the pillar tops, and spirals up the pillars
  const swag = [];
  const corners = pillarXZ.map(([x, z]) => new THREE.Vector3(x, TOP - 0.2, Z + z));
  [[0, 1], [2, 3], [0, 2], [1, 3]].forEach(([a, b]) => {
    const len = corners[a].distanceTo(corners[b]);
    swag.push(garlandPoints(corners[a], corners[b], 0.55, Math.round(len / (0.25 / Math.max(0.6, tier.particles)))));
  });
  const flowers = marigoldStrands([...spiral, ...fringe, ...swag], R, 0.15);
  g.add(flowers.mesh);

  /* ---- agni kund */
  const brick = lambert('#a85a38');
  const FY = PLAT;
  for (const sx of [-1, 1]) {
    put(g, new THREE.BoxGeometry(2.0, 0.5, 0.3), brick, 0, FY + 0.25, Z + sx * 0.85);
    put(g, new THREE.BoxGeometry(0.3, 0.5, 1.4), brick, sx * 0.85, FY + 0.25, Z);
  }
  put(g, new THREE.BoxGeometry(1.5, 0.25, 1.5), lambert('#2a1a14'), 0, FY + 0.14, Z);
  put(g, new THREE.BoxGeometry(2.2, 0.1, 2.2), lambert('#8f4a2c'), 0, FY + 0.05, Z);
  const logMat = lambert('#4d2e1a', { emissive: '#8a2a08', emissiveIntensity: 0.55 });
  [[0.0, 0.2], [0.0, -0.2], [0.2, 0.0], [-0.2, 0.0]].forEach(([x, z], i) => {
    put(g, new THREE.CylinderGeometry(0.07, 0.08, 1.15, 5), logMat, x, FY + 0.34 + (i > 1 ? 0.14 : 0), Z + z, { rz: i < 2 ? Math.PI / 2 : 0, rx: i < 2 ? 0 : Math.PI / 2 });
  });
  const flames = [];
  const fcols = ['#fff1b8', '#ffc233', '#ff7a1a', '#e2421c'].map((c) => new THREE.Color(c));
  [[0, 0, 1.9, 1.15, 0], [-0.25, 0.15, 1.35, 0.8, 1.7], [0.28, -0.1, 1.5, 0.9, 3.2], [0.1, 0.3, 1.1, 0.7, 4.6]].forEach(([x, z, h, w, seed], i) => {
    const mat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uSeed: { value: seed }, uC0: { value: fcols[0] }, uC1: { value: fcols[1] }, uC2: { value: fcols[2] }, uC3: { value: fcols[3] } },
      vertexShader: FLAME_VERT, fragmentShader: FLAME_FRAG, side: THREE.DoubleSide, fog: false,
    });
    flames.push(mat);
    for (let r = 0; r < 3; r++) {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 1, 10).translate(0, 0.5, 0), mat);
      m.position.set(x, FY + 0.4, Z + z);
      m.rotation.y = (r / 3) * Math.PI + i * 0.5;
      m.scale.set(w, h, 1);
      g.add(m);
    }
  });
  // sparks
  const sparkN = n(34, 10);
  const sparks = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.06), new THREE.MeshBasicMaterial({ color: '#ffb347' }), sparkN);
  sparks.frustumCulled = false;
  const SP = Array.from({ length: sparkN }, () => ({ T: 2 + R() * 2, off: R(), vx: (R() - 0.5) * 0.7, vz: (R() - 0.5) * 0.7, vy: 1.2 + R() * 1.6, x: (R() - 0.5) * 0.7, z: (R() - 0.5) * 0.7 }));
  g.add(sparks);
  lights.fire.position.set(0, FY + 1.5, Z + 0.4);

  /* ---- kalash at the front corners, brass diyas */
  const kalashGeo = lathe([[0, 0], [0.34, 0], [0.45, 0.22], [0.56, 0.6], [0.45, 0.92], [0.27, 1.02], [0.3, 1.18], [0.42, 1.25]], 12);
  for (const x of [-5.4, 5.4]) {
    put(g, kalashGeo, brass, x, 0, Z + 4.2);
    put(g, new THREE.SphereGeometry(0.3, 8, 6), lambert('#7a4a22'), x, 1.4, Z + 4.2);
    g.add(blob(x, Z + 4.2, 1.9, 1.9, 0.4));
  }

  /* ---- the seven pheras */
  const RINGS = 7, STEP = 0.21;
  const ringR = (i) => 1.5 + i * 0.27;
  const counts = Array.from({ length: RINGS }, (_, i) => Math.round((Math.PI * 2 * ringR(i)) / STEP));
  const totalDots = counts.reduce((a, b) => a + b, 0);
  const dotGeo = new THREE.CylinderGeometry(0.066, 0.066, 0.02, 7);
  const dots = new THREE.InstancedMesh(dotGeo, lambert('#ffffff'), totalDots);
  dots.frustumCulled = false;
  const dotInfo = [];
  const A0 = Math.PI / 2; // start at the front, nearest the camera
  let di = 0;
  for (let r = 0; r < RINGS; r++) for (let m = 0; m < counts[r]; m++) {
    const u = m / counts[r];
    const a = A0 + u * Math.PI * 2;
    dotInfo.push({ r, u, x: Math.cos(a) * ringR(r), z: Math.sin(a) * ringR(r) });
    dots.setColorAt(di++, new THREE.Color(r % 2 ? '#b3261e' : '#c8321e'));
  }
  g.add(dots);

  const figure = (robe, trim, head) => {
    const f = new THREE.Group();
    put(f, new THREE.ConeGeometry(0.24, 0.85, 7).translate(0, 0.42, 0), lambert(robe));
    put(f, new THREE.SphereGeometry(0.13, 8, 6), lambert('#e0a77b'), 0, 0.97, 0);
    put(f, head, lambert(trim), 0, 1.07, 0);
    return f;
  };
  const groom = figure('#f3e7cb', '#f2c14e', new THREE.SphereGeometry(0.15, 8, 6, 0, Math.PI * 2, 0, Math.PI / 2));
  const bride = figure('#b3261e', '#f2c14e', new THREE.ConeGeometry(0.15, 0.2, 7));
  groom.scale.setScalar(1.25); bride.scale.setScalar(1.15);
  g.add(groom, bride);
  g.add(blob(0, Z, 1, 1, 0));

  let lastKey = -1;
  let lastPhera = -1;
  const walkPos = (T) => {
    const t = clamp(T, 0, RINGS - 0.0001);
    const r = Math.floor(t), u = t - r;
    const a = A0 + u * Math.PI * 2;
    return { r, a, rad: ringR(r) };
  };
  function updatePheras(p) {
    const T = clamp(p, 0, 1) * RINGS;
    const key = Math.round(T * 400);
    if (key !== lastKey) {
      lastKey = key;
      const ri = Math.min(RINGS - 1, Math.floor(T));
      const u = T >= RINGS ? 1 : T - ri;
      for (let i = 0; i < totalDots; i++) {
        const d = dotInfo[i];
        const v = d.r < ri ? 1 : d.r === ri ? smoothstep(d.u - 0.002, d.u + 0.022, u) : 0;
        dummy.position.set(d.x, PLAT + 0.02, Z + d.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(Math.max(v, 0.0001));
        dummy.updateMatrix();
        dots.setMatrixAt(i, dummy.matrix);
      }
      dots.instanceMatrix.needsUpdate = true;
    }
    // the couple walk the leading edge, groom ahead, bride a half step behind
    const w = walkPos(T);
    const place = (obj, da, dr) => {
      const a = w.a - da;
      obj.position.set(Math.cos(a) * (w.rad + dr), PLAT, Z + Math.sin(a) * (w.rad + dr));
      obj.rotation.y = -(a + Math.PI / 2) + Math.PI;
    };
    place(groom, 0, 0.0);
    place(bride, 0.2 / w.rad, 0.0);
    const count = Math.min(RINGS, Math.floor(T + 0.02));
    if (count !== lastPhera) { lastPhera = count; ctx.onPhera?.(count); }
  }

  function update(fs) {
    const pres = fs.presence(k);
    cullByStation(g, fs.s, k, 1.25);
    if (!g.visible) { lights.fire.intensity = 0; return; }
    const t = reduced ? 1.0 : fs.time;
    const on = smoothstep(0.05, 0.7, pres);
    // dissolve the roof while the camera looks down on the circle
    const fade = smoothstep(0.03, 0.2, fs.hold[k]) * smoothstep(0.4, 0.9, pres);
    roof.visible = fade < 0.97;
    for (const m of roofMats) m.opacity = 1 - fade;
    for (const m of flames) m.uniforms.uTime.value = t;
    const fl = reduced ? 1 : 0.88 + 0.12 * Math.sin(t * 9.0) * Math.sin(t * 5.3 + 1.0) + 0.05 * Math.sin(t * 17.0);
    lights.fire.intensity = 34 * on * fl;
    for (let i = 0; i < sparkN; i++) {
      const s = SP[i];
      const tt = ((reduced ? 1.2 : fs.time) + s.off * s.T) % s.T;
      const f = tt / s.T;
      dummy.position.set(s.x + s.vx * tt + Math.sin(tt * 3 + i) * 0.12, FY + 0.9 + s.vy * tt, Z + s.z + s.vz * tt);
      dummy.rotation.set(tt * 3, tt * 2, 0);
      dummy.scale.setScalar(Math.max(0.0001, (1 - f) * on));
      dummy.updateMatrix();
      sparks.setMatrixAt(i, dummy.matrix);
    }
    sparks.instanceMatrix.needsUpdate = true;
    updatePheras(fs.hold[k] < 0.04 ? 0 : (fs.hold[k] - 0.04) / 0.9);
  }
  return { update };
}
