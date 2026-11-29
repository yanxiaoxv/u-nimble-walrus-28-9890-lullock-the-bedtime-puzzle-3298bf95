// Lullock — a bedtime puzzle that dims you to sleep.
//
// Boot and the one loop: the world advances in fixed steps, the renderer paints what
// is there, and the sound follows the dimming. One session is one slow rotating
// puzzle: eight wedges of a single night scene, turned and settled home one at a
// time. As pieces come home the scene dims and the sound quiets, and when the
// picture is whole a short breathing cue closes the session. No score, no timer,
// no fail state, no fast action.
//
// ?seed=N fixes the night. ?shot=start|play|breath (with &seed=N) stages that scene
// instead of running the loop, paints it, and sets window.__shotReady for a screenshot.
import { BREATH_DELAY_SECONDS, PIECES, STEP } from './config.js';
import { createRandom } from './random.js';
import { paintNightScene } from './scene.js';
import { dimFor } from './dim.js';
import {
  SCALE_TRAY,
  STATE_SETTLED,
  createPieces,
  dropPiece,
  layOutTray,
  settledCount,
  updatePiece,
} from './pieces.js';
import { createLullabySound } from './sound.js';
import { BREATH_DONE, breathFullness, createBreath, updateBreath } from './breath.js';
import { createInput } from './input.js';
import { render } from './render.js';
import { stageShot } from './shots.js';

const PICTURE_SIZE = 1024;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
const titleCard = document.getElementById('title');
const beginButton = document.getElementById('begin');
const againButton = document.getElementById('again');
const muteButton = document.getElementById('mute');

const sound = createLullabySound();
const world = {
  screen: 'title',
  pieces: [],
  board: { x: 0, y: 0, radius: 100 },
  picture: null,
  stars: [],
  dim: 0,
  settled: 0,
  selected: null,
  breath: createBreath(),
  breathTimer: 0,
  ripple: null,
  muted: false,
  width: 0,
  height: 0,
  time: 0,
  random: createRandom(seed),
};

function newNight(nextSeed) {
  world.random = createRandom(nextSeed);
  const painted = paintNightScene(PICTURE_SIZE, world.random);
  world.picture = painted;
  world.stars = painted.stars;
  world.pieces = createPieces(world.random);
  world.selected = world.pieces[0];
  world.settled = 0;
  world.dim = 0;
  world.breath = createBreath();
  world.breathTimer = 0;
  world.ripple = null;
  layout();
}

/** Lay the board and the resting ring out for the current window size. */
function layout() {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  world.width = window.innerWidth;
  world.height = window.innerHeight;
  canvas.width = Math.round(world.width * dpr);
  canvas.height = Math.round(world.height * dpr);
  canvas.style.width = `${world.width}px`;
  canvas.style.height = `${world.height}px`;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  world.board.x = Math.round(world.width * 0.4);
  world.board.y = Math.round(world.height * 0.5);
  world.board.radius = Math.round(Math.min(world.width, world.height) * 0.32);
  // The resting ring hugs the board but never runs a piece off the edge of the window.
  const trayWedge = world.board.radius * SCALE_TRAY;
  const ringRoom =
    Math.min(world.board.x, world.width - world.board.x, world.board.y, world.height - world.board.y) -
    trayWedge -
    16;
  const ringRadius = Math.max(world.board.radius * 1.05, Math.min(world.board.radius * 1.35, ringRoom));
  layOutTray(world.pieces, world.board.x, world.board.y, ringRadius);
}

function say(text) {
  status.textContent = text;
}

function paint() {
  render(ctx, {
    width: world.width,
    height: world.height,
    board: world.board,
    picture: world.picture,
    pictureSize: PICTURE_SIZE,
    stars: world.stars,
    pieces: world.pieces,
    dim: world.dim,
    screen: world.screen,
    breath: world.breath,
    settled: world.settled,
    selected: world.selected,
    muted: world.muted,
    ripple: world.ripple,
    time: world.time,
  });
}

