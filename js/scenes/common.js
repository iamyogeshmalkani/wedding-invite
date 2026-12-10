/**
 * Shared helpers for every scene module: math, seeded RNG, terrain height,
 * glow textures, GPU point-sprite material, canvas text helpers.
 */
import * as THREE from 'three';

// ------------------------------------------------------------------ math
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
/** Frame-rate independent exponential smoothing. */
export const damp = (current, target, k, dt) => current + (target - current) * (1 - Math.exp(-k * dt));

/** Small deterministic PRNG so the world looks identical on every load. */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash2(x, y) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}
/** 2D value noise, 0..1 */
export function vnoise(x, y) {
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  return lerp(
    lerp(hash2(xi, yi), hash2(xi + 1, yi), u),
    lerp(hash2(xi, yi + 1), hash2(xi + 1, yi + 1), u),
    v,
  );
}

// ------------------------------------------------------------------ terrain
/** The moonlit proposal hill (world space). */
export const HILL = { x: 0, z: -100, h: 7.5, r: 15 };

/**
 * Height of the ground at (x, z). The camera corridor (|x| < ~16) is kept flat
 * so props sit cleanly; mountains rise to the sides; the hill is the one bump
 * on the path. Pure function so scenes can drop props onto the ground.
 */
export function terrainHeight(x, z) {
  const ax = Math.abs(x);
  const side = smoothstep(16, 70, ax);
  let h = side * (vnoise(x * 0.025 + 10, z * 0.025) * 26 + vnoise(x * 0.07, z * 0.07) * 5);
  h += (vnoise(x * 0.08, z * 0.08 + 5) - 0.5) * 1.2 * smoothstep(5, 18, ax);
  const dx = x - HILL.x, dz = z - HILL.z;
  h += HILL.h * Math.exp(-(dx * dx + dz * dz) / (2 * HILL.r * HILL.r));
  return h;
}

// ------------------------------------------------------------------ shared uniforms
/** Uniform objects shared by every glow-point material (updated once per frame in main.js). */
export const shared = {
  uTime: { value: 0 },
  uProj: { value: 900 },           // drawingBufferHeight / (2 tan(fov/2)) -> world size to pixels
  uFog: { value: 0.011 },
  uCam: { value: new THREE.Vector3() },
};

// ------------------------------------------------------------------ textures
let glowTex = null;
export function getGlowTexture() {
  if (glowTex) return glowTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(255,255,255,1)');
  grd.addColorStop(0.18, 'rgba(255,255,255,.65)');
  grd.addColorStop(0.5, 'rgba(255,255,255,.14)');
  grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  glowTex = new THREE.CanvasTexture(c);
  glowTex.colorSpace = THREE.SRGBColorSpace;
  return glowTex;
}

/** Additive billboard glow. */
export function makeGlowSprite(color, scale, opacity = 1) {
  const m = new THREE.SpriteMaterial({
    map: getGlowTexture(), color, transparent: true, opacity,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false,
  });
  const s = new THREE.Sprite(m);
  s.scale.set(scale, scale, 1);
  return s;
}

/** Soft 4-point star flare (for gems & sparkles). */
let starTex = null;
export function getStarTexture() {
  if (starTex) return starTex;
  const s = 128;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  g.translate(s / 2, s / 2);
  const ray = (len, w) => {
    const grd = g.createLinearGradient(-len, 0, len, 0);
    grd.addColorStop(0, 'rgba(255,255,255,0)');
    grd.addColorStop(0.5, 'rgba(255,255,255,1)');
    grd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = grd;
    g.beginPath();
    g.ellipse(0, 0, len, w, 0, 0, Math.PI * 2);
    g.fill();
  };
  ray(s / 2, 2.2);
  g.rotate(Math.PI / 2);
  ray(s / 2, 2.2);
  g.rotate(-Math.PI / 4);
  g.globalAlpha = 0.45;
  ray(s / 3.2, 1.6);
  g.rotate(Math.PI / 2);
  ray(s / 3.2, 1.6);
  starTex = new THREE.CanvasTexture(c);
  starTex.colorSpace = THREE.SRGBColorSpace;
  return starTex;
}

