// combat.js — the turn engine: playing cards, moving between lanes,
// resolving telegraphed enemy intents, rewards, shops, repairs,
// events, and checking whether the combat or the whole run has ended.

import {
  cardDef, makeCardInstance, rollCardRewards, upgradeBonus, upgradeCard,
} from './cards.js';
import {
  anyIntentTargetsPlayer, chooseEnemyIntent, spawnEncounterForNode, spawnEnemy,
} from './enemies.js';
import {
  MODULE_LIBRARY, nodeById, rollEventChoice, rollModuleOffer,
} from './run-map.js';
import {
  ENEMY_X, LANE_Y, PLAYER_X, addFloater, createCombatState, discardHand, drawCards,
} from './state.js';
import {
  playCardSnapSound, playCoinSound, playHitSound, playIntentAlarmSound,
  playLoseJingle, playMoveSound, playShieldSound, playWinJingle,
} from './audio.js';

export function showToast(game, text) {
  game.toast = text;
  game.toastAge = 0;
}

export function startCombatForNode(game, node) {
  const enemies = spawnEncounterForNode(node, game.run.rng);
  game.combat = createCombatState(game.run, enemies);
  game.screen = 'combat';
  startPlayerTurn(game, true);
}

export function startPlayerTurn(game, firstTurn = false) {
  const { run, combat } = game;
  combat.turn += 1;
  run.stats.turns += 1;
  combat.phase = 'player';
  combat.block = firstTurn && run.modules.includes('ionPlating') ? 3 : 0;
  combat.energy = combat.maxEnergy +
    (firstTurn && run.modules.includes('twinReactor') ? 1 : 0);
  combat.sidestepUsedThisTurn = false;
  combat.selectedIndex = -1;
  for (const enemy of combat.enemies) {
    if (!enemy.dead) chooseEnemyIntent(enemy, combat.lane, run.rng, combat.enemies);
  }
  drawCards(combat, run, 5);
  if (anyIntentTargetsPlayer(combat.enemies, combat.lane)) playIntentAlarmSound();
}

export function effectiveCardCost(game, instance) {
  const def = cardDef(instance);
  if (instance.id === 'sidestep' &&
      game.run.modules.includes('gyroscope') &&
      !game.combat.sidestepUsedThisTurn) {
    return 0;
  }
  return def.cost;
}

export function canPlayCard(game, index) {
  const { combat } = game;
  const instance = combat.hand[index];
  if (!instance || combat.phase !== 'player') return { ok: false, reason: '' };
  const def = cardDef(instance);
  if (def.target === 'junk') return { ok: false, reason: 'JUNK CANNOT BE PLAYED' };
  if (effectiveCardCost(game, instance) > combat.energy) {
    return { ok: false, reason: 'NOT ENOUGH ENERGY' };
  }
  if (def.sameLaneOnly && !combat.enemies.some((e) => !e.dead && e.lane === combat.lane)) {
    return { ok: false, reason: 'NO ENEMY IN YOUR LANE' };
  }
  return { ok: true, reason: '' };
}

export function gainBlock(game, amount) {
  game.combat.block += amount;
  addFloater(game.combat, PLAYER_X, LANE_Y[game.combat.lane] - 44,
    `+${amount} BLOCK`, '#0E7C86', 24);
  playShieldSound();
}

export function movePlayerToLane(game, lane) {
  game.combat.lane = lane;
  playMoveSound();
}

export function applyDamageToEnemy(game, enemy, amount) {
  if (enemy.dead) return false;
  const blocked = Math.min(enemy.block, amount);
  enemy.block -= blocked;
  const dealt = amount - blocked;
  enemy.hp -= dealt;
  enemy.flash = 0.18;
  enemy.shake = 0.25;
  addFloater(game.combat, ENEMY_X, LANE_Y[enemy.lane] - 6,
    blocked > 0 && dealt === 0 ? 'BLOCKED' : `-${dealt}`, '#FF6B35', 42);
  playHitSound(dealt >= 10);
  if (enemy.hp <= 0) {
    killEnemy(game, enemy);
    return true;
  }
  return false;
}

