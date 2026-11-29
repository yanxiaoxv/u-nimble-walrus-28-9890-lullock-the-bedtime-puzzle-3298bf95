// The night picture itself: one original scene, painted procedurally onto an offscreen
// canvas — a crescent moon, stars, rolling hills, pine trees and a sleeping owl on a
// branch. The puzzle cuts this one picture into wedges; nothing here is borrowed art.
import { PALETTE } from './config.js';

/** Paint the night scene into a square canvas of `size` and return it with its stars. */
export function paintNightScene(size, random) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const c = size / 2;
  const r = size / 2;

  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, r, 0, Math.PI * 2);
  ctx.clip();

  const sky = ctx.createLinearGradient(0, 0, 0, size);
  sky.addColorStop(0, PALETTE.skyTop);
  sky.addColorStop(1, PALETTE.skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, size, size);

  // Stars, kept for the renderer's brightening layer as the scene dims.
  const stars = [];
  for (let i = 0; i < 46; i += 1) {
    const angle = random.next() * Math.PI * 2;
    const dist = Math.sqrt(random.next()) * r * 0.94;
    const x = c + Math.cos(angle) * dist;
    const y = c + Math.sin(angle) * dist * 0.82 - r * 0.08;
    const star = { x, y, radius: random.range(0.7, 1.9), twinkle: random.next() * Math.PI * 2 };
    stars.push(star);
    ctx.globalAlpha = random.range(0.35, 0.9);
    ctx.fillStyle = PALETTE.star;
    ctx.beginPath();
    ctx.arc(x, y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Crescent moon, upper left, with a soft halo.
  const moonX = c - r * 0.44;
  const moonY = c - r * 0.46;
  const moonR = r * 0.17;
  const glow = ctx.createRadialGradient(moonX, moonY, moonR * 0.4, moonX, moonY, moonR * 2.6);
  glow.addColorStop(0, PALETTE.moonGlow);
  glow.addColorStop(1, 'rgba(242, 232, 201, 0)');
  ctx.fillStyle = glow;
  ctx.fillRect(moonX - moonR * 3, moonY - moonR * 3, moonR * 6, moonR * 6);
  ctx.fillStyle = PALETTE.moon;
  ctx.beginPath();
  ctx.arc(moonX, moonY, moonR, 0, Math.PI * 2);
  ctx.arc(moonX + moonR * 0.55, moonY - moonR * 0.28, moonR * 0.92, 0, Math.PI * 2);
  ctx.fill('evenodd');

  // Rolling hills, far then near.
  ctx.fillStyle = PALETTE.hillFar;
  ctx.beginPath();
  ctx.moveTo(0, c + r * 0.28);
  ctx.bezierCurveTo(c * 0.55, c - r * 0.08, c * 1.15, c + r * 0.42, size, c + r * 0.18);
  ctx.lineTo(size, size);
  ctx.lineTo(0, size);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = PALETTE.hillNear;
  ctx.beginPath();
  ctx.moveTo(0, c + r * 0.52);
  ctx.bezierCurveTo(c * 0.6, c + r * 0.22, c * 1.25, c + r * 0.62, size, c + r * 0.4);
  ctx.lineTo(size, size);
  ctx.lineTo(0, size);
  ctx.closePath();
  ctx.fill();

  // Pine trees on the near hill.
  drawPine(ctx, c - r * 0.62, c + r * 0.42, r * 0.2);
  drawPine(ctx, c - r * 0.34, c + r * 0.52, r * 0.15);
  drawPine(ctx, c + r * 0.58, c + r * 0.44, r * 0.17);

  // A sleeping owl on a branch, lower right, eyes closed.
  const owlX = c + r * 0.34;
  const owlY = c + r * 0.56;
  ctx.strokeStyle = PALETTE.pine;
  ctx.lineWidth = r * 0.035;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(owlX - r * 0.3, owlY + r * 0.1);
  ctx.quadraticCurveTo(owlX, owlY + r * 0.16, owlX + r * 0.32, owlY + r * 0.06);
  ctx.stroke();
  ctx.fillStyle = PALETTE.pine;
  ctx.beginPath();
  ctx.ellipse(owlX, owlY - r * 0.05, r * 0.085, r * 0.115, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(owlX, owlY - r * 0.16, r * 0.062, 0, Math.PI * 2);
  ctx.fill();
  // Ear tufts.
  ctx.beginPath();
  ctx.moveTo(owlX - r * 0.055, owlY - r * 0.2);
  ctx.lineTo(owlX - r * 0.075, owlY - r * 0.26);
  ctx.lineTo(owlX - r * 0.02, owlY - r * 0.215);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(owlX + r * 0.055, owlY - r * 0.2);
  ctx.lineTo(owlX + r * 0.075, owlY - r * 0.26);
  ctx.lineTo(owlX + r * 0.02, owlY - r * 0.215);
  ctx.closePath();
  ctx.fill();
  // Closed eyes: two soft downward curves.
  ctx.strokeStyle = PALETTE.moon;
  ctx.lineWidth = r * 0.012;
  ctx.beginPath();
  ctx.arc(owlX - r * 0.026, owlY - r * 0.165, r * 0.018, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(owlX + r * 0.026, owlY - r * 0.165, r * 0.018, 0.15 * Math.PI, 0.85 * Math.PI);
  ctx.stroke();

  ctx.restore();
  return { canvas, stars };
}

/** One small pine silhouette: three stacked triangles and a trunk. */
function drawPine(ctx, x, baseY, height) {
  ctx.fillStyle = PALETTE.pine;
  ctx.fillRect(x - height * 0.05, baseY - height * 0.18, height * 0.1, height * 0.2);
  for (let tier = 0; tier < 3; tier += 1) {
    const tierTop = baseY - height * (0.18 + tier * 0.3);
    const tierHalf = height * (0.34 - tier * 0.09);
    ctx.beginPath();
    ctx.moveTo(x, tierTop - height * 0.32);
    ctx.lineTo(x - tierHalf, tierTop);
    ctx.lineTo(x + tierHalf, tierTop);
    ctx.closePath();
    ctx.fill();
  }
}
