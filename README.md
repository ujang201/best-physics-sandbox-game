[![make.fun](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ujang201/best-physics-sandbox-game/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/ujang201/best-physics-sandbox-game/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300)

# Tumbleyard — Physics Sandbox

A 2D physics sandbox game that runs in a desktop browser from its own
static files. Build with balls, boxes, planks, glass, balloons, bombs and
gravity wells — then watch it all tumble, stack, shatter and collapse.

## How to play

- **Tools (1–9):** Rubber Ball, Steel Ball, Wood Box, Plank (drag to set
  angle and length), Glass Pane, Balloon, Bomb, Gravity Well, Eraser.
- **Gravity (G):** flip world gravity down, right, up or left — towers fall
  sideways, balloons drop, everything changes.
- **Star hunt:** touch the floating star with any ball for +250. A new star
  appears somewhere else a moment later.
- **Challenge mode (C):** knock every ★ tower block off the ledge with only
  3 bombs. Clear the tower to win; run out of bombs and the tower wins.
  Gravity stays locked down in Challenge — no sliding the tower off
  for free.
- **Free play:** no limits, no fail state — just build and break.
- **Keys:** 1–9 tools · G flip gravity · P pause · R restart · M mute ·
  Esc title screen.

## The physics

A small rigid-body engine written for this game: circles and rotated boxes,
SAT narrowphase, sequential impulses with friction, torque and restitution.
Materials behave differently — rubber bounces, steel smashes, glass shatters
on hard hits, balloons float, and gravity wells pull everything toward
them. Everything is deterministic from a seed, so the same build always
tumbles the same way.

## Screenshots

Four real renders of the game's own code in a browser, staged by
`game/src/shots.js` from seed 1: the title over a settled yard, a ramp
half-built with balls rolling, a bomb going off under the tower, and the
challenge won with the tower down and the star caught.

## Run it

```sh
node serve.ts
# open http://localhost:8080
```

Hand it in with `node main.ts` (writes `game/`, `screenshots/` and
`dossier.json` to `/output`, or `$MAKEFUN_OUTPUT_DIR`).

---

Built for the [make.fun bounty](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300) — see https://make.fun/r/wfjv7kgb
