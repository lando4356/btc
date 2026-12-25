# LEARNER: the learn-only AI engine

Owner, Dec 21 2026: "Make a ai engine learner its only job is to learn then we will use it on a chart after it has live data" and "Machine will learn how much volume in and out makes chart stay in a direction how much to make it turn but not make it keep dropping Incase of false info."

It makes **no calls and no bets**. Every prediction below was scored **before** it learned the answer.

Updated 2026-12-25 00:02 UTC. Whale answers learned: **38,563**. Kalshi rounds learned: **205** (since 2026-12-22 01:20 UTC).

## 1. Whale head: up or down 60 s from now

Brier: lower is better (a coin flip = 0.2500).

| | right | Brier | answers |
|---|---|---|---|
| AI forest | 72.1% | 0.1942 | 38,563 |
| AI linear | 67.8% | 0.2092 | 38,563 |
| equation | 67.9% | 0.2068 | 38,563 |
| keeps going | 49.5% | 0.2610 | 38,443 |
| coin flip | 48.9% | 0.2500 | 38,563 |

By net whale volume in the last minute (AI forest, right %):

| whale $ | AI forest | keeps going | answers |
|---|---|---|---|
| no whale | 69.2% | 50.4% | 1,069 |
| $100-250k | 69.3% | 48.3% | 1,625 |
| $250-500k | 70.3% | 49.5% | 2,606 |
| $500k-1M | 70.8% | 49.9% | 4,401 |
| $1M+ | 72.7% | 49.5% | 28,862 |

### Stay or turn: what the next minute did after net whale volume

WITH = whales pushed the way the price already went in the last minute; AGAINST = they pushed the other way.

| net whale $ (last minute) | WITH: kept going | AGAINST: turned | |
|---|---|---|---|
| $100-250k | 48% of 886 | 51% of 730 | |
| $250-500k | 50% of 1487 | 51% of 1112 | |
| $500k-1M | 51% of 2631 | 52% of 1738 | |
| $1M+ | 49% of 22723 | 49% of 6077 | |

## 2. The equation (whale volume + liquidations → direction)

**P(UP in 60 s) = 1 / (1 + e^−z)**

**z = +0.212 − 0.692·WB − 0.167·WS − 1.341·LB + 1.436·LS − 0.780·M − 0.061·F**

WB / WS = ln(1 + whale buys / sells in the last minute ÷ $100k) · LB / LS = ln(1 + shorts / longs liquidated in the last minute ÷ $100k) (shorts liquidated = forced buys, longs = forced sells) · M = the last minute's move in volatility units · F = how far the price moved for the whale volume (near 0 or the wrong way = absorbed / false info). The numbers update as it learns.

Its calls (UP at 60%+, DOWN at 40% or less): right **73.5%** of 27,184

What the equation says right now (flat last minute):

| if in the last minute… | UP chance |
|---|---|
| $500k of whale buys | 26% |
| $500k of whale sells | 48% |
| $500k of shorts liquidated | 10% |
| $500k of longs liquidated | 94% |
| $500k whale buys + $500k shorts liquidated | 3% |
| $500k whale buys into $500k of longs liquidated | 82% |
| $1M whale sells + $1M longs liquidated | 96% |

### Heavy liquidations: did the next minute go the forced way?

| net liquidations (last minute) | shorts liquidated → went UP | longs liquidated → went DOWN |
|---|---|---|
| $100-250k | 41% of 492 | 47% of 498 |
| $250-500k | 51% of 282 | 56% of 263 |
| $500k-1M | 45% of 294 | 17% of 36 |
| $1M+ | 57% of 144 | 5% of 21 |

### Time of day: one equation per trading session (New York clock)

Asia 7 PM–3 AM · London 3–8 AM · New York 8 AM–4 PM · After hours 4–7 PM (ET). Each session's equation learns only from its own hours.

| session | answers | AI forest | equation (all hours) | equation (this session) | this session's calls | chart should use |
|---|---|---|---|---|---|---|
| Asia | 11,211 | 73.0% | 66.9% | 66.6% | 73% of 7,738 | all hours |
| London | 10,731 | 71.1% | 65.9% | 65.9% | 71% of 7,319 | this session's |
| New York | 12,302 | 71.9% | 69.3% | 69.0% | 74% of 8,918 | all hours |
| After hours | 4,319 | 72.8% | 71.3% | 71.9% | 78% of 3,248 | this session's |

- **Asia**: z = -0.001 − 0.539·WB + 0.187·WS − 0.540·LB + 0.797·LS − 0.587·M + 0.025·F
- **London**: z = +0.480 − 0.410·WB + 0.286·WS − 0.500·LB + 0.211·LS − 0.684·M + 0.191·F
- **New York**: z = +0.143 − 0.497·WB + 0.239·WS − 0.944·LB + 0.741·LS − 0.935·M − 0.074·F
- **After hours**: z = -0.081 − 0.615·WB − 0.099·WS − 0.634·LB + 0.254·LS − 0.885·M − 0.064·F

## 3. Round head: will BTC finish over Kalshi's strike (YES)

| | right | Brier | samples |
|---|---|---|---|
| AI forest | 53.3% | 0.4060 | 35,893 |
| AI linear | 69.0% | 0.2366 | 35,893 |
| math only | 79.8% | 0.1372 | 35,893 |
| Kalshi price | 78.6% | 0.1436 | 33,448 |

| time left | AI forest | math only | Kalshi price |
|---|---|---|---|
| 10-15 min left | 53.7% | 66.5% | 66.5% |
| 5-10 min left | 53.2% | 80.8% | 80.8% |
| 1-5 min left | 53.0% | 90.6% | 90.3% |
| last minute | 53.2% | 97.6% | 95.0% |

Last rounds (chances of YES with 5 min left):

| round | result | AI forest | math | Kalshi |
|---|---|---|---|---|
| KXBTC15M-26DEC241900-00 | NO | 1.00 | 0.42 | 0.33 |
| KXBTC15M-26DEC241845-45 | YES | 0.50 | 0.90 | 0.96 |
| KXBTC15M-26DEC241830-30 | NO | 1.00 | 0.16 | 0.12 |
| KXBTC15M-26DEC241815-15 | YES | 1.00 | 0.77 | 0.86 |
| KXBTC15M-26DEC241800-00 | YES | 0.50 | 0.97 | 0.99 |
| KXBTC15M-26DEC241745-45 | NO | 1.00 | 0.03 | 0.01 |
| KXBTC15M-26DEC241730-30 | YES | 1.00 | 1.00 | 1.00 |
| KXBTC15M-26DEC241715-15 | YES | 1.00 | 0.94 | 0.95 |
| KXBTC15M-26DEC241700-00 | YES | 0.50 | 0.97 | 0.97 |
| KXBTC15M-26DEC241645-45 | NO | 0.50 | 0.09 | 0.10 |
| KXBTC15M-26DEC241630-30 | NO | 0.50 | 0.15 | 0.11 |
| KXBTC15M-26DEC241615-15 | NO | 1.00 | 0.02 | 0.03 |

## Ready for a chart?

- Whale head: **yes** (needs 20,000+ answers and a Brier clearly under a coin flip's)
- Round head: not yet (needs 200+ rounds and a Brier under both the math and Kalshi's price)
