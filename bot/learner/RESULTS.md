# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-25 11:23 UTC. Whale answers learned: **46,697**. Kalshi rounds learned: **250** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.1% | 0.1949 | 46,697 |
| AI linear | 67.3% | 0.2108 | 46,697 |
| equation | 67.8% | 0.2072 | 46,697 |
| keeps going | 49.7% | 0.2606 | 46,553 |
| coin flip | 49.1% | 0.2500 | 46,697 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 68.0% | 50.2% | 1,283 |
| $100-250k | 69.1% | 49.2% | 2,009 |
| $250-500k | 70.7% | 49.4% | 3,152 |
| $500k-1M | 71.0% | 49.9% | 5,271 |
| $1M+ | 72.7% | 49.7% | 34,982 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 48% of 1093 | 50% of 901 | |
| $250-500k | 49% of 1788 | 51% of 1350 | |
| $500k-1M | 51% of 3161 | 51% of 2078 | |
| $1M+ | 49% of 27489 | 48% of 7423 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.435 − 0.775·WB + 0.483·WS − 1.344·LB + 1.610·LS − 0.908·M + 0.083·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.4%** of 32,911

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 28% |
| $500k of whale sells | 79% |
| $500k of shorts liquidated | 12% |
| $500k of longs liquidated | 97% |
| $500k whale buys + $500k shorts liquidated | 3% |
| $500k whale buys into $500k of longs liquidated | 87% |
| $1M whale sells + $1M longs liquidated | 100% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 579 | 47% of 537 |
| $250-500k | 52% of 353 | 55% of 273 |
| $500k-1M | 45% of 315 | 26% of 47 |
| $1M+ | 52% of 180 | 5% of 21 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 16,913 | 72.7% | 66.6% | 66.6% | 72% of 11,647 | all hours |
| London | 13,163 | 71.3% | 66.9% | 67.0% | 72% of 9,159 | this session's |
| New York | 12,302 | 71.9% | 69.3% | 69.0% | 74% of 8,918 | all hours |
| After hours | 4,319 | 72.8% | 71.3% | 71.9% | 78% of 3,248 | this session's |

- **Asia**: z = +0.116 − 0.878·WB + 0.199·WS − 0.749·LB + 1.027·LS − 0.824·M − 0.078·F
- **London**: z = +0.575 − 0.769·WB + 0.455·WS − 0.655·LB + 0.255·LS − 1.100·M + 0.092·F
- **New York**: z = +0.143 − 0.497·WB + 0.239·WS − 0.944·LB + 0.741·LS − 0.935·M − 0.074·F
- **After hours**: z = -0.081 − 0.615·WB − 0.099·WS − 0.634·LB + 0.254·LS − 0.885·M − 0.064·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.8% | 0.4064 | 43,734 |
| AI linear | 70.1% | 0.2284 | 43,734 |
| math only | 79.8% | 0.1378 | 43,734 |
| Kalshi price | 78.6% | 0.1444 | 40,754 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 54.1% | 67.1% | 67.3% |
| 5-10 min left | 53.8% | 80.0% | 80.0% |
| 1-5 min left | 53.5% | 90.7% | 90.3% |
| last minute | 54.0% | 97.7% | 95.5% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC250615-15 | NO | 0.50 | 0.00 | 0.01 |
| KXBTC15M-26DEC250600-00 | NO | 1.00 | 0.29 | 0.21 |
| KXBTC15M-26DEC250545-45 | YES | 1.00 | 0.88 | 0.91 |
| KXBTC15M-26DEC250530-30 | YES | 1.00 | 0.57 | 0.57 |
| KXBTC15M-26DEC250515-15 | YES | 1.00 | 0.31 | 0.18 |
| KXBTC15M-26DEC250500-00 | YES | 0.30 | 0.33 | 0.23 |
| KXBTC15M-26DEC250445-45 | YES | 1.00 | 0.86 | 0.88 |
| KXBTC15M-26DEC250430-30 | YES | 0.50 | 0.78 | 0.81 |
| KXBTC15M-26DEC250415-15 | NO | 1.00 | 0.06 | 0.03 |
| KXBTC15M-26DEC250400-00 | YES | 1.00 | 0.95 | 0.97 |
| KXBTC15M-26DEC250345-45 | YES | 1.00 | 0.59 | 0.66 |
| KXBTC15M-26DEC250330-30 | YES | 0.00 | 0.37 | 0.29 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
