/**
 * Chapter 5 — Events.
 * One floating 3D card per entry in config.events. The camera visits each card
 * in turn (see cameraPath.js) and glides *through* the previous one, so cards
 * fade out as the camera passes. Card faces are canvas textures built from the
 * config data; the detailed copy + map links live in the HTML panels.
 */
import * as THREE from 'three';
import {
  rng, lerp, smoothstep, clamp, makeGlowSprite, createGlowPoints, wrapLines, roundRectPath,
} from './common.js';
import { formatDateLong, formatTimeRange } from '../format.js';

const SCRIPT = '"Great Vibes", "Snell Roundhand", cursive';
const SERIF = '"Cormorant Garamond", Georgia, serif';

export function createEvents(ctx) {
  const { scene, config, tier, reduced, n, world, maxAniso } = ctx;
  const R = rng(5150);
  const pal = config.palette;
  const events = config.events || [];
  const group = new THREE.Group();
  scene.add(group);

  const CARD_W = 5.6, CARD_H = 7.5;
  const texW = tier.name === 'low' ? 640 : 768;
  const texH = Math.round(texW * (CARD_H / CARD_W));

  function drawCard(canvas, ev, i, total) {
    canvas.width = texW; canvas.height = texH;
    const g = canvas.getContext('2d');
    g.setTransform(texW / 768, 0, 0, texH / 1024, 0, 0); // design space is 768 x 1024
    const W = 768, H = 1024;
    g.clearRect(0, 0, W, H);

    // body
    roundRectPath(g, 8, 8, W - 16, H - 16, 46);
    const bg = g.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(48,26,98,.94)');
    bg.addColorStop(0.55, 'rgba(22,22,70,.95)');
    bg.addColorStop(1, 'rgba(10,14,44,.96)');
    g.fillStyle = bg; g.fill();
    g.save(); g.clip();
    const hl = g.createRadialGradient(W / 2, 120, 0, W / 2, 120, 460);
    hl.addColorStop(0, 'rgba(255,214,150,.30)'); hl.addColorStop(1, 'rgba(255,214,150,0)');
    g.fillStyle = hl; g.fillRect(0, 0, W, H);
    g.restore();

    // double gold border
    const gold = g.createLinearGradient(0, 0, W, H);
    gold.addColorStop(0, pal.gold); gold.addColorStop(0.5, pal.goldDeep); gold.addColorStop(1, pal.gold);
    g.strokeStyle = gold; g.lineWidth = 6;
    roundRectPath(g, 8, 8, W - 16, H - 16, 46); g.stroke();
    g.globalAlpha = 0.55; g.lineWidth = 2;
    roundRectPath(g, 30, 30, W - 60, H - 60, 32); g.stroke();
    g.globalAlpha = 1;
    g.fillStyle = pal.gold;
    for (const [x, y] of [[30, 30], [W - 30, 30], [30, H - 30], [W - 30, H - 30]]) {
      g.save(); g.translate(x, y); g.rotate(Math.PI / 4); g.fillRect(-9, -9, 18, 18); g.restore();
    }

    g.textAlign = 'center';
    g.textBaseline = 'alphabetic';

    // ornament: eight-pointed star
    g.save(); g.translate(W / 2, 135);
    g.shadowColor = 'rgba(242,200,121,.9)'; g.shadowBlur = 22; g.fillStyle = pal.gold;
    for (let k = 0; k < 2; k++) { g.rotate(Math.PI / 4); g.fillRect(-24, -24, 48, 48); }
    g.shadowBlur = 0; g.fillStyle = 'rgba(30,20,70,1)';
    g.beginPath(); g.arc(0, 0, 11, 0, Math.PI * 2); g.fill();
    g.restore();

    // small counter
    g.fillStyle = pal.gold;
    g.font = `500 26px ${SERIF}`;
    g.fillText(`${i + 1}  /  ${total}`, W / 2, 218);

    // title (script, auto-shrinks to at most 3 lines)
    let size = 112, lines;
    do {
      g.font = `${size}px ${SCRIPT}`;
      lines = wrapLines(g, ev.name || '', 600);
      size -= 8;
    } while (lines.length > 2 && size > 56);
    size += 8;
    g.font = `${size}px ${SCRIPT}`;
    const lh = size * 1.02;
    const tg = g.createLinearGradient(0, 270, 0, 270 + lines.length * lh);
    tg.addColorStop(0, pal.ivory); tg.addColorStop(1, pal.gold);
    g.fillStyle = tg;
    g.shadowColor = 'rgba(242,200,121,.6)'; g.shadowBlur = 18;
    lines.forEach((l, k) => g.fillText(l, W / 2, 310 + k * lh));
    g.shadowBlur = 0;
    let y = 310 + (lines.length - 1) * lh + 62;

    // divider with diamond
    const dg = g.createLinearGradient(170, 0, W - 170, 0);
    dg.addColorStop(0, 'rgba(242,200,121,0)'); dg.addColorStop(0.5, pal.gold); dg.addColorStop(1, 'rgba(242,200,121,0)');
    g.fillStyle = dg; g.fillRect(170, y, W - 340, 2);
    g.fillStyle = pal.gold;
    g.save(); g.translate(W / 2, y + 1); g.rotate(Math.PI / 4); g.fillRect(-8, -8, 16, 16); g.restore();
    y += 70;

    // date & time
    g.fillStyle = pal.ivory;
    g.font = `600 44px ${SERIF}`;
    let dl = wrapLines(g, formatDateLong(ev.date, config.locale), 640);
    dl.forEach((l) => { g.fillText(l, W / 2, y); y += 54; });
    y += 8;
    g.fillStyle = pal.gold;
    g.font = `600 46px ${SERIF}`;
    g.fillText(formatTimeRange(ev.time, ev.endTime, config.locale), W / 2, y);
    y += 72;

    // venue
    g.fillStyle = 'rgba(255,245,225,.86)';
    g.font = `italic 400 38px ${SERIF}`;
    wrapLines(g, ev.venue || '', 610).slice(0, 3).forEach((l) => { g.fillText(l, W / 2, y); y += 46; });

    // dress code
    if (ev.dressCode) {
      g.fillStyle = pal.gold;
      g.font = `500 24px ${SERIF}`;
      g.fillText('D R E S S   C O D E', W / 2, H - 128);
      g.fillStyle = pal.ivory;
      g.font = `500 36px ${SERIF}`;
      wrapLines(g, ev.dressCode, 600).slice(0, 2).forEach((l, k) => g.fillText(l, W / 2, H - 80 + k * 40));
    }
  }

  // ---------------------------------------------------------------- build cards
  const cards = world.cards.map((pos, i) => {
    const canvas = document.createElement('canvas');
    drawCard(canvas, events[i] || {}, i, events.length);
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = maxAniso;
    const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(CARD_W, CARD_H), mat);
    const halo = makeGlowSprite(new THREE.Color(pal.gold).lerp(new THREE.Color(pal.blush), 0.35), 1, 0.35);
    halo.scale.set(CARD_W * 2.1, CARD_H * 1.75, 1);
    halo.position.z = -0.4;

    const cnt = n(34, 8);
    const sp = new Float32Array(cnt * 3);
    for (let k = 0; k < cnt; k++) {
      const a = R() * Math.PI * 2, rr = 1 + R() * 0.28;
      sp.set([Math.cos(a) * CARD_W * 0.78 * rr, Math.sin(a) * CARD_H * 0.62 * rr, (R() - 0.5) * 1.6], k * 3);
    }
    const sparks = createGlowPoints({
      positions: sp, sizes: Float32Array.from({ length: cnt }, () => 0.09 + R() * 0.2),
      color: pal.gold, size: 1, speed: 2.4, opacity: 1,
    });

    const holder = new THREE.Group();
    holder.position.set(pos.x, pos.y, pos.z);
    holder.add(halo, mesh, sparks);
    group.add(holder);
    return { holder, mesh, halo, sparks, canvas, tex, i, baseY: pos.y, z: pos.z };
  });

  // Redraw once the web fonts have actually loaded.
  if (document.fonts && document.fonts.addEventListener) {
    document.fonts.addEventListener('loadingdone', () => {
      cards.forEach((c) => { drawCard(c.canvas, events[c.i] || {}, c.i, events.length); c.tex.needsUpdate = true; });
    });
  }

  // ---------------------------------------------------------------- drifting golden orbs through the whole events zone
  const zA = world.cards.length ? world.cards[0].z + 14 : -190;
  const zB = world.cards.length ? world.cards[world.cards.length - 1].z - 20 : -230;
  const orbCount = n(110, 24);
  const op = new Float32Array(orbCount * 3), oc = new Float32Array(orbCount * 3);
  const palette3 = [new THREE.Color(pal.gold), new THREE.Color(pal.blush), new THREE.Color(pal.ivory)];
  for (let i = 0; i < orbCount; i++) {
    let x = (R() - 0.5) * 44; if (Math.abs(x) < 4) x += Math.sign(x || 1) * 5;
    op.set([x, 0.8 + R() * 13, lerp(zA, zB, R())], i * 3);
    const c = palette3[(R() * 3) | 0];
    oc.set([c.r, c.g, c.b], i * 3);
  }
  const orbs = createGlowPoints({
    positions: op, colors: oc, sizes: Float32Array.from({ length: orbCount }, () => 0.25 + R() * 0.7),
    color: 0xffffff, size: 1, speed: 1.1, opacity: 0.7,
  });
  group.add(orbs);

  const first = 4; // station index of the first event
  function update(f) {
    group.visible = cards.length > 0 && f.s > 2.3;
    if (!group.visible) return;
    const t = f.time;
    const camZ = f.camera.position.z;
    for (const c of cards) {
      const d = camZ - c.z;                               // >0: card is ahead of the camera
      const fade = d > 0 ? smoothstep(1.2, 8, d) : 0;     // dissolve as the camera passes through
      c.holder.visible = fade > 0.01;
      if (!c.holder.visible) continue;
      const p = f.presence(first + c.i);
      c.mesh.material.opacity = fade * (0.42 + 0.58 * p);
      c.halo.material.opacity = fade * (0.1 + 0.32 * p);
      c.sparks.material.uniforms.uOpacity.value = fade * (0.35 + 0.65 * p);
      const sc = 0.88 + 0.12 * p;
      c.holder.scale.setScalar(sc);
      if (!reduced) {
        c.holder.position.y = c.baseY + Math.sin(t * 0.8 + c.i * 1.3) * 0.16;
        c.holder.rotation.y = (c.i % 2 ? -0.1 : 0.1) + Math.sin(t * 0.5 + c.i) * 0.04;
        c.sparks.rotation.z = t * 0.12;
      }
    }
  }

  return { update, group };
}
