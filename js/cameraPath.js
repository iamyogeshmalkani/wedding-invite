/**
 * The camera's journey through the haveli.
 *
 * One continuous world laid out along -Z: the carved doors at z = 0, then the
 * courtyard with one set per ceremony. A CatmullRomCurve3 passes through a
 * camera position for every chapter ("station") plus a few free waypoints that
 * sidestep the props. A second curve holds the matching look-at targets.
 *
 * Scroll is mapped to a fractional station index `s`; each station has a hold
 * (the scroll range where the camera rests) and the camera travels in between.
 *
 * Aspect awareness: each station declares how big its subject is (`fit`, world
 * units). `evaluate()` pushes the camera back along its view ray until that
 * subject fits inside the part of the screen NOT covered by the text panel, in
 * portrait (bottom sheet) and landscape (side panel) alike.
 *
 * A station may also declare a `lift` pose (used by the pheras: the camera rises
 * to look straight down at the circle as the rounds are walked).
 */
import * as THREE from 'three';
import { clamp, lerp } from './scenes/common.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);

/** Canonical order of the journey. Config events are matched to these ids. */
export const CHAPTER_ORDER = ['haldi', 'mehendi', 'sangeet', 'shaadi'];

/** Where each ceremony's set stands (world z). */
export const SET_Z = { haldi: -26, mehendi: -57, sangeet: -89, shaadi: -122, reception: -154 };

/**
 * @param {string[]} ids chapter ids in scroll order, e.g. ['intro','haldi','mehendi','sangeet','shaadi','reception']
 */
export function createCameraPath(ids) {
  const points = [];   // { pos, look }
  const stations = []; // { id, fit, lift, pointIndex }

  const station = (id, pos, look, fit, lift = null) => {
    stations.push({ id, fit, lift, pointIndex: points.length, pos: V(...pos), look: V(...look) });
    points.push({ pos: V(...pos), look: V(...look) });
  };
  const waypoint = (pos, look) => points.push({ pos: V(...pos), look: V(...look) });

  let side = 1;
  ids.forEach((id, i) => {
    const z = SET_Z[id];
    switch (id) {
      case 'intro':
        station('intro', [0, 3.4, 17], [0, 3.7, 0], { w: 11, h: 9.5 });
        waypoint([0, 2.9, 3], [0, 3.0, -14]);          // glide through the open doors
        break;
      case 'haldi':
        station('haldi', [0, 3.6, z + 12.5], [0, 1.7, z], { w: 14, h: 7.5 });
        break;
      case 'mehendi':
        station('mehendi', [0, 7.4, z + 12.5], [0, 1.0, z], { w: 17, h: 10 });
        break;
      case 'sangeet':
        station('sangeet', [-0.5, 3.9, z + 14.5], [0, 2.7, z], { w: 15, h: 8.5 });
        break;
      case 'shaadi':
        station('shaadi', [0, 4.6, z + 14.5], [0, 2.8, z], { w: 13, h: 8.5 },
          { pos: V(0, 12.5, z + 5.5), look: V(0, 0.4, z + 1.6), fit: { w: 8.6, h: 8.6 } });
        break;
      case 'reception':
        station('reception', [0, 3.4, z + 17], [0, 7.2, z - 22], { w: 17, h: 11 });
        break;
      default: break;
    }
    // sidestep the set we just passed, so the camera never flies through a prop
    if (i < ids.length - 1 && id !== 'intro') {
      waypoint([side * 9, 4.4, z - 4], [side * 2, 2.4, z - 30]);
      side = -side;
    }
  });

  const world = { setZ: SET_Z, doorZ: 0, endZ: SET_Z.reception - 30 };

  const curve = new THREE.CatmullRomCurve3(points.map((p) => p.pos), false, 'centripetal');
  const lookCurve = new THREE.CatmullRomCurve3(points.map((p) => p.look), false, 'centripetal');
  const last = points.length - 1;
  // getPoint(t) is uniform in control-point index, so station k sits at t = pointIndex / last.
  const stationU = stations.map((s) => s.pointIndex / last);

  const tmp = new THREE.Vector3();

  /**
   * @param {number} s fractional station index
   * @param {object} view {tanV, tanH, usableW, usableH}
   * @param {{pos:THREE.Vector3, look:THREE.Vector3}} out
   * @param {number[]} lifts per-station lift weight (0..1)
   */
  function evaluate(s, view, out, lifts) {
    const n = stations.length;
    const sc = clamp(s, 0, n - 1);
    const k = Math.min(Math.floor(sc), n - 2);
    const f = sc - k;
    const a = stations[k], b = stations[k + 1];
    const u = lerp(stationU[k], stationU[k + 1], f);
    curve.getPoint(u, out.pos);
    lookCurve.getPoint(u, out.look);

    let fw = lerp(a.fit.w, b.fit.w, f);
    let fh = lerp(a.fit.h, b.fit.h, f);

    // station k's lift fades out as the camera leaves it
    const w = a.lift && lifts ? (lifts[k] || 0) * (1 - f) : 0;
    if (w > 0) {
      out.pos.addScaledVector(tmp.subVectors(a.lift.pos, a.pos), w);
      out.look.addScaledVector(tmp.subVectors(a.lift.look, a.look), w);
      fw += (a.lift.fit.w - a.fit.w) * w;
      fh += (a.lift.fit.h - a.fit.h) * w;
    }

    // Aspect-aware framing: back the camera off until the subject fits the usable screen area.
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

  return { stations, ids: stations.map((s) => s.id), world, evaluate, count: stations.length };
}

const smoother = (t) => t * t * t * (t * (t * 6 - 15) + 10);

/**
 * Map a scroll offset to a fractional station index.
 * `holds[i] = {a, b}` is the scroll range where the camera rests at station i.
 * Between two holds the camera dwells briefly at each end and travels in between.
 */
export function stationFromScroll(y, holds) {
  const n = holds.length;
  if (n < 2 || y <= holds[0].b) return 0;
  if (y >= holds[n - 1].a) return n - 1;
  for (let k = 0; k < n - 1; k++) {
    if (y < holds[k + 1].a) {
      const span = holds[k + 1].a - holds[k].b;
      const f = span > 0 ? (y - holds[k].b) / span : 0;
      return k + smoother(clamp((f - 0.2) / 0.6));
    }
    if (y <= holds[k + 1].b) return k + 1;
  }
  return n - 1;
}
