// run-map.js — the branching mission chart: eight layers of rooms
// that end at the FINAL CORE, plus events and passive modules.

export const NODE_LABELS = {
  start: 'START',
  fight: 'FIGHT',
  elite: 'ELITE',
  repair: 'REPAIR',
  shop: 'SHOP',
  event: 'EVENT',
  final: 'FINAL CORE',
};

export const NODE_SUBTITLES = {
  start: 'Launch bay',
  fight: 'Hostile patrol',
  elite: 'Hunter-Killer',
  repair: '+30% hull or upgrade',
  shop: 'Cards · modules',
  event: 'Unknown signal',
  final: 'Mothership Core',
};

// Layer 0 is the launch bay at the bottom of the chart; layer 7 is the
// FINAL CORE at the top. Every node connects to both nodes above it,
// so each layer is a real route choice.
const LAYER_TYPES = [
  ['start'],
  ['fight', 'event'],
  ['fight', 'repair'],
  ['elite', 'fight'],
  ['shop', 'repair'],
  ['fight', 'event'],
  ['elite', 'repair'],
  ['final'],
];

export function buildRunMap() {
  const nodes = [];
  LAYER_TYPES.forEach((types, layer) => {
    types.forEach((type, slot) => {
      nodes.push({
        id: `L${layer}-${slot}`,
        layer,
        slot,
        type,
        label: NODE_LABELS[type],
        subtitle: NODE_SUBTITLES[type],
      });
    });
  });
  return nodes;
}

export function nodeById(nodes, id) {
  return nodes.find((n) => n.id === id);
}

export function getReachableNodes(nodes, currentNodeId) {
  const current = nodeById(nodes, currentNodeId);
  if (!current) return [];
  return nodes.filter((n) => n.layer === current.layer + 1);
}

export function isReachable(nodes, currentNodeId, nodeId) {
  return getReachableNodes(nodes, currentNodeId).some((n) => n.id === nodeId);
}

// Passive modules: the run-long upgrades bolted onto the ship.
export const MODULE_LIBRARY = {
  ionPlating: {
    id: 'ionPlating', name: 'ION PLATING', icon: 'shield',
    text: 'Start each fight with 3 block.',
  },
  twinReactor: {
    id: 'twinReactor', name: 'TWIN REACTOR', icon: 'battery',
    text: '+1 energy on turn one of each fight.',
  },
  salvageArm: {
    id: 'salvageArm', name: 'SALVAGE ARM', icon: 'claw',
    text: 'Gain 10 credits per kill.',
  },
  gyroscope: {
    id: 'gyroscope', name: 'GYROSCOPE', icon: 'orbit',
    text: 'First SIDESTEP each turn is free.',
  },
};

export function rollModuleOffer(rng, ownedIds) {
  const pool = Object.keys(MODULE_LIBRARY).filter((id) => !ownedIds.includes(id));
  if (pool.length === 0) return null;
  return pool[Math.floor(rng() * pool.length)];
}

// Events: a distress signal with two priced choices. Effects are
// resolved by combat.js so this file stays pure data + routing.
export const EVENT_LIBRARY = [
  {
    id: 'derelict',
    title: 'DERELICT FREIGHTER',
    body: 'A dead freighter drifts across lane B, cargo pods still sealed.',
    choices: [
      { label: 'STRIP THE PODS', detail: '+40 credits, +1 JUNK in deck', effect: 'creditsJunk' },
      { label: 'SALVAGE THE CORE', detail: '-8 hull, gain a module', effect: 'hullModule' },
    ],
  },
  {
    id: 'beacon',
    title: 'OLD NAV BEACON',
    body: 'The beacon still pings a shortcut through the debris field.',
    choices: [
      { label: 'FOLLOW THE PING', detail: 'Restore 12 hull', effect: 'heal12' },
      { label: 'SELL THE CHART', detail: '+55 credits', effect: 'credits55' },
    ],
  },
  {
    id: 'shrine',
    title: 'DRIFTING WORKSHOP',
    body: 'An automated workshop offers one free refit, no questions.',
    choices: [
      { label: 'UPGRADE A CARD', detail: 'Random card gains +3', effect: 'upgradeRandom' },
      { label: 'TAKE THE BATTERIES', detail: 'Add OVERCHARGE to deck', effect: 'addOvercharge' },
    ],
  },
];

export function rollEventChoice(rng) {
  return EVENT_LIBRARY[Math.floor(rng() * EVENT_LIBRARY.length)];
}
