# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-26 10:07 UTC. Whale answers learned: **62,965**. Kalshi rounds learned: **341** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.1% | 0.1950 | 62,965 |
| AI linear | 67.6% | 0.2091 | 62,965 |
| equation | 67.4% | 0.2094 | 62,965 |
| keeps going | 49.8% | 0.2604 | 62,773 |
| coin flip | 49.0% | 0.2500 | 62,965 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 68.4% | 50.0% | 1,839 |
| $100-250k | 68.3% | 49.5% | 2,910 |
| $250-500k | 70.7% | 49.7% | 4,576 |
| $500k-1M | 70.6% | 50.8% | 7,489 |
| $1M+ | 72.8% | 49.7% | 46,151 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 49% of 1583 | 51% of 1310 | |
| $250-500k | 49% of 2617 | 49% of 1938 | |
| $500k-1M | 52% of 4549 | 50% of 2896 | |
| $1M+ | 49% of 36274 | 49% of 9786 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.031 − 0.168·WB − 0.426·WS − 1.523·LB + 1.886·LS − 0.697·M − 0.008·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **72.8%** of 43,939

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 43% |
| $500k of whale sells | 32% |
| $500k of shorts liquidated | 6% |
| $500k of longs liquidated | 97% |
| $500k whale buys + $500k shorts liquidated | 5% |
| $500k whale buys into $500k of longs liquidated | 96% |
| $1M whale sells + $1M longs liquidated | 97% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 662 | 48% of 738 |
| $250-500k | 50% of 390 | 52% of 365 |
| $500k-1M | 45% of 339 | 24% of 90 |
| $1M+ | 49% of 190 | 20% of 44 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 22,649 | 72.7% | 66.5% | 66.4% | 72% of 15,436 | all hours |
| London | 15,823 | 71.2% | 66.7% | 66.7% | 72% of 11,031 | this session's |
| New York | 18,038 | 71.9% | 68.2% | 67.8% | 73% of 12,794 | all hours |
| After hours | 6,455 | 72.4% | 70.4% | 70.3% | 76% of 4,805 | this session's |

- **Asia**: z = +0.068 − 0.142·WB + 0.161·WS − 0.852·LB + 1.337·LS − 0.666·M + 0.187·F
- **London**: z = +0.341 − 0.245·WB − 0.421·WS − 0.736·LB + 0.278·LS − 0.822·M − 0.018·F
- **New York**: z = +0.007 − 0.076·WB + 0.408·WS − 1.034·LB + 0.983·LS − 0.376·M − 0.087·F
- **After hours**: z = +0.248 − 0.237·WB + 0.211·WS − 0.685·LB + 0.321·LS − 0.930·M − 0.051·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.6% | 0.4109 | 59,648 |
| AI linear | 68.0% | 0.2513 | 59,648 |
| math only | 78.8% | 0.1426 | 59,648 |
| Kalshi price | 77.6% | 0.1492 | 55,841 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 53.9% | 66.3% | 66.5% |
| 5-10 min left | 53.6% | 79.0% | 79.1% |
| 1-5 min left | 53.4% | 89.3% | 88.8% |
| last minute | 53.7% | 97.6% | 96.3% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC260500-00 | NO | 0.00 | 0.05 | 0.03 |
| KXBTC15M-26DEC260445-45 | NO | 0.00 | 0.09 | 0.09 |
| KXBTC15M-26DEC260430-30 | NO | 1.00 | 0.08 | 0.08 |
| KXBTC15M-26DEC260415-15 | YES | 1.00 | 0.39 | 0.42 |
| KXBTC15M-26DEC260400-00 | YES | 0.50 | 0.98 | 0.97 |
| KXBTC15M-26DEC260345-45 | NO | 0.50 | 0.24 | 0.21 |
| KXBTC15M-26DEC260330-30 | NO | 1.00 | 0.06 | 0.04 |
| KXBTC15M-26DEC260315-15 | YES | 1.00 | 0.70 | 0.73 |
| KXBTC15M-26DEC260300-00 | YES | 1.00 | 0.99 | 0.97 |
| KXBTC15M-26DEC260245-45 | YES | 1.00 | 0.87 | 0.86 |
| KXBTC15M-26DEC260230-30 | YES | 0.96 | 0.85 | 0.82 |
| KXBTC15M-26DEC260215-15 | YES | 1.00 | 0.28 | 0.29 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
