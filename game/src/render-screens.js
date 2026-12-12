// render-screens.js — every non-battlefield surface of DEAD ORBIT:
// the right-rail run map (FINAL CORE label clear of its node), the
// big room-choice map, reward, shop, repair, event, win/lose, help
// and toast. Room screens paint an opaque chart panel over the
// battlefield so no ghost HUD bleeds through (the v1 map overlap).

import { MODULE_LIBRARY } from './run-map.js';
import { drawCard, drawCardIcon } from './render-cards.js';
import {
  FONT, PALETTE, drawGlossHighlight, drawLabel, roundedRectPath,
  verticalGradient, withDropShadow,
} from './render-shared.js';

const NODE_GRADIENTS = {
  start: ['#19A7B5', '#0A5A63'], fight: ['#E86A66', '#A82E2B'],
  elite: ['#B03A36', '#6E1414'], repair: ['#19A7B5', '#0A5A63'],
  shop: ['#F5CD6B', '#C08A1E'], event: ['#A58BD8', '#5B4396'],
  final: ['#E86A66', '#8E1F1F'],
};

function drawNodeIcon(ctx, node, x, y, r, state) {
  withDropShadow(ctx, 6, 3, () => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    if (state === 'done') ctx.fillStyle = 'rgba(20,33,61,0.28)';
    else if (state === 'future') {
      ctx.fillStyle = verticalGradient(ctx, y, r, '#FBF6E9', '#E4DCC4');
    } else {
      const [top, bottom] = NODE_GRADIENTS[node.type];
      ctx.fillStyle = verticalGradient(ctx, y, r, top, bottom);
    }
    ctx.fill();
  });
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.strokeStyle = state === 'reachable' ? PALETTE.teal : PALETTE.navy;
  ctx.lineWidth = state === 'reachable' || state === 'current' ? 5 : 3.5;
  ctx.stroke();
  if (state !== 'done' && state !== 'future') {
    drawGlossHighlight(ctx, x - r * 0.35, y - r * 0.45, r * 0.42, r * 0.24, 0.45);
  }
  const glyph = {
    start: 'S', fight: 'X', elite: '!', repair: '+', shop: '$',
    event: '?', final: '◎',
  }[node.type];
  drawLabel(ctx, state === 'done' ? '✓' : glyph, x, y + 1, r * 1.1,
    state === 'future' ? PALETTE.gray : '#FFFFFF');
}

function nodeState(run, node, reachableIds) {
  if (node.id === run.currentNodeId) return 'current';
  if (run.visitedNodeIds.includes(node.id)) return 'done';
  if (reachableIds.has(node.id)) return 'reachable';
  return 'future';
}

// --- Right rail: run map + action button ---------------------------------

function mapNodeRailPosition(node) {
  const y = 364 - node.layer * 44;
  if (node.layer === 0 || node.layer === 7) return { x: 1140, y };
  return { x: node.slot === 0 ? 1092 : 1188, y };
}

