/**
 * The invitation box: velvet base and lid, silk lining, gold piping, a wax seal
 * that cracks along the seam, a gold tassel and two sheets of tissue that fold
 * back. Units are centimetres.
 */
import * as THREE from 'three';
import { canvas, normalCanvas, textureFrom } from './paper.js';
import { sealNormal, strandNormal, foilColour } from './art.js';
import { clamp, lerp, ease } from './choreo.js';

export const DIM = { W: 13.4, D: 18.4, T: 0.5, FLOOR: 0.5, HB: 4.0, HL: 1.5, CARD_T: 0.18 };
const Wo = DIM.W + 2 * DIM.T, Do = DIM.D + 2 * DIM.T;
/** Top surface of the stack of cards lying in the box. */
export const STACK_TOP = DIM.HB - 0.8;

function slab(w, h, d, x, y, z, mats) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mats);
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}

/** Soft crinkle for tissue paper: three octaves of smooth noise turned into a normal map. */
function crinkleNormal() {
  const S = 256;
  const h = new Float32Array(S * S);
  let seed = 5;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (const [cells, amp] of [[5, 1], [11, 0.5], [23, 0.22]]) {
    const c = canvas(cells, cells);
    const g = c.getContext('2d');
    const id = g.createImageData(cells, cells);
    for (let i = 0; i < cells * cells; i++) { const v = rnd() * 255; id.data[i * 4] = id.data[i * 4 + 1] = id.data[i * 4 + 2] = v; id.data[i * 4 + 3] = 255; }
    g.putImageData(id, 0, 0);
    const big = canvas(S, S);
    const bg = big.getContext('2d');
    bg.imageSmoothingEnabled = true;
    bg.drawImage(c, 0, 0, S, S);
    const d = bg.getImageData(0, 0, S, S).data;
    for (let i = 0; i < h.length; i++) h[i] += (d[i * 4] / 255) * amp;
  }
  const t = textureFrom(normalCanvas(h, S, S, 5, false), { aniso: 4, repeat: true });
  return t;
}

/** A sheet of tissue hinged along the long edge of the box; f folds it up, over the wall and down. */
function makeFlap(side, material) {
  const NS = 30, NZ = 10, L = 9.2;
  const geo = new THREE.BufferGeometry();
  const pos = new Float32Array((NS + 1) * (NZ + 1) * 3);
  const uv = new Float32Array((NS + 1) * (NZ + 1) * 2);
  const idx = [];
  for (let j = 0; j <= NS; j++) {
    for (let k = 0; k <= NZ; k++) {
      const i = j * (NZ + 1) + k;
      uv[i * 2] = (j / NS) * 1.5;
      uv[i * 2 + 1] = (k / NZ) * 2;
      if (j < NS && k < NZ) idx.push(i, i + 1, i + NZ + 1, i + 1, i + NZ + 2, i + NZ + 1);
    }
  }
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geo.setIndex(idx);
  const mesh = new THREE.Mesh(geo, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;
  const inw = -side;
  const y0 = STACK_TOP + 0.12 + (side > 0 ? 0.03 : 0);
  const zHalf = DIM.D / 2 - 0.15;
  mesh.userData.update = (f, t) => {
    let px = side * (DIM.W / 2 - 0.08), py = y0;
    const ds = L / NS;
    for (let j = 0; j <= NS; j++) {
      const u = j / NS;
      for (let k = 0; k <= NZ; k++) {
        const z = lerp(-zHalf, zHalf, k / NZ);
        const wave = 0.16 * Math.sin(z * 1.15 + j * 0.33 + side) * Math.sin(Math.PI * f) * u + 0.05 * Math.sin(z * 2.3 + u * 6) * f * u;
        const i = (j * (NZ + 1) + k) * 3;
        pos[i] = px; pos[i + 1] = py + wave; pos[i + 2] = z;
      }
      const psi = f * Math.PI * (0.3 + 1.2 * Math.min(u / 0.72, 1));
      px += inw * Math.cos(psi) * ds;
      py += Math.sin(psi) * ds;
    }
    geo.attributes.position.needsUpdate = true;
    geo.computeVertexNormals();
    void t;
  };
  mesh.userData.update(0, 0);
  return mesh;
}

/** The two halves of the wax seal share one ragged seam, so they fit back together. */
function sealHalves(material) {
  const R = 1.6;
  let seed = 3;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const seam = [];
  const N = 14;
  for (let i = 0; i <= N; i++) seam.push([-R + (2 * R * i) / N, i === 0 || i === N ? 0 : (rnd() - 0.5) * 0.22]);
  const rim = (a) => R * (1 + 0.05 * Math.sin(5 * a + 1) + 0.035 * Math.sin(9 * a + 2));
  const half = (sign) => {
    const s = new THREE.Shape();
    const steps = 36;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI;
      const x = Math.cos(a) * rim(a), y = Math.sin(a) * rim(a) * sign;
      if (i === 0) s.moveTo(x, y); else s.lineTo(x, y);
    }
    for (let i = 1; i <= N; i++) s.lineTo(seam[i][0], seam[i][1]);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.16, bevelEnabled: true, bevelThickness: 0.12, bevelSize: 0.1, bevelSegments: 3, curveSegments: 1 });
    return g;
  };
  const make = (sign) => {
    const m = new THREE.Mesh(half(sign), material);
    m.castShadow = m.receiveShadow = true;
    return m;
  };
  return { upper: make(1), lower: make(-1) };
}

