/**
 * Haldi: a bright morning in the courtyard. Brass urlis of turmeric on a
 * marigold rangoli, kalash pots, garlands strung between poles, and marigold
 * petals tossed up and falling back down.
 */
import * as THREE from 'three';
import {
  clamp, smoothstep, rng, lambert, standard, put, lathe, BRASS, blob, makeRangoli, rangoliDecal,
  garlandPoints, marigoldStrands, LEAF_GEO, cullByStation,
} from './common.js';

export function createHaldi(ctx) {
  const { scene, tier, reduced, world, ids, n } = ctx;
  const Z = world.setZ.haldi;
  const k = ids.indexOf('haldi');
  const R = rng(311);
  const g = new THREE.Group();
  g.position.set(0, 0, 0);
  scene.add(g);

  // ---- rangoli under the urlis
  const tex = makeRangoli(tier.name === 'low' ? 384 : 768, ['#e8960f', '#f7d35c', '#b8321f', '#fbf3df'], 12, 5);
  g.add(rangoliDecal(6.2, tex, 0, Z - 0.4));

  // ---- urlis
  const brass = standard(BRASS, { metalness: 0.55, roughness: 0.36, side: THREE.DoubleSide });
  const urliGeo = lathe([[0, 0], [0.5, 0.02], [0.92, 0.16], [1.24, 0.46], [1.34, 0.64], [1.27, 0.66], [1.18, 0.54], [0.85, 0.33], [0, 0.24]], 18);
  const haldiMat = lambert('#e5a410');
  const urlis = [
    [0, -0.5, 1.5], [-3.5, 0.9, 1.1], [3.4, 0.7, 1.15], [-6.0, -1.6, 0.8], [5.8, -1.3, 0.85],
  ];
  const mound = new THREE.SphereGeometry(1, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
  const headGeo = new THREE.IcosahedronGeometry(0.11, 1);
  const headMats = ['#f08a1c', '#f7b928', '#e8740f'].map((c) => lambert(c));
  urlis.forEach(([x, dz, s]) => {
    const u = new THREE.Group();
    u.position.set(x, 0, Z + dz);
    u.scale.setScalar(s);
    put(u, urliGeo, brass);
    put(u, mound, haldiMat, 0, 0.38, 0, { s: 1.02 }).scale.set(1.02, 0.28, 1.02);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + R();
      put(u, headGeo, headMats[i % 3], Math.cos(a) * 0.62, 0.66, Math.sin(a) * 0.62);
    }
    g.add(u);
    g.add(blob(x, Z + dz, 3.5 * s, 3.5 * s, 0.4));
  });

  // ---- kalash pots with mango leaves and a coconut
  const kalashGeo = lathe([[0, 0], [0.38, 0], [0.5, 0.25], [0.62, 0.65], [0.5, 1.0], [0.3, 1.12], [0.34, 1.3], [0.46, 1.38]], 14);
  for (const x of [-1.9, 1.9]) {
    const kz = Z + 3.4;
    const kg = new THREE.Group();
    kg.position.set(x, 0, kz);
    put(kg, kalashGeo, brass);
    put(kg, new THREE.SphereGeometry(0.34, 10, 8), lambert('#7a4a22'), 0, 1.55, 0);
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * Math.PI * 2;
      const leaf = put(kg, LEAF_GEO, lambert('#4d7a34'), Math.cos(a) * 0.28, 1.52, Math.sin(a) * 0.28);
      leaf.scale.set(0.55, 0.9, 0.3);
      leaf.rotation.set(Math.sin(a) * 0.9 + Math.PI, 0, -Math.cos(a) * 0.9);
    }
    g.add(kg);
    g.add(blob(x, kz, 2.0, 2.0, 0.4));
  }

  // ---- poles and garlands
  const woodMat = lambert('#6b4426');
  const poleX = 9.2, poleZ = 7.2, poleH = 6.8;
  const poles = [[-poleX, Z + poleZ], [poleX, Z + poleZ], [-poleX, Z - poleZ], [poleX, Z - poleZ]];
  poles.forEach(([x, z]) => {
    put(g, new THREE.CylinderGeometry(0.14, 0.2, poleH, 7), woodMat, x, poleH / 2, z);
    put(g, new THREE.SphereGeometry(0.24, 8, 6), brass, x, poleH + 0.18, z);
    put(g, new THREE.CylinderGeometry(0.5, 0.6, 0.4, 7), lambert('#c9ab84'), x, 0.2, z);
  });
  const sp = 0.26 / Math.max(0.55, tier.particles);
  const top = (p) => ({ x: p[0], y: poleH - 0.1, z: p[1] });
  const strands = [];
  const run = (a, b, sag) => {
    const len = Math.hypot(b.x - a.x, b.z - a.z);
    strands.push(garlandPoints(a, b, sag, Math.max(6, Math.round(len / sp))));
  };
  run(top(poles[0]), top(poles[1]), 1.2);
  run(top(poles[2]), top(poles[3]), 1.2);
  run(top(poles[0]), top(poles[2]), 1.0);
  run(top(poles[1]), top(poles[3]), 1.0);
  run(top(poles[0]), top(poles[3]), 1.7);
  run(top(poles[1]), top(poles[2]), 1.7);
  // from the pole tops out to the arcade parapets
  for (const [px, pz] of poles) run({ x: px, y: poleH - 0.1, z: pz }, { x: Math.sign(px) * 17, y: 9.2, z: pz }, 1.0);
  // short tassels hanging from the front garland
  const tassels = [];
  const front = garlandPoints(top(poles[0]), top(poles[1]), 1.2, 11);
  front.forEach((p, i) => {
    if (i === 0 || i === 10) return;
    const strand = [];
    const len = 3 + (i % 2);
    for (let q = 1; q <= len; q++) strand.push({ x: p.x, y: p.y - q * 0.24, z: p.z, s: 0.9 });
    tassels.push(strand);
  });
  const garland = marigoldStrands([...strands, ...tassels], R, 0.16);
  g.add(garland.mesh);
  const arr = garland.mesh.instanceMatrix.array;
  const phases = new Float32Array(garland.count).map(() => R() * 6.28);

  // ---- petals tossed up and falling
  const petalCount = n(150, 36);
  const petalGeo = new THREE.CircleGeometry(0.12, 5);
  petalGeo.scale(1, 1.7, 1);
  const petals = new THREE.InstancedMesh(petalGeo, lambert('#ffffff', { side: THREE.DoubleSide }), petalCount);
  const pcols = ['#f08a1c', '#f6a21a', '#f7b928', '#e8740f'].map((c) => new THREE.Color(c));
  const P = [];
  for (let i = 0; i < petalCount; i++) {
    const u = urlis[Math.floor(R() * 3)];
    P.push({
      ox: u[0] + (R() - 0.5) * 2.2, oz: Z + u[1] + (R() - 0.5) * 2.2, y0: 1.0 + R() * 0.4,
      vx: (R() - 0.5) * 3.2, vy: 6 + R() * 3.4, vz: (R() - 0.2) * 2.6,
      T: 5 + R() * 3, off: R(), ph: R() * 6.28, spin: 1 + R() * 3,
    });
    petals.setColorAt(i, pcols[Math.floor(R() * pcols.length)]);
  }
  petals.frustumCulled = false;
  g.add(petals);
  const G = 7.2;
  const dummy = new THREE.Object3D();

  function update(fs) {
    const pres = fs.presence(k);
    cullByStation(g, fs.s, k, 1.25);
    if (!g.visible) return;
    const t = reduced ? 2.4 : fs.time;

    // gentle sway of the garlands
    if (!reduced && pres > 0.02) {
      const b = garland.base;
      for (let i = 0; i < garland.count; i++) {
        arr[i * 16 + 13] = b[i * 4 + 1] + Math.sin(t * 1.1 + phases[i]) * 0.025;
        arr[i * 16 + 12] = b[i * 4] + Math.sin(t * 0.7 + phases[i] * 0.5) * 0.02;
      }
      garland.mesh.instanceMatrix.needsUpdate = true;
    }

    // petals: deterministic ballistic flight, then resting on the floor
    const vis = smoothstep(0.1, 0.6, pres);
    for (let i = 0; i < petalCount; i++) {
      const p = P[i];
      const tt = (t + p.off * p.T) % p.T;
      const tl = (p.vy + Math.sqrt(p.vy * p.vy + 2 * G * p.y0)) / G; // landing time
      let x, y, z, flat;
      if (tt < tl) {
        const f = tt / tl;
        x = p.ox + p.vx * tt + Math.sin(tt * 3 + p.ph) * 0.28 * f;
        z = p.oz + p.vz * tt + Math.cos(tt * 2.4 + p.ph) * 0.28 * f;
        y = p.y0 + p.vy * tt - 0.5 * G * tt * tt;
        flat = 0;
      } else {
        x = p.ox + p.vx * tl + Math.sin(tl * 3 + p.ph) * 0.28;
        z = p.oz + p.vz * tl + Math.cos(tl * 2.4 + p.ph) * 0.28;
        y = 0.045;
        flat = 1;
      }
      const fade = vis * (1 - smoothstep(p.T - 1.2, p.T, tt));
      dummy.position.set(x, Math.max(y, 0.045), z);
      if (flat) dummy.rotation.set(-Math.PI / 2, 0, p.ph);
      else dummy.rotation.set(tt * p.spin, p.ph + tt * 1.3, tt * p.spin * 0.7);
      dummy.scale.setScalar(Math.max(fade, 0.0001));
      dummy.updateMatrix();
      petals.setMatrixAt(i, dummy.matrix);
    }
    petals.instanceMatrix.needsUpdate = true;
  }

  return { update };
}
