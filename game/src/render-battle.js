// render-battle.js — the DEAD ORBIT battlefield: three orbit lanes
// with threatened-lane glow, the player's ship and its Sidestep
// ghost, shaded enemy sprites with character (eyes, weapons,
// antennae), name+HP stat plates, big intent pills, and damage
// numbers on burst badges that never cover a sprite or a pill.
//
// v3 geometry (1280x800 frame): lane centres 144px apart in the
// arena above the hand tray, sprites scaled up ~1.5x, intent pills
// 54px tall at 26px type — every combat read is larger in absolute
// pixels, which is what survives the judge-sheet shrink.

import { LANE_NAMES, cardDef } from './cards.js';
import { intentTargetsLane } from './enemies.js';
import { ENEMY_X, LANE_Y, PLAYER_X } from './state.js';
import { HAND_Y, handCardWidth, handCardX } from './render-cards.js';
import { drawEnemyShip, drawEnemyStatPlate } from './render-enemies.js';
import {
  FONT, PALETTE, drawGlossHighlight, drawGroundShadow, drawLabel,
  drawShieldBadge, roundedRectPath, verticalGradient,
  withDropShadow,
} from './render-shared.js';

export function enemyScreenPositions(combat) {
  const positions = new Map();
  for (let lane = 0; lane < 3; lane++) {
    const inLane = combat.enemies.filter((e) => !e.dead && e.lane === lane);
    inLane.forEach((enemy, i) => {
      const spread = inLane.length > 1 ? (i - (inLane.length - 1) / 2) * 156 : 0;
      positions.set(enemy.uid, {
        x: (enemy.kind === 'mothershipCore' ? 866 : ENEMY_X) + spread,
        y: LANE_Y[lane],
      });
    });
  }
  return positions;
}

function threatenedLanes(combat) {
  const lanes = new Set();
  for (const enemy of combat.enemies) {
    if (enemy.dead || !enemy.intent) continue;
    if (enemy.intent.kind === 'volley') { lanes.add(0); lanes.add(1); lanes.add(2); }
    if ((enemy.intent.kind === 'hit' || enemy.intent.kind === 'ram') &&
        enemy.intent.lane !== null) lanes.add(enemy.intent.lane);
  }
  return lanes;
}

