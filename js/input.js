/**
 * Pointer and phone tilt. Both only nudge the card a few degrees so the foil
 * catches the light; neither is needed to read the invitation.
 */
const clamp = (v, a = -1, b = 1) => Math.min(b, Math.max(a, v));

export function createInput({ reduced }) {
  const state = { x: 0, y: 0, tilt: { x: 0, y: 0 } };
  const goal = { x: 0, y: 0 };
  let neutral = null;
  let gyro = false;

  if (!reduced && matchMedia('(hover: hover) and (pointer: fine)').matches) {
    window.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      goal.x = (e.clientX / window.innerWidth - 0.5) * 2;
      goal.y = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  function onOrientation(e) {
    if (e.gamma == null || e.beta == null) return;
    if (!neutral) neutral = { b: e.beta, g: e.gamma };
    goal.x = clamp((e.gamma - neutral.g) / 22);
    goal.y = clamp((e.beta - neutral.b) / 22);
  }
  function listen() {
    if (gyro) return true;
    gyro = true;
    window.addEventListener('deviceorientation', onOrientation, { passive: true });
    return true;
  }

  const touch = matchMedia('(pointer: coarse)').matches;
  const needsPermission = touch && typeof window.DeviceOrientationEvent?.requestPermission === 'function';
  // Android and desktop browsers need no permission; iOS asks after a tap on the tilt button.
  if (!reduced && !needsPermission && touch && 'DeviceOrientationEvent' in window) listen();

  return {
    state,
    needsPermission: needsPermission && !reduced,
    /** iOS: must be called from a tap. Resolves to whether tilt is now on. */
    async enableGyro() {
      try {
        const res = await window.DeviceOrientationEvent.requestPermission();
        if (res === 'granted') return listen();
      } catch { /* denied or unavailable: carry on without tilt */ }
      return false;
    },
    update(dt) {
      const k = 1 - Math.exp(-4 * dt);
      state.x += (goal.x - state.x) * k;
      state.y += (goal.y - state.y) * k;
      state.tilt.x = state.x;
      state.tilt.y = state.y;
    },
  };
}