function killEnemy(game, enemy) {
  const { run, combat } = game;
  enemy.dead = true;
  enemy.hp = 0;
  run.stats.kills += 1;
  const salvage = 6 + Math.floor(run.rng() * 8) +
    (run.modules.includes('salvageArm') ? 10 : 0);
  run.credits += salvage;
  addFloater(combat, ENEMY_X, LANE_Y[enemy.lane] + 34,
    `+${salvage} CR`, '#B8860B', 24);
  if (enemy.kind === 'splitter') {
    const freeLanes = [0, 1, 2].filter((l) => l !== enemy.lane);
    for (const lane of freeLanes) {
      const drone = spawnEnemy('scavDrone', lane, 8);
      chooseEnemyIntent(drone, combat.lane, run.rng, combat.enemies);
      combat.enemies.push(drone);
    }
    showToast(game, 'SPLITTER BURSTS INTO 2 DRONES');
  }
}

export function applyDamageToPlayer(game, amount) {
  const { run, combat } = game;
  const blocked = Math.min(combat.block, amount);
  combat.block -= blocked;
  const dealt = amount - blocked;
  run.hull -= dealt;
  run.stats.damageTaken += dealt;
  if (dealt > 0) combat.shake = 0.3;
  addFloater(combat, PLAYER_X, LANE_Y[combat.lane] - 6,
    dealt === 0 ? 'BLOCKED' : `-${dealt} HULL`, '#D64541', 38);
  playHitSound(dealt >= 10);
  return dealt;
}

// Play the hand card at `index`. `target` is an enemy object for
// enemy-target cards or a lane number for move cards.
export function playCard(game, index, target = null) {
  const { run, combat } = game;
  const check = canPlayCard(game, index);
  if (!check.ok) {
    showToast(game, check.reason);
    return false;
  }
  const instance = combat.hand[index];
  const def = cardDef(instance);
  if (def.target === 'enemy' && (!target || target.dead)) {
    showToast(game, 'MUST TARGET AN ENEMY');
    return false;
  }
  if (def.sameLaneOnly && target.lane !== combat.lane) {
    showToast(game, 'RAIL LANCE: SAME LANE ONLY');
    return false;
  }
  if (def.target === 'lane' && (target === null || target === combat.lane)) {
    showToast(game, 'PICK A DIFFERENT LANE');
    return false;
  }
  combat.energy -= effectiveCardCost(game, instance);
  if (instance.id === 'sidestep') combat.sidestepUsedThisTurn = true;
  combat.hand.splice(index, 1);
  combat.selectedIndex = -1;
  run.stats.cardsPlayed += 1;
  combat.snapCards.push({ instance, age: 0, fromIndex: index });
  playCardSnapSound();
  resolveCardEffect(game, instance, target);
  if (def.exhaust) combat.exhaustPile.push(instance);
  else combat.discardPile.push(instance);
  checkCombatEnd(game);
  return true;
}

function resolveCardEffect(game, instance, target) {
  const { run, combat } = game;
  const bonus = upgradeBonus(instance);
  switch (instance.id) {
    case 'pulse':
      applyDamageToEnemy(game, target, 6 + bonus);
      break;
    case 'sidestep':
      movePlayerToLane(game, target);
      gainBlock(game, 4 + bonus);
      break;
    case 'plating':
      gainBlock(game, 8 + bonus);
      break;
    case 'railLance':
      applyDamageToEnemy(game, target, 12 + bonus);
      break;
    case 'scatterFlak':
      for (const enemy of [...combat.enemies]) {
        if (!enemy.dead) applyDamageToEnemy(game, enemy, 4 + bonus);
      }
      break;
    case 'doubleTap':
      applyDamageToEnemy(game, target, 3 + bonus);
      if (!target.dead) applyDamageToEnemy(game, target, 3 + bonus);
      break;
    case 'afterburner':
      movePlayerToLane(game, target);
      drawCards(combat, run, 1);
      break;
    case 'magnetHook':
      target.lane = combat.lane;
      applyDamageToEnemy(game, target, 4 + bonus);
      break;
    case 'gravitySling': {
      const others = [0, 1, 2].filter((l) => l !== target.lane);
      target.lane = others[Math.floor(run.rng() * others.length)];
      applyDamageToEnemy(game, target, 5 + bonus);
      break;
    }
    case 'emp':
      target.intent = { kind: 'stunned', lane: null, amount: 0, label: 'EMP · STUNNED' };
      target.pendingHit = null;
      addFloater(combat, ENEMY_X, LANE_Y[target.lane] - 6, 'STUNNED', '#0E7C86', 30);
      playShieldSound();
      break;
    case 'countermeasure': {
      const threatened = anyIntentTargetsPlayer(combat.enemies, combat.lane);
      gainBlock(game, 6 + bonus);
      if (threatened) drawCards(combat, run, 1);
      break;
    }
    case 'overcharge':
      combat.energy += 1;
      addFloater(combat, PLAYER_X, LANE_Y[combat.lane] - 44, '+1 ENERGY', '#0E7C86', 26);
      break;
    case 'repairFoam':
      run.hull = Math.min(run.maxHull, run.hull + 6 + bonus);
      addFloater(combat, PLAYER_X, LANE_Y[combat.lane] - 44, '+6 HULL', '#0E7C86', 26);
      playShieldSound();
      break;
    case 'salvage': {
      const killed = applyDamageToEnemy(game, target, 5 + bonus);
      if (killed) {
        drawCards(combat, run, 2);
        run.credits += 10;
        playCoinSound();
      }
      break;
    }
    default:
      break;
  }
}

