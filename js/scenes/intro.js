/**
 * Chapter 1 — Intro.
 * The couple's names as a glowing canvas-textured sign floating over the
 * horizon, with a halo and a cloud of sparkles. The sign is re-rendered in a
 * stacked layout for portrait screens and a single-line layout for wide ones.
 */
import * as THREE from 'three';
import {
  rng, smoothstep, lerp, makeGlowSprite, createGlowPoints, cullByStation,
} from './common.js';

export function createIntro(ctx) {
  const { scene, config, path, reduced, n, maxAniso } = ctx;
  const R = rng(42);
  const pal = config.palette;
  const first = config.couple.first;
  const second = config.couple.second;

  const group = new THREE.Group();
  group.position.set(0, 5.2, -14);
  scene.add(group);

  // ---- canvas texture for the names
  const canvas = document.createElement('canvas');
  const g = canvas.getContext('2d');
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, toneMapped: false });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), mat);
  group.add(plane);

  const halo = makeGlowSprite(new THREE.Color(pal.gold).lerp(new THREE.Color(pal.blush), 0.3), 1, 0.45);
  halo.position.z = -0.6;
  group.add(halo);

  // ---- sparkles drifting around the sign (positions rebuilt per layout)
  let sparkles = null;
  function buildSparkles(w, h) {
    if (sparkles) { group.remove(sparkles); sparkles.geometry.dispose(); sparkles.material.dispose(); }
    const cnt = n(70, 20);
    const pos = new Float32Array(cnt * 3);
    for (let i = 0; i < cnt; i++) {
      const a = R() * Math.PI * 2, r = Math.sqrt(R());
      pos.set([Math.cos(a) * r * w * 0.62, Math.sin(a) * r * h * 0.55, (R() - 0.5) * 3], i * 3);
    }
    sparkles = createGlowPoints({
      positions: pos, sizes: Float32Array.from({ length: cnt }, () => 0.08 + R() * 0.2),
      color: pal.gold, size: 1, speed: 2.4, opacity: 0.95,
    });
    group.add(sparkles);
  }

  // ---- drawing
  let layout = '';
  function fitFont(text, family, maxW, start) {
    let size = start;
    g.font = `${size}px ${family}`;
    const w = g.measureText(text).width;
    if (w > maxW) size = Math.floor(size * maxW / w);
    return size;
  }
  function paint(text, x, y, size, family) {
    g.font = `${size}px ${family}`;
    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';
    const grd = g.createLinearGradient(0, y - size * 0.7, 0, y + size * 0.3);
    grd.addColorStop(0, pal.ivory);
    grd.addColorStop(0.5, pal.gold);
    grd.addColorStop(1, pal.goldDeep);
    g.shadowColor = 'rgba(242,200,121,.9)';
    g.shadowBlur = size * 0.22;
    g.fillStyle = grd;
    g.fillText(text, x, y);
    g.shadowBlur = size * 0.07;
    g.fillText(text, x, y);
    g.shadowBlur = 0;
    g.fillText(text, x, y);
  }
  function draw(l) {
    layout = l;
    const script = '"Great Vibes", "Snell Roundhand", cursive';
    if (l === 'stack') {
      canvas.width = 1024; canvas.height = 1100;
      g.clearRect(0, 0, 1024, 1100);
      const s1 = Math.min(fitFont(first, script, 900, 250), fitFont(second, script, 900, 250));
      paint(first, 512, 360, s1, script);
      paint('&', 512, 620, 170, script);
      paint(second, 512, 900, s1, script);
    } else {
      canvas.width = 2048; canvas.height = 640;
      g.clearRect(0, 0, 2048, 640);
      const line = `${first} & ${second}`;
      const s = fitFont(line, script, 1880, 300);
      paint(line, 1024, 400, s, script);
    }
    tex.needsUpdate = true;
  }

  function resize(view) {
    const l = view.aspect < 1.15 ? 'stack' : 'wide';
    const w = l === 'stack' ? 11 : 19;
    const h = l === 'stack' ? 11 * 1100 / 1024 : 19 * 640 / 2048;
    if (l !== layout) { draw(l); buildSparkles(w, h * (l === 'stack' ? 0.85 : 1.2)); }
    plane.scale.set(w, h, 1);
    halo.scale.set(w * 1.35, h * 1.15, 1);
    // tell the camera how big the subject is
    path.stations[0].fit = { w: w * 0.95, h: l === 'stack' ? h * 0.78 : h * 0.6 };
  }

  // Redraw once web fonts finish loading (they may arrive after first paint on slow networks).
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => { if (layout) draw(layout); });
  }

  function update(f) {
    cullByStation(group, f.s, 0, 2.2);
    if (!group.visible) return;
    const t = f.time;
    const leave = 1 - smoothstep(0.08, 0.5, f.s);   // the camera flies through the sign: dissolve it
    const appear = (reduced ? 1 : smoothstep(0.2, 2.6, t)) * leave;
    mat.opacity = appear;
    halo.material.opacity = (0.32 + (reduced ? 0 : Math.sin(t * 0.9) * 0.08)) * appear;
    sparkles.material.uniforms.uOpacity.value = leave;
    if (!reduced) {
      group.position.y = 5.2 + Math.sin(t * 0.6) * 0.18;
      halo.material.rotation = Math.sin(t * 0.2) * 0.1;
    }
  }

  return { update, resize, group };
}
