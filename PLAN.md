# Claim — "put up or shut up"

Solana Perps & Prediction Markets hackathon. Deadline **Tue Dec 8 2026, 4:00 PM ET (10:00 PM WAT)**.
Everything below is built fresh during the hackathon. Devnet only.

## The story in one paragraph

Someone posts a confident take: "ETH flips $5k before January." You quote it on Claim. That creates an
on-chain claim with the exact words, a named resolution source, a deadline, and a stake. The author gets
24 hours to put money behind it. If they back it, the claim becomes a live market anyone can fade straight
from their X feed through a Blink. If they don't, their profile shows "wouldn't back it" forever. When the
deadline hits, the named resolver settles it, the pot pays out, and everybody gets a receipt card worth posting.

What makes it new: the author is the counterparty. The "wouldn't back it" record is the product, and it exists only because the challenge is public and on-chain.

## Why Solana

- Blinks / Actions put the back-or-fade button inside the tweet. That is the distribution loop and it only exists on Solana.
- Sub-cent fees and ~400 ms confirmation make $1 fades sensible.
- SPL token vaults owned by program PDAs: funds are escrowed by code, not by us.

## Architecture

```
X post ──quote──▶ Next.js app (Vercel) ──tx──▶ Anchor program `claim` (devnet)
   ▲                 │  /api/actions/* (Solana Actions spec, Blinks)        │
   └──Blink unfurl───┘  /api/og/* receipt cards (next/og)                    ▼
                                                              PDAs: Config, Profile, Claim, Vault, Position
```

### Program accounts (Anchor 0.31)

| Account | Seeds | Holds |
|---|---|---|
| `Config` | `["config"]` | admin, USDC mint, attestor key (links X handle → wallet), back window (24h on devnet, seconds in tests), claim counter |
| `Profile` | `["profile", sha256(lowercase handle)]` | handle, linked wallet (optional), counts: backed / unbacked / right / wrong |
| `Claim` | `["claim", id u64 LE]` | creator, author handle hash, text (≤280), resolution source (≤200), resolver pubkey, stake, back_by, resolves_at, fade_total, status, outcome, evidence |
| Vault | `["vault", claim]` | SPL token account owned by the Claim PDA (escrow) |
| `Position` | `["position", claim, fader]` | fader, amount, claimed flag |

### Instructions (MVP)

1. `initialize(back_window_secs, attestor)` — admin sets mint and attestor once.
2. `link_handle(handle)` — attestor + wallet co-sign; binds an X handle to a wallet. On devnet the attestor is the app server after X sign-in (stretch) or a clearly labelled demo link.
3. `create_claim(handle, text, source, resolver, stake, resolves_at)` — anyone; creates Profile if new; `back_by = now + back_window`.
4. `back_claim()` — only the wallet linked to the handle; locks `stake` USDC in the vault before `back_by`.
5. `expire_unbacked()` — anyone, after `back_by`; marks Unbacked and increments the profile's unbacked count. Permanent.
6. `fade(amount)` — anyone except the author, while Backed and before `resolves_at`; even money, capped so total fades ≤ stake.
7. `resolve(author_right, evidence)` — named resolver only, after `resolves_at`; records outcome + evidence URL on-chain; updates profile right/wrong.
8. `claim_payout()` — author or fader pulls their share from the vault.

Payout (even money, no fees in MVP):
- Author right → author gets stake + all fades.
- Author wrong → each fader gets 2× their fade; the unmatched part of the stake goes back to the author.

### Resolution for the demo

The creator names a resolver pubkey and a resolution source string at creation (e.g. "CoinGecko ETH/USD daily close, Dec 31"). Both are on-chain and shown on every card, so everyone knows who settles and by what before money goes in. For the demo the resolver is a Claim-operated key. Price claims skip the human entirely: `create_price_claim` stores a Pyth feed, threshold and direction, and anyone can call `resolve_with_pyth` after the deadline with a verified Pyth price published in the next 5 minutes (built Dec 2). Still open: void + refund if a resolver misses a grace window.

### Devnet USDC

We create our own 6-decimal SPL mint ("dUSDC") and a faucet endpoint that mints 100 dUSDC to any wallet. Labelled as test money everywhere.