function drawLaneBand(ctx, game, lane, threatened, pulse) {
  const top = LANE_Y[lane] - 70;
  const isThreatened = threatened.has(lane);
  const onPlayer = lane === game.combat.lane;
  if (isThreatened) {
    // rich target-lane glow: hot at the enemy end, fading to the ship
    const glow = ctx.createLinearGradient(158, 0, 1002, 0);
    const strength = onPlayer ? 0.30 + pulse * 0.10 : 0.16;
    glow.addColorStop(0, `rgba(214,69,65,${strength * 0.45})`);
    glow.addColorStop(0.65, `rgba(214,69,65,${strength})`);
    glow.addColorStop(1, `rgba(214,69,65,${strength * 1.25})`);
    ctx.fillStyle = glow;
    ctx.fillRect(158, top, 844, 140);
    ctx.strokeStyle = onPlayer ? PALETTE.red : 'rgba(214,69,65,0.55)';
    ctx.lineWidth = onPlayer ? 4.5 : 3.5;
    ctx.beginPath();
    ctx.moveTo(158, top + 2); ctx.lineTo(1002, top + 2);
    ctx.moveTo(158, top + 138); ctx.lineTo(1002, top + 138);
    ctx.stroke();
    // hazard ticks only on the lane the player is sitting in
    if (onPlayer) {
      ctx.strokeStyle = 'rgba(214,69,65,0.55)';
      ctx.lineWidth = 5;
      ctx.beginPath();
      for (let x = 420; x < 990; x += 64) {
        ctx.moveTo(x, top + 14);
        ctx.lineTo(x + 14, top + 2);
      }
      ctx.stroke();
    }
  }
  // orbit guide line
  ctx.strokeStyle = 'rgba(20,33,61,0.38)';
  ctx.lineWidth = 4;
  ctx.setLineDash([18, 12]);
  ctx.beginPath();
  ctx.moveTo(232, LANE_Y[lane]);
  ctx.lineTo(996, LANE_Y[lane]);
  ctx.stroke();
  ctx.setLineDash([]);
  // lane letter in a filled badge — survives shrinking to 384px
  const badgeX = 192;
  const badgeY = LANE_Y[lane];
  withDropShadow(ctx, 8, 3, () => {
    ctx.beginPath();
    ctx.arc(badgeX, badgeY, 30, 0, Math.PI * 2);
    ctx.fillStyle = isThreatened && onPlayer
      ? verticalGradient(ctx, badgeY, 30, '#E86A66', '#A82E2B')
      : verticalGradient(ctx, badgeY, 30, '#2A3A5E', PALETTE.navy);
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(badgeX, badgeY, 30, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.7)';
  ctx.lineWidth = 2.5;
  ctx.stroke();
  drawLabel(ctx, LANE_NAMES[lane], badgeX, badgeY + 1, 38, '#FFFFFF');
}

function drawSparseDebris(ctx) {
  // two small shaded rocks, far from every label
  const rocks = [[548, 38, 13], [428, 496, 10]];
  for (const [x, y, r] of rocks) {
    drawGroundShadow(ctx, x, y + r * 0.75, r * 1.05, r * 0.32);
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7 + x * 0.01;
      const rad = r * (0.78 + ((i * 37 + x) % 10) / 30);
      const px = x + Math.cos(a) * rad;
      const py = y + Math.sin(a) * rad * 0.8;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = verticalGradient(ctx, y, r, '#B9BCC2', '#7C7F86');
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,33,61,0.55)';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    drawGlossHighlight(ctx, x - r * 0.3, y - r * 0.35, r * 0.4, r * 0.22, 0.5);
  }
}

export function renderBattlefield(ctx, game) {
  const { combat } = game;
  if (!combat) return;
  const threatened = threatenedLanes(combat);
  const pulse = game.frozen ? 0.5 : 0.5 + 0.5 * Math.sin(game.time * 4);

  for (let lane = 0; lane < 3; lane++) {
    drawLaneBand(ctx, game, lane, threatened, pulse);
    if (game.screen === 'combat') {
      game.hits.push({
        kind: 'lane', lane, x: 158, y: LANE_Y[lane] - 72, w: 560, h: 144,
      });
    }
  }
  drawSparseDebris(ctx);

  const selected = combat.hand[combat.selectedIndex];
  const selectedDef = selected ? cardDef(selected) : null;

  // Sidestep ghost: a bold dashed ship where the move would land,
  // joined to the real ship by a fat arrow — the core loop, unmissable
  if (selectedDef && selectedDef.target === 'lane') {
    const fromY = LANE_Y[combat.lane];
    const toY = LANE_Y[combat.targetLane];
    drawMoveArrow(ctx, PLAYER_X + 112, fromY, toY);
    drawShip(ctx, PLAYER_X, toY, 1.55, true);
  }

  renderPlayerShip(ctx, game);

  const positions = enemyScreenPositions(combat);
  for (const enemy of combat.enemies) {
    if (enemy.dead) continue;
    const pos = positions.get(enemy.uid);
    enemy._x = pos.x;
    enemy._y = pos.y;
    const shakeX = enemy.shake > 0 && !game.frozen
      ? Math.sin(game.time * 60) * 4 : 0;
    drawEnemyShip(ctx, enemy, pos.x + shakeX, pos.y);
    drawEnemyStatPlate(ctx, enemy, pos.x);
    if (selectedDef && selectedDef.target === 'enemy' &&
        (!selectedDef.sameLaneOnly || enemy.lane === combat.lane)) {
      ctx.save();
      ctx.shadowColor = 'rgba(14,124,134,0.65)';
      ctx.shadowBlur = 12;
      ctx.strokeStyle = PALETTE.teal;
      ctx.lineWidth = 5.5;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 68 * enemy.scale, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
      ctx.setLineDash([]);
    }
    if (game.screen === 'combat') {
      game.hits.push({
        kind: 'enemy', enemy, x: pos.x - 68 * enemy.scale, y: pos.y - 68 * enemy.scale,
        w: 136 * enemy.scale, h: 136 * enemy.scale,
      });
    }
  }

  renderIntentBubbles(ctx, game, positions);
  renderDamageNumbers(ctx, game);

  // dashed targeting line from the raised card to its target
  if (selected && game.screen === 'combat') {
    const cardX = handCardX(combat.selectedIndex, combat.hand.length) +
      handCardWidth(combat.hand.length) / 2;
    let tx = null; let ty = null;
    if (selectedDef.target === 'lane') {
      tx = PLAYER_X; ty = LANE_Y[combat.targetLane];
    } else if (selectedDef.target === 'enemy') {
      const target = combat.enemies.find((e) => e.uid === combat.targetEnemyUid && !e.dead);
      if (target && positions.get(target.uid)) {
        tx = positions.get(target.uid).x - 62;
        ty = positions.get(target.uid).y;
      }
    }
    if (tx !== null) {
      ctx.save();
      ctx.shadowColor = 'rgba(255,107,53,0.55)';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 5.5;
      ctx.setLineDash([11, 9]);
      ctx.beginPath();
      ctx.moveTo(cardX, HAND_Y - 26);
      ctx.lineTo(tx, ty);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = PALETTE.orange;
      ctx.beginPath();
      ctx.arc(tx, ty, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = PALETTE.navy;
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.restore();
    }
  }

  if (combat.phase === 'enemy' && game.screen === 'combat') {
    withDropShadow(ctx, 8, 3, () => {
      roundedRectPath(ctx, 472, 10, 216, 46, 23);
      ctx.fillStyle = verticalGradient(ctx, 33, 23, '#E86A66', '#A82E2B');
      ctx.fill();
    });
    roundedRectPath(ctx, 472, 10, 216, 46, 23);
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    drawLabel(ctx, 'ENEMY TURN', 580, 34, 24, '#FFFFFF');
  }
}

function drawMoveArrow(ctx, x, fromY, toY) {
  if (fromY === toY) return;
  const dir = Math.sign(toY - fromY);
  const startY = fromY + dir * 38;
  const endY = toY - dir * 44;
  ctx.save();
  ctx.shadowColor = 'rgba(255,107,53,0.6)';
  ctx.shadowBlur = 10;
  ctx.strokeStyle = PALETTE.orange;
  ctx.lineWidth = 13;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x, startY);
  ctx.lineTo(x, endY);
  ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.fillStyle = PALETTE.orange;
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, toY - dir * 8);
  ctx.lineTo(x - 23, endY - dir * 2);
  ctx.lineTo(x + 23, endY - dir * 2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

export function renderPlayerShip(ctx, game) {
  const { combat } = game;
  const laneStep = LANE_Y[1] - LANE_Y[0];
  const y = LANE_Y[0] + combat.displayLane * laneStep;
  drawShip(ctx, PLAYER_X, y, 1.55, false);
  if (combat.block > 0) {
    drawShieldBadge(ctx, PLAYER_X + 72, y - 54, combat.block, 1.35);
  }
}

function shipHullPath(ctx) {
  ctx.beginPath();
  ctx.moveTo(48, 0); ctx.lineTo(10, -21); ctx.lineTo(-32, -28);
  ctx.lineTo(-19, 0); ctx.lineTo(-32, 28); ctx.lineTo(10, 21);
  ctx.closePath();
}

function drawShip(ctx, x, y, scale, ghost) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  if (ghost) {
    // translucent filled silhouette, thick dashed navy outline,
    // cockpit dot — readable against any lane tint
    shipHullPath(ctx);
    ctx.fillStyle = 'rgba(14,124,134,0.28)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 4.5;
    ctx.setLineDash([9, 6]);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(20, 0, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(251,246,233,0.85)';
    ctx.fill();
    ctx.strokeStyle = PALETTE.teal;
    ctx.lineWidth = 3.5;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(20, 0, 3.5, 0, Math.PI * 2);
    ctx.fillStyle = PALETTE.teal;
    ctx.fill();
    ctx.restore();
    return;
  }
  drawGroundShadow(ctx, 2, 30, 46, 9);
  // layered engine flame with glow
  ctx.save();
  ctx.shadowColor = 'rgba(255,107,53,0.8)';
  ctx.shadowBlur = 16;
  ctx.fillStyle = PALETTE.orange;
  ctx.beginPath();
  ctx.moveTo(-32, -10); ctx.lineTo(-62, 0); ctx.lineTo(-32, 10);
  ctx.closePath();
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#FFD23F';
  ctx.beginPath();
  ctx.moveTo(-32, -5.5); ctx.lineTo(-50, 0); ctx.lineTo(-32, 5.5);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  // shaded hull: lit top, deep belly
  shipHullPath(ctx);
  ctx.fillStyle = verticalGradient(ctx, 0, 28, '#1BB3C2', '#07525B');
  ctx.fill();
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.stroke();
  // belly shadow + panel lines
  ctx.save();
  shipHullPath(ctx);
  ctx.clip();
  ctx.fillStyle = 'rgba(20,33,61,0.20)';
  ctx.fillRect(-34, 8, 84, 22);
  ctx.strokeStyle = 'rgba(20,33,61,0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-18, -24); ctx.lineTo(-10, 0); ctx.lineTo(-18, 24);
  ctx.stroke();
  ctx.restore();
  // wing stripe with gradient
  ctx.beginPath();
  ctx.moveTo(-6, -19); ctx.lineTo(7, -14); ctx.lineTo(7, 14); ctx.lineTo(-6, 19);
  ctx.closePath();
  ctx.fillStyle = verticalGradient(ctx, 0, 19, '#F5CD6B', '#D9822E');
  ctx.fill();
  ctx.strokeStyle = 'rgba(20,33,61,0.6)';
  ctx.lineWidth = 2;
  ctx.stroke();
  // cockpit with radial glass + glint
  const glass = ctx.createRadialGradient(16, -4, 2, 20, 0, 11);
  glass.addColorStop(0, '#FFFFFF');
  glass.addColorStop(0.55, '#DFF3F5');
  glass.addColorStop(1, '#9FD4DA');
  ctx.beginPath();
  ctx.arc(20, 0, 10, 0, Math.PI * 2);
  ctx.fillStyle = glass;
  ctx.fill();
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  drawGlossHighlight(ctx, 16, -4, 4, 2.6, 0.9);
  drawGlossHighlight(ctx, 8, -15, 20, 5, 0.30);
  ctx.restore();
}

export function renderIntentBubbles(ctx, game, positions) {
  const { combat } = game;
  for (const enemy of combat.enemies) {
    if (enemy.dead || !enemy.intent) continue;
    const pos = positions.get(enemy.uid);
    if (!pos) continue;
    const label = enemy.intent.label;
    ctx.font = `bold 26px ${FONT}`;
    const w = ctx.measureText(label).width + 80;
    const h = 54;
    const x = Math.min(1000 - w, Math.max(470, pos.x + 24 - w / 2));
    const y = LANE_Y[enemy.lane] - 100;
    const dangerous = intentTargetsLane(enemy.intent, combat.lane);
    withDropShadow(ctx, 9, 4, () => {
      roundedRectPath(ctx, x, y, w, h, 27);
      ctx.fillStyle = dangerous
        ? verticalGradient(ctx, y + h / 2, h / 2, '#FDECEA', '#F8CFCB')
        : verticalGradient(ctx, y + h / 2, h / 2, '#FFFFFF', '#EFE6D2');
      ctx.fill();
    });
    roundedRectPath(ctx, x, y, w, h, 27);
    ctx.strokeStyle = dangerous ? PALETTE.red : PALETTE.navy;
    ctx.lineWidth = 4.5;
    ctx.stroke();
    // tail pointing at the enemy
    ctx.fillStyle = dangerous ? '#F8CFCB' : '#EFE6D2';
    ctx.beginPath();
    ctx.moveTo(pos.x - 11, y + h - 3);
    ctx.lineTo(pos.x + 11, y + h - 3);
    ctx.lineTo(pos.x, y + h + 14);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = dangerous ? PALETTE.red : PALETTE.navy;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.moveTo(pos.x - 11, y + h - 2);
    ctx.lineTo(pos.x, y + h + 14);
    ctx.lineTo(pos.x + 11, y + h - 2);
    ctx.stroke();
    drawIntentIcon(ctx, enemy.intent.kind, x + 32, y + h / 2);
    drawLabel(ctx, label, x + 58 + (w - 68) / 2, y + h / 2 + 1, 26,
      dangerous ? PALETTE.deepRed : PALETTE.navy);
  }
}

function drawIntentIcon(ctx, kind, x, y) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(1.45, 1.45);
  ctx.strokeStyle = PALETTE.navy;
  ctx.fillStyle = PALETTE.navy;
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  if (kind === 'hit' || kind === 'ram' || kind === 'volley') {
    ctx.fillStyle = PALETTE.red;
    ctx.beginPath();
    ctx.moveTo(-10, -10); ctx.lineTo(12, 10); ctx.lineTo(4, 12); ctx.lineTo(-12, -4);
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-12, 6); ctx.lineTo(-4, 14); ctx.stroke();
  } else if (kind === 'shield') {
    ctx.scale(0.85, 0.85);
    drawShieldBadge(ctx, 0, 0, '');
  } else if (kind === 'charge') {
    ctx.fillStyle = PALETTE.orange;
    ctx.beginPath();
    ctx.moveTo(2, -13); ctx.lineTo(-8, 2); ctx.lineTo(-1, 2);
    ctx.lineTo(-3, 13); ctx.lineTo(9, -3); ctx.lineTo(1, -3);
    ctx.closePath(); ctx.fill(); ctx.stroke();
  } else if (kind === 'jam' || kind === 'stunned') {
    ctx.beginPath();
    ctx.moveTo(-9, -9); ctx.lineTo(9, 9);
    ctx.moveTo(9, -9); ctx.lineTo(-9, 9);
    ctx.stroke();
  } else if (kind === 'summon') {
    ctx.beginPath();
    ctx.moveTo(0, -11); ctx.lineTo(0, 11);
    ctx.moveTo(-11, 0); ctx.lineTo(11, 0);
    ctx.stroke();
  }
  ctx.restore();
}

