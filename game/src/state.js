// state.js — run state and combat state construction, the seeded
// random generator, deck shuffling and card drawing.

import { createStarterDeck } from './cards.js';
import { buildRunMap } from './run-map.js';

// Deterministic RNG so screenshot presets and seeded runs repeat exactly.
export function makeRng(seed) {
  let s = seed >>> 0 || 1;
  return function rng() {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffleDeck(pile, rng) {
  for (let i = pile.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [pile[i], pile[j]] = [pile[j], pile[i]];
  }
  return pile;
}

export function createRunState(seed) {
  return {
    seed,
    rng: makeRng(seed),
    hull: 50,
    maxHull: 50,
    credits: 40,
    deck: createStarterDeck(),
    modules: [],
    mapNodes: buildRunMap(),
    currentNodeId: 'L0-0',
    visitedNodeIds: ['L0-0'],
    stats: { turns: 0, nodesCleared: 0, cardsPlayed: 0, kills: 0, damageTaken: 0 },
  };
}

export function createCombatState(run, enemies) {
  const drawPile = shuffleDeck([...run.deck], run.rng);
  return {
    enemies,
    drawPile,
    hand: [],
    discardPile: [],
    exhaustPile: [],
    energy: 3,
    maxEnergy: 3,
    block: run.modules.includes('ionPlating') ? 3 : 0,
    lane: 1,            // the ship starts in lane B
    displayLane: 1,     // animated lane position for smooth glides
    turn: 0,
    phase: 'player',    // 'player' | 'enemy' | 'over'
    selectedIndex: -1,  // hand index awaiting a target
    targetEnemyUid: null,
    targetLane: 0,
    sidestepUsedThisTurn: false,
    floaters: [],       // rising damage numbers
    snapCards: [],      // cards animating into the discard pile
    shake: 0,
    message: '',
  };
}

// Draw into the hand, reshuffling the discard pile when the deck runs out.
export function drawCards(combat, run, count) {
  for (let i = 0; i < count; i++) {
    if (combat.drawPile.length === 0) {
      if (combat.discardPile.length === 0) return;
      combat.drawPile = shuffleDeck(combat.discardPile, run.rng);
      combat.discardPile = [];
    }
    combat.hand.push(combat.drawPile.pop());
  }
}

export function discardHand(combat) {
  combat.discardPile.push(...combat.hand);
  combat.hand = [];
  combat.selectedIndex = -1;
}

export function addFloater(combat, x, y, text, color, size = 40) {
  combat.floaters.push({ x, y, text, color, size, age: 0 });
}

export function totalDeckSize(run) {
  return run.deck.length;
}

// Shared battlefield geometry for the 1280x800 frame: three orbit
// lanes across the arena (above the hand tray), player left, enemies
// right. Lane centres are 144px apart so sprites, stat plates and
// intent pills stay large in absolute pixels.
export const LANE_Y = [140, 284, 428];
export const PLAYER_X = 330;
export const ENEMY_X = 880;
