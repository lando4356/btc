# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-26 15:48 UTC. Whale answers learned: **67,032**. Kalshi rounds learned: **364** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 71.9% | 0.1956 | 67,032 |
| AI linear | 67.6% | 0.2096 | 67,032 |
| equation | 67.2% | 0.2099 | 67,032 |
| keeps going | 49.7% | 0.2606 | 66,828 |
| coin flip | 48.9% | 0.2500 | 67,032 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 67.9% | 50.4% | 2,021 |
| $100-250k | 67.9% | 49.5% | 3,171 |
| $250-500k | 70.3% | 49.3% | 5,006 |
| $500k-1M | 70.6% | 50.7% | 8,213 |
| $1M+ | 72.7% | 49.6% | 48,621 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 49% of 1723 | 50% of 1431 | |
| $250-500k | 48% of 2852 | 49% of 2132 | |
| $500k-1M | 51% of 5038 | 50% of 3131 | |
| $1M+ | 49% of 38250 | 49% of 10269 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.138 − 0.105·WB + 0.289·WS − 1.594·LB + 1.907·LS − 0.643·M − 0.070·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **72.7%** of 46,686

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 49% |
| $500k of whale sells | 66% |
| $500k of shorts liquidated | 6% |
| $500k of longs liquidated | 97% |
| $500k whale buys + $500k shorts liquidated | 5% |
| $500k whale buys into $500k of longs liquidated | 97% |
| $1M whale sells + $1M longs liquidated | 100% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 40% of 689 | 48% of 738 |
| $250-500k | 50% of 390 | 52% of 365 |
| $500k-1M | 45% of 339 | 24% of 90 |
| $1M+ | 49% of 190 | 20% of 44 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 22,649 | 72.7% | 66.5% | 66.4% | 72% of 15,436 | all hours |
| London | 17,884 | 71.0% | 66.3% | 66.2% | 71% of 12,369 | this session's |
| New York | 20,044 | 71.6% | 67.9% | 67.7% | 73% of 14,183 | all hours |
| After hours | 6,455 | 72.4% | 70.4% | 70.3% | 76% of 4,805 | this session's |

- **Asia**: z = +0.068 − 0.142·WB + 0.161·WS − 0.852·LB + 1.337·LS − 0.666·M + 0.187·F
- **London**: z = +0.261 − 0.190·WB + 0.382·WS − 0.800·LB + 0.281·LS − 0.858·M − 0.042·F
- **New York**: z = +0.149 − 0.134·WB + 0.314·WS − 1.052·LB + 1.004·LS − 0.613·M − 0.068·F
- **After hours**: z = +0.248 − 0.237·WB + 0.211·WS − 0.685·LB + 0.321·LS − 0.930·M − 0.051·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 52.5% | 0.4210 | 63,665 |
| AI linear | 67.1% | 0.2585 | 63,665 |
| math only | 78.6% | 0.1440 | 63,665 |
| Kalshi price | 77.5% | 0.1502 | 59,636 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 52.8% | 66.6% | 66.8% |
| 5-10 min left | 52.5% | 78.6% | 78.8% |
| 1-5 min left | 52.2% | 88.8% | 88.4% |
| last minute | 52.5% | 97.4% | 96.1% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC261045-45 | NO | 1.00 | 0.06 | 0.04 |
| KXBTC15M-26DEC261030-30 | YES | 1.00 | 0.86 | 0.90 |
| KXBTC15M-26DEC261015-15 | YES | 0.00 | 0.50 | 0.53 |
| KXBTC15M-26DEC261000-00 | NO | 1.00 | 0.07 | 0.07 |
| KXBTC15M-26DEC260945-45 | YES | 0.00 | 0.96 | 0.95 |
| KXBTC15M-26DEC260930-30 | NO | 0.00 | 0.11 | 0.05 |
| KXBTC15M-26DEC260915-15 | NO | 0.91 | 0.51 | 0.56 |
| KXBTC15M-26DEC260900-00 | YES | 0.00 | 0.95 | 0.96 |
| KXBTC15M-26DEC260845-45 | NO | 0.09 | 0.75 | 0.83 |
| KXBTC15M-26DEC260830-30 | NO | 1.00 | 0.42 | 0.32 |
| KXBTC15M-26DEC260815-15 | YES | 0.05 | 0.98 | 0.98 |
| KXBTC15M-26DEC260800-00 | NO | 0.00 | 0.69 | 0.56 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
