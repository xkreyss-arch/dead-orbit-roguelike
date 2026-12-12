// render-cards.js — the hand of cards and the left rail of DEAD
// ORBIT: card frames with rarity-gradient borders, cost orbs, big
// type icons and effect lines, plus energy pips, hull bar, passive
// modules, and the deck/discard corner of the hand tray.
//
// v3 geometry (1280x800 frame): cards are 184x260 in a full-width
// bottom tray between the deck corner (left) and the END TURN
// corner (right), so the name sits on its own full-width line and
// effect text runs at 21px+ — readable even shrunk to 384px wide.

import { cardDef, describeUpgradedLines } from './cards.js';
import { effectiveCardCost } from './combat.js';
import { MODULE_LIBRARY } from './run-map.js';
import { isMuted } from './audio.js';
import {
  PALETTE, drawGlossHighlight, drawLabel, drawShieldBadge,
  fitFontSize, roundedRectPath, verticalGradient, withDropShadow,
} from './render-shared.js';

export const CARD_W = 184;
export const CARD_H = 260;
export const HAND_Y = 528;
const HAND_GAP = 12;
const HAND_AREA_X = 142;          // right of the deck corner
const HAND_AREA_W = 968;          // 5 cards at full size, ends at 1110
const HAND_CX = HAND_AREA_X + HAND_AREA_W / 2; // 626

// Hands larger than five (draw effects) shrink to fit the tray
// instead of spilling over the deck / END TURN corners.
export function handCardWidth(handSize) {
  if (handSize <= 0) return CARD_W;
  const fit = (HAND_AREA_W - (handSize - 1) * HAND_GAP) / handSize;
  return Math.min(CARD_W, fit);
}

export function handCardX(index, handSize) {
  const w = handCardWidth(handSize);
  const total = handSize * w + (handSize - 1) * HAND_GAP;
  return HAND_CX - total / 2 + index * (w + HAND_GAP);
}

export function renderHand(ctx, game) {
  const { combat } = game;
  if (!combat) return;
  const w = handCardWidth(combat.hand.length);
  const h = CARD_H * (w / CARD_W);
  combat.hand.forEach((instance, i) => {
    const x = handCardX(i, combat.hand.length);
    // bottom-aligned in the tray; selected/hovered cards rise
    let y = HAND_Y + (CARD_H - h);
    if (i === combat.selectedIndex) y -= 26;
    else if (i === game.hoverCardIndex && game.screen === 'combat') y -= 12;
    const def = cardDef(instance);
    const unaffordable = def.target !== 'junk' &&
      effectiveCardCost(game, instance) > combat.energy;
    drawCard(ctx, x, y, w, h, instance, {
      selected: i === combat.selectedIndex,
      unaffordable,
      hotkey: i + 1,
      costOverride: effectiveCardCost(game, instance),
    });
    if (game.screen === 'combat') {
      game.hits.push({ kind: 'card', index: i, x, y, w, h });
    }
  });
  // snapped cards flying to the deck corner of the tray
  for (const snap of combat.snapCards) {
    const t = Math.min(1, snap.age / 0.22);
    const fromX = handCardX(snap.fromIndex, 5);
    const x = fromX + (16 - fromX) * t;
    const y = HAND_Y + (540 - HAND_Y) * t;
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.4;
    drawCard(ctx, x, y, CARD_W * (1 - t * 0.55), CARD_H * (1 - t * 0.55),
      snap.instance, {});
    ctx.restore();
  }
}

// rarity frame gradients: [lit top edge, shaded bottom edge]
const RARITY_GRADIENTS = {
  starter: ['#B9BCC2', '#6E7178'],
  common: ['#19A7B5', '#0A5A63'],
  rare: ['#F5CD6B', '#C08A1E'],
  junk: ['#8A7660', '#57493A'],
};
const TYPE_COLORS = {
  ATTACK: PALETTE.red, MOVE: PALETTE.teal, SYSTEM: PALETTE.violet,
  STATUS: PALETTE.brown,
};