export function endPlayerTurn(game) {
  const { combat } = game;
  if (game.screen !== 'combat' || combat.phase !== 'player') return;
  combat.phase = 'enemy';
  combat.selectedIndex = -1;
  discardHand(combat);
  const actors = combat.enemies.filter((e) => !e.dead);
  actors.forEach((enemy, i) => {
    setTimeout(() => {
      if (game.screen !== 'combat') return;
      resolveEnemyIntent(game, enemy);
      if (checkRunEnd(game)) return;
      if (i === actors.length - 1) {
        setTimeout(() => {
          if (game.screen === 'combat' && !checkCombatEnd(game)) {
            startPlayerTurn(game);
          }
        }, 420);
      }
    }, 380 * (i + 1));
  });
  if (actors.length === 0) startPlayerTurn(game);
}

export function resolveEnemyIntent(game, enemy) {
  const { run, combat } = game;
  if (enemy.dead || !enemy.intent) return;
  const intent = enemy.intent;
  enemy.intent = null;
  switch (intent.kind) {
    case 'hit':
    case 'ram':
      if (intent.lane === combat.lane) {
        applyDamageToPlayer(game, intent.amount);
      } else {
        addFloater(combat, PLAYER_X, LANE_Y[intent.lane] - 6, 'MISS', '#14213D', 30);
      }
      if (intent.kind === 'ram') enemy.lane = combat.lane;
      break;
    case 'volley':
      applyDamageToPlayer(game, intent.amount);
      break;
    case 'charge':
      addFloater(combat, ENEMY_X, LANE_Y[enemy.lane] - 6, 'CHARGING…', '#D64541', 26);
      break;
    case 'shield': {
      const ally = combat.enemies.find((e) => e.uid === intent.targetUid && !e.dead) || enemy;
      ally.block += intent.amount;
      addFloater(combat, ENEMY_X, LANE_Y[ally.lane] - 6,
        `+${intent.amount} SHIELD`, '#0E7C86', 26);
      playShieldSound();
      break;
    }
    case 'jam':
      combat.discardPile.push(makeCardInstance('junk'));
      showToast(game, 'JAMMED: +1 JUNK IN DISCARD');
      break;
    case 'summon': {
      const lane = [0, 1, 2].find(
        (l) => !combat.enemies.some((e) => !e.dead && e.lane === l)) ?? 0;
      const drone = spawnEnemy('scavDrone', lane, 12);
      chooseEnemyIntent(drone, combat.lane, run.rng, combat.enemies);
      combat.enemies.push(drone);
      showToast(game, 'THE CORE SUMMONS A DRONE');
      break;
    }
    case 'stunned':
    default:
      break;
  }
}

export function checkCombatEnd(game) {
  const { run, combat } = game;
  if (game.screen !== 'combat') return true;
  if (run.hull <= 0) return checkRunEnd(game);
  if (combat.enemies.every((e) => e.dead)) {
    combat.phase = 'over';
    const node = nodeById(run.mapNodes, run.currentNodeId);
    run.stats.nodesCleared += 1;
    if (node.type === 'final') {
      game.screen = 'win';
      playWinJingle();
    } else {
      game.reward = {
        choices: rollCardRewards(run.rng),
        moduleId: node.type === 'elite'
          ? rollModuleOffer(run.rng, run.modules) : null,
      };
      game.screen = 'reward';
      playCoinSound();
    }
    return true;
  }
  return false;
}

export function checkRunEnd(game) {
  if (game.run.hull <= 0) {
    game.run.hull = 0;
    game.screen = 'lose';
    playLoseJingle();
    return true;
  }
  return false;
}

export function chooseRewardCard(game, choiceIndex) {
  const cardId = game.reward.choices[choiceIndex];
  if (cardId) game.run.deck.push(makeCardInstance(cardId));
  finishReward(game);
}

