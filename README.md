# Ashfall Court

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/afteronesix/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/afteronesix/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

**Ashfall Court** is an original dueling card game for the [make.fun](https://make.fun/bounty/best-card-game-20261218-0000) "Make the best card game" bounty. You face the Cinder Duchess across a burned palace table: three lanes each, four suits (Ember, Tide, Thorn, Gild), Aether to spend, and a hero life total to defend.

- **Court Chain** — play two cards of one suit in a turn and the second arrives +1/+1 and refunds 1 Aether.
- **Court Favor** — hold all three lanes in one suit for +2 power each.
- **Read her intent** — the Duchess telegraphs her next move on the midline every round; block the lane, trade the marked courtier, or race her.
- Keywords (Swift, Guard, Pierce, Lifedrain, Thorns), targeted edicts, a mulligan, three difficulties with different decks, synthesized sound, drifting ash, and full keyboard + mouse play. No network, no assets: every card is DOM and CSS.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Or hand the entry in exactly as the grader does:

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/` — the playable game as static files (`index.html`, `styles.css`, `src/` split by job: `cards.js` pool, `engine.js` rules, `ai.js` the Duchess, `render.js` table, `effects.js` sound/particles, `shots.js` screenshot scenes, `main.js` interaction)
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes `dossier.json`
- `screenshots/` — real renders of the game (table, title, victory, defeat)

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
