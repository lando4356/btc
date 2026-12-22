# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-22 18:22 UTC. Whale answers learned: **12,196**. Kalshi rounds learned: **68** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.8% | 0.1914 | 12,196 |
| AI linear | 69.2% | 0.2041 | 12,196 |
| equation | 67.1% | 0.2089 | 12,196 |
| keeps going | 49.8% | 0.2603 | 12,160 |
| coin flip | 47.9% | 0.2500 | 12,196 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 71.1% | 51.9% | 349 |
| $100-250k | 73.0% | 47.7% | 537 |
| $250-500k | 68.5% | 48.1% | 856 |
| $500k-1M | 71.4% | 47.2% | 1,393 |
| $1M+ | 73.5% | 50.4% | 9,061 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 45% of 297 | 49% of 235 | |
| $250-500k | 49% of 519 | 54% of 335 | |
| $500k-1M | 47% of 811 | 52% of 565 | |
| $1M+ | 50% of 6980 | 49% of 2071 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = -0.041 − 0.081·WB + 0.259·WS − 0.588·LB + 0.363·LS − 0.752·M + 0.163·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **72.3%** of 8,657

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 45% |
| $500k of whale sells | 60% |
| $500k of shorts liquidated | 25% |
| $500k of longs liquidated | 65% |
| $500k whale buys + $500k shorts liquidated | 22% |
| $500k whale buys into $500k of longs liquidated | 61% |
| $1M whale sells + $1M longs liquidated | 81% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 41% of 90 | 59% of 113 |
| $250-500k | 42% of 77 | 91% of 45 |
| $500k-1M | 69% of 29 | — |
| $1M+ | — | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 4,770 | 73.9% | 66.6% | 66.6% | 73% of 3,278 | all hours |
| London | 3,577 | 73.2% | 67.8% | 68.1% | 73% of 2,542 | this session's |
| New York | 3,849 | 71.2% | 67.2% | 67.2% | 73% of 2,810 | this session's |
| After hours | 0 | — | — | — | — | — |

- **Asia**: z = +0.114 − 0.252·WB + 0.537·WS − 0.326·LB + 0.164·LS − 0.896·M − 0.066·F
- **London**: z = -0.133 − 0.313·WB − 0.045·WS − 0.174·LB + 0.068·LS − 0.921·M − 0.042·F
- **New York**: z = -0.008 − 0.103·WB + 0.275·WS − 0.183·LB + 0.142·LS − 0.737·M + 0.161·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 52.5% | 0.3829 | 11,924 |
| AI linear | 66.2% | 0.2570 | 11,924 |
| math only | 79.8% | 0.1359 | 11,924 |
| Kalshi price | 78.8% | 0.1420 | 11,152 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 53.2% | 68.1% | 67.9% |
| 5-10 min left | 52.3% | 80.6% | 80.8% |
| 1-5 min left | 51.9% | 88.7% | 89.1% |
| last minute | 51.5% | 98.0% | 95.8% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC221315-15 | NO | 0.00 | 0.44 | 0.35 |
| KXBTC15M-26DEC221300-00 | NO | 1.00 | 0.71 | 0.70 |
| KXBTC15M-26DEC221245-45 | YES | 0.50 | 0.75 | 0.70 |
| KXBTC15M-26DEC221230-30 | NO | 0.50 | 0.04 | 0.03 |
| KXBTC15M-26DEC221215-15 | NO | 0.50 | 0.00 | 0.01 |
| KXBTC15M-26DEC221200-00 | NO | 1.00 | 0.33 | 0.30 |
| KXBTC15M-26DEC221145-45 | YES | 1.00 | 0.90 | 0.92 |
| KXBTC15M-26DEC221130-30 | YES | 0.50 | 0.60 | 0.60 |
| KXBTC15M-26DEC221115-15 | NO | 1.00 | 0.03 | 0.02 |
| KXBTC15M-26DEC221100-00 | YES | 1.00 | 0.25 | 0.20 |
| KXBTC15M-26DEC221045-45 | YES | 0.50 | 0.96 | 0.96 |
| KXBTC15M-26DEC221030-30 | NO | 1.00 | 0.16 | 0.12 |

## Ready for a chart?

- Whale head: not yet (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