function tassel(silk, gold, strands) {
  const g = new THREE.Group();
  const button = new THREE.Mesh(new THREE.SphereGeometry(0.26, 20, 14), gold);
  g.add(button);
  const cord = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0, 0.1), new THREE.Vector3(0, -0.5, 0.26), new THREE.Vector3(0, -1.25, 0.28),
  ]), 12, 0.085, 8), silk);
  g.add(cord);
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.4, 24, 18), silk);
  head.scale.set(1, 1.15, 1);
  head.position.set(0, -1.62, 0.28);
  g.add(head);
  const neck = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.075, 8, 28), gold);
  neck.rotation.x = Math.PI / 2;
  neck.position.set(0, -2.02, 0.28);
  g.add(neck);
  const profile = [[0.3, 0], [0.5, -0.5], [0.72, -1.4], [0.84, -2.4], [0.8, -3.0], [0.7, -3.35]].map(([r, y]) => new THREE.Vector2(r, y - 2.0));
  const skirt = new THREE.Mesh(new THREE.LatheGeometry(profile, 56), silk);
  skirt.position.set(0, 0, 0.28);
  skirt.material = silk.clone();
  skirt.material.normalMap = strands;
  skirt.material.side = THREE.DoubleSide;
  g.add(skirt);
  g.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  g.scale.setScalar(0.78);
  return g;
}

