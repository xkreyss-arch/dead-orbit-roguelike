// render-enemies.js — shaded enemy sprites for DEAD ORBIT (v3
// 1280x800 frame: presentation scale 1.45x, stat plates 128-152px): each
// kind keeps its silhouette but gains a gradient body, belly shadow,
// gloss, and character details (eyes with pupils, weapons,
// antennae, rivets), plus the name+HP stat plate that sits left of
// the sprite, clear of the intent pill and the damage badge.

import { LANE_Y } from './state.js';
import {
  FONT, PALETTE, drawGlossHighlight, drawGroundShadow, drawLabel,
  drawShieldBadge, fitFontSize, roundedRectPath, verticalGradient,
  withDropShadow,
} from './render-shared.js';

// --- Enemy sprites --------------------------------------------------------
// Each kind keeps its v1 silhouette (same game, same reads) but gains
// a gradient body, belly shadow, gloss, and character details: eyes
// with pupils, weapons, antennae, rivets.

function drawEnemyEye(ctx, x, y, r, iris = PALETTE.red) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x - r * 0.25, y, r * 0.48, 0, Math.PI * 2);
  ctx.fillStyle = iris;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - r * 0.42, y - r * 0.3, r * 0.18, 0, Math.PI * 2);
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();
}

function shadeBody(ctx, halfHeight, topColor, bottomColor, flash) {
  ctx.fillStyle = flash
    ? '#FFFFFF'
    : verticalGradient(ctx, 0, halfHeight, topColor, bottomColor);
  ctx.fill();
  ctx.stroke();
}

