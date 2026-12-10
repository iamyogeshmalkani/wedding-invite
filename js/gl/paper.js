/**
 * Procedural material textures: paper grain, height-to-normal conversion and
 * the foil pipeline that turns one painted card face into the maps a physical
 * material needs.
 *
 *   colour canvas  paper + matte ink + foil colour        -> map (sRGB)
 *   mask canvas    white where the foil is                -> drives the maps below
 *   ORM            G roughness, B metalness (half res)    -> roughnessMap + metalnessMap
 *   normal         emboss from the blurred mask + grain   -> normalMap (half res)
 */
import * as THREE from 'three';

export const canvas = (w, h) => {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
};

/** Small seeded random generator so every load looks the same. */
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const smooth = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

/** Tileable grey noise with short fibres: the grain of handmade cotton paper. */
export function noiseTile(size = 512, seed = 7) {
  const c = canvas(size, size);
  const g = c.getContext('2d');
  const r = rng(seed);
  const img = g.createImageData(size, size);
  const d = img.data;
  for (let i = 0; i < size * size; i++) {
    const v = 128 + (r() - 0.5) * 150;
    d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
    d[i * 4 + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  g.lineCap = 'round';
  for (let i = 0; i < 1800; i++) {
    const x = r() * size, y = r() * size, a = r() * Math.PI, len = 5 + r() * 18;
    g.strokeStyle = r() < 0.5 ? 'rgba(0,0,0,0.10)' : 'rgba(255,255,255,0.12)';
    g.lineWidth = 0.6 + r() * 0.7;
    for (const ox of [-size, 0, size]) {
      for (const oy of [-size, 0, size]) {
        g.beginPath();
        g.moveTo(x + ox, y + oy);
        g.lineTo(x + ox + Math.cos(a) * len, y + oy + Math.sin(a) * len);
        g.stroke();
      }
    }
  }
  return c;
}

/** Grey canvas to a 0..1 height array (red channel). */
export function heightOf(c) {
  const { width: w, height: h } = c;
  const d = c.getContext('2d').getImageData(0, 0, w, h).data;
  const out = new Float32Array(w * h);
  for (let i = 0; i < out.length; i++) out[i] = d[i * 4] / 255;
  return out;
}

/** Separable box blur, repeated `passes` times (about a gaussian). */
export function boxBlur(src, w, h, r, passes = 2) {
  const a = Float32Array.from(src);
  const b = new Float32Array(w * h);
  const win = 2 * r + 1;
  for (let p = 0; p < passes; p++) {
    for (let y = 0; y < h; y++) {
      const row = y * w;
      let sum = 0;
      for (let x = -r; x <= r; x++) sum += a[row + Math.min(w - 1, Math.max(0, x))];
      for (let x = 0; x < w; x++) {
        b[row + x] = sum / win;
        sum += a[row + Math.min(w - 1, x + r + 1)] - a[row + Math.max(0, x - r)];
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0;
      for (let y = -r; y <= r; y++) sum += b[Math.min(h - 1, Math.max(0, y)) * w + x];
      for (let y = 0; y < h; y++) {
        a[y * w + x] = sum / win;
        sum += b[Math.min(h - 1, y + r + 1) * w + x] - b[Math.max(0, y - r) * w + x];
      }
    }
  }
  return a;
}

/** Height array to a normal-map canvas. `wrap` makes it tile. */
export function normalCanvas(hgt, w, h, k, wrap = true) {
  const c = canvas(w, h);
  const g = c.getContext('2d');
  const img = g.createImageData(w, h);
  const d = img.data;
  const at = (x, y) => {
    if (wrap) return hgt[((y + h) % h) * w + ((x + w) % w)];
    return hgt[Math.min(h - 1, Math.max(0, y)) * w + Math.min(w - 1, Math.max(0, x))];
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const nx = -(at(x + 1, y) - at(x - 1, y)) * 0.5 * k;
      const ny = (at(x, y + 1) - at(x, y - 1)) * 0.5 * k;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const i = (y * w + x) * 4;
      d[i] = (nx * inv * 0.5 + 0.5) * 255;
      d[i + 1] = (ny * inv * 0.5 + 0.5) * 255;
      d[i + 2] = (inv * 0.5 + 0.5) * 255;
      d[i + 3] = 255;
    }
  }
  g.putImageData(img, 0, 0);
  return c;
}

export function textureFrom(c, { srgb = false, aniso = 4, repeat = false } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = aniso;
  t.generateMipmaps = true;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.magFilter = THREE.LinearFilter;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** Paper grain over the colour map, twice at different scales so it never visibly repeats. */
export function addGrain(g, tile, W, H, amount) {
  g.save();
  g.globalCompositeOperation = 'overlay';
  const pat = g.createPattern(tile, 'repeat');
  g.fillStyle = pat;
  g.globalAlpha = amount;
  g.fillRect(0, 0, W, H);
  if (pat.setTransform) {
    pat.setTransform(new DOMMatrix().rotate(37).scale(1.7));
    g.globalAlpha = amount * 0.6;
    g.fillRect(0, 0, W, H);
  }
  g.restore();
}

/**
 * Finish a painted face.
 *   colour, mask  canvases of the same size (mask: white foil on black)
 *   tile          the paper noise tile
 *   (the paper grain on the colour map is added by the painter, before the foil, so foil stays smooth)
 *   o.grainK      grain strength in the normal map (velvet pile uses more)
 *   o.emboss      strength of the foil emboss
 *   o.paperRough, o.foilRough, o.roughNoise
 * Returns { map, orm, normal } as textures. The source canvases are released.
 */
export function finishFace(colour, mask, tile, tileHeight, o) {
  const W = colour.width, H = colour.height;
  const hw = W >> 1, hh = H >> 1;

  // foil mask at half resolution
  const mc = canvas(hw, hh);
  const mg = mc.getContext('2d');
  mg.drawImage(mask, 0, 0, hw, hh);
  const md = mg.getImageData(0, 0, hw, hh).data;
  const m = new Float32Array(hw * hh);
  for (let i = 0; i < m.length; i++) m[i] = md[i * 4] / 255;
  mask.width = mask.height = 1;
  mc.width = mc.height = 1;

  const r = Math.max(1, Math.round(hw / 640));
  const blurred = boxBlur(m, hw, hh, r, 2);
  const S = o.emboss * (2 * r + 1);
  const G = o.grainK;
  const ts = Math.sqrt(tileHeight.length) | 0;
  const noise = (x, y) => tileHeight[(y % ts) * ts + (x % ts)];

  const orm = canvas(hw, hh), nrm = canvas(hw, hh);
  const oi = orm.getContext('2d').createImageData(hw, hh);
  const ni = nrm.getContext('2d').createImageData(hw, hh);
  const od = oi.data, nd = ni.data;
  for (let y = 0; y < hh; y++) {
    const ym = Math.max(0, y - 1), yp = Math.min(hh - 1, y + 1);
    for (let x = 0; x < hw; x++) {
      const xm = Math.max(0, x - 1), xp = Math.min(hw - 1, x + 1);
      const i = y * hw + x;
      const dhx = (blurred[y * hw + xp] - blurred[y * hw + xm]) * 0.5;
      const dhy = (blurred[yp * hw + x] - blurred[ym * hw + x]) * 0.5;
      const dgx = (noise(xp, y) - noise(xm, y)) * 0.5;
      const dgy = (noise(x, yp) - noise(x, ym)) * 0.5;
      const gk = G * (1 - 0.85 * m[i]);
      const nx = -(S * dhx + gk * dgx);
      const ny = S * dhy + gk * dgy;
      const inv = 1 / Math.hypot(nx, ny, 1);
      const j = i * 4;
      nd[j] = (nx * inv * 0.5 + 0.5) * 255;
      nd[j + 1] = (ny * inv * 0.5 + 0.5) * 255;
      nd[j + 2] = (inv * 0.5 + 0.5) * 255;
      nd[j + 3] = 255;

      const f = smooth(0.25, 0.75, m[i]);
      const n = noise(x, y) - 0.5;
      const rough = (o.paperRough + n * o.roughNoise) * (1 - f) + (o.foilRough + n * o.roughNoise * 0.5) * f;
      od[j] = 255;
      od[j + 1] = Math.min(255, Math.max(0, rough * 255));
      od[j + 2] = f * 255;
      od[j + 3] = 255;
    }
  }
  orm.getContext('2d').putImageData(oi, 0, 0);
  nrm.getContext('2d').putImageData(ni, 0, 0);

  return {
    map: textureFrom(colour, { srgb: true, aniso: o.aniso }),
    orm: textureFrom(orm, { aniso: o.aniso }),
    normal: textureFrom(nrm, { aniso: o.aniso }),
  };
}

/** Upload to the GPU now, then release the canvas memory. */
export function upload(renderer, textures) {
  for (const t of textures) {
    if (!t) continue;
    renderer.initTexture(t);
    const c = t.image;
    if (c && c.getContext) { c.width = 1; c.height = 1; }
  }
}
