# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-26 04:26 UTC. Whale answers learned: **58,898**. Kalshi rounds learned: **318** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.0% | 0.1950 | 58,898 |
| AI linear | 67.6% | 0.2094 | 58,898 |
| equation | 67.7% | 0.2086 | 58,898 |
| keeps going | 49.8% | 0.2604 | 58,718 |
| coin flip | 49.1% | 0.2500 | 58,898 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 68.9% | 50.3% | 1,673 |
| $100-250k | 68.5% | 49.8% | 2,650 |
| $250-500k | 70.8% | 49.6% | 4,190 |
| $500k-1M | 70.7% | 50.9% | 6,821 |
| $1M+ | 72.7% | 49.6% | 43,564 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 50% of 1453 | 50% of 1180 | |
| $250-500k | 49% of 2402 | 49% of 1767 | |
| $500k-1M | 52% of 4131 | 51% of 2649 | |
| $1M+ | 49% of 34245 | 49% of 9236 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.117 − 0.458·WB + 0.275·WS − 1.446·LB + 1.957·LS − 0.820·M − 0.046·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.0%** of 41,330

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 33% |
| $500k of whale sells | 65% |
| $500k of shorts liquidated | 8% |
| $500k of longs liquidated | 97% |
| $500k whale buys + $500k shorts liquidated | 4% |
| $500k whale buys into $500k of longs liquidated | 94% |
| $1M whale sells + $1M longs liquidated | 100% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 40% of 630 | 47% of 710 |
| $250-500k | 52% of 377 | 52% of 363 |
| $500k-1M | 46% of 329 | 19% of 80 |
| $1M+ | 49% of 190 | 20% of 44 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 20,097 | 72.6% | 66.9% | 66.9% | 72% of 13,841 | all hours |
| London | 14,308 | 71.1% | 66.8% | 66.8% | 72% of 10,009 | this session's |
| New York | 18,038 | 71.9% | 68.2% | 67.8% | 73% of 12,794 | all hours |
| After hours | 6,455 | 72.4% | 70.4% | 70.3% | 76% of 4,805 | this session's |

- **Asia**: z = +0.080 − 0.486·WB + 0.315·WS − 0.777·LB + 1.336·LS − 0.893·M − 0.037·F
- **London**: z = +0.376 − 0.762·WB − 0.122·WS − 0.662·LB + 0.262·LS − 0.733·M + 0.349·F
- **New York**: z = +0.007 − 0.076·WB + 0.408·WS − 1.034·LB + 0.983·LS − 0.376·M − 0.087·F
- **After hours**: z = +0.248 − 0.237·WB + 0.211·WS − 0.685·LB + 0.321·LS − 0.930·M − 0.051·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.3% | 0.4134 | 55,690 |
| AI linear | 68.4% | 0.2472 | 55,690 |
| math only | 79.1% | 0.1410 | 55,690 |
| Kalshi price | 77.9% | 0.1477 | 52,073 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 53.5% | 66.7% | 66.9% |
| 5-10 min left | 53.2% | 79.3% | 79.4% |
| 1-5 min left | 53.0% | 89.5% | 89.0% |
| last minute | 53.5% | 97.6% | 96.2% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC252315-15 | NO | 0.50 | 0.24 | 0.09 |
| KXBTC15M-26DEC252300-00 | NO | 1.00 | 0.00 | 0.00 |
| KXBTC15M-26DEC252245-45 | YES | 1.00 | 0.80 | 0.85 |
| KXBTC15M-26DEC252230-30 | YES | 0.00 | 0.81 | 0.85 |
| KXBTC15M-26DEC252215-15 | NO | 0.00 | 0.31 | 0.26 |
| KXBTC15M-26DEC252200-00 | NO | 0.00 | 0.01 | 0.00 |
| KXBTC15M-26DEC252145-45 | NO | 1.00 | 0.15 | 0.10 |
| KXBTC15M-26DEC252130-30 | YES | 0.00 | 0.97 | 0.97 |
| KXBTC15M-26DEC252115-15 | NO | 0.00 | 0.33 | 0.26 |
| KXBTC15M-26DEC252100-00 | NO | 1.00 | 0.49 | 0.54 |
| KXBTC15M-26DEC252045-45 | YES | 1.00 | 0.87 | 0.85 |
| KXBTC15M-26DEC252030-30 | YES | 0.00 | 1.00 | 0.99 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
