/**
 * Shared helpers for every scene module: math, seeded RNG, materials, arch shapes,
 * garlands, a contact-shadow texture and a canvas rangoli generator.
 * Nothing here uses additive blending or bloom: every colour is a flat, lit material.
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

// ------------------------------------------------------------------ shared uniforms
/** Uniform objects shared across materials (updated once per frame in main.js). */
export const shared = {
  uTime: { value: 0 },
};

// ------------------------------------------------------------------ materials
/** Flat-shaded Lambert: the low-poly look. */
export const lambert = (color, o = {}) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...o });
/** Standard material for brass, mirrors and lacquered wood. */
export const standard = (color, o = {}) => new THREE.MeshStandardMaterial({
  color, flatShading: true, roughness: 0.5, metalness: 0.1, ...o,
});
export const BRASS = '#c9993a';

/** Add a mesh to a parent in one line. */
export function put(parent, geometry, material, x = 0, y = 0, z = 0, o = {}) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  if (o.rx) m.rotation.x = o.rx;
  if (o.ry) m.rotation.y = o.ry;
  if (o.rz) m.rotation.z = o.rz;
  if (o.s) m.scale.setScalar(o.s);
  parent.add(m);
  return m;
}

// ------------------------------------------------------------------ arch shapes
/**
 * A pointed (Mughal) arch opening centred on x = 0, standing on y = 0.
 * halfW: half width; spring: height where the curve begins; peak: height of the point.
 */
export function pointedArch(halfW, spring, peak, path = new THREE.Shape()) {
  const d = peak - spring;
  path.moveTo(-halfW, 0);
  path.lineTo(-halfW, spring);
  path.bezierCurveTo(-halfW, spring + d * 0.5, -halfW * 0.3, spring + d * 0.85, 0, peak);
  path.bezierCurveTo(halfW * 0.3, spring + d * 0.85, halfW, spring + d * 0.5, halfW, spring);
  path.lineTo(halfW, 0);
  path.closePath();
  return path;
}

/** A rectangle of width w and height h from (-w/2, 0), as a Shape. */
export function rectShape(w, h) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h); s.lineTo(-w / 2, h); s.closePath();
  return s;
}

/** Wall bay: a w x h slab with a pointed-arch window cut out. Extruded `depth` along +z. */
export function archBayGeometry(w, h, openW, spring, peak, depth) {
  const shape = rectShape(w, h);
  const hole = pointedArch(openW / 2, spring, peak, new THREE.Path());
  shape.holes.push(hole);
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 10 });
  return g;
}

// ------------------------------------------------------------------ colour helpers
export function jitter(base, r, amount = 0.06) {
  const c = new THREE.Color(base);
  const hsl = {};
  c.getHSL(hsl);
  c.setHSL(hsl.h + (r() - 0.5) * amount * 0.5, clamp(hsl.s + (r() - 0.5) * amount * 2), clamp(hsl.l + (r() - 0.5) * amount * 2));
  return c;
}

// ------------------------------------------------------------------ garlands
/** Points of a sagging string between a and b (parabola ~ catenary), n samples. */
export function garlandPoints(a, b, sag, n) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    out.push(new THREE.Vector3(
      lerp(a.x, b.x, t),
      lerp(a.y, b.y, t) - sag * 4 * t * (1 - t),
      lerp(a.z, b.z, t),
    ));
  }
  return out;
}

const MARIGOLDS = ['#f08a1c', '#f6a21a', '#e8740f', '#f7b928', '#fbc93a'];
export const MARIGOLD_GEO = new THREE.IcosahedronGeometry(1, 1);
export const LEAF_GEO = (() => {
  const g = new THREE.ConeGeometry(0.5, 1.4, 4);
  g.translate(0, -0.7, 0);
  return g;
})();

/**
 * Builds one InstancedMesh of marigold heads for a set of strands.
 * strands: array of arrays of {x,y,z,s?} points. Returns {mesh, base} where base
 * holds the original positions so a scene can sway them.
 */
