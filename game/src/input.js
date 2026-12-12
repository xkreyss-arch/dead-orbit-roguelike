// input.js — mouse and keyboard control: selecting cards, aiming at
// enemies and lanes, ending the turn, choosing rewards and map rooms,
// and restarting. Every invalid action answers with a toast, never silence.

import { cardDef } from './cards.js';
import {
  buyShopItem, canPlayCard, chooseRewardCard, endPlayerTurn, enterNode,
  leaveRoomToMap, playCard, resolveEventChoice, resolveRepairChoice,
  showToast, skipRewardCard,
} from './combat.js';
import { toggleMute } from './audio.js';

function canvasPoint(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) * (1280 / rect.width),
    y: (event.clientY - rect.top) * (480 / rect.height),
  };
}

function hitAt(game, point) {
  for (let i = game.hits.length - 1; i >= 0; i--) {
    const hit = game.hits[i];
    if (point.x >= hit.x && point.x <= hit.x + hit.w &&
        point.y >= hit.y && point.y <= hit.y + hit.h) {
      return hit;
    }
  }
  return null;
}

export function handleCardSelection(game, index) {
  const { combat } = game;
  if (game.screen !== 'combat' || combat.phase !== 'player') return;
  const instance = combat.hand[index];
  if (!instance) return;
  const check = canPlayCard(game, index);
  if (!check.ok) {
    showToast(game, check.reason);
    return;
  }
  const def = cardDef(instance);
  if (def.target === 'none') {
    playCard(game, index);
    return;
  }
  if (combat.selectedIndex === index) {
    // second click on the raised card confirms the current aim
    confirmSelectedCard(game);
    return;
  }
  combat.selectedIndex = index;
  if (def.target === 'enemy') {
    const valid = combat.enemies.filter((e) =>
      !e.dead && (!def.sameLaneOnly || e.lane === combat.lane));
    combat.targetEnemyUid = valid[0]?.uid ?? null;
    showToast(game, 'CLICK AN ENEMY TO STRIKE');
  } else if (def.target === 'lane') {
    combat.targetLane = combat.lane === 0 ? 1 : combat.lane - 1;
    showToast(game, 'CLICK A LANE TO MOVE THERE');
  }
}

export function handleTargetSelection(game, enemy) {
  const { combat } = game;
  const instance = combat.hand[combat.selectedIndex];
  if (!instance) {
    combat.targetEnemyUid = enemy.uid;
    return;
  }
  if (cardDef(instance).target !== 'enemy') {
    showToast(game, 'THIS CARD TARGETS A LANE');
    return;
  }
  combat.targetEnemyUid = enemy.uid;
  playCard(game, combat.selectedIndex, enemy);
}

export function handleLaneSelection(game, lane) {
  const { combat } = game;
  const instance = combat.hand[combat.selectedIndex];
  if (!instance) return;
  if (cardDef(instance).target !== 'lane') {
    showToast(game, 'THIS CARD TARGETS AN ENEMY');
    return;
  }
  combat.targetLane = lane;
  playCard(game, combat.selectedIndex, lane);
}

export function confirmSelectedCard(game) {
  const { combat } = game;
  const instance = combat.hand[combat.selectedIndex];
  if (!instance) return;
  const def = cardDef(instance);
  if (def.target === 'enemy') {
    const enemy = combat.enemies.find((e) => e.uid === combat.targetEnemyUid);
    if (enemy) playCard(game, combat.selectedIndex, enemy);
  } else if (def.target === 'lane') {
    playCard(game, combat.selectedIndex, combat.targetLane);
  } else {
    playCard(game, combat.selectedIndex);
  }
}

export function handleEndTurnInput(game) {
  endPlayerTurn(game);
}

export function handleRewardChoice(game, index) {
  if (game.screen === 'reward') chooseRewardCard(game, index);
}

export function handleMapNodeChoice(game, node) {
  if (game.screen === 'map') enterNode(game, node);
}

export function handleRestartInput(game, startNewRun) {
  startNewRun();
}

function cycleTargetEnemy(game, direction) {
  const { combat } = game;
  const instance = combat.hand[combat.selectedIndex];
  const def = instance ? cardDef(instance) : null;
  const valid = combat.enemies.filter((e) =>
    !e.dead && (!def?.sameLaneOnly || e.lane === combat.lane));
  if (valid.length === 0) return;
  const current = valid.findIndex((e) => e.uid === combat.targetEnemyUid);
  const next = valid[(current + direction + valid.length) % valid.length];
  combat.targetEnemyUid = next.uid;
}

