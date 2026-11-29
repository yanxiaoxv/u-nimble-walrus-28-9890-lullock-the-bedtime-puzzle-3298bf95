// Everything Lullock paints: the board with its faint ghost of the finished night,
// the wedge pieces on their ring and in the player's hand, the dimming veil, the
// moon that fills as pieces come home, and the breathing cue that closes the session.
import { BREATH, PALETTE, PIECES, SECTOR } from './config.js';
import { starAlphaFor } from './dim.js';
import { breathFullness, breathWords } from './breath.js';
import { STATE_DRAGGING, STATE_SETTLED, STATE_SETTLING } from './pieces.js';

const WORDS = ['none', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight'];

/** Paint one frame of the session onto `ctx` (already scaled for device pixels). */
export function render(ctx, view) {
  const { width, height, board, picture, stars, pieces, dim, screen, breath, settled, time } = view;
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = PALETTE.page;
  ctx.fillRect(0, 0, width, height);

  drawBoard(ctx, view);
  drawLoosePieces(ctx, view);
  drawHeldPiece(ctx, view);
  drawStarsBrightening(ctx, view);
  drawVeil(ctx, view);
  drawRipple(ctx, view);
  if (screen === 'play') drawSidePanel(ctx, view);
  if (screen === 'breath' || screen === 'goodnight') drawBreathScreen(ctx, view);
}

/** The board: ghost picture, ring, and the pieces already home. */
function drawBoard(ctx, view) {
  const { board, picture } = view;
  // A faint moonlit halo so the board reads as a disc even before any piece is home.
  const halo = ctx.createRadialGradient(board.x, board.y, board.radius * 0.5, board.x, board.y, board.radius * 1.25);
  halo.addColorStop(0, 'rgba(120, 140, 200, 0.07)');
  halo.addColorStop(1, 'rgba(120, 140, 200, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(board.x - board.radius * 1.3, board.y - board.radius * 1.3, board.radius * 2.6, board.radius * 2.6);
  ctx.save();
  ctx.beginPath();
  ctx.arc(board.x, board.y, board.radius, 0, Math.PI * 2);
  ctx.clip();
  ctx.globalAlpha = PALETTE.ghost;
  ctx.drawImage(picture.canvas, board.x - board.radius, board.y - board.radius, board.radius * 2, board.radius * 2);
  ctx.globalAlpha = 1;
  for (const piece of view.pieces) {
    if (piece.state === STATE_SETTLED || piece.state === STATE_SETTLING) drawWedge(ctx, piece, view, false);
  }
  ctx.restore();
  ctx.strokeStyle = PALETTE.boardRing;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(board.x, board.y, board.radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(233, 228, 214, 0.07)';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(board.x, board.y, board.radius + 8, 0, Math.PI * 2);
  ctx.stroke();
}

/** One wedge: the piece's slice of the night, turned as the piece is turned. */
function drawWedge(ctx, piece, view, shadow) {
  const { board, picture } = view;
  const radius = board.radius;
  const start = ((piece.homeSector * SECTOR - 90) * Math.PI) / 180;
  const end = (((piece.homeSector + 1) * SECTOR - 90) * Math.PI) / 180;
  ctx.save();
  if (shadow) {
    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 20;
    ctx.shadowOffsetY = 8;
  }
  ctx.translate(piece.x, piece.y);
  ctx.rotate((piece.displayRotation * Math.PI) / 180);
  ctx.scale(piece.scale, piece.scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, start, end);
  ctx.closePath();
  ctx.clip();
  ctx.drawImage(picture.canvas, -radius, -radius, radius * 2, radius * 2);
  ctx.restore();
  ctx.save();
  ctx.translate(piece.x, piece.y);
  ctx.rotate((piece.displayRotation * Math.PI) / 180);
  ctx.scale(piece.scale, piece.scale);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.arc(0, 0, radius, start, end);
  ctx.closePath();
  ctx.strokeStyle = piece.state === STATE_SETTLED ? 'rgba(233, 228, 214, 0.10)' : 'rgba(233, 228, 214, 0.28)';
  ctx.lineWidth = 1.5 / Math.max(piece.scale, 0.3);
  ctx.stroke();
  ctx.restore();
}

/** The pieces still on their ring, with a resting ring and a glow on the selected one. */
function drawLoosePieces(ctx, view) {
  for (const piece of view.pieces) {
    if (piece.state === STATE_SETTLED || piece.state === STATE_SETTLING || piece.state === STATE_DRAGGING) continue;
    const radius = view.board.radius * 0.38 + 10;
    ctx.save();
    ctx.strokeStyle = 'rgba(233, 228, 214, 0.10)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(piece.trayX, piece.trayY, radius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    if (view.selected === piece) {
      ctx.save();
      ctx.strokeStyle = PALETTE.pieceGlow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(piece.x, piece.y, radius + 6, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
    drawWedge(ctx, piece, view, true);
  }
}

/** The piece in the player's hand, drawn last so it floats above the rest. */
function drawHeldPiece(ctx, view) {
  for (const piece of view.pieces) {
    if (piece.state === STATE_DRAGGING) drawWedge(ctx, piece, view, true);
  }
}

/** As the veil falls, the stars come out over the board. */
function drawStarsBrightening(ctx, view) {
  const { board, stars, dim, time } = view;
  ctx.save();
  ctx.beginPath();
  ctx.arc(board.x, board.y, board.radius, 0, Math.PI * 2);
  ctx.clip();
  for (const star of stars) {
    const x = board.x - board.radius + (star.x / view.pictureSize) * board.radius * 2;
    const y = board.y - board.radius + (star.y / view.pictureSize) * board.radius * 2;
    const alpha = Math.max(0, Math.min(1, starAlphaFor(dim, star.twinkle + time * 0.4)));
    ctx.globalAlpha = alpha * 0.85;
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(x, y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 1;
}

/** The dimming veil over the whole scene, plus a vignette that deepens the edges. */
function drawVeil(ctx, view) {
  const { width, height, dim } = view;
  if (dim <= 0.001) return;
  ctx.fillStyle = PALETTE.dim;
  ctx.globalAlpha = dim;
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;
  const vignette = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.35,
    width / 2, height / 2, Math.max(width, height) * 0.75,
  );
  vignette.addColorStop(0, 'rgba(5, 7, 18, 0)');
  vignette.addColorStop(1, `rgba(5, 7, 18, ${dim * 0.55})`);
  ctx.fillStyle = vignette;
  ctx.fillRect(0, 0, width, height);
}

/** A soft ring that blooms from the board each time a piece comes home. */
function drawRipple(ctx, view) {
  const ripple = view.ripple;
  if (ripple === null || ripple.t >= 1.2) return;
  const k = ripple.t / 1.2;
  ctx.save();
  ctx.globalAlpha = (1 - k) * 0.35;
  ctx.strokeStyle = PALETTE.accent;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(view.board.x, view.board.y, view.board.radius * (0.4 + 0.7 * k), 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

/** The quiet panel beside the board: title, the filling moon, one gentle line. */
function drawSidePanel(ctx, view) {
  const { width, board, settled, dim } = view;
  const panelX = board.x + board.radius + 64;
  if (panelX > width - 180) return;
  const alpha = 1 - dim * 0.3;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '500 40px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText('Lullock', panelX, board.y - 130);
  ctx.fillStyle = PALETTE.textSoft;
  ctx.font = 'italic 17px Georgia, "Times New Roman", serif';
  ctx.fillText('a bedtime puzzle', panelX, board.y - 100);

  // The moon fills as pieces come home — progress with no numbers and no score.
  const moonX = panelX + 26;
  const moonY = board.y - 34;
  const moonR = 24;
  ctx.strokeStyle = PALETTE.textSoft;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.clip();
  const fill = settled / PIECES;
  ctx.fillStyle = PALETTE.moon;
  ctx.fillRect(moonX - moonR, moonY + moonR - moonR * 2 * fill, moonR * 2, moonR * 2 * fill);
  ctx.restore();

  const remaining = PIECES - settled;
  ctx.fillStyle = PALETTE.text;
  ctx.font = '19px Georgia, "Times New Roman", serif';
  const line =
    remaining === 0
      ? 'the picture is whole'
      : remaining === 1
        ? 'one piece still dreaming'
        : `${WORDS[remaining]} pieces still dreaming`;
  ctx.fillText(line, panelX + 62, moonY + 7);

  ctx.fillStyle = PALETTE.textSoft;
  ctx.font = '15px Georgia, "Times New Roman", serif';
  ctx.fillText('Drag a piece home.', panelX, board.y + 30);
  ctx.fillText('Click it, or press Q / E, to turn it.', panelX, board.y + 54);
  ctx.fillText('Nothing to win — just wind down.', panelX, board.y + 78);
  ctx.fillText(view.muted ? 'Sound: hushed · press M' : 'Sound: on, gently · press M', panelX, board.y + 116);
  ctx.restore();
}

/** The breathing cue, then goodnight: one slow circle, the words, three small moons. */
function drawBreathScreen(ctx, view) {
  const { width, height, board, breath, screen, dim } = view;
  const centreX = board.x;
  const centreY = board.y;
  ctx.save();
  ctx.fillStyle = PALETTE.dim;
  ctx.globalAlpha = Math.min(0.82, 0.45 + dim * 0.5);
  ctx.fillRect(0, 0, width, height);
  ctx.globalAlpha = 1;

  if (screen === 'breath' && breath !== null) {
    const fullness = breathFullness(breath);
    const radius = board.radius * (0.32 + 0.3 * fullness);
    const glow = ctx.createRadialGradient(centreX, centreY, radius * 0.2, centreX, centreY, radius * 1.4);
    glow.addColorStop(0, 'rgba(242, 232, 201, 0.32)');
    glow.addColorStop(1, 'rgba(242, 232, 201, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(centreX - radius * 1.5, centreY - radius * 1.5, radius * 3, radius * 3);
    ctx.fillStyle = 'rgba(242, 232, 201, 0.26)';
    ctx.beginPath();
    ctx.arc(centreX, centreY, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(233, 228, 214, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(centreX, centreY, radius, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = PALETTE.text;
    ctx.font = '32px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText(breathWords(breath), centreX, centreY + board.radius * 0.62);
    ctx.fillStyle = PALETTE.textSoft;
    ctx.font = 'italic 16px Georgia, "Times New Roman", serif';
    ctx.fillText('slowly, in through the nose, out through the mouth', centreX, centreY + board.radius * 0.62 + 28);

    // Three small moons: finished breaths stay full, the current one fills as it goes.
    for (let i = 0; i < BREATH.breaths; i += 1) {
      const x = centreX + (i - 1) * 44;
      const y = centreY + board.radius * 0.62 + 62;
      ctx.strokeStyle = PALETTE.textSoft;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, y, 9, 0, Math.PI * 2);
      ctx.stroke();
      if (i < breath.breathIndex) {
        ctx.fillStyle = PALETTE.moon;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
      } else if (i === breath.breathIndex) {
        ctx.globalAlpha = 0.25 + 0.75 * fullness;
        ctx.fillStyle = PALETTE.moon;
        ctx.beginPath();
        ctx.arc(x, y, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.globalAlpha = 1;
      }
    }
  } else {
    ctx.fillStyle = PALETTE.text;
    ctx.font = '46px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'center';
    ctx.fillText('Goodnight.', centreX, centreY - 10);
    ctx.fillStyle = PALETTE.textSoft;
    ctx.font = 'italic 18px Georgia, "Times New Roman", serif';
    ctx.fillText('Lullock will keep the dark soft.', centreX, centreY + 32);
    ctx.fillText('Close your eyes when you are ready.', centreX, centreY + 60);
  }
  ctx.restore();
}
