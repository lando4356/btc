# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-24 18:21 UTC. Whale answers learned: **34,496**. Kalshi rounds learned: **182** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 71.9% | 0.1950 | 34,496 |
| AI linear | 68.0% | 0.2083 | 34,496 |
| equation | 68.1% | 0.2060 | 34,496 |
| keeps going | 49.7% | 0.2606 | 34,388 |
| coin flip | 48.8% | 0.2500 | 34,496 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 70.1% | 50.3% | 968 |
| $100-250k | 69.9% | 48.1% | 1,482 |
| $250-500k | 70.2% | 49.5% | 2,351 |
| $500k-1M | 70.9% | 50.0% | 3,935 |
| $1M+ | 72.4% | 49.7% | 25,760 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 47% of 820 | 51% of 653 | |
| $250-500k | 49% of 1379 | 50% of 965 | |
| $500k-1M | 51% of 2374 | 52% of 1529 | |
| $1M+ | 49% of 20288 | 49% of 5422 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.630 − 0.628·WB + 0.768·WS − 1.423·LB + 1.396·LS − 0.932·M − 0.161·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.6%** of 24,338

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 38% |
| $500k of whale sells | 88% |
| $500k of shorts liquidated | 13% |
| $500k of longs liquidated | 96% |
| $500k whale buys + $500k shorts liquidated | 5% |
| $500k whale buys into $500k of longs liquidated | 88% |
| $1M whale sells + $1M longs liquidated | 100% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 442 | 44% of 444 |
| $250-500k | 52% of 250 | 59% of 222 |
| $500k-1M | 43% of 283 | 19% of 26 |
| $1M+ | 57% of 144 | 9% of 11 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 11,199 | 73.0% | 66.9% | 66.6% | 73% of 7,728 | all hours |
| London | 10,731 | 71.1% | 65.9% | 65.9% | 71% of 7,319 | this session's |
| New York | 10,407 | 71.7% | 70.0% | 69.7% | 75% of 7,577 | all hours |
| After hours | 2,159 | 71.6% | 75.2% | 75.5% | 81% of 1,720 | this session's |

- **Asia**: z = +0.062 − 0.258·WB + 0.493·WS − 0.540·LB + 0.797·LS − 0.650·M + 0.038·F
- **London**: z = +0.480 − 0.410·WB + 0.286·WS − 0.500·LB + 0.211·LS − 0.684·M + 0.191·F
- **New York**: z = +0.402 − 0.595·WB + 0.817·WS − 0.924·LB + 0.522·LS − 1.095·M − 0.140·F
- **After hours**: z = +0.045 − 0.344·WB + 0.379·WS − 0.643·LB + 0.260·LS − 0.962·M − 0.023·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 54.7% | 0.3918 | 31,861 |
| AI linear | 69.1% | 0.2365 | 31,861 |
| math only | 79.7% | 0.1386 | 31,861 |
| Kalshi price | 78.4% | 0.1451 | 29,745 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 55.3% | 66.9% | 66.7% |
| 5-10 min left | 54.6% | 80.7% | 80.7% |
| 1-5 min left | 54.2% | 90.0% | 89.6% |
| last minute | 54.4% | 97.4% | 94.4% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC241315-15 | NO | 0.01 | 0.05 | 0.02 |
| KXBTC15M-26DEC241300-00 | NO | 1.00 | 0.00 | 0.01 |
| KXBTC15M-26DEC241245-45 | YES | 0.00 | 0.92 | 0.90 |
| KXBTC15M-26DEC241230-30 | NO | 0.00 | 0.42 | 0.42 |
| KXBTC15M-26DEC241215-15 | NO | 1.00 | 0.66 | 0.72 |
| KXBTC15M-26DEC241200-00 | YES | 1.00 | 0.67 | 0.77 |
| KXBTC15M-26DEC241145-45 | YES | 0.50 | 0.87 | 0.95 |
| KXBTC15M-26DEC241130-30 | NO | 1.00 | 0.55 | 0.56 |
| KXBTC15M-26DEC241115-15 | YES | 1.00 | 0.99 | 0.99 |
| KXBTC15M-26DEC241100-00 | YES | 0.50 | 0.85 | 0.94 |
| KXBTC15M-26DEC241045-45 | NO | 0.50 | 0.13 | 0.04 |
| KXBTC15M-26DEC241030-30 | NO | 1.00 | 0.05 | 0.01 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