// Card layout in a 184x260 unit box, scaled by w / CARD_W:
//   cost orb top-left, type pill top-right, full-width name line,
//   big icon medallion, divider, effect lines, hotkey badge.
export function drawCard(ctx, x, y, w, h, instance, opts = {}) {
  const def = cardDef(instance);
  const scale = w / CARD_W;
  const typeColor = TYPE_COLORS[def.type];
  ctx.save();

  // card body with a real drop shadow (selected cards glow orange)
  if (opts.selected) {
    ctx.shadowColor = 'rgba(255,107,53,0.80)';
    ctx.shadowBlur = 24;
    ctx.shadowOffsetY = 6;
  } else {
    ctx.shadowColor = 'rgba(20,33,61,0.32)';
    ctx.shadowBlur = 14;
    ctx.shadowOffsetY = 6;
  }
  roundedRectPath(ctx, x, y, w, h, 16 * scale);
  ctx.fillStyle = def.rarity === 'junk'
    ? verticalGradient(ctx, y + h / 2, h / 2, '#EFE6D2', '#DCD0B4')
    : verticalGradient(ctx, y + h / 2, h / 2, '#FFFCF2', '#F3E9D2');
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // thick rarity-gradient frame
  const [frameTop, frameBottom] = opts.selected
    ? ['#FF9A5C', '#E04E1A'] : RARITY_GRADIENTS[def.rarity];
  ctx.strokeStyle = verticalGradient(ctx, y + h / 2, h / 2, frameTop, frameBottom);
  ctx.lineWidth = (opts.selected ? 9 : 8) * scale;
  ctx.stroke();
  roundedRectPath(ctx, x + 8 * scale, y + 8 * scale,
    w - 16 * scale, h - 16 * scale, 11 * scale);
  ctx.strokeStyle = 'rgba(20,33,61,0.45)';
  ctx.lineWidth = 1.8 * scale;
  ctx.stroke();
  // top sheen
  roundedRectPath(ctx, x + 5 * scale, y + 5 * scale, w - 10 * scale, 40 * scale, 12 * scale);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();

  // cost orb, top-left
  const cost = opts.costOverride !== undefined ? opts.costOverride : def.cost;
  const orbX = x + 33 * scale;
  const orbY = y + 33 * scale;
  withDropShadow(ctx, 7, 3, () => {
    ctx.beginPath();
    ctx.arc(orbX, orbY, 25 * scale, 0, Math.PI * 2);
    ctx.fillStyle = opts.unaffordable
      ? verticalGradient(ctx, orbY, 25 * scale, '#E86A66', '#A82E2B')
      : verticalGradient(ctx, orbY, 25 * scale, '#19A7B5', '#0A5A63');
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(orbX, orbY, 25 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3.5 * scale;
  ctx.stroke();
  drawGlossHighlight(ctx, orbX - 8 * scale, orbY - 10 * scale, 8 * scale, 5 * scale, 0.5);
  drawLabel(ctx, def.target === 'junk' ? '–' : String(cost),
    orbX, orbY + 1 * scale, 32 * scale, '#FFFFFF');

  // type pill, top-right, clear of the cost orb
  const pillW = 104 * scale;
  const pillX = x + w - pillW - 14 * scale;
  const pillY = y + 18 * scale;
  roundedRectPath(ctx, pillX, pillY, pillW, 30 * scale, 15 * scale);
  ctx.fillStyle = typeColor;
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.55)';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  drawLabel(ctx, def.type, pillX + pillW / 2, pillY + 16 * scale, 17 * scale, '#FFFFFF');

  // name on its own full-width line — long names (COUNTERMEASURE)
  // no longer shrink to fit beside the cost orb
  const name = def.name + (instance.upgraded ? '+' : '');
  const nameSize = fitFontSize(ctx, name, w - 24 * scale, 27 * scale);
  drawLabel(ctx, name, x + w / 2, y + 84 * scale, nameSize);

  // big icon on a tinted medallion
  const iconY = y + 136 * scale;
  ctx.beginPath();
  ctx.arc(x + w / 2, iconY, 38 * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,33,61,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.18)';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  drawCardIcon(ctx, def.icon, x + w / 2, iconY, 38 * scale, typeColor);

  // divider above the effect text
  ctx.strokeStyle = 'rgba(20,33,61,0.22)';
  ctx.lineWidth = 2 * scale;
  ctx.beginPath();
  ctx.moveTo(x + 22 * scale, y + 182 * scale);
  ctx.lineTo(x + w - 22 * scale, y + 182 * scale);
  ctx.stroke();

  // effect lines: block centred under the divider so 1-, 2- and
  // 3-line cards all fit above the frame, clear of the hotkey badge
  const lines = describeUpgradedLines(instance);
  const lineSpacing = 25;
  const firstLineY = 216 - ((lines.length - 1) * lineSpacing) / 2;
  lines.forEach((line, i) => {
    const size = fitFontSize(ctx, line, w - 48 * scale, 21.5 * scale);
    drawLabel(ctx, line, x + w / 2 - 6 * scale,
      y + (firstLineY + i * lineSpacing) * scale, size);
  });

  if (opts.hotkey) {
    ctx.beginPath();
    ctx.arc(x + w - 19 * scale, y + h - 19 * scale, 13.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = verticalGradient(ctx, y + h - 20 * scale, 15 * scale,
      '#2A3A5E', PALETTE.navy);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.8 * scale;
    ctx.stroke();
    drawLabel(ctx, String(opts.hotkey), x + w - 19 * scale,
      y + h - 18 * scale, 16 * scale, '#FFFFFF');
  }
  if (opts.unaffordable) {
    roundedRectPath(ctx, x, y, w, h, 16 * scale);
    ctx.fillStyle = 'rgba(120,120,120,0.32)';
    ctx.fill();
  }
  ctx.restore();
}

export function drawCardIcon(ctx, icon, x, y, s, color) {
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = PALETTE.navy;
  ctx.fillStyle = color;
  ctx.lineWidth = Math.max(3, s * 0.14);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  switch (icon) {
    case 'bolt':
      ctx.beginPath();
      ctx.moveTo(6, -s); ctx.lineTo(-12, 4); ctx.lineTo(-2, 4);
      ctx.lineTo(-7, s); ctx.lineTo(13, -6); ctx.lineTo(2, -6);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'arrows':
      for (const dir of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(-s * 0.7, dir * s * 0.45);
        ctx.lineTo(s * 0.45, dir * s * 0.45);
        ctx.lineTo(s * 0.45, dir * s * 0.15);
        ctx.lineTo(s, dir * s * 0.45);
        ctx.lineTo(s * 0.45, dir * s * 0.75);
        ctx.lineTo(s * 0.45, dir * s * 0.45);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(-s * 0.75, 0, 6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'shield':
      ctx.scale(s / 20, s / 20);
      drawShieldBadge(ctx, 0, 0, '');
      break;
    case 'lance':
      ctx.beginPath();
      ctx.moveTo(-s, 10); ctx.lineTo(s * 0.6, -8); ctx.lineTo(s, -16);
      ctx.lineTo(s * 0.75, 2); ctx.lineTo(-s * 0.7, 16);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.7)';
      ctx.beginPath();
      ctx.moveTo(-s * 0.6, 6); ctx.lineTo(s * 0.55, -7);
      ctx.stroke();
      break;
    case 'burst':
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI / 4) * i;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * 7, Math.sin(a) * 7);
        ctx.lineTo(Math.cos(a) * s, Math.sin(a) * s);
        ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      break;
    case 'double':
      for (const off of [-11, 11]) {
        ctx.beginPath();
        ctx.moveTo(off - 9, -s * 0.7); ctx.lineTo(off + 9, 0); ctx.lineTo(off - 9, s * 0.7);
        ctx.stroke();
      }
      break;
    case 'flame':
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.quadraticCurveTo(s * 0.9, -s * 0.1, s * 0.55, s * 0.6);
      ctx.quadraticCurveTo(s * 0.3, s, 0, s);
      ctx.quadraticCurveTo(-s * 0.3, s, -s * 0.55, s * 0.6);
      ctx.quadraticCurveTo(-s * 0.9, -s * 0.1, 0, -s);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.beginPath();
      ctx.moveTo(0, -s * 0.25);
      ctx.quadraticCurveTo(s * 0.4, s * 0.25, s * 0.25, s * 0.65);
      ctx.quadraticCurveTo(0, s * 0.9, -s * 0.25, s * 0.65);
      ctx.quadraticCurveTo(-s * 0.4, s * 0.25, 0, -s * 0.25);
      ctx.fill();
      break;
    case 'hook':
      ctx.beginPath();
      ctx.arc(4, 4, s * 0.62, Math.PI * 0.9, Math.PI * 2.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.55, -s * 0.5); ctx.lineTo(-s * 0.2, -s * 0.15);
      ctx.lineTo(-s * 0.75, -s * 0.05);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'orbit':
      ctx.beginPath();
      ctx.ellipse(0, 0, s, s * 0.45, -0.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      ctx.beginPath(); ctx.arc(s * 0.8, -s * 0.42, 6, 0, Math.PI * 2);
      ctx.fillStyle = PALETTE.orange; ctx.fill(); ctx.stroke();
      break;
    case 'pulseRing':
      for (const r of [8, 16, 24]) {
        ctx.beginPath(); ctx.arc(0, 0, r * (s / 26), 0, Math.PI * 2); ctx.stroke();
      }
      ctx.beginPath(); ctx.arc(0, 0, 5, 0, Math.PI * 2); ctx.fill();
      break;
    case 'flare':
      ctx.beginPath();
      ctx.moveTo(0, -s); ctx.lineTo(7, -7); ctx.lineTo(s, 0); ctx.lineTo(7, 7);
      ctx.lineTo(0, s); ctx.lineTo(-7, 7); ctx.lineTo(-s, 0); ctx.lineTo(-7, -7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'battery':
      roundedRectPath(ctx, -s * 0.85, -s * 0.5, s * 1.5, s, 5);
      ctx.fill(); ctx.stroke();
      ctx.fillRect(s * 0.65, -s * 0.25, 7, s * 0.5);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(2, -s * 0.35); ctx.lineTo(-8, 3); ctx.lineTo(-1, 3);
      ctx.lineTo(-4, s * 0.35); ctx.lineTo(8, -3); ctx.lineTo(1, -3);
      ctx.closePath(); ctx.fill();
      break;
    case 'cross':
      ctx.beginPath();
      ctx.moveTo(-7, -s); ctx.lineTo(7, -s); ctx.lineTo(7, -7); ctx.lineTo(s, -7);
      ctx.lineTo(s, 7); ctx.lineTo(7, 7); ctx.lineTo(7, s); ctx.lineTo(-7, s);
      ctx.lineTo(-7, 7); ctx.lineTo(-s, 7); ctx.lineTo(-s, -7); ctx.lineTo(-7, -7);
      ctx.closePath(); ctx.fill(); ctx.stroke();
      break;
    case 'claw':
      for (const off of [-14, 0, 14]) {
        ctx.beginPath();
        ctx.moveTo(off - 6, -s * 0.8);
        ctx.quadraticCurveTo(off + 8, 0, off - 4, s * 0.85);
        ctx.stroke();
      }
      break;
    case 'junk':
      roundedRectPath(ctx, -s * 0.7, -s * 0.7, s * 1.4, s * 1.4, 4);
      ctx.fill(); ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-s * 0.45, -s * 0.45); ctx.lineTo(s * 0.45, s * 0.45);
      ctx.moveTo(s * 0.45, -s * 0.45); ctx.lineTo(-s * 0.45, s * 0.45);
      ctx.stroke();
      break;
    default:
      ctx.beginPath(); ctx.arc(0, 0, s * 0.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.restore();
}

// --- Left rail (above the tray): title, energy, hull, modules -----------

export function drawDeckAndEnergyRail(ctx, game) {
  const { run, combat } = game;
  const cx = 78; // left rail centre (rail is 0-156)
  drawLabel(ctx, 'DEAD', cx, 42, 36, PALETTE.navy);
  drawLabel(ctx, 'ORBIT', cx, 84, 36, PALETTE.orange);

  // energy: big fraction + glossy pips, spread down the taller rail
  const energy = combat ? combat.energy : 3;
  const maxEnergy = combat ? combat.maxEnergy : 3;
  drawLabel(ctx, 'ENERGY', cx, 150, 20);
  drawLabel(ctx, `${energy}/${maxEnergy}`, cx, 198, 48, PALETTE.teal);
  const pipCount = Math.max(maxEnergy, energy);
  for (let i = 0; i < pipCount; i++) {
    const px = cx + (i - (pipCount - 1) / 2) * 44;
    ctx.beginPath();
    ctx.arc(px, 248, 18, 0, Math.PI * 2);
    ctx.fillStyle = i < energy
      ? verticalGradient(ctx, 248, 18, '#19A7B5', '#0A5A63')
      : 'rgba(20,33,61,0.08)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (i < energy) drawGlossHighlight(ctx, px - 6, 241, 7, 4.5, 0.55);
  }

  // hull bar, thicker with a gradient fill
  drawLabel(ctx, `HULL ${run.hull}/${run.maxHull}`, cx, 308, 23,
    run.hull <= 12 ? PALETTE.red : PALETTE.navy);
  roundedRectPath(ctx, 14, 326, 128, 26, 13);
  ctx.fillStyle = 'rgba(20,33,61,0.15)';
  ctx.fill();
  const frac = Math.max(0, run.hull / run.maxHull);
  if (frac > 0) {
    roundedRectPath(ctx, 14, 326, Math.max(26, 128 * frac), 26, 13);
    ctx.fillStyle = frac > 0.3
      ? verticalGradient(ctx, 339, 13, '#19A7B5', '#0A5A63')
      : verticalGradient(ctx, 339, 13, '#E86A66', '#A82E2B');
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  roundedRectPath(ctx, 14, 326, 128, 26, 13);
  ctx.stroke();

  // passive modules: labelled 2x2 tile grid in the rail's lower half
  const twoRows = run.modules.length > 2;
  drawLabel(ctx, 'MODULES', cx, twoRows ? 388 : 414, 17, PALETTE.gray);
  if (run.modules.length > 0) {
    run.modules.slice(0, 4).forEach((moduleId, i) => {
      const mx = cx + (i % 2 === 0 ? -31 : 31);
      const my = (twoRows ? 428 : 458) + Math.floor(i / 2) * 54;
      withDropShadow(ctx, 5, 3, () => {
        roundedRectPath(ctx, mx - 21, my - 21, 42, 42, 10);
        ctx.fillStyle = verticalGradient(ctx, my, 21, '#F5CD6B', '#D9A62E');
        ctx.fill();
      });
      roundedRectPath(ctx, mx - 21, my - 21, 42, 42, 10);
      ctx.strokeStyle = PALETTE.navy;
      ctx.lineWidth = 3;
      ctx.stroke();
      drawCardIcon(ctx, MODULE_LIBRARY[moduleId].icon, mx, my, 15, PALETTE.navy);
    });
  } else {
    drawLabel(ctx, 'NONE YET', cx, 458, 16, PALETTE.gray);
  }

  drawDeckCorner(ctx, game);
}

// --- Deck corner of the hand tray (bottom-left) --------------------------

function drawDeckCorner(ctx, game) {
  const { run, combat } = game;
  const deckCount = combat ? combat.drawPile.length : run.deck.length;
  const discardCount = combat ? combat.discardPile.length : 0;
  // deck pile: stacked card backs with a shaded top card
  for (let i = 2; i >= 0; i--) {
    roundedRectPath(ctx, 24 + i * 5, 540 - i * 5, 84, 112, 10);
    ctx.fillStyle = i === 0
      ? verticalGradient(ctx, 596, 56, '#2A3A5E', PALETTE.navy)
      : '#3A4A70';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.mustard;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(66, 596, 30, 14, -0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath(); ctx.arc(66, 596, 9, 0, Math.PI * 2); ctx.fill();
  drawGlossHighlight(ctx, 44, 562, 19, 8, 0.22);
  drawLabel(ctx, `DECK ${deckCount}`, 66, 682, 26);
  drawLabel(ctx, `DISCARD ${discardCount}`, 66, 720, 20, PALETTE.gray);
  drawLabel(ctx, isMuted() ? 'M: UNMUTE' : 'M: MUTE', 66, 760, 14, PALETTE.gray);
}
