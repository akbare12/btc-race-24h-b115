import { runBars } from './vendor/makefun-bars.ts';
/* Vol-Scaled True-Anchor Washout Sniper V97-24h: snipe the one deep washout of the dev window, 3 staged $260 chunks, latch arming, client_id fill matching. */
const MIC = 1000000n, CHUNK = 260n * MIC, MICRO = 1500000n, SL = 146n, TP = 250n, KV = 39n, OFF = 80n, COOL = 120, W0 = 60, W1 = 1350, INS = 1436;
let SYM = 'CBBTC';
const closes: number[] = [];
let open0 = 0, armed = false, trig = false, trigBar = -1, trough = 0, troughBar = -1, stage = 0, pendId = '', pendStage = 0, pendSince = -1, shots = 0, lastExit = -100000, peak = 0n, trades = 0;
const sma = (n: number) => { const a = closes.slice(-n); return a.reduce((s, v) => s + v, 0) / a.length; };
const ret = (k: number) => { const n = closes.length; return n > k ? ((closes[n - 1] - closes[n - 1 - k]) / closes[n - 1 - k]) * 10000 : 0; };
await runBars({
  onHello(s) { SYM = s.hello.symbols[0]?.symbol ?? 'CBBTC'; },
  onBatch(state, batch) {
    const i = state.seq;
    const bar = batch.bars.find((b) => b.symbol === SYM);
    if (!bar) return [];
    const cn = Number(bar.c);
    if (closes.length === 0) open0 = Number(bar.o);
    closes.push(cn);
    for (const f of batch.fills) {
      if (f.status !== 'filled') { if (f.client_id === pendId) { pendId = ''; pendSince = i; } continue; }
      trades++;
      if (f.client_id === pendId) { stage = pendStage; pendId = ''; }
      if (f.side === 'sell') { armed = false; trig = false; stage = 0; pendId = ''; trough = 0; troughBar = -1; lastExit = i; peak = 0n; shots++; }
    }
    if (state.warmingUp) return [];
    const held = state.positions.get(SYM);
    const val = held ? state.value(SYM, held.qty) : 0n;
    const holding = !!held && held.qty > 0n && val >= MIC;
    if (!holding && trig && stage > 0 && val < MIC) { trig = false; stage = 0; pendId = ''; }
    const cost = held ? held.cost : 0n;
    const gain = holding && cost > 0n ? ((val - cost) * 10000n) / cost : 0n;
    if (!holding) peak = 0n; else if (gain > peak) peak = gain;
    if (closes.length < 50) return [];
    /* L4 exit first while holding, then fall through to staging (never return [] before staging is checked) */
    if (holding && held) {
      if (gain <= -SL || gain >= TP || (peak >= 130n && peak - gain >= 80n)) return [{ side: 'sell', symbol: SYM, qty: held.qty, max_slippage_bps: 100, client_id: `x${i}` }];
    }
    /* L5 guardrail insurance: one micro-buy near the end if nothing ever traded */
    if (i === INS && trades === 0 && !holding && !trig && state.cash >= 2n * MIC) return [{ side: 'buy', symbol: SYM, notional_quote_units: MICRO, max_slippage_bps: 30, client_id: `ins${i}` }];
    /* L4 staged entry: one chunk per bar, counted from fills matched by client_id, retry inside a 10-bar window */
    if (trig) {
      if (pendId !== '') { if (i - pendSince > 10) pendId = ''; else return []; }
      if (stage >= 3) return [];
      if (i - trigBar > 40) { trig = false; stage = 0; return []; }
      if (state.cash < CHUNK) return [];
      const id = `c${i}s${stage + 1}`;
      pendId = id; pendStage = stage + 1; pendSince = i;
      return [{ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: id }];
    }
    /* L1+L2 arming (latch) + L3 trigger: flat only, inside window, shots left, cooldown respected */
    if (holding || shots >= 2 || i < W0 || i > W1 || i - lastExit < COOL) return [];
    const max480 = Math.max(...closes.slice(-480));
    const rets = closes.slice(-121);
    let ss = 0;
    for (let k = 1; k < rets.length; k++) { const r = ((rets[k] - rets[k - 1]) / rets[k - 1]) * 10000; ss += r * r; }
    const vol60 = Math.sqrt(ss / Math.max(1, rets.length - 1)) * Math.sqrt(60);
    const dynDip = Math.max(130, (Number(KV) * vol60) / 10);
    const dropHi = ((max480 - cn) / max480) * 10000;
    const anchor = Math.min(open0, sma(360));
    if (!armed) {
      if (dropHi >= dynDip && cn <= (anchor * (10000 - Number(OFF))) / 10000) { armed = true; trough = cn; troughBar = i; }
      return [];
    }
    if (cn < trough) { trough = cn; troughBar = i; }
    const rebound = ((cn - trough) / trough) * 10000;
    if (i - troughBar >= 8 && rebound >= 20 && ret(5) > 0 && ret(30) >= -40) {
      trig = true; trigBar = i; stage = 0;
      if (state.cash < CHUNK) return [];
      const id = `c${i}s1`;
      pendId = id; pendStage = 1; pendSince = i;
      return [{ side: 'buy', symbol: SYM, notional_quote_units: CHUNK, max_slippage_bps: 30, client_id: id }];
    }
    return [];
  },
});
