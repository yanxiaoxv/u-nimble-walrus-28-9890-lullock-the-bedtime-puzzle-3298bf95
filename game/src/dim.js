// How far the scene has dimmed and the sound has quieted, from the puzzle's progress.
// Both move on smooth eases with no jumps: dim and gain are continuous functions of
// how many pieces are home, and the breathing cue carries them the last step down.
import { DIM_MAX, VOLUME } from './config.js';

/** Smoothstep ease, 0 to 1. */
export function ease01(t) {
  const clamped = Math.min(1, Math.max(0, t));
  return clamped * clamped * (3 - 2 * clamped);
}

/** Veil opacity over the scene for `settled` of `total` pieces home. */
export function dimFor(settled, total) {
  return ease01(settled / total) * DIM_MAX;
}

/** Master volume for a given dim, before the mute switch. */
export function gainFor(dim) {
  return VOLUME.start + (VOLUME.dimmest - VOLUME.start) * ease01(dim / DIM_MAX);
}

/** Star brightness while the sky darkens: stars come out as the veil falls. */
export function starAlphaFor(dim, twinkle) {
  return 0.3 + 0.7 * ease01(dim / DIM_MAX) + 0.08 * Math.sin(twinkle);
}
