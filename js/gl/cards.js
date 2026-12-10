/**
 * The cards: thin boxes with a foil-printed face, plus the poses that carry
 * each one from the stack in the box, up to the camera, onto the pile and back.
 */
import * as THREE from 'three';
import { normalCanvas, textureFrom } from './paper.js';
import { mix } from './art.js';
import { DIM, STACK_TOP } from './box.js';
import { clamp, lerp, ease } from './choreo.js';

export const CARD = { W: 12.5, H: 17.5, T: DIM.CARD_T };
/** Where a card stands when it is being read, and how far it leans back (matches the camera elevation). */
export const PRES = { y: 15.5, z: 2, elev: (20 * Math.PI) / 180 };
const PILE = { x: -19, z: 3 };
const LIFT_Y = 13;

export function createCards({ cards, faces, jaali, tileHeight, aniso, stage }) {
  const n = cards.length;
  const backN = textureFrom(normalCanvas(tileHeight, 512, 512, 0.9, true), { aniso, repeat: true });
  backN.repeat.set(3, 4);
  const group = new THREE.Group();
  const geo = new THREE.BoxGeometry(CARD.W, CARD.H, CARD.T);
  const items = cards.map((card, i) => {
    const f = faces[i];
    const jaaliCard = card.kind === 'intro';
    const edge = new THREE.MeshStandardMaterial({ color: mix(card.palette.paper, '#f1e7d2', 0.4), roughness: 0.92 });
    // pale stock catches more light than it can show, so it is exposed down a little to keep the ink dark
    const paper = new THREE.Color(card.palette.paper);
    const pale = 0.2126 * paper.r + 0.7152 * paper.g + 0.0722 * paper.b > 0.55 ? 0.8 : 1;
    const front = new THREE.MeshPhysicalMaterial({
      color: new THREE.Color(pale, pale, pale), map: f.map, roughnessMap: f.orm, metalnessMap: f.orm, normalMap: f.normal, roughness: 1, metalness: 1, envMapIntensity: 1.15,
      alphaMap: jaaliCard ? jaali : null, alphaTest: jaaliCard ? 0.5 : 0,
    });
    const back = new THREE.MeshStandardMaterial({
      color: card.palette.paper, roughness: 0.9, normalMap: backN, normalScale: new THREE.Vector2(0.5, 0.5),
      alphaMap: jaaliCard ? jaali : null, alphaTest: jaaliCard ? 0.5 : 0,
    });
    const mesh = new THREE.Mesh(geo, [edge, edge, edge, edge, front, back]);
    mesh.rotation.order = 'YXZ';
    mesh.castShadow = mesh.receiveShadow = true;
    group.add(mesh);
    return { mesh, rest: STACK_TOP - CARD.T / 2 - i * CARD.T };
  });
  const pileBlob = stage.addBlob(CARD.W + 6, CARD.H + 6, 0);
  pileBlob.position.set(PILE.x, 0.05, PILE.z);
  pileBlob.userData.base = 0.5;

  const pile = (i) => {
    const s = Math.sin(i * 12.9898) * 43758.5453;
    const j = s - Math.floor(s) - 0.5;
    return { x: PILE.x + j * 1.6, y: 0.09 + i * 0.2, z: PILE.z + (((s * 7) % 1) - 0.5) * 1.2, roll: (i - (n - 2) / 2) * 0.13 + j * 0.06 };
  };

  /**
   * Position every card for the timeline state.
   *   tilt   pointer or gyro tilt, -1..1 on each axis
   */
  function update(st, tilt, t, still) {
    let inPile = 0;
    for (let i = 0; i < n; i++) {
      const { e, x, r } = st.cards[i];
      const m = items[i].mesh;
      const rest = items[i].rest;
      const pl = pile(i);
      // 1. out of the box
      const u1 = ease(clamp(e / 0.5));
      const u2 = ease(clamp((e - 0.35) / 0.65));
      let px = 0, py = lerp(rest, LIFT_Y, u1), pz = 0;
      let rx = -Math.PI / 2, ry = 0, rz = 0;
      if (e > 0) {
        py = lerp(py, PRES.y, u2);
        pz = lerp(0, PRES.z, u2);
        rx = lerp(-Math.PI / 2, -PRES.elev, u2);
        ry = Math.sin(u2 * Math.PI) * 0.1;
      }
      // 2. aside to the pile
      if (x > 0) {
        const v1 = ease(clamp(x / 0.6));
        const v2 = ease(clamp((x - 0.55) / 0.45));
        px = lerp(0, pl.x, v1);
        pz = lerp(PRES.z, pl.z, v1);
        py = lerp(lerp(PRES.y, pl.y + 3, v1), pl.y, v2);
        rx = lerp(-PRES.elev, -Math.PI / 2, ease(clamp((x - 0.15) / 0.7)));
        ry = -Math.sin(v1 * Math.PI) * 0.22;
        rz = lerp(0, pl.roll, v2);
      }
      // 3. back into the stack
      if (r > 0) {
        const w1 = ease(clamp(r / 0.5));
        const w2 = ease(clamp((r - 0.5) / 0.5));
        px = lerp(px, 0, w1);
        pz = lerp(pz, 0, w1);
        py = lerp(lerp(py, LIFT_Y, w1), rest, w2);
        rx = lerp(rx, -Math.PI / 2, w1);
        ry = lerp(ry, 0, w1);
        rz = lerp(rz, 0, w1);
      }
      // reading pose: a calm hover and a few degrees of tilt so the foil catches the light
      const pres = e * (1 - x) * (1 - r);
      if (pres > 0 && !still) {
        py += Math.sin(t * 0.8 + i) * 0.07 * pres;
        ry += (tilt.x * 0.13 + Math.sin(t * 0.37 + i) * 0.012) * pres;
        rx += (tilt.y * 0.08 + Math.sin(t * 0.5 + i) * 0.008) * pres;
      } else if (pres > 0) {
        ry += tilt.x * 0.13 * pres;
        rx += tilt.y * 0.08 * pres;
      }
      m.position.set(px, py, pz);
      m.rotation.set(rx, ry, rz);
      inPile += x * (1 - r);
    }
    pileBlob.material.opacity = pileBlob.userData.base * clamp(inPile / 2);
  }

  return { group, update, count: n };
}
