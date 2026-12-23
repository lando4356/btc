# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-23 00:03 UTC. Whale answers learned: **16,262**. Kalshi rounds learned: **91** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.6% | 0.1928 | 16,262 |
| AI linear | 69.6% | 0.2023 | 16,262 |
| equation | 68.2% | 0.2047 | 16,262 |
| keeps going | 50.2% | 0.2597 | 16,214 |
| coin flip | 48.9% | 0.2500 | 16,262 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 71.3% | 51.7% | 439 |
| $100-250k | 71.6% | 48.4% | 682 |
| $250-500k | 68.7% | 49.6% | 1,061 |
| $500k-1M | 71.7% | 48.6% | 1,736 |
| $1M+ | 73.1% | 50.5% | 12,344 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 47% of 390 | 50% of 287 | |
| $250-500k | 51% of 634 | 53% of 423 | |
| $500k-1M | 50% of 1027 | 54% of 684 | |
| $1M+ | 50% of 9604 | 50% of 2728 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.406 − 0.531·WB + 0.262·WS − 1.041·LB + 0.628·LS − 0.867·M − 0.066·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.7%** of 11,626

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 37% |
| $500k of whale sells | 71% |
| $500k of shorts liquidated | 19% |
| $500k of longs liquidated | 82% |
| $500k whale buys + $500k shorts liquidated | 8% |
| $500k whale buys into $500k of longs liquidated | 64% |
| $1M whale sells + $1M longs liquidated | 93% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 205 | 52% of 219 |
| $250-500k | 51% of 162 | 74% of 88 |
| $500k-1M | 46% of 196 | 0% of 3 |
| $1M+ | 59% of 111 | — |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 4,798 | 73.9% | 66.6% | 66.6% | 73% of 3,301 | this session's |
| London | 3,577 | 73.2% | 67.8% | 68.1% | 73% of 2,542 | this session's |
| New York | 5,728 | 71.4% | 67.1% | 67.1% | 73% of 4,066 | this session's |
| After hours | 2,159 | 71.6% | 75.2% | 75.5% | 81% of 1,720 | this session's |

- **Asia**: z = +0.063 − 0.480·WB + 0.330·WS − 0.334·LB + 0.163·LS − 0.918·M − 0.143·F
- **London**: z = -0.133 − 0.313·WB − 0.045·WS − 0.174·LB + 0.068·LS − 0.921·M − 0.042·F
- **New York**: z = +0.460 − 0.366·WB + 0.269·WS − 0.531·LB + 0.198·LS − 0.808·M + 0.134·F
- **After hours**: z = +0.045 − 0.344·WB + 0.379·WS − 0.643·LB + 0.260·LS − 0.962·M − 0.023·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 57.2% | 0.3569 | 15,939 |
| AI linear | 68.1% | 0.2475 | 15,939 |
| math only | 80.6% | 0.1323 | 15,939 |
| Kalshi price | 79.0% | 0.1418 | 14,800 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 58.1% | 67.8% | 66.9% |
| 5-10 min left | 57.2% | 81.7% | 81.8% |
| 1-5 min left | 56.4% | 90.5% | 90.4% |
| last minute | 56.0% | 98.3% | 94.5% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC221900-00 | YES | 0.00 | 0.95 | 0.95 |
| KXBTC15M-26DEC221845-45 | NO | 0.02 | 0.07 | 0.05 |
| KXBTC15M-26DEC221830-30 | NO | 0.00 | 0.27 | 0.17 |
| KXBTC15M-26DEC221815-15 | NO | 0.80 | 0.18 | 0.11 |
| KXBTC15M-26DEC221800-00 | YES | 0.00 | 0.93 | 0.99 |
| KXBTC15M-26DEC221745-45 | NO | 1.00 | 0.12 | 0.02 |
| KXBTC15M-26DEC221730-30 | YES | 1.00 | 0.99 | 0.99 |
| KXBTC15M-26DEC221715-15 | YES | 0.98 | 0.99 | 0.99 |
| KXBTC15M-26DEC221700-00 | YES | 0.50 | 0.98 | 0.99 |
| KXBTC15M-26DEC221645-45 | NO | 1.00 | 0.35 | 0.34 |
| KXBTC15M-26DEC221630-30 | YES | 1.00 | 0.76 | 0.80 |
| KXBTC15M-26DEC221615-15 | YES | 1.00 | 0.92 | 0.94 |

## Ready for a chart?

- Whale head: not yet (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