export function renderRunMapRail(ctx, game) {
  const { run } = game;
  drawLabel(ctx, 'MAP', 1016, 22, 19, PALETTE.navy, 'left');
  const currentLayer =
    run.mapNodes.find((m) => m.id === run.currentNodeId)?.layer ?? 0;
  const reachable = new Set(
    run.mapNodes.filter((n) => n.layer === currentLayer + 1).map((n) => n.id));
  // connecting routes
  ctx.lineWidth = 3.5;
  for (const node of run.mapNodes) {
    if (node.layer === 7) continue;
    const from = mapNodeRailPosition(node);
    for (const next of run.mapNodes.filter((n) => n.layer === node.layer + 1)) {
      const to = mapNodeRailPosition(next);
      ctx.strokeStyle = 'rgba(20,33,61,0.42)';
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  }
  for (const node of run.mapNodes) {
    const pos = mapNodeRailPosition(node);
    const state = nodeState(run, node,
      game.screen === 'map' ? reachable : new Set());
    if (state === 'current') {
      const ringR = 24 + (game.frozen ? 0 : Math.sin(game.time * 5) * 3);
      ctx.save();
      ctx.shadowColor = 'rgba(255,107,53,0.7)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 4.5;
      ctx.stroke();
      ctx.restore();
    }
    drawNodeIcon(ctx, node, pos.x, pos.y, node.type === 'final' ? 21 : 16.5, state);
    if (node.type === 'final') {
      // label sits wholly above the node, clear of every icon
      drawLabel(ctx, 'FINAL CORE', pos.x, 20, 20, PALETTE.red);
    } else if (node.layer > 0 && node.slot === 0) {
      drawLabel(ctx, node.label, pos.x - 23, pos.y + 1, 14.5,
        state === 'future' ? PALETTE.gray : PALETTE.navy, 'right');
    } else if (node.layer > 0) {
      drawLabel(ctx, node.label, pos.x + 23, pos.y + 1, 14.5,
        state === 'future' ? PALETTE.gray : PALETTE.navy, 'left');
    }
  }
}

export function drawBigButton(ctx, game, hit, label, fill, labelColor = '#FFFFFF', size = 24) {
  const gradients = {
    [PALETTE.orange]: ['#FF9A5C', '#E04E1A'],
    [PALETTE.teal]: ['#19A7B5', '#0A5A63'],
    [PALETTE.gray]: ['#B9BCC2', '#7C7F86'],
    [PALETTE.red]: ['#E86A66', '#A82E2B'],
  };
  withDropShadow(ctx, 10, 4, () => {
    roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 13);
    const pair = gradients[fill];
    ctx.fillStyle = pair
      ? verticalGradient(ctx, hit.y + hit.h / 2, hit.h / 2, pair[0], pair[1])
      : fill;
    ctx.fill();
  });
  roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 13);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 4;
  ctx.stroke();
  roundedRectPath(ctx, hit.x + 4, hit.y + 4, hit.w - 8, hit.h * 0.42, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  drawLabel(ctx, label, hit.x + hit.w / 2, hit.y + hit.h / 2 + 1, size, labelColor);
  game.hits.push(hit);
}

export function drawRunMapRail(ctx, game) {
  renderRunMapRail(ctx, game);
  const hit = { kind: 'endTurn', x: 1016, y: 408, w: 248, h: 58 };
  if (game.screen === 'combat') {
    const active = game.combat.phase === 'player';
    drawBigButton(ctx, game, hit, 'END TURN >',
      active ? PALETTE.orange : PALETTE.gray);
  } else if (game.screen === 'shop' || game.screen === 'repair' ||
             game.screen === 'event') {
    drawBigButton(ctx, game, { ...hit, kind: 'leave' }, 'LEAVE >', PALETTE.teal);
  } else if (game.screen === 'map') {
    drawBigButton(ctx, game, { ...hit, kind: 'none' }, 'CHOOSE A ROOM',
      PALETTE.teal, '#FFFFFF', 21);
  } else if (game.screen === 'reward') {
    drawBigButton(ctx, game, { ...hit, kind: 'none' }, 'REWARD',
      PALETTE.teal, '#FFFFFF', 21);
  } else {
    drawBigButton(ctx, game, { ...hit, kind: 'newRun' }, 'NEW RUN >', PALETTE.orange);
  }
}

// --- Room screens ----------------------------------------------------------
// Opaque chart panel: gradient paper, dot grid, inner frame. Nothing
// from the battlefield shows through, so labels never overlap ghosts.

