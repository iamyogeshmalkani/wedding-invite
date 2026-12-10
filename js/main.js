/**
 * Bootstrap: performance tier detection, renderer, scene assembly, scroll →
 * camera mapping, render loop, resize handling.
 *
 * three.js and all scene modules are imported dynamically so that, if the CDN
 * is unreachable or WebGL is missing, the HTML invitation still works.
 */
import { config } from './config.js';
import { initUI } from './ui.js';

const ui = initUI(config);
const canvas = document.getElementById('scene');
const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

boot().catch((err) => {
  console.error('[invitation] 3D scene unavailable, showing the plain invitation.', err);
  ui.enableFallback();
  ui.finishLoading();
});
// Never leave the guest staring at the loader.
setTimeout(() => ui.finishLoading(), 20000);

/* ------------------------------------------------------------------ capability checks */
function webglSupported() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') || c.getContext('webgl') || c.getContext('experimental-webgl');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

/* ------------------------------------------------------------------ performance tiers */
function detectTier() {
  const params = new URLSearchParams(location.search);
  const coarse = matchMedia('(pointer: coarse)').matches;
  const small = Math.min(screen.width, screen.height) < 768;
  const mobile = coarse || small;
  const cores = navigator.hardwareConcurrency || 4;
  const mem = navigator.deviceMemory || (mobile ? 4 : 8); // iOS Safari does not expose deviceMemory
  const dpr = window.devicePixelRatio || 1;

  const score = (cores >= 8 ? 2 : cores >= 4 ? 1 : 0) + (mem >= 8 ? 2 : mem >= 4 ? 1 : 0) + (mobile ? 0 : 2);
  let name = score >= 5 ? 'high' : score >= 2 ? 'mid' : 'low';
  if (cores <= 2 || mem <= 2) name = 'low';
  const forced = params.get('quality');
  if (['low', 'mid', 'high'].includes(forced)) name = forced;

  const presets = {
    high: { particles: 1, antialias: true, dprCap: mobile ? 1.5 : 2 },
    mid: { particles: 0.65, antialias: true, dprCap: mobile ? 1.5 : 1.75 },
    low: { particles: 0.35, antialias: false, dprCap: 1.25 },
  };
  return { name, mobile, dpr, ...presets[name] };
}

