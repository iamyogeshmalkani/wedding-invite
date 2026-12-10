/**
 * Global atmosphere shared by every chapter:
 *  - dusk-to-night gradient sky dome (shader) + twinkling starfield (Points)
 *  - low-poly terrain with moonlit mountains, instanced pine trees
 *  - glowing lights along the path, drifting dust motes
 *  - slowly falling petals (InstancedMesh) that wrap around the camera
 *  - fog + hemisphere/moon lights
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import {
  clamp, lerp, smoothstep, rng, terrainHeight, createGlowPoints,
} from './common.js';

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;

const SKY_FRAG = /* glsl */`
uniform vec3 uTop, uMid, uHorizon, uGlowCol;
uniform float uNight;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float h = vDir.y;
  vec3 col = mix(uHorizon, uMid, smoothstep(-0.05, 0.3, h));
  col = mix(col, uTop, smoothstep(0.15, 0.9, h));
  // below the horizon fade to a darker horizon tone (mostly hidden by terrain)
  col = mix(col, uHorizon * 0.55, 1.0 - smoothstep(-0.45, 0.0, h));
  // warm glow where the journey leads (-Z), strongest at dusk
  float g = pow(max(dot(normalize(vec3(vDir.x, vDir.y * 1.7, vDir.z)), vec3(0.0, 0.0, -1.0)), 0.0), 5.0);
  col += uGlowCol * g * mix(0.7, 0.14, uNight);
  col += (hash(gl_FragCoord.xy) - 0.5) / 160.0; // dither against banding
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createAtmosphere(ctx) {
  const { scene, palette, tier, reduced, world, n } = ctx;
  const R = rng(1234);
  const group = new THREE.Group();
  scene.add(group);

  // ------------------------------------------------------------ colour sets (dusk -> night)
  const dusk = {
    top: palette.night.clone(),
    mid: palette.plum.clone().lerp(palette.dusk, 0.4),
    hor: palette.dusk.clone().lerp(palette.gold, 0.5),
  };
  const night = {
    top: palette.nightDeep.clone(),
    mid: palette.night.clone().lerp(palette.plum, 0.5),
    hor: palette.plum.clone().lerp(palette.dusk, 0.25).multiplyScalar(0.9),
  };
  const glowCol = palette.gold.clone().lerp(palette.blush, 0.35);

  // ------------------------------------------------------------ sky dome
  const skyMat = new THREE.ShaderMaterial({
    vertexShader: SKY_VERT,
    fragmentShader: SKY_FRAG,
    uniforms: {
      uTop: { value: dusk.top.clone() }, uMid: { value: dusk.mid.clone() },
      uHorizon: { value: dusk.hor.clone() }, uGlowCol: { value: glowCol }, uNight: { value: 0 },
    },
    side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 20), skyMat);
  sky.renderOrder = -100;
  sky.frustumCulled = false;
  scene.add(sky);

  // ------------------------------------------------------------ stars (follow the camera so they sit at infinity)
  const starCount = n(1600, 400);
  const sp = new Float32Array(starCount * 3);
  const ss = new Float32Array(starCount);
  const sc = new Float32Array(starCount * 3);
  const tint = [new THREE.Color('#ffffff'), new THREE.Color('#cfe0ff'), new THREE.Color('#ffe9c4'), new THREE.Color('#ffd0e0')];
  for (let i = 0; i < starCount; i++) {
    // mostly upper hemisphere, a few just below the horizon
    const y = lerp(-0.12, 1, Math.pow(R(), 0.8));
    const phi = R() * Math.PI * 2;
    const r = Math.sqrt(1 - y * y);
    sp.set([Math.cos(phi) * r * 480, y * 480, Math.sin(phi) * r * 480], i * 3);
    ss[i] = 0.5 + Math.pow(R(), 3) * 1.8;
    const c = tint[(R() * tint.length) | 0];
    sc.set([c.r, c.g, c.b], i * 3);
  }
  const stars = createGlowPoints({
    positions: sp, sizes: ss, colors: sc, color: 0xffffff, size: 1.5, speed: 2.2, opacity: 1, fog: false,
  });
  stars.renderOrder = -90;
  stars.frustumCulled = false;
  scene.add(stars);

  // ------------------------------------------------------------ lights
  const hemi = new THREE.HemisphereLight(
    palette.plum.clone().lerp(palette.blush, 0.35), palette.nightDeep.clone().lerp(palette.night, 0.5), 1.0,
  );
  scene.add(hemi);
  const moonLight = new THREE.DirectionalLight(0xaabbff, 1.15);
  moonLight.position.set(14, 50, -40);
  scene.add(moonLight);

  // ------------------------------------------------------------ terrain (flat-shaded low-poly, per-face colours)
  const [segX, segZ] = tier.terrain;
  const zStart = 50, zEnd = world.endZ;
  let geo = new THREE.PlaneGeometry(340, zStart - zEnd, segX, segZ);
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, 0, (zStart + zEnd) / 2);
  const pos = geo.attributes.position;
  const cellX = 340 / segX, cellZ = (zStart - zEnd) / segZ;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i), z = pos.getZ(i);
    // jitter interior vertices a little so the facets feel hand-modelled (deterministic)
    const jx = Math.sin(i * 12.9898) * 43758.5453; const jz = Math.sin(i * 78.233) * 12543.1;
    x += ((jx - Math.floor(jx)) - 0.5) * cellX * 0.55;
    z += ((jz - Math.floor(jz)) - 0.5) * cellZ * 0.55;
    pos.setXYZ(i, x, terrainHeight(x, z), z);
  }
  geo = geo.toNonIndexed();
  geo.computeVertexNormals();
  const colors = new Float32Array(geo.attributes.position.count * 3);
  const cLow = palette.night.clone().lerp(palette.plum, 0.3).multiplyScalar(1.7);
  const cMid = palette.plum.clone().lerp(palette.dusk, 0.35).multiplyScalar(1.2);
  const cHigh = palette.dusk.clone().lerp(palette.blush, 0.2);
  const tc = new THREE.Color();
  const gp = geo.attributes.position;
  for (let i = 0; i < gp.count; i += 3) {
    const h = (gp.getY(i) + gp.getY(i + 1) + gp.getY(i + 2)) / 3;
    const t = clamp(h / 18);
    tc.copy(cLow).lerp(cMid, smoothstep(0, 0.5, t)).lerp(cHigh, smoothstep(0.5, 1, t));
    tc.multiplyScalar(0.82 + R() * 0.36);
    for (let k = 0; k < 3; k++) colors.set([tc.r, tc.g, tc.b], (i + k) * 3);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const terrain = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  terrain.matrixAutoUpdate = false;
  group.add(terrain);

  // ------------------------------------------------------------ pine trees (one instanced draw call)
  const treeGeo = mergeGeometries([
    new THREE.ConeGeometry(1.5, 3.2, 7).translate(0, 2.2, 0),
    new THREE.ConeGeometry(1.1, 2.6, 7).translate(0, 3.9, 0),
  ]);
  const treeCount = tier.trees;
  const trees = new THREE.InstancedMesh(treeGeo, new THREE.MeshLambertMaterial({ color: 0xffffff }), treeCount);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();
  const treeA = palette.night.clone().lerp(new THREE.Color('#0c3a3f'), 0.6).multiplyScalar(1.6);
  const treeB = palette.plum.clone().multiplyScalar(1.4);
  let placed = 0;
  for (let tries = 0; placed < treeCount && tries < treeCount * 6; tries++) {
    const x = (R() < 0.5 ? -1 : 1) * (13 + Math.pow(R(), 1.4) * 80);
    const z = 40 - R() * (40 - zEnd);
    const y = terrainHeight(x, z);
    if (y > 24) continue;
    const s = 0.8 + R() * 1.5;
    q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), R() * 6.28);
    m4.compose(pv.set(x, y - 0.3, z), q, sv.set(s, s * (0.9 + R() * 0.5), s));
    trees.setMatrixAt(placed, m4);
    trees.setColorAt(placed, tc.copy(treeA).lerp(treeB, R()));
    placed++;
  }
  trees.count = placed;
  trees.instanceMatrix.needsUpdate = true;
  if (trees.instanceColor) trees.instanceColor.needsUpdate = true;
  group.add(trees);

  // ------------------------------------------------------------ lights along both sides of the path
  const trail = [];
  for (let z = 8; z > zEnd + 30; z -= tier.name === 'low' ? 11 : 6.5) {
    for (const side of [-1, 1]) {
      const x = side * (6.4 + R() * 1.6);
      trail.push(x, terrainHeight(x, z) + 0.3 + R() * 0.3, z - R() * 3);
    }
  }
  const trailPts = createGlowPoints({
    positions: new Float32Array(trail), sizes: Float32Array.from({ length: trail.length / 3 }, () => 0.22 + R() * 0.2),
    color: palette.gold, size: 1, speed: 1.4, opacity: 0.85,
  });
  group.add(trailPts);

  // ------------------------------------------------------------ drifting dust motes (GPU wrap around camera)
  const dustCount = n(220, 60);
  const dustPos = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) dustPos.set([R() * 70, R() * 26, R() * 80], i * 3);
  const dust = createGlowPoints({
    positions: dustPos, sizes: Float32Array.from({ length: dustCount }, () => 0.05 + R() * 0.12),
    color: palette.glow || palette.gold.clone().lerp(palette.ivory, 0.4), size: 1, speed: 1.2, opacity: 0.75,
    wrap: [70, 26, 80],
  });
  if (!reduced) scene.add(dust);

  // ------------------------------------------------------------ falling petals (InstancedMesh)
  const petalCount = reduced ? 0 : n(110, 30);
  let petals = null;
  const pState = [];
  const dummy = new THREE.Object3D();
  const BOX = { x: 40, yMin: -5, yMax: 11, zMin: -36, zMax: -2.5 };
  if (petalCount) {
    const shape = new THREE.Shape();
    shape.moveTo(0, 0);
    shape.bezierCurveTo(0.2, 0.1, 0.22, 0.46, 0, 0.62);
    shape.bezierCurveTo(-0.22, 0.46, -0.2, 0.1, 0, 0);
    const pg = new THREE.ShapeGeometry(shape, 5);
    pg.translate(0, -0.31, 0);
    const pp = pg.attributes.position;
    for (let i = 0; i < pp.count; i++) pp.setZ(i, Math.pow(pp.getX(i), 2) * 1.6); // gentle cup
    pg.computeVertexNormals();
    petals = new THREE.InstancedMesh(
      pg,
      new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide, transparent: true, opacity: 0.88 }),
      petalCount,
    );
    const pcols = ['#f6b3c3', '#ffd6df', '#f9c5d1', '#fff0e6', '#f3a7b5'].map((c) => new THREE.Color(c));
    for (let i = 0; i < petalCount; i++) {
      pState.push({
        x: (R() - 0.5) * BOX.x, y: lerp(BOX.yMin, BOX.yMax, R()), z: lerp(BOX.zMin, BOX.zMax, R()),
        vy: -(0.3 + R() * 0.45), ph: R() * 6.28, sw: 0.4 + R() * 0.9,
        rx: R() * 6.28, ry: R() * 6.28, rz: R() * 6.28, sx: 0.6 + R() * 1.4, sy: 0.5 + R() * 1.2,
        sc: 0.45 + R() * 0.7,
      });
      petals.setColorAt(i, pcols[(R() * pcols.length) | 0]);
    }
    petals.frustumCulled = false;
    scene.add(petals);
  }

  // ------------------------------------------------------------ per-frame
  const cam = new THREE.Vector3();
  function update(f) {
    cam.copy(f.camera.position);

    // dusk -> night as the journey proceeds (plus a slow time-based drift on the first screen)
    const nScroll = lerp(0.1, 1, smoothstep(0, 1.3, f.s));
    const nTime = reduced ? 0 : 0.5 * smoothstep(0, 14, f.time);
    const nightF = Math.max(nScroll, 0.1 + nTime);
    const u = skyMat.uniforms;
    u.uNight.value = nightF;
    u.uTop.value.copy(dusk.top).lerp(night.top, nightF);
    u.uMid.value.copy(dusk.mid).lerp(night.mid, nightF);
    u.uHorizon.value.copy(dusk.hor).lerp(night.hor, nightF);
    scene.fog.color.copy(u.uHorizon.value).multiplyScalar(0.92);
    hemi.intensity = lerp(1.1, 0.8, nightF);
    stars.material.uniforms.uOpacity.value = lerp(0.3, 1, nightF);

    sky.position.copy(cam);
    stars.position.copy(cam);

    if (petals) {
      const t = f.time, dt = f.dt;
      for (let i = 0; i < petalCount; i++) {
        const p = pState[i];
        p.y += p.vy * dt;
        p.x += Math.sin(t * 0.6 + p.ph) * p.sw * dt;
        p.z += Math.cos(t * 0.45 + p.ph * 1.3) * p.sw * 0.5 * dt;
        p.rx += dt * p.sx; p.ry += dt * p.sy; p.rz += dt * 0.4;
        // wrap inside a box that travels with the camera -> parallax stays correct
        let dx = p.x - cam.x; if (dx > BOX.x / 2) p.x -= BOX.x; else if (dx < -BOX.x / 2) p.x += BOX.x;
        const dy = p.y - cam.y; if (dy < BOX.yMin) p.y += BOX.yMax - BOX.yMin; else if (dy > BOX.yMax) p.y -= BOX.yMax - BOX.yMin;
        const dz = p.z - cam.z; if (dz < BOX.zMin) p.z += BOX.zMax - BOX.zMin; else if (dz > BOX.zMax) p.z -= BOX.zMax - BOX.zMin;
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(p.rx, p.ry, p.rz);
        dummy.scale.setScalar(p.sc);
        dummy.updateMatrix();
        petals.setMatrixAt(i, dummy.matrix);
      }
      petals.instanceMatrix.needsUpdate = true;
    }
  }

  return { update, group };
}
