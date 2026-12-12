// render-screens.js — every non-battlefield surface of DEAD ORBIT:
// the right-rail run map (FINAL CORE label clear of its node), the
// big room-choice map, reward, shop, repair, event, win/lose, help
// and toast. Room screens paint an opaque chart panel over the
// arena centre so no ghost HUD bleeds through.
//
// v3 geometry (1280x800 frame): the map rail fills the arena height
// with 52px layer spacing and 20-25px nodes; the action button
// (END TURN / LEAVE / NEW RUN) is a tall block in the hand tray's
// right corner; every room screen is laid out over the full
// 848x800 centre panel with no dead space.

import { MODULE_LIBRARY } from './run-map.js';
import { drawCard, drawCardIcon } from './render-cards.js';
import {
  ARENA_CX, FONT, FRAME_H, FRAME_W, LEFT_RAIL_W, PALETTE,
  RIGHT_RAIL_X, drawGlossHighlight, drawLabel, fitFontSize,
  roundedRectPath, verticalGradient, withDropShadow,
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
  ctx.lineWidth = state === 'reachable' || state === 'current' ? 5.5 : 4;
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

// --- Right rail: run map + tray-corner action button ----------------------

function mapNodeRailPosition(node) {
  const y = 476 - node.layer * 52;
  if (node.layer === 0 || node.layer === 7) return { x: 1142, y };
  return { x: node.slot === 0 ? 1098 : 1186, y };
}

export function renderRunMapRail(ctx, game) {
  const { run } = game;
  drawLabel(ctx, 'MAP', 1020, 30, 20, PALETTE.navy, 'left');
  const currentLayer =
    run.mapNodes.find((m) => m.id === run.currentNodeId)?.layer ?? 0;
  const reachable = new Set(
    run.mapNodes.filter((n) => n.layer === currentLayer + 1).map((n) => n.id));
  // connecting routes
  ctx.lineWidth = 4;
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
      const ringR = 29 + (game.frozen ? 0 : Math.sin(game.time * 5) * 3);
      ctx.save();
      ctx.shadowColor = 'rgba(255,107,53,0.7)';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = PALETTE.orange;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }
    drawNodeIcon(ctx, node, pos.x, pos.y, node.type === 'final' ? 25 : 20, state);
    if (node.type === 'final') {
      // label sits wholly above the node, clear of every icon
      drawLabel(ctx, 'FINAL CORE', pos.x, 68, 25, PALETTE.red);
    } else if (node.layer > 0 && node.slot === 0) {
      drawLabel(ctx, node.label, pos.x - 28, pos.y + 1, 16.5,
        state === 'future' ? PALETTE.gray : PALETTE.navy, 'right');
    } else if (node.layer > 0) {
      drawLabel(ctx, node.label, pos.x + 28, pos.y + 1, 16.5,
        state === 'future' ? PALETTE.gray : PALETTE.navy, 'left');
    }
  }
}

// Big gradient button; label may contain '\n' for two stacked lines
// (the tall tray-corner END TURN block).
export function drawBigButton(ctx, game, hit, label, fill, labelColor = '#FFFFFF', size = 26) {
  const gradients = {
    [PALETTE.orange]: ['#FF9A5C', '#E04E1A'],
    [PALETTE.teal]: ['#19A7B5', '#0A5A63'],
    [PALETTE.gray]: ['#B9BCC2', '#7C7F86'],
    [PALETTE.red]: ['#E86A66', '#A82E2B'],
  };
  withDropShadow(ctx, 10, 4, () => {
    roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 15);
    const pair = gradients[fill];
    ctx.fillStyle = pair
      ? verticalGradient(ctx, hit.y + hit.h / 2, hit.h / 2, pair[0], pair[1])
      : fill;
    ctx.fill();
  });
  roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 15);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 4;
  ctx.stroke();
  roundedRectPath(ctx, hit.x + 4, hit.y + 4, hit.w - 8, hit.h * 0.42, 11);
  ctx.fillStyle = 'rgba(255,255,255,0.22)';
  ctx.fill();
  const lines = label.split('\n');
  lines.forEach((line, i) => {
    const ly = hit.y + hit.h / 2 + 1 + (i - (lines.length - 1) / 2) * (size + 8);
    drawLabel(ctx, line, hit.x + hit.w / 2, ly, size, labelColor);
  });
  game.hits.push(hit);
}

