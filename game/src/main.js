// main.js — boots DEAD ORBIT: creates the run, wires input, runs the
// animation loop, and stages the deterministic screenshot presets
// (?shot=cover|reward|map|final) used for the entry screenshots.

import { makeCardInstance } from './cards.js';
import { spawnEnemy } from './enemies.js';
import { createCombatState, createRunState } from './state.js';
import { enterNode } from './combat.js';
import { renderGame, renderFinalCore } from './render.js';
import { attachInput } from './input.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const game = {
  screen: 'map',
  run: null,
  combat: null,
  reward: null,
  shop: null,
  event: null,
  toast: '',
  toastAge: 99,
  help: false,
  frozen: false,
  time: 0,
  hits: [],
  hoverCardIndex: -1,
};

export function startNewRun(seed = (Date.now() % 2147483647)) {
  game.run = createRunState(seed);
  game.combat = null;
  game.reward = null;
  game.shop = null;
  game.event = null;
  game.toast = '';
  game.frozen = false;
  game.screen = 'map';
}

export function resizeCanvasToFit() {
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 480);
  canvas.style.width = `${Math.floor(1280 * scale)}px`;
  canvas.style.height = `${Math.floor(480 * scale)}px`;
}

// --- Deterministic screenshot presets ------------------------------------
// Each preset stages an exact mid-run moment with a fixed seed and a
// frozen animation clock, so screenshots repeat byte-for-byte.

function stagedRun({ hull, credits, modules, currentNodeId, visited }) {
  const run = createRunState(20261212);
  run.hull = hull;
  run.credits = credits;
  run.modules = modules;
  run.currentNodeId = currentNodeId;
  run.visitedNodeIds = visited;
  return run;
}

function stagedCombat(run, { handIds, drawCount, discardCount, energy, block }) {
  const filler = ['pulse', 'sidestep', 'plating', 'doubleTap', 'scatterFlak',
    'magnetHook', 'countermeasure', 'salvage', 'afterburner', 'gravitySling',
    'pulse', 'plating', 'sidestep', 'pulse'];
  const hand = handIds.map((id) => makeCardInstance(id));
  const drawPile = filler.slice(0, drawCount).map((id) => makeCardInstance(id));
  const discardPile = filler.slice(0, discardCount).map((id) => makeCardInstance(id));
  run.deck = [...hand, ...drawPile, ...discardPile];
  const combat = createCombatState(run, []);
  combat.hand = hand;
  combat.drawPile = drawPile;
  combat.discardPile = discardPile;
  combat.energy = energy;
  combat.block = block;
  combat.turn = 3;
  return combat;
}

function loadCoverPreset() {
  game.run = stagedRun({
    hull: 34, credits: 40,
    modules: ['ionPlating', 'twinReactor'],
    currentNodeId: 'L2-0', visited: ['L0-0', 'L1-0', 'L2-0'],
  });
  game.combat = stagedCombat(game.run, {
    handIds: ['pulse', 'sidestep', 'plating', 'doubleTap', 'afterburner'],
    drawCount: 12, discardCount: 4, energy: 2, block: 8,
  });
  const scav = spawnEnemy('scavDrone', 0);
  scav.intent = { kind: 'hit', lane: 0, amount: 7, label: 'HIT A · 7' };
  const rammer = spawnEnemy('rammer', 1);
  rammer.hp = 10;
  rammer.intent = { kind: 'ram', lane: 1, amount: 10, label: 'RAM YOUR LANE · 10' };
  const barge = spawnEnemy('shieldBarge', 2);
  barge.intent = { kind: 'shield', lane: null, amount: 10, targetUid: rammer.uid, label: 'SHIELD +10' };
  game.combat.enemies = [scav, rammer, barge];
  game.combat.lane = 1;
  game.combat.displayLane = 1;
  game.combat.selectedIndex = 1; // SIDESTEP raised, dashed line to lane A
  game.combat.targetLane = 0;
  game.combat.floaters = [
    { x: 696, y: 148, text: '-14', color: '#FF6B35', size: 46, age: 0 },
  ];
  game.screen = 'combat';
}