function beginSession() {
  titleCard.hidden = true;
  againButton.hidden = true;
  world.screen = 'play';
  sound.begin();
  say('Eight pieces still dreaming. Drag one home.');
}

function beginAgain() {
  newNight(Math.floor(Math.random() * 4294967296));
  beginSession();
}

function onSettled() {
  world.ripple = { t: 0 };
  sound.chime(world.settled - 1);
  const remaining = PIECES - world.settled;
  say(
    remaining === 0
      ? 'The picture is whole. Rest a moment.'
      : remaining === 1
        ? 'One piece still dreaming.'
        : `${remaining} pieces still dreaming.`,
  );
  if (world.settled >= PIECES) world.breathTimer = BREATH_DELAY_SECONDS;
}

function onDrop(piece, result) {
  // A settle is counted by the loop when the piece actually lands; a return just sighs.
  if (result === 'returned') sound.sigh();
}

createInput(canvas, world, {
  onPick() {},
  onTurn() {},
  onDrop,
  onMute() {
    world.muted = sound.toggleMute();
    muteButton.textContent = world.muted ? 'Sound: hushed' : 'Sound: on';
    muteButton.setAttribute('aria-pressed', String(world.muted));
  },
  onBeginAgain: beginAgain,
});

beginButton.addEventListener('click', beginSession);
againButton.addEventListener('click', beginAgain);
muteButton.addEventListener('click', () => {
  world.muted = sound.toggleMute();
  muteButton.textContent = world.muted ? 'Sound: hushed' : 'Sound: on';
  muteButton.setAttribute('aria-pressed', String(world.muted));
});
window.addEventListener('resize', () => {
  layout();
  paint();
});

newNight(seed);

if (shot !== null) {
  // A staged scene for a screenshot: no loop, no title, just the frame.
  stageShot(shot, world);
  titleCard.hidden = true;
  say(
    shot === 'breath'
      ? 'Breathe in.'
      : shot === 'play'
        ? 'Five pieces home, three still dreaming.'
        : 'A fresh night. Eight pieces still dreaming.',
  );
  paint();
  requestAnimationFrame(() => {
    paint();
    window.__shotReady = true;
  });
} else {
  let last = performance.now();
  let soundDim = -1;
  const frame = (now) => {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    world.time += dt;
    for (const piece of world.pieces) updatePiece(piece, dt, world.board);
    // Count a settle when its slow drift actually lands, one chime per piece.
    const landed = settledCount(world.pieces);
    while (world.settled < landed) {
      world.settled += 1;
      onSettled();
    }
    if (world.ripple !== null) {
      world.ripple.t += dt;
      if (world.ripple.t >= 1.2) world.ripple = null;
    }
    const dimTarget = world.screen === 'breath' || world.screen === 'goodnight' ? 0.82 : dimFor(world.settled, PIECES);
    world.dim += (dimTarget - world.dim) * Math.min(1, dt * 0.8);
    if (Math.abs(world.dim - soundDim) > 0.002) {
      soundDim = world.dim;
      sound.setDim(world.dim);
    }
    if (world.breathTimer > 0) {
      world.breathTimer -= dt;
      if (world.breathTimer <= 0) {
        world.screen = 'breath';
        world.breath = createBreath();
        say('Breathe in.');
      }
    }
    if (world.screen === 'breath') {
      updateBreath(world.breath, dt);
      sound.breathSwell(0.04 + breathFullness(world.breath) * 0.09, 1);
      if (world.breath.phase === BREATH_DONE) {
        world.screen = 'goodnight';
        againButton.hidden = false;
        sound.breathSwell(0, 2);
        say('Goodnight.');
      }
    }
    paint();
    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// A small handle for testing and for the screenshot scenes: the state a test reads.
window.__lullock = {
  world,
  begin: beginSession,
  beginAgain,
  settleAll() {
    for (const piece of world.pieces) {
      if (piece.state !== STATE_SETTLED) {
        piece.rotation = 0;
        piece.displayRotation = 0;
        piece.x = world.board.x;
        piece.y = world.board.y;
        dropPiece(piece, world.board);
      }
    }
  },
};