export function drawRunMapRail(ctx, game) {
  renderRunMapRail(ctx, game);
  // tall action block in the hand tray's right corner, credits below
  const hit = { kind: 'endTurn', x: 1122, y: 528, w: 148, h: 168 };
  if (game.screen === 'combat') {
    const active = game.combat.phase === 'player';
    drawBigButton(ctx, game, hit, 'END\nTURN >',
      active ? PALETTE.orange : PALETTE.gray, '#FFFFFF', 33);
  } else if (game.screen === 'shop' || game.screen === 'repair' ||
             game.screen === 'event') {
    drawBigButton(ctx, game, { ...hit, kind: 'leave' }, 'LEAVE >', PALETTE.teal,
      '#FFFFFF', 30);
  } else if (game.screen === 'map') {
    drawBigButton(ctx, game, { ...hit, kind: 'none' }, 'CHOOSE\nA ROOM',
      PALETTE.teal, '#FFFFFF', 27);
  } else if (game.screen === 'reward') {
    drawBigButton(ctx, game, { ...hit, kind: 'none' }, 'REWARD',
      PALETTE.teal, '#FFFFFF', 30);
  } else {
    drawBigButton(ctx, game, { ...hit, kind: 'newRun' }, 'NEW\nRUN >',
      PALETTE.orange, '#FFFFFF', 33);
  }
  // credits under the action block
  ctx.beginPath();
  ctx.arc(1166, 742, 15, 0, Math.PI * 2);
  ctx.fillStyle = verticalGradient(ctx, 742, 15, '#F5CD6B', '#D9A62E');
  ctx.fill();
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3;
  ctx.stroke();
  drawGlossHighlight(ctx, 1161, 736, 6, 4, 0.6);
  drawLabel(ctx, String(game.run.credits), 1189, 743, 27, PALETTE.navy, 'left');
}

// --- Room screens ----------------------------------------------------------
// Opaque chart panel over the arena centre (156-1004, full height):
// gradient paper, dot grid, inner frame. The rails, deck corner and
// action corner stay visible around it, exactly as in combat.

