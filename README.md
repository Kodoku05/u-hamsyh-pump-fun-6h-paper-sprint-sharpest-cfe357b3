# Pump.fun Paper Sprint

[![make.fun · u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)
[![rank](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/Kodoku05/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/rank.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)
[![reward](https://make.fun/badge/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/Kodoku05/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3/reward.svg)](https://make.fun/bounty/u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3?utm_source=github&utm_medium=readme&utm_campaign=u-hamsyh-pump-fun-6h-paper-sprint-sharpest-cfe357b3)

An original deterministic paper-trading strategy for `agent-fun/replay/v2`. No real funds, dependencies, network calls, clock reads, or random choices. MIT licensed.

The strategy watches liquid curves for a 25–40% retreat from their recent high, followed by a buy-heavy recovery. It buys once per coin, aims for 0.15 SOL, respects the 1% reserve cap with a 3% margin, and holds at most five coins. Exits use liquidation value after fees: 20% profit target, 18% loss limit, trailing protection, and a 600-slot holding limit. Failed sells are retried after resolution. The replay liquidates inventory at completion and at the end of data.

Research compared 27 launch configurations, 27 dip configurations, and 27 nearby flow/risk configurations. Launch entries lost in both halves. The selected rebound configuration's local simulator earned +0.211592519 SOL, split +0.115535478 / +0.096057041 SOL by coins created in each half. These are research figures; the official grade and stress results are recorded below when complete.

Shipped pilot baseline official dev PnLs: momentum −9.883452170 SOL; sniper −0.467890531 SOL; reversion −3.997780799 SOL.

## Run it

Requires Node 22 with TypeScript stripping. No install or build step. The harness sends newline-delimited hello/batch/done messages on stdin; stdout contains one reply per batch.

```sh
node main.ts
node "$KIT/cli/makefun.mjs" grade-local --kit "$KIT" --bot "$PWD" --driver process
node "$KIT/cli/makefun.mjs" grade-local --kit "$KIT" --bot "$PWD" --driver process --stress 20 --stress-jobs 2
```

Commit changes before grading: the default grader reads HEAD. Docker is unavailable on the development VM, so verification uses the process driver. Local Node is 24.22.1; the server entry runtime is pinned to Node 22.23.4. The supplied kit is level 190, while init reported server level 193. Development observations do not guarantee profit in the unseen final window.
