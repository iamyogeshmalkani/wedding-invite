/**
 * Chapter 6 — Finale.
 * Stardust gathers into a pulsing heart of light with the couple's monogram at
 * its centre, sky lanterns rise into the night, and soft fireworks bloom.
 * (The big date, countdown, RSVP, map, calendar and share live in the HTML.)
 */
import * as THREE from 'three';
import {
  rng, lerp, smoothstep, makeGlowSprite, createGlowPoints, shared, cullByStation,
} from './common.js';

const BURST_VERT = /* glsl */`
uniform float uAge, uLife, uProj, uSize;
uniform vec3 uOrigin;
attribute vec3 aDir;
attribute float aSize;
varying float vA;
void main() {
  vec3 p = uOrigin + aDir * uAge * (1.0 - 0.35 * uAge / uLife) - vec3(0.0, 1.4 * uAge * uAge, 0.0);
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  gl_Position = projectionMatrix * mv;
  float life = clamp(uAge / uLife, 0.0, 1.0);
  vA = pow(1.0 - life, 1.6) * step(uAge, uLife) * (0.7 + 0.3 * sin(uAge * 30.0 + aSize * 50.0));
  gl_PointSize = clamp(aSize * uSize * uProj / max(-mv.z, 0.1) * (1.0 - 0.5 * life), 1.0, 40.0);
}`;
const BURST_FRAG = /* glsl */`
uniform vec3 uColor;
varying float vA;
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float a = (pow(1.0 - d, 2.0) + smoothstep(0.4, 0.0, d)) * vA;
  gl_FragColor = vec4(uColor, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

export function createFinale(ctx) {
  const { scene, config, path, reduced, n } = ctx;
  const R = rng(1402);
  const pal = config.palette;
  const last = path.count - 1;
  const C = path.world.finale;

  const group = new THREE.Group();
  group.position.set(C.x, C.y, C.z);
  scene.add(group);

  // ---------------------------------------------------------------- heart of light
  const heart = new THREE.Group();
  group.add(heart);
  const hc = n(900, 260);
  const target = new Float32Array(hc * 3), scatter = new Float32Array(hc * 3), colors = new Float32Array(hc * 3);
  const rose = new THREE.Color(pal.blush), gold = new THREE.Color(pal.gold), ivory = new THREE.Color(pal.ivory);
  const tmp = new THREE.Color();
  const S = 0.34;
  for (let i = 0; i < hc; i++) {
    if (R() < 0.5) {
      // outline (parametric heart curve) with a little jitter
      const t = R() * Math.PI * 2;
      const hx = 16 * Math.pow(Math.sin(t), 3);
      const hy = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      const j = 0.9 + R() * 0.12;
      target.set([hx * S * j, (hy + 1.5) * S * j, (R() - 0.5) * 1.6], i * 3);
    } else {
      // interior: rejection-sample the implicit heart (x^2+y^2-1)^3 - x^2 y^3 <= 0 for an even fill
      let X, Y;
      do { X = (R() - 0.5) * 2.4; Y = -1.2 + R() * 2.5; }
      while (Math.pow(X * X + Y * Y - 1, 3) - X * X * Y * Y * Y > 0);
      target.set([X * 4.75, (Y - 0.1) * 4.75 + 0.6, (R() - 0.5) * 1.6], i * 3);
    }
    const a = R() * Math.PI * 2, b = Math.acos(2 * R() - 1), rr = 9 + R() * 22;
    scatter.set([Math.sin(b) * Math.cos(a) * rr, Math.cos(b) * rr * 0.7, Math.sin(b) * Math.sin(a) * rr], i * 3);
    tmp.copy(rose).lerp(gold, R() * 0.6).lerp(ivory, R() * 0.18);
    colors.set([tmp.r, tmp.g, tmp.b], i * 3);
  }
  const heartPts = createGlowPoints({
    positions: scatter, targets: target, colors, sizes: Float32Array.from({ length: hc }, () => 0.1 + R() * 0.22),
    color: 0xffffff, size: 1, speed: 2, opacity: 1,
  });
  heart.add(heartPts);

  const aura = makeGlowSprite(new THREE.Color(pal.blush).lerp(new THREE.Color(pal.gold), 0.3), 22, 0.35);
  aura.position.z = -1;
  heart.add(aura);

  // monogram at the centre of the heart
  const mc = document.createElement('canvas');
  mc.width = 640; mc.height = 256;
  const mg = mc.getContext('2d');
  const mono = config.couple.monogram || `${config.couple.first[0]} & ${config.couple.second[0]}`;
  function drawMono() {
    mg.clearRect(0, 0, 640, 256);
    mg.font = '150px "Great Vibes", "Snell Roundhand", cursive';
    mg.textAlign = 'center'; mg.textBaseline = 'middle';
    const gr = mg.createLinearGradient(0, 60, 0, 200);
    gr.addColorStop(0, pal.ivory); gr.addColorStop(1, pal.gold);
    mg.shadowColor = 'rgba(242,200,121,.95)'; mg.shadowBlur = 30;
    mg.fillStyle = gr; mg.fillText(mono, 320, 138);
    mg.shadowBlur = 8; mg.fillText(mono, 320, 138);
  }
  drawMono();
  const monoTex = new THREE.CanvasTexture(mc);
  monoTex.colorSpace = THREE.SRGBColorSpace;
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => { drawMono(); monoTex.needsUpdate = true; });
  }
  const monogram = new THREE.Sprite(new THREE.SpriteMaterial({ map: monoTex, transparent: true, depthWrite: false, fog: false, opacity: 0 }));
  monogram.scale.set(8, 3.2, 1);
  monogram.position.set(0, 0.4, 0.8);
  heart.add(monogram);

  const light = new THREE.PointLight('#ffb0c8', 0, 70, 2);
  light.position.set(C.x, C.y - 2, C.z + 9);
  scene.add(light);

  // ---------------------------------------------------------------- rising sky lanterns
  const lc = n(40, 10);
  const lanternGeo = new THREE.SphereGeometry(0.45, 10, 8);
  const lanternIM = new THREE.InstancedMesh(lanternGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), lc);
  const lcols = ['#ffb04a', '#ff8f6b', '#ffd27a', '#ff9db8'].map((c) => new THREE.Color(c));
  const lan = [];
  for (let i = 0; i < lc; i++) {
    const side = R() < 0.5 ? -1 : 1;
    lan.push({
      x: side * (5 + R() * 24), z: -30 + R() * 44, y0: R() * 50, v: 0.55 + R() * 0.7,
      ph: R() * 6.28, s: 0.7 + R() * 0.9,
    });
    lanternIM.setColorAt(i, lcols[(R() * lcols.length) | 0]);
  }
  group.add(lanternIM);
  const lanPos = new Float32Array(lc * 3);
  const lanGlow = createGlowPoints({
    positions: lanPos, sizes: Float32Array.from({ length: lc }, (_, i) => 2.2 * lan[i].s),
    color: '#ffb25a', size: 1, speed: 1.3, opacity: 0.75,
  });
  lanGlow.frustumCulled = false;
  group.add(lanGlow);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), sv = new THREE.Vector3(), pv = new THREE.Vector3();

  // ---------------------------------------------------------------- fireworks (GPU-simulated bursts)
  const burstN = n(70, 28);
  const bursts = [];
  const burstCols = [pal.gold, pal.blush, pal.ivory].map((c) => new THREE.Color(c));
  if (!reduced) {
    const proto = new THREE.BufferGeometry();
    const dirs = new Float32Array(burstN * 3), sizes = new Float32Array(burstN), zero = new Float32Array(burstN * 3);
    for (let i = 0; i < burstN; i++) {
      const a = R() * Math.PI * 2, b = Math.acos(2 * R() - 1), sp = 3.5 + R() * 5.5;
      dirs.set([Math.sin(b) * Math.cos(a) * sp, Math.cos(b) * sp, Math.sin(b) * Math.sin(a) * sp], i * 3);
      sizes[i] = 0.12 + R() * 0.2;
    }
    proto.setAttribute('position', new THREE.BufferAttribute(zero, 3));
    proto.setAttribute('aDir', new THREE.BufferAttribute(dirs, 3));
    proto.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
    for (let i = 0; i < 3; i++) {
      const mat = new THREE.ShaderMaterial({
        vertexShader: BURST_VERT, fragmentShader: BURST_FRAG,
        uniforms: {
          uAge: { value: 99 }, uLife: { value: 2.6 }, uProj: shared.uProj, uSize: { value: 1 },
          uOrigin: { value: new THREE.Vector3() }, uColor: { value: burstCols[i % 3].clone() },
        },
        transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      });
      const pts = new THREE.Points(proto, mat);
      pts.frustumCulled = false;
      group.add(pts);
      bursts.push({ pts, mat, period: 4.2 + i * 0.7, offset: i * 1.6, cycle: -1 });
    }
  }

  function update(f) {
    cullByStation(group, f.s, last, 1.9);
    if (!group.visible) { light.intensity = 0; return; }
    const t = f.time;
    const pres = f.presence(last);
    const gather = smoothstep(0.05, 0.85, pres);
    heartPts.material.uniforms.uGather.value = gather;
    heartPts.material.uniforms.uOpacity.value = 0.25 + 0.75 * gather;
    monogram.material.opacity = smoothstep(0.55, 1, pres);
    aura.material.opacity = 0.12 + 0.28 * gather;
    light.intensity = 70 * gather;

    // heartbeat
    const beat = reduced ? 0 : Math.pow(Math.max(0, Math.sin(t * 2.6)), 6) * 0.05 + Math.sin(t * 0.9) * 0.012;
    heart.scale.setScalar(1 + beat);
    heart.rotation.y = reduced ? 0 : Math.sin(t * 0.35) * 0.18;

    // lanterns
    for (let i = 0; i < lc; i++) {
      const l = lan[i];
      const y = ((l.y0 + (reduced ? 0 : t * l.v)) % 50) - 9; // local space: -9 is ground level
      const x = l.x + (reduced ? 0 : Math.sin(t * 0.35 + l.ph) * 1.4);
      pv.set(x, y, l.z);
      q.identity();
      sv.set(l.s * 0.85, l.s * 1.1, l.s * 0.85);
      m4.compose(pv, q, sv);
      lanternIM.setMatrixAt(i, m4);
      lanPos[i * 3] = x; lanPos[i * 3 + 1] = y; lanPos[i * 3 + 2] = l.z;
    }
    lanternIM.instanceMatrix.needsUpdate = true;
    if (lanternIM.instanceColor) lanternIM.instanceColor.needsUpdate = true;
    lanGlow.geometry.attributes.position.needsUpdate = true;

    // fireworks only once the heart has formed
    for (const b of bursts) {
      const tt = t + b.offset;
      const cyc = Math.floor(tt / b.period);
      if (cyc !== b.cycle) {
        b.cycle = cyc;
        b.mat.uniforms.uOrigin.value.set((R() - 0.5) * 30, 7 + R() * 9, -6 - R() * 12);
        b.mat.uniforms.uColor.value.copy(burstCols[(R() * 3) | 0]);
      }
      b.mat.uniforms.uAge.value = gather > 0.6 ? tt - cyc * b.period : 99;
    }
  }

  return { update, group };
}
