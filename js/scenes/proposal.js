/**
 * Chapter 3 — The proposal.
 * A big canvas-painted moon rising over the low-poly hill (the hill itself is
 * part of the global terrain), a gold ring with a faceted gem slowly spinning
 * above it, orbiting sparkles, and a pulsing star flare.
 */
import * as THREE from 'three';
import {
  rng, lerp, smoothstep, makeGlowSprite, getStarTexture, createGlowPoints, cullByStation, HILL,
} from './common.js';

function makeMoonTexture() {
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d');
  const R = rng(99);
  g.save();
  g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, Math.PI * 2); g.clip();
  const base = g.createRadialGradient(s * 0.42, s * 0.4, s * 0.05, s / 2, s / 2, s / 2);
  base.addColorStop(0, '#fffdf0');
  base.addColorStop(0.6, '#f6ecd0');
  base.addColorStop(1, '#d8c9a2');
  g.fillStyle = base; g.fillRect(0, 0, s, s);
  // maria + craters
  for (let i = 0; i < 46; i++) {
    const x = R() * s, y = R() * s, r = 8 + R() * R() * 60;
    const cg = g.createRadialGradient(x, y, 0, x, y, r);
    cg.addColorStop(0, `rgba(150,132,96,${0.1 + R() * 0.16})`);
    cg.addColorStop(0.8, `rgba(150,132,96,${0.05 + R() * 0.08})`);
    cg.addColorStop(1, 'rgba(150,132,96,0)');
    g.fillStyle = cg; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill();
  }
  // limb darkening
  const limb = g.createRadialGradient(s / 2, s / 2, s * 0.32, s / 2, s / 2, s / 2);
  limb.addColorStop(0, 'rgba(0,0,0,0)');
  limb.addColorStop(1, 'rgba(120,100,70,.35)');
  g.fillStyle = limb; g.fillRect(0, 0, s, s);
  g.restore();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createProposal(ctx) {
  const { scene, config, reduced, n, env } = ctx;
  const R = rng(2027);
  const pal = config.palette;
  const gold = new THREE.Color(pal.gold);

  // ------------------------------------------------------------------ moon (lives on the sky, follows the camera)
  const moonRig = new THREE.Group();
  scene.add(moonRig);
  const moon = new THREE.Sprite(new THREE.SpriteMaterial({
    map: makeMoonTexture(), color: 0xd2cdbd, transparent: true, depthWrite: false, fog: false, opacity: 0,
  }));
  moon.scale.set(84, 84, 1);
  const moonHalo = makeGlowSprite(new THREE.Color('#fff3d0'), 300, 0);
  moonHalo.material.depthWrite = false;
  moon.renderOrder = -80;
  moonHalo.renderOrder = -81;
  moonRig.add(moonHalo, moon);
  const moonDir = new THREE.Vector3();

  // ------------------------------------------------------------------ ring
  const group = new THREE.Group();
  const baseY = 9.6; // matches the proposal station's look-at target
  group.position.set(HILL.x, baseY, HILL.z);
  scene.add(group);

  const spin = new THREE.Group();   // rotates
  group.add(spin);

  const goldMat = new THREE.MeshStandardMaterial({
    color: pal.gold, metalness: env ? 1 : 0.65, roughness: env ? 0.18 : 0.35,
    envMap: env || null, envMapIntensity: 1.7, emissive: new THREE.Color(pal.goldDeep).multiplyScalar(env ? 0.18 : 0.4),
  });
  const RING_R = 2.4;
  const band = new THREE.Mesh(new THREE.TorusGeometry(RING_R, 0.2, 24, 96), goldMat);
  spin.add(band);

  // faceted gem on a little setting
  const gemMat = new THREE.MeshStandardMaterial({
    color: '#eaf6ff', metalness: 0.1, roughness: 0.04, flatShading: true,
    emissive: '#8fc4ff', emissiveIntensity: 0.9, envMap: env || null, envMapIntensity: 1.5,
  });
  const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.62, 0), gemMat);
  gem.scale.set(1, 1.35, 1);
  gem.position.y = RING_R + 0.62;
  const setting = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.26, 0.32, 8), goldMat);
  setting.position.y = RING_R + 0.18;
  spin.add(setting, gem);

  // star flare + soft halo at the gem (billboards, so they sit outside the spinning group)
  const flare = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getStarTexture(), color: '#dff1ff', transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, opacity: 0.9,
  }));
  flare.scale.set(4.6, 4.6, 1);
  flare.position.set(0, RING_R + 0.9, 0.3);
  const ringGlow = makeGlowSprite(gold, 11, 0.38);
  ringGlow.position.set(0, 0.2, -0.5);
  group.add(flare, ringGlow);

  // light on the ring (on the scene so light count stays constant)
  const light = new THREE.PointLight('#ffe2a8', 0, 48, 2);
  light.position.set(group.position.x, group.position.y + 1.5, group.position.z + 5);
  scene.add(light);

  // sparkles orbiting the ring
  const sparkCount = n(110, 28);
  const sp = new Float32Array(sparkCount * 3);
  for (let i = 0; i < sparkCount; i++) {
    const a = R() * Math.PI * 2, b = Math.acos(2 * R() - 1), r = 3.3 + R() * 3.6;
    sp.set([Math.sin(b) * Math.cos(a) * r, Math.cos(b) * r * 0.85, Math.sin(b) * Math.sin(a) * r], i * 3);
  }
  const sparkles = createGlowPoints({
    positions: sp, sizes: Float32Array.from({ length: sparkCount }, () => 0.1 + R() * 0.26),
    color: '#fff0c8', size: 1, speed: 2.6, opacity: 1,
  });
  group.add(sparkles);

  // fireflies hovering over the hill
  const ffCount = n(40, 10);
  const fp = new Float32Array(ffCount * 3);
  for (let i = 0; i < ffCount; i++) {
    fp.set([(R() - 0.5) * 34, 6 + R() * 8, HILL.z + (R() - 0.5) * 30], i * 3);
  }
  const fireflies = createGlowPoints({
    positions: fp, sizes: Float32Array.from({ length: ffCount }, () => 0.14 + R() * 0.18),
    color: '#d6ff9a', size: 1, speed: 1.6, opacity: 0.8,
  });
  scene.add(fireflies);

  function update(f) {
    const s = f.s, t = f.time;

    // --- moon: rises into place for the proposal, lingers through the venue, fades after
    const vis = smoothstep(1.2, 2.0, s) * (1 - smoothstep(4.4, 5.4, s));
    moon.material.opacity = vis;
    moonHalo.material.opacity = vis * 0.3;
    moonDir.set(lerp(0.18, 0.1, smoothstep(1.2, 2.4, s)), lerp(0.04, 0.27, smoothstep(1.2, 2.3, s)), -0.95).normalize();
    moonRig.position.copy(f.camera.position).addScaledVector(moonDir, 330);
    moonRig.visible = vis > 0.001;

    cullByStation(group, s, 2, 2.4);
    fireflies.visible = group.visible;
    if (!group.visible) { light.intensity = 0; return; }

    const near = smoothstep(1.2, 2.0, s) * (1 - smoothstep(3.2, 4.2, s)); // presence window
    light.intensity = 40 * near;

    group.scale.setScalar(lerp(0.55, 1, smoothstep(1.1, 1.9, s)));
    group.position.y = baseY + (reduced ? 0 : Math.sin(t * 0.9) * 0.22);
    spin.rotation.y = (reduced ? 0.6 : t * 0.55) + f.sp[2] * Math.PI * 2;
    spin.rotation.x = 0.16 + (reduced ? 0 : Math.sin(t * 0.5) * 0.06);
    sparkles.rotation.y = reduced ? 0 : t * 0.12;

    const pulse = reduced ? 1 : 0.8 + 0.2 * Math.sin(t * 2.1);
    flare.material.opacity = 0.7 * pulse;
    flare.material.rotation = reduced ? 0 : t * 0.25;
    flare.scale.setScalar(3.2 + (reduced ? 0 : Math.sin(t * 2.1) * 0.4));
    ringGlow.material.opacity = 0.3 + 0.1 * pulse;
    gemMat.emissiveIntensity = 0.6 + 0.5 * pulse;
  }

  return { update, group };
}
