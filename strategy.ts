import type { BotState, Batch, OrderInput } from './vendor/makefun-bot.ts';

export const DEFAULT_PARAMS = {
  "mode": 1,
  "lookback": 2500,
  "dipMin": 0.25,
  "dipMax": 0.4,
  "flowCount": 6,
  "minBuys": 3,
  "minNet": 0.5,
  "age": 100000,
  "minAge": 50,
  "minReserve": 17,
  "maxReserve": 65,
  "maxCreatorBuy": 2.5,
  "maxBuyers": 4,
  "minBuyers": 0,
  "stake": 0.15,
  "minOrder": 0.011,
  "take": 0.2,
  "stop": 0.18,
  "hold": 600,
  "trail": 0.1,
  "arm": 0.1,
  "slip": 1800
};
type Params = typeof DEFAULT_PARAMS;
type Launch = { born: number; creator: string; own: number; buyers: Set<string>; bought: number; sold: number; dumped: boolean; used: boolean };

/** A single modest position per launch; all decisions use only the delivered prefix. */
export function createStrategy(p: Params = DEFAULT_PARAMS) {
  const tapes = new Map<string, {slot:number; price:number; buy:boolean; sol:number}[]>();
  const launches = new Map<string, Launch>();
  const held = new Map<string, { opened: number; peak: number; exit: boolean }>();
  let capital = 10;
  return {
    onHello(state: BotState) { capital = Number(state.hello.capital.lamports) / 1e9; },
    onBatch(state: BotState, batch: Batch): OrderInput[] {
      const touched = new Set<string>();
      for (const e of batch.events) {
        if (e.event === 'CreateEvent') launches.set(e.mint, { born: e.slot, creator: e.creator, own: 0, buyers: new Set(), bought: 0, sold: 0, dumped: false, used: false });
        const c = launches.get(e.mint);
        if (!c) continue;
        if (e.event === 'TradeEvent') {
          const tape = tapes.get(e.mint) ?? [];
          tape.push({slot:e.slot, price:Number(e.virtual_quote_reserves)/Number(e.virtual_token_reserves), buy:e.is_buy, sol:Number(e.sol_amount)/1e9});
          while (tape.length > 500 || (tape.length > 1 && tape[0].slot < e.slot - p.lookback)) tape.shift();
          tapes.set(e.mint,tape);
          const q = Number(e.sol_amount) / 1e9;
          if (e.is_buy) {
            c.bought += q;
            if (e.user === c.creator) c.own += q;
            else c.buyers.add(e.user);
          } else { c.sold += q; if (e.user === c.creator) c.dumped = true; }
          touched.add(e.mint);
        }
        if (e.event === 'CompleteEvent') c.used = true;
      }
      const pending = new Set([...state.pending.values()].map(x => x.order.mint));
      for (const f of batch.fills) {
        if (f.side === 'buy' && f.status === 'filled' && !held.has(f.mint)) held.set(f.mint, { opened: f.slot, peak: 0, exit: false });
      }
      for (const mint of held.keys()) if (!state.positions.has(mint) && !pending.has(mint)) held.delete(mint);
      const marks = new Map(batch.marks.map(m => [m.mint, m]));
      const out: OrderInput[] = [];
      const tx = Number(state.txFeeLamports()) / 1e9;
      // Liquidation values use impact-adjusted marks, after curve and transaction fees.
      for (const [mint, pos] of state.positions) {
        const h = held.get(mint);
        const curve = state.curves.get(mint);
        if (!h || !curve || curve.complete || pending.has(mint)) continue;
        const m = marks.get(mint) ?? curve;
        const q = Number(m.virtual_quote_reserves), t = Number(m.virtual_token_reserves);
        const tokens = Number(pos.token_amount);
        const gross = Math.min(tokens * q / (t + tokens), Number(m.real_quote_reserves));
        const value = gross * 0.9875 / 1e9 - tx;
        const cost = Number(pos.cost_lamports) / 1e9 + tx;
        h.peak = Math.max(h.peak, value);
        if (value >= cost * (1 + p.take) || value <= cost * (1 - p.stop) || batch.slot - h.opened >= p.hold || (p.mode === 0 && launches.get(mint)?.dumped) || (h.peak >= cost * (1 + p.arm) && value < h.peak * (1 - p.trail))) h.exit = true;
        if (h.exit) out.push({ side: 'sell', mint, token_amount: pos.token_amount, max_slippage_bps: 10000 });
      }
      let room = state.hello.caps.max_open_positions - state.committedPositionCount();
      let cash = state.freeCashLamports() - BigInt(out.length) * state.txFeeLamports();
      // Stop opening if cash losses alone reach 15% of initial capital; existing exits continue.
      if (Number(state.cash) / 1e9 < capital * 0.85) return out;
      for (const mint of touched) {
        if (room <= 0 || out.length >= Math.min(16, state.hello.caps.max_orders_per_batch)) break;
        const c = launches.get(mint)!;
        const age = batch.slot - c.born;
        const curve = state.curves.get(mint)!;
        const reserve = Number(curve.real_quote_reserves) / 1e9;
        if (p.mode === 0 && (c.used || age < p.minAge || age > p.age || curve.complete || c.dumped || c.own > p.maxCreatorBuy || c.buyers.size > p.maxBuyers || c.buyers.size < p.minBuyers || c.sold > c.bought * 0.25 || reserve < p.minReserve || reserve > p.maxReserve)) continue;
        if (p.mode === 1) {
          if (state.positions.has(mint) || pending.has(mint) || curve.complete || reserve < p.minReserve || reserve > p.maxReserve || age < p.minAge) continue;
          if (c.used) continue;
          const tape=tapes.get(mint)!;
          if(tape.length < p.flowCount) continue;
          const recent=tape.slice(-p.flowCount);
          const high=Math.max(...tape.map(t=>t.price));
          const last=tape[tape.length-1];
          const dip=1-last.price/high;
          if(dip < p.dipMin || dip > p.dipMax || !last.buy || recent.filter(t=>t.buy).length < p.minBuys || recent.reduce((s,t)=>s+(t.buy?t.sol:-t.sol),0)<p.minNet) continue;
        }
        const amount = BigInt(Math.floor(Math.min(p.stake * 1e9, Number(state.maxBuyLamports(mint)) * 0.97)));
        if (amount < BigInt(Math.floor(p.minOrder * 1e9)) || cash < amount + state.txFeeLamports() * 3n) continue;
        out.push({ side: 'buy', mint, quote_lamports: amount, max_slippage_bps: p.slip });
        c.used = true; room--; cash -= amount + state.txFeeLamports();
      }
      return out;
    },
  };
}
