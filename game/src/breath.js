// The closing breathing cue: three slow breaths, four seconds in and six out, then
// goodnight. The cue is a state machine over time — no input, no hurry, nothing to
// win — and it reports the words and the size of the breathing circle for the renderer.
import { BREATH } from './config.js';

export const BREATH_IN = 'in';
export const BREATH_OUT = 'out';
export const BREATH_DONE = 'done';

/** A fresh breathing cue, not yet started. */
export function createBreath() {
  return { elapsed: 0, breathIndex: 0, phase: BREATH_IN, phaseElapsed: 0 };
}

export function breathCycleSeconds() {
  return BREATH.inhaleSeconds + BREATH.exhaleSeconds;
}

export function breathTotalSeconds() {
  return breathCycleSeconds() * BREATH.breaths;
}

/** Advance the cue by `dt` seconds. */
export function updateBreath(breath, dt) {
  if (breath.phase === BREATH_DONE) return;
  breath.elapsed += dt;
  breath.phaseElapsed += dt;
  const inhale = BREATH.inhaleSeconds;
  const exhale = BREATH.exhaleSeconds;
  if (breath.phase === BREATH_IN && breath.phaseElapsed >= inhale) {
    breath.phase = BREATH_OUT;
    breath.phaseElapsed = 0;
  } else if (breath.phase === BREATH_OUT && breath.phaseElapsed >= exhale) {
    breath.breathIndex += 1;
    if (breath.breathIndex >= BREATH.breaths) {
      breath.phase = BREATH_DONE;
      breath.phaseElapsed = 0;
    } else {
      breath.phase = BREATH_IN;
      breath.phaseElapsed = 0;
    }
  }
}

/** 0 at the start of a breath in, 1 at its fullest, back toward 0 on the way out. */
export function breathFullness(breath) {
  if (breath.phase === BREATH_DONE) return 0;
  if (breath.phase === BREATH_IN) {
    const k = Math.min(1, breath.phaseElapsed / BREATH.inhaleSeconds);
    return k * k * (3 - 2 * k);
  }
  const k = Math.min(1, breath.phaseElapsed / BREATH.exhaleSeconds);
  const eased = k * k * (3 - 2 * k);
  return 1 - eased;
}

/** The words the cue shows right now. */
export function breathWords(breath) {
  if (breath.phase === BREATH_DONE) return 'goodnight';
  if (breath.phase === BREATH_IN) return 'breathe in';
  return 'breathe out';
}

/** Which breath of the three this is, for the row of small moons. */
export function breathNumber(breath) {
  return Math.min(breath.breathIndex + 1, BREATH.breaths);
}