// ------------------------------------------------------------------ glow points
const POINT_VERT = /* glsl */`
uniform float uTime, uProj, uFog, uSize, uSpeed, uTwinkle, uGather;
uniform vec3 uCam, uBox;
attribute float aSize;
attribute float aPhase;
#ifdef USE_COLOR_ATTR
  attribute vec3 aColor;
  varying vec3 vColor;
#endif
#ifdef USE_TARGET
  attribute vec3 aTarget;
#endif
varying float vAlpha;
void main() {
  vec3 p = position;
  #ifdef USE_TARGET
    p = mix(p, aTarget, uGather);
  #endif
  #ifdef WRAP
    // Endless drifting volume that follows the camera, evaluated entirely on the GPU.
    p += vec3(sin(uTime * 0.15 + aPhase * 40.0) * 1.2, uTime * (0.25 + aPhase * 0.35), cos(uTime * 0.11 + aPhase * 33.0) * 1.2);
    vec3 c = uCam + vec3(0.0, 3.0, -22.0);
    p = c + mod(p - c + uBox * 0.5, uBox) - uBox * 0.5;
  #endif
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float dist = max(-mv.z, 0.1);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = clamp(aSize * uSize * uProj / dist, 1.0, 72.0);
  float tw = 0.62 + 0.38 * sin(uTime * uSpeed + aPhase * 6.2831);
  vAlpha = mix(1.0, tw, uTwinkle) * exp(-pow(uFog * dist, 2.0));
  #ifdef USE_COLOR_ATTR
    vColor = aColor;
  #endif
}`;

const POINT_FRAG = /* glsl */`
uniform vec3 uColor;
uniform float uOpacity;
varying float vAlpha;
#ifdef USE_COLOR_ATTR
  varying vec3 vColor;
#endif
void main() {
  float d = length(gl_PointCoord - 0.5) * 2.0;
  if (d > 1.0) discard;
  float glow = pow(1.0 - d, 2.2);
  float core = smoothstep(0.38, 0.0, d);
  float a = (glow + core * 0.8) * vAlpha * uOpacity;
  vec3 col = uColor;
  #ifdef USE_COLOR_ATTR
    col *= vColor;
  #endif
  gl_FragColor = vec4(col, a);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

/**
 * GPU-animated additive glow points.
 * @param {object} o
 *  positions: Float32Array (xyz), sizes (world units) / phases optional,
 *  colors: Float32Array rgb multipliers (optional), targets: Float32Array (optional "gather" targets),
 *  wrap: [x,y,z] box size for a camera-following drifting volume (optional),
 *  fog: apply distance fog fade (default true)
 */
export function createGlowPoints(o) {
  const count = o.positions.length / 3;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(o.positions, 3));
  const sizes = o.sizes || new Float32Array(count).fill(1);
  const phases = o.phases || Float32Array.from({ length: count }, (_, i) => hash2(i, 91));
  geo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  const defines = {};
  if (o.colors) { geo.setAttribute('aColor', new THREE.BufferAttribute(o.colors, 3)); defines.USE_COLOR_ATTR = ''; }
  if (o.targets) { geo.setAttribute('aTarget', new THREE.BufferAttribute(o.targets, 3)); defines.USE_TARGET = ''; }
  if (o.wrap) defines.WRAP = '';

  const mat = new THREE.ShaderMaterial({
    defines,
    uniforms: {
      uTime: shared.uTime,
      uProj: shared.uProj,
      uFog: o.fog === false ? { value: 0 } : shared.uFog,
      uCam: shared.uCam,
      uBox: { value: new THREE.Vector3(...(o.wrap || [1, 1, 1])) },
      uSize: { value: o.size ?? 1 },
      uSpeed: { value: o.speed ?? 2 },
      uTwinkle: { value: o.twinkle ?? 1 },
      uGather: { value: 1 },
      uColor: { value: new THREE.Color(o.color ?? 0xffffff) },
      uOpacity: { value: o.opacity ?? 1 },
    },
    vertexShader: POINT_VERT,
    fragmentShader: POINT_FRAG,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const pts = new THREE.Points(geo, mat);
  pts.frustumCulled = !(o.wrap || o.targets);
  return pts;
}

// ------------------------------------------------------------------ canvas text helpers
export function wrapLines(ctx, text, maxWidth) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (ctx.measureText(t).width > maxWidth && line) { lines.push(line); line = w; } else line = t;
  }
  if (line) lines.push(line);
  return lines;
}

export function roundRectPath(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}

/** A flat random-in-box Float32Array helper. */
export function randomPositions(count, rand, [sx, sy, sz], [ox = 0, oy = 0, oz = 0] = []) {
  const a = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    a[i * 3] = ox + (rand() - 0.5) * sx;
    a[i * 3 + 1] = oy + (rand() - 0.5) * sy;
    a[i * 3 + 2] = oz + (rand() - 0.5) * sz;
  }
  return a;
}

/** Show/hide a group by distance (in station units) from the camera to save draw calls. */
export function cullByStation(group, s, station, range) {
  group.visible = Math.abs(s - station) < range;
}
