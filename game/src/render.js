// render.js — DEAD ORBIT frame orchestrator. All drawing lives in
// semantic modules so no single file dominates the outline:
//   render-shared.js   palette, primitives, chart background
//   render-battle.js   lanes, player ship + ghost, intent, damage
//   render-enemies.js  shaded enemy sprites + name/HP stat plates
//   render-cards.js    hand of cards + deck/energy rail
//   render-screens.js  run map rail and every room screen
// This file only paints them in order for the current screen.

import { drawPaperBackground } from './render-shared.js';
import { renderBattlefield } from './render-battle.js';
import { drawDeckAndEnergyRail, renderHand } from './render-cards.js';
import {
  drawRunMapRail, drawToast, renderBigRunMap, renderEvent,
  renderFinalCoreBanner, renderHelpOverlay, renderRepair,
  renderRewardChoice, renderShop, renderWinLoseScreen,
} from './render-screens.js';

export { PALETTE } from './render-shared.js';

export function renderGame(ctx, game) {
  game.hits = [];
  drawPaperBackground(ctx);
  renderBattlefield(ctx, game);
  // hand only in combat: the tray-width hand would otherwise bleed
  // past the room panel into the deck / action corners
  if (game.screen === 'combat') renderHand(ctx, game);
  drawDeckAndEnergyRail(ctx, game);
  drawRunMapRail(ctx, game);
  if (game.screen === 'reward') renderRewardChoice(ctx, game);
  if (game.screen === 'map') renderBigRunMap(ctx, game);
  if (game.screen === 'shop') renderShop(ctx, game);
  if (game.screen === 'repair') renderRepair(ctx, game);
  if (game.screen === 'event') renderEvent(ctx, game);
  if (game.screen === 'win' || game.screen === 'lose') {
    renderWinLoseScreen(ctx, game);
  }
  if (game.help) renderHelpOverlay(ctx);
  drawToast(ctx, game);
}

// The Core itself is drawn by the battlefield; this banner names
// the stakes. Kept under its v1 export name for main.js.
export function renderFinalCore(ctx, game) {
  renderFinalCoreBanner(ctx, game);
}
