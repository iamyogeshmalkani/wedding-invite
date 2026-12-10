/**
 * The artwork. Every card face is painted twice onto canvases of the same
 * size, once as colour (paper, matte ink, foil colour) and once as a foil mask
 * (white wherever the foil is). paper.js turns that pair into colour, roughness,
 * metalness and normal maps, so the foil is genuinely metallic and raised.
 *
 * Layout is in "units" where the card is 100 units wide, so one layout serves
 * every texture resolution.
 */
import { canvas, finishFace, addGrain, boxBlur, normalCanvas, textureFrom } from './paper.js';

/* ------------------------------------------------------------------ colour helpers */
const toRgb = (h) => {
  let s = h.replace('#', '');
  if (s.length === 3) s = s.split('').map((c) => c + c).join('');
  return [0, 2, 4].map((i) => parseInt(s.slice(i, i + 2), 16));
};
export const mix = (a, b, t) => {
  const A = toRgb(a), B = toRgb(b);
  return `#${A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('')}`;
};
/**
 * Foil is the palette's rule colour, lifted toward bright metal so a dull rule
 * still reads as gold. On light paper the lift is small, or the foil washes out.
 */
export const foilColour = (rule, paper = '#000') => {
  const [r, g, b] = toRgb(paper);
  return mix(rule, '#ffe7a6', (r + g + b) / 3 > 170 ? 0.08 : 0.38);
};

/* ------------------------------------------------------------------ fonts */
const DISPLAY = '"Rozha One", "Noto Serif Devanagari", Georgia, serif';
const SERIF = '"EB Garamond", Georgia, "Times New Roman", serif';
const TEXT = 'Mukta, system-ui, -apple-system, "Segoe UI", sans-serif';
export const fonts = {
  display: (px) => `400 ${px}px ${DISPLAY}`,
  serif: (px) => `600 ${px}px ${SERIF}`,
  serifI: (px) => `italic 600 ${px}px ${SERIF}`,
  text: (px) => `400 ${px}px ${TEXT}`,
  textM: (px) => `500 ${px}px ${TEXT}`,
};
/* ------------------------------------------------------------------ SVG motifs rasterised from the page's symbols */
const imgs = new Map();
const key = (id, fg, paper, px) => `${id}|${fg}|${paper}|${Math.round(px)}`;

async function loadSymbol(id, fg, paper, px) {
  const k = key(id, fg, paper, px);
  if (imgs.has(k)) return;
  const sym = document.getElementById(id);
  if (!sym) return;
  const vb = sym.getAttribute('viewBox');
  const [, , vw, vh] = vb.split(/\s+/).map(Number);
  const w = Math.round(px), h = Math.round((px * vh) / vw);
  const inner = sym.innerHTML.split('var(--paper)').join(paper);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${vb}" width="${w}" height="${h}" fill="${fg}" color="${fg}">${inner}</svg>`;
  const img = new Image();
  img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  try { await img.decode(); } catch { return; }
  imgs.set(k, img);
}

/* ------------------------------------------------------------------ layout helpers */
function wrapLines(ctx, text, maxW) {
  const words = String(text).split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (cur && ctx.measureText(t).width > maxW) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  return lines;
}

/** A vertical stack of centred items that is scaled to fit and spread to fill. */
class Plan {
  constructor(ctx, u, cx) { this.ctx = ctx; this.u = u; this.cx = cx; this.items = []; this.needs = []; }

  text(str, { font, size, color, layer = 'ink', lh = 1.3, maxW = 76, gap = 2 }) {
    if (!str) return this;
    const { ctx, u, cx } = this;
    let sz = size;
    let lines = [];
    for (let t = 0; t < 12; t++) {
      ctx.font = font(sz * u);
      lines = wrapLines(ctx, str, maxW * u);
      if (Math.max(...lines.map((l) => ctx.measureText(l).width)) <= maxW * u * 1.002) break;
      sz *= 0.94;
    }
    const f = font(sz * u);
    const line = sz * lh * u;
    this.items.push({
      h: lines.length * line, gap: gap * u, layer, color,
      draw: (c, y, col) => {
        c.font = f; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
        lines.forEach((l, i) => c.fillText(l, cx, y + i * line + (line - sz * u) / 2 + sz * u * 0.8));
      },
    });
    return this;
  }

