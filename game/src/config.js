// Lullock's fixed numbers: palette, pacing, breath and sound. Nothing here hurries:
// every duration is long, every change is a slow ease, and there is no score or timer anywhere.
export const PALETTE = {
  page: '#0d1122',
  skyTop: '#2e3a66',
  skyBottom: '#4c608f',
  hillFar: '#37496a',
  hillNear: '#27374f',
  pine: '#1b2a45',
  moon: '#f2e8c9',
  moonGlow: 'rgba(242, 232, 201, 0.28)',
  star: '#e8ecff',
  text: '#e9e4d6',
  textSoft: '#b9bdd1',
  accent: '#d8c9a3',
  boardRing: 'rgba(233, 228, 214, 0.35)',
  ghost: 0.22,
  pieceGlow: 'rgba(216, 201, 163, 0.5)',
  dim: 'rgba(5, 7, 18, 1)',
};

export const PIECES = 8;
export const SECTOR = 360 / PIECES;
/** A piece may settle when its rotation is within this many degrees of upright. */
export const SNAP_ROTATION = 22.5;
/** How close to the board's centre a dropped piece's centre must be to count as home. */
export const BOARD_HOME_RADIUS = 0.45;
/** Idle spin of loose pieces, degrees per second (alternating direction per piece). */
export const IDLE_SPIN = 5;
/** Seconds a settling piece takes to drift home and turn upright. */
export const SETTLE_SECONDS = 1.4;
/** Seconds a refused piece takes to drift back to its resting place. */
export const RETURN_SECONDS = 0.9;
/** Seconds a clicked piece takes to turn one step (45 degrees). */
export const TURN_SECONDS = 0.6;
/** Seconds of stillness after the last piece settles before the breathing cue begins. */
export const BREATH_DELAY_SECONDS = 1.6;

/** The breathing cue: 4 seconds in, 6 seconds out, three slow breaths. */
export const BREATH = {
  inhaleSeconds: 4,
  exhaleSeconds: 6,
  breaths: 3,
};

/** Pentatonic notes for the soft chime each settled piece plays, lowest first. */
export const CHIME_NOTES = [392.0, 440.0, 493.88, 587.33, 659.25, 783.99, 880.0, 1046.5];
/** Master volume at the start of a session and at its dimmest, before the mute switch. */
export const VOLUME = { start: 0.42, dimmest: 0.05 };
/** The dim veil's strongest opacity at the end of the puzzle. */
export const DIM_MAX = 0.58;
/** A small "still here" glow so the board never goes unreadably dark. */
export const DIM_FLOOR_LIGHT = 0.12;

export const STEP = 1 / 60;
