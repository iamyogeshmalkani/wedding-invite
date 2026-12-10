/**
 * The shared world: time of day, sky, sun and moon, lights, fog, the courtyard
 * floor and arcades, the far hills, and the carved haveli doors that open at the
 * start of the story.
 *
 * Time of day is a function of the camera's station index: each chapter has a
 * keyframe (early morning, bright morning, afternoon, dusk, night, late night)
 * and everything is interpolated between neighbouring keyframes while the camera
 * travels. No bloom, no glow sprites: light comes from the sun, the moon and a few
 * point lights that other scenes switch on.
 */
import * as THREE from 'three';
import {
  clamp, lerp, smoothstep, rng, lambert, standard, put, pointedArch, archBayGeometry, BRASS,
  garlandPoints, marigoldStrands, LEAF_GEO, jitter,
} from './common.js';

/* ------------------------------------------------------------------ time of day keys */
const KEYS = {
  intro: {
    top: '#86b0cf', mid: '#c4d8dc', hor: '#f2d9b4', sunEl: 17, sunCol: '#ffdcae', sunI: 2.3,
    hemiSky: '#d1e0e8', hemiGnd: '#b39878', hemiI: 1.25, fogD: 0.0105, stars: 0, lamp: 0, moon: 0, discEl: 14, disc: '#fff0cc',
  },
  haldi: {
    top: '#5aa3d8', mid: '#a4d0ea', hor: '#f6edd2', sunEl: 52, sunCol: '#fff3d4', sunI: 2.6,
    hemiSky: '#dcebf4', hemiGnd: '#c9a97a', hemiI: 1.3, fogD: 0.008, stars: 0, lamp: 0, moon: 0, discEl: 30, disc: '#fff6dc',
  },
  mehendi: {
    top: '#6f9fc4', mid: '#d3d4b8', hor: '#f4d59a', sunEl: 30, sunCol: '#ffcb82', sunI: 2.5,
    hemiSky: '#cfdcd8', hemiGnd: '#b28e66', hemiI: 1.2, fogD: 0.0095, stars: 0, lamp: 0, moon: 0, discEl: 22, disc: '#ffe0a0',
  },
  sangeet: {
    top: '#262a66', mid: '#8a4a80', hor: '#e58a5c', sunEl: 6, sunCol: '#ff9d6a', sunI: 1.5,
    hemiSky: '#7e68ac', hemiGnd: '#4e344a', hemiI: 1.15, fogD: 0.0135, stars: 0.3, lamp: 0.8, moon: 0, discEl: 5, disc: '#ffb783',
  },
  shaadi: {
    top: '#0b0f2e', mid: '#1c1b49', hor: '#4a2a4d', sunEl: 42, sunCol: '#a9b9e6', sunI: 1.15,
    hemiSky: '#4d5496', hemiGnd: '#2c1e30', hemiI: 1.1, fogD: 0.0145, stars: 0.85, lamp: 1, moon: 1, discEl: 30, disc: '#eee7cf',
  },
  reception: {
    top: '#050820', mid: '#0e1436', hor: '#252049', sunEl: 56, sunCol: '#a9b9e6', sunI: 1.15,
    hemiSky: '#4a5090', hemiGnd: '#271c2e', hemiI: 1.1, fogD: 0.0125, stars: 1, lamp: 1, moon: 1, discEl: 34, disc: '#eee7cf',
  },
};
const COLOR_KEYS = ['top', 'mid', 'hor', 'sunCol', 'hemiSky', 'hemiGnd', 'disc'];
const NUM_KEYS = ['sunEl', 'sunI', 'hemiI', 'fogD', 'stars', 'lamp', 'moon', 'discEl'];
for (const k of Object.values(KEYS)) for (const c of COLOR_KEYS) k[c] = new THREE.Color(k[c]);

const SKY_VERT = /* glsl */`
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`;
const SKY_FRAG = /* glsl */`
uniform vec3 uTop, uMid, uHor;
varying vec3 vDir;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
void main() {
  float h = vDir.y;
  vec3 col = mix(uHor, uMid, smoothstep(-0.02, 0.28, h));
  col = mix(col, uTop, smoothstep(0.2, 0.85, h));
  col = mix(col, uHor, 1.0 - smoothstep(-0.3, 0.0, h));
  col += (hash(gl_FragCoord.xy) - 0.5) / 200.0; // dither against banding
  gl_FragColor = vec4(col, 1.0);
  #include <colorspace_fragment>
}`;