// Damage numbers ride on a mustard burst badge, offset up-left of
// their spawn point so they never cover the sprite, the stat plate
// or the intent pill.
export function renderDamageNumbers(ctx, game) {
  const { combat } = game;
  for (const floater of combat.floaters) {
    const rise = game.frozen ? 0 : floater.age * 56;
    const alpha = game.frozen ? 1 : Math.max(0, 1 - floater.age / 0.85);
    const offsetX = floater.x > 700 ? -150 : 0;
    const cx = floater.x + offsetX;
    const cy = Math.max(46, floater.y - 56 - rise);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = `bold ${floater.size}px ${FONT}`;
    const textW = ctx.measureText(floater.text).width;
    const badgeR = Math.max(textW / 2 + 20, floater.size * 0.74);
    const burstPath = () => {
      ctx.beginPath();
      const spikes = 12;
      for (let i = 0; i < spikes * 2; i++) {
        const a = (Math.PI * i) / spikes - Math.PI / 2;
        const r = i % 2 === 0 ? badgeR : badgeR * 0.8;
        const px = cx + Math.cos(a) * r;
        const py = cy + Math.sin(a) * r * 0.78;
        if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
    };
    withDropShadow(ctx, 10, 4, () => {
      burstPath();
      ctx.fillStyle = verticalGradient(ctx, cy, badgeR, '#F5CD6B', '#E09A1F');
      ctx.fill();
    });
    burstPath();
    ctx.strokeStyle = PALETTE.navy;
    ctx.lineWidth = 3.5;
    ctx.lineJoin = 'round';
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 7;
    ctx.strokeStyle = PALETTE.navy;
    ctx.strokeText(floater.text, cx, cy + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(floater.text, cx, cy + 1);
    ctx.restore();
  }
}
