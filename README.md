# Ember vs Frost — Twin Duel

[![make.fun competition](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![make.fun rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mekzibnn/ember-frost-duel/rank.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![make.fun reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mekzibnn/ember-frost-duel/reward.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)

A two-player fighting game for the [make.fun](https://make.fun)
**best-two-player-fighting-game-20261129-1200** competition. Two rivals meet
on a sunset shrine stage: **Ember**, a quick fire swordsman with a long thin
katana, against **Frost**, a heavy ice giant swinging a war hammer. Best of
3 rounds, 60 seconds each — first to 2 rounds takes the match.

## How it plays

- **Different reach, different risk.** Jab is fast and short and chains
  twice; Heavy is slow with long reach, big damage and knockback; the low
  kick from a crouch can only be blocked low.
- **Surge meter.** Attacking, taking hits and blocking fill the meter.
  At full meter, Ember throws a fireball and Frost calls down a ground
  ice wave.
- **Blocking.** Hold away from your rival to block (chip damage only);
  crouch + away blocks low kicks. A wrong block eats the full hit.
- **Feel.** Hit-stop on every connect, screen shake and a white flash on
  heavy hits, hit sparks with floating damage numbers, KO slow-motion,
  dash afterimages, and an 8-frame input buffer so attacks come out when
  you mean them.
- **Modes.** VS CPU (Frost driven by an AI that closes in, strikes in
  range, blocks sometimes and retreats at low HP) or 2P LOCAL on one
  keyboard.

## Controls

| | P1 — Ember | P2 — Frost |
| --- | --- | --- |
| Move | A / D | ← / → |
| Jump | W | ↑ |
| Crouch / low block | S | ↓ |
| Jab | F | , |
| Heavy | G | . |
| Surge (full meter) | H | / |
| Dash | Shift, or double-tap A / D | Shift, or double-tap ← / → |

Hold **away** from your rival to block. **Enter / Space** starts and
restarts, **P / Esc** pauses, **M** mutes. Mouse clicks work on the title
and match-end buttons.

## Tech

Vanilla canvas 2D, no libraries, no network requests, no external assets:
the stage, fighters and effects are all drawn procedurally from code, and
all sound is synthesized with WebAudio. Fixed-step 60 Hz simulation.
Screenshots are staged deterministically (`?shot=fight|title|surge|ko`
with a fixed seed) — see `shots.json`.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

## License

MIT — see [LICENSE](LICENSE).
