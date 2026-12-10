/**
 * Mehendi: an afternoon under a neem tree. A jhoola swings from the branch, a
 * henna mandala draws itself on a cloth disc as you scroll (a mask texture plus
 * an "order" texture revealed by a progress uniform), and small mirror pieces
 * (shisha) catch the sun.
 */
import * as THREE from 'three';
import {
  clamp, smoothstep, rng, lambert, standard, put, lathe, BRASS, blob, pointedArch,
  marigoldStrands, cullByStation, jitter,
} from './common.js';

/* ------------------------------------------------------------------ mandala */
function buildMandala(S) {
  const TAU = Math.PI * 2;
  const strokes = [];
  const add = (pts, w, dot = false) => strokes.push({ pts, w, dot });
  const P = (r, a) => [r * Math.cos(a), r * Math.sin(a)];
  const arc = (r, a0, a1, steps) => Array.from({ length: steps + 1 }, (_, i) => P(r, a0 + ((a1 - a0) * i) / steps));
  const dot = (r, a, w) => { const p = P(r, a); add([p, [p[0] + 0.0008, p[1]]], w, true); };
  // a petal outline from radius r0 to r1 at angle a, half width w (radians-ish lateral units)
  const petal = (a, r0, r1, w, steps = 18) => {
    const left = [], right = [];
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const off = w * Math.sin(Math.PI * Math.pow(t, 0.72));
      const r = r0 + (r1 - r0) * t;
      const c = Math.cos(a), s = Math.sin(a);
      left.push([r * c - off * s, r * s + off * c]);
      right.push([r * c + off * s, r * s - off * c]);
    }
    return [...left, ...right.reverse()];
  };
  const vein = (a, r0, r1) => [P(r0, a), P(r1, a)];
  // a buta (paisley) pointing outward
  const paisley = (a, r0, len, w) => {
    const pts = [];
    const c = Math.cos(a), s = Math.sin(a);
    const at = (t, side) => {
      const lat = side * w * Math.pow(Math.sin(Math.PI * Math.pow(t, 0.8)), 1.1) * (1 - 0.3 * t) + 0.35 * w * t * t * t * 2.2;
      const r = r0 + len * t;
      return [r * c - lat * s, r * s + lat * c];
    };
    for (let i = 0; i <= 22; i++) pts.push(at(i / 22, 1));
    for (let i = 22; i >= 0; i--) pts.push(at(i / 22, -1));
    return pts;
  };

  const F = 12;
  // centre
  add([[0, 0], [0.001, 0]], 30, true);
  add(arc(0.075, 0, TAU, 40), 5);
  for (let i = 0; i < 8; i++) add(petal((i / 8) * TAU, 0.075, 0.23, 0.045), 5);
  // petal ring
  add(arc(0.265, 0, TAU, 80), 5);
  for (let i = 0; i < F; i++) {
    const a = (i / F) * TAU;
    add(petal(a, 0.265, 0.52, 0.085), 5);
    add(vein(a, 0.3, 0.46), 3.5);
    dot(0.55, a + TAU / F / 2, 10);
  }
  // lattice ring (jaali)
  add(arc(0.56, 0, TAU, 120), 4.5);
  add(arc(0.73, 0, TAU, 160), 4.5);
  const L = F * 2;
  for (let i = 0; i < L; i++) {
    const a0 = (i / L) * TAU, a1 = ((i + 1) / L) * TAU;
    add(Array.from({ length: 10 }, (_, j) => P(0.56 + (0.17 * j) / 9, a0 + ((a1 - a0) * j) / 9)), 3.2);
    add(Array.from({ length: 10 }, (_, j) => P(0.56 + (0.17 * j) / 9, a1 + ((a0 - a1) * j) / 9)), 3.2);
  }
  // paisley ring
  for (let i = 0; i < F; i++) {
    const a = (i / F) * TAU;
    add(paisley(a, 0.75, 0.2, 0.075), 4.5);
    add(petal(a + TAU / F / 2, 0.75, 0.88, 0.035), 3.5);
    dot(0.915, a + TAU / F / 2, 8);
  }
  // border
  add(arc(0.955, 0, TAU, 200), 5);
  for (let i = 0; i < F * 5; i++) dot(0.975, (i / (F * 5)) * TAU, 6);
  add(arc(0.99, 0, TAU, 200), 3);

  // timeline: strokes are drawn in order, each over a span proportional to its length
  let total = 0;
  for (const s of strokes) {
    let len = 0;
    for (let i = 1; i < s.pts.length; i++) len += Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
    s.len = s.dot ? 0.03 : Math.max(len, 0.02);
    total += s.len;
  }
  const mk = () => { const c = document.createElement('canvas'); c.width = c.height = S; return c; };
  const mask = mk(), order = mk();
  const mg = mask.getContext('2d'), og = order.getContext('2d');
  og.fillStyle = '#ffffff'; og.fillRect(0, 0, S, S);
  const R = (S / 2) * 0.985;
  const X = (p) => S / 2 + p[0] * R, Y = (p) => S / 2 + p[1] * R;
  const k = S / 1024;
  mg.lineCap = mg.lineJoin = og.lineCap = og.lineJoin = 'round';
  mg.strokeStyle = '#7a3512';
  let acc = 0;
  for (const s of strokes) {
    const t0 = acc / total, t1 = (acc + s.len) / total;
    acc += s.len;
    mg.lineWidth = s.w * k;
    mg.beginPath();
    s.pts.forEach((p, i) => (i ? mg.lineTo(X(p), Y(p)) : mg.moveTo(X(p), Y(p))));
    mg.stroke();
    og.lineWidth = (s.w + 7) * k;
    const n = s.pts.length;
    for (let i = 1; i < n; i++) {
      const t = t0 + ((t1 - t0) * (i - 0.5)) / (n - 1);
      const v = Math.round(clamp(t) * 250);
      og.strokeStyle = `rgb(${v},${v},${v})`;
      og.beginPath(); og.moveTo(X(s.pts[i - 1]), Y(s.pts[i - 1])); og.lineTo(X(s.pts[i]), Y(s.pts[i])); og.stroke();
    }
  }
  return { mask, order };
}

