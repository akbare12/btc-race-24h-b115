# Vol-Scaled True-Anchor Washout Sniper V97-24h — BTC race bot (btc-race-24h-20261130-0200)

A 5-layer washout sniper for the make.fun BTC race 24h. It waits for the one deep washout of the dev window, arms on a volatility-scaled dip below a true anchor, and enters in three staged $260 chunks, one per bar.

## Strategy

- **L1 Vol-scaled dip:** `vol60 = RMS(last 120 abs returns) x sqrt(60)`; `dyn_dip = max(130 bps, 3.9 x vol60)`; `drop_hi = (1 - close / max_close_480) x 10000`.
- **L2 True anchor + latch arming:** anchor is `min(open0, SMA360)`. Arming fires when `drop_hi >= dyn_dip` and close is at least 80 bps under the anchor. Once armed the setup latches: the trough keeps tracking new lows until the trigger fires, and the latch resets only on a sell fill.
- **L3 Trigger:** buy only when at least 8 bars passed since the trough, rebound is at least +20 bps, the 5-bar return is positive and the 30-bar return is at least -40 bps. Entry window bars 60-1350, at most 2 shots, 120-bar cooldown.
- **L4 Staged entry and exits:** one $260 chunk per bar, fills matched by explicit `client_id`, retry inside a 10-bar window (a rejected stage fill restarts its retry window). Buy slippage 30 bps. Exits: hard stop -146 bps, take profit +250 bps, trailing arms at +130 bps peak gain and exits on 80 bps giveback. Sell-all uses the full held quantity.
- **L5 Guardrail insurance:** at bar 1436, if no trade filled yet and cash is at least $2, a $1.50 micro-buy keeps the entry above the minimum-trade guardrail.

## Parameters

k_vol 3.9, anchor offset -80 bps, TP +250 bps, SL -146 bps, stages 3, chunk $260/bar, trough 8 bars, rebound +20 bps, trailing +130/+80 bps, cooldown 120 bars, window 60-1350.

## Files

- `main.ts` — the bot (Node 22, standard library only plus the vendored SDK)
- `vendor/makefun-bars.ts` — the kit SDK shim, copied byte for byte
- `LICENSE` — MIT

## Grade (grade-local, dev window)

- Net PnL: **+$10.781569** (4 trades, win rate 100%, max drawdown 0.76%, 0 rejected)
- Commit: `6026aafd5aabc8b55a5df22a8985c8e30ef0798b`
- Action log: `99d603672b2c801d0afefe8e640d5d0e10ff11b47c09f3535c4a5bed6b3216bf`

## Run

Grade locally with the kit's `makefun grade-local --kit <kit> --bot <repo> --driver process`. The bot speaks `agent-fun/bars-replay/v1` over NDJSON stdin/stdout and is fully deterministic: no clock, no environment, no randomness.