function loadRewardPreset() {
  loadCoverPreset();
  game.combat.hand = game.combat.hand.slice(0, 3);
  game.combat.selectedIndex = -1;
  game.combat.floaters = [];
  game.reward = { choices: ['railLance', 'emp', 'afterburner'], moduleId: null };
  game.screen = 'reward';
}

function loadMapPreset() {
  loadCoverPreset();
  game.combat.selectedIndex = -1;
  game.combat.floaters = [];
  game.screen = 'map';
}

function loadFinalCorePreset() {
  game.run = stagedRun({
    hull: 12, credits: 85,
    modules: ['ionPlating', 'twinReactor', 'salvageArm'],
    currentNodeId: 'L7-0',
    visited: ['L0-0', 'L1-0', 'L2-0', 'L3-1', 'L4-0', 'L5-0', 'L6-1', 'L7-0'],
  });
  game.combat = stagedCombat(game.run, {
    handIds: ['emp', 'railLance', 'sidestep', 'pulse', 'plating'],
    drawCount: 8, discardCount: 9, energy: 3, block: 6,
  });
  const core = spawnEnemy('mothershipCore', 1);
  core.hp = 64;
  core.intent = { kind: 'hit', lane: 1, amount: 20, label: 'CANNON B · 20' };
  const drone = spawnEnemy('scavDrone', 0, 12);
  drone.intent = { kind: 'hit', lane: 0, amount: 7, label: 'HIT A · 7' };
  game.combat.enemies = [drone, core];
  game.combat.lane = 1;
  game.combat.displayLane = 1;
  game.combat.selectedIndex = 1; // RAIL LANCE aimed at the Core
  game.combat.targetEnemyUid = core.uid;
  game.combat.floaters = [
    { x: 598, y: 148, text: '-12', color: '#FF6B35', size: 46, age: 0 },
  ];
  game.screen = 'combat';
}

export function loadScreenshotPreset(name) {
  if (name === 'cover') loadCoverPreset();
  else if (name === 'reward') loadRewardPreset();
  else if (name === 'map') loadMapPreset();
  else if (name === 'final') loadFinalCorePreset();
  else return false;
  game.frozen = true;
  game.time = 0;
  game.toast = '';
  return true;
}

// --- Animation loop --------------------------------------------------------

let lastTimestamp = 0;

function updateAnimations(dt) {
  if (game.frozen) return;
  game.time += dt;
  game.toastAge += dt;
  const { combat } = game;
  if (!combat) return;
  combat.floaters = combat.floaters.filter((f) => (f.age += dt) < 0.9);
  combat.snapCards = combat.snapCards.filter((s) => (s.age += dt) < 0.24);
  combat.displayLane += (combat.lane - combat.displayLane) *
    Math.min(1, dt * 10);
  if (Math.abs(combat.lane - combat.displayLane) < 0.01) {
    combat.displayLane = combat.lane;
  }
  combat.shake = Math.max(0, combat.shake - dt);
  for (const enemy of combat.enemies) {
    enemy.flash = Math.max(0, enemy.flash - dt);
    enemy.shake = Math.max(0, enemy.shake - dt);
  }
}

function frame(timestamp) {
  const dt = Math.min(0.05, (timestamp - lastTimestamp) / 1000 || 0.016);
  lastTimestamp = timestamp;
  updateAnimations(dt);
  ctx.save();
  if (game.combat && game.combat.shake > 0 && !game.frozen) {
    ctx.translate(Math.sin(game.time * 70) * 4, Math.cos(game.time * 63) * 3);
  }
  renderGame(ctx, game);
  renderFinalCore(ctx, game);
  ctx.restore();
  requestAnimationFrame(frame);
}

export function bootGame() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!shot || !loadScreenshotPreset(shot)) {
    const seed = params.get('seed');
    startNewRun(seed ? Number(seed) : undefined);
    if (params.get('autostart') === 'fight') {
      enterNode(game, game.run.mapNodes.find((n) => n.id === 'L1-0'));
    }
  }
  attachInput(canvas, game, () => startNewRun());
  resizeCanvasToFit();
  window.addEventListener('resize', resizeCanvasToFit);
  window.__deadOrbit = game; // headless test hook
  requestAnimationFrame(frame);
}

bootGame();
