/**
 * The timeline. One number T runs from 0 to end(n); everything on screen is a
 * pure function of it, so scrolling backwards simply plays the film in reverse.
 *
 *   0 .. 1           seal cracks, lid lifts away, tissue folds back
 *   1 + i .. +0.62   card i rises out of the box and settles facing the camera
 *   2 + i .. +0.62   card i slides aside onto the pile while card i + 1 rises
 *   1 + n ..         the cards go back, tissue, lid and seal return
 */
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
/** Smootherstep: slow in, slow out, so every move rests before the next one. */
export const ease = (t) => t * t * t * (t * (t * 6 - 15) + 10);
export const sstep = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

export const ENTER = 0.62;
export const EPILOGUE = 1.5;

export const endOf = (n) => 1 + n + EPILOGUE;

/** Screens of scrolling per unit of T. */
export const SCREENS_PER_T = 1.7;
export const pageScreens = (n) => endOf(n) * SCREENS_PER_T;

export function choreo(T, n) {
  const E = Math.max(0, T - (1 + n));
  const out = {
    T, E,
    seal: ease(clamp((T - 0.02) / 0.16)) * (1 - ease(clamp((E - 1.3) / 0.16))),
    lid: ease(clamp((T - 0.12) / 0.5)) * (1 - ease(clamp((E - 0.85) / 0.55))),
    tissue: ease(clamp((T - 0.5) / 0.35)) * (1 - ease(clamp((E - 0.62) / 0.33))),
    open: ease(clamp(T / 1)) * (1 - ease(clamp((E - 0.3) / 1.0))),
    look: ease(clamp((T - 1) / ENTER)) * (1 - ease(clamp((E - 0.15) / 1.0))),
    bump: 0,
    active: -1,
    cards: [],
  };
  for (let i = 0; i < n; i++) {
    const e = ease(clamp((T - 1 - i) / ENTER));
    const x = i < n - 1 ? ease(clamp((T - 2 - i) / ENTER)) : 0;
    const r = ease(clamp((E - (n - 1 - i) * 0.07) / 0.4));
    out.cards.push({ e, x, r });
    if (i > 0) out.bump = Math.max(out.bump, Math.sin(Math.PI * clamp((T - 1 - i) / ENTER)));
    if (e > 0.5 && x < 0.5 && r < 0.5) out.active = i;
  }
  return out;
}