export function marigoldStrands(strands, r, size = 0.17) {
  const total = strands.reduce((a, s) => a + s.length, 0);
  const mesh = new THREE.InstancedMesh(MARIGOLD_GEO, lambert('#ffffff'), Math.max(1, total));
  const base = new Float32Array(total * 4);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();
  let k = 0;
  for (const strand of strands) {
    for (const p of strand) {
      const s = (p.s ?? 1) * size * (0.85 + r() * 0.35);
      q.setFromEuler(new THREE.Euler(r() * 3, r() * 3, r() * 3));
      sc.set(s, s * 0.8, s);
      m.compose(new THREE.Vector3(p.x, p.y, p.z), q, sc);
      mesh.setMatrixAt(k, m);
      mesh.setColorAt(k, jitter(MARIGOLDS[Math.floor(r() * MARIGOLDS.length)], r, 0.05));
      base.set([p.x, p.y, p.z, s], k * 4);
      k++;
    }
  }
  mesh.instanceMatrix.needsUpdate = true;
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
  mesh.frustumCulled = false;
  return { mesh, base, count: total };
}

// ------------------------------------------------------------------ contact shadow
let blobTex = null;
function getBlobTexture() {
  if (blobTex) return blobTex;
  const s = 64;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grd = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grd.addColorStop(0, 'rgba(0,0,0,0.55)');
  grd.addColorStop(0.6, 'rgba(0,0,0,0.3)');
  grd.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grd;
  g.fillRect(0, 0, s, s);
  blobTex = new THREE.CanvasTexture(c);
  return blobTex;
}
const BLOB_GEO = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
/** A soft contact shadow lying on the floor. */
export function blob(x, z, w, d = w, opacity = 0.5) {
  const m = new THREE.Mesh(BLOB_GEO, new THREE.MeshBasicMaterial({
    map: getBlobTexture(), transparent: true, opacity, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
  }));
  m.position.set(x, 0.03, z);
  m.scale.set(w, 1, d);
  return m;
}

// ------------------------------------------------------------------ rangoli
/**
 * A rangoli drawn on a canvas: concentric petal rings, dots and a star.
 * colors: array of hex colours used in order from the outside in.
 */
export function makeRangoli(size, colors, folds = 12, seed = 7) {
  const r = rng(seed);
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const g = c.getContext('2d');
  const R = size / 2;
  g.translate(R, R);
  const petal = (len, wid, color, dist) => {
    for (let i = 0; i < folds; i++) {
      g.save();
      g.rotate((i / folds) * Math.PI * 2);
      g.translate(0, -dist);
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(0, 0);
      g.bezierCurveTo(wid, -len * 0.25, wid * 0.8, -len * 0.8, 0, -len);
      g.bezierCurveTo(-wid * 0.8, -len * 0.8, -wid, -len * 0.25, 0, 0);
      g.fill();
      g.restore();
    }
  };
  const ring = (rad, w, color) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); g.arc(0, 0, rad, 0, Math.PI * 2); g.stroke(); };
  const dots = (rad, n, dr, color) => {
    g.fillStyle = color;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      g.beginPath(); g.arc(Math.cos(a) * rad, Math.sin(a) * rad, dr, 0, Math.PI * 2); g.fill();
    }
  };
  const [c0, c1, c2, c3 = c0] = colors;
  ring(R * 0.97, size * 0.012, c0);
  dots(R * 0.9, folds * 3, size * 0.007, c1);
  petal(R * 0.3, R * 0.11, c0, R * 0.88);          // outer petals pointing in
  g.save(); g.rotate(Math.PI / folds);
  petal(R * 0.34, R * 0.13, c2, R * 0.68);
  g.restore();
  ring(R * 0.5, size * 0.01, c1);
  dots(R * 0.44, folds * 2, size * 0.008, c3);
  petal(R * 0.26, R * 0.09, c1, R * 0.42);
  g.save(); g.rotate(Math.PI / folds);
  petal(R * 0.2, R * 0.07, c0, R * 0.22);
  g.restore();
  g.fillStyle = c2;
  g.beginPath(); g.arc(0, 0, R * 0.06, 0, Math.PI * 2); g.fill();
  void r;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

/** Lay a rangoli disc on the floor. */
export function rangoliDecal(radius, tex, x, z, opacity = 1) {
  const m = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 48).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({
      map: tex, transparent: true, opacity, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }),
  );
  m.position.set(x, 0.02, z);
  return m;
}

/** Show/hide a group by distance (in station units) from the camera to save draw calls. */
export function cullByStation(group, s, station, range = 1.2) {
  group.visible = Math.abs(s - station) < range;
}

/** Lathe profile helper: [[radius, y], ...] -> geometry. */
export function lathe(points, seg = 14) {
  return new THREE.LatheGeometry(points.map(([x, y]) => new THREE.Vector2(x, y)), seg);
}