export function createMehendi(ctx) {
  const { scene, camera, tier, reduced, world, ids, tod } = ctx;
  const Z = world.setZ.mehendi;
  const k = ids.indexOf('mehendi');
  const R = rng(521);
  const g = new THREE.Group();
  scene.add(g);
  const brass = standard(BRASS, { metalness: 0.5, roughness: 0.4 });
  const dummy = new THREE.Object3D();

  /* ---- henna mandala on a cloth disc */
  const cx = -2.6, cz = Z + 1.8, rad = 4.2;
  put(g, new THREE.CircleGeometry(rad + 0.35, 56).rotateX(-Math.PI / 2), lambert('#8a3f1c'), cx, 0.012, cz);
  put(g, new THREE.CircleGeometry(rad, 56).rotateX(-Math.PI / 2), lambert('#dfe2b4'), cx, 0.018, cz);
  const { mask, order } = buildMandala(tier.name === 'low' ? 512 : 1024);
  const maskTex = new THREE.CanvasTexture(mask);
  maskTex.colorSpace = THREE.SRGBColorSpace;
  maskTex.anisotropy = ctx.maxAniso;
  const orderTex = new THREE.CanvasTexture(order);
  orderTex.anisotropy = ctx.maxAniso;
  const prog = { value: 0 };
  const mandalaMat = new THREE.MeshLambertMaterial({
    map: maskTex, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  });
  mandalaMat.onBeforeCompile = (sh) => {
    sh.uniforms.uOrder = { value: orderTex };
    sh.uniforms.uProg = prog;
    sh.fragmentShader = sh.fragmentShader
      .replace('void main() {', 'uniform sampler2D uOrder;\nuniform float uProg;\nvoid main() {')
      .replace('#include <map_fragment>', `
        #ifdef USE_MAP
          vec4 sampledDiffuseColor = texture2D( map, vMapUv );
          float ord = texture2D( uOrder, vMapUv ).r;
          sampledDiffuseColor.a *= smoothstep( ord, ord + 0.02, uProg );
          diffuseColor *= sampledDiffuseColor;
        #endif`);
  };
  put(g, new THREE.CircleGeometry(rad * 0.985, 64).rotateX(-Math.PI / 2).rotateY(0), mandalaMat, cx, 0.03, cz);

  /* ---- floor cushions and a plate of henna cones */
  const cushions = [['#8a3f1c', -7.2, 0.2], ['#5f7f3d', 1.9, 3.4], ['#d9a62b', -6.2, 4.4], ['#5f7f3d', 1.4, -0.8]];
  cushions.forEach(([c, dx, dz]) => {
    put(g, new THREE.CylinderGeometry(0.75, 0.8, 0.28, 10), lambert(c), dx, 0.14, Z + dz);
    g.add(blob(dx, Z + dz, 2.0, 2.0, 0.35));
  });
  put(g, new THREE.CylinderGeometry(0.8, 0.7, 0.08, 14), brass, -7.0, 0.2, Z + 3.4);
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    put(g, new THREE.ConeGeometry(0.1, 0.5, 6), lambert('#4a2c14'), -7.0 + Math.cos(a) * 0.38, 0.5, Z + 3.4 + Math.sin(a) * 0.38, { rz: Math.cos(a) * 0.9, rx: -Math.sin(a) * 0.9 });
  }

  /* ---- the neem tree */
  const tz = Z - 2.4;
  const bark = lambert('#5e3b22');
  const trunkCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(6.4, 0, tz), new THREE.Vector3(6.5, 2.3, tz), new THREE.Vector3(6.0, 4.6, tz), new THREE.Vector3(4.6, 6.4, tz + 0.1),
  ]);
  const branchCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(4.6, 6.4, tz + 0.1), new THREE.Vector3(2.8, 7.1, tz + 0.15), new THREE.Vector3(0.8, 7.35, tz + 0.2), new THREE.Vector3(-1.6, 7.2, tz + 0.2),
  ]);
  g.add(new THREE.Mesh(new THREE.TubeGeometry(trunkCurve, 16, 0.55, 7), bark));
  g.add(new THREE.Mesh(new THREE.TubeGeometry(branchCurve, 16, 0.3, 6), bark));
  put(g, new THREE.CylinderGeometry(0.9, 1.05, 0.5, 7), bark, 6.4, 0.2, tz);
  const leafCols = ['#6f9a4a', '#5a8a3d', '#86ab57', '#4b7a37'];
  const blobs = [[6.6, 8.6, 2.6], [4.4, 9.2, 2.2], [8.6, 8.0, 2.0], [6.0, 10.6, 2.0], [3.2, 8.3, 1.4], [8.2, 10.0, 1.6], [5.2, 7.6, 1.6], [1.4, 8.2, 1.0]];
  blobs.forEach(([x, y, r], i) => {
    const m = put(g, new THREE.IcosahedronGeometry(r, 1), lambert(jitter(leafCols[i % 4], R, 0.05)), x, y, tz + (R() - 0.5) * 1.2);
    m.scale.y = 0.78;
    m.rotation.set(R(), R(), R());
  });
  g.add(blob(6.4, tz, 4.5, 4.5, 0.4));

  /* ---- jhoola */
  const anchor = branchCurve.getPoint(0.8); // around x = 0.2
  const pivot = new THREE.Group();
  pivot.position.set(0.4, 7.3, tz + 0.2);
  g.add(pivot);
  put(g, new THREE.BoxGeometry(4.6, 0.2, 0.2), bark, 0.4, 7.3, tz + 0.2);
  const SEAT_Y = -5.1;
  const seat = new THREE.Group();
  seat.position.set(0, SEAT_Y, 0);
  pivot.add(seat);
  const wood = lambert('#5b2f17');
  put(seat, new THREE.BoxGeometry(3.6, 0.18, 1.3), wood, 0, 0, 0);
  put(seat, new THREE.BoxGeometry(3.7, 0.06, 1.4), brass, 0, -0.1, 0);
  put(seat, new THREE.BoxGeometry(3.2, 0.24, 1.0), lambert('#b3261e'), 0, 0.2, 0.05);
  put(seat, new THREE.CylinderGeometry(0.18, 0.18, 0.9, 8).rotateX(Math.PI / 2), lambert('#d9a62b'), -1.45, 0.45, 0.05);
  put(seat, new THREE.CylinderGeometry(0.18, 0.18, 0.9, 8).rotateX(Math.PI / 2), lambert('#d9a62b'), 1.45, 0.45, 0.05);
  const back = new THREE.ExtrudeGeometry(pointedArch(1.6, 0.8, 1.55), { depth: 0.12, bevelEnabled: false });
  put(seat, back, wood, 0, 0.1, -0.56);
  put(seat, new THREE.CylinderGeometry(0.16, 0.16, 0.05, 10).rotateX(Math.PI / 2), brass, 0, 0.75, -0.43);
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) put(seat, new THREE.CylinderGeometry(0.03, 0.03, 4.9, 4), brass, sx * 1.75, 2.45, sz * 0.52);
  }
  // marigold strands wound on the chains
  const chainStrands = [];
  for (const sx of [-1, 1]) {
    const s = [];
    for (let i = 0; i < 22; i++) s.push({ x: sx * 1.75, y: SEAT_Y + 0.3 + i * 0.22, z: 0.52, s: 0.8 });
    chainStrands.push(s);
  }
  const chainFlowers = marigoldStrands(chainStrands, R, 0.14);
  pivot.add(chainFlowers.mesh);
  g.add(blob(0.4, tz + 0.2, 4.4, 2.0, 0.35));

  /* ---- mirror pieces (shisha) */
  const mirrorSpecs = [];
  // hanging chimes from the branch
  for (let i = 0; i < 6; i++) {
    const u = 0.1 + (i / 6) * 0.42;
    const p = branchCurve.getPoint(u);
    put(g, new THREE.CylinderGeometry(0.012, 0.012, 1.9, 3), lambert('#3b2a1c'), p.x, p.y - 0.95, p.z + 0.1);
    for (let q = 0; q < 3; q++) mirrorSpecs.push({ pos: new THREE.Vector3(p.x, p.y - 0.5 - q * 0.6, p.z + 0.12), n: new THREE.Vector3(0, 0, 1), spin: 0.5 + R(), ph: R() * 6 });
  }
  // inlay around the cloth rim: flat, each tilted differently
  const RIMN = tier.name === 'low' ? 14 : 24;
  for (let i = 0; i < RIMN; i++) {
    const a = (i / RIMN) * Math.PI * 2;
    const nrm = new THREE.Vector3((R() - 0.5) * 0.9, 1, (R() - 0.5) * 0.9).normalize();
    mirrorSpecs.push({ pos: new THREE.Vector3(cx + Math.cos(a) * (rad - 0.12), 0.05, cz + Math.sin(a) * (rad - 0.12)), n: nrm, spin: 0, ph: R() * 6 });
  }
  const mirrors = new THREE.InstancedMesh(new THREE.CircleGeometry(0.15, 10), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }), mirrorSpecs.length);
  mirrors.frustumCulled = false;
  g.add(mirrors);
  const base = new THREE.Color('#7f8a91'), hi = new THREE.Color('#fffdf2'), tmpC = new THREE.Color();
  const V = new THREE.Vector3(), Rf = new THREE.Vector3(), Nn = new THREE.Vector3();
  const up = new THREE.Vector3(0, 0, 1);
  const quat = new THREE.Quaternion();

  function updateMirrors(t) {
    mirrorSpecs.forEach((m, i) => {
      Nn.copy(m.n);
      if (m.spin) { const a = t * m.spin * 0.6 + m.ph; Nn.set(Math.sin(a) * 0.7, 0, Math.cos(a)).normalize(); }
      quat.setFromUnitVectors(up, Nn);
      dummy.position.copy(m.pos); dummy.quaternion.copy(quat); dummy.scale.setScalar(1); dummy.updateMatrix();
      mirrors.setMatrixAt(i, dummy.matrix);
      V.subVectors(camera.position, m.pos).normalize();
      Rf.copy(V).negate().reflect(Nn);
      const glint = Math.pow(Math.max(0, Rf.dot(tod.sunDir)), 6);
      tmpC.copy(base).lerp(hi, clamp(glint * 1.4));
      mirrors.setColorAt(i, tmpC);
    });
    mirrors.instanceMatrix.needsUpdate = true;
    mirrors.instanceColor.needsUpdate = true;
  }
  updateMirrors(0);

  function update(fs) {
    cullByStation(g, fs.s, k, 1.25);
    if (!g.visible) return;
    const t = reduced ? 0 : fs.time;
    // the jhoola swings gently (period about 7 s)
    pivot.rotation.x = reduced ? 0.05 : Math.sin(t * 0.9) * 0.1 + Math.sin(t * 0.37) * 0.015;
    updateMirrors(t);
    // the mandala draws itself while the camera rests on this chapter
    prog.value = smoothstep(0.02, 0.88, fs.hold[k]) * 1.08;
  }
  return { update };
}