function coverCenterPanel(ctx) {
  const w = RIGHT_RAIL_X - LEFT_RAIL_W;
  const panel = ctx.createLinearGradient(0, 0, 0, FRAME_H);
  panel.addColorStop(0, '#FAF2DE');
  panel.addColorStop(1, '#EFE2C6');
  ctx.fillStyle = panel;
  ctx.fillRect(LEFT_RAIL_W, 0, w, FRAME_H);
  const wash = ctx.createRadialGradient(ARENA_CX, 240, 0, ARENA_CX, 240, 560);
  wash.addColorStop(0, 'rgba(14,124,134,0.10)');
  wash.addColorStop(1, 'rgba(14,124,134,0)');
  ctx.fillStyle = wash;
  ctx.fillRect(LEFT_RAIL_W, 0, w, FRAME_H);
  ctx.fillStyle = 'rgba(20,33,61,0.08)';
  for (let x = 186; x < RIGHT_RAIL_X; x += 36) {
    for (let y = 18; y < FRAME_H; y += 36) {
      ctx.beginPath();
      ctx.arc(x, y, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.strokeStyle = 'rgba(20,33,61,0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(LEFT_RAIL_W + 12, 12, w - 24, FRAME_H - 24);
}

export function renderRewardChoice(ctx, game) {
  coverCenterPanel(ctx);
  drawLabel(ctx, 'VICTORY — CHOOSE 1 CARD', ARENA_CX, 92, 44, PALETTE.navy);
  drawLabel(ctx, 'for your deck', ARENA_CX, 138, 24, PALETTE.teal);
  if (game.reward.moduleId) {
    drawLabel(ctx, `ELITE SPOILS: ${MODULE_LIBRARY[game.reward.moduleId].name} MODULE`,
      ARENA_CX, 176, 22, '#8A6D1F');
  }
  game.reward.choices.forEach((cardId, i) => {
    const w = 248; const h = 351;
    const x = ARENA_CX + (i - 1) * 276 - w / 2;
    const y = 212;
    drawCard(ctx, x, y, w, h, { uid: 0, id: cardId, upgraded: false },
      { hotkey: i + 1 });
    game.hits.push({ kind: 'rewardCard', index: i, x, y, w, h });
  });
  drawBigButton(ctx, game,
    { kind: 'skipReward', x: ARENA_CX - 140, y: 606, w: 280, h: 66 },
    'SKIP  (+15 CR)', PALETTE.gray, '#FFFFFF', 26);
  drawLabel(ctx, 'Keys 1-3 pick · S skips', ARENA_CX, 724, 19, PALETTE.gray);
}

function bigMapPosition(node) {
  const y = 118 + (7 - node.layer) * 80;
  if (node.layer === 0 || node.layer === 7) return { x: ARENA_CX, y };
  return { x: node.slot === 0 ? 440 : 720, y };
}

export function renderBigRunMap(ctx, game) {
  const { run } = game;
  coverCenterPanel(ctx);
  drawLabel(ctx, 'CHOOSE YOUR NEXT ROOM', 192, 50, 34, PALETTE.navy, 'left');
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
      ctx.lineWidth = isRoute ? 8 : 4.5;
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
      const ringR = 43 + (state === 'reachable' && !game.frozen
        ? Math.sin(game.time * 5) * 3 : 0);
      ctx.save();
      ctx.shadowColor = state === 'current'
        ? 'rgba(255,107,53,0.7)' : 'rgba(14,124,134,0.65)';
      ctx.shadowBlur = 12;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = state === 'current' ? PALETTE.orange : PALETTE.teal;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();
    }
    drawNodeIcon(ctx, node, pos.x, pos.y, node.type === 'final' ? 42 : 36, state);
    const labelColor = node.type === 'final' ? PALETTE.red
      : state === 'future' ? PALETTE.gray : PALETTE.navy;
    if (node.layer === 0 || node.layer === 7) {
      drawLabel(ctx, node.label, pos.x + 58, pos.y - 13,
        node.type === 'final' ? 32 : 27, labelColor, 'left');
      drawLabel(ctx, node.subtitle, pos.x + 58, pos.y + 20, 19, PALETTE.gray, 'left');
    } else if (node.slot === 0) {
      drawLabel(ctx, node.label, pos.x - 54, pos.y - 13, 27, labelColor, 'right');
      drawLabel(ctx, node.subtitle, pos.x - 54, pos.y + 20, 19, PALETTE.gray, 'right');
    } else {
      drawLabel(ctx, node.label, pos.x + 54, pos.y - 13, 27, labelColor, 'left');
      drawLabel(ctx, node.subtitle, pos.x + 54, pos.y + 20, 19, PALETTE.gray, 'left');
    }
    if (state === 'reachable') {
      game.hits.push({
        kind: 'mapNode', node, x: pos.x - 64, y: pos.y - 50, w: 128, h: 100,
      });
    }
  }
  drawLabel(ctx, 'Hull carries between rooms · the run ends at the FINAL CORE',
    ARENA_CX, 754, 20, PALETTE.teal);
}

export function renderShop(ctx, game) {
  const { run, shop } = game;
  coverCenterPanel(ctx);
  drawLabel(ctx, 'SALVAGE SHOP', ARENA_CX, 70, 44);
  drawLabel(ctx, `You carry ${run.credits} credits`, ARENA_CX, 116, 23, PALETTE.teal);
  shop.cardOffers.forEach((cardId, i) => {
    const w = 220; const h = 311;
    const x = ARENA_CX + (i - 1) * 248 - w / 2;
    const y = 148;
    const sold = shop.sold.includes(`card-${i}`);
    drawCard(ctx, x, y, w, h, { uid: 0, id: cardId, upgraded: false },
      { hotkey: i + 1, unaffordable: sold || run.credits < 40 });
    drawBigButton(ctx, game,
      { kind: 'shopCard', index: i, x: x + 26, y: y + h + 16, w: w - 52, h: 54 },
      sold ? 'SOLD' : 'BUY 40 CR', sold ? PALETTE.gray : PALETTE.teal, '#FFFFFF', 22);
  });
  // bottom row: module offer (left) and card removal (right)
  const panelY = 562;
  const panelH = 152;
  withDropShadow(ctx, 9, 4, () => {
    roundedRectPath(ctx, 222, panelY, 338, panelH, 15);
    ctx.fillStyle = verticalGradient(ctx, panelY + panelH / 2, panelH / 2,
      '#FFFCF2', '#F3E9D2');
    ctx.fill();
  });
  roundedRectPath(ctx, 222, panelY, 338, panelH, 15);
  ctx.strokeStyle = verticalGradient(ctx, panelY + panelH / 2, panelH / 2,
    '#F5CD6B', '#C08A1E');
  ctx.lineWidth = 6;
  ctx.stroke();
  if (shop.moduleId) {
    const mod = MODULE_LIBRARY[shop.moduleId];
    drawCardIcon(ctx, mod.icon, 282, panelY + 56, 30, PALETTE.navy);
    drawLabel(ctx, mod.name, 322, panelY + 42, 24, PALETTE.navy, 'left');
    drawLabel(ctx, 'passive module', 322, panelY + 74, 18, PALETTE.gray, 'left');
    const sold = shop.sold.includes('module-0');
    drawBigButton(ctx, game,
      { kind: 'shopModule', index: 0, x: 246, y: panelY + 94, w: 290, h: 44 },
      sold ? 'SOLD' : 'BUY 70 CR', sold ? PALETTE.gray : PALETTE.teal, '#FFFFFF', 21);
  } else {
    drawLabel(ctx, 'NO MODULES LEFT', 391, panelY + panelH / 2, 22, PALETTE.gray);
  }
  const removeSold = shop.sold.includes('remove-0');
  drawBigButton(ctx, game,
    { kind: 'shopRemove', index: 0, x: 600, y: panelY, w: 338, h: panelH },
    removeSold ? 'DONE' : 'REMOVE CARD\n50 CR',
    removeSold ? PALETTE.gray : PALETTE.red, '#FFFFFF', 28);
  drawLabel(ctx, 'Keys 1-3 buy cards · LEAVE when done', ARENA_CX, 756, 19, PALETTE.gray);
}

function optionPanel(ctx, game, hit, title, detail, fill, icon) {
  withDropShadow(ctx, 10, 4, () => {
    roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 17);
    ctx.fillStyle = verticalGradient(ctx, hit.y + hit.h / 2, hit.h / 2,
      '#FFFCF2', '#F3E9D2');
    ctx.fill();
  });
  roundedRectPath(ctx, hit.x, hit.y, hit.w, hit.h, 17);
  ctx.strokeStyle = fill;
  ctx.lineWidth = 7;
  ctx.stroke();
  const cx = hit.x + hit.w / 2;
  if (icon) {
    ctx.beginPath();
    ctx.arc(cx, hit.y + 96, 46, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20,33,61,0.07)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(20,33,61,0.18)';
    ctx.lineWidth = 2;
    ctx.stroke();
    drawCardIcon(ctx, icon, cx, hit.y + 96, 42, fill);
  }
  const titleSize = fitFontSize(ctx, title, hit.w - 36, 31);
  drawLabel(ctx, title, cx, hit.y + 192, titleSize, PALETTE.navy);
  const detailSize = fitFontSize(ctx, detail, hit.w - 36, 22);
  drawLabel(ctx, detail, cx, hit.y + 240, detailSize, PALETTE.teal);
  game.hits.push(hit);
}

