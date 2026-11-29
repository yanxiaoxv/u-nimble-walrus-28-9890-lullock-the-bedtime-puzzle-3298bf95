// The screenshot scenes behind ?shot=start|play|breath. Each one plays the real
// rules forward from a fresh night — pieces settle through the same drop logic a
// player uses — so every frame is what a real session looks like at that moment,
// and the same seed always gives the same frame.
import { BREATH, PIECES } from './config.js';
import { settlePieceNow } from './pieces.js';
import { breathTotalSeconds } from './breath.js';

/** Stage the named scene on `world` and return the screen to paint. */
export function stageShot(name, world) {
  if (name === 'breath') {
    for (const piece of world.pieces) settlePieceNow(piece, world.board);
    world.settled = PIECES;
    world.dim = 0.78;
    world.screen = 'breath';
    // Halfway through the second breath: the circle is wide, the words say breathe in.
    world.breath.elapsed = breathTotalSeconds() / BREATH.breaths + BREATH.inhaleSeconds / 2;
    world.breath.breathIndex = 1;
    world.breath.phase = 'in';
    world.breath.phaseElapsed = BREATH.inhaleSeconds / 2;
    return;
  }
  if (name === 'play') {
    // Five pieces home, the scene already dimmed a little, three still dreaming.
    for (let index = 0; index < 5; index += 1) settlePieceNow(world.pieces[index], world.board);
    world.settled = 5;
    world.dim = 0.34;
    world.screen = 'play';
    return;
  }
  // start: a fresh night, the board bright, all eight pieces on their ring.
  world.screen = 'play';
}
