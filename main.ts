import { runBot } from './vendor/makefun-bot.ts';
import { createStrategy, DEFAULT_PARAMS } from './strategy.ts';

// One deterministic decision per batch; inventory is also flattened by the harness at done.
const strategy = createStrategy(DEFAULT_PARAMS);
await runBot({
  onHello(state) { strategy.onHello(state); },
  onBatch(state, batch) { return strategy.onBatch(state, batch); },
  onDone() { /* The final account already includes the harness liquidation. */ },
});
