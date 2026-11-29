// Mouse and keyboard for the puzzle. A pointer picks a resting piece up, drags it,
// and lets go; a tap without a drag turns it one slow step. Arrow keys nudge the
// selected piece, Q and E turn it, Space tries to settle it, M hushes the sound.
import { SCALE_HELD, SCALE_TRAY, STATE_DRAGGING, STATE_TRAY, dropPiece, pieceAt, turnPiece } from './pieces.js';

/** The smallest drag, in pixels, that counts as a drag rather than a tap. */
const TAP_SLACK = 8;
/** Pixels an arrow key nudges the selected piece. */
const NUDGE = 16;

export function createInput(canvas, world, hooks) {
  let dragged = null;
  let downX = 0;
  let downY = 0;
  let moved = false;
  let grabDX = 0;
  let grabDY = 0;

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  canvas.addEventListener('pointerdown', (event) => {
    if (world.screen !== 'play') return;
    const point = canvasPoint(event);
    const piece = pieceAt(world.pieces, point.x, point.y, world.board.radius * 0.5);
    if (piece === null) return;
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    dragged = piece;
    downX = point.x;
    downY = point.y;
    moved = false;
    grabDX = piece.x - point.x;
    grabDY = piece.y - point.y;
    piece.state = STATE_DRAGGING;
    piece.touched = true;
    piece.tween = null;
    piece.scale = SCALE_HELD;
    world.selected = piece;
    hooks.onPick(piece);
  });

  canvas.addEventListener('pointermove', (event) => {
    if (dragged === null) return;
    const point = canvasPoint(event);
    if (Math.hypot(point.x - downX, point.y - downY) > TAP_SLACK) moved = true;
    dragged.x = point.x + grabDX;
    dragged.y = point.y + grabDY;
  });

  function finishDrag(event) {
    if (dragged === null) return;
    const piece = dragged;
    dragged = null;
    if (!moved) {
      piece.state = STATE_TRAY;
      piece.scale = SCALE_TRAY;
      turnPiece(piece);
      hooks.onTurn(piece);
      return;
    }
    const result = dropPiece(piece, world.board);
    hooks.onDrop(piece, result);
  }

  canvas.addEventListener('pointerup', finishDrag);
  canvas.addEventListener('pointercancel', finishDrag);

  canvas.addEventListener('wheel', (event) => {
    if (dragged === null || world.screen !== 'play') return;
    event.preventDefault();
    turnPiece(dragged);
    hooks.onTurn(dragged);
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    if (key === 'm') {
      hooks.onMute();
      return;
    }
    if (world.screen === 'goodnight' && (key === 'b' || key === 'enter')) {
      hooks.onBeginAgain();
      return;
    }
    if (world.screen !== 'play') return;
    const selected = world.selected;
    if (key === 'q' || key === 'e') {
      if (selected !== null && selected.state === STATE_TRAY) {
        // Q turns one way, E the other; a single step either way still needs the
        // player to watch the picture, which is the whole quiet of the game.
        if (key === 'q') selected.rotation = ((selected.rotation - 45) % 360 + 360) % 360;
        else turnPiece(selected);
        selected.touched = true;
        hooks.onTurn(selected);
      }
      return;
    }
    if (key === ' ' && selected !== null && selected.state === STATE_TRAY) {
      event.preventDefault();
      const result = dropPiece(selected, world.board);
      hooks.onDrop(selected, result);
      return;
    }
    const step = { arrowup: [0, -NUDGE], arrowdown: [0, NUDGE], arrowleft: [-NUDGE, 0], arrowright: [NUDGE, 0] }[key];
    if (step !== undefined && selected !== null && selected.state === STATE_TRAY) {
      event.preventDefault();
      selected.touched = true;
      selected.x = Math.max(0, Math.min(world.width, selected.x + step[0]));
      selected.y = Math.max(0, Math.min(world.height, selected.y + step[1]));
    }
  });

  return {
    /** The piece currently held, if any. */
    held() {
      return dragged;
    },
  };
}
