/**
 * The camera's journey.
 *
 * One continuous world, laid out along -Z. A CatmullRomCurve3 passes through a
 * camera position for every "station" (one per chapter) plus a few free
 * waypoints (e.g. gliding through the mandap). A second curve holds the
 * matching look-at targets. Scroll position is mapped to a fractional station
 * index `s` (with a dwell at each station so the scene rests while its text is
 * readable), and `evaluate()` turns `s` into a camera pose.
 *
 * Aspect awareness: each station declares how big its subject is (`fit`, in
 * world units). `evaluate()` pushes the camera back along its view ray until
 * that subject fits inside the part of the screen NOT covered by the text
 * panel — in portrait (bottom sheet) and landscape (side panel) alike.
 */
import * as THREE from 'three';
import { clamp, lerp } from './scenes/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export function createCameraPath(eventCount) {
  const points = [];   // { pos, look }
  const stations = []; // { name, fit:{w,h}, panel:0..1, pointIndex }

  const station = (name, pos, look, fit, panel = 1) => {
    stations.push({ name, fit, panel, pointIndex: points.length });
    points.push({ pos: V(...pos), look: V(...look) });
  };
  const waypoint = (pos, look) => points.push({ pos: V(...pos), look: V(...look) });

  // --- Stations -----------------------------------------------------------
  // 0 Intro: names float above the horizon.
  station('intro', [0, 2.6, 6], [0, 5.2, -14], { w: 11, h: 11 }, 0);
  // 1 How we met: two lanterns drift together.
  station('meet', [0.8, 3.4, -33], [0, 4.2, -52], { w: 15, h: 9 });
  // sidestep the lanterns instead of flying through them
  waypoint([8, 4.6, -60], [0, 7, -84]);
  // 2 The proposal: ring over the moonlit hill.
  station('proposal', [0, 8.6, -82], [0, 10, -100], { w: 12, h: 10 });
  // swing around the ring on the way to the venue
  waypoint([-9, 9.2, -106], [0, 6, -128]);
  // 3 The venue: the mandap.
  station('venue', [0, 4.4, -131], [0, 3.6, -150], { w: 13.5, h: 9 });
  // glide through the mandap
  waypoint([0, 4.0, -151], [0, 4.4, -172]);

  // 4.. Events: floating cards, one every 16 units, alternating slightly left/right.
  const cards = [];
  const ez0 = -200, edz = 16;
  for (let i = 0; i < eventCount; i++) {
    const cx = (i % 2 === 0 ? -1 : 1) * 1.6;
    const card = { x: cx, y: 4.5, z: ez0 - i * edz };
    cards.push(card);
    station(`event${i}`, [cx * 0.45, 4.3, card.z + 11], [card.x, card.y, card.z], { w: 7.4, h: 8.6 });
  }
  const lastZ = eventCount ? cards[cards.length - 1].z : ez0 + 16;

  // Finale: a heart of light and rising sky lanterns.
  const finaleZ = lastZ - 40;
  station('finale', [0, 5, finaleZ + 24], [0, 9, finaleZ], { w: 15, h: 13 });

  const world = {
    cards,
    finale: { x: 0, y: 9.5, z: finaleZ },
    venue: { x: 0, z: -150 },
    endZ: finaleZ - 130,
  };

  // --- Curves ---------------------------------------------------------------
  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.pos), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(points.map((p) => p.look), false, 'centripetal');
  const last = points.length - 1;
  // CatmullRomCurve3.getPoint(t) is uniform in control-point index, so station k sits at t = pointIndex / last.
  const stationU = stations.map((s) => s.pointIndex / last);

  const tmp = new THREE.Vector3();

  /**
   * @param {number} s fractional station index
   * @param {object} view {tanV, tanH, usableW, usableH}
   * @param {{pos:THREE.Vector3, look:THREE.Vector3, panel:number}} out
   */
  function evaluate(s, view, out) {
    const n = stations.length;
    const sc = clamp(s, 0, n - 1);
    const k = Math.min(Math.floor(sc), n - 2);
    const f = sc - k;
    const a = stations[k], b = stations[k + 1];
    const u = lerp(stationU[k], stationU[k + 1], f);
    curve.getPoint(u, out.pos);
    lookCurve.getPoint(u, out.look);
    out.panel = lerp(a.panel, b.panel, f);

    // Aspect-aware framing: back the camera off until the subject fits the usable screen area.
    const fw = lerp(a.fit.w, b.fit.w, f);
    const fh = lerp(a.fit.h, b.fit.h, f);
    tmp.subVectors(out.pos, out.look);
    const dist = tmp.length() || 1;
    tmp.divideScalar(dist);
    const need = Math.max(
      fw / (view.usableW * 2 * view.tanH),
      fh / (view.usableH * 2 * view.tanV),
    );
    if (need > dist) out.pos.copy(out.look).addScaledVector(tmp, need);
    return out;
  }

  return { stations, world, evaluate, count: stations.length };
}

const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Map a scroll offset to a fractional station index.
 * `anchors[i]` is the scrollY at which chapter i is centred. Between two
 * anchors the camera dwells at each end (first/last 20%) and travels in between.
 */
export function stationFromScroll(y, anchors) {
  const n = anchors.length;
  if (n < 2 || y <= anchors[0]) return 0;
  if (y >= anchors[n - 1]) return n - 1;
  let k = 0;
  while (k < n - 2 && y >= anchors[k + 1]) k++;
  const span = anchors[k + 1] - anchors[k];
  const f = span > 0 ? (y - anchors[k]) / span : 0;
  return k + smoother(clamp((f - 0.2) / 0.6));
}
