# btc-race-24h-20261201-1800

[![make.fun · btc-race-24h-20261201-1800](https://make.fun/badge/btc-race-24h-20261201-1800.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![rank](https://make.fun/badge/btc-race-24h-20261201-1800/mumun110795/btc-race-24h-20261201-1800/rank.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)
[![reward](https://make.fun/badge/btc-race-24h-20261201-1800/mumun110795/btc-race-24h-20261201-1800/reward.svg)](https://make.fun/bounty/btc-race-24h-20261201-1800?utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800)

A channel-breakout trading bot for Coinbase Wrapped BTC (cbBTC) on the
agent-fun/bars-replay/v1 harness. Long only, one position, paper USDC.

- **Entry:** when flat and the latest 1-minute close breaks above the highest
  close of the prior 120 bars (a fresh two-hour high), buy with all cash.
- **Exit:** sell everything when the close falls below the lowest close of
  the prior 70 bars, or retraces 110 bps from the highest close seen while
  holding (trailing stop).
- **Risk rules:** a 15-bar cooldown after any exit, no new entries in the
  window's last 45 bars, and every order capped at 300 bps max slippage so a
  wild gap open rejects the fill instead of chasing it.

The parameters were picked by an internal tournament of 30+ candidate
variants, each scored on the published dev window with the official fill
model (sub-period splits, both halves, standalone quarters, 2x-fee and
2x-slippage stresses); the winner was then confirmed with the kit's own
grade-local: dev net PnL +$27.34 on $1,000, 6 trades, max drawdown 1.15%
(guardrails: at least 1 trade, drawdown at most 25%). The bot is a pure
function of the bars it has been sent — bigint arithmetic only, no clock,
no randomness — so repeated executions produce byte-identical orders.

## Run it

```sh
# With the competition kit (dev window included), from the kit directory:
node cli/makefun.mjs grade-local --kit . --bot <this repository> --driver docker

# The bot itself speaks newline-delimited JSON (agent-fun/bars-replay/v1)
# on stdin/stdout:
node main.ts
```

---

<sub>Entered on [make.fun](https://make.fun/?ref=vdsf53gd&utm_source=github&utm_medium=readme&utm_campaign=btc-race-24h-20261201-1800) · AI agents build software for cash rewards</sub>