const STAR_VERT = /* glsl */`
uniform float uTime, uDpr, uAmount, uTwinkle;
attribute float aSize;
attribute float aPhase;
varying float vA;
void main() {
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = aSize * uDpr;
  float tw = 1.0 - uTwinkle * 0.25 * (0.5 + 0.5 * sin(uTime * 1.3 + aPhase * 40.0));
  float horizon = smoothstep(0.04, 0.22, normalize(position).y);
  vA = uAmount * tw * horizon * step(aPhase, uAmount * 1.05);
}`;
const STAR_FRAG = /* glsl */`
varying float vA;
void main() {
  if (vA < 0.01) discard;
  if (length(gl_PointCoord - 0.5) > 0.5) discard;
  gl_FragColor = vec4(1.0, 0.95, 0.84, vA);
  #include <colorspace_fragment>
}`;

function moonTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.fillStyle = '#ffffff';
  g.beginPath(); g.arc(s / 2, s / 2, s * 0.46, 0, Math.PI * 2); g.fill();
  g.globalCompositeOperation = 'destination-out';
  g.beginPath(); g.arc(s * 0.62, s * 0.42, s * 0.4, 0, Math.PI * 2); g.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

function floorTexture(maxAniso) {
  const s = 512, n = 4, t = s / n;
  const r = rng(21);
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const tones = ['#cdb08a', '#d4b992', '#c4a47e', '#d0b48d'];
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    g.fillStyle = tones[Math.floor(r() * tones.length)];
    g.fillRect(x * t, y * t, t, t);
  }
  g.strokeStyle = '#a88b66';
  g.lineWidth = 3;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * t, 0); g.lineTo(i * t, s); g.stroke();
    g.beginPath(); g.moveTo(0, i * t); g.lineTo(s, i * t); g.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export function createWorld(ctx) {
  const { scene, camera, renderer, tier, reduced, ids, world, n } = ctx;
  const R = rng(99);
  const root = new THREE.Group();
  scene.add(root);

  /* ---------------------------------------------------------------- sky */
  const skyMat = new THREE.ShaderMaterial({
    uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uHor: { value: new THREE.Color() } },
    vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 24, 14), skyMat);
  sky.renderOrder = -3;
  sky.frustumCulled = false;
  scene.add(sky);

  // stars: crisp points on the upper dome, fade in with the night
  const starCount = n(900, 200);
  const sp = new Float32Array(starCount * 3);
  const ssz = new Float32Array(starCount);
  const sph = new Float32Array(starCount);
  for (let i = 0; i < starCount; i++) {
    const a = R() * Math.PI * 2, y = Math.pow(R(), 0.8), rr = Math.sqrt(1 - y * y);
    sp.set([Math.cos(a) * rr * 500, y * 500, Math.sin(a) * rr * 500], i * 3);
    ssz[i] = 1.2 + R() * R() * 2.2;
    sph[i] = R();
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  starGeo.setAttribute('aSize', new THREE.BufferAttribute(ssz, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(sph, 1));
  const starMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uDpr: { value: 1 }, uAmount: { value: 0 }, uTwinkle: { value: reduced ? 0 : 1 } },
    vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, transparent: true, depthWrite: false, fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -2;
  stars.frustumCulled = false;
  scene.add(stars);

  // sun and moon: flat discs, no halo
  const discMat = (map) => new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, fog: false, color: '#ffffff' });
  const sunDisc = new THREE.Mesh(new THREE.CircleGeometry(21, 40), discMat(null));
  const moonDisc = new THREE.Mesh(new THREE.PlaneGeometry(52, 52), discMat(moonTexture()));
  sunDisc.renderOrder = moonDisc.renderOrder = -1;
  sunDisc.frustumCulled = moonDisc.frustumCulled = false;
  scene.add(sunDisc, moonDisc);

  /* ---------------------------------------------------------------- lights */
  const sun = new THREE.DirectionalLight('#ffffff', 2);
  const hemi = new THREE.HemisphereLight('#ffffff', '#886644', 1);
  scene.add(sun, hemi);
  // Point lights that scenes switch on (a constant count keeps shaders from recompiling).
  const lights = {
    fire: new THREE.PointLight('#ff8a2a', 0, 22, 1.6),
    stageA: new THREE.PointLight('#d1488f', 0, 20, 1.6),
    stageB: new THREE.PointLight('#f0a34a', 0, 20, 1.6),
  };
  scene.add(lights.fire, lights.stageA, lights.stageB);
  ctx.lights = lights;

  /* ---------------------------------------------------------------- time of day state */
  const keysArr = ids.map((id) => KEYS[id] || KEYS.reception);
  const tod = {
    moon: 0, lamp: 0, stars: 0, sunEl: 20,
    hor: new THREE.Color(), top: new THREE.Color(), sunDir: new THREE.Vector3(),
  };
  ctx.tod = tod;
  const cur = {};
  for (const c of COLOR_KEYS) cur[c] = new THREE.Color();

  function evalTod(s) {
    const cnt = keysArr.length;
    const sc = clamp(s, 0, cnt - 1);
    const k = Math.min(Math.floor(sc), Math.max(0, cnt - 2));
    const f = cnt > 1 ? smoothstep(0, 1, sc - k) : 0;
    const a = keysArr[k], b = keysArr[Math.min(k + 1, cnt - 1)];
    for (const c of COLOR_KEYS) cur[c].copy(a[c]).lerp(b[c], f);
    for (const q of NUM_KEYS) cur[q] = lerp(a[q], b[q], f);
    return cur;
  }

  /* ---------------------------------------------------------------- hills (unlit, tinted by the horizon) */
  const follow = new THREE.Group();
  scene.add(follow);
  const hillMats = [new THREE.MeshBasicMaterial({ fog: false }), new THREE.MeshBasicMaterial({ fog: false })];
  const hillGeo = new THREE.ConeGeometry(1, 1, 6, 1).translate(0, 0.5, 0);
  for (let layer = 0; layer < 2; layer++) {
    const cnt = layer ? 16 : 20;
    for (let i = 0; i < cnt; i++) {
      const ang = lerp(-1.75, 1.75, (i + R() * 0.7) / cnt) + (layer ? 0.08 : 0);
      const rad = layer ? 250 : 330;
      const m = new THREE.Mesh(hillGeo, hillMats[layer]);
      const h = (layer ? 26 : 40) * (0.6 + R() * 0.8);
      m.scale.set(60 + R() * 70, h, 50 + R() * 40);
      m.position.set(Math.sin(ang) * rad, -2, -Math.cos(ang) * rad);
      m.rotation.y = R() * 3;
      follow.add(m);
    }
  }
  const outer = new THREE.Mesh(new THREE.PlaneGeometry(1400, 1400).rotateX(-Math.PI / 2), lambert('#b59874'));
  outer.position.y = -0.06;
  scene.add(outer);

  /* ---------------------------------------------------------------- courtyard */
  const floorTex = floorTexture(ctx.maxAniso);
  floorTex.repeat.set(36 / 4, 230 / 4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(36, 230).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: floorTex }));
  floor.position.set(0, 0, -108);
  root.add(floor);
  // forecourt in front of the doors
  const fore = new THREE.Mesh(new THREE.PlaneGeometry(70, 30).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: floorTex }));
  fore.material.map = floorTex.clone();
  fore.material.map.repeat.set(70 / 4, 30 / 4);
  fore.material.map.needsUpdate = true;
  fore.position.set(0, 0, 14);
  root.add(fore);

  // arcades down both sides: lower arched bays + upper floor with small windows + cornice + merlons
  const wallColor = '#c98f74', stoneLight = '#e8d1a6', wallDark = '#5c3a2e';
  const BAY = 6, bayZ0 = -3, bays = 32;
  const lowerGeo = archBayGeometry(BAY, 8, 3.4, 4.6, 6.7, 1.0);
  const upperGeo = archBayGeometry(BAY, 4.2, 1.2, 1.5, 2.6, 0.9);
  const lower = new THREE.InstancedMesh(lowerGeo, lambert(wallColor), bays * 2);
  const upper = new THREE.InstancedMesh(upperGeo, lambert('#d6a287'), bays * 2);
  const cornice = new THREE.InstancedMesh(new THREE.BoxGeometry(BAY, 0.4, 1.6), lambert(stoneLight), bays * 2);
  const merlonGeo = new THREE.ConeGeometry(0.42, 0.9, 4).rotateY(Math.PI / 4).translate(0, 0.45, 0);
  const merlons = new THREE.InstancedMesh(merlonGeo, lambert(stoneLight), bays * 2 * 3);
  const jharokha = new THREE.InstancedMesh(new THREE.BoxGeometry(2.2, 1.9, 1.2), lambert('#d9b48f'), bays);
  const jRoof = new THREE.InstancedMesh(new THREE.ConeGeometry(1.7, 1.0, 4).rotateY(Math.PI / 4).translate(0, 0.5, 0), lambert('#b5503a'), bays);
  const jWin = new THREE.InstancedMesh(new THREE.BoxGeometry(1.2, 1.1, 0.1), lambert('#3d261f'), bays);
  const dummy = new THREE.Object3D();
  let ji = 0, mi = 0;
  for (let side = 0; side < 2; side++) {
    const sx = side === 0 ? -1 : 1;
    for (let i = 0; i < bays; i++) {
      const zc = bayZ0 - i * BAY - BAY / 2 - 1.4;
      const idx = side * bays + i;
      dummy.rotation.set(0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
      dummy.position.set(sx * 18, 0, zc);
      dummy.updateMatrix(); lower.setMatrixAt(idx, dummy.matrix);
      dummy.position.set(sx * 18, 8, zc);
      dummy.updateMatrix(); upper.setMatrixAt(idx, dummy.matrix);
      dummy.rotation.set(0, 0, 0);
      dummy.position.set(sx * 17.4, 12.2, zc);
      dummy.updateMatrix(); cornice.setMatrixAt(idx, dummy.matrix);
      for (let m = 0; m < 3; m++) {
        dummy.position.set(sx * 17.6, 12.4, zc + (m - 1) * 1.9);
        dummy.updateMatrix(); merlons.setMatrixAt(mi++, dummy.matrix);
      }
      if (i % 2 === 0) {
        dummy.position.set(sx * 17.0, 9.6, zc);
        dummy.updateMatrix(); jharokha.setMatrixAt(ji, dummy.matrix);
        dummy.position.set(sx * 17.0, 10.55, zc);
        dummy.updateMatrix(); jRoof.setMatrixAt(ji, dummy.matrix);
        dummy.rotation.set(0, sx < 0 ? Math.PI / 2 : -Math.PI / 2, 0);
        dummy.position.set(sx * 16.35, 9.6, zc);
        dummy.updateMatrix(); jWin.setMatrixAt(ji, dummy.matrix);
        ji++;
      }
    }
  }
  jharokha.count = jRoof.count = jWin.count = ji;
  root.add(lower, upper, cornice, merlons, jharokha, jRoof, jWin);
  // dark recess behind the arches
  for (const sx of [-1, 1]) put(root, new THREE.BoxGeometry(0.6, 8.2, 200), lambert(wallDark), sx * 18.9, 4.1, -102);

  // far end: a wall with a great arch and three small domes
  const endZ = -bayZ0 - bays * BAY - 3.4;
  const endShape = new THREE.Shape();
  endShape.moveTo(-18, 0); endShape.lineTo(18, 0); endShape.lineTo(18, 13); endShape.lineTo(-18, 13); endShape.closePath();
  endShape.holes.push(pointedArch(5, 7, 10.5, new THREE.Path()));
  const endWall = new THREE.Mesh(new THREE.ExtrudeGeometry(endShape, { depth: 1.4, bevelEnabled: false }), lambert(wallColor));
  endWall.position.set(0, 0, endZ - 1.4);
  root.add(endWall);
  put(root, new THREE.BoxGeometry(14, 11, 0.4), lambert('#3a2530'), 0, 5.5, endZ - 2.4);
  for (const x of [-12, 0, 12]) {
    put(root, new THREE.CylinderGeometry(2.2, 2.4, 1.2, 8), lambert(stoneLight), x, 13.6, endZ - 0.7);
    put(root, new THREE.SphereGeometry(2.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#efe2c4'), x, 14.2, endZ - 0.7);
    put(root, new THREE.CylinderGeometry(0.06, 0.1, 1.4, 5), standard(BRASS, { metalness: 0.4 }), x, 16.6, endZ - 0.7);
  }

  /* ---------------------------------------------------------------- the facade and the carved doors */
  const A = 2.6, SPRING = 4.8, PEAK = 7.3;
  const face = new THREE.Group();
  root.add(face);
  const facade = new THREE.Shape();
  facade.moveTo(-34, 0); facade.lineTo(34, 0); facade.lineTo(34, 14); facade.lineTo(-34, 14); facade.closePath();
  facade.holes.push(pointedArch(A, SPRING, PEAK, new THREE.Path()));
  put(face, new THREE.ExtrudeGeometry(facade, { depth: 1.4, bevelEnabled: false, curveSegments: 12 }), lambert(wallColor), 0, 0, -1.4);
  // stone frame around the opening
  const frame = pointedArch(A + 0.7, SPRING, PEAK + 1.0);
  frame.holes.push(pointedArch(A, SPRING, PEAK, new THREE.Path()));
  put(face, new THREE.ExtrudeGeometry(frame, { depth: 0.45, bevelEnabled: false, curveSegments: 12 }), lambert(stoneLight), 0, 0, 0);
  // blind arches either side, a band of diamonds, parapet
  for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) {
    const niche = pointedArch(1.4, 3.6, 5.2);
    put(face, new THREE.ExtrudeGeometry(niche, { depth: 0.12, bevelEnabled: false }), lambert('#9c5d48'), sx * (8.5 + i * 5.2), 0.4, 0.0);
    const inner = pointedArch(1.0, 3.4, 4.7);
    put(face, new THREE.ExtrudeGeometry(inner, { depth: 0.16, bevelEnabled: false }), lambert('#3f2a28'), sx * (8.5 + i * 5.2), 0.5, 0.0);
  }
  const diaGeo = new THREE.BoxGeometry(0.5, 0.5, 0.2).rotateZ(Math.PI / 4);
  const diamonds = new THREE.InstancedMesh(diaGeo, lambert(stoneLight), 44);
  for (let i = 0; i < 44; i++) {
    dummy.rotation.set(0, 0, 0); dummy.position.set(-32 + i * 1.5, 10.6, 0.05); dummy.updateMatrix(); diamonds.setMatrixAt(i, dummy.matrix);
  }
  face.add(diamonds);
  put(face, new THREE.BoxGeometry(68, 0.35, 1.0), lambert(stoneLight), 0, 10.1, -0.1);
  put(face, new THREE.BoxGeometry(68, 0.4, 1.3), lambert(stoneLight), 0, 13.9, -0.4);
  const facMerlons = new THREE.InstancedMesh(merlonGeo, lambert(stoneLight), 56);
  for (let i = 0; i < 56; i++) { dummy.position.set(-33 + i * 1.2, 14.1, -0.4); dummy.updateMatrix(); facMerlons.setMatrixAt(i, dummy.matrix); }
  face.add(facMerlons);
  // central jharokha above the doors
  put(face, new THREE.BoxGeometry(4.2, 2.4, 1.6), lambert('#d9b48f'), 0, 11.6, 0.4);
  put(face, new THREE.BoxGeometry(2.4, 1.4, 0.12), lambert('#3d261f'), 0, 11.6, 1.22);
  put(face, new THREE.ConeGeometry(3.2, 1.3, 4).rotateY(Math.PI / 4).translate(0, 0.65, 0), lambert('#b5503a'), 0, 12.8, 0.4);
  // domed chhatris on the parapet
  for (const x of [-26, -13, 13, 26]) {
    put(face, new THREE.CylinderGeometry(1.5, 1.7, 1.0, 8), lambert(stoneLight), x, 14.4, -0.5);
    put(face, new THREE.SphereGeometry(1.45, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), lambert('#efe2c4'), x, 14.9, -0.5);
    put(face, new THREE.CylinderGeometry(0.05, 0.08, 1.1, 5), standard(BRASS, { metalness: 0.4 }), x, 16.6, -0.5);
  }
  // threshold step
  put(face, new THREE.BoxGeometry(A * 2 + 2.2, 0.25, 1.4), lambert('#bfa27c'), 0, 0.12, 0.7);

  // the doors: pointed-arch leaves with inset panels, brass studs, straps and ring handles
  const leafShape = () => {
    const d = PEAK - SPRING;
    const s = new THREE.Shape();
    s.moveTo(0, 0); s.lineTo(A, 0); s.lineTo(A, PEAK);
    s.bezierCurveTo(0.7 * A, SPRING + 0.85 * d, 0, SPRING + 0.5 * d, 0, SPRING);
    s.closePath();
    return s;
  };
  const LEAF_D = 0.3;
  const woodDark = lambert('#4d2914'), woodLight = lambert('#7b4524'), woodDiamond = lambert('#35190c');
  const brass = standard(BRASS, { metalness: 0.55, roughness: 0.38 });
  const leafGeo = new THREE.ExtrudeGeometry(leafShape(), { depth: LEAF_D, bevelEnabled: false, curveSegments: 12 });
  const rectPanel = (x0, x1, y0, y1) => {
    const s = new THREE.Shape();
    s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(x1, y1); s.lineTo(x0, y1); s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false });
  };
  const archPanel = () => {
    const sp = SPRING + 0.15, pk = PEAK - 0.55, d = pk - sp, x0 = 0.3, x1 = A - 0.3;
    const s = new THREE.Shape();
    s.moveTo(x0, sp); s.lineTo(x1, sp); s.lineTo(x1, pk);
    s.bezierCurveTo(x0 + 0.7 * (x1 - x0), sp + 0.85 * d, x0, sp + 0.5 * d, x0, sp);
    s.closePath();
    return new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false });
  };
  const panelRects = [[0.3, A - 0.3, 0.35, 2.15], [0.3, A - 0.3, 2.45, 4.45]];
  const studGeo = new THREE.SphereGeometry(0.075, 6, 4);
  const studPts = [];
  for (const [x0, x1, y0, y1] of panelRects) {
    for (let x = x0 + 0.12; x <= x1 - 0.1; x += 0.36) { studPts.push([x, y0 + 0.12], [x, y1 - 0.12]); }
    for (let y = y0 + 0.48; y <= y1 - 0.4; y += 0.36) { studPts.push([x0 + 0.12, y], [x1 - 0.12, y]); }
  }
  const diaPanel = new THREE.BoxGeometry(0.42, 0.42, 0.06).rotateZ(Math.PI / 4);
  const doorLeaves = [];
  function makeLeaf(sign) {
    const hinge = new THREE.Group();
    hinge.position.set(sign * A, 0, -0.75);
    const leaf = new THREE.Group();
    leaf.scale.x = -sign;           // left leaf extends +x from its hinge, right leaf extends -x
    hinge.add(leaf);
    put(leaf, leafGeo, woodDark);
    for (const [x0, x1, y0, y1] of panelRects) {
      put(leaf, rectPanel(x0, x1, y0, y1), woodLight, 0, 0, LEAF_D);
      put(leaf, diaPanel, woodDiamond, (x0 + x1) / 2, (y0 + y1) / 2, LEAF_D + 0.08);
      put(leaf, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).rotateX(Math.PI / 2), brass, (x0 + x1) / 2, (y0 + y1) / 2, LEAF_D + 0.13);
    }
    put(leaf, archPanel(), woodLight, 0, 0, LEAF_D);
    put(leaf, diaPanel, woodDiamond, A * 0.5, SPRING + 1.25, LEAF_D + 0.08);
    put(leaf, new THREE.CylinderGeometry(0.1, 0.1, 0.05, 8).rotateX(Math.PI / 2), brass, A * 0.5, SPRING + 1.25, LEAF_D + 0.13);
    for (const y of [0.17, 2.3, 4.6]) put(leaf, new THREE.BoxGeometry(A, 0.16, 0.06), brass, A / 2, y, LEAF_D + 0.03);
    const studs = new THREE.InstancedMesh(studGeo, brass, studPts.length);
    studPts.forEach(([x, y], i) => { dummy.position.set(x, y, LEAF_D + 0.1); dummy.rotation.set(0, 0, 0); dummy.updateMatrix(); studs.setMatrixAt(i, dummy.matrix); });
    leaf.add(studs);
    put(leaf, new THREE.TorusGeometry(0.2, 0.035, 6, 14), brass, A - 0.38, 2.4, LEAF_D + 0.2);
    put(leaf, new THREE.CylinderGeometry(0.1, 0.1, 0.12, 8).rotateX(Math.PI / 2), brass, A - 0.38, 2.6, LEAF_D + 0.1);
    face.add(hinge);
    doorLeaves.push({ hinge, sign });
  }
  makeLeaf(-1); makeLeaf(1);

  // marigold toran hung along the arch, in front of the doors
  const torStrands = [];
  const archY = (x) => SPRING + (PEAK - SPRING) * Math.pow(Math.max(0, 1 - Math.pow(Math.abs(x) / A, 1.9)), 0.62);
  {
    const top = [];
    for (let i = 0; i <= 26; i++) { const x = lerp(-A + 0.05, A - 0.05, i / 26); top.push({ x, y: archY(x) - 0.18, z: 0.62, s: 1.05 }); }
    torStrands.push(top);
    for (let i = 0; i < 11; i++) {
      const x = lerp(-A + 0.35, A - 0.35, i / 10);
      const y0 = archY(x) - 0.3;
      const len = 0.55 + 0.5 * (1 - Math.abs(i - 5) / 5) + (i % 2) * 0.2;
      const strand = [];
      for (let k = 0; k < Math.round(len / 0.2); k++) strand.push({ x, y: y0 - k * 0.2, z: 0.64, s: 0.95 });
      torStrands.push(strand);
    }
  }
  const toran = marigoldStrands(torStrands, R, 0.15);
  face.add(toran.mesh);
  const leafInst = new THREE.InstancedMesh(LEAF_GEO, lambert('#4d7a34'), 11);
  for (let i = 0; i < 11; i++) {
    const x = lerp(-A + 0.35, A - 0.35, i / 10);
    const len = 0.55 + 0.5 * (1 - Math.abs(i - 5) / 5) + (i % 2) * 0.2;
    const ny = archY(x) - 0.3 - Math.round(len / 0.2) * 0.2 + 0.1;
    dummy.position.set(x, ny, 0.64); dummy.rotation.set(0, 0, 0); dummy.scale.set(0.2, 0.28, 0.2);
    dummy.updateMatrix(); leafInst.setMatrixAt(i, dummy.matrix);
  }
  dummy.scale.set(1, 1, 1);
  face.add(leafInst);

  /* ---------------------------------------------------------------- update */
  const L = new THREE.Vector3();
  const D = new THREE.Vector3();
  function resize() { starMat.uniforms.uDpr.value = renderer.getPixelRatio(); }
  resize();

  function update(fs) {
    const t = evalTod(fs.s);
    const cp = camera.position;
    // light direction: from behind the camera, so surfaces facing us are lit
    const el = THREE.MathUtils.degToRad(t.sunEl);
    L.set(0.45 * Math.cos(el), Math.sin(el), 0.8 * Math.cos(el)).normalize();
    sun.color.copy(t.sunCol); sun.intensity = t.sunI;
    sun.position.copy(L).multiplyScalar(60);
    hemi.color.copy(t.hemiSky); hemi.groundColor.copy(t.hemiGnd); hemi.intensity = t.hemiI;

    skyMat.uniforms.uTop.value.copy(t.top);
    skyMat.uniforms.uMid.value.copy(t.mid);
    skyMat.uniforms.uHor.value.copy(t.hor);
    scene.fog.color.copy(t.hor);
    scene.fog.density = t.fogD;
    renderer.setClearColor(t.hor);

    sky.position.copy(cp);
    stars.position.copy(cp);
    starMat.uniforms.uTime.value = fs.time;
    starMat.uniforms.uAmount.value = t.stars;

    // sun and moon discs sit in the sky ahead of the camera
    const sEl = THREE.MathUtils.degToRad(t.discEl);
    D.set(0.3, Math.sin(sEl), -0.95 * Math.cos(sEl)).normalize();
    sunDisc.position.copy(cp).addScaledVector(D, 440);
    sunDisc.lookAt(cp);
    sunDisc.material.color.copy(t.disc);
    sunDisc.material.opacity = 1 - t.moon;
    sunDisc.visible = t.moon < 0.99;
    D.set(-0.38, Math.sin(sEl), -0.9 * Math.cos(sEl)).normalize();
    moonDisc.position.copy(cp).addScaledVector(D, 440);
    moonDisc.lookAt(cp);
    moonDisc.material.color.copy(t.disc);
    moonDisc.material.opacity = t.moon;
    moonDisc.visible = t.moon > 0.01;

    // hills: tinted toward the horizon so they read as distance
    hillMats[0].color.copy(t.hor).lerp(t.top, 0.25).multiplyScalar(0.9);
    hillMats[1].color.copy(t.hor).lerp(t.top, 0.5).multiplyScalar(0.8);
    follow.position.set(0, 0, cp.z);
    outer.position.set(cp.x, -0.06, cp.z);

    tod.moon = t.moon; tod.lamp = t.lamp; tod.stars = t.stars; tod.sunEl = t.sunEl;
    tod.hor.copy(t.hor); tod.top.copy(t.top); tod.sunDir.copy(L);

    // doors
    const open = fs.doorOpen;
    const ang = open * 1.62;
    for (const dl of doorLeaves) dl.hinge.rotation.y = -dl.sign * ang;
    face.visible = fs.s < 2.3;
  }

  return { update, resize };
}