export function drawEnemyShip(ctx, enemy, x, y) {
  const s = enemy.scale * 1.45; // v3 presentation scale-up for the taller frame
  drawGroundShadow(ctx, x, y + 34 * s, 42 * s, 8.5 * s);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 4.2 / s + 0.8;
  ctx.lineJoin = 'round';
  const flash = enemy.flash > 0;
  switch (enemy.kind) {
    case 'scavDrone':
    case 'splitter': {
      ctx.beginPath();
      ctx.moveTo(-36, 0); ctx.lineTo(0, -28); ctx.lineTo(36, 0); ctx.lineTo(0, 28);
      ctx.closePath();
      shadeBody(ctx, 28, '#F5CD6B', '#C08A1E', flash);
      // claw arms + antenna
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(-30, 8); ctx.lineTo(-44, 18);
      ctx.moveTo(-30, -8); ctx.lineTo(-44, -18);
      ctx.moveTo(0, -28); ctx.lineTo(0, -40);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -43, 4.5, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.red;
      ctx.fill();
      ctx.stroke();
      drawEnemyEye(ctx, -4, 0, 10.5);
      if (enemy.kind === 'splitter') {
        ctx.strokeStyle = 'rgba(20,33,61,0.75)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.moveTo(6, -26); ctx.lineTo(0, -8); ctx.lineTo(7, 6); ctx.lineTo(2, 26);
        ctx.stroke();
      }
      drawGlossHighlight(ctx, -12, -14, 15, 5, 0.4);
      break;
    }
    case 'rammer': {
      // battering wedge with horns and a grille of teeth
      ctx.fillStyle = flash ? '#FFFFFF' : verticalGradient(ctx, 0, 26, '#E86A66', '#A82E2B');
      ctx.beginPath();
      ctx.moveTo(-48, 0); ctx.lineTo(4, -26); ctx.lineTo(36, -26);
      ctx.lineTo(36, 26); ctx.lineTo(4, 26);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = PALETTE.mustard;
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-40, dir * 7);
        ctx.lineTo(-58, dir * 20);
        ctx.lineTo(-34, dir * 16);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(20,33,61,0.65)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      for (const gx of [24, 30]) {
        ctx.moveTo(gx, -22); ctx.lineTo(gx, 22);
      }
      ctx.stroke();
      drawEnemyEye(ctx, 8, -2, 10, PALETTE.navy);
      drawGlossHighlight(ctx, -14, -15, 18, 5.5, 0.38);
      break;
    }
    case 'lancer': {
      ctx.beginPath();
      ctx.moveTo(-54, 0); ctx.lineTo(18, -14); ctx.lineTo(40, -28);
      ctx.lineTo(36, 0); ctx.lineTo(40, 28); ctx.lineTo(18, 14);
      ctx.closePath();
      shadeBody(ctx, 28, '#FF9A5C', '#D94F16', flash);
      // lance shaft + shining tip
      ctx.strokeStyle = PALETTE.navy;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(-18, 0); ctx.lineTo(-50, 0);
      ctx.stroke();
      ctx.fillStyle = '#E8EDF2';
      ctx.beginPath();
      ctx.moveTo(-54, -6); ctx.lineTo(-70, 0); ctx.lineTo(-54, 6);
      ctx.closePath();
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.stroke();
      drawEnemyEye(ctx, 14, 0, 8.5, PALETTE.navy);
      drawGlossHighlight(ctx, 2, -12, 16, 5, 0.4);
      break;
    }
    case 'jammer': {
      ctx.beginPath();
      ctx.arc(0, 3, 27, 0, Math.PI * 2);
      shadeBody(ctx, 27, '#A58BD8', '#5B4396', flash);
      // dish + broadcast arcs
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(0, -22); ctx.lineTo(0, -38);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, -44, 11, Math.PI * 0.15, Math.PI * 0.85, true);
      ctx.stroke();
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 3.5;
      for (const r of [16, 23]) {
        ctx.beginPath();
        ctx.arc(0, -44, r, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }
      ctx.strokeStyle = PALETTE.navy;
      drawEnemyEye(ctx, -10, 2, 7.5, PALETTE.violet);
      drawEnemyEye(ctx, 10, 2, 7.5, PALETTE.violet);
      drawGlossHighlight(ctx, -11, -12, 12, 5, 0.42);
      break;
    }
    case 'shieldBarge': {
      ctx.beginPath();
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        const px = Math.cos(a) * 37; const py = Math.sin(a) * 33;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      shadeBody(ctx, 33, '#1BB3C2', '#07525B', flash);
      // rivets + shield emblem + side pods
      ctx.fillStyle = 'rgba(255,255,255,0.75)';
      for (let i = 0; i < 6; i++) {
        const a = (Math.PI / 3) * i + Math.PI / 6;
        ctx.beginPath();
        ctx.arc(Math.cos(a) * 29, Math.sin(a) * 25.5, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.save();
      ctx.scale(1.25, 1.25);
      drawShieldBadge(ctx, 0, 0, '');
      ctx.restore();
      drawGlossHighlight(ctx, -14, -18, 16, 5.5, 0.38);
      break;
    }
    case 'hunterKiller': {
      ctx.beginPath();
      ctx.moveTo(-48, 0); ctx.lineTo(-6, -30); ctx.lineTo(38, -19);
      ctx.lineTo(25, 0); ctx.lineTo(38, 19); ctx.lineTo(-6, 30);
      ctx.closePath();
      shadeBody(ctx, 30, '#3A4A70', '#0D1626', flash);
      ctx.fillStyle = verticalGradient(ctx, 0, 30, '#FF9A5C', '#D94F16');
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(36, dir * 18); ctx.lineTo(56, dir * 32); ctx.lineTo(44, dir * 6);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
      drawEnemyEye(ctx, -18, 0, 9.5);
      drawGlossHighlight(ctx, -8, -16, 18, 5.5, 0.32);
      break;
    }
    case 'mothershipCore': {
      // halo, armoured shell with radial shading, glowing heart
      const halo = ctx.createRadialGradient(0, 0, 30, 0, 0, 58);
      halo.addColorStop(0, 'rgba(255,107,53,0.35)');
      halo.addColorStop(1, 'rgba(255,107,53,0)');
      ctx.fillStyle = halo;
      ctx.beginPath();
      ctx.arc(0, 0, 58, 0, Math.PI * 2);
      ctx.fill();
      const shell = ctx.createRadialGradient(-14, -16, 6, 0, 0, 44);
      shell.addColorStop(0, flash ? '#FFFFFF' : '#4A5E8C');
      shell.addColorStop(0.6, flash ? '#FFFFFF' : '#22345C');
      shell.addColorStop(1, flash ? '#FFFFFF' : '#0D1626');
      ctx.beginPath();
      ctx.arc(0, 0, 42, 0, Math.PI * 2);
      ctx.fillStyle = shell;
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 6;
      ctx.beginPath(); ctx.arc(0, 0, 33, 0.4, Math.PI * 1.5); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 33, Math.PI + 0.4, Math.PI * 2.5); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.35)';
      ctx.lineWidth = 2.5;
      ctx.beginPath(); ctx.arc(0, 0, 26, 0, Math.PI * 2); ctx.stroke();
      const heart = ctx.createRadialGradient(-5, -6, 2, 0, 0, 19);
      heart.addColorStop(0, '#FFB3A7');
      heart.addColorStop(0.5, flash ? '#FFFFFF' : '#E86A66');
      heart.addColorStop(1, flash ? '#FFFFFF' : '#8E1F1F');
      ctx.beginPath();
      ctx.arc(0, 0, 18, 0, Math.PI * 2);
      ctx.fillStyle = heart;
      ctx.fill();
      ctx.strokeStyle = PALETTE.navy;
      ctx.lineWidth = 4;
      ctx.stroke();
      drawGlossHighlight(ctx, -16, -22, 15, 6, 0.45);
      break;
    }
    default:
      ctx.beginPath();
      ctx.arc(0, 0, 28, 0, Math.PI * 2);
      shadeBody(ctx, 28, '#B9BCC2', '#6E7178', flash);
      drawEnemyEye(ctx, -4, 0, 9);
  }
  ctx.restore();
  if (enemy.block > 0) drawShieldBadge(ctx, x + 44 * s, y - 34 * s, enemy.block, 1.3);
}

