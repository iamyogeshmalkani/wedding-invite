/**
 * Chapter 2 — How we met.
 * Two paper lanterns drift toward each other as the chapter scrolls by and,
 * when they meet, their light merges into one warm heart-shaped glow.
 */
import * as THREE from 'three';
import {
  rng, lerp, smoothstep, makeGlowSprite, createGlowPoints, cullByStation, shared,
} from './common.js';

const LANTERN_VERT = /* glsl */`
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() {
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  vUv = uv;
  gl_Position = projectionMatrix * mv;
}`;
const LANTERN_FRAG = /* glsl */`
uniform vec3 uColor, uCore;
uniform float uTime, uBoost, uPhase;
varying vec3 vN; varying vec3 vV; varying vec2 vUv;
void main() {
  float fres = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0);
  vec3 col = mix(uCore, uColor, fres);
  // thin vertical bamboo ribs
  float rib = smoothstep(0.455, 0.5, abs(fract(vUv.x * 14.0) - 0.5));
  col *= 1.0 - 0.38 * rib;
  // horizontal bands near top & bottom
  col *= 1.0 - 0.25 * smoothstep(0.42, 0.5, abs(vUv.y - 0.5));
  float flick = 0.94 + 0.06 * sin(uTime * 7.0 + uPhase * 20.0) * sin(uTime * 3.1 + uPhase * 9.0);
  gl_FragColor = vec4(col * uBoost * flick, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function makeLantern(color, core, phase) {
  const g = new THREE.Group();
  const mat = new THREE.ShaderMaterial({
    vertexShader: LANTERN_VERT, fragmentShader: LANTERN_FRAG,
    uniforms: {
      uColor: { value: new THREE.Color(color) }, uCore: { value: new THREE.Color(core) },
      uTime: shared.uTime, uBoost: { value: 1 }, uPhase: { value: phase },
    },
  });
  const body = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), mat);
  body.scale.set(0.9, 1.15, 0.9);
  g.add(body);
  const trim = new THREE.MeshBasicMaterial({ color: 0x8a5a1c });
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.56, 0.16, 16), trim);
  cap.position.y = 1.12;
  const cap2 = cap.clone(); cap2.position.y = -1.12;
  const tassel = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 1.1, 6), trim);
  tassel.position.y = -1.7;
  const bead = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), trim);
  bead.position.y = -2.28;
  const string = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 2.2, 4), trim);
  string.position.y = 2.3;
  g.add(cap, cap2, tassel, bead, string);
  const glow = makeGlowSprite(color, 8, 0.55);
  g.add(glow);
  return { group: g, mat, glow };
}

/** A soft pink heart drawn to a canvas, used as the "merged light" burst. */
function makeHeartTexture() {
  const s = 256;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.translate(s / 2, s / 2 + 8);
  const k = 5.2;
  g.beginPath();
  for (let i = 0; i <= 100; i++) {
    const t = (i / 100) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    if (i === 0) g.moveTo(x * k, y * k); else g.lineTo(x * k, y * k);
  }
  g.closePath();
  const grd = g.createRadialGradient(0, -10, 0, 0, -10, 110);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.6, 'rgba(255,255,255,.55)');
  grd.addColorStop(1, 'rgba(255,255,255,.12)');
  g.shadowColor = 'white'; g.shadowBlur = 26;
  g.fillStyle = grd; g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createMeet(ctx) {
  const { scene, config, reduced, n } = ctx;
  const R = rng(7);
  const pal = config.palette;
  const C = { x: 0, y: 4.2, z: -52 };
  const group = new THREE.Group();
  scene.add(group);

  const warm = makeLantern('#ffa84a', '#fff0c8', 0.1);
  const rose = makeLantern(new THREE.Color(pal.blush).lerp(new THREE.Color('#ff5f8f'), 0.45).getStyle(), '#ffe4ec', 0.6);
  group.add(warm.group, rose.group);

  // merged-light effects
  const merge = makeGlowSprite('#ffc27a', 1, 0);
  merge.position.set(C.x, C.y, C.z);
  const heart = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeHeartTexture(), color: '#ff9db8', transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  }));
  heart.position.set(C.x, C.y + 0.1, C.z + 0.4);
  group.add(merge, heart);

  const light = new THREE.PointLight('#ffb36b', 0, 55, 2);
  light.position.set(C.x, C.y, C.z + 2);
  scene.add(light); // lights live on the scene (not the cullable group) so the light count never changes -> no shader recompiles

  // sparkles that bloom around the meeting point
  const sparkCount = n(70, 18);
  const sp = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const a = R() * Math.PI * 2, b = Math.acos(2 * R() - 1), r = 1.2 + R() * 3.4;
    sp.set([C.x + Math.sin(b) * Math.cos(a) * r, C.y + Math.cos(b) * r * 0.8, C.z + Math.sin(b) * Math.sin(a) * r * 0.6], i * 3);
  }
  const sparks = createGlowPoints({
    positions: sp, sizes: Float32Array.from({ length: sparkCount }, () => 0.1 + R() * 0.22),
    color: '#ffd9a0', size: 1, speed: 3, opacity: 0,
  });
  group.add(sparks);

  // distant lanterns drifting up in the background (soft bokeh)
  const farCount = n(16, 6);
  const farPos = new Float32Array(farCount * 3);
  const farBase = [];
  for (let i = 0; i < farCount; i++) {
    const b = { x: (R() - 0.5) * 60, y: R() * 16, z: C.z - 6 - R() * 30, v: 0.25 + R() * 0.3, ph: R() * 6.28 };
    if (Math.abs(b.x) < 7) b.x += Math.sign(b.x || 1) * 9; // keep the centre clear
    farBase.push(b);
  }
  const far = createGlowPoints({
    positions: farPos, sizes: Float32Array.from({ length: farCount }, () => 0.9 + R() * 1.1),
    color: '#ffb25a', size: 1, speed: 1.1, opacity: 0.8,
  });
  far.frustumCulled = false;
  group.add(far);

  function update(f) {
    cullByStation(group, f.s, 1, 2.4);
    if (!group.visible) { light.intensity = 0; return; }
    const t = f.time;
    // soften the big glows when the camera flies close past the lanterns
    const near = smoothstep(5, 18, f.camera.position.distanceTo(merge.position));
    const m = smoothstep(0.1, 0.8, f.sp[1]);          // 0 = far apart, 1 = merged
    const sep = lerp(11.5, 2.1, m);
    const bob = reduced ? 0 : 1;

    warm.group.position.set(
      C.x - sep / 2, C.y + (1 - m) * 2.4 + Math.sin(t * 0.9) * 0.3 * bob, C.z + (1 - m) * 2,
    );
    rose.group.position.set(
      C.x + sep / 2, C.y - (1 - m) * 1.4 + Math.sin(t * 0.8 + 1.7) * 0.3 * bob, C.z - (1 - m) * 2,
    );
    warm.group.rotation.set(0, t * 0.25, Math.sin(t * 0.7) * 0.06 * bob);
    rose.group.rotation.set(0, -t * 0.22, Math.sin(t * 0.6 + 1) * 0.06 * bob);
    warm.mat.uniforms.uBoost.value = 1 + 0.5 * m;
    rose.mat.uniforms.uBoost.value = 1 + 0.5 * m;
    warm.glow.material.opacity = (0.5 + 0.25 * m) * near;
    rose.glow.material.opacity = (0.5 + 0.25 * m) * near;

    const mm = m * m;
    merge.material.opacity = mm * 0.85 * near;
    merge.scale.setScalar(4 + 11 * mm);
    heart.material.opacity = near * smoothstep(0.75, 1, m) * (reduced ? 0.8 : 0.7 + 0.15 * Math.sin(t * 2.4));
    heart.scale.setScalar(lerp(1.5, 4.6, smoothstep(0.75, 1, m)) * (reduced ? 1 : 1 + 0.04 * Math.sin(t * 2.4)));
    sparks.material.uniforms.uOpacity.value = smoothstep(0.55, 1, m);
    light.intensity = 6 + 60 * mm;

    const arr = far.geometry.attributes.position.array;
    for (let i = 0; i < farCount; i++) {
      const b = farBase[i];
      const y = ((b.y + (reduced ? 0 : t * b.v)) % 20) - 2;
      arr[i * 3] = b.x + (reduced ? 0 : Math.sin(t * 0.4 + b.ph) * 1.2);
      arr[i * 3 + 1] = y + C.y - 2;
      arr[i * 3 + 2] = b.z;
    }
    far.geometry.attributes.position.needsUpdate = true;
  }

  return { update, group };
}