export function attachInput(canvas, game, startNewRun) {
  canvas.addEventListener('mousemove', (event) => {
    const hit = hitAt(game, canvasPoint(canvas, event));
    game.hoverCardIndex = hit && hit.kind === 'card' ? hit.index : -1;
    canvas.style.cursor = hit && hit.kind !== 'none' ? 'pointer' : 'default';
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    if (game.combat) game.combat.selectedIndex = -1;
  });

  canvas.addEventListener('click', (event) => {
    if (game.help) { game.help = false; return; }
    const hit = hitAt(game, canvasPoint(canvas, event));
    if (!hit) {
      if (game.combat) game.combat.selectedIndex = -1;
      return;
    }
    switch (hit.kind) {
      case 'card': handleCardSelection(game, hit.index); break;
      case 'enemy': handleTargetSelection(game, hit.enemy); break;
      case 'lane': handleLaneSelection(game, hit.lane); break;
      case 'endTurn': handleEndTurnInput(game); break;
      case 'rewardCard': handleRewardChoice(game, hit.index); break;
      case 'skipReward': if (game.screen === 'reward') skipRewardCard(game); break;
      case 'mapNode': handleMapNodeChoice(game, hit.node); break;
      case 'shopCard': buyShopItem(game, 'card', hit.index); break;
      case 'shopModule': buyShopItem(game, 'module', 0); break;
      case 'shopRemove': buyShopItem(game, 'remove', 0); break;
      case 'repairHeal': resolveRepairChoice(game, 'heal'); break;
      case 'repairUpgrade': resolveRepairChoice(game, 'upgrade'); break;
      case 'eventChoice': resolveEventChoice(game, hit.index); break;
      case 'leave': leaveRoomToMap(game); break;
      case 'newRun': handleRestartInput(game, startNewRun); break;
      default: break;
    }
  });

  window.addEventListener('keydown', (event) => {
    const key = event.key;
    if (key === ' ') event.preventDefault();
    if (key === 'm' || key === 'M') { toggleMute(); return; }
    if (key === 'h' || key === 'H') { game.help = !game.help; return; }
    if (key === 'r' || key === 'R') { handleRestartInput(game, startNewRun); return; }
    if (key === 'Escape') {
      game.help = false;
      if (game.combat) game.combat.selectedIndex = -1;
      return;
    }
    const digit = ['1', '2', '3', '4', '5'].indexOf(key);
    if (game.screen === 'combat') {
      if (digit >= 0) handleCardSelection(game, digit);
      else if (key === 'ArrowUp' || key === 'ArrowDown') {
        event.preventDefault();
        const dir = key === 'ArrowUp' ? -1 : 1;
        const { combat } = game;
        combat.targetLane = Math.min(2, Math.max(0, combat.targetLane + dir));
        if (combat.targetLane === combat.lane) {
          combat.targetLane = Math.min(2, Math.max(0, combat.targetLane + dir));
        }
        cycleTargetEnemy(game, dir);
      } else if (key === 'ArrowLeft' || key === 'ArrowRight' || key === 'Tab') {
        event.preventDefault();
        cycleTargetEnemy(game, key === 'ArrowLeft' ? -1 : 1);
      } else if (key === 'Enter') {
        confirmSelectedCard(game);
      } else if (key === 'e' || key === 'E' || key === ' ') {
        handleEndTurnInput(game);
      }
    } else if (game.screen === 'reward') {
      if (digit >= 0 && digit < 3) handleRewardChoice(game, digit);
      else if (key === 's' || key === 'S') skipRewardCard(game);
    } else if (game.screen === 'map') {
      if (digit >= 0) {
        const { run } = game;
        const layer = run.mapNodes.find((n) => n.id === run.currentNodeId).layer;
        const options = run.mapNodes.filter((n) => n.layer === layer + 1);
        if (options[digit]) handleMapNodeChoice(game, options[digit]);
      }
    } else if (game.screen === 'shop') {
      if (digit >= 0 && digit < 3) buyShopItem(game, 'card', digit);
    } else if (game.screen === 'repair') {
      if (key === '1') resolveRepairChoice(game, 'heal');
      else if (key === '2') resolveRepairChoice(game, 'upgrade');
    } else if (game.screen === 'event') {
      if (key === '1' || key === '2') resolveEventChoice(game, Number(key) - 1);
    }
  });
}
