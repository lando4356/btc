# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-24 12:40 UTC. Whale answers learned: **30,429**. Kalshi rounds learned: **159** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 71.8% | 0.1957 | 30,429 |
| AI linear | 67.9% | 0.2088 | 30,429 |
| equation | 67.2% | 0.2090 | 30,429 |
| keeps going | 49.7% | 0.2606 | 30,333 |
| coin flip | 49.0% | 0.2500 | 30,429 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 69.4% | 50.3% | 909 |
| $100-250k | 70.0% | 47.7% | 1,403 |
| $250-500k | 69.8% | 49.1% | 2,210 |
| $500k-1M | 70.7% | 49.5% | 3,631 |
| $1M+ | 72.4% | 49.9% | 22,276 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 47% of 780 | 51% of 614 | |
| $250-500k | 49% of 1299 | 51% of 904 | |
| $500k-1M | 51% of 2211 | 53% of 1388 | |
| $1M+ | 50% of 17477 | 49% of 4759 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.713 − 0.437·WB + 0.132·WS − 1.229·LB + 1.338·LS − 0.590·M + 0.217·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **72.8%** of 21,206

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 48% |
| $500k of whale sells | 72% |
| $500k of shorts liquidated | 18% |
| $500k of longs liquidated | 96% |
| $500k whale buys + $500k shorts liquidated | 9% |
| $500k whale buys into $500k of longs liquidated | 91% |
| $1M whale sells + $1M longs liquidated | 99% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 350 | 45% of 360 |
| $250-500k | 56% of 196 | 61% of 185 |
| $500k-1M | 43% of 219 | 16% of 25 |
| $1M+ | 59% of 111 | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 11,199 | 73.0% | 66.9% | 66.6% | 73% of 7,728 | all hours |
| London | 10,506 | 71.1% | 65.7% | 65.8% | 71% of 7,167 | this session's |
| New York | 6,565 | 71.0% | 67.4% | 67.2% | 73% of 4,641 | this session's |
| After hours | 2,159 | 71.6% | 75.2% | 75.5% | 81% of 1,720 | this session's |

- **Asia**: z = +0.062 − 0.258·WB + 0.493·WS − 0.540·LB + 0.797·LS − 0.650·M + 0.038·F
- **London**: z = +0.443 − 0.394·WB + 0.129·WS − 0.430·LB + 0.210·LS − 0.653·M + 0.219·F
- **New York**: z = +0.537 − 0.262·WB + 0.409·WS − 0.537·LB + 0.326·LS − 0.953·M + 0.066·F
- **After hours**: z = +0.045 − 0.344·WB + 0.379·WS − 0.643·LB + 0.260·LS − 0.962·M − 0.023·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.4% | 0.3979 | 27,891 |
| AI linear | 69.3% | 0.2342 | 27,891 |
| math only | 79.9% | 0.1379 | 27,891 |
| Kalshi price | 78.7% | 0.1442 | 26,071 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 54.2% | 67.1% | 66.9% |
| 5-10 min left | 53.3% | 81.2% | 81.3% |
| 1-5 min left | 52.7% | 89.7% | 89.6% |
| last minute | 52.8% | 97.1% | 94.1% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC240730-30 | YES | 0.10 | 0.82 | 0.82 |
| KXBTC15M-26DEC240715-15 | NO | 0.00 | 0.44 | 0.41 |
| KXBTC15M-26DEC240700-00 | NO | 1.00 | 0.27 | 0.17 |
| KXBTC15M-26DEC240645-45 | YES | 0.50 | 0.96 | 0.96 |
| KXBTC15M-26DEC240630-30 | NO | 0.50 | 0.39 | 0.27 |
| KXBTC15M-26DEC240615-15 | NO | 0.50 | 0.63 | 0.60 |
| KXBTC15M-26DEC240600-00 | NO | 1.00 | 0.11 | 0.07 |
| KXBTC15M-26DEC240545-45 | YES | 1.00 | 0.90 | 0.93 |
| KXBTC15M-26DEC240530-30 | YES | 1.00 | 0.20 | 0.15 |
| KXBTC15M-26DEC240515-15 | YES | 0.50 | 0.38 | 0.33 |
| KXBTC15M-26DEC240245-45 | NO | 1.00 | 0.62 | 0.56 |
| KXBTC15M-26DEC240230-30 | YES | 1.00 | 0.89 | 0.92 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
