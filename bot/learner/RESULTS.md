# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-22 12:41 UTC. Whale answers learned: **8,134**. Kalshi rounds learned: **45** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 73.5% | 0.1883 | 8,134 |
| AI linear | 69.3% | 0.2040 | 8,134 |
| equation | 66.9% | 0.2092 | 8,134 |
| keeps going | 49.9% | 0.2602 | 8,110 |
| coin flip | 49.1% | 0.2500 | 8,134 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 72.7% | 50.4% | 256 |
| $100-250k | 71.5% | 49.2% | 376 |
| $250-500k | 70.2% | 48.2% | 601 |
| $500k-1M | 71.9% | 45.7% | 924 |
| $1M+ | 74.2% | 50.7% | 5,977 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 49% of 207 | 50% of 167 | |
| $250-500k | 49% of 353 | 52% of 246 | |
| $500k-1M | 45% of 532 | 54% of 383 | |
| $1M+ | 50% of 4634 | 47% of 1334 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = -0.113 − 0.421·WB − 0.351·WS − 0.431·LB + 0.212·LS − 0.777·M − 0.148·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **72.3%** of 5,670

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 30% |
| $500k of whale sells | 32% |
| $500k of shorts liquidated | 29% |
| $500k of longs liquidated | 57% |
| $500k whale buys + $500k shorts liquidated | 16% |
| $500k whale buys into $500k of longs liquidated | 38% |
| $1M whale sells + $1M longs liquidated | 39% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 41% of 78 | 57% of 56 |
| $250-500k | 49% of 65 | 91% of 45 |
| $500k-1M | 69% of 29 | — |
| $1M+ | — | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 4,770 | 73.9% | 66.6% | 66.6% | 73% of 3,278 | all hours |
| London | 3,364 | 72.8% | 67.4% | 67.8% | 73% of 2,378 | this session's |
| New York | 0 | — | — | — | — | — |
| After hours | 0 | — | — | — | — | — |

- **Asia**: z = +0.114 − 0.252·WB + 0.537·WS − 0.326·LB + 0.164·LS − 0.896·M − 0.066·F
- **London**: z = -0.158 − 0.406·WB − 0.351·WS − 0.174·LB + 0.050·LS − 0.786·M − 0.147·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.9% | 0.3448 | 7,966 |
| AI linear | 66.4% | 0.2512 | 7,966 |
| math only | 80.0% | 0.1281 | 7,966 |
| Kalshi price | 78.9% | 0.1353 | 7,440 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 54.9% | 68.1% | 67.7% |
| 5-10 min left | 53.5% | 80.5% | 80.8% |
| 1-5 min left | 53.3% | 89.8% | 90.0% |
| last minute | 53.3% | 97.8% | 93.3% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC220730-30 | YES | 1.00 | 0.81 | 0.84 |
| KXBTC15M-26DEC220715-15 | YES | 0.50 | 0.82 | 0.84 |
| KXBTC15M-26DEC220700-00 | NO | 0.50 | 0.11 | 0.05 |
| KXBTC15M-26DEC220645-45 | NO | 0.50 | 0.55 | 0.55 |
| KXBTC15M-26DEC220630-30 | NO | 0.50 | 0.08 | 0.06 |
| KXBTC15M-26DEC220615-15 | NO | 1.00 | 0.51 | 0.42 |
| KXBTC15M-26DEC220600-00 | YES | 1.00 | 0.57 | 0.57 |
| KXBTC15M-26DEC220545-45 | YES | 1.00 | 0.98 | 0.98 |
| KXBTC15M-26DEC220530-30 | YES | 1.00 | 0.18 | 0.14 |
| KXBTC15M-26DEC220515-15 | YES | 0.50 | 0.59 | 0.61 |
| KXBTC15M-26DEC220500-00 | NO | 0.50 | 0.60 | 0.64 |
| KXBTC15M-26DEC220445-45 | NO | 0.70 | 0.00 | 0.01 |

## Ready for a chart?

- Whale head: not yet (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
