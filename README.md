# Ember vs Frost — Twin Duel

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mekzibnn/ember-frost-duel/rank.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/mekzibnn/ember-frost-duel/reward.svg)](https://make.fun/competitions/best-two-player-fighting-game-20261129-1200)

A two-player fighting game in vanilla Canvas 2D — no engine, no assets,
no network. Ember, the crimson swordsman, duels Frost, the ice-hammer
giant, on a sunset shrine stage: torii gate, pagoda, stone lanterns,
a sakura tree shedding petals, torchlight and fireflies.

## The fight

Best of 3 rounds, 60-second timer. Jab chains, heavy, low kick (beats a
standing block), air attacks, dash, block (hold away — crouch to block
lows), chip damage on block, counter-hits deal bonus damage, a Surge
meter that fills as you fight, and Rage below 25% HP.

**New in v5:** a 4-fighter roster — **Gale** (storm scythe, fastest) and
**Boulder** (living mountain, hardest hits) join Ember and Frost — with
a character select screen: pick your fighter, then P2 / the CPU picks,
and the fight uses the chosen pair. Every fighter has its own moves,
Surge projectile, and colors.

**New in v4:** real body volume — tapered limbs with elbows and knees,
gripping fists with fingers, visible faces (sharp eyes, brows, mouths
that gasp and grin) — plus a working TRAINING mode with live frame
data, and a true layered flame for Ember's fireball.

**New in v3:** fully detailed fighters (layered shaded kimono and armor,
visible eyes, hamon katana edge, rune hammer, gripping hands, boots),
a layered stage (sakura + falling petals, torii, pagoda, lanterns,
torches, wood floor, foreground grass and rocks), and cinematic
effects — impact frames, debris shards, speed lines, dash afterimages,
and a big flame-tongued fireball.

## Controls

| P1 — Ember | P2 — Frost |
|---|---|
| A / D — move | ← / → — move |
| W — jump | ↑ — jump |
| S — crouch / low block | ↓ — crouch / low block |
| F — jab | , — jab |
| G — heavy | . — heavy |
| H — Surge (full meter) | / — Surge (full meter) |
| Shift / double-tap — dash | double-tap ← / → — dash |

Hold away from your rival to block. P / Esc pauses, M mutes. Click
the mode buttons or press 1 / 2 / 3 on the title screen; Enter opens
the character select, where you pick with a click, 1–4, or arrows +
Enter.

## Modes

- **VS CPU** — the AI blocks, whiff-punishes, surges and anti-airs.
- **TRAINING** — Frost is a passive dummy that blocks; his HP refills
  so practice never ends. The HUD shows live frame data for your last
  move: name, startup / active / recovery, damage, and advantage on
  hit or on block.
- **2P LOCAL** — two players, one keyboard, one screen.

## Run it

Serve the folder and open `game/index.html`, or run `node serve.ts`
and open http://localhost:8080. Screenshots are deterministic:
`?shot=fight|title|surge|ko&seed=N`.

## Screenshots

The four staged shots in `screenshots/` (cover first):

- `1-fight.jpg` — Gale's Storm Dive, counter-hit, `-15` — Chain Scythe over the burst vs Boulder.
- `2-title.jpg` — character select: 4 fighters, mode row (VS CPU / TRAINING / 2P LOCAL), training frame-data line, controls — over the shrine stage.
- `3-surge.jpg` — Gale's Rage Surge Tempest Bolt flying at Frost.
- `4-ko.jpg` — match end: Ember wins, Frost down, `PERFECT!`.

Regenerate them from the local server with a headless browser at
1280x720, waiting for `window.__shotReady`, JPEG quality ~0.85.