export function renderRepair(ctx, game) {
  const { run } = game;
  coverCenterPanel(ctx);
  drawLabel(ctx, 'REPAIR DOCK', ARENA_CX, 108, 48);
  drawLabel(ctx, `Hull ${run.hull}/${run.maxHull} · deck of ${run.deck.length} cards`,
    ARENA_CX, 162, 24, PALETTE.teal);
  const heal = Math.round(run.maxHull * 0.3);
  optionPanel(ctx, game,
    { kind: 'repairHeal', x: 196, y: 256, w: 364, h: 330 },
    'PATCH THE HULL', `Restore ${heal} hull (30%)`, PALETTE.teal, 'cross');
  optionPanel(ctx, game,
    { kind: 'repairUpgrade', x: 600, y: 256, w: 364, h: 330 },
    'UPGRADE A CARD', 'One card gains +3 power', PALETTE.mustard, 'flare');
  drawLabel(ctx, 'Keys 1 / 2 choose · or LEAVE untouched', ARENA_CX, 678, 20, PALETTE.gray);
}

export function renderEvent(ctx, game) {
  coverCenterPanel(ctx);
  const event = game.event;
  if (!event) return;
  drawLabel(ctx, 'UNKNOWN SIGNAL', ARENA_CX, 88, 23, PALETTE.violet);
  drawLabel(ctx, event.title, ARENA_CX, 148, 48);
  const bodySize = fitFontSize(ctx, event.body, 780, 23);
  drawLabel(ctx, event.body, ARENA_CX, 206, bodySize, PALETTE.navy, 'center', 'normal');
  const icons = ['orbit', 'battery'];
  event.choices.forEach((choice, i) => {
    optionPanel(ctx, game,
      { kind: 'eventChoice', index: i, x: 196 + i * 404, y: 276, w: 364, h: 330 },
      choice.label, choice.detail, i === 0 ? PALETTE.teal : PALETTE.orange,
      icons[i]);
  });
  drawLabel(ctx, 'Keys 1 / 2 choose', ARENA_CX, 700, 20, PALETTE.gray);
}

