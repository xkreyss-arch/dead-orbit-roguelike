// enemies.js — the hostile roster, encounter tables per map node,
// and chooseEnemyIntent: the telegraph every enemy shows before it acts.

import { LANE_NAMES } from './cards.js';

export const ENEMY_LIBRARY = {
  scavDrone:    { kind: 'scavDrone',    name: 'SCAV DRONE',    hp: 18, scale: 1 },
  rammer:       { kind: 'rammer',       name: 'RAMMER',        hp: 24, scale: 1 },
  lancer:       { kind: 'lancer',       name: 'LANCER',        hp: 20, scale: 1 },
  jammer:       { kind: 'jammer',       name: 'JAMMER',        hp: 16, scale: 1 },
  shieldBarge:  { kind: 'shieldBarge',  name: 'SHIELD BARGE',  hp: 30, scale: 1.1 },
  splitter:     { kind: 'splitter',     name: 'SPLITTER',      hp: 14, scale: 1 },
  hunterKiller: { kind: 'hunterKiller', name: 'HUNTER-KILLER', hp: 46, scale: 1.25 },
  mothershipCore: { kind: 'mothershipCore', name: 'MOTHERSHIP CORE', hp: 90, scale: 1.65 },
};

let nextEnemyUid = 1;

export function spawnEnemy(kind, lane, hpOverride = null) {
  const def = ENEMY_LIBRARY[kind];
  const hp = hpOverride === null ? def.hp : hpOverride;
  return {
    uid: nextEnemyUid++,
    kind,
    name: def.name,
    hp,
    maxHp: hp,
    lane,
    block: 0,
    scale: def.scale,
    intent: null,        // telegraphed action for this turn
    pendingHit: null,    // charged shot that fires next turn
    coreStep: 0,         // Mothership Core rotation counter
    flash: 0,            // white hit-flash timer
    shake: 0,            // hit-shake timer
    dead: false,
  };
}

// Encounter tables: deeper layers field meaner combinations.
const FIGHT_TABLES = [
  ['scavDrone', 'scavDrone'],
  ['scavDrone', 'rammer'],
  ['lancer', 'scavDrone'],
  ['jammer', 'rammer'],
  ['shieldBarge', 'scavDrone'],
  ['splitter', 'lancer'],
  ['shieldBarge', 'jammer', 'scavDrone'],
  ['rammer', 'lancer', 'scavDrone'],
];

export function spawnEncounterForNode(node, rng) {
  if (node.type === 'final') {
    return [spawnEnemy('mothershipCore', 1), spawnEnemy('scavDrone', 0)];
  }
  if (node.type === 'elite') {
    const escort = rng() < 0.5 ? 'scavDrone' : 'jammer';
    return [spawnEnemy('hunterKiller', 1), spawnEnemy(escort, rng() < 0.5 ? 0 : 2)];
  }
  const table = FIGHT_TABLES[Math.min(
    FIGHT_TABLES.length - 1,
    Math.floor(rng() * 3) + Math.max(0, node.layer - 1))];
  const lanes = [0, 1, 2].sort(() => rng() - 0.5);
  return table.map((kind, i) => spawnEnemy(kind, lanes[i % 3]));
}

function hitIntent(lane, amount, verb = 'HIT') {
  return { kind: 'hit', lane, amount, label: `${verb} ${LANE_NAMES[lane]} · ${amount}` };
}

// The intent is chosen at the start of the player's turn and shown in
// full, so the player always plans against known danger.
export function chooseEnemyIntent(enemy, playerLane, rng, allies) {
  if (enemy.pendingHit) {
    const charged = enemy.pendingHit;
    enemy.pendingHit = null;
    enemy.intent = hitIntent(charged.lane, charged.amount, charged.verb);
    return enemy.intent;
  }
  const roll = rng();
  switch (enemy.kind) {
    case 'scavDrone':
      enemy.intent = hitIntent(Math.floor(rng() * 3), 7);
      break;
    case 'rammer':
      enemy.intent = {
        kind: 'ram', lane: playerLane, amount: 10,
        label: 'RAM YOUR LANE · 10',
      };
      break;
    case 'lancer': {
      const lane = Math.floor(rng() * 3);
      enemy.pendingHit = { lane, amount: 16, verb: 'HIT' };
      enemy.intent = {
        kind: 'charge', lane, amount: 16,
        label: `CHARGE → HIT ${LANE_NAMES[lane]} · 16`,
      };
      break;
    }
    case 'jammer':
      enemy.intent = roll < 0.65
        ? { kind: 'jam', lane: null, amount: 0, label: 'JAM · +1 JUNK' }
        : hitIntent(Math.floor(rng() * 3), 5);
      break;
    case 'shieldBarge': {
      const weakest = allies
        .filter((a) => !a.dead)
        .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
      enemy.intent = roll < 0.6
        ? { kind: 'shield', lane: null, amount: 10, targetUid: weakest?.uid, label: 'SHIELD +10' }
        : hitIntent(Math.floor(rng() * 3), 6);
      break;
    }
    case 'splitter':
      enemy.intent = hitIntent(Math.floor(rng() * 3), 6);
      break;
    case 'hunterKiller':
      if (roll < 0.55) {
        enemy.intent = hitIntent(playerLane, 9);
      } else {
        const lane = Math.floor(rng() * 3);
        enemy.pendingHit = { lane, amount: 15, verb: 'HIT' };
        enemy.intent = {
          kind: 'charge', lane, amount: 15,
          label: `CHARGE → HIT ${LANE_NAMES[lane]} · 15`,
        };
      }
      break;
    case 'mothershipCore':
      enemy.intent = chooseCoreIntent(enemy, rng);
      break;
    default:
      enemy.intent = hitIntent(enemy.lane, 5);
  }
  return enemy.intent;
}

// The Core rotates: volley every lane, summon a drone, charge its
// cannon at one locked lane, then shield itself — repeat.
function chooseCoreIntent(enemy, rng) {
  const step = enemy.coreStep % 4;
  enemy.coreStep += 1;
  if (step === 0) {
    return { kind: 'volley', lane: null, amount: 6, label: 'VOLLEY · 6 ALL LANES' };
  }
  if (step === 1) {
    return { kind: 'summon', lane: null, amount: 0, label: 'SUMMON DRONE' };
  }
  if (step === 2) {
    const lane = Math.floor(rng() * 3);
    enemy.pendingHit = { lane, amount: 20, verb: 'CANNON' };
    return {
      kind: 'charge', lane, amount: 20,
      label: `CHARGE → CANNON ${LANE_NAMES[lane]} · 20`,
    };
  }
  return { kind: 'shield', lane: null, amount: 15, targetUid: enemy.uid, label: 'SHIELD +15' };
}

// Does this intent threaten the lane the player currently occupies?
export function intentTargetsLane(intent, lane) {
  if (!intent) return false;
  if (intent.kind === 'volley') return true;
  if (intent.kind === 'hit' || intent.kind === 'ram') return intent.lane === lane;
  return false;
}

export function anyIntentTargetsPlayer(enemies, playerLane) {
  return enemies.some((e) => !e.dead && intentTargetsLane(e.intent, playerLane));
}