/* ------------------------------------------------------------------ boot */
async function boot() {
  ui.setProgress(0.04);
  if (!webglSupported()) {
    ui.enableFallback();
    ui.finishLoading();
    return;
  }

  const THREE = await import('three');
  ui.setProgress(0.15);
  const { createCameraPath, stationFromScroll } = await import('./cameraPath.js');
  const { shared, damp, lerp } = await import('./scenes/common.js');
  const tier = detectTier();

  // ---- renderer: flat colours, no tone mapping, no post-processing
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: tier.antialias, alpha: false, stencil: false, powerPreference: 'high-performance',
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  let dpr = Math.min(window.devicePixelRatio || 1, tier.dprCap);

  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2('#f2d9b4', 0.01);
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1400);

  const ids = ui.chapterIds;
  const path = createCameraPath(ids);
  if (path.count !== ui.chapters.length) console.warn('[invitation] station/chapter mismatch', path.count, ui.chapters.length);
  ui.setProgress(0.3);

  const ctx = {
    scene, camera, renderer, config, tier, reduced, path, ids,
    world: path.world,
    maxAniso: Math.min(8, renderer.capabilities.getMaxAnisotropy()),
    n: (base, min = 4) => Math.max(min, Math.round(base * tier.particles)),
    onPhera: (c) => ui.setPhera(c),
  };

  // ---- build the world, one module at a time (world first: it owns time of day and the lights)
  const modules = [['world', 'createWorld']];
  const has = (id) => ids.includes(id);
  if (has('haldi')) modules.push(['haldi', 'createHaldi']);
  if (has('mehendi')) modules.push(['mehendi', 'createMehendi']);
  if (has('sangeet')) modules.push(['sangeet', 'createSangeet']);
  if (has('shaadi')) modules.push(['shaadi', 'createShaadi']);
  if (has('reception')) modules.push(['reception', 'createReception']);
  const parts = [];
  for (let i = 0; i < modules.length; i++) {
    const [file, fn] = modules[i];
    const mod = await import(`./scenes/${file}.js`);
    parts.push({ name: file, ...mod[fn](ctx), failed: false });
    ui.setProgress(0.3 + 0.55 * ((i + 1) / modules.length));
    await new Promise((r) => requestAnimationFrame(r)); // keep the loader animating between heavy steps
  }

  // ------------------------------------------------------------------ sizing
  let view = null;
  let cw = 0, ch = 0;
  const rtl = getComputedStyle(document.documentElement).direction === 'rtl';

  function computeView(w, h) {
    const aspect = w / h;
    const layout = aspect >= 0.85 ? 'side' : 'sheet';
    // Taller FOV in portrait so wide subjects still fit horizontally.
    const vfov = 50 + 24 * clamp((1 - aspect) / 0.55);
    const tanV = Math.tan(THREE.MathUtils.degToRad(vfov) / 2);
    const tanH = tanV * aspect;
    let usableW, usableH, shiftX = 0, shiftY = 0;
    if (layout === 'sheet') {          // bottom sheet covers about half the screen: subject lives in the top ~46%
      usableW = 0.94; usableH = 0.44; shiftY = 0.22 * h;
    } else {                           // side panel: subject lives in the remaining width
      const pad = clamp(w * 0.04, 20, 64);
      const frac = clamp((pad + Math.min(440, 0.46 * w) + 20) / w, 0, 0.56);
      usableW = 1 - frac; usableH = 0.86; shiftX = (rtl ? 1 : -1) * (frac / 2) * w;
    }
    return { w, h, aspect, layout, vfov, tanV, tanH, usableW, usableH, shiftX, shiftY };
  }

  function applySize(force = false) {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (!w || !h || (!force && w === cw && h === ch)) return;
    cw = w; ch = h;
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    view = computeView(w, h);
    camera.aspect = w / h;
    camera.fov = view.vfov;
    camera.updateProjectionMatrix();
    ui.setLayout(view.layout);
    parts.forEach((p) => p.resize?.(view));
    measure();
  }

  // ------------------------------------------------------------------ scroll → station mapping
  let holds = [{ a: 0, b: 0 }, { a: 1, b: 1 }];
  let sections = [];
  function measure() {
    const sy = window.scrollY;
    const vh = window.innerHeight;
    const last = ui.chapters.length - 1;
    sections = ui.chapters.map((c) => { const r = c.getBoundingClientRect(); return { top: r.top + sy, h: r.height, hold: parseFloat(c.dataset.hold || '0') * vh }; });
    holds = sections.map((r, i) => {
      if (i === last) return { a: r.top - 0.1 * vh, b: r.top - 0.1 * vh };
      const c = r.top + r.h / 2 - vh / 2;
      return { a: c - r.hold, b: c + r.hold };
    });
    for (let i = 1; i < holds.length; i++) {
      if (holds[i].a <= holds[i - 1].b) { holds[i].a = holds[i - 1].b + 1; if (holds[i].b < holds[i].a) holds[i].b = holds[i].a; }
    }
    sections.vh = vh;
  }

  applySize(true);

  // observe real size changes (rotation, window resize, split view) and layout changes (fonts, form errors)
  let resizeQueued = false;
  const queueResize = () => {
    if (resizeQueued) return;
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; applySize(); measure(); });
  };
  window.addEventListener('resize', queueResize, { passive: true });
  window.addEventListener('orientationchange', () => setTimeout(queueResize, 250), { passive: true });
  if ('ResizeObserver' in window) {
    new ResizeObserver(queueResize).observe(canvas);
    new ResizeObserver(() => measure()).observe(document.body);
  }
  window.addEventListener('load', measure);

  // ------------------------------------------------------------------ pointer parallax (desktop only)
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      pointer.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      pointer.ty = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  // ------------------------------------------------------------------ render loop
  const pose = { pos: new THREE.Vector3(), look: new THREE.Vector3() };
  const lifts = new Array(path.count).fill(0);
  const fs = {
    time: 0, dt: 0.016, s: 0, camera, view, doorOpen: 0,
    hold: new Array(path.count).fill(0),
    presence(k) { const d = Math.abs(this.s - k); if (d >= 1) return 0; const x = 1 - d; return x * x * (3 - 2 * x); },
  };
  let scrollSmooth = window.scrollY;
  let last = performance.now();
  let raf = 0;
  let running = false;
  let frames = 0, ema = 1 / 60, lastAdapt = 0;

  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(Math.max((now - last) / 1000, 0.0001), 0.1);
    last = now;
    fs.time += dt; fs.dt = dt; fs.view = view;
    shared.uTime.value = fs.time;

    // native scrolling, damped on the way into the camera
    const y = window.scrollY;
    scrollSmooth = reduced ? y : damp(scrollSmooth, y, 7, dt);
    if (Math.abs(scrollSmooth - y) < 0.2) scrollSmooth = y;
    fs.s = stationFromScroll(scrollSmooth, holds);
    const vh = sections.vh || window.innerHeight;
    fs.doorOpen = smooth(0.06 * vh, 0.9 * vh, scrollSmooth);
    for (let i = 0; i < holds.length; i++) {
      const h = holds[i];
      fs.hold[i] = h.b > h.a ? clamp((scrollSmooth - h.a) / (h.b - h.a)) : 0;
      lifts[i] = smooth(0.03, 0.2, fs.hold[i]);
    }

    // camera pose
    path.evaluate(fs.s, view, pose, lifts);
    pointer.x += (pointer.tx - pointer.x) * (1 - Math.exp(-3 * dt));
    pointer.y += (pointer.ty - pointer.y) * (1 - Math.exp(-3 * dt));
    camera.position.copy(pose.pos);
    if (!reduced) {
      camera.position.x += pointer.x * 0.5 + Math.sin(fs.time * 0.31) * 0.1;
      camera.position.y += -pointer.y * 0.25 + Math.sin(fs.time * 0.43) * 0.06;
    }
    camera.lookAt(pose.look);
    // keep the subject clear of the text panel (shift the projection, not the world)
    camera.setViewOffset(view.w, view.h, view.shiftX, view.shiftY, view.w, view.h);
    camera.updateMatrixWorld();

    for (const p of parts) {
      if (p.failed) continue;
      try { p.update(fs); } catch (e) { p.failed = true; console.error(`[invitation] scene "${p.name}" disabled after error`, e); }
    }

    renderer.render(scene, camera);

    // adaptive resolution: shed pixels if the device can't hold ~40fps
    frames++;
    ema += (dt - ema) * 0.04;
    if (frames > 150 && now - lastAdapt > 2500 && ema > 0.026 && !document.hidden && dpr > 0.85) {
      lastAdapt = now;
      dpr = Math.max(0.8, dpr - 0.25);
      applySize(true);
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(raf); }

  // Pause when the tab is hidden (saves battery); resume without a dt spike.
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); else start(); });
  canvas.addEventListener('webglcontextlost', (e) => { e.preventDefault(); stop(); });
  canvas.addEventListener('webglcontextrestored', () => { applySize(true); start(); });

  // ---- compile every shader up front (all groups are still visible) so scrolling never hitches
  ui.setProgress(0.92);
  try { if (renderer.compileAsync) await renderer.compileAsync(scene, camera); else renderer.compile(scene, camera); } catch (e) { console.warn(e); }

  // snap to wherever the page was restored to, then show it
  scrollSmooth = window.scrollY;
  start();
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  ui.setProgress(1);
  ui.finishLoading();

  // handy for debugging in the console
  window.__invite = { renderer, scene, camera, tier, fs, get dpr() { return dpr; }, info: () => renderer.info.render };
  void lerp;
}
