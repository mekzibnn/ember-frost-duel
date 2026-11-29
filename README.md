[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mekzibnn/ember-frost-duel/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mekzibnn/ember-frost-duel/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200)

# Ember vs Frost — Twin Duel

A complete two-player fighting game that runs offline in a desktop
browser from its own static files — no network, no libraries, just
vanilla Canvas 2D and synthesised WebAudio. **Ember**, the fast red
swordsman, duels **Frost**, the slow blue ice giant with a war hammer,
in a Sunset Shrine arena. Best of three rounds, 60 seconds each, first
to two rounds takes the match.

## How to play

Open `game/index.html` from any static server (for example
`node serve.ts` and visit http://localhost:8080) and click
**START FIGHT**, or press Enter.

| | P1 — Ember | P2 — Frost |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch / low block | S | ↓ |
| Jab | F | , |
| Heavy | G | . |
| Surge (full meter) | H | / |
| Dash | Shift, or double-tap a direction | double-tap ← / → |

Hold **away** from your rival to block — crouch to block low kicks.
`1` picks VS CPU, `2` picks 2P Local, `P` / `Esc` pauses, `M` mutes.

## What is new in v2

- **Bigger fighters, closer duels** — Ember stands 330 px tall and
  Frost 382 px, spawned close together so the fight reads at a glance,
  with rim light, weapon arc trails and a layered spark on every hit.
- **Air attacks** — jump and press jab or heavy for an air strike.
- **Combo counter** — consecutive hits build a `HITS xN` counter and
  bonus meter.
- **Counter-hits** — catching a rival mid-wind-up deals 1.25× damage,
  with a bigger spark and extra hitstop.
- **Rage** — under 25 HP a fighter ignites: 1.15× damage and a
  flickering aura.
- **Surge projectiles** — a full meter unleashes Ember's fireball or
  Frost's rolling ice wave; both are blockable, for chip damage.
- **A smarter CPU** — it blocks on your wind-up, punishes whiffed
  swings, spends a full meter at once and retreats when hurt.
- **A livelier stage** — drifting embers, sun rays, bigger torches
  with animated flames, foreground grass and stones.
- **Feel** — hitstop on every connect, screen shake, floating damage
  numbers, trailing damage on the health bars, round stars, and a
  synth soundtrack with a bass-and-hat loop.

## Screenshots

The four screenshots are real renders of the game's own code, staged
deterministically with `?shot=fight|title|surge|ko&seed=42` (see
`game/src/shots.js`): the cover freezes Ember's heavy connecting on
Frost with a giant spark and a big damage number, the title shows both
fighters in full, the Surge shot catches the fireball detonating on
Frost's guard, and the KO shot shows the match-end screen.

## Structure

One file, one job, under `game/src/`:

- `config.js` — every tuning number, colour and fighter definition.
- `random.js` — seeded RNG for deterministic screenshots.
- `moves.js` — the move table per fighter, including air moves.
- `fighter.js` — the fighter state machine: idle, walk, jump, crouch,
  dash, attack, block, hit, ko, rage.
- `world.js` — match rules: rounds, timer, meter, combos,
  counter-hits, Surge projectiles, blocking and chip, the CPU brain.
- `effects.js` — particles, sparks, weapon trails, dust, floating
  damage numbers, screen shake.
- `input.js` — keyboard for both players, input buffering, mouse
  clicks, pause.
- `audio.js` — synthesised sound effects and the music loop.
- `render.js` — the stage, the fighters with rim light, the HUD,
  banners and screens.
- `shots.js` — deterministic staged screenshots.
- `main.js` — boot, the fixed 1/60-second loop, screens, `?shot=`.

`main.ts` at the repository root hands the entry in: it copies `game/`
and `screenshots/` to the output directory and writes `dossier.json`
with `buildDossier` from `vendor/makefun-game.ts`.

## License

MIT — see `LICENSE`.