  /** One symbol, or several drawn on top of each other (a frame and its scene). */
  motif(ids, size, { gap = 2, layer = 'foil', aspect = 1 } = {}) {
    const { u, cx } = this;
    const list = [].concat(ids);
    const px = Math.round(size * u);
    list.forEach((id) => this.needs.push({ id, px }));
    const h = px / aspect;
    this.items.push({
      h, gap: gap * u, layer,
      draw: (c, y, col, pass) => {
        for (const id of list) {
          const im = imgs.get(key(id, pass.fg, pass.paper, px));
          if (im) c.drawImage(im, cx - px / 2, y, px, h);
        }
      },
    });
    return this;
  }

  divider(width, { gap = 2 } = {}) {
    const { u } = this;
    const px = Math.round(width * u);
    this.needs.push({ id: 'divider', px });
    const h = (px * 12) / 160;
    this.items.push({
      h, gap: gap * u, layer: 'foil',
      draw: (c, y, col, pass) => {
        const im = imgs.get(key('divider', pass.fg, pass.paper, px));
        if (im) c.drawImage(im, this.cx - px / 2, y, px, h);
      },
    });
    return this;
  }

  total() { return this.items.reduce((a, it, i) => a + it.h + (i < this.items.length - 1 ? it.gap : 0), 0); }

  /** Stack inside [top, bottom], spreading spare room into the gaps (never more than a little). */
  place(top, bottom) {
    const n = this.items.length;
    const extra = Math.max(0, bottom - top - this.total());
    const add = n > 1 ? Math.min(extra / (n - 1), 3.2 * this.u) : 0;
    const used = this.total() + add * (n - 1);
    let y = top + (bottom - top - used) / 2;
    for (const it of this.items) { it.y = y; y += it.h + it.gap + add; }
    return this;
  }

  paint(pass) {
    for (const it of this.items) {
      if (it.layer === 'foil') it.draw(pass.ctx, it.y, pass.fg, pass);
      else if (pass.name === 'colour') it.draw(pass.ctx, it.y, it.color, pass);
    }
  }
}

/** Try scales from large to small until the stack fits. */
function fit(build, avail) {
  let plan;
  for (const s of [1, 0.95, 0.9, 0.86, 0.82, 0.78, 0.74, 0.7]) {
    plan = build(s);
    if (plan.total() <= avail) break;
  }
  return plan;
}

/* ------------------------------------------------------------------ frames */
/**
 * A running vine along one side: a sine line with a small leaf at each crest
 * and trough, drawn in the local frame of that side (x along it, y inward).
 */
