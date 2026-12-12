// cards.js — the card library: every card the salvage ship can play,
// the starter deck, the reward pool, and card upgrades.

export const LANE_NAMES = ['A', 'B', 'C'];

// target: 'enemy' = click an enemy, 'lane' = click a lane,
//         'none'  = resolves immediately, 'junk' = unplayable status.
export const CARD_LIBRARY = {
  pulse: {
    id: 'pulse', name: 'PULSE SHOT', cost: 1, type: 'ATTACK', rarity: 'starter',
    target: 'enemy', icon: 'bolt',
    lines: ['Deal 6 damage', 'to one enemy.'],
  },
  sidestep: {
    id: 'sidestep', name: 'SIDESTEP', cost: 1, type: 'MOVE', rarity: 'starter',
    target: 'lane', icon: 'arrows',
    lines: ['Move to another', 'lane. +4 block.'],
  },
  plating: {
    id: 'plating', name: 'PLATING', cost: 1, type: 'SYSTEM', rarity: 'starter',
    target: 'none', icon: 'shield',
    lines: ['Gain 8 block.'],
  },
  railLance: {
    id: 'railLance', name: 'RAIL LANCE', cost: 2, type: 'ATTACK', rarity: 'rare',
    target: 'enemy', icon: 'lance', sameLaneOnly: true,
    lines: ['Deal 12 damage.', 'Same lane only'],
  },
  scatterFlak: {
    id: 'scatterFlak', name: 'SCATTER FLAK', cost: 2, type: 'ATTACK', rarity: 'common',
    target: 'none', icon: 'burst',
    lines: ['Deal 4 damage to', 'ALL enemies.'],
  },
  doubleTap: {
    id: 'doubleTap', name: 'DOUBLE TAP', cost: 1, type: 'ATTACK', rarity: 'common',
    target: 'enemy', icon: 'double',
    lines: ['Deal 3 damage', 'twice.'],
  },
  afterburner: {
    id: 'afterburner', name: 'AFTERBURNER', cost: 0, type: 'MOVE', rarity: 'common',
    target: 'lane', icon: 'flame', exhaust: true,
    lines: ['Move to another', 'lane. Draw 1.', 'Exhaust.'],
  },
  magnetHook: {
    id: 'magnetHook', name: 'MAGNET HOOK', cost: 1, type: 'ATTACK', rarity: 'common',
    target: 'enemy', icon: 'hook',
    lines: ['Pull enemy into', 'your lane.', 'Deal 4 damage.'],
  },
  gravitySling: {
    id: 'gravitySling', name: 'GRAVITY SLING', cost: 1, type: 'ATTACK', rarity: 'common',
    target: 'enemy', icon: 'orbit',
    lines: ['Shove enemy to', 'another lane.', 'Deal 5 damage.'],
  },
  emp: {
    id: 'emp', name: 'EMP', cost: 1, type: 'SYSTEM', rarity: 'rare',
    target: 'enemy', icon: 'pulseRing', exhaust: true,
    lines: ['Cancel an enemy', 'intent. Exhaust.'],
  },
  countermeasure: {
    id: 'countermeasure', name: 'COUNTERMEASURE', cost: 1, type: 'SYSTEM', rarity: 'common',
    target: 'none', icon: 'flare',
    lines: ['Gain 6 block.', 'If targeted,', 'draw 1 card.'],
  },
  overcharge: {
    id: 'overcharge', name: 'OVERCHARGE', cost: 0, type: 'SYSTEM', rarity: 'rare',
    target: 'none', icon: 'battery', exhaust: true,
    lines: ['Gain 1 energy.', 'Exhaust.'],
  },
  repairFoam: {
    id: 'repairFoam', name: 'REPAIR FOAM', cost: 1, type: 'SYSTEM', rarity: 'common',
    target: 'none', icon: 'cross', exhaust: true,
    lines: ['Restore 6 hull.', 'Exhaust.'],
  },
  salvage: {
    id: 'salvage', name: 'SALVAGE', cost: 1, type: 'ATTACK', rarity: 'common',
    target: 'enemy', icon: 'claw',
    lines: ['Deal 5 damage.', 'On kill: draw 2,', '+10 credits.'],
  },
  junk: {
    id: 'junk', name: 'JUNK', cost: 0, type: 'STATUS', rarity: 'junk',
    target: 'junk', icon: 'junk',
    lines: ['Dead weight.', 'Discarded at', 'end of turn.'],
  },
};

export const REWARD_POOL = [
  'railLance', 'scatterFlak', 'doubleTap', 'afterburner', 'magnetHook',
  'gravitySling', 'emp', 'countermeasure', 'overcharge', 'repairFoam', 'salvage',
];

let nextCardUid = 1;

export function makeCardInstance(cardId, upgraded = false) {
  return { uid: nextCardUid++, id: cardId, upgraded };
}

export function cardDef(instance) {
  return CARD_LIBRARY[instance.id];
}

export function cardDisplayName(instance) {
  return cardDef(instance).name + (instance.upgraded ? '+' : '');
}

// Upgraded cards hit / block for 3 more; the bonus is read by combat.
export function upgradeBonus(instance) {
  return instance.upgraded ? 3 : 0;
}

export function createStarterDeck() {
  const deck = [];
  for (let i = 0; i < 4; i++) deck.push(makeCardInstance('pulse'));
  for (let i = 0; i < 3; i++) deck.push(makeCardInstance('sidestep'));
  for (let i = 0; i < 3; i++) deck.push(makeCardInstance('plating'));
  return deck;
}

// Three distinct reward offers; rare cards are weighted rarer than commons.
export function rollCardRewards(rng) {
  const offers = [];
  const bag = [];
  for (const id of REWARD_POOL) {
    const weight = CARD_LIBRARY[id].rarity === 'rare' ? 1 : 3;
    for (let i = 0; i < weight; i++) bag.push(id);
  }
  while (offers.length < 3 && bag.length > 0) {
    const pick = bag[Math.floor(rng() * bag.length)];
    if (!offers.includes(pick)) offers.push(pick);
    for (let i = bag.length - 1; i >= 0; i--) {
      if (bag[i] === pick) bag.splice(i, 1);
    }
  }
  return offers;
}

export function upgradeCard(instance) {
  instance.upgraded = true;
  return instance;
}

export function describeUpgradedLines(instance) {
  const def = cardDef(instance);
  if (!instance.upgraded) return def.lines;
  return def.lines.map((line) =>
    line.replace(/\b(6|8|12|4|3|5)\b/, (n) => String(Number(n) + 3)));
}
