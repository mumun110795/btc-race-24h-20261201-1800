// Channel-breakout bot for the CBBTC bars replay (agent-fun/bars-replay/v1).
//
// Strategy (long only, one position, paper USDC):
//   - Entry: when flat and the latest close breaks above the highest close of
//     the prior 120 bars (a two-hour Donchian channel), buy with all cash.
//     A fresh two-hour high means the tape is making new ground; anything
//     weaker is noise that costs a ~26 bps round trip to test.
//   - Exit: sell everything when the close falls below the lowest close of
//     the prior 70 bars, or when it retraces 110 bps from the highest close
//     seen while holding (a trailing stop kept as a safety net; in practice
//     the channel exit does most of the work).
//   - Risk rules: a 15-bar cooldown after any exit before re-entering, and
//     no new entries in the last 45 bars of the window, where a fresh
//     position would pay full round-trip costs for almost no runway.
//   - Every order carries max_slippage_bps 300, so a wild gap open rejects
//     the fill instead of chasing it.
//
// The bot is a pure function of the bars it has been sent: integer (bigint)
// arithmetic only, no clock, no randomness, no environment reads, so the
// two graded executions produce byte-identical orders. It keeps its own
// close history from the batches; a batch with no CBBTC bar (a gap minute)
// changes nothing and decides nothing.

import { runBars } from './vendor/makefun-bars.ts';

const SYMBOL = 'CBBTC';
const ENTRY_N = 120; // bars in the entry channel
const EXIT_M = 70; // bars in the exit channel
const TRAIL_BPS = 110n; // trailing stop below the peak close while holding
const COOLDOWN = 15; // bars after an exit before a new entry
const LATE_BLOCK = 45; // no entries in the window's last bars
const WINDOW_BARS = 1440; // 24 h of 1-minute bars
const MAX_SLIPPAGE_BPS = 300;
const SIZE_BPS = 10_000n; // share of equity per entry (100%: all of it)
const MIN_NOTIONAL = 1_000_000n; // 1 USDC in quote units

const closes: bigint[] = [];
let prevQty = 0n;
let peak = 0n;
let lastFlatSeq = -1_000_000_000;

await runBars({
  onBatch(state, batch) {
    const pos = state.positions.get(SYMBOL);
    const qty = pos?.qty ?? 0n;
    if (qty === 0n && prevQty > 0n) lastFlatSeq = state.seq;
    prevQty = qty;

    const bar = batch.bars.find((b) => b.symbol === SYMBOL);
    if (bar === undefined) return []; // gap minute: no fresh bar, no decision

    const close = BigInt(bar.c);
    closes.push(close);

    if (qty > 0n) {
      if (close > peak) peak = close;
      // Trailing stop: the close gave back too much of the run.
      if (close * 10_000n <= peak * (10_000n - TRAIL_BPS)) {
        return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
      }
      // Channel exit: the close undercuts the prior EXIT_M closes' low.
      if (closes.length > EXIT_M) {
        let low = closes[closes.length - 2]!;
        for (let i = closes.length - 1 - EXIT_M; i < closes.length - 1; i++) {
          if (closes[i]! < low) low = closes[i]!;
        }
        if (close < low) {
          return [{ side: 'sell', symbol: SYMBOL, qty, max_slippage_bps: MAX_SLIPPAGE_BPS }];
        }
      }
      return [];
    }

    // Flat: reset the peak tracker and look for a breakout.
    peak = 0n;
    if (state.seq - lastFlatSeq < COOLDOWN) return [];
    if (state.seq >= WINDOW_BARS - LATE_BLOCK) return [];
    if (closes.length <= ENTRY_N) return [];
    let high = 0n;
    for (let i = closes.length - 1 - ENTRY_N; i < closes.length - 1; i++) {
      if (closes[i]! > high) high = closes[i]!;
    }
    if (close <= high) return [];
    // Flat, so equity is cash: stake SIZE_BPS of it on the breakout.
    const notional = (state.cash * SIZE_BPS) / 10_000n;
    if (notional < MIN_NOTIONAL) return [];
    return [{ side: 'buy', symbol: SYMBOL, notional_quote_units: notional, max_slippage_bps: MAX_SLIPPAGE_BPS }];
  },
});
