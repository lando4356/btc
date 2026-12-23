# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-23 05:44 UTC. Whale answers learned: **20,327**. Kalshi rounds learned: **113** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.4% | 0.1930 | 20,327 |
| AI linear | 69.2% | 0.2047 | 20,327 |
| equation | 68.2% | 0.2046 | 20,327 |
| keeps going | 50.3% | 0.2593 | 20,267 |
| coin flip | 48.3% | 0.2500 | 20,327 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 70.7% | 51.0% | 529 |
| $100-250k | 72.2% | 47.9% | 830 |
| $250-500k | 69.0% | 49.1% | 1,275 |
| $500k-1M | 71.5% | 48.2% | 2,163 |
| $1M+ | 72.9% | 50.9% | 15,530 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 46% of 472 | 50% of 351 | |
| $250-500k | 50% of 760 | 52% of 510 | |
| $500k-1M | 49% of 1298 | 54% of 839 | |
| $1M+ | 51% of 12176 | 49% of 3334 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = -0.161 − 0.334·WB + 0.189·WS − 1.112·LB + 1.188·LS − 0.678·M − 0.136·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.7%** of 14,507

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 32% |
| $500k of whale sells | 54% |
| $500k of shorts liquidated | 10% |
| $500k of longs liquidated | 88% |
| $500k whale buys + $500k shorts liquidated | 6% |
| $500k whale buys into $500k of longs liquidated | 80% |
| $1M whale sells + $1M longs liquidated | 96% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 40% of 244 | 48% of 295 |
| $250-500k | 51% of 168 | 63% of 172 |
| $500k-1M | 46% of 196 | 29% of 14 |
| $1M+ | 59% of 111 | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 8,863 | 73.0% | 67.5% | 67.4% | 73% of 6,193 | all hours |
| London | 3,577 | 73.2% | 67.8% | 68.1% | 73% of 2,542 | this session's |
| New York | 5,728 | 71.4% | 67.1% | 67.1% | 73% of 4,066 | this session's |
| After hours | 2,159 | 71.6% | 75.2% | 75.5% | 81% of 1,720 | this session's |

- **Asia**: z = -0.455 − 0.292·WB + 0.229·WS − 0.447·LB + 0.800·LS − 0.702·M − 0.134·F
- **London**: z = -0.133 − 0.313·WB − 0.045·WS − 0.174·LB + 0.068·LS − 0.921·M − 0.042·F
- **New York**: z = +0.460 − 0.366·WB + 0.269·WS − 0.531·LB + 0.198·LS − 0.808·M + 0.134·F
- **After hours**: z = +0.045 − 0.344·WB + 0.379·WS − 0.643·LB + 0.260·LS − 0.962·M − 0.023·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 55.9% | 0.3688 | 19,809 |
| AI linear | 68.0% | 0.2478 | 19,809 |
| math only | 79.3% | 0.1384 | 19,809 |
| Kalshi price | 78.1% | 0.1466 | 18,415 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 57.0% | 65.1% | 65.2% |
| 5-10 min left | 55.8% | 81.1% | 81.2% |
| 1-5 min left | 55.1% | 90.0% | 89.9% |
| last minute | 54.9% | 97.8% | 94.2% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC230030-30 | NO | 0.50 | 0.11 | 0.09 |
| KXBTC15M-26DEC230015-15 | NO | 0.50 | 0.05 | 0.06 |
| KXBTC15M-26DEC230000-00 | NO | 1.00 | 0.19 | 0.11 |
| KXBTC15M-26DEC222345-45 | YES | 0.97 | 0.89 | 0.91 |
| KXBTC15M-26DEC222330-30 | YES | 1.00 | 0.63 | 0.61 |
| KXBTC15M-26DEC222315-15 | YES | 0.00 | 0.79 | 0.81 |
| KXBTC15M-26DEC222300-00 | NO | 1.00 | 0.65 | 0.67 |
| KXBTC15M-26DEC222245-45 | YES | 0.00 | 0.57 | 0.58 |
| KXBTC15M-26DEC222230-30 | NO | 0.00 | 0.09 | 0.03 |
| KXBTC15M-26DEC222215-15 | NO | 1.00 | 0.42 | 0.41 |
| KXBTC15M-26DEC222200-00 | YES | 1.00 | 0.96 | 0.98 |
| KXBTC15M-26DEC222145-45 | YES | 0.00 | 0.99 | 0.99 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