### App (Next.js on Vercel, same stack as Centiv)

- `/` — the story + live feed of claims (backed / waiting / wouldn't back it).
- `/new` — paste a tweet URL or text → name source, deadline, stake → create.
- `/c/[id]` — the claim page: countdown, back / fade buttons, pot.
- `/u/[handle]` — the public record: backed vs unbacked, right vs wrong.
- `/api/actions/claim/[id]` — Actions GET (metadata) + POST (unsigned tx for back or fade); `/actions.json` at the root.
- `/api/og/receipt/[id]` — receipt card PNGs: "backed and right", "backed and wrong", "wouldn't back it".
- Brand: deliberately not Centiv's orange; to be shown in screenshots for approval.

## Scope

**MVP (must ship)**: program with all 8 instructions + tests; devnet deploy; dUSDC faucet; create / claim / profile pages with wallet adapter; Blink for back + fade; receipt cards; seeded demo claims clearly marked DEMO; 2-minute video.

**Stretch (only if MVP is done)**: X sign-in to link handles for real; Pyth auto-resolution; void/refund after grace period; "ride with the author" (back alongside them); leaderboard of most-unbacked handles; notifications to the author via a reply draft.

## Schedule (WAT)

| Day | Goal |
|---|---|
| Wed Dec 2 | ✅ Program + tests, devnet deploy, dUSDC faucet, pages, Blinks. ✅ AI drafting, Pyth auto-settlement, @claimonsol tag bot (free semi-automatic mode) |
| Thu Dec 3 | Free semi-automatic @claimonsol bot (done); automatic mode once paid X API keys exist; settlement keeper on a schedule; dedicated RPC; X sign-in for handle linking (stretch) |
| Fri Dec 4 | Resolver console for non-price claims, receipt share flow, void + refund when a resolver misses the window |
| Sat Dec 5 | pm-AMM pricing for fades |
| Sun Dec 6 | Site redesign, screenshots to kaizen, push + Vercel deploy after his yes |
| Mon Dec 7 | Record demo, video edit + voiceover, README, submission text |
| Tue Dec 8 | **Buffer.** Submit by 6 PM WAT at the latest (4 hours before close) |

## Demo script (2 min)

1. **0:00 Hook** — a real-looking tweet (demo account) "SOL above $300 by Dec 31. Easy." Narrator: "Everyone's confident on the timeline. Almost nobody puts money behind it."
2. **0:15 Quote it** — paste the URL into Claim, pick source "Pyth SOL/USD at 23:59 UTC Dec 31", stake 50 dUSDC. One signature. The claim is on-chain.
3. **0:35 The Blink** — the challenge unfurls in the X feed with a Back button. The clock says 23:59:41 left.
4. **0:50 Two endings** — Author A backs it: 50 dUSDC locked. Author B lets the clock run out: their profile now reads "wouldn't back it", for good.
5. **1:10 Fade** — from the feed, two people fade A for 20 and 30 dUSDC. Pot: 100.
6. **1:25 Resolve** — the named resolver settles it with the evidence link on-chain. Payouts land.
7. **1:40 Receipts** — "Backed and wrong", "Wouldn't back it" cards. The profile page shows the record.
8. **1:55 Close** — "Talk is cheap. Claim makes it cost something." Built on Solana; Blinks are the reason it can live in the feed.

## Risks

- **Handle ownership**: we can't prove an X handle on-chain. Mitigation: attestor-linked handles; demo links clearly labelled; X OAuth is stretch.
- **Resolver trust**: a named resolver is centralised. Mitigation: resolver and source are fixed before any money moves; Pyth for price claims as stretch.
- **Blinks on X**: X unfurling needs a registered/trusted action URL; judges may not have it unfurl. Mitigation: show it in dial.to and a Blink-enabled wallet; record it for the video.
- **Toolchain/time**: Anchor + Agave build issues. Mitigation: day 1 is toolchain + tests only.
- **Legal look**: real-money betting on people's takes. Devnet test money only; framed as accountability, not gambling.
- **Approvals**: repo creation, push and Vercel deploy each need kaizen's yes; screenshots first.
