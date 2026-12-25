# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-25 22:45 UTC. Whale answers learned: **54,831**. Kalshi rounds learned: **296** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.0% | 0.1952 | 54,831 |
| AI linear | 67.0% | 0.2120 | 54,831 |
| equation | 67.6% | 0.2085 | 54,831 |
| keeps going | 49.8% | 0.2603 | 54,663 |
| coin flip | 49.2% | 0.2500 | 54,831 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 68.3% | 49.9% | 1,534 |
| $100-250k | 69.1% | 49.9% | 2,427 |
| $250-500k | 71.0% | 49.7% | 3,833 |
| $500k-1M | 70.9% | 50.5% | 6,299 |
| $1M+ | 72.6% | 49.7% | 40,738 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 49% of 1328 | 49% of 1083 | |
| $250-500k | 50% of 2195 | 50% of 1621 | |
| $500k-1M | 52% of 3799 | 51% of 2463 | |
| $1M+ | 49% of 31964 | 49% of 8694 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.240 − 0.282·WB + 0.279·WS − 1.415·LB + 1.752·LS − 0.701·M − 0.016·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.0%** of 38,496

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 43% |
| $500k of whale sells | 68% |
| $500k of shorts liquidated | 9% |
| $500k of longs liquidated | 97% |
| $500k whale buys + $500k shorts liquidated | 6% |
| $500k whale buys into $500k of longs liquidated | 95% |
| $1M whale sells + $1M longs liquidated | 99% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 619 | 46% of 625 |
| $250-500k | 52% of 377 | 55% of 328 |
| $500k-1M | 46% of 329 | 20% of 69 |
| $1M+ | 49% of 190 | 12% of 32 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 16,913 | 72.7% | 66.6% | 66.6% | 72% of 11,647 | all hours |
| London | 14,308 | 71.1% | 66.8% | 66.8% | 72% of 10,009 | this session's |
| New York | 18,038 | 71.9% | 68.2% | 67.8% | 73% of 12,794 | all hours |
| After hours | 5,572 | 72.6% | 71.0% | 71.1% | 77% of 4,143 | this session's |

- **Asia**: z = +0.116 − 0.878·WB + 0.199·WS − 0.749·LB + 1.027·LS − 0.824·M − 0.078·F
- **London**: z = +0.376 − 0.762·WB − 0.122·WS − 0.662·LB + 0.262·LS − 0.733·M + 0.349·F
- **New York**: z = +0.007 − 0.076·WB + 0.408·WS − 1.034·LB + 0.983·LS − 0.376·M − 0.087·F
- **After hours**: z = +0.284 − 0.223·WB + 0.215·WS − 0.677·LB + 0.303·LS − 1.013·M + 0.008·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.5% | 0.4091 | 51,781 |
| AI linear | 69.0% | 0.2403 | 51,781 |
| math only | 79.1% | 0.1417 | 51,781 |
| Kalshi price | 77.8% | 0.1487 | 48,399 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 53.9% | 66.6% | 66.8% |
| 5-10 min left | 53.4% | 79.3% | 79.3% |
| 1-5 min left | 53.3% | 89.5% | 88.9% |
| last minute | 53.7% | 97.6% | 95.9% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC251745-45 | YES | 0.50 | 0.61 | 0.68 |
| KXBTC15M-26DEC251730-30 | NO | 1.00 | 0.61 | 0.66 |
| KXBTC15M-26DEC251715-15 | YES | 1.00 | 1.00 | 0.99 |
| KXBTC15M-26DEC251700-00 | YES | 0.90 | 0.24 | 0.06 |
| KXBTC15M-26DEC251645-45 | YES | 0.91 | 0.96 | 0.98 |
| KXBTC15M-26DEC251630-30 | YES | 0.80 | 0.89 | 0.88 |
| KXBTC15M-26DEC251615-15 | YES | 0.00 | 0.95 | 0.94 |
| KXBTC15M-26DEC251600-00 | NO | 1.00 | 0.38 | 0.30 |
| KXBTC15M-26DEC251545-45 | YES | 0.50 | 0.73 | 0.69 |
| KXBTC15M-26DEC251530-30 | NO | 0.50 | 0.84 | 0.83 |
| KXBTC15M-26DEC251515-15 | NO | 1.00 | 0.60 | 0.57 |
| KXBTC15M-26DEC251500-00 | YES | 1.00 | 0.65 | 0.61 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
