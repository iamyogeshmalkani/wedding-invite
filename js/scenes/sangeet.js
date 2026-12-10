/**
 * Sangeet: dusk. A small stage with an arched backdrop and three dholaks,
 * paper lanterns swaying on cables, and a rig of stage lights whose lenses and
 * two coloured point lights breathe to a soft beat (amplitude kept small).
 */
import * as THREE from 'three';
import {
  clamp, smoothstep, rng, lambert, standard, put, lathe, BRASS, blob, pointedArch, cullByStation, garlandPoints,
} from './common.js';

export function createSangeet(ctx) {
  const { scene, reduced, world, ids, tier, lights, tod, n } = ctx;
  const Z = world.setZ.sangeet;
  const k = ids.indexOf('sangeet');
  const R = rng(733);
  const g = new THREE.Group();
  scene.add(g);
  const brass = standard(BRASS, { metalness: 0.5, roughness: 0.4 });
  const dummy = new THREE.Object3D();

  /* ---- stage */
  const SZ = Z - 1;
  put(g, new THREE.BoxGeometry(11.4, 0.9, 5.6), lambert('#5e3320'), 0, 0.45, SZ);
  put(g, new THREE.BoxGeometry(10.8, 0.05, 5.0), lambert('#7d2162'), 0, 0.92, SZ);
  put(g, new THREE.BoxGeometry(11.6, 0.14, 5.8), brass, 0, 0.9, SZ);
  put(g, new THREE.BoxGeometry(4.2, 0.45, 1.3), lambert('#5e3320'), 0, 0.22, SZ + 3.2);
  put(g, new THREE.BoxGeometry(3.8, 0.04, 0.9), lambert('#7d2162'), 0, 0.47, SZ + 3.3);
  g.add(blob(0, SZ, 14, 8, 0.45));

  // arched backdrop: gold frame, deep indigo cloth, brass boss
  const bz = SZ - 2.5;
  const frame = pointedArch(4.9, 5.0, 8.7);
  frame.holes.push(pointedArch(4.4, 4.9, 8.2, new THREE.Path()));
  put(g, new THREE.ExtrudeGeometry(frame, { depth: 0.35, bevelEnabled: false, curveSegments: 12 }), brass, 0, 0.9, bz);
  put(g, new THREE.ExtrudeGeometry(pointedArch(4.4, 4.9, 8.2), { depth: 0.12, bevelEnabled: false, curveSegments: 12 }), lambert('#2d3270'), 0, 0.9, bz + 0.02);
  for (let i = -3; i <= 3; i++) put(g, new THREE.BoxGeometry(0.08, 4.4, 0.06), lambert('#d9a35a'), i * 1.1, 3.4, bz + 0.18);
  put(g, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 12).rotateX(Math.PI / 2), brass, 0, 6.3, bz + 0.2);
  // wing curtains in muted magenta, hung in pleats
  const cur = ['#8a2468', '#7a1f5e', '#932a72'];
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) {
    put(g, new THREE.BoxGeometry(0.7, 6.4, 0.22), lambert(cur[i % 3]), sx * (5.6 + i * 0.52), 4.1, bz + 0.1 + (i % 2) * 0.16);
  }

  /* ---- dholaks */
  const dholGeo = lathe([[0, -0.95], [0.36, -0.95], [0.46, -0.8], [0.57, -0.35], [0.6, 0], [0.57, 0.35], [0.46, 0.8], [0.36, 0.95], [0, 0.95]], 14).rotateZ(Math.PI / 2);
  const headGeo = new THREE.CircleGeometry(0.4, 14);
  const bodyMat = lambert('#8a2d1e');
  const skinMat = lambert('#efe3c6', { side: THREE.DoubleSide });
  const cordMat = lambert('#e0a63a');
  [[-2.7, -0.4, 1.05, 0.35], [0.2, 0.2, 0.88, -0.25], [3.0, -0.5, 0.78, -0.4]].forEach(([x, dz, s, ry]) => {
    const d = new THREE.Group();
    d.position.set(x, 0.92 + 0.6 * s, SZ + dz);
    d.rotation.y = ry;
    d.scale.setScalar(s);
    put(d, dholGeo, bodyMat);
    put(d, headGeo, skinMat, -0.96, 0, 0, { ry: -Math.PI / 2 });
    put(d, headGeo, skinMat, 0.96, 0, 0, { ry: Math.PI / 2 });
    for (const sx of [-1, 1]) {
      put(d, new THREE.TorusGeometry(0.43, 0.04, 5, 14).rotateY(Math.PI / 2), brass, sx * 0.93, 0, 0);
      for (const p of [0.5, 0.2]) put(d, new THREE.TorusGeometry(0.585 - (p === 0.5 ? 0.05 : 0), 0.025, 4, 14).rotateY(Math.PI / 2), cordMat, sx * p, 0, 0);
    }
    g.add(d);
    put(g, new THREE.CylinderGeometry(0.6 * s, 0.7 * s, 0.22, 10), lambert('#c2742a'), x, 1.03, SZ + dz);
  });

  /* ---- dance mat and bolsters in front of the stage */
  put(g, new THREE.BoxGeometry(12.4, 0.04, 6.2), lambert('#d9a35a'), 0, 0.03, Z + 6);
  put(g, new THREE.BoxGeometry(11.8, 0.06, 5.6), lambert('#2f3573'), 0, 0.045, Z + 6);
  put(g, new THREE.BoxGeometry(9.4, 0.08, 3.2), lambert('#8a2468'), 0, 0.06, Z + 6);
  [[-8, 4.5], [8, 5.5], [-8.6, 7.8], [8.4, 8.2]].forEach(([x, dz], i) => {
    put(g, new THREE.CylinderGeometry(0.4, 0.4, 2.1, 8).rotateZ(Math.PI / 2), lambert(['#d9631c', '#8a2468', '#e8b13c', '#4f56b8'][i]), x, 0.4, Z + dz);
    g.add(blob(x, Z + dz, 3, 1.5, 0.3));
  });

  /* ---- stage light rig */
  const RZ = SZ + 0.6, RY = 7.6;
  put(g, new THREE.CylinderGeometry(0.1, 0.1, 10.8, 6).rotateZ(Math.PI / 2), lambert('#2a232f'), 0, RY, RZ);
  for (const sx of [-1, 1]) put(g, new THREE.CylinderGeometry(0.09, 0.12, RY, 6), lambert('#2a232f'), sx * 5.4, RY / 2, RZ);
  const lensCols = ['#d1488f', '#f0a34a', '#7d86e8', '#d1488f', '#f0a34a'];
  const lensMats = lensCols.map((c) => new THREE.MeshBasicMaterial({ color: c }));
  const lensBase = lensCols.map((c) => new THREE.Color(c));
  [-4.2, -2.1, 0, 2.1, 4.2].forEach((x, i) => {
    const can = new THREE.Group();
    can.position.set(x, RY - 0.45, RZ + 0.25);
    can.rotation.x = -0.55;
    put(can, new THREE.CylinderGeometry(0.3, 0.38, 0.6, 10), lambert('#1f1a24'), 0, 0, 0);
    put(can, new THREE.CylinderGeometry(0.02, 0.02, 0.4, 4), lambert('#1f1a24'), 0, 0.45, 0);
    put(can, new THREE.CircleGeometry(0.31, 12), lensMats[i], 0, -0.305, 0, { rx: Math.PI / 2 }).rotation.x = Math.PI / 2;
    g.add(can);
  });
  lights.stageA.position.set(-3.4, 5.4, SZ + 2.2);
  lights.stageB.position.set(3.4, 5.4, SZ + 2.2);

  /* ---- lanterns on cables */
  const rows = [Z + 3.5, Z + 7.5, Z + 11.5];
  const cables = [];
  for (const rz of rows) cables.push(garlandPoints(new THREE.Vector3(-17, 9.0, rz), new THREE.Vector3(17, 9.0, rz), 1.7, 40));
  for (const pts of cables) {
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, 0.025, 4), lambert('#2b1a22')));
  }
  const lanternCount = n(18, 9);
  const lanternPos = [];
  for (let i = 0; i < lanternCount; i++) {
    const row = i % rows.length;
    const t = 0.1 + 0.8 * ((Math.floor(i / rows.length) + (row * 0.37) % 1) / Math.ceil(lanternCount / rows.length));
    const p = cables[row][Math.round(clamp(t) * 39)];
    lanternPos.push({ x: p.x, y: p.y, z: p.z, ph: R() * 6.28, drop: 0.9 + R() * 0.6 });
  }
  const bodyGeo = new THREE.CylinderGeometry(0.4, 0.34, 0.95, 8).translate(0, -0.475, 0);
  const capGeo = new THREE.CylinderGeometry(0.2, 0.42, 0.12, 8);
  const bodies = new THREE.InstancedMesh(bodyGeo, new THREE.MeshBasicMaterial(), lanternCount);
  const caps = new THREE.InstancedMesh(capGeo, brass, lanternCount * 2);
  const cords = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 3).translate(0, -0.5, 0), lambert('#2b1a22'), lanternCount);
  bodies.frustumCulled = caps.frustumCulled = cords.frustumCulled = false;
  const lcols = ['#b8336f', '#e8873a', '#5560c4', '#e9b44c', '#b8336f', '#d9631c'].map((c) => new THREE.Color(c));
  const tmpC = new THREE.Color();
  const mPivot = new THREE.Matrix4(), mBody = new THREE.Matrix4(), mTmp = new THREE.Matrix4(), mT = new THREE.Matrix4();
  g.add(bodies, caps, cords);

  function update(fs) {
    const pres = fs.presence(k);
    cullByStation(g, fs.s, k, 1.25);
    // lights are always cheap to set; switch them off when this set is far away
    const on = smoothstep(0.05, 0.7, pres);
    if (!g.visible) { lights.stageA.intensity = lights.stageB.intensity = 0; return; }
    const t = reduced ? 0 : fs.time;
    // a soft 92 bpm pulse: small amplitude, never off
    const beat = reduced ? 0.5 : 0.5 + 0.5 * Math.cos((t * 92 * Math.PI * 2) / 60);
    const soft = 0.82 + 0.18 * beat * beat;
    lights.stageA.intensity = 75 * on * soft;
    lights.stageB.intensity = 62 * on * (1.0 - 0.14 * beat * beat);
    for (let i = 0; i < 5; i++) lensMats[i].color.copy(lensBase[i]).multiplyScalar(0.6 + 0.4 * soft * (i % 2 ? 1 : 1.03));

    const glow = 0.45 + 0.55 * Math.max(tod.lamp, 0.4);
    for (let i = 0; i < lanternCount; i++) {
      const p = lanternPos[i];
      const sway = reduced ? 0 : Math.sin(t * 0.9 + p.ph) * 0.07 + Math.sin(t * 0.43 + p.ph * 2) * 0.03;
      dummy.position.set(p.x, p.y, p.z);
      dummy.rotation.set(0, 0, sway);
      dummy.updateMatrix();
      mPivot.copy(dummy.matrix);
      mBody.multiplyMatrices(mPivot, mT.makeTranslation(0, -p.drop, 0));
      bodies.setMatrixAt(i, mBody);
      caps.setMatrixAt(i * 2, mBody);
      mTmp.multiplyMatrices(mBody, mT.makeTranslation(0, -0.95, 0));
      caps.setMatrixAt(i * 2 + 1, mTmp);
      mTmp.multiplyMatrices(mPivot, mT.makeScale(1, p.drop, 1));
      cords.setMatrixAt(i, mTmp);
      tmpC.copy(lcols[i % lcols.length]).multiplyScalar(glow);
      bodies.setColorAt(i, tmpC);
    }
    bodies.instanceMatrix.needsUpdate = caps.instanceMatrix.needsUpdate = cords.instanceMatrix.needsUpdate = true;
    if (bodies.instanceColor) bodies.instanceColor.needsUpdate = true;
  }
  return { update };
}
