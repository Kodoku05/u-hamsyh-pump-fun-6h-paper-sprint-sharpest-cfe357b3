import { runBot } from './vendor/makefun-bot.ts';
import { createStrategy, DEFAULT_PARAMS } from './strategy.ts';

const strategy = createStrategy(DEFAULT_PARAMS);
await runBot({
  onHello(state) { strategy.onHello(state); },
  onBatch(state, batch) { return strategy.onBatch(state, batch); },
  onDone() {},
});