export function createBox({ preset, lidMaps, tileHeight, brand, stage, aniso }) {
  const velvetN = textureFrom(normalCanvas(tileHeight, 512, 512, 1.6, true), { aniso, repeat: true });
  velvetN.repeat.set(3, 3);
  const quiltN = textureFrom(normalCanvas(tileHeight, 512, 512, 0.5, true), { aniso, repeat: true });
  quiltN.repeat.set(2, 2);

  const velvet = new THREE.MeshPhysicalMaterial({
    color: preset.velvet, roughness: 0.92, sheen: 1, sheenColor: new THREE.Color(preset.velvetSheen), sheenRoughness: 0.5,
    normalMap: velvetN, normalScale: new THREE.Vector2(0.55, 0.55),
  });
  const lining = new THREE.MeshPhysicalMaterial({
    color: preset.lining, roughness: 0.5, sheen: 1, sheenColor: new THREE.Color('#ffffff'), sheenRoughness: 0.35,
    normalMap: quiltN, normalScale: new THREE.Vector2(0.4, 0.4),
  });
  const goldColour = foilColour(preset.foil);
  const gold = new THREE.MeshStandardMaterial({ color: goldColour, metalness: 1, roughness: 0.3, envMapIntensity: 1.25 });
  const lidTop = new THREE.MeshPhysicalMaterial({
    map: lidMaps.map, roughnessMap: lidMaps.orm, metalnessMap: lidMaps.orm, normalMap: lidMaps.normal,
    roughness: 1, metalness: 1, sheen: 0.4, sheenColor: new THREE.Color(preset.velvetSheen), sheenRoughness: 0.5, envMapIntensity: 1.15,
  });

  const root = new THREE.Group();

  // ---- base
  const base = new THREE.Group();
  const wallH = DIM.HB - DIM.FLOOR, wallY = DIM.FLOOR + wallH / 2;
  const v = velvet, l = lining, g = gold;
  base.add(slab(Wo, DIM.FLOOR, Do, 0, DIM.FLOOR / 2, 0, [v, v, v, v, v, v]));
  base.add(slab(DIM.T, wallH, Do, -(DIM.W / 2 + DIM.T / 2), wallY, 0, [l, v, g, v, v, v]));
  base.add(slab(DIM.T, wallH, Do, DIM.W / 2 + DIM.T / 2, wallY, 0, [v, l, g, v, v, v]));
  base.add(slab(DIM.W, wallH, DIM.T, 0, wallY, DIM.D / 2 + DIM.T / 2, [v, v, g, v, v, l]));
  base.add(slab(DIM.W, wallH, DIM.T, 0, wallY, -(DIM.D / 2 + DIM.T / 2), [v, v, g, v, l, v]));

  const nCards = brand.cardCount;
  const riserH = STACK_TOP - nCards * DIM.CARD_T - DIM.FLOOR;
  base.add(slab(DIM.W, riserH, DIM.D, 0, DIM.FLOOR + riserH / 2, 0, [l, l, l, l, l, l]));

  // ---- lid (origin at its bottom centre)
  const lid = new THREE.Group();
  const sk = 0.45, skH = DIM.HL - 0.5, skY = skH / 2;
  lid.add(slab(Wo, 0.5, Do, 0, DIM.HL - 0.25, 0, [v, v, lidTop, l, v, v]));
  lid.add(slab(sk, skH, Do, -(Wo / 2 - sk / 2), skY, 0, [l, v, l, g, v, v]));
  lid.add(slab(sk, skH, Do, Wo / 2 - sk / 2, skY, 0, [v, l, l, g, v, v]));
  lid.add(slab(Wo - 2 * sk, skH, sk, 0, skY, Do / 2 - sk / 2, [v, v, l, g, v, l]));
  lid.add(slab(Wo - 2 * sk, skH, sk, 0, skY, -(Do / 2 - sk / 2), [v, v, l, g, l, v]));

  // ---- wax seal across the seam at the front
  const wax = new THREE.MeshPhysicalMaterial({
    color: preset.seal, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4,
    normalMap: sealNormal(brand.monogram), normalScale: new THREE.Vector2(1.4, 1.4),
  });
  const tr = 1 / (2 * 1.8);
  wax.normalMap.repeat.set(tr, tr);
  wax.normalMap.offset.set(0.5, 0.5);
  const seal = sealHalves(wax);
  seal.upper.position.set(0, 0, Do / 2 - 0.02);
  lid.add(seal.upper);
  seal.lower.position.set(0, DIM.HB, Do / 2 - 0.02);
  base.add(seal.lower);

  // ---- tassel
  const silk = new THREE.MeshPhysicalMaterial({
    color: '#d2a447', metalness: 0.9, roughness: 0.38, sheen: 0.3, sheenColor: new THREE.Color('#ffe9a8'), sheenRoughness: 0.4, envMapIntensity: 1.2,
  });
  const tas = tassel(silk, gold, strandNormal());
  tas.position.set(4.7, 0.62, Do / 2 + 0.02);
  lid.add(tas);

  // ---- tissue
  const tissueMat = new THREE.MeshPhysicalMaterial({
    color: '#f6ecda', roughness: 0.78, transparent: true, opacity: 0.78, side: THREE.DoubleSide, depthWrite: false,
    normalMap: crinkleNormal(), normalScale: new THREE.Vector2(0.6, 0.6), sheen: 0.6, sheenColor: new THREE.Color('#ffffff'),
  });
  const flaps = [makeFlap(-1, tissueMat), makeFlap(1, tissueMat)];
  flaps.forEach((f) => root.add(f));

  root.add(base, lid);

  const blob = stage.addBlob(Wo + 7, Do + 7, 0.55);
  const lidBlob = stage.addBlob(Wo + 6, Do + 6, 0.0);
  lidBlob.userData.base = 0.5;

  const closedY = DIM.HB;
  function update(st, t) {
    // seal cracks first: the halves part along the seam
    seal.upper.position.y = 0.11 * st.seal;
    seal.upper.rotation.x = -0.22 * st.seal;
    seal.lower.position.y = DIM.HB - 0.05 * st.seal;
    seal.lower.rotation.x = 0.1 * st.seal;

    // the lid lifts clear, then slides aside and settles on the linen
    const a = ease(clamp(st.lid / 0.45));
    const b = ease(clamp((st.lid - 0.35) / 0.65));
    const drop = ease(clamp((st.lid - 0.6) / 0.4));
    const lift = 11 * a;
    lid.position.set(lerp(0, 25, b), (closedY + lift) * (1 - drop), lerp(0, -4, b));
    lid.rotation.set(-0.14 * a * (1 - drop), 0.3 * b, -0.1 * a * (1 - drop), 'YXZ');
    if (st.lid <= 0) lid.position.set(0, closedY, 0);

    // the tassel hangs from the lid and settles slowly
    tas.rotation.set(-lid.rotation.x * 0.9 + Math.sin(t * 0.6) * 0.012, 0, -lid.rotation.z * 0.9 + Math.sin(t * 0.47 + 1) * 0.02);

    lidBlob.position.set(lid.position.x, 0.05, lid.position.z);
    lidBlob.rotation.z = -lid.rotation.y;
    lidBlob.material.opacity = lidBlob.userData.base * st.lid * (1 - clamp(lid.position.y / 14));
    blob.material.opacity = blob.userData.base * (1 - 0.15 * st.lid);

    flaps[0].userData.update(st.tissue, t);
    flaps[1].userData.update(st.tissue, t);
  }
  update({ seal: 0, lid: 0, tissue: 0 }, 0);
  return { group: root, update, lid };

}
