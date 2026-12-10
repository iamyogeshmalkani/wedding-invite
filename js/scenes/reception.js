/**
 * Reception: the same courtyard at night. Rows of clay diyas down both sides of
 * the aisle, warm bulbs on cables across the courtyard, round dinner tables,
 * and a marigold welcome arch. The stars and moon come from the shared world.
 */
import * as THREE from 'three';
import {
  clamp, lerp, rng, lambert, standard, put, lathe, BRASS, blob, pointedArch, garlandPoints, marigoldStrands, cullByStation,
} from './common.js';

export function createReception(ctx) {
  const { scene, reduced, world, ids, tier, n } = ctx;
  const Z = world.setZ.reception;
  const k = ids.indexOf('reception');
  const R = rng(1201);
  const g = new THREE.Group();
  scene.add(g);
  const brass = standard(BRASS, { metalness: 0.5, roughness: 0.4 });
  const dummy = new THREE.Object3D();

  /* ---- diyas down both sides of the aisle */
  const rows = [];
  for (const x of [-4.6, 4.6]) for (let i = 0; i < n(26, 12); i++) rows.push([x, Z + 16 - i * (46 / n(26, 12))]);
  for (let i = 0; i < n(10, 5); i++) { rows.push([-4.6 + (9.2 * i) / (n(10, 5) - 1), Z - 31]); rows.push([-4.6 + (9.2 * i) / (n(10, 5) - 1), Z + 17]); }
  const cupGeo = lathe([[0, 0], [0.12, 0], [0.2, 0.08], [0.24, 0.16], [0.2, 0.15], [0.12, 0.08], [0, 0.07]], 8);
  const cups = new THREE.InstancedMesh(cupGeo, lambert('#b5532f', { side: THREE.DoubleSide }), rows.length);
  const flameGeo = new THREE.ConeGeometry(0.07, 0.24, 5).translate(0, 0.12, 0);
  const flames = new THREE.InstancedMesh(flameGeo, new THREE.MeshBasicMaterial({ color: '#ffc864' }), rows.length);
  flames.frustumCulled = cups.frustumCulled = false;
  rows.forEach(([x, z], i) => {
    dummy.position.set(x, 0.02, z); dummy.rotation.set(0, 0, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
    cups.setMatrixAt(i, dummy.matrix);
  });
  g.add(cups, flames);

  /* ---- bulbs on cables across the courtyard */
  const cableZ = [Z + 8, Z - 2, Z - 12, Z - 22];
  const bulbPts = [];
  for (const cz of cableZ) {
    const pts = garlandPoints(new THREE.Vector3(-17.2, 9.4, cz), new THREE.Vector3(17.2, 9.4, cz), 2.4, 60);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 60, 0.02, 4), lambert('#2a2230')));
    for (let i = 2; i < 58; i += tier.name === 'low' ? 4 : 2) bulbPts.push(pts[i]);
  }
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.13, 7, 5), new THREE.MeshBasicMaterial({ color: '#ffe0a8' }), bulbPts.length);
  bulbPts.forEach((p, i) => { dummy.position.set(p.x, p.y - 0.14, p.z); dummy.updateMatrix(); bulbs.setMatrixAt(i, dummy.matrix); });
  bulbs.frustumCulled = false;
  g.add(bulbs);

  /* ---- dinner tables */
  const tables = [[-9, 6], [9.5, 3], [-10, -7], [9, -10], [-8.5, -19], [10, -22]];
  const cloth = lathe([[0, 0.92], [1.5, 0.92], [1.52, 0.86], [1.34, 0.2], [1.4, 0]], 14);
  const clothMat = lambert('#efe6d0', { side: THREE.DoubleSide });
  const chairSeat = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.1, 0.55), lambert('#6b4426'), tables.length * 6);
  const chairBack = new THREE.InstancedMesh(new THREE.BoxGeometry(0.55, 0.65, 0.08), lambert('#6b4426'), tables.length * 6);
  const chairLeg = new THREE.InstancedMesh(new THREE.BoxGeometry(0.4, 0.5, 0.4), lambert('#4a2f1a'), tables.length * 6);
  let ci = 0;
  tables.forEach(([x, dz]) => {
    const z = Z + dz;
    put(g, cloth, clothMat, x, 0, z);
    put(g, new THREE.CylinderGeometry(0.15, 0.2, 0.16, 8), brass, x, 0.98, z);
    put(g, new THREE.ConeGeometry(0.04, 0.16, 4).translate(0, 0.08, 0), new THREE.MeshBasicMaterial({ color: '#ffc864' }), x, 1.06, z);
    g.add(blob(x, z, 4.2, 4.2, 0.4));
    for (let c = 0; c < 6; c++) {
      const a = (c / 6) * Math.PI * 2 + 0.3;
      const cx = x + Math.cos(a) * 2.15, cz = z + Math.sin(a) * 2.15;
      dummy.position.set(cx, 0.55, cz); dummy.rotation.set(0, -a + Math.PI / 2, 0); dummy.updateMatrix(); chairSeat.setMatrixAt(ci, dummy.matrix);
      dummy.position.set(cx, 0.28, cz); dummy.updateMatrix(); chairLeg.setMatrixAt(ci, dummy.matrix);
      dummy.position.set(cx + Math.cos(a) * 0.24, 0.92, cz + Math.sin(a) * 0.24); dummy.updateMatrix(); chairBack.setMatrixAt(ci, dummy.matrix);
      ci++;
    }
  });
  g.add(chairSeat, chairBack, chairLeg);

  /* ---- marigold welcome arch */
  const az = Z - 14;
  const HW = 3.4, SP = 4.4, PK = 7.0;
  const frame = pointedArch(HW + 0.6, SP, PK + 0.7);
  frame.holes.push(pointedArch(HW, SP, PK, new THREE.Path()));
  put(g, new THREE.ExtrudeGeometry(frame, { depth: 0.5, bevelEnabled: false, curveSegments: 12 }), brass, 0, 0, az);
  const archStrand = [];
  const curveY = (x) => SP + (PK - SP) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / HW, 1.9)), 0.62);
  for (let i = 0; i <= 44; i++) { const x = lerp(-HW, HW, i / 44); archStrand.push({ x, y: curveY(x) + 0.28, z: az + 0.55, s: 1.0 }); }
  const sideStrands = [-1, 1].map((sx) => Array.from({ length: 18 }, (_, i) => ({ x: sx * (HW + 0.3), y: 0.4 + i * 0.24, z: az + 0.55, s: 1.0 })));
  const arch = marigoldStrands([archStrand, ...sideStrands], R, 0.17);
  g.add(arch.mesh);
  g.add(blob(0, az + 0.2, 9, 2, 0.3));

  const flicker = new Float32Array(rows.length).map(() => R() * 6.28);
  function update(fs) {
    cullByStation(g, fs.s, k, 1.3);
    if (!g.visible) return;
    const t = reduced ? 0 : fs.time;
    // diya flames wobble a few percent; static under reduced motion
    for (let i = 0; i < rows.length; i++) {
      const s = reduced ? 1 : 1 + Math.sin(t * 6 + flicker[i]) * 0.1 + Math.sin(t * 11.3 + flicker[i] * 2) * 0.05;
      dummy.position.set(rows[i][0], 0.17, rows[i][1]);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(1, s, 1);
      dummy.updateMatrix();
      flames.setMatrixAt(i, dummy.matrix);
    }
    flames.instanceMatrix.needsUpdate = true;
  }
  return { update };
}
