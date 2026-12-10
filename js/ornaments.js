/**
 * Line-art ornament, drawn in code: a jharokha frame, one vignette per
 * ceremony, a Ganesh halo and a mandala corner. They are registered as inline
 * SVG <symbol>s so the same art is painted in foil on the 3D cards (gl/art.js
 * rasterises them) and shown as plain SVG in the no-WebGL fallback.
 *
 * Strokes use currentColor and `fill="none"`; a few shapes are filled with the
 * paper colour (var(--paper)) so that a front petal hides the line behind it.
 */
const r2 = (n) => Math.round(n * 100) / 100;
const LINE = 'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"';
const g = (attrs, inner) => `<g ${attrs}>${inner}</g>`;
const at = (x, y, inner, extra = '') => g(`transform="translate(${r2(x)} ${r2(y)})${extra}"`, inner);
const spin = (n, fn, start = 0) => Array.from({ length: n }, (_, i) => g(`transform="rotate(${r2(start + (360 / n) * i)})"`, fn(i))).join('');
const dot = (x, y, r, fill = 'currentColor') => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}" fill="${fill}" stroke="none"/>`;
const circ = (x, y, r, fill = 'none') => `<circle cx="${r2(x)}" cy="${r2(y)}" r="${r}"${fill === 'none' ? '' : ` fill="${fill}"`}/>`;
const PAPER = 'var(--paper)';

/** Pointed leaf pointing up from the origin. */
const leaf = (len, w) => `M0 0C${w} ${-len * 0.3} ${w * 0.85} ${-len * 0.78} 0 ${-len}C${-w * 0.85} ${-len * 0.78} ${-w} ${-len * 0.3} 0 0Z`;
const leafVein = (len) => `<path d="M0 ${-len * 0.12}V${-len * 0.82}" stroke-width="0.6"/>`;

/** A marigold or lotus-top rosette: two rings of petals and a seeded centre. */
function rosette(x, y, r, n = 12) {
  return at(x, y,
    spin(n, () => `<path d="${leaf(r, r * 0.3)}"/>`)
    + spin(n, () => `<path d="${leaf(r * 0.62, r * 0.2)}" fill="${PAPER}"/>`, 180 / n)
    + circ(0, 0, r * 0.2, PAPER) + dot(0, 0, r * 0.07));
}

/** A round mandala: scalloped rim, petal rings and a bindu. */
function mandala(x, y, r) {
  const n = 16;
  return at(x, y,
    circ(0, 0, r) + circ(0, 0, r * 0.86)
    + spin(n * 2, () => dot(0, -r * 0.93, 0.8))
    + spin(n, () => `<path d="${leaf(r * 0.34, r * 0.1)}" transform="translate(0 ${-r * 0.5})"/>`)
    + circ(0, 0, r * 0.5)
    + spin(8, () => `<path d="${leaf(r * 0.46, r * 0.15)}"/>`, 22.5)
    + circ(0, 0, r * 0.18, PAPER) + dot(0, 0, r * 0.06));
}

/** Paisley (buta) outline from the page's own motif, with an inner line and seeds. */
function paisley(x, y, s, flip = 1) {
  const d = 'M12 1C20 6 22.5 16 16 24C12 29 5 29 4 23C3 18.5 7.5 15.5 10.5 17.5C13 19 11.5 22 9.5 21.5C11.5 25 16.5 22 16.5 16.5C16.5 11 12.5 7.5 12 1Z';
  return at(x, y, `<path d="${d}"/><path d="M12 7C16 11 17 16 14 20" stroke-width="0.7"/>${dot(12, 13, 1.1)}${dot(9, 24, 0.8)}`, ` scale(${flip * s} ${s}) translate(-12 -15)`);
}

