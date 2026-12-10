/**
 * Chapter 4 — The venue.
 * A procedurally built mandap: platform, four pillars, an arched floral
 * entrance, garland swags and pillar wraps (one instanced draw call of
 * flowers), a canopy roof, a velvet loveseat, strings of fairy lights, a
 * curtain of hanging lights, a row of diyas and two warm flickering lights.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  rng, lerp, smoothstep, makeGlowSprite, createGlowPoints, cullByStation, getGlowTexture, terrainHeight,
} from './common.js';

export function createVenue(ctx) {
  const { scene, config, tier, reduced, n, world } = ctx;
  const R = rng(150);
  const pal = config.palette;
  const col = (h) => new THREE.Color(h);

  const group = new THREE.Group();
  const y0 = terrainHeight(0, world.venue.z);
  group.position.set(world.venue.x, y0, world.venue.z);
  scene.add(group);

  const ivory = col(pal.ivory).multiplyScalar(0.8);
  const goldDeep = col(pal.goldDeep);
  const lam = (c, extra = {}) => new THREE.MeshLambertMaterial({ color: c, ...extra });

  const PY = 0.6;              // platform top
  const PILLAR_H = 5.6;        // pillar height above the platform
  const TOP = PY + PILLAR_H;   // 6.2: where swags and beams attach
  const PX = 4.6, PZ = 3.2;    // pillar offsets

  // ---------------------------------------------------------------- platform, trim, step
  const platform = new THREE.Mesh(new THREE.BoxGeometry(11, PY, 8), lam(ivory));
  platform.position.y = PY / 2;
  const trim = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.18, 8.4), lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.25 }));
  trim.position.y = 0.09;
  const step = new THREE.Mesh(new THREE.BoxGeometry(5, 0.3, 1.3), lam(ivory));
  step.position.set(0, 0.15, 4.65);
  group.add(platform, trim, step);

  // ---------------------------------------------------------------- pillars (instanced)
  const corners = [[-PX, -PZ], [PX, -PZ], [-PX, PZ], [PX, PZ]];
  const mk = (geo, mat, list) => {
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    const m = new THREE.Matrix4();
    list.forEach((p, i) => { m.makeTranslation(p[0], p[1], p[2]); im.setMatrixAt(i, m); });
    im.instanceMatrix.needsUpdate = true;
    return im;
  };
  group.add(mk(new THREE.CylinderGeometry(0.26, 0.3, PILLAR_H, 14), lam(ivory), corners.map(([x, z]) => [x, PY + PILLAR_H / 2, z])));
  group.add(mk(new THREE.BoxGeometry(0.85, 0.32, 0.85), lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.2 }),
    corners.flatMap(([x, z]) => [[x, PY + 0.16, z], [x, TOP + 0.1, z]])));
  const ringGeo = new THREE.TorusGeometry(0.31, 0.05, 8, 18).rotateX(Math.PI / 2);
  group.add(mk(ringGeo, lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.3 }),
    corners.flatMap(([x, z]) => [1.6, 3.3, 5.0].map((y) => [x, y + PY - 0.3, z]))));

  // ---------------------------------------------------------------- roof beams + canopy
  const beams = mergeGeometries([
    new THREE.BoxGeometry(2 * PX + 0.5, 0.3, 0.3).translate(0, TOP + 0.35, -PZ),
    new THREE.BoxGeometry(2 * PX + 0.5, 0.3, 0.3).translate(0, TOP + 0.35, PZ),
    new THREE.BoxGeometry(0.3, 0.3, 2 * PZ).translate(-PX, TOP + 0.35, 0),
    new THREE.BoxGeometry(0.3, 0.3, 2 * PZ).translate(PX, TOP + 0.35, 0),
  ]);
  group.add(new THREE.Mesh(beams, lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.25 })));

  const roofColor = col(pal.dusk).lerp(col(pal.blush), 0.18);
  const roof = new THREE.Mesh(
    new THREE.CylinderGeometry(0.5, 7.2, 2.4, 4, 1).rotateY(Math.PI / 4),
    lam(roofColor, { emissive: roofColor, emissiveIntensity: 0.18 }),
  );
  roof.scale.set(1.05, 1, 0.78);
  roof.position.y = TOP + 0.5 + 1.2;
  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.3, 12, 10), lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.6 }));
  finial.position.y = TOP + 0.5 + 2.55;
  const finialTip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.7, 8), lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.6 }));
  finialTip.position.y = TOP + 0.5 + 3.05;
  group.add(roof, finial, finialTip);

  // ---------------------------------------------------------------- floral arch (front)
  const ARCH_Y = 4.4, ARCH_RY = 4.6 * 0.41;
  const arch = new THREE.Mesh(
    new THREE.TorusGeometry(PX, 0.12, 10, 56, Math.PI),
    lam(goldDeep, { emissive: goldDeep, emissiveIntensity: 0.35 }),
  );
  arch.scale.y = 0.41;
  arch.position.set(0, ARCH_Y, PZ);
  group.add(arch);

  // ---------------------------------------------------------------- flowers: arch + swags + pillar wraps (instanced)
  const flowers = []; // [x,y,z,scale]
  const archCount = tier.name === 'low' ? 30 : 52;
  for (let i = 0; i < archCount; i++) {
    const a = (i / (archCount - 1)) * Math.PI;
    flowers.push([Math.cos(a) * PX + (R() - 0.5) * 0.15, ARCH_Y + Math.sin(a) * ARCH_RY + (R() - 0.5) * 0.15, PZ + (R() - 0.5) * 0.2, 0.9 + R() * 0.7]);
  }
  const swagPts = (ax, az, bx, bz, sag, count, dy = 0) => {
    const out = [];
    for (let i = 0; i <= count; i++) {
      const t = i / count;
      out.push([lerp(ax, bx, t), TOP + 0.05 + dy - sag * 4 * t * (1 - t), lerp(az, bz, t)]);
    }
    return out;
  };
  const swagSides = [[-PX, PZ, PX, PZ], [-PX, -PZ, PX, -PZ], [-PX, -PZ, -PX, PZ], [PX, -PZ, PX, PZ]];
  const swagN = tier.name === 'low' ? 14 : 24;
  for (const [ax, az, bx, bz] of swagSides) {
    for (const p of swagPts(ax, az, bx, bz, 1.1, swagN)) flowers.push([p[0] + (R() - 0.5) * 0.1, p[1] + (R() - 0.5) * 0.1, p[2] + (R() - 0.5) * 0.1, 0.9 + R() * 0.7]);
  }
  const wrapN = tier.name === 'low' ? 12 : 22;
  for (const [x, z] of corners) {
    for (let k = 0; k < wrapN; k++) {
      const a = k * 0.95;
      flowers.push([x + Math.cos(a) * 0.36, PY + 0.4 + (k / wrapN) * (PILLAR_H - 0.7), z + Math.sin(a) * 0.36, 0.8 + R() * 0.6]);
    }
  }
  const flowerGeo = new THREE.IcosahedronGeometry(0.17, tier.name === 'low' ? 0 : 1);
  const flowerMat = new THREE.MeshLambertMaterial({ color: 0xffffff, emissive: col('#7a3d08'), emissiveIntensity: 1 });
  const flowerIM = new THREE.InstancedMesh(flowerGeo, flowerMat, flowers.length);
  const fcols = ['#ffc23a', '#ff9a30', '#ff6f91', '#fff0d6', '#ffb347', '#f0508a'].map(col);
  const m4 = new THREE.Matrix4(); const sv = new THREE.Vector3();
  flowers.forEach((f, i) => {
    m4.compose(new THREE.Vector3(f[0], f[1], f[2]), new THREE.Quaternion(), sv.setScalar(f[3]));
    flowerIM.setMatrixAt(i, m4);
    flowerIM.setColorAt(i, fcols[(R() * fcols.length) | 0]);
  });
  flowerIM.instanceMatrix.needsUpdate = true;
  flowerIM.instanceColor.needsUpdate = true;
  group.add(flowerIM);

  // ---------------------------------------------------------------- hanging heart
  const heartShape = new THREE.Shape();
  for (let i = 0; i <= 64; i++) {
    const t = (i / 64) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3) / 17;
    const y = (13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)) / 17;
    if (i === 0) heartShape.moveTo(x, y); else heartShape.lineTo(x, y);
  }
  const heartGeo = new THREE.ExtrudeGeometry(heartShape, { depth: 0.18, bevelEnabled: true, bevelSize: 0.04, bevelThickness: 0.05, bevelSegments: 2, curveSegments: 10 });
  const heart = new THREE.Mesh(heartGeo, lam(col(pal.blush), { emissive: col(pal.blush), emissiveIntensity: 0.75 }));
  heart.scale.setScalar(0.55);
  heart.position.set(0, 5.35, PZ + 0.05);
  const heartString = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.5, 4), lam(goldDeep));
  heartString.position.set(0, 6.15, PZ + 0.1);
  group.add(heart, heartString);

  // ---------------------------------------------------------------- loveseat
  const velvet = col(pal.dusk).lerp(col(pal.blush), 0.12);
  const seat = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.7, 1.3), lam(velvet));
  seat.position.set(0, PY + 0.35, -1.7);
  const back = new THREE.Mesh(new THREE.BoxGeometry(3.4, 1.5, 0.3), lam(velvet));
  back.position.set(0, PY + 1.05, -2.25);
  const armL = new THREE.Mesh(new THREE.BoxGeometry(0.34, 1.05, 1.3), lam(velvet));
  armL.position.set(-1.87, PY + 0.52, -1.7);
  const armR = armL.clone(); armR.position.x = 1.87;
  group.add(seat, back, armL, armR);

  // ---------------------------------------------------------------- warm pool of light on the ground
  const pool = new THREE.Mesh(
    new THREE.PlaneGeometry(34, 30),
    new THREE.MeshBasicMaterial({ map: getGlowTexture(), color: '#ffb766', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
  );
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0, 0.06, 4);
  group.add(pool);

  // ---------------------------------------------------------------- rose petals on the approach
  const petCount = n(80, 24);
  const petalGeo = new THREE.CircleGeometry(0.14, 6).rotateX(-Math.PI / 2);
  const petalIM = new THREE.InstancedMesh(petalGeo, new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide }), petCount);
  const pcols = ['#e8587a', '#f3a7b5', '#d6336c', '#fff0e6'].map(col);
  const q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < petCount; i++) {
    q.setFromAxisAngle(up, R() * 6.28);
    const px = (R() - 0.5) * (1.4 + (R() * 5.5));
    m4.compose(new THREE.Vector3(px, 0.05 + R() * 0.02, 5.6 + R() * 12), q, sv.setScalar(0.7 + R() * 0.8));
    petalIM.setMatrixAt(i, m4);
    petalIM.setColorAt(i, pcols[(R() * pcols.length) | 0]);
  }
  petalIM.instanceMatrix.needsUpdate = true;
  petalIM.instanceColor.needsUpdate = true;
  group.add(petalIM);

  // ---------------------------------------------------------------- fairy lights (additive glow points)
  const fairy = [];
  const pink = col('#ffc2d6');
  const fcol = [];
  const addFairy = (x, y, z, size, warm = true) => {
    fairy.push(x, y, z, size);
    const c = warm ? col('#ffffff') : pink;
    fcol.push(c.r, c.g, c.b);
  };
  const lightStep = tier.name === 'low' ? 2 : 1;
  for (const [ax, az, bx, bz] of swagSides) {
    const pts = swagPts(ax, az, bx, bz, 1.6, 30, -0.3);
    pts.forEach((p, i) => { if (i % lightStep === 0) addFairy(p[0], p[1], p[2], 0.2 + R() * 0.1, R() > 0.2); });
  }
  for (const side of [-1, 1]) {            // curtain of hanging strands at the front (centre left clear for the camera)
    for (let k = 0; k < 4; k++) {
      const x = side * (1.35 + k * 0.85);
      for (let j = 0; j < 7; j += lightStep) addFairy(x + (R() - 0.5) * 0.06, TOP - 0.15 - j * 0.38, PZ + 0.2, 0.17 + R() * 0.1, R() > 0.25);
    }
  }
  for (let i = 0; i < n(40, 10); i++) addFairy((R() - 0.5) * 2 * (PX - 0.3), TOP + 0.1 + R() * 0.3, (R() - 0.5) * 2 * (PZ - 0.3), 0.16 + R() * 0.12);
  for (let i = 0; i < 36; i += lightStep) {   // fairy lights hugging the arch
    const a = (i / 35) * Math.PI;
    addFairy(Math.cos(a) * (PX + 0.1), ARCH_Y + Math.sin(a) * (ARCH_RY + 0.1), PZ + 0.18, 0.2);
  }
  const fArr = new Float32Array(fairy);
  const fPos = new Float32Array((fArr.length / 4) * 3), fSize = new Float32Array(fArr.length / 4);
  for (let i = 0; i < fArr.length / 4; i++) { fPos.set([fArr[i * 4], fArr[i * 4 + 1], fArr[i * 4 + 2]], i * 3); fSize[i] = fArr[i * 4 + 3]; }
  const fairyPts = createGlowPoints({
    positions: fPos, sizes: fSize, colors: new Float32Array(fcol), color: '#ffd596', size: 1, speed: 2.8, twinkle: 0.8, opacity: 1,
  });
  group.add(fairyPts);

  // diyas along the step & platform edge (faster flicker)
  const diya = [];
  for (let x = -2.4; x <= 2.41; x += 0.4) diya.push(x, 0.48, 5.45);
  for (const [x, z] of corners) diya.push(x * 1.12, 0.78, z * 1.12);
  const diyaPts = createGlowPoints({
    positions: new Float32Array(diya), sizes: Float32Array.from({ length: diya.length / 3 }, () => 0.32 + R() * 0.1),
    color: '#ff9a3a', size: 1, speed: 7, twinkle: 0.7, opacity: 1,
  });
  group.add(diyaPts);

  // ---------------------------------------------------------------- warm lights (on the scene -> constant light count)
  const lights = [-1, 1].map((sx) => {
    const l = new THREE.PointLight('#ffb067', 0, 28, 2);
    l.position.set(group.position.x + sx * 3.2, y0 + 4.4, group.position.z + 1.6);
    scene.add(l);
    return l;
  });

  function update(f) {
    cullByStation(group, f.s, 3, 2.6);
    if (!group.visible) { lights.forEach((l) => { l.intensity = 0; }); return; }
    const t = f.time;
    const near = 0.3 + 0.7 * smoothstep(0, 1, 1 - Math.abs(f.s - 3.2) / 1.6);
    lights.forEach((l, i) => {
      const flick = reduced ? 1 : 0.9 + 0.07 * Math.sin(t * 9 + i * 2) + 0.03 * Math.sin(t * 23 + i);
      l.intensity = 55 * near * flick;
    });
    pool.material.opacity = 0.32 + 0.18 * near;
    heart.rotation.y = reduced ? 0 : Math.sin(t * 0.7) * 0.25;
    heart.scale.setScalar(0.55 * (reduced ? 1 : 1 + Math.sin(t * 1.8) * 0.03));
  }

  return { update, group };
}
