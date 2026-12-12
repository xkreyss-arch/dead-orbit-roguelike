# DEAD ORBIT

A lane-dodging roguelike deckbuilder on a paper mission chart.

Your salvage ship fights across three orbit lanes — **A, B, C**. Every
enemy telegraphs its intent before it acts (`HIT B · 12`,
`RAM YOUR LANE · 10`, `CHARGE → CANNON B · 20`), and the lane it will
hit lights up red. Your hand of cards is how you answer: sidestep to
another lane, raise plating, hook an enemy into your lane for a rail
lance shot, or EMP the intent away entirely. Energy limits how many
answers you can afford each turn.

Between fights you climb a branching map of rooms — FIGHT, ELITE,
REPAIR, SHOP, EVENT — choosing one card from three after every victory,
bolting on passive modules, and carrying your hull damage with you.
The run ends at the **FINAL CORE**: destroy the Mothership Core, or
join the debris field.

## How to play

- **Mouse:** click a card, then click an enemy (attack cards) or a lane
  (move cards). SYSTEM cards resolve immediately. Click END TURN when
  your plan is set.
- **Keyboard:** `1–5` pick a card, arrow keys / `Tab` aim, `Enter`
  plays it, `E` or `Space` ends the turn, `Esc` cancels, `M` mutes,
  `H` shows help, `R` starts a new run.
- Reward screens: `1–3` pick a card, `S` skips for credits. Map
  screens: click a highlighted room or press `1` / `2`.

## Running it

The game is static and fully offline — no network, no assets, all art
drawn in code on a 1280×800 canvas.

```sh
node serve.ts        # then open http://localhost:8080/
```

Screenshot presets (deterministic staged frames):
`?shot=cover`, `?shot=reward`, `?shot=map`, `?shot=final`.
Add `?seed=<number>` for a repeatable run.

## Structure

- `game/src/cards.js` — card library, starter deck, reward rolls
- `game/src/enemies.js` — enemy roster and intent telegraphs
- `game/src/run-map.js` — the branching map, modules, events
- `game/src/combat.js` — the turn engine and room resolution
- `game/src/render.js` — all canvas drawing
- `game/src/input.js` — mouse and keyboard control
- `game/src/state.js` — run/combat state, seeded RNG, drawing cards
- `game/src/audio.js` — synthesized WebAudio sound effects
- `game/src/main.js` — boot, animation loop, screenshot presets

## License

MIT — see `LICENSE`.
