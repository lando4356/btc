# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-25 05:42 UTC. Whale answers learned: **42,630**. Kalshi rounds learned: **227** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.1% | 0.1946 | 42,630 |
| AI linear | 67.5% | 0.2100 | 42,630 |
| equation | 67.6% | 0.2082 | 42,630 |
| keeps going | 49.6% | 0.2607 | 42,498 |
| coin flip | 48.9% | 0.2500 | 42,630 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 69.0% | 50.4% | 1,199 |
| $100-250k | 69.2% | 49.0% | 1,865 |
| $250-500k | 70.4% | 49.4% | 2,923 |
| $500k-1M | 70.9% | 49.8% | 4,907 |
| $1M+ | 72.8% | 49.7% | 31,736 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 48% of 1013 | 50% of 841 | |
| $250-500k | 50% of 1684 | 51% of 1229 | |
| $500k-1M | 51% of 2936 | 52% of 1939 | |
| $1M+ | 49% of 24935 | 49% of 6732 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.403 − 0.391·WB + 0.290·WS − 1.448·LB + 1.528·LS − 0.505·M + 0.162·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.1%** of 29,877

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 43% |
| $500k of whale sells | 72% |
| $500k of shorts liquidated | 10% |
| $500k of longs liquidated | 96% |
| $500k whale buys + $500k shorts liquidated | 5% |
| $500k whale buys into $500k of longs liquidated | 92% |
| $1M whale sells + $1M longs liquidated | 99% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 39% of 528 | 47% of 498 |
| $250-500k | 52% of 294 | 56% of 263 |
| $500k-1M | 45% of 294 | 17% of 36 |
| $1M+ | 57% of 144 | 5% of 21 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 15,278 | 72.8% | 66.2% | 66.2% | 72% of 10,452 | all hours |
| London | 10,731 | 71.1% | 65.9% | 65.9% | 71% of 7,319 | this session's |
| New York | 12,302 | 71.9% | 69.3% | 69.0% | 74% of 8,918 | all hours |
| After hours | 4,319 | 72.8% | 71.3% | 71.9% | 78% of 3,248 | this session's |

- **Asia**: z = +0.215 − 0.388·WB + 0.334·WS − 0.700·LB + 0.896·LS − 0.571·M + 0.144·F
- **London**: z = +0.480 − 0.410·WB + 0.286·WS − 0.500·LB + 0.211·LS − 0.684·M + 0.191·F
- **New York**: z = +0.143 − 0.497·WB + 0.239·WS − 0.944·LB + 0.741·LS − 0.935·M − 0.074·F
- **After hours**: z = -0.081 − 0.615·WB − 0.099·WS − 0.634·LB + 0.254·LS − 0.885·M − 0.064·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.8% | 0.4035 | 39,793 |
| AI linear | 70.0% | 0.2296 | 39,793 |
| math only | 79.6% | 0.1386 | 39,793 |
| Kalshi price | 78.4% | 0.1449 | 37,093 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 54.1% | 66.5% | 66.6% |
| 5-10 min left | 53.8% | 80.2% | 80.3% |
| 1-5 min left | 53.6% | 90.6% | 90.2% |
| last minute | 53.7% | 97.5% | 95.2% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC250030-30 | YES | 0.90 | 0.84 | 0.81 |
| KXBTC15M-26DEC250015-15 | YES | 0.99 | 0.98 | 0.98 |
| KXBTC15M-26DEC250000-00 | YES | 0.97 | 0.48 | 0.48 |
| KXBTC15M-26DEC242345-45 | YES | 0.00 | 0.83 | 0.88 |
| KXBTC15M-26DEC242330-30 | NO | 0.00 | 0.27 | 0.29 |
| KXBTC15M-26DEC242315-15 | NO | 0.00 | 0.16 | 0.11 |
| KXBTC15M-26DEC242300-00 | NO | 1.00 | 0.17 | 0.12 |
| KXBTC15M-26DEC242245-45 | YES | 0.00 | 0.96 | 0.95 |
| KXBTC15M-26DEC242230-30 | NO | 0.00 | 0.95 | 0.97 |
| KXBTC15M-26DEC242215-15 | NO | 0.00 | 0.08 | 0.04 |
| KXBTC15M-26DEC242200-00 | NO | 0.10 | 0.04 | 0.03 |
| KXBTC15M-26DEC242145-45 | NO | 0.90 | 0.92 | 0.90 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
