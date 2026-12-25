# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-25 17:04 UTC. Whale answers learned: **50,764**. Kalshi rounds learned: **273** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.0% | 0.1952 | 50,764 |
| AI linear | 67.1% | 0.2115 | 50,764 |
| equation | 67.8% | 0.2076 | 50,764 |
| keeps going | 49.6% | 0.2608 | 50,608 |
| coin flip | 49.2% | 0.2500 | 50,764 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 67.5% | 50.0% | 1,365 |
| $100-250k | 69.1% | 49.3% | 2,136 |
| $250-500k | 70.6% | 49.4% | 3,399 |
| $500k-1M | 70.8% | 49.7% | 5,674 |
| $1M+ | 72.6% | 49.6% | 38,190 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 49% of 1153 | 50% of 967 | |
| $250-500k | 49% of 1932 | 50% of 1450 | |
| $500k-1M | 50% of 3408 | 52% of 2230 | |
| $1M+ | 49% of 29992 | 49% of 8127 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.177 − 0.467·WB + 0.399·WS − 1.419·LB + 1.737·LS − 0.640·M + 0.169·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.2%** of 35,861

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 34% |
| $500k of whale sells | 71% |
| $500k of shorts liquidated | 9% |
| $500k of longs liquidated | 96% |
| $500k whale buys + $500k shorts liquidated | 4% |
| $500k whale buys into $500k of longs liquidated | 92% |
| $1M whale sells + $1M longs liquidated | 100% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 598 | 46% of 622 |
| $250-500k | 51% of 363 | 55% of 325 |
| $500k-1M | 45% of 315 | 20% of 60 |
| $1M+ | 52% of 180 | 12% of 32 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 16,913 | 72.7% | 66.6% | 66.6% | 72% of 11,647 | all hours |
| London | 14,308 | 71.1% | 66.8% | 66.8% | 72% of 10,009 | this session's |
| New York | 15,224 | 71.8% | 69.2% | 68.7% | 74% of 11,028 | all hours |
| After hours | 4,319 | 72.8% | 71.3% | 71.9% | 78% of 3,248 | this session's |

- **Asia**: z = +0.116 − 0.878·WB + 0.199·WS − 0.749·LB + 1.027·LS − 0.824·M − 0.078·F
- **London**: z = +0.376 − 0.762·WB − 0.122·WS − 0.662·LB + 0.262·LS − 0.733·M + 0.349·F
- **New York**: z = +0.015 − 0.439·WB + 0.408·WS − 1.027·LB + 0.965·LS − 0.717·M + 0.168·F
- **After hours**: z = -0.081 − 0.615·WB − 0.099·WS − 0.634·LB + 0.254·LS − 0.885·M − 0.064·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.2% | 0.4074 | 47,736 |
| AI linear | 70.2% | 0.2285 | 47,736 |
| math only | 79.7% | 0.1388 | 47,736 |
| Kalshi price | 78.5% | 0.1449 | 44,518 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 53.4% | 67.0% | 67.1% |
| 5-10 min left | 53.2% | 80.0% | 80.1% |
| 1-5 min left | 53.0% | 90.6% | 90.2% |
| last minute | 53.5% | 97.9% | 96.0% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC251200-00 | YES | 0.10 | 0.85 | 0.83 |
| KXBTC15M-26DEC251145-45 | NO | 0.00 | 0.37 | 0.42 |
| KXBTC15M-26DEC251130-30 | NO | 0.11 | 0.46 | 0.51 |
| KXBTC15M-26DEC251115-15 | NO | 0.72 | 0.08 | 0.07 |
| KXBTC15M-26DEC251100-00 | YES | 0.00 | 0.91 | 0.93 |
| KXBTC15M-26DEC251045-45 | NO | 1.00 | 0.44 | 0.46 |
| KXBTC15M-26DEC251030-30 | YES | 0.50 | 0.93 | 0.96 |
| KXBTC15M-26DEC251015-15 | NO | 0.50 | 0.06 | 0.08 |
| KXBTC15M-26DEC251000-00 | NO | 0.50 | 0.61 | 0.62 |
| KXBTC15M-26DEC250945-45 | NO | 0.50 | 0.12 | 0.12 |
| KXBTC15M-26DEC250930-30 | NO | 1.00 | 0.01 | 0.01 |
| KXBTC15M-26DEC250915-15 | YES | 1.00 | 0.81 | 0.86 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
