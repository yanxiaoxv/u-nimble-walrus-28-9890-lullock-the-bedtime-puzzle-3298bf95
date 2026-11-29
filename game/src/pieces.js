// The puzzle itself: eight wedge pieces cut from one night scene. A piece rests on a
// ring around the board, turns slowly until it is first touched, and settles home only
// when it is dropped over its own sector turned upright — otherwise it drifts gently
// back to its resting place. Nothing here can fail; a wrong drop just floats home.
import {
  BOARD_HOME_RADIUS,
  IDLE_SPIN,
  PIECES,
  RETURN_SECONDS,
  SECTOR,
  SETTLE_SECONDS,
  SNAP_ROTATION,
  TURN_SECONDS,
} from './config.js';

export const STATE_TRAY = 'tray';
export const STATE_DRAGGING = 'dragging';
export const STATE_SETTLING = 'settling';
export const STATE_SETTLED = 'settled';
export const STATE_RETURNING = 'returning';

/** Resting scale of a piece on the ring, and the scale it grows to while held. */
export const SCALE_TRAY = 0.38;
export const SCALE_HELD = 0.55;
export const SCALE_HOME = 1;

/** Make the eight pieces: each one starts turned by a random whole step, never upright. */
export function createPieces(random) {
  const pieces = [];
  for (let index = 0; index < PIECES; index += 1) {
    const steps = 1 + random.int(0, PIECES - 2);
    pieces.push({
      index,
      homeSector: index,
      rotation: steps * SECTOR,
      displayRotation: steps * SECTOR,
      state: STATE_TRAY,
      x: 0,
      y: 0,
      trayX: 0,
      trayY: 0,
      scale: SCALE_TRAY,
      spinDirection: index % 2 === 0 ? 1 : -1,
      touched: false,
      tween: null,
      selected: index === 0,
    });
  }
  return pieces;
}

/** Place the pieces on their resting ring around the board. */
export function layOutTray(pieces, boardX, boardY, ringRadius) {
  for (const piece of pieces) {
    const angle = (-90 + piece.index * SECTOR) * (Math.PI / 180);
    piece.trayX = boardX + Math.cos(angle) * ringRadius;
    piece.trayY = boardY + Math.sin(angle) * ringRadius;
    if (piece.state === STATE_TRAY) {
      piece.x = piece.trayX;
      piece.y = piece.trayY;
    }
  }
}

/** The centre angle of a piece's home sector, in degrees (0 is east, clockwise). */
export function homeAngle(piece) {
  return piece.homeSector * SECTOR + SECTOR / 2;
}

/** Shortest signed difference between two angles, in degrees. */
export function angleDifference(a, b) {
  let d = (a - b) % 360;
  if (d > 180) d -= 360;
  if (d < -180) d += 360;
  return d;
}

/** How far a piece's turn is from upright, in degrees. */
export function rotationError(piece) {
  return Math.abs(angleDifference(piece.rotation, 0));
}

/** Start a slow tween of a piece's place and size (its turn eases separately). */
export function startTween(piece, to, seconds, onDone) {
  piece.tween = {
    t: 0,
    duration: seconds,
    fromX: piece.x,
    fromY: piece.y,
    fromScale: piece.scale,
    toX: to.x,
    toY: to.y,
    toScale: to.scale,
    onDone: onDone ?? null,
  };
}

/** Advance one piece: idle spin, the slow easing of its turn, and place/size tweens. */
export function updatePiece(piece, dt, board) {
  if (piece.state === STATE_TRAY && !piece.touched) {
    piece.rotation = (piece.rotation + piece.spinDirection * IDLE_SPIN * dt + 360) % 360;
    piece.displayRotation = piece.rotation;
  } else {
    // The shown turn eases toward the intended turn the short way round, unhurried.
    const diff = angleDifference(piece.rotation, piece.displayRotation);
    const step = (SECTOR / TURN_SECONDS) * dt;
    if (Math.abs(diff) <= step) piece.displayRotation = piece.rotation;
    else piece.displayRotation += Math.sign(diff) * step;
  }
  const tween = piece.tween;
  if (tween === null) return;
  tween.t += dt / tween.duration;
  const k = Math.min(1, tween.t);
  const eased = k * k * (3 - 2 * k);
  piece.x = tween.fromX + (tween.toX - tween.fromX) * eased;
  piece.y = tween.fromY + (tween.toY - tween.fromY) * eased;
  piece.scale = tween.fromScale + (tween.toScale - tween.fromScale) * eased;
  if (k >= 1) {
    piece.tween = null;
    if (piece.state === STATE_SETTLING) {
      piece.state = STATE_SETTLED;
      piece.x = board.x;
      piece.y = board.y;
      piece.scale = SCALE_HOME;
    } else if (piece.state === STATE_RETURNING) {
      piece.state = STATE_TRAY;
      piece.x = piece.trayX;
      piece.y = piece.trayY;
      piece.scale = SCALE_TRAY;
    }
    if (tween.onDone !== null) tween.onDone(piece);
  }
}

/** Turn a loose piece one step (45 degrees); the shown turn follows slowly. */
export function turnPiece(piece) {
  if (piece.state !== STATE_TRAY && piece.state !== STATE_DRAGGING) return false;
  piece.touched = true;
  piece.rotation = ((piece.rotation + SECTOR) % 360 + 360) % 360;
  return true;
}

/** Try to settle a dropped piece; returns 'settled' or 'returned'. The wedge is drawn
 * around the piece's own centre in its home sector, so a piece settles when its centre
 * is near the board's centre and it is turned upright — the sector then lands itself. */
export function dropPiece(piece, board) {
  const dx = piece.x - board.x;
  const dy = piece.y - board.y;
  const distance = Math.hypot(dx, dy);
  const overBoard = distance < board.radius * BOARD_HOME_RADIUS;
  const upright = rotationError(piece) <= SNAP_ROTATION;
  if (overBoard && upright) {
    piece.state = STATE_SETTLING;
    piece.rotation = 0;
    startTween(piece, { x: board.x, y: board.y, scale: SCALE_HOME }, SETTLE_SECONDS);
    return 'settled';
  }
  piece.state = STATE_RETURNING;
  startTween(piece, { x: piece.trayX, y: piece.trayY, scale: SCALE_TRAY }, RETURN_SECONDS);
  return 'returned';
}

/** Settle a piece at once, for the screenshot scenes: no drag, no waiting. */
export function settlePieceNow(piece, board) {
  piece.state = STATE_SETTLED;
  piece.tween = null;
  piece.rotation = 0;
  piece.displayRotation = 0;
  piece.x = board.x;
  piece.y = board.y;
  piece.scale = SCALE_HOME;
  piece.touched = true;
}

/** How many pieces are home. */
export function settledCount(pieces) {
  let count = 0;
  for (const piece of pieces) if (piece.state === STATE_SETTLED) count += 1;
  return count;
}

/** The resting piece nearest a point, within `reach`, or null. */
export function pieceAt(pieces, x, y, reach) {
  let best = null;
  let bestDistance = reach;
  for (const piece of pieces) {
    if (piece.state !== STATE_TRAY) continue;
    const distance = Math.hypot(piece.x - x, piece.y - y);
    if (distance < bestDistance) {
      best = piece;
      bestDistance = distance;
    }
  }
  return best;
}