function vine(c, u, x0, y0, angle, length, amp) {
  const step = Math.max(2.6 * u, length / Math.round(length / (3.2 * u)));
  const n = Math.round(length / step);
  const leaf = (x, y, dir) => {
    const L = 1.05 * u, w = 0.42 * u;
    c.beginPath();
    c.moveTo(x, y);
    c.quadraticCurveTo(x + w, y + dir * L * 0.55, x + w * 0.2, y + dir * L);
    c.quadraticCurveTo(x - w, y + dir * L * 0.55, x, y);
    c.fill();
  };
  c.save();
  c.translate(x0, y0);
  c.rotate(angle);
  c.lineWidth = 0.16 * u;
  c.beginPath();
  for (let x = 0; x <= length + 0.5; x += u * 0.25) {
    const y = amp * Math.sin((x / step) * Math.PI * 2);
    if (x === 0) c.moveTo(x, y); else c.lineTo(x, y);
  }
  c.stroke();
  for (let k = 0; k < n; k++) {
    const x = step * (k + 0.25);
    leaf(x, amp, 1);
    leaf(x + step / 2, -amp, -1);
    c.beginPath(); c.arc(x + step * 0.75, 0, 0.2 * u, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.arc(x + step * 0.25, 0, 0.2 * u, 0, Math.PI * 2); c.fill();
  }
  c.restore();
}

/**
 * The border: an outer rule, an inner hairline, a vine between them (when
 * `band` is set) and a mandala in each corner.
 */
function frame(pass, u, W, H, inset, cornerSize, band = 0) {
  const c = pass.ctx;
  c.save();
  c.strokeStyle = c.fillStyle = pass.fg;
  c.lineJoin = 'miter';
  c.lineWidth = 0.4 * u;
  c.strokeRect(inset * u, inset * u, W - 2 * inset * u, H - 2 * inset * u);
  c.lineWidth = 0.15 * u;
  const i2 = (inset + (band || 1.5)) * u;
  c.strokeRect(i2, i2, W - 2 * i2, H - 2 * i2);
  if (band) {
    const mid = (inset + band / 2) * u, clear = cornerSize * 0.78 * u, amp = 0.45 * u;
    const lx = W - 2 * inset * u - 2 * clear, ly = H - 2 * inset * u - 2 * clear;
    vine(c, u, inset * u + clear, mid, 0, lx, amp);
    vine(c, u, W - mid, inset * u + clear, Math.PI / 2, ly, amp);
    vine(c, u, W - inset * u - clear, H - mid, Math.PI, lx, amp);
    vine(c, u, mid, H - inset * u - clear, -Math.PI / 2, ly, amp);
  }
  const im = imgs.get(key('o-corner', pass.fg, pass.paper, cornerSize * u));
  if (im) {
    const s = cornerSize * u;
    const off = inset * u - (s * 2) / 34;
    const at = (sx, sy, x, y) => { c.save(); c.translate(x, y); c.scale(sx, sy); c.drawImage(im, 0, 0, s, s); c.restore(); };
    at(1, 1, off, off);
    at(-1, 1, W - off, off);
    at(1, -1, off, H - off);
    at(-1, -1, W - off, H - off);
  }
  c.restore();
}

async function render(W, H, paper, foil, grain, tile, build) {
  const colour = canvas(W, H), mask = canvas(W, H);
  const cg = colour.getContext('2d'), mg = mask.getContext('2d');
  cg.fillStyle = paper; cg.fillRect(0, 0, W, H);
  addGrain(cg, tile, W, H, grain);
  mg.fillStyle = '#000'; mg.fillRect(0, 0, W, H);
  const u = W / 100;
  const layout = build(cg, u);
  const passes = [
    { name: 'mask', ctx: mg, fg: '#fff', paper: '#000' },
    { name: 'colour', ctx: cg, fg: foil, paper },
  ];
  for (const p of passes) await Promise.all(layout.needs.map((n) => loadSymbol(n.id, p.fg, p.paper, n.px)));
  for (const p of passes) layout.paint(p);
  return { colour, mask };
}

/* ------------------------------------------------------------------ card faces */
const EDGE_NEED = (size, u) => ({ id: 'o-corner', px: Math.round(size * u) });

const VIGNETTE_ASPECT = 240 / 262;

export async function paintCard(card, W, tools) {
  const H = Math.round((W * 7) / 5);
  const pal = card.palette;
  const foil = foilColour(pal.rule, pal.paper);
  const intro = card.kind === 'intro';
  const inset = intro ? 7 : 3.4;
  const band = intro ? 2.8 : 3;
  const cornerSize = intro ? 12 : 11.5;

  const { colour, mask } = await render(W, H, pal.paper, foil, 0.32, tools.tile, (ctx, u) => {
    const cx = W / 2;
    const pad = inset + band + 2.4;
    const top = pad * u, bottom = H - pad * u;
    const avail = bottom - top;
    const wide = 100 - 2 * (pad + 1.2);
    const build = (s) => {
      const p = new Plan(ctx, u, cx);
      const ink = (str, size, o = {}) => p.text(str, { font: fonts.serifI, size: size * s, color: pal.ink, lh: 1.28, maxW: wide, gap: 1.2 * s, ...o });
      if (intro) {
        const g = card;
        ink(g.greeting, 3.8, { gap: 1.8 * s });
        p.text(g.invocation, { font: fonts.display, size: 3.9 * s, color: pal.rule, layer: 'foil', lh: 1.4, gap: 1 * s, maxW: wide });
        p.motif('v-ganesh', 15 * s, { gap: 1.4 * s });
        g.shloka.forEach((l, i) => p.text(l, { font: fonts.display, size: 3 * s, color: pal.accent, lh: 1.5, gap: i ? 2.2 * s : 0.1 * s, maxW: wide }));
        p.divider(34 * s, { gap: 1.8 * s });
        ink(g.blessingsLabel, 3.6, { gap: 0.4 * s });
        g.grandparents.forEach((l, i) => p.text(l, { font: fonts.serif, size: 4 * s, color: pal.ink, lh: 1.25, gap: i ? 2 * s : 0.2 * s, maxW: wide }));
        g.hosts.forEach((l, i) => p.text(l, { font: fonts.serif, size: 4.5 * s, color: pal.accent, lh: 1.25, gap: i ? 0.9 * s : 0.2 * s, maxW: wide }));
        ink(g.hostsLine, 3.6, { gap: 1.8 * s });
        [g.groom, g.bride].forEach((who, i) => {
          if (i) p.divider(22 * s, { gap: 1.2 * s });
          p.text(who.name, { font: fonts.display, size: 9 * s, layer: 'foil', lh: 1.25, gap: 0.2 * s, maxW: wide });
          ink(`${who.relation} ${who.parents}`, 3.6, { gap: i ? 1.8 * s : 1.2 * s });
        });
        p.divider(34 * s, { gap: 1.6 * s });
        p.text(g.muhuratDate, { font: fonts.serif, size: 4.8 * s, color: pal.accent, lh: 1.2, gap: 0.2 * s, maxW: wide });
        ink(`${g.muhuratLabel} ${g.muhuratTime}`, 3.8, { gap: 1.4 * s });
        p.text(g.venue, { font: fonts.serif, size: 4.2 * s, color: pal.ink, lh: 1.2, gap: 0.1 * s, maxW: wide });
        ink(g.address, 3.5, { gap: 1.8 * s });
        if (g.welcome) ink(`${g.welcomeLabel} ${g.welcome}`, 3.6, { gap: 1 * s });
        if (g.compliments) ink(`${g.complimentsLabel} ${g.compliments}`, 3.6, { gap: 0 });
      } else {
        p.text(card.localName, { font: fonts.display, size: 11 * s, layer: 'foil', lh: 1.4, gap: 0 * s, maxW: wide });
        p.text(card.name, { font: fonts.serifI, size: 6.4 * s, color: pal.accent, lh: 1.1, gap: 1.6 * s, maxW: wide });
        p.motif(card.vignette, 66 * s, { gap: 1.4 * s, aspect: VIGNETTE_ASPECT });
        p.text(card.date, { font: fonts.serif, size: 6 * s, color: pal.accent, lh: 1.2, gap: 0.6 * s, maxW: wide });
        p.text(card.time, { font: fonts.textM, size: 4 * s, color: pal.ink, lh: 1.3, gap: 1.6 * s, maxW: wide });
        p.text(card.venue, { font: fonts.serifI, size: 4.9 * s, color: pal.ink, lh: 1.15, gap: 1.6 * s, maxW: wide });
        if (card.dress) p.text(`${card.dressLabel}: ${card.dress}`, { font: fonts.text, size: 3.5 * s, color: pal.ink, lh: 1.35, gap: 0, maxW: wide });
      }
      return p;
    };
    const plan = fit(build, avail).place(top, bottom);
    plan.needs.push(EDGE_NEED(cornerSize, u));
    return {
      needs: plan.needs,
      paint: (pass) => { frame(pass, u, W, H, inset, cornerSize, band); plan.paint(pass); },
    };
  });
  return finishFace(colour, mask, tools.tile, tools.tileHeight, {
    grainK: 0.55, emboss: 0.8, paperRough: 0.86, foilRough: 0.27, roughNoise: 0.1, aniso: tools.aniso,
  });
}

/* ------------------------------------------------------------------ the laser-cut jaali border (main card) */
export function paintJaali(W) {
  const H = Math.round((W * 7) / 5);
  const c = canvas(W, H);
  const g = c.getContext('2d');
  const u = W / 100;
  g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
  g.fillStyle = '#000';
  const p = 2.5 * u;          // lattice pitch
  const lo = 1.1 * u, hi = 4.7 * u; // band measured from the card edge
  const half = p * 0.42;
  const cell = (x, y) => {
    const d = Math.min(x, W - x, y, H - y);
    if (d < lo + half * 0.8 || d > hi - half * 0.2) return;
    g.beginPath();
    g.moveTo(x, y - half); g.lineTo(x + half, y); g.lineTo(x, y + half); g.lineTo(x - half, y);
    g.closePath(); g.fill();
    g.beginPath(); g.arc(x + p / 2, y, half * 0.26, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(x, y + p / 2, half * 0.26, 0, Math.PI * 2); g.fill();
  };
  // rows and columns are centred on the card so the pattern is symmetric left to right
  for (let j = 0; j * p < H / 2 + p; j++) {
    for (let i = 0; i * p < W / 2 + p; i++) {
      for (const sx of [1, -1]) for (const sy of [1, -1]) {
        cell(W / 2 + sx * (i + 0.5) * p, H / 2 + sy * (j + 0.5) * p);
      }
    }
  }
  return textureFrom(c, { aniso: 4 });
}

/* ------------------------------------------------------------------ lid face */
const ARCH = 'M1 100V40C1 24 28 16 50 1C72 16 99 24 99 40V100Z';

export async function paintLid(brand, preset, W, tools) {
  const H = Math.round((W * 19.4) / 14.4);
  const foil = foilColour(preset.foil);
  const { colour, mask } = await render(W, H, preset.velvet, foil, 0.42, tools.tile, (ctx, u) => {
    const cx = W / 2;
    const mono = new Plan(ctx, u, cx);
    mono.text(brand.monogram, { font: fonts.display, size: 12, layer: 'foil', lh: 1.25, gap: 1, maxW: 56 });
    mono.divider(30, { gap: 2.5 });
    mono.text(brand.title, { font: fonts.display, size: 5.6, layer: 'foil', lh: 1.55, gap: 0, maxW: 56 });
    mono.place(H * 0.745, H * 0.905);
    const archW = 60, archH = 66, ax = (100 - archW) / 2, ay = 15;
    return {
      needs: [{ id: 'm-ganesh', px: Math.round(32 * u) }, EDGE_NEED(11, u), ...mono.needs],
      paint: (pass) => {
        const c = pass.ctx;
        frame(pass, u, W, H, 5, 11);
        c.save();
        c.strokeStyle = pass.fg; c.lineJoin = 'round';
        const path = new Path2D();
        path.addPath(new Path2D(ARCH), new DOMMatrix([(archW * u) / 100, 0, 0, (archH * u) / 100, ax * u, ay * u]));
        c.lineWidth = 0.55 * u; c.stroke(path);
        const inner = new Path2D();
        inner.addPath(new Path2D(ARCH), new DOMMatrix([((archW - 5) * u) / 100, 0, 0, ((archH - 4) * u) / 100, (ax + 2.5) * u, (ay + 3) * u]));
        c.lineWidth = 0.18 * u; c.stroke(inner);
        c.restore();
        const im = imgs.get(key('m-ganesh', pass.fg, pass.paper, Math.round(32 * u)));
        if (im) c.drawImage(im, cx - 16 * u, (ay + 22) * u, 32 * u, 32 * u);
        mono.paint(pass);
      },
    };
  });
  return finishFace(colour, mask, tools.tile, tools.tileHeight, {
    grainK: 1.5, emboss: 0.95, paperRough: 0.93, foilRough: 0.24, roughNoise: 0.12, aniso: tools.aniso,
  });
}

/* ------------------------------------------------------------------ small normal maps */
export function sealNormal(monogram) {
  const S = 512;
  const c = canvas(S, S);
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, S, S);
  g.strokeStyle = '#fff'; g.fillStyle = '#fff';
  g.lineWidth = 12; g.beginPath(); g.arc(S / 2, S / 2, S * 0.38, 0, Math.PI * 2); g.stroke();
  g.lineWidth = 5; g.beginPath(); g.arc(S / 2, S / 2, S * 0.325, 0, Math.PI * 2); g.stroke();
  g.font = fonts.display(S * 0.22); g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(monogram, S / 2, S / 2 + S * 0.01, S * 0.5);
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2;
    g.beginPath(); g.arc(S / 2 + Math.cos(a) * S * 0.44, S / 2 + Math.sin(a) * S * 0.44, 5, 0, Math.PI * 2); g.fill();
  }
  const d = g.getImageData(0, 0, S, S).data;
  const h = new Float32Array(S * S);
  for (let i = 0; i < h.length; i++) h[i] = d[i * 4] / 255;
  const b = boxBlur(h, S, S, 3, 2);
  return textureFrom(normalCanvas(b, S, S, 26, false), { aniso: 4 });
}

