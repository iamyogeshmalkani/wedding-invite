/**
 * The photography set: renderer, studio reflections, one soft key light, a
 * linen sweep behind the box and baked contact shadows.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { linen, blobShadow } from './art.js';

export function createStage({ canvas, tier, debug, preset }) {
  const renderer = new THREE.WebGLRenderer({
    canvas, antialias: tier.antialias, alpha: false, stencil: false,
    powerPreference: 'high-performance', preserveDrawingBuffer: debug,
  });
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  if (tier.shadows) {
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  }

  const scene = new THREE.Scene();
  const surface = new THREE.Color(preset.surface);
  scene.background = surface.clone().multiplyScalar(0.5);

  // studio reflections: no HDRI file, the lit room that ships with three.js
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(28, 1, 1, 900);

  // key light: soft pool from the upper left, falling off toward the edges
  const key = new THREE.SpotLight('#fff0dc', 34000, 0, 0.78, 1, 2);
  key.position.set(-36, 82, 62);
  key.target.position.set(0, 4, 0);
  scene.add(key, key.target);
  if (tier.shadows) {
    key.castShadow = true;
    key.shadow.mapSize.set(tier.shadowSize, tier.shadowSize);
    key.shadow.camera.near = 40;
    key.shadow.camera.far = 220;
    key.shadow.bias = -0.0004;
    key.shadow.normalBias = 0.05;
  }
  const fill = new THREE.DirectionalLight('#dfe6ff', 0.55);
  fill.position.set(50, 30, 40);
  scene.add(fill);

  // linen sweep: a floor that curves up into a wall
  const tex = linen();
  const profile = [];
  for (let z = 100; z > -22; z -= 6) profile.push([z, 0]);
  const R = 34;
  for (let a = 0; a <= 1.0001; a += 1 / 14) profile.push([-22 - R * Math.sin(a * Math.PI / 2), R - R * Math.cos(a * Math.PI / 2)]);
  profile.push([-22 - R, 220]);
  const pos = [], uv = [], idx = [];
  let run = 0;
  profile.forEach(([z, y], k) => {
    if (k) run += Math.hypot(z - profile[k - 1][0], y - profile[k - 1][1]);
    for (const x of [-260, 260]) { pos.push(x, y, z); uv.push(x / 10, run / 10); }
    if (k) { const a = (k - 1) * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  });
  const sweepGeo = new THREE.BufferGeometry();
  sweepGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sweepGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  sweepGeo.setIndex(idx);
  sweepGeo.computeVertexNormals();
  const sweep = new THREE.Mesh(sweepGeo, new THREE.MeshStandardMaterial({
    color: surface, map: tex.map, normalMap: tex.normal, normalScale: new THREE.Vector2(0.3, 0.3), roughness: 0.94, metalness: 0,
  }));
  sweep.receiveShadow = true;
  scene.add(sweep);

  const blobTex = new Map();
  /** A baked, blurred contact shadow lying on the linen. */
  function addBlob(w, d, opacity) {
    const aspect = w / d;
    const k = aspect.toFixed(2);
    if (!blobTex.has(k)) blobTex.set(k, blobShadow(aspect, 0.2));
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({ color: '#1a0e08', alphaMap: blobTex.get(k), transparent: true, opacity, depthWrite: false, toneMapped: false }),
    );
    m.rotation.x = -Math.PI / 2;
    m.position.y = 0.04;
    m.renderOrder = 1;
    m.userData.base = opacity;
    scene.add(m);
    return m;
  }

  return { renderer, scene, camera, key, fill, addBlob };
}
