// render-cards.js — the hand of cards and the left rail of DEAD
// ORBIT: card frames with rarity-gradient borders, cost orbs, big
// type icons and effect lines, plus the deck pile, energy pips,
// hull bar, passive modules and credits. v2 presentation: larger
// card text, thicker gradient frames, drop shadows and a tinted
// icon medallion so a card reads at a glance, even shrunk.

import { cardDef, describeUpgradedLines } from './cards.js';
import { effectiveCardCost } from './combat.js';
import { MODULE_LIBRARY } from './run-map.js';
import { isMuted } from './audio.js';
import {
  PALETTE, drawGlossHighlight, drawLabel, drawShieldBadge,
  fitFontSize, roundedRectPath, verticalGradient, withDropShadow,
} from './render-shared.js';

export const CARD_W = 152;
export const CARD_H = 168;
export const HAND_Y = 304;

export function handCardX(index, handSize) {
  const total = handSize * CARD_W + (handSize - 1) * 12;
  return 575 - total / 2 + index * (CARD_W + 12);
}

export function renderHand(ctx, game) {
  const { combat } = game;
  if (!combat) return;
  combat.hand.forEach((instance, i) => {
    const x = handCardX(i, combat.hand.length);
    let y = HAND_Y;
    if (i === combat.selectedIndex) y -= 22;
    else if (i === game.hoverCardIndex && game.screen === 'combat') y -= 10;
    const def = cardDef(instance);
    const unaffordable = def.target !== 'junk' &&
      effectiveCardCost(game, instance) > combat.energy;
    drawCard(ctx, x, y, CARD_W, CARD_H, instance, {
      selected: i === combat.selectedIndex,
      unaffordable,
      hotkey: i + 1,
      costOverride: effectiveCardCost(game, instance),
    });
    if (game.screen === 'combat') {
      game.hits.push({ kind: 'card', index: i, x, y, w: CARD_W, h: CARD_H });
    }
  });
  // snapped cards flying to the discard pile
  for (const snap of combat.snapCards) {
    const t = Math.min(1, snap.age / 0.22);
    const fromX = handCardX(snap.fromIndex, 5);
    const x = fromX + (8 - fromX) * t;
    const y = HAND_Y + (150 - HAND_Y) * t;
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

export function drawCard(ctx, x, y, w, h, instance, opts = {}) {
  const def = cardDef(instance);
  const scale = w / CARD_W;
  const typeColor = TYPE_COLORS[def.type];
  ctx.save();

  // card body with a real drop shadow (selected cards glow orange)
  if (opts.selected) {
    ctx.shadowColor = 'rgba(255,107,53,0.80)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 6;
  } else {
    ctx.shadowColor = 'rgba(20,33,61,0.32)';
    ctx.shadowBlur = 13;
    ctx.shadowOffsetY = 6;
  }
  roundedRectPath(ctx, x, y, w, h, 13 * scale);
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
  ctx.lineWidth = (opts.selected ? 8 : 7) * scale;
  ctx.stroke();
  roundedRectPath(ctx, x + 7 * scale, y + 7 * scale,
    w - 14 * scale, h - 14 * scale, 9 * scale);
  ctx.strokeStyle = 'rgba(20,33,61,0.45)';
  ctx.lineWidth = 1.8 * scale;
  ctx.stroke();
  // top sheen
  roundedRectPath(ctx, x + 4 * scale, y + 4 * scale, w - 8 * scale, 34 * scale, 10 * scale);
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.fill();

  // cost orb
  const cost = opts.costOverride !== undefined ? opts.costOverride : def.cost;
  const orbX = x + 26 * scale;
  const orbY = y + 26 * scale;
  withDropShadow(ctx, 7, 3, () => {
    ctx.beginPath();
    ctx.arc(orbX, orbY, 21 * scale, 0, Math.PI * 2);
    ctx.fillStyle = opts.unaffordable
      ? verticalGradient(ctx, orbY, 21 * scale, '#E86A66', '#A82E2B')
      : verticalGradient(ctx, orbY, 21 * scale, '#19A7B5', '#0A5A63');
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(orbX, orbY, 21 * scale, 0, Math.PI * 2);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3.5 * scale;
  ctx.stroke();
  drawGlossHighlight(ctx, orbX - 7 * scale, orbY - 8 * scale, 7 * scale, 4.5 * scale, 0.5);
  drawLabel(ctx, def.target === 'junk' ? '–' : String(cost),
    orbX, orbY + 1 * scale, 27 * scale, '#FFFFFF');

  // name + type pill (bigger than v1 for the 384px shrink test)
  const name = def.name + (instance.upgraded ? '+' : '');
  const nameSize = fitFontSize(ctx, name, w - 76 * scale, 22 * scale);
  drawLabel(ctx, name, x + w / 2 + 20 * scale, y + 24 * scale, nameSize);
  const pillW = 92 * scale;
  roundedRectPath(ctx, x + w / 2 - pillW / 2, y + 40 * scale, pillW, 24 * scale, 12 * scale);
  ctx.fillStyle = verticalGradient(ctx, y + 52 * scale, 12 * scale,
    typeColor, typeColor);
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.55)';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  drawLabel(ctx, def.type, x + w / 2, y + 53 * scale, 15 * scale, '#FFFFFF');

  // big icon on a tinted medallion
  const iconY = y + 84 * scale;
  ctx.beginPath();
  ctx.arc(x + w / 2, iconY, 26 * scale, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(20,33,61,0.07)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.18)';
  ctx.lineWidth = 2 * scale;
  ctx.stroke();
  drawCardIcon(ctx, def.icon, x + w / 2, iconY, 27 * scale, typeColor);

  // effect lines: block is centred in the lower card so 1-, 2- and
  // 3-line cards all fit above the frame, clear of the hotkey badge
  const lines = describeUpgradedLines(instance);
  const lineSpacing = lines.length >= 3 ? 18.5 : 21;
  const firstLineY = 134 - ((lines.length - 1) * lineSpacing) / 2;
  lines.forEach((line, i) => {
    const size = fitFontSize(ctx, line, w - 44 * scale, 18.5 * scale);
    drawLabel(ctx, line, x + w / 2 - 6 * scale,
      y + (firstLineY + i * lineSpacing) * scale, size);
  });

  if (opts.hotkey) {
    ctx.beginPath();
    ctx.arc(x + w - 17 * scale, y + h - 17 * scale, 12.5 * scale, 0, Math.PI * 2);
    ctx.fillStyle = verticalGradient(ctx, y + h - 18 * scale, 14 * scale,
      '#2A3A5E', PALETTE.navy);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.65)';
    ctx.lineWidth = 1.8 * scale;
    ctx.stroke();
    drawLabel(ctx, String(opts.hotkey), x + w - 17 * scale,
      y + h - 16 * scale, 15 * scale, '#FFFFFF');
  }
  if (opts.unaffordable) {
    roundedRectPath(ctx, x, y, w, h, 13 * scale);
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

// --- Left rail: deck, discard, energy, hull, modules --------------------

export function drawDeckAndEnergyRail(ctx, game) {
  const { run, combat } = game;
  drawLabel(ctx, 'DEAD', 75, 25, 29, PALETTE.navy);
  drawLabel(ctx, 'ORBIT', 75, 55, 29, PALETTE.orange);

  const deckCount = combat ? combat.drawPile.length : run.deck.length;
  const discardCount = combat ? combat.discardPile.length : 0;
  // deck pile: stacked card backs with a shaded top card
  for (let i = 2; i >= 0; i--) {
    roundedRectPath(ctx, 38 + i * 4, 78 - i * 4, 68, 86, 8);
    ctx.fillStyle = i === 0
      ? verticalGradient(ctx, 121, 43, '#2A3A5E', PALETTE.navy)
      : '#3A4A70';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.strokeStyle = PALETTE.mustard;
  ctx.lineWidth = 3.5;
  ctx.beginPath();
  ctx.ellipse(72, 121, 25, 11.5, -0.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath(); ctx.arc(72, 121, 7.5, 0, Math.PI * 2); ctx.fill();
  drawGlossHighlight(ctx, 52, 92, 16, 7, 0.22);
  drawLabel(ctx, `DECK ${deckCount}`, 75, 183, 23);
  drawLabel(ctx, `DISCARD ${discardCount}`, 75, 208, 17, PALETTE.gray);

  // energy: big fraction + glossy pips
  const energy = combat ? combat.energy : 3;
  const maxEnergy = combat ? combat.maxEnergy : 3;
  drawLabel(ctx, 'ENERGY', 75, 238, 18);
  drawLabel(ctx, `${energy}/${maxEnergy}`, 75, 269, 38, PALETTE.teal);
  const pipCount = Math.max(maxEnergy, energy);
  for (let i = 0; i < pipCount; i++) {
    const px = 75 + (i - (pipCount - 1) / 2) * 37;
    ctx.beginPath();
    ctx.arc(px, 303, 15, 0, Math.PI * 2);
    ctx.fillStyle = i < energy
      ? verticalGradient(ctx, 303, 15, '#19A7B5', '#0A5A63')
      : 'rgba(20,33,61,0.08)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 3;
    ctx.stroke();
    if (i < energy) drawGlossHighlight(ctx, px - 5, 297, 6, 4, 0.55);
  }

  // hull bar, thicker with a gradient fill
  drawLabel(ctx, `HULL ${run.hull}/${run.maxHull}`, 75, 338, 20,
    run.hull <= 12 ? PALETTE.red : PALETTE.navy);
  roundedRectPath(ctx, 15, 352, 120, 20, 10);
  ctx.fillStyle = 'rgba(20,33,61,0.15)';
  ctx.fill();
  const frac = Math.max(0, run.hull / run.maxHull);
  if (frac > 0) {
    roundedRectPath(ctx, 15, 352, Math.max(20, 120 * frac), 20, 10);
    ctx.fillStyle = frac > 0.3
      ? verticalGradient(ctx, 362, 10, '#19A7B5', '#0A5A63')
      : verticalGradient(ctx, 362, 10, '#E86A66', '#A82E2B');
    ctx.fill();
  }
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  roundedRectPath(ctx, 15, 352, 120, 20, 10);
  ctx.stroke();

  // passive modules
  if (run.modules.length > 0) {
    run.modules.slice(0, 4).forEach((moduleId, i) => {
      const mx = 33 + i * 37;
      withDropShadow(ctx, 5, 3, () => {
        roundedRectPath(ctx, mx - 16, 383, 32, 32, 8);
        ctx.fillStyle = verticalGradient(ctx, 399, 16, '#F5CD6B', '#D9A62E');
        ctx.fill();
      });
      roundedRectPath(ctx, mx - 16, 383, 32, 32, 8);
      ctx.strokeStyle = PALETTE.navy;
      ctx.lineWidth = 3;
      ctx.stroke();
      drawCardIcon(ctx, MODULE_LIBRARY[moduleId].icon, mx, 399, 12, PALETTE.navy);
    });
  } else {
    drawLabel(ctx, 'NO MODULES', 75, 399, 14, PALETTE.gray);
  }

  // credits + mute hint
  ctx.beginPath();
  ctx.arc(42, 435, 12, 0, Math.PI * 2);
  ctx.fillStyle = verticalGradient(ctx, 435, 12, '#F5CD6B', '#D9A62E');
  ctx.fill();
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  ctx.stroke();
  drawGlossHighlight(ctx, 38, 430, 5, 3.5, 0.6);
  drawLabel(ctx, String(run.credits), 61, 436, 23, PALETTE.navy, 'left');
  drawLabel(ctx, isMuted() ? 'M: UNMUTE' : 'M: MUTE', 75, 463, 13, PALETTE.gray);
}