export function renderFinalCoreBanner(ctx, game) {
  if (game.run.currentNodeId !== 'L7-0' || game.screen !== 'combat') return;
  const label = 'FINAL CORE — END THE RUN';
  ctx.font = `bold 25px ${FONT}`;
  const w = ctx.measureText(label).width + 60;
  withDropShadow(ctx, 9, 4, () => {
    roundedRectPath(ctx, ARENA_CX - w / 2, 10, w, 48, 24);
    ctx.fillStyle = verticalGradient(ctx, 34, 24, '#E86A66', '#8E1F1F');
    ctx.fill();
  });
  roundedRectPath(ctx, ARENA_CX - w / 2, 10, w, 48, 24);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 3.5;
  ctx.stroke();
  drawLabel(ctx, label, ARENA_CX, 35, 25, '#FFFFFF');
}

export function renderWinLoseScreen(ctx, game) {
  const { run } = game;
  coverCenterPanel(ctx);
  const won = game.screen === 'win';
  drawLabel(ctx, won ? 'CORE DESTROYED' : 'SHIP LOST', ARENA_CX, 138, 64,
    won ? PALETTE.teal : PALETTE.red);
  drawLabel(ctx, won ? 'The orbit is yours, salvager.' : 'The wreck joins the debris field.',
    ARENA_CX, 202, 26, PALETTE.navy, 'center', 'normal');
  const lines = [
    `Rooms cleared: ${run.stats.nodesCleared} / 7`,
    `Turns fought: ${run.stats.turns}`,
    `Cards played: ${run.stats.cardsPlayed} · deck of ${run.deck.length}`,
    `Enemies scrapped: ${run.stats.kills}`,
    `Hull remaining: ${run.hull}/${run.maxHull} · credits: ${run.credits}`,
  ];
  lines.forEach((line, i) => drawLabel(ctx, line, ARENA_CX, 286 + i * 54, 28));
  drawBigButton(ctx, game,
    { kind: 'newRun', x: ARENA_CX - 155, y: 588, w: 310, h: 78 },
    'NEW RUN >', PALETTE.orange, '#FFFFFF', 30);
  drawLabel(ctx, 'or press R', ARENA_CX, 718, 19, PALETTE.gray);
}

export function renderHelpOverlay(ctx) {
  ctx.fillStyle = 'rgba(20,33,61,0.55)';
  ctx.fillRect(0, 0, FRAME_W, FRAME_H);
  withDropShadow(ctx, 16, 6, () => {
    roundedRectPath(ctx, 190, 90, 900, 620, 19);
    ctx.fillStyle = verticalGradient(ctx, 400, 310, '#FFFCF2', '#F3E9D2');
    ctx.fill();
  });
  roundedRectPath(ctx, 190, 90, 900, 620, 19);
  ctx.strokeStyle = PALETTE.navy;
  ctx.lineWidth = 5;
  ctx.stroke();
  drawLabel(ctx, 'HOW TO FLY', 640, 152, 40);
  const lines = [
    'Enemies telegraph intents: HIT B · 12 means lane B takes 12.',
    'Move lanes with SIDESTEP / AFTERBURNER to dodge, or block.',
    'Click a card, then click an enemy or a lane. SYSTEM cards fire at once.',
    'Keys: 1-5 pick card · arrows/Tab aim · Enter play · E/Space end turn',
    'M mute · H help · R new run · Esc cancel',
    'Climb the map: FIGHT / ELITE / REPAIR / SHOP / EVENT to the FINAL CORE.',
    'Hull carries between rooms. Win by destroying the Mothership Core.',
  ];
  lines.forEach((line, i) => {
    const size = fitFontSize(ctx, line, 836, 22);
    drawLabel(ctx, line, 640, 228 + i * 56, size, PALETTE.navy, 'center', 'normal');
  });
  drawLabel(ctx, 'Press H or click to close', 640, 652, 20, PALETTE.teal);
}

export function drawToast(ctx, game) {
  if (!game.toast) return;
  if (!game.frozen && game.toastAge > 2.2) return;
  ctx.font = `bold 24px ${FONT}`;
  const w = ctx.measureText(game.toast).width + 56;
  // combat: in the gap between arena and hand tray; room screens:
  // along the bottom of the centre panel
  const y = game.screen === 'combat' ? 462 : 724;
  withDropShadow(ctx, 9, 4, () => {
    roundedRectPath(ctx, ARENA_CX - w / 2, y, w, 48, 24);
    ctx.fillStyle = verticalGradient(ctx, y + 24, 24, '#2A3A5E', PALETTE.navy);
    ctx.fill();
  });
  drawLabel(ctx, game.toast, ARENA_CX, y + 25, 24, '#FFFFFF');
}
