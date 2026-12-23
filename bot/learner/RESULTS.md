# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-23 11:24 UTC. Whale answers learned: **24,394**. Kalshi rounds learned: **135** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.1% | 0.1946 | 24,394 |
| AI linear | 68.4% | 0.2068 | 24,394 |
| equation | 67.4% | 0.2076 | 24,394 |
| keeps going | 50.1% | 0.2598 | 24,322 |
| coin flip | 48.5% | 0.2500 | 24,394 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 69.9% | 50.4% | 720 |
| $100-250k | 70.9% | 48.5% | 1,098 |
| $250-500k | 69.2% | 49.5% | 1,767 |
| $500k-1M | 70.6% | 47.8% | 2,829 |
| $1M+ | 72.8% | 50.6% | 17,980 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 47% of 619 | 50% of 472 | |
| $250-500k | 49% of 1054 | 50% of 708 | |
| $500k-1M | 49% of 1709 | 54% of 1094 | |
| $1M+ | 50% of 14075 | 48% of 3875 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.170 − 0.128·WB + 0.281·WS − 1.186·LB + 1.210·LS − 0.542·M + 0.013·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.0%** of 17,151

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 49% |
| $500k of whale sells | 66% |
| $500k of shorts liquidated | 12% |
| $500k of longs liquidated | 91% |
| $500k whale buys + $500k shorts liquidated | 10% |
| $500k whale buys into $500k of longs liquidated | 89% |
| $1M whale sells + $1M longs liquidated | 98% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 278 | 48% of 324 |
| $250-500k | 51% of 168 | 63% of 172 |
| $500k-1M | 46% of 196 | 29% of 14 |
| $1M+ | 59% of 111 | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 10,483 | 72.7% | 67.1% | 67.0% | 73% of 7,251 | all hours |
| London | 6,024 | 71.9% | 65.4% | 65.6% | 70% of 4,177 | this session's |
| New York | 5,728 | 71.4% | 67.1% | 67.1% | 73% of 4,066 | this session's |
| After hours | 2,159 | 71.6% | 75.2% | 75.5% | 81% of 1,720 | this session's |

- **Asia**: z = -0.152 − 0.307·WB + 0.487·WS − 0.527·LB + 0.801·LS − 0.808·M − 0.085·F
- **London**: z = +0.032 − 0.049·WB + 0.248·WS − 0.207·LB + 0.110·LS − 0.598·M + 0.024·F
- **New York**: z = +0.460 − 0.366·WB + 0.269·WS − 0.531·LB + 0.198·LS − 0.808·M + 0.134·F
- **After hours**: z = +0.045 − 0.344·WB + 0.379·WS − 0.643·LB + 0.260·LS − 0.962·M − 0.023·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.7% | 0.3957 | 23,736 |
| AI linear | 69.0% | 0.2355 | 23,736 |
| math only | 81.1% | 0.1322 | 23,736 |
| Kalshi price | 80.0% | 0.1392 | 22,092 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 54.5% | 67.8% | 67.8% |
| 5-10 min left | 53.5% | 82.7% | 83.0% |
| 1-5 min left | 53.1% | 91.2% | 91.1% |
| last minute | 53.3% | 98.1% | 95.1% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC230615-15 | YES | 0.00 | 0.97 | 0.93 |
| KXBTC15M-26DEC230600-00 | NO | 0.81 | 0.15 | 0.09 |
| KXBTC15M-26DEC230545-45 | YES | 0.31 | 0.59 | 0.62 |
| KXBTC15M-26DEC230530-30 | NO | 0.97 | 0.12 | 0.05 |
| KXBTC15M-26DEC230515-15 | YES | 0.19 | 0.97 | 0.98 |
| KXBTC15M-26DEC230500-00 | NO | 0.80 | 0.24 | 0.17 |
| KXBTC15M-26DEC230445-45 | YES | 0.50 | 0.81 | 0.85 |
| KXBTC15M-26DEC230430-30 | NO | 1.00 | 0.01 | 0.01 |
| KXBTC15M-26DEC230415-15 | YES | 0.90 | 0.90 | 0.93 |
| KXBTC15M-26DEC230400-00 | YES | 0.00 | 0.80 | 0.84 |
| KXBTC15M-26DEC230345-45 | NO | 0.00 | 0.22 | 0.17 |
| KXBTC15M-26DEC230330-30 | NO | 0.15 | 0.40 | 0.35 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