/** Vertical silk strands for the tassel skirt. */
export function strandNormal() {
  const w = 256, h = 8;
  const hg = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) hg[y * w + x] = 0.5 + 0.5 * Math.sin((x / w) * Math.PI * 2 * 64) * (0.7 + 0.3 * Math.sin(x * 1.7));
  const t = textureFrom(normalCanvas(hg, w, h, 2.2, true), { aniso: 4, repeat: true });
  return t;
}

/** Linen weave: returns { map, normal } for the backdrop. */
export function linen() {
  const S = 512, p = 8;
  const hg = new Float32Array(S * S);
  const colour = canvas(S, S);
  const cg = colour.getContext('2d');
  const img = cg.createImageData(S, S);
  let seed = 11;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const slub = new Float32Array(S);
  for (let i = 0; i < S; i++) slub[i] = 0.5 + 0.5 * (rnd() - 0.5);
  for (let y = 0; y < S; y++) {
    for (let x = 0; x < S; x++) {
      const px = ((x % p) + 0.5) / p, py = ((y % p) + 0.5) / p;
      const vx = 0.5 - 0.5 * Math.cos(px * Math.PI * 2);
      const vy = 0.5 - 0.5 * Math.cos(py * Math.PI * 2);
      const over = ((Math.floor(x / p) + Math.floor(y / p)) & 1) === 0;
      const v = over ? 0.55 + 0.45 * vx : 0.55 + 0.45 * vy;
      const thread = over ? slub[Math.floor(x / p) * p % S] : slub[Math.floor(y / p) * p % S];
      const hv = v * (0.82 + 0.3 * thread) + (rnd() - 0.5) * 0.08;
      hg[y * S + x] = hv;
      const i = (y * S + x) * 4;
      const l = 205 + (hv - 0.55) * 38;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = l;
      img.data[i + 3] = 255;
    }
  }
  cg.putImageData(img, 0, 0);
  return {
    map: textureFrom(colour, { srgb: true, aniso: 8, repeat: true }),
    normal: textureFrom(normalCanvas(hg, S, S, 2.6, true), { aniso: 8, repeat: true }),
  };
}

/** Soft rounded-rectangle blur used as a baked contact shadow (alpha in the green channel). */
export function blobShadow(aspect = 1, blur = 0.18) {
  const w = 256, h = Math.max(64, Math.round(256 / aspect));
  const c = canvas(w, h);
  const g = c.getContext('2d');
  g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
  const m = Math.min(w, h) * (blur + 0.08);
  g.fillStyle = '#fff';
  const r = Math.min(w, h) * 0.06;
  g.beginPath();
  g.roundRect ? g.roundRect(m, m, w - 2 * m, h - 2 * m, r) : g.rect(m, m, w - 2 * m, h - 2 * m);
  g.fill();
  const d = g.getImageData(0, 0, w, h);
  const hgt = new Float32Array(w * h);
  for (let i = 0; i < hgt.length; i++) hgt[i] = d.data[i * 4] / 255;
  const b = boxBlur(hgt, w, h, Math.round(Math.min(w, h) * blur * 0.5), 3);
  for (let i = 0; i < hgt.length; i++) { const v = b[i] * 255; d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = v; }
  g.putImageData(d, 0, 0);
  return textureFrom(c, { aniso: 1 });
}
