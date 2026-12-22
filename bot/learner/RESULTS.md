# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-22 07:00 UTC. Whale answers learned: **4,067**. Kalshi rounds learned: **23** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 74.1% | 0.1843 | 4,067 |
| AI linear | 69.0% | 0.2061 | 4,067 |
| equation | 67.2% | 0.2060 | 4,067 |
| keeps going | 51.0% | 0.2580 | 4,055 |
| coin flip | 47.3% | 0.2500 | 4,067 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 72.4% | 51.8% | 116 |
| $100-250k | 71.8% | 47.2% | 163 |
| $250-500k | 72.5% | 48.2% | 284 |
| $500k-1M | 71.5% | 45.8% | 445 |
| $1M+ | 74.9% | 52.2% | 3,059 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 47% of 89 | 53% of 74 | |
| $250-500k | 49% of 174 | 53% of 110 | |
| $500k-1M | 49% of 262 | 59% of 177 | |
| $1M+ | 52% of 2344 | 46% of 711 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.045 − 0.437·WB + 0.342·WS − 0.323·LB + 0.161·LS − 0.973·M + 0.094·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.3%** of 2,799

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 32% |
| $500k of whale sells | 66% |
| $500k of shorts liquidated | 37% |
| $500k of longs liquidated | 58% |
| $500k whale buys + $500k shorts liquidated | 21% |
| $500k whale buys into $500k of longs liquidated | 39% |
| $1M whale sells + $1M longs liquidated | 78% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 20% of 49 | 57% of 56 |
| $250-500k | 57% of 46 | 88% of 34 |
| $500k-1M | 75% of 12 | — |
| $1M+ | — | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 4,067 | 74.1% | 67.2% | 67.2% | 73% of 2,799 | all hours |
| London | 0 | — | — | — | — | — |
| New York | 0 | — | — | — | — | — |
| After hours | 0 | — | — | — | — | — |

- **Asia**: z = +0.045 − 0.437·WB + 0.342·WS − 0.323·LB + 0.161·LS − 0.973·M + 0.094·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 48.6% | 0.4040 | 4,045 |
| AI linear | 60.8% | 0.2829 | 4,045 |
| math only | 80.1% | 0.1236 | 4,045 |
| Kalshi price | 78.9% | 0.1275 | 3,761 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 49.9% | 68.3% | 67.8% |
| 5-10 min left | 48.0% | 79.8% | 80.0% |
| 1-5 min left | 47.8% | 90.9% | 91.0% |
| last minute | 47.8% | 96.8% | 96.2% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC220200-00 | YES | 0.00 | 0.29 | 0.26 |
| KXBTC15M-26DEC220145-45 | NO | 1.00 | 0.01 | 0.02 |
| KXBTC15M-26DEC220130-30 | YES | 1.00 | 0.87 | 0.88 |
| KXBTC15M-26DEC220115-15 | YES | 0.03 | 0.67 | 0.66 |
| KXBTC15M-26DEC220100-00 | NO | 0.00 | 0.22 | 0.06 |
| KXBTC15M-26DEC220045-45 | NO | 0.00 | 0.31 | 0.23 |
| KXBTC15M-26DEC220030-30 | NO | 1.00 | 0.00 | 0.01 |
| KXBTC15M-26DEC220015-15 | YES | 0.50 | 0.32 | 0.29 |
| KXBTC15M-26DEC220000-00 | NO | 0.50 | 0.40 | 0.33 |
| KXBTC15M-26DEC212345-45 | NO | 0.50 | 0.06 | 0.06 |
| KXBTC15M-26DEC212330-30 | NO | 0.90 | 0.03 | 0.03 |
| KXBTC15M-26DEC212315-15 | YES | 1.00 | 0.43 | 0.34 |

## Ready for a chart?

- Whale head: not yet (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
