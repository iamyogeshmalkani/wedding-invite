/**
 * Builds the whole set and renders it for a point on the timeline: textures
 * first (while the loader shows), then box, cards and camera framing.
 */
import * as THREE from 'three';
import { boxPresets } from '../config.js';
import { createStage } from './stage.js';
import { noiseTile, heightOf, upload } from './paper.js';
import { paintCard, paintJaali, paintLid } from './art.js';
import { createBox, DIM } from './box.js';
import { createCards, CARD, PRES } from './cards.js';
import { choreo, lerp } from './choreo.js';

const rad = (d) => (d * Math.PI) / 180;
const tick = () => new Promise((r) => setTimeout(r, 0));

export async function createScene({ canvas, cards, config, tier, debug, reduced, onProgress }) {
  const preset = boxPresets[config.box?.color] || boxPresets.maroon;
  const stage = createStage({ canvas, tier, debug, preset });
  const { renderer, scene, camera } = stage;
  const aniso = Math.min(tier.aniso, renderer.capabilities.getMaxAnisotropy());
  const tileCanvas = noiseTile(512);
  const tools = { tile: tileCanvas, tileHeight: heightOf(tileCanvas), aniso };

  // ---- paint the faces: the lid, then each card
  const W = Math.min(tier.texW, renderer.capabilities.maxTextureSize);
  const steps = cards.length + 2;
  let done = 0;
  const step = async () => { done++; onProgress?.(done / steps); await tick(); };
  const lidMaps = await paintLid({ monogram: config.couple.monogram, title: config.story.intro.title }, preset, W, tools);
  upload(renderer, Object.values(lidMaps));
  await step();
  const faces = [];
  for (const card of cards) {
    const f = await paintCard(card, W, tools);
    upload(renderer, Object.values(f));
    faces.push(f);
    await step();
  }
  const jaali = paintJaali(W);
  upload(renderer, [jaali]);
  await step();

  const box = createBox({
    preset, lidMaps, tileHeight: tools.tileHeight, aniso, stage,
    brand: { monogram: config.couple.monogram, cardCount: cards.length },
  });
  const deck = createCards({ cards, faces, jaali, tileHeight: tools.tileHeight, aniso, stage });
  scene.add(box.group, deck.group);

  const n = cards.length;
  const boxTarget = new THREE.Vector3(0, 2.4, 0.4);
  const cardTarget = new THREE.Vector3(0, PRES.y, PRES.z);
  const target = new THREE.Vector3();
  let size = { w: 0, h: 0 };

  function resize(w, h, dpr) {
    size = { w, h };
    renderer.setPixelRatio(dpr);
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
  }

  /** Frame the box, or the card, so it fills the part of the screen the page chrome leaves free. */
  function placeCamera(st, view, input, time) {
    const { w, h, top, bottom } = view;
    const tanV = Math.tan(rad(camera.fov / 2));
    const tanH = tanV * (w / h);
    const usable = Math.max(0.4, (h - top - bottom) / h);
    const fit = (ew, eh, fw, fh) => Math.max(ew / (2 * tanH * fw), eh / (2 * tanV * fh * usable));

    const phiBox = lerp(rad(52), rad(42), st.open);
    const dBox = fit(DIM.W + 2 * DIM.T, (DIM.D + 2 * DIM.T) * Math.sin(phiBox) + (DIM.HB + DIM.HL) * Math.cos(phiBox), 0.76, 0.72) * (1 + 0.06 * st.open);
    const dCard = fit(CARD.W, CARD.H * 1.02, 0.88, 0.84);
    const phi = lerp(phiBox, PRES.elev, st.look);
    const d = lerp(dBox, dCard, st.look) * (1 + 0.1 * st.bump);
    target.lerpVectors(boxTarget, cardTarget, st.look);
    camera.position.set(
      target.x + input.x * 0.7 * (reduced ? 0 : 1),
      target.y + d * Math.sin(phi),
      target.z + d * Math.cos(phi),
    );
    camera.lookAt(target);
    camera.far = d * 3 + 300;
    camera.updateProjectionMatrix();
    // keep the subject clear of the top bar and the dock without moving the world
    camera.setViewOffset(w, h, 0, (bottom - top) / 2, w, h);
    void time;
  }

  function render(T, view, input, time) {
    const st = choreo(T, n);
    box.update(st, time);
    deck.update(st, input.tilt, time, reduced);
    if (!reduced) {
      scene.environmentRotation.y = Math.sin(time * 0.3) * 0.5;
      stage.key.position.x = -36 + Math.sin(time * 0.17) * 6;
    }
    placeCamera(st, view, input, time);
    renderer.render(scene, camera);
    return st;
  }

  // compile every material now so scrolling never hitches
  try { await renderer.compileAsync(scene, camera); } catch { /* compiles on first frame instead */ }

  return { render, resize, renderer, scene, camera, count: n, info: () => renderer.info, get size() { return size; } };
}