/* ------------------------------------------------------------------ frame */
const VB = '0 -14 240 262';
const arch = (k = 1, ky = 1) => {
  const X = (v) => r2(120 + (v - 120) * k);
  const Y = (v) => r2(240 + (v - 240) * ky);
  return `M${X(16)} ${Y(240)}V${Y(98)}C${X(16)} ${Y(76)} ${X(48)} ${Y(68)} ${X(72)} ${Y(52)}C${X(94)} ${Y(37)} ${X(112)} ${Y(24)} ${X(120)} ${Y(4)}`
    + `C${X(128)} ${Y(24)} ${X(146)} ${Y(37)} ${X(168)} ${Y(52)}C${X(192)} ${Y(68)} ${X(224)} ${Y(76)} ${X(224)} ${Y(98)}V${Y(240)}`;
};
function bezier(p0, p1, p2, p3, t) {
  const u = 1 - t;
  return [0, 1].map((i) => u * u * u * p0[i] + 3 * u * u * t * p1[i] + 3 * u * t * t * p2[i] + t * t * t * p3[i]);
}
/** Lobes along the inner edge of the arch: the cusped arch of Mughal jharokhas. */
function lobes() {
  const k = 0.82, ky = 0.9;
  const X = (v) => 120 + (v - 120) * k;
  const Y = (v) => 240 + (v - 240) * ky;
  const P = (a, b) => [X(a), Y(b)];
  const segs = [
    [P(16, 98), P(16, 76), P(48, 68), P(72, 52)],
    [P(72, 52), P(94, 37), P(112, 24), P(120, 4)],
  ];
  const pts = [];
  segs.forEach((s, si) => { for (let i = si ? 1 : 0; i <= 5; i++) pts.push(bezier(...s, i / 5)); });
  const right = pts.slice(0, -1).reverse().map(([x, y]) => [240 - x, y]);
  const all = [...pts, ...right];
  let d = `M${r2(all[0][0])} ${r2(all[0][1])}`;
  for (let i = 1; i < all.length; i++) {
    const rr = Math.hypot(all[i][0] - all[i - 1][0], all[i][1] - all[i - 1][1]) / 2;
    d += `A${r2(rr)} ${r2(rr)} 0 0 0 ${r2(all[i][0])} ${r2(all[i][1])}`;
  }
  return `<path d="${d}" stroke-width="0.8"/>`;
}
function frame() {
  const finial = `<path d="M120 4C114 -2 114 -9 120 -13C126 -9 126 -2 120 4Z" fill="${PAPER}"/>${circ(120, 7, 1.4)}`;
  const pillar = (x, d) => `<path d="M${x - 8 * d} 96h${16 * d}M${x - 6 * d} 101h${12 * d}M${x - 9 * d} 238h${18 * d}M${x - 11 * d} 242h${22 * d}" stroke-width="0.9"/>`;
  return g(`${LINE} stroke-width="1.7"`,
    `<path d="${arch()}"/>`
    + g('stroke-width="0.9"', `<path d="${arch(0.93, 0.96)}"/>`)
    + lobes()
    + finial
    + pillar(16, 1) + pillar(224, -1)
    + g('stroke-width="1"', '<path d="M8 244H232"/>')
    + g('stroke-width="0.8"', rosette(34, 32, 12, 10) + rosette(206, 32, 12, 10))
    + spin(6, () => dot(0, -17, 0.9)).replace(/transform="rotate/g, 'transform="translate(34 32) rotate')
    + spin(6, () => dot(0, -17, 0.9)).replace(/transform="rotate/g, 'transform="translate(206 32) rotate'));
}

/* ------------------------------------------------------------------ scenes (centre x = 120, floor y = 240) */
function haldi() {
  const garland = Array.from({ length: 11 }, (_, i) => {
    const t = i / 10;
    const x = (1 - t) * (1 - t) * 44 + 2 * t * (1 - t) * 120 + t * t * 196;
    const y = (1 - t) * (1 - t) * 132 + 2 * t * (1 - t) * 214 + t * t * 132;
    return rosette(x, y, 5.4, 8);
  }).join('');
  const bowl = g(`${LINE} stroke-width="1.5"`,
    `<path d="M86 204C94 188 108 181 120 180C132 181 146 188 154 204" fill="${PAPER}"/>`
    + g('stroke-width="0.7"', Array.from({ length: 14 }, (_, i) => dot(92 + i * 4.6, 198 - Math.sin((i / 13) * Math.PI) * 12 + (i % 2) * 3, 0.9)).join(''))
    + `<path d="M80 205C80 227 98 233 120 233C142 233 160 227 160 205" fill="${PAPER}"/>`
    + `<ellipse cx="120" cy="205" rx="40" ry="7" fill="${PAPER}"/>`
    + `<path d="M98 233L94 240H146L142 233"/>`
    + g('stroke-width="0.8"', '<path d="M82 214C100 221 140 221 158 214M84 222C102 228 138 228 156 222"/>')
    + g('stroke-width="0.7"', Array.from({ length: 11 }, (_, i) => dot(96 + i * 4.8, 218 + Math.sin((i / 10) * Math.PI) * 4.6, 0.9)).join('')));
  const bloom = (x) => at(x, 218, g('stroke-width="0.9"', spin(2, () => `<path d="${leaf(24, 7)}" transform="translate(0 6) rotate(70)"/>`)) + rosette(0, 0, 16, 14));
  return g(`${LINE} stroke-width="1"`, mandala(120, 80, 24) + garland + bowl + bloom(54) + bloom(186));
}

function hand(side) {
  const finger = (x, h) => `<path d="M${x - 3.6} -44V${-44 - h}a3.6 3.6 0 0 1 7.2 0V-44"/>`;
  const dots = (x, h) => g('stroke-width="1.3" stroke-dasharray="0.1 3.2"', `<path d="M${x} -48V${-44 - h + 5}"/>`);
  return g(`transform="scale(${side} 1)"`,
    `<path d="M-18 -42C-19 -30 -18 -10 -15 0H15C18 -10 19 -30 18 -42" fill="${PAPER}"/>`
    + [[-12, 24], [-4, 30], [4, 27], [12, 20]].map(([x, h]) => finger(x, h) + dots(x, h)).join('')
    + `<path d="M-18 -26C-26 -34 -32 -40 -33 -48C-33 -53 -27 -54 -24 -49C-22 -44 -19 -38 -18 -34" fill="${PAPER}"/>`
    + `<path d="M-15 0V9M15 0V9M-15 4H15M-15 8H15" stroke-width="0.8"/>`
    + g('stroke-width="0.9"', circ(0, -24, 10) + circ(0, -24, 6) + spin(8, () => `<path d="${leaf(6, 2)}" transform="translate(0 -10)"/>`).replace(/transform="rotate/g, 'transform="translate(0 -24) rotate') + dot(0, -24, 1.6)
      + `<path d="M-12 -8Q0 -16 12 -8M-10 -36Q0 -44 10 -36" stroke-width="0.7"/>`));
}
function mehendi() {
  const cone = g(`${LINE} stroke-width="1.2"`, `<path d="M109 238L131 238L120 190Z" fill="${PAPER}"/><path d="M111 231C117 234 124 234 129 231M113 222C118 225 123 225 127 222M115 213C119 216 122 216 125 213M117 204C119 206 121 206 123 204" stroke-width="0.8"/>${dot(120, 192, 1.3)}`);
  return g(`${LINE} stroke-width="1.2"`,
    mandala(120, 80, 24)
    + g('stroke-width="1"', paisley(58, 126, 1.5) + paisley(182, 126, 1.5, -1))
    + `<path d="M120 106C120 120 120 130 120 140" stroke-width="0.8"/>`
    + at(80, 238, hand(1), ' rotate(-9)') + at(160, 238, hand(-1), ' rotate(9)')
    + cone);
}

function sangeet() {
  const top = (u) => 176 - 4 * u - 9 * Math.sin(Math.PI * u);
  const bot = (u) => 222 + 4 * u + 9 * Math.sin(Math.PI * u);
  const lacing = Array.from({ length: 8 }, (_, i) => {
    const u1 = 0.2 + i * 0.075, u2 = u1 + 0.06;
    const x1 = 58 + 124 * u1, x2 = 58 + 124 * u2;
    return `<path d="M${r2(x1)} ${r2(top(u1) + 3)}L${r2(x2)} ${r2(bot(u2) - 3)}M${r2(x2)} ${r2(top(u2) + 3)}L${r2(x1)} ${r2(bot(u1) - 3)}" stroke-width="0.9"/>`;
  }).join('');
  const body = g(`${LINE} stroke-width="1.5"`,
    '<path d="M58 176C90 166 150 164 182 172M58 222C90 232 150 234 182 226"/>'
    + '<ellipse cx="58" cy="199" rx="9" ry="23" fill="' + PAPER + '"/><ellipse cx="182" cy="199" rx="12" ry="27" fill="' + PAPER + '"/>'
    + g('stroke-width="0.8"', '<ellipse cx="58" cy="199" rx="5" ry="15"/><ellipse cx="182" cy="199" rx="7" ry="19"/>' + circ(58, 199, 1.6) + circ(182, 199, 2))
    + g('stroke-width="0.8"', '<path d="M72 172C70 190 70 210 72 228M168 169C170 190 170 212 168 230"/>')
    + lacing);
  const stick = (a) => at(120, 88, g('stroke-width="1.1"', `<rect x="-3.2" y="-40" width="6.4" height="80" rx="3.2" fill="${PAPER}"/><path d="M-3.2 -30H3.2M-3.2 -24H3.2M-3.2 24H3.2M-3.2 30H3.2" stroke-width="0.8"/>`) + dot(0, -44, 1.6) + dot(0, 44, 1.6), ` rotate(${a})`);
  const bells = (x) => g('stroke-width="0.9"', `<path d="M${x} 108V160"/>` + [114, 128, 142, 156].map((y) => circ(x, y, 3.8, PAPER) + `<path d="M${x - 3.8} ${y}H${x + 3.8}" stroke-width="0.6"/>`).join('') + circ(x, 166, 2));
  return g(`${LINE} stroke-width="1"`, mandala(120, 88, 14) + stick(30) + stick(-30) + bells(52) + bells(188) + body);
}

function kalash(x, y, s = 1) {
  return at(x, y, g(`${LINE} stroke-width="1.2"`,
    [-38, 0, 38].map((a) => `<path d="${leaf(17, 5)}" transform="translate(0 -22) rotate(${a})" fill="${PAPER}"/>`).join('')
    + `<path d="M-7 -22H7C7 -15 15 -11 15 0C15 11 8 17 0 17C-8 17 -15 11 -15 0C-15 -11 -7 -15 -7 -22Z" fill="${PAPER}"/>`
    + '<path d="M-9 -22H9M-13 -8C-5 -4 5 -4 13 -8M-12 6C-4 10 4 10 12 6" stroke-width="0.8"/>'
    + circ(0, -29, 6.2, PAPER) + '<path d="M-2 -35C-1 -38 1 -38 2 -35" stroke-width="0.8"/>'
    + '<path d="M-6 17H6L9 23H-9Z"/>'), ` scale(${s})`);
}
function shaadi() {
  const flame = (sc, x, y) => at(x, y, `<path d="M0 -44C12 -28 18 -16 10 -2C6 4 -6 4 -10 -2C-18 -16 -12 -28 0 -44Z" fill="${PAPER}"/><path d="M0 -24C6 -16 6 -8 0 -2C-6 -8 -6 -16 0 -24Z" stroke-width="0.8"/>`, ` scale(${sc})`);
  const fringe = Array.from({ length: 11 }, (_, i) => `<path d="M${84 + i * 7.2} 102V108"/>${dot(84 + i * 7.2, 110, 1.3)}`).join('');
  const swag = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return circ(90 + 60 * t, 118 + Math.sin(t * Math.PI) * 14, 2.6, PAPER); }).join('');
  return g(`${LINE} stroke-width="1.1"`,
    // canopy
    `<path d="M78 102C80 80 98 64 120 60C142 64 160 80 162 102Z" fill="${PAPER}"/><path d="M76 102H164M80 98H160" stroke-width="0.9"/>`
    + '<path d="M96 100C98 84 108 74 120 70M144 100C142 84 132 74 120 70M108 100C110 88 114 80 120 74M132 100C130 88 126 80 120 74" stroke-width="0.7"/>'
    + kalash(120, 56, 0.55).replace('stroke-width="1.2"', 'stroke-width="1.6"')
    + fringe
    // pillars
    + g('stroke-width="1.3"', '<path d="M84 112V232M92 112V232M148 112V232M156 112V232M80 112H96M144 112H160M80 232H96M144 232H160M78 236H98M142 236H162"/>')
    + swag
    // fire pit and flames
    + `<path d="M98 232H142L146 240H94Z" fill="${PAPER}"/><path d="M106 224H134L138 232H102Z" fill="${PAPER}"/><path d="M112 216H128L132 224H108Z" fill="${PAPER}"/>`
    + flame(1.35, 120, 214) + flame(0.8, 103, 214) + flame(0.8, 137, 214)
    + kalash(50, 214) + kalash(190, 214)
    + g('stroke-width="0.8"', Array.from({ length: 7 }, (_, i) => circ(60 + i * 20, 246, 1.8)).join('')));
}

function peacock() {
  const feathers = Array.from({ length: 6 }, (_, i) => {
    const a = (-6 + i * 15) * Math.PI / 180;
    const ex = -14 - 56 * Math.cos(a), ey = -24 + 56 * Math.sin(a) * 0.9 + 22;
    return `<path d="M-14 -26Q${r2(-14 - 28 * Math.cos(a))} ${r2(-30 + 6 * i)} ${r2(ex)} ${r2(ey)}" stroke-width="0.8"/>`
      + at(ex, ey, `<ellipse rx="6.4" ry="9.4" fill="${PAPER}" transform="rotate(${r2(70 - i * 15)})"/>${circ(0, 0, 3.6)}${dot(0, 0, 1.4)}`);
  }).join('');
  return g(`${LINE} stroke-width="1.2"`,
    feathers
    + `<path d="M-16 -28C-12 -42 6 -46 15 -39C20 -34 18 -25 12 -21C4 -15 -12 -17 -16 -28Z" fill="${PAPER}"/>`
    + '<path d="M-9 -30C-2 -36 6 -35 11 -30M-6 -25C0 -29 6 -28 9 -25" stroke-width="0.7"/>'
    + `<path d="M9 -40C16 -48 8 -56 15 -64M15 -38C22 -46 14 -54 20 -62" fill="none"/>`
    + circ(19, -67, 4.2, PAPER) + '<path d="M23 -67L30 -65L23 -63" stroke-width="0.9"/>'
    + '<path d="M16 -71L13 -81M19 -71L19 -83M22 -71L25 -81" stroke-width="0.8"/>' + circ(13, -82, 1.6) + circ(19, -84.5, 1.6) + circ(25, -82, 1.6)
    + '<path d="M-2 -20V0M5 -20V0M-8 0H6M-4 0L-8 3" stroke-width="1"/>');
}
function reception() {
  const lantern = g(`${LINE} stroke-width="1.1"`,
    '<path d="M120 4V40" stroke-width="0.9"/><path d="M108 40H132L126 32H114Z"/>'
    + `<path d="M108 42C102 62 102 84 110 104H130C138 84 138 62 132 42Z" fill="${PAPER}"/>`
    + g('stroke-width="0.7"', '<path d="M106 54L134 92M106 74L124 100M134 54L106 92M134 74L116 100M120 42V104"/>')
    + '<path d="M106 104H134L130 110H110Z"/>' + circ(120, 116, 3.2, PAPER) + '<path d="M120 119V126" stroke-width="0.9"/>' + dot(120, 128, 1.6));
  const lotus = g(`${LINE} stroke-width="1.2"`,
    [[-72, 34, 12], [72, 34, 12], [-52, 42, 14], [52, 42, 14]].map(([a, l, w]) => at(120, 230, `<path d="${leaf(l, w)}" fill="${PAPER}"/>`, ` rotate(${a})`)).join('')
    + [[-30, 50, 15], [30, 50, 15], [0, 60, 17]].map(([a, l, w]) => at(120, 230, `<path d="${leaf(l, w)}" fill="${PAPER}"/>${leafVein(l)}`, ` rotate(${a})`)).join('')
    + '<path d="M84 234C100 238 140 238 156 234M92 240H148" stroke-width="0.8"/>');
  const pk = (x, flip) => at(x, 238, peacock(), ` scale(${flip * 0.62} 0.62)`);
  return g(`${LINE} stroke-width="1"`, lantern + lotus + pk(62, 1) + at(240, 0, pk(62, 1), ' scale(-1 1)'));
}

function ganeshHalo() {
  const glyph = document.getElementById('m-ganesh')?.innerHTML ?? '';
  return g(`${LINE} stroke-width="1.1"`,
    spin(20, () => `<path d="${leaf(12, 4.2)}" transform="translate(0 -33)" fill="${PAPER}"/>`).replace(/transform="rotate/g, 'transform="translate(50 50) rotate')
    + at(50, 50, circ(0, 0, 33) + circ(0, 0, 30.4) + spin(40, () => dot(0, -28.6, 0.7)))
    + g(`transform="translate(21.2 21.2) scale(1.2)" fill="currentColor" stroke="none"`, glyph));
}

/* ------------------------------------------------------------------ corner (viewBox 34: the frame corner sits at 2,2) */
function corner() {
  return g(`${LINE} stroke-width="0.9" transform="translate(2 2)"`,
    [12, 20, 28].map((r) => `<path d="M${r} 0A${r} ${r} 0 0 1 0 ${r}"/>`).join('')
    + [9, 27, 45, 63, 81].map((a) => `<path d="${leaf(15, 3.8)}" transform="rotate(${a + 90}) translate(0 -4)" fill="${PAPER}"/>`
      + dot(Math.cos(a * Math.PI / 180) * 23, Math.sin(a * Math.PI / 180) * 23, 1))
    + Array.from({ length: 9 }, (_, i) => { const a = (4.5 + i * 10) * Math.PI / 180; return dot(Math.cos(a) * 31, Math.sin(a) * 31, 0.7); }).join('')
    + circ(0, 0, 3.4, PAPER) + dot(0, 0, 1.1)
    + '<path d="M30 0C34 0 36 2 40 0M0 30C0 34 2 36 0 40" stroke-width="0.7"/>');
}

/** Thin strokes vanish on a phone, so every vignette line is drawn a little heavier. */
const bold = (svg, k = 1.3) => svg.replace(/stroke-width="([\d.]+)"/g, (_, v) => `stroke-width="${r2(v * k)}"`);

/** Add the symbols to the page once. */
export function installOrnaments() {
  if (document.getElementById('v-frame')) return;
  const sym = (id, vb, inner) => `<symbol id="${id}" viewBox="${vb}">${inner}</symbol>`;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  svg.innerHTML = [
    sym('v-frame', VB, bold(frame())),
    sym('v-haldi', VB, bold(haldi())),
    sym('v-mehendi', VB, bold(mehendi())),
    sym('v-sangeet', VB, bold(sangeet())),
    sym('v-shaadi', VB, bold(shaadi())),
    sym('v-reception', VB, bold(reception())),
    sym('v-ganesh', '0 0 100 100', ganeshHalo()),
    sym('o-corner', '0 0 34 34', corner()),
  ].join('');
  document.body.prepend(svg);
}

/** Symbol ids (frame first) for each vignette name used in config. */
export const VIGNETTES = {
  haldi: ['v-frame', 'v-haldi'],
  mehendi: ['v-frame', 'v-mehendi'],
  sangeet: ['v-frame', 'v-sangeet'],
  shaadi: ['v-frame', 'v-shaadi'],
  reception: ['v-frame', 'v-reception'],
};
