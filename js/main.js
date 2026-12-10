/**
 * Bootstrap: fonts, performance tier, the 3D box, and the loop that turns
 * scroll position into a point on the timeline.
 *
 * three.js is imported dynamically so that, if the CDN is unreachable or WebGL
 * is missing, the invitation still reads as plain printed cards.
 */
import { config, boxPresets } from './config.js';
import { buildCards, sampleText } from './content.js';
import { initUI } from './ui.js';
import { installOrnaments } from './ornaments.js';
import { createInput } from './input.js';
import { endOf, pageScreens } from './gl/choreo.js';

installOrnaments();
const cards = buildCards(config);
const ui = initUI(config, cards);
const canvas = document.getElementById('scene');
const params = new URLSearchParams(location.search);
const debug = params.get('debug') === '1';
const reduced = ui.reduced;
if (debug) document.documentElement.classList.add('debug');
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const damp = (a, b, rate, dt) => a + (b - a) * (1 - Math.exp(-rate * dt));

boot().catch((err) => {
  console.error('[invitation] the 3D box is unavailable, showing the printed cards.', err);
  ui.enableFallback();
  ui.finishLoading();
});
setTimeout(() => ui.finishLoading(), 25000); // never leave a guest on the loader

function webglSupported() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

function detectTier() {
  const coarse = matchMedia('(pointer: coarse)').matches;
  const mobile = coarse || Math.min(screen.width, screen.height) < 768;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || (mobile ? 4 : 8);
  const score = (cores >= 8 ? 2 : cores >= 4 ? 1 : 0) + (mem >= 8 ? 2 : mem >= 4 ? 1 : 0) + (mobile ? 0 : 2);
  let name = score >= 5 ? 'high' : score >= 2 ? 'mid' : 'low';
  if (cores <= 2 || mem <= 2) name = 'low';
  const forced = params.get('quality');
  if (['low', 'mid', 'high'].includes(forced)) name = forced;
  const presets = {
    high: { antialias: true, dprCap: mobile ? 1.75 : 2, texW: 2048, shadows: true, shadowSize: 2048, aniso: 8 },
    mid: { antialias: true, dprCap: mobile ? 1.5 : 1.75, texW: 1536, shadows: true, shadowSize: 1024, aniso: 4 },
    low: { antialias: false, dprCap: 1.25, texW: 1024, shadows: false, shadowSize: 0, aniso: 2 },
  };
  return { name, mobile, ...presets[name] };
}

/** Load the faces the canvases need, including the Devanagari subsets, before anything is painted. */
async function loadFonts() {
  const text = sampleText(cards);
  const specs = ['400 40px "Rozha One"', '600 40px "EB Garamond"', 'italic 500 40px "EB Garamond"',
    'italic 600 40px "EB Garamond"', '400 40px Mukta', '500 40px Mukta'];
  const all = Promise.all(specs.map((s) => document.fonts.load(s, text).catch(() => [])));
  await Promise.race([all, new Promise((r) => setTimeout(r, 8000))]);
  await Promise.race([document.fonts.ready, new Promise((r) => setTimeout(r, 2000))]);
}

async function boot() {
  ui.setProgress(0.04);
  const preset = boxPresets[config.box?.color] || boxPresets.maroon;
  ui.setTheme(preset);
  if (!webglSupported()) { ui.enableFallback(); ui.finishLoading(); return; }

  await loadFonts();
  ui.setProgress(0.12);
  const { createScene } = await import('./gl/scene.js');
  const tier = detectTier();
  const scene = await createScene({
    canvas, cards, config, tier, debug, reduced,
    onProgress: (p) => ui.setProgress(0.12 + 0.82 * p),
  });
  const n = scene.count;
  const end = endOf(n);

  // ---- scroll length
  const scroller = document.getElementById('scroller');
  document.documentElement.style.setProperty('--screens', String(pageScreens(n)));

  // ---- input
  const input = createInput({ reduced });
  if (input.needsPermission) ui.onTilt(() => input.enableGyro());

  // ---- sizing
  let dpr = Math.min(window.devicePixelRatio || 1, tier.dprCap);
  const view = { w: 0, h: 0, top: 56, bottom: 64 };
  function applySize(force) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (!force && w === view.w && h === view.h)) return;
    view.w = w; view.h = h;
    scene.resize(w, h, dpr);
  }
  applySize(true);
  let queued = false;
  const queue = () => { if (queued) return; queued = true; requestAnimationFrame(() => { queued = false; applySize(); }); };
  window.addEventListener('resize', queue, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(queue, 250), { passive: true });
  if ('ResizeObserver' in window) new ResizeObserver(queue).observe(canvas);

  // ---- loop
  let fixedT = params.has('t') ? parseFloat(params.get('t')) : null;
  let T = 0;
  let bottom = ui.reserve('none');
  let time = 0, last = performance.now(), raf = 0, running = false;
  let frames = 0, ema = 1 / 60, lastAdapt = 0;

  function targetT() {
    if (fixedT != null && !Number.isNaN(fixedT)) return fixedT;
    const max = Math.max(1, scroller.offsetHeight - window.innerHeight);
    return clamp(window.scrollY / max) * end;
  }

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(Math.max((now - last) / 1000, 0.0001), 0.1);
    last = now;
    time += dt;
    const goal = targetT();
    T = reduced || fixedT != null ? goal : damp(T, goal, 6, dt);
    if (Math.abs(T - goal) < 0.0008) T = goal;
    input.update(dt);

    view.bottom = damp(view.bottom || bottom, bottom, 5, dt);
    const st = scene.render(T, view, input.state, time);
    const mode = ui.update(st);
    bottom = ui.reserve(mode);

    // shed pixels if the device cannot hold about 40 fps
    frames++;
    ema += (dt - ema) * 0.04;
    if (frames > 150 && now - lastAdapt > 2500 && ema > 0.026 && !document.hidden && dpr > 0.85) {
      lastAdapt = now;
      dpr = Math.max(0.8, dpr - 0.25);
      applySize(true);
    }
  }
  const start = () => { if (running) return; running = true; last = performance.now(); raf = requestAnimationFrame(frame); };
  const stop = () => { running = false; cancelAnimationFrame(raf); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  canvas.addEventListener('webglcontextrestored', () => location.reload());

  T = targetT();
  start();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  ui.setProgress(1);
  ui.finishLoading();

  window.__invite = {
    scene, input, tier,
    setT(v) { fixedT = v; },
    get T() { return T; },
    info: () => scene.info().render,
  };

  // ?debug=1: render several points of the timeline at a chosen size into one overlay image
  if (debug) {
    window.__invite.sheet = (ts, w = 390, h = 844) => {
      stop();
      const out = document.createElement('canvas');
      out.width = ts.length * w; out.height = h;
      const g = out.getContext('2d');
      scene.resize(w, h, 2);
      ts.forEach((t, i) => {
        const v = { w, h, top: 56, bottom: 64 };
        const st = scene.render(t, v, input.state, 1.2);
        v.bottom = ui.reserve(ui.update(st));
        scene.render(t, v, input.state, 1.2);
        g.drawImage(canvas, i * w, 0, w, h);
      });
      document.getElementById('sheet')?.remove();
      out.id = 'sheet';
      out.style.cssText = 'position:fixed;inset:0;z-index:500;width:100vw;height:100vh;object-fit:contain;background:#222';
      document.body.append(out);
      applySize(true);
    };
    window.__invite.closeSheet = () => { document.getElementById('sheet')?.remove(); start(); };
  }
}