function coverCenterPanel(ctx) {
  const panel = ctx.createLinearGradient(0, 0, 0, 480);
  panel.addColorStop(0, '#FAF2DE');
  panel.addColorStop(1, '#EFE2C6');
  ctx.fillStyle = panel;
  ctx.fillRect(152, 0, 846, 480);
  const wash = ctx.createRadialGradient(575, 150, 0, 575, 150, 460);
  wash.addColorStop(0, 'rgba(14,124,134,0.10)');
  wash.addColorStop(1, 'rgba(14,124,134,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(152, 0, 846, 480);
  ctx.fillStyle = 'rgba(20,33,61,0.08)';
  for (let x = 180; x < 990; x += 36) {
    for (let y = 18; y < 480; y += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(20,33,61,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(164, 10, 822, 460);
}

export function renderRewardChoice(ctx, game) {
  coverCenterPanel(ctx);
  drawLabel(ctx, 'VICTORY — CHOOSE 1 CARD', 575, 50, 35, PALETTE.navy);
  drawLabel(ctx, 'for your deck', 575, 84, 20, PALETTE.teal);
  if (game.reward.moduleId) {
    drawLabel(ctx, `ELITE SPOILS: ${MODULE_LIBRARY[game.reward.moduleId].name} MODULE`,
      575, 112, 19, '#8A6D1F');
  }
  game.reward.choices.forEach((cardId, i) => {
    const w = 196; const h = 216;
    const x = 575 + (i - 1) * 230 - w / 2;
    const y = 126;
    drawCard(ctx, x, y, w, h, { uid: 0, id: cardId, upgraded: false },
      { hotkey: i + 1 });
    game.hits.push({ kind: 'rewardCard', index: i, x, y, w, h });
  });
  drawBigButton(ctx, game,
    { kind: 'skipReward', x: 460, y: 360, w: 230, h: 56 },
    'SKIP  (+15 CR)', PALETTE.gray, '#FFFFFF', 22);
  drawLabel(ctx, 'Keys 1-3 pick · S skips', 575, 444, 16, PALETTE.gray);
}

function bigMapPosition(node) {
  const y = 76 + (7 - node.layer) * 49;
  if (node.layer === 0 || node.layer === 7) return { x: 575, y };
  return { x: node.slot === 0 ? 452 : 698, y };
}

export function renderBigRunMap(ctx, game) {
  const { run } = game;
  coverCenterPanel(ctx);
  drawLabel(ctx, 'CHOOSE YOUR NEXT ROOM', 182, 32, 26, PALETTE.navy, 'left');
  const currentLayer =
    run.mapNodes.find((n) => n.id === run.currentNodeId)?.layer ?? 0;
  const reachable = new Set(
    run.mapNodes.filter((n) => n.layer === currentLayer + 1).map((n) => n.id));
  for (const node of run.mapNodes) {
    if (node.layer === 7) continue;
    const from = bigMapPosition(node);
    for (const next of run.mapNodes.filter((n) => n.layer === node.layer + 1)) {
      const to = bigMapPosition(next);
      const isRoute = node.id === run.currentNodeId;
      ctx.strokeStyle = isRoute ? PALETTE.teal : 'rgba(20,33,61,0.35)';
      ctx.lineWidth = isRoute ? 7 : 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(from.x, from.y);
      ctx.lineTo(to.x, to.y);
      ctx.stroke();
    }
  }
  for (const node of run.mapNodes) {
    const pos = bigMapPosition(node);
    const state = nodeState(run, node, reachable);
    if (state === 'reachable' || state === 'current') {
      const ringR = 38 + (state === 'reachable' && !game.frozen
        ? Math.sin(game.time * 5) * 3 : 0);
      ctx.save();
      ctx.shadowColor = state === 'current'
        ? 'rgba(255,107,53,0.7)' : 'rgba(14,124,134,0.65)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = state === 'current' ? PALETTE.orange : PALETTE.teal;
      ctx.lineWidth = 5.5;
      ctx.stroke();
      ctx.restore();
    }
    drawNodeIcon(ctx, node, pos.x, pos.y, node.type === 'final' ? 32 : 27, state);
    const labelColor = node.type === 'final' ? PALETTE.red
      : state === 'future' ? PALETTE.gray : PALETTE.navy;
    if (node.layer === 0 || node.layer === 7) {
      drawLabel(ctx, node.label, pos.x + 48, pos.y - 10,
        node.type === 'final' ? 26 : 22, labelColor, 'left');
      drawLabel(ctx, node.subtitle, pos.x + 48, pos.y + 16, 16, PALETTE.gray, 'left');
    } else if (node.slot === 0) {
      drawLabel(ctx, node.label, pos.x - 44, pos.y - 10, 22, labelColor, 'right');
      drawLabel(ctx, node.subtitle, pos.x - 44, pos.y + 16, 16, PALETTE.gray, 'right');
    } else {
      drawLabel(ctx, node.label, pos.x + 44, pos.y - 10, 22, labelColor, 'left');
      drawLabel(ctx, node.subtitle, pos.x + 44, pos.y + 16, 16, PALETTE.gray, 'left');
    }
    if (state === 'reachable') {
      game.hits.push({
        kind: 'mapNode', node, x: pos.x - 52, y: pos.y - 40, w: 104, h: 80,
      });
    }
  }
  drawLabel(ctx, 'Hull carries between rooms · the run ends at the FINAL CORE',
    575, 462, 17, PALETTE.teal);
}

export function renderShop(ctx, game) {
  const { run, shop } = game;
  coverCenterPanel(ctx);
  drawLabel(ctx, 'SALVAGE SHOP', 575, 44, 35);
  drawLabel(ctx, `You carry ${run.credits} credits`, 575, 78, 19, PALETTE.teal);
  shop.cardOffers.forEach((cardId, i) => {
    const w = 152; const h = 168;
    const x = 300 + i * 176 - w / 2;
    const y = 102;
    const sold = shop.sold.includes(`card-${i}`);
    drawCard(ctx, x, y, w, h, { uid: 0, id: cardId, upgraded: false },
      { hotkey: i + 1, unaffordable: sold || run.credits < 40 });
    drawBigButton(ctx, game,
      { kind: 'shopCard', index: i, x: x + 16, y: y + h + 12, w: w - 32, h: 44 },
      sold ? 'SOLD' : 'BUY 40 CR', sold ? PALETTE.gray : PALETTE.teal, '#FFFFFF', 19);
  });
  const colX = 806;
  withDropShadow(ctx, 9, 4, () => {
    roundedRectPath(ctx, colX, 102, 176, 122, 13);
    ctx.fillStyle = verticalGradient(ctx, 163, 61, '#FFFCF2', '#F3E9D2');
    ctx.fill();
  });
  roundedRectPath(ctx, colX, 102, 176, 122, 13);
  ctx.strokeStyle = verticalGradient(ctx, 163, 61, '#F5CD6B', '#C08A1E');
  ctx.lineWidth = 6;
  ctx.stroke();
  if (shop.moduleId) {
    const mod = MODULE_LIBRARY[shop.moduleId];
    drawCardIcon(ctx, mod.icon, colX + 88, 138, 22, PALETTE.navy);
    drawLabel(ctx, mod.name, colX + 88, 172, 17);
    drawLabel(ctx, 'passive module', colX + 88, 194, 15, PALETTE.gray);
    const sold = shop.sold.includes('module-0');
    drawBigButton(ctx, game,
      { kind: 'shopModule', index: 0, x: colX + 18, y: 234, w: 140, h: 44 },
      sold ? 'SOLD' : 'BUY 70 CR', sold ? PALETTE.gray : PALETTE.teal, '#FFFFFF', 19);
  } else {
    drawLabel(ctx, 'NO MODULES LEFT', colX + 88, 163, 17, PALETTE.gray);
  }
  const removeSold = shop.sold.includes('remove-0');
  drawBigButton(ctx, game,
    { kind: 'shopRemove', index: 0, x: colX + 8, y: 296, w: 160, h: 54 },
    removeSold ? 'DONE' : 'REMOVE CARD 50', removeSold ? PALETTE.gray : PALETTE.red,
    '#FFFFFF', 17);
  drawLabel(ctx, 'Keys 1-3 buy cards · LEAVE when done', 575, 450, 16, PALETTE.gray);
}

function optionPanel(ctx, game, hit, title, detail, fill) {
  withDropShadow(ctx, 10, 4, () => {
    roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 15);
    ctx.fillStyle = verticalGradient(ctx, hit.y + hit.h / 2, hit.h / 2,
      '#FFFCF2', '#F3E9D2');
    ctx.fill();
  });
  roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 15);
  ctx.strokeStyle = fill;
  ctx.lineWidth = 6;
  ctx.stroke();
  drawLabel(ctx, title, hit.x + hit.w / 2, hit.y + 46, 26, PALETTE.navy);
  drawLabel(ctx, detail, hit.x + hit.w / 2, hit.y + 86, 19, PALETTE.teal);
  game.hits.push(hit);
}

export function renderRepair(ctx, game) {
  const { run } = game;
  coverCenterPanel(ctx);
  drawLabel(ctx, 'REPAIR DOCK', 575, 64, 37);
  drawLabel(ctx, `Hull ${run.hull}/${run.maxHull} · deck of ${run.deck.length} cards`,
    575, 106, 20, PALETTE.teal);
  const heal = Math.round(run.maxHull * 0.3);
  optionPanel(ctx, game,
    { kind: 'repairHeal', x: 252, y: 152, w: 300, h: 154 },
    'PATCH THE HULL', `Restore ${heal} hull (30%)`, PALETTE.teal);
  optionPanel(ctx, game,
    { kind: 'repairUpgrade', x: 598, y: 152, w: 300, h: 154 },
    'UPGRADE A CARD', 'One card gains +3 power', PALETTE.mustard);
  drawLabel(ctx, 'Keys 1 / 2 choose · or LEAVE untouched', 575, 362, 17, PALETTE.gray);
}

export function renderEvent(ctx, game) {
  coverCenterPanel(ctx);
  const event = game.event;
  if (!event) return;
  drawLabel(ctx, 'UNKNOWN SIGNAL', 575, 54, 19, PALETTE.violet);
  drawLabel(ctx, event.title, 575, 96, 37);
  drawLabel(ctx, event.body, 575, 140, 19, PALETTE.navy, 'center', 'normal');
  event.choices.forEach((choice, i) => {
    optionPanel(ctx, game,
      { kind: 'eventChoice', index: i, x: 252 + i * 346, y: 192, w: 300, h: 154 },
      choice.label, choice.detail, i === 0 ? PALETTE.teal : PALETTE.orange);
  });
  drawLabel(ctx, 'Keys 1 / 2 choose', 575, 398, 17, PALETTE.gray);
}

export function renderFinalCoreBanner(ctx, game) {
  if (game.run.currentNodeId !== 'L7-0' || game.screen !== 'combat') return;
  const label = 'FINAL CORE — END THE RUN';
  ctx.font = `bold 21px ${FONT}`;
  const w = ctx.measureText(label).width + 52;
  withDropShadow(ctx, 9, 4, () => {
    roundedRectPath(ctx, 575 - w / 2, 7, w, 40, 20);
    ctx.fillStyle = verticalGradient(ctx, 27, 20, '#E86A66', '#8E1F1F');
    ctx.fill();
  });
  roundedRectPath(ctx, 575 - w / 2, 7, w, 40, 20);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  drawLabel(ctx, label, 575, 28, 21, '#FFFFFF');
}

export function renderWinLoseScreen(ctx, game) {
  const { run } = game;
  coverCenterPanel(ctx);
  const won = game.screen === 'win';
  drawLabel(ctx, won ? 'CORE DESTROYED' : 'SHIP LOST', 575, 86, 50,
    won ? PALETTE.teal : PALETTE.red);
  drawLabel(ctx, won ? 'The orbit is yours, salvager.' : 'The wreck joins the debris field.',
    575, 134, 21, PALETTE.navy, 'center', 'normal');
  const lines = [
    `Rooms cleared: ${run.stats.nodesCleared} / 7`,
    `Turns fought: ${run.stats.turns}`,
    `Cards played: ${run.stats.cardsPlayed} · deck of ${run.deck.length}`,
    `Enemies scrapped: ${run.stats.kills}`,
    `Hull remaining: ${run.hull}/${run.maxHull} · credits: ${run.credits}`,
  ];
  lines.forEach((line, i) => drawLabel(ctx, line, 575, 190 + i * 36, 22));
  drawBigButton(ctx, game,
    { kind: 'newRun', x: 450, y: 376, w: 250, h: 62 },
    'NEW RUN >', PALETTE.orange);
  drawLabel(ctx, 'or press R', 575, 456, 16, PALETTE.gray);
}

export function renderHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(20,33,61,0.55)';
  ctx.fillRect(0, 0, 1280, 480);
  withDropShadow(ctx, 16, 6, () => {
    roundedRectPath(ctx, 290, 40, 700, 400, 17);
    ctx.fillStyle = verticalGradient(ctx, 240, 200, '#FFFCF2', '#F3E9D2');
    ctx.fill();
  });
  roundedRectPath(ctx, 290, 40, 700, 400, 17);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 5;
  ctx.stroke();
  drawLabel(ctx, 'HOW TO FLY', 640, 80, 32);
  const lines = [
    'Enemies telegraph intents: HIT B · 12 means lane B takes 12.',
    'Move lanes with SIDESTEP / AFTERBURNER to dodge, or block.',
    'Click a card, then click an enemy or a lane. SYSTEM cards fire at once.',
    'Keys: 1-5 pick card · arrows/Tab aim · Enter play · E/Space end turn',
    'M mute · H help · R new run · Esc cancel',
    'Climb the map: FIGHT / ELITE / REPAIR / SHOP / EVENT to the FINAL CORE.',
    'Hull carries between rooms. Win by destroying the Mothership Core.',
  ];
  lines.forEach((line, i) =>
    drawLabel(ctx, line, 640, 136 + i * 38, 18, PALETTE.navy, 'center', 'normal'));
  drawLabel(ctx, 'Press H or click to close', 640, 416, 17, PALETTE.teal);
}

export function drawToast(ctx, game) {
  if (!game.toast) return;
  if (!game.frozen && game.toastAge > 2.2) return;
  ctx.font = `bold 20px ${FONT}`;
  const w = ctx.measureText(game.toast).width + 48;
  withDropShadow(ctx, 9, 4, () => {
    roundedRectPath(ctx, 575 - w / 2, 434, w, 38, 19);
    ctx.fillStyle = verticalGradient(ctx, 453, 19, '#2A3A5E', PALETTE.navy);
    ctx.fill();
  });
  drawLabel(ctx, game.toast, 575, 454, 20, '#FFFFFF');
}