// Name + HP as one stat plate left of the sprite: bigger, boxed, and
// clear of the intent pill above and the lane below (v1's floating
// name collided with both the pill and the damage number).
export function drawEnemyStatPlate(ctx, enemy, enemyX) {
  const spriteY = LANE_Y[enemy.lane];
  const big = enemy.kind === 'mothershipCore' || enemy.kind === 'hunterKiller';
  const plateW = big ? 152 : 128;
  const plateH = 62;
  const plateX = enemyX - (big ? 308 : 212);
  const plateY = spriteY - plateH / 2;
  withDropShadow(ctx, 8, 3, () => {
    roundedRectPath(ctx, plateX, plateY, plateW, plateH, 13);
    ctx.fillStyle = verticalGradient(ctx, spriteY, plateH / 2, '#FFFCF2', '#F0E4CB');
    ctx.fill();
  });
  roundedRectPath(ctx, plateX, plateY, plateW, plateH, 13);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  ctx.stroke();
  const nameSize = fitFontSize(ctx, enemy.name, plateW - 14, 18);
  drawLabel(ctx, enemy.name, plateX + plateW / 2, plateY + 17, nameSize,
    big ? PALETTE.deepRed : PALETTE.navy);
  // thick HP bar inside the plate
  const barX = plateX + 9;
  const barW = plateW - 18;
  const barY = plateY + 32;
  roundedRectPath(ctx, barX, barY, barW, 21, 10.5);
  ctx.fillStyle = 'rgba(20,33,61,0.16)';
  ctx.fill();
  const frac = Math.max(0, enemy.hp / enemy.maxHp);
  if (frac > 0) {
    roundedRectPath(ctx, barX, barY, Math.max(21, barW * frac), 21, 10.5);
    ctx.fillStyle = frac > 0.35
      ? verticalGradient(ctx, barY + 10, 11, '#E86A66', '#A82E2B')
      : verticalGradient(ctx, barY + 10, 11, '#B03A36', '#6E1414');
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 2.5;
  roundedRectPath(ctx, barX, barY, barW, 21, 10.5);
  ctx.stroke();
  ctx.save();
  ctx.font = `bold 17px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(20,33,61,0.85)';
  const hpText = `${enemy.hp}/${enemy.maxHp}`;
  ctx.strokeText(hpText, plateX + plateW / 2, barY + 11);
  ctx.fillStyle = '#FFFFFF';
  ctx.fillText(hpText, plateX + plateW / 2, barY + 11);
  ctx.restore();
}