export function skipRewardCard(game) {
  game.run.credits += 15;
  finishReward(game);
}

function finishReward(game) {
  if (game.reward.moduleId) {
    game.run.modules.push(game.reward.moduleId);
    showToast(game, `MODULE INSTALLED: ${MODULE_LIBRARY[game.reward.moduleId].name}`);
  }
  game.reward = null;
  game.screen = 'map';
}

// --- Non-combat rooms -------------------------------------------------

export function enterNode(game, node) {
  const { run } = game;
  run.currentNodeId = node.id;
  run.visitedNodeIds.push(node.id);
  if (node.type === 'fight' || node.type === 'elite' || node.type === 'final') {
    startCombatForNode(game, node);
  } else if (node.type === 'shop') {
    game.shop = {
      cardOffers: rollCardRewards(run.rng),
      moduleId: rollModuleOffer(run.rng, run.modules),
      sold: [],
    };
    game.screen = 'shop';
  } else if (node.type === 'repair') {
    game.screen = 'repair';
  } else if (node.type === 'event') {
    game.event = rollEventChoice(run.rng);
    game.screen = 'event';
  }
}

export function resolveRepairChoice(game, choice) {
  const { run } = game;
  if (choice === 'heal') {
    const amount = Math.round(run.maxHull * 0.3);
    run.hull = Math.min(run.maxHull, run.hull + amount);
    showToast(game, `HULL REPAIRED +${amount}`);
  } else if (choice === 'upgrade') {
    const upgradable = run.deck.filter((c) => !c.upgraded && c.id !== 'junk');
    if (upgradable.length > 0) {
      const pick = upgradable[Math.floor(run.rng() * upgradable.length)];
      upgradeCard(pick);
      showToast(game, `UPGRADED: ${pick.id.toUpperCase()}+`);
    }
  }
  run.stats.nodesCleared += 1;
  game.screen = 'map';
}

export const SHOP_PRICES = { card: 40, module: 70, remove: 50 };

export function buyShopItem(game, kind, index = 0) {
  const { run, shop } = game;
  const key = `${kind}-${index}`;
  if (shop.sold.includes(key)) return;
  if (kind === 'card') {
    if (run.credits < SHOP_PRICES.card) return showToast(game, 'NOT ENOUGH CREDITS');
    run.credits -= SHOP_PRICES.card;
    run.deck.push(makeCardInstance(shop.cardOffers[index]));
  } else if (kind === 'module' && shop.moduleId) {
    if (run.credits < SHOP_PRICES.module) return showToast(game, 'NOT ENOUGH CREDITS');
    run.credits -= SHOP_PRICES.module;
    run.modules.push(shop.moduleId);
  } else if (kind === 'remove') {
    if (run.credits < SHOP_PRICES.remove) return showToast(game, 'NOT ENOUGH CREDITS');
    const removable = run.deck.filter((c) => c.id === 'junk' || c.id === 'pulse');
    const victim = removable[0] || run.deck[0];
    run.deck.splice(run.deck.indexOf(victim), 1);
    run.credits -= SHOP_PRICES.remove;
  } else {
    return;
  }
  shop.sold.push(key);
  playCoinSound();
}

export function leaveRoomToMap(game) {
  game.run.stats.nodesCleared += 1;
  game.screen = 'map';
}

export function resolveEventChoice(game, choiceIndex) {
  const { run } = game;
  const effect = game.event.choices[choiceIndex].effect;
  if (effect === 'creditsJunk') {
    run.credits += 40;
    run.deck.push(makeCardInstance('junk'));
  } else if (effect === 'hullModule') {
    run.hull -= 8;
    const moduleId = rollModuleOffer(run.rng, run.modules);
    if (moduleId) run.modules.push(moduleId);
  } else if (effect === 'heal12') {
    run.hull = Math.min(run.maxHull, run.hull + 12);
  } else if (effect === 'credits55') {
    run.credits += 55;
  } else if (effect === 'upgradeRandom') {
    const upgradable = run.deck.filter((c) => !c.upgraded && c.id !== 'junk');
    if (upgradable.length > 0) {
      upgradeCard(upgradable[Math.floor(run.rng() * upgradable.length)]);
    }
  } else if (effect === 'addOvercharge') {
    run.deck.push(makeCardInstance('overcharge'));
  }
  game.event = null;
  if (checkRunEnd(game)) return;
  run.stats.nodesCleared += 1;
  game.screen = 'map';
}
