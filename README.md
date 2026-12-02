# Claim — put up or shut up

> Everyone's sure on the timeline. Claim asks them to prove it.

Someone posts a confident take: *"ETH flips $5k before January. Easy."* You paste it into Claim. The drafter reads the
post and turns it into a checkable claim: a crisp statement, a deadline, a resolution source, edge cases and a stake.
You confirm it and it goes on-chain. The author gets
**24 hours to lock the stake**. If they back it, the claim becomes a market anyone can **fade** (take the other side)
straight from their X feed through a Blink. If they don't, their public record says **"wouldn't back it"**, permanently.
At the deadline it settles: **price calls settle themselves from Pyth** inside the program, anything else by the
resolver named at creation. The escrow pays out and both sides get a receipt.

Built for the Solana **Perps & Prediction Markets** hackathon (Dec 2026). Devnet only, test money only.

| | |
|---|---|
| Program ID | `EGyGbeK6DwdfkemC5XjYNx5R36eKDHECRuf8n5rhmArr` |
| Devnet | [Program on Solana Explorer](https://explorer.solana.com/address/EGyGbeK6DwdfkemC5XjYNx5R36eKDHECRuf8n5rhmArr?cluster=devnet) · dUSDC mint [`6hosNzDz4Rffwi2NPSpHQUG4x4MkqH4TC9bKMxzs9YdW`](https://explorer.solana.com/address/6hosNzDz4Rffwi2NPSpHQUG4x4MkqH4TC9bKMxzs9YdW?cluster=devnet) |
| IDL | [`idl/claim.json`](idl/claim.json) |
| Generated client | [`app/src/claim-client`](app/src/claim-client) (Codama, Kit-native) |
| Tests | 18 program tests (`anchor/tests`), 5 Pyth settlement tests in LiteSVM (`app/tests`), 3 Rust unit tests; devnet e2e: 19-check app, 8-check Blink, 13-check Pyth settlement (`app/scripts`) |
| CI | GitHub Actions: program build + tests, app lint + typecheck + build |

## Why it's different

Talk is cheap on the timeline. On Claim, **the author is the counterparty**. Quote a take and the person who said it
has 24 hours to put money behind it. If they do, it becomes a live market anyone can fade, straight from a Blink in
the feed. If they don't, it lands on their profile as "wouldn't back it", for good. The record of who backs their
words only means something because the money is real and escrowed by code.

## Why Solana

- **Blinks / Actions** put the Back and Fade buttons inside the post. That's the distribution loop.
- **Sub-cent fees, fast confirmation** make a $1 fade reasonable.
- **PDA-owned SPL vaults**: stakes are escrowed by the program, not by us.
- **Pyth on Solana**: the program reads a verified Pyth price account directly, so a price claim settles with no
  one deciding the outcome, and anyone can trigger it.

## How it works

```mermaid
sequenceDiagram
    participant C as Challenger
    participant P as Claim program
    participant A as Author (@handle)
    participant F as Faders
    participant R as Named resolver
    C->>P: create_claim(text, source, deadline, stake, resolver)
    Note over P: Open, back_by = now + 24h
    alt author backs in time
        A->>P: back_claim() locks stake in vault
        F->>P: fade(amount), even money, capped at stake
        alt price claim
        Note over P: anyone, after deadline
        P->>P: resolve_with_pyth(Pyth PriceUpdateV2 account)
    else other claim
        R->>P: resolve(author_right, evidence URL) after deadline
    end
        A->>P: claim_author_payout()
        F->>P: claim_payout()
    else window closes
        C->>P: expire_unbacked() (anyone)
        Note over P: Profile: "wouldn't back it" +1, permanent
    end
```

```mermaid
flowchart LR
    X[X post] -- quote / Blink --> App[Next.js app]
    App -- /api/actions --> Blink[Back / Fade Blink]
    App -- Kit client + wallet --> Prog[(claim program)]
    Blink -- signed tx --> Prog
    Ops[App server key: attestor + faucet] -- link_handle / mint dUSDC --> Prog
    Prog --- Config & Profile & Claim & Vault & Position
```

### Accounts

| Account | Seeds | Holds |
|---|---|---|
| `Config` | `["config"]` | admin, stake mint, attestor, back window, claim counter |
| `Profile` | `["profile", handle]` | handle, linked wallet, claims / backed / unbacked / right / wrong, active stakes |
| `Claim` | `["claim", id u64 LE]` | text, source, post URL, resolver, stake, back_by, resolves_at, fades, status, outcome, evidence |
| `PriceTerms` | `["terms", claim]` | price claims only: Pyth feed id, threshold + exponent, above/below, and the settling price and publish time |
| Vault | `["vault", claim]` | SPL token account owned by the Claim PDA |
| `Position` | `["position", claim, fader]` | fader's amount and paid flag |

### Instructions

| Instruction | Who | What |
|---|---|---|
| `initialize` | admin | sets mint, attestor, back window |
| `set_back_window` | admin | sets the backing window for new claims (24h in production) |
| `link_handle` | attestor | binds an X handle to a wallet; blocked while that handle has money locked |
| `create_claim` | anyone | records the take, source, resolver, stake and deadline |
| `create_price_claim` | anyone | same, plus `PriceTerms`; the resolver is set to the null key so no one can settle it by hand |
| `back_claim` | linked author | locks the stake before `back_by` |
| `expire_unbacked` | anyone | after `back_by`, stamps "wouldn't back it" |
| `fade` | anyone but the author | even money; total fades ≤ stake; closes at the deadline |
| `resolve` | named resolver | after the deadline; records outcome and evidence on-chain |
| `resolve_with_pyth` | anyone | price claims: checks the account is owned by the Pyth receiver, fully verified, the right feed, and published within 5 minutes after the deadline; compares exactly (i128 at a common exponent) |
| `claim_payout` / `claim_author_payout` | faders / author | pull their share from the vault |

**Author's bond (even money, no fees):** the author's stake sits in the Claim program, and anyone can match it 1v1.
Author right → author takes stake + all matches. Author wrong → each matcher gets 2× their match, and the unmatched
part of the stake goes back to the author.

## The fade market: how fades are priced and paid out

Once the author backs a claim, it gets its own binary market on the **PREDICT pm-AMM** (program
`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`, devnet, via `@pm-amm/sdk`). **Back** buys YES ("the author is right"),
**Fade** buys NO. This is how a crowd sizes in against one author's take, and it's where the odds come from.

- **Opening:** the ops key creates the market as soon as the claim is backed. It ends at the claim's deadline, starts at
  50%, and is seeded with 200 mUSDC of liquidity. The market id is derived from the claim id, so no database is needed.
- **Pricing:** the pm-AMM curve, `x = L(uΦ(u)+φ(u)−u)`, `y = L(uΦ(u)+φ(u))`, with the price of YES `Φ((y−x)/L)`. Each
  trade moves the odds, and a bigger trade gets a worse average price. Liquidity decays as `L = L0·√(T−t)`, so the same
  trade moves the odds more near the deadline, when a claim is most volatile. That's the dynamic pm-AMM's uniform-loss
  property.
- **Live odds and price impact:** the claim page and the Blink quote every trade with the program's own math
  (`src/lib/market.ts`): shares out, average price, price impact, and odds before and after. Fees are included. Fills
  match the quote exactly on devnet (`scripts/market-e2e.ts`).
- **Fees:** 2% on the mUSDC leg, split 50% to the protocol and 50% to the market creator (the Claim ops key).
- **Payout:** each winning share redeems for 1 mUSDC (`claim_winnings`), so a fade bought at 40% pays 2.5× if the author
  is wrong. YES + NO can always be redeemed 1:1, and the pool's solvency is checked on every swap.
- **Settlement stays single-sourced:** the claim settles first in the Claim program (Pyth for price claims, the named
  resolver otherwise). The keeper then mirrors that exact outcome into the market's `resolve_market`, because the ops key
  is the market authority. `scripts/market-cycle.ts` runs the whole loop on devnet: back, fade, settle, mirror, redeem.

**Why a pm-AMM, not a pool or an order book:** a single take has no market makers waiting on it, so an order book is
empty. A parimutuel pool has no price until it closes. A constant-product pool or LMSR bleeds its liquidity unevenly
and is all but wiped out at expiry. The pm-AMM is built for outcome tokens: there's instant liquidity at a fair price
from the first fade, odds react to flow, and LP losses are uniform over the claim's life.

## Settling non-price claims, and disputes

Price claims need nobody: the program reads Pyth. For everything else, the plan is:

1. The named resolver posts the result plus a proof link on-chain (`resolve`, live today).
2. **Dispute window (roadmap):** 24 hours, or minutes under demo timing. Anyone can dispute by posting a small bond,
   which stops spam disputes.
3. Undisputed → it settles. Disputed → a named fallback adjudicator (on devnet, the ops resolver key) decides. A
   frivolous dispute loses its bond. If the adjudicator can't decide, the claim is refunded at cost.

**Devnet-stage trust assumption, stated plainly:** today the resolver key settles non-price claims directly, with
evidence on-chain and no dispute window yet. The bond and window need a program upgrade, so they're documented here
rather than half-built. The claim page says the same thing next to every non-price source.

## Consent and abuse

- **Only the author can back.** Backing needs the wallet linked to the handle. Anyone can fade or match.
- **Unclaimed, not shamed:** while the author's window is open, a claim shows as **Unclaimed**. It becomes
  "wouldn't back it" only after the window closes.
- **Opt out:** an author can ask for their handle to be opted out (`OPTED_OUT_HANDLES`). The app then hides every claim
  on it, including the pages, feed, Blink and card, and the tag bot won't create new ones. On devnet this is a list kept by
  the operator; a signed on-chain opt-out is the upgrade.
- Claims quote public posts word for word, with a link to the source.

## Reputation

Profiles and the author line on every claim card show a badge computed from the on-chain Claim accounts: **backed vs
ducked** ("7 backed, 3 ducked"; ducked means the window closed unbacked) and total stake locked. The **hit rate** only
appears after 5 settled claims, so one lucky call isn't a track record. Seeded accounts are tagged DEMO. The share card
shows the result, the record and the live market odds.

## Demo timing

`npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/demo-timing.ts 120` shrinks the on-chain back window
for new claims (here to 2 minutes), and `… demo-timing.ts off` restores 24h. Every claim created with a short window is
labelled **Demo timing** on screen. The fade market's minimum life is 5 minutes, so a full demo cycle takes about 6.

### Trust model (honest version)

- **Handles:** a wallet can't prove it owns an X handle on-chain, so an attestor key run by the app links them. On devnet
  this is a clearly labelled demo step; X sign-in is the planned upgrade.
- **Resolution:** price claims settle from Pyth inside the program; nobody, including us, can choose the outcome. The
  settler does pick which update in the 5-minute window to submit; Pyth's sponsored SOL/USD feed updates about every
  30 seconds on devnet, so that choice is between near-identical prices. Other claims name their resolver and source at
  creation, before any money moves, and show both on every claim.
- **Drafting:** the AI only writes wording. For price claims the asset must map to a known Pyth feed and the threshold
  must parse to an exact number, in plain code; those terms are what goes on-chain.

## Look

Paper and ink with one strong accent. Warm paper (`#F6F2EA`) heroes give way to white sections, with ink text (`#0C0D14`), slate body copy (`#5B6070`) and warm hairlines (`#E2DCCF`). The accent is deep cobalt (`#2340C8`, about 7:1 on paper, also the buttons and the italic accent words), with tomato (`#D9381E`) for fades. Back is cobalt on a pale blue tint (`#E3E9FB`); labels are slate (`#4A5068`). Type is Instrument Serif for headlines and quotes (with its italic for accent words), Inter Tight for the interface and body copy, and JetBrains Mono for labels, numbers and on-chain values. All three are under the SIL Open Font License, via Google Fonts (share cards embed the `@fontsource` files). A hairline top bar replaces a floating nav, buttons are 12px-radius rectangles, cards are 24 to 28px. Mobile-first.

- **Mark:** four soft lobes around a squared centre, like a drone seen from above. Light grey for dark surfaces (the avatar, favicon tile, share cards on ink), with a darker variant for light backgrounds (the header). The wordmark is a lowercase "claim" in Inter Tight 600 with tight tracking. Files are in `brand/logo/`: SVG and PNG, wordmarks, and a sheet with colourways, sizes down to 16px and two unused proportion studies. The @claimonsol avatar and banner are in `brand/`.
- **Motion:** the hero background is a field of fine hairlines that flow like a live price chart and, once per 12-second loop, snap onto one straight "settled" line. In step with it, the hero ticket plays a short loop: a post on the timeline gets tagged, turns into a claim ticket with its terms and a ticking back window, and is stamped when the author backs it (an illustration using the DEMO seed claim). In "How Claim works", a price line draws as you scroll, the 24h back window opens and the line snaps flat when it settles. There are also smooth scrolling (Lenis, MIT), a rotating headline word, staggered fade-ins and number tickers. Everything pauses offscreen and goes static under `prefers-reduced-motion`.
- **Credits:** these patterns are adapted from free, MIT-licensed components by Magic UI, Aceternity UI and React Bits. They're rewritten as small local components in `app/src/components/fx.tsx` and `NumberTicker.tsx`.
- **Profiles:** public X handles show the display name and profile picture when we can resolve them (cached for a day). Handles starting with `demo_` never look up a real person: they keep a generated avatar and the DEMO label.

- **Screenshots:** `shots/` has desktop and mobile shots of the home, claim, create and profile pages, plus the share card.

## Blinks (Solana Actions)

Every claim page has an Action API, so a `/c/<id>` link unfurls as a Blink in any Actions-aware client.

| Endpoint | What it does |
|---|---|
| `GET /actions.json` | maps `/c/*` to `/api/actions/claim/*` |
| `GET /api/actions/claim/<id>` | Blink card: **Back it** while the author's window is open; once backed, **Back 10 / Fade 10 / Fade 50 / custom** on the pm-AMM with live odds and price impact; **Collect winnings** once settled |
| `POST /api/actions/claim/<id>?action=back` | unsigned transaction for the linked author to lock the stake |
| `POST /api/actions/claim/<id>?action=buy&side=yes\|no&amount=<n>` | unsigned pm-AMM swap (creates the token accounts it needs) |
| `POST /api/actions/claim/<id>?action=collect` | unsigned `claim_winnings` after the market settles |
| `POST /api/actions/claim/<id>?action=fade&amount=<n>` | legacy: match the author's bond 1v1 in the Claim program |
| `GET /api/og/claim/<id>` | the card image: Blink icon and shareable receipt (`?format=wide` for X) |

## Drafting a claim

`POST /api/draft` with `{ url }` or `{ text }`. For an X link it reads the post without API keys (X's public embed
endpoints) and falls back to asking for the pasted text. An LLM (any OpenAI-compatible endpoint) returns a structured
draft: statement, kind, asset, direction, threshold, deadline, source, edge cases, suggested stake, and whether the post
is checkable at all. Price terms are then re-derived by rules and only accepted if they map to a Pyth feed.

## Wallet and tagging without copy-paste

**Wallet.** One Connect wallet sheet (header, claim page, new-claim form) built on Wallet Standard. Detected wallets
sit first, then Phantom, Solflare and Backpack, with a few more under More wallets, each with its official mark. A
wallet that isn't in the browser links to its install page, or on a phone to reopen this site inside its in-app
browser. Connected state shows the address, a devnet badge, copy and disconnect.

**Getting a post in, free, no X API:**

- **Tag [@claimonsol](https://x.com/claimonsol)** under a post (see the bot below).
- **Swap the domain.** `claimonsol.vercel.app/<handle>/status/<id>` and `claimonsol.vercel.app/x/<any x.com path>` redirect
  to a prefilled claim (profiles go to `/u/<handle>`).
- Or paste the link on `/new`. If the public embed can't be read, the form asks for the post text.

Link parsing is covered by `npm run test:links`.

## Templates and settlement

On `/new`, claims start from a pasted post, a Price template or a Custom template.

- **Price** settles on-chain from Pyth: the program checks the price itself.
- **Custom** (and any other non-price claim) is settled by the demo resolver from a source or proof link, which is
  shown on the receipt.

## X tag bot: [@claimonsol](https://x.com/claimonsol)

Reply to a post and tag **@claimonsol**; the bot drafts a claim from the post you replied to, creates it with that
post's author as the author, and replies with the claim link (which unfurls as a Blink). Two modes, same code:

- **Free, semi-automatic** (no paid X API): `scripts/bot-poll-free.ts` takes links to posts that tag @claimonsol, creates
  the claims and prints each exact reply text, claim link, Blink link and a one-tap reply link. A person posts the reply.
- **Automatic** (paid X API): `GET /api/bot/mentions` polls mentions through the X API v2 and replies itself. It only
  posts when `X_BOT_LIVE=1`; otherwise it reports what it would do.

```bash
cd app
npx tsx scripts/bot-poll-free.ts https://x.com/<user>/status/<id> [more links] [--no-create]   # nothing is posted
npx tsx scripts/bot-dry-run.ts https://x.com/<user>/status/<id> --tagger <you>                  # single post, add --create for devnet
```

## App API

| Endpoint | What it does |
|---|---|
| `POST /api/faucet` | mints 100 test dUSDC, plus 0.05 SOL for fees if the wallet is empty, plus 1,000 mUSDC for the market (hourly) |
| `GET /api/market/<id>` | the claim's pm-AMM market state (`?account=` adds that wallet's mUSDC and share balances) |
| `POST /api/market/<id>` | `{op:"buy",account,side,amount}` / `{op:"claim",account}` return instructions to sign; `{op:"ensure"}` opens the market for a backed claim; `{op:"faucet",account}` |
| `POST /api/link` | demo handle link: the wallet signs a message, the attestor links the handle on-chain |
| `POST /api/draft` | claim draft from a post link or text (above) |
| `POST /api/settle/<id>` | settles a due price claim with `resolve_with_pyth` (the program checks everything; the server only pays the fee) |
| `GET /api/cron/settle` | keeper: settles every due price claim, opens markets for backed claims, mirrors settled outcomes into their markets (`Authorization: Bearer $CRON_SECRET`). Vercel Hobby runs this once a day (`app/vercel.json`); a GitHub Actions schedule (`.github/workflows/settle.yml`, every 5 minutes) covers the 5-minute Pyth window |
| `GET /api/bot/mentions` | X tag bot poll (`Authorization: Bearer $CRON_SECRET`, `?since_id=`) |

### Environment

| Variable | Needed for |
|---|---|
| `OPS_SECRET` | server key (attestor, faucet, demo resolver, fee payer) |
| `NEXT_PUBLIC_SOLANA_RPC_URL`, `NEXT_PUBLIC_DUSDC_MINT`, `NEXT_PUBLIC_RESOLVER` | cluster + mint + resolver (written by `npm run bootstrap`) |
| `LLM_API_KEY` (or `SERV_API_KEY`), optional `LLM_BASE_URL`, `LLM_MODEL` | AI drafting; without it the drafter falls back to rules only |
| `CRON_SECRET` | keeper and bot routes |
| `X_BEARER_TOKEN`, `X_BOT_USER_ID` | automatic bot: read @claimonsol's mentions |
| `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`, `X_BOT_LIVE=1` | bot: create claims and post replies |

## Repo layout

```
anchor/   Anchor 1.1.2 workspace: programs/claim (Rust), tests/claim.ts
idl/      Anchor IDL (source of truth for the client)
app/      Next.js 16 app: pages, API routes (Actions, faucet, link), Codama client in src/claim-client
app/scripts/  bootstrap (mint + config), set-window, seed (DEMO claims), e2e + e2e-actions + e2e-pyth, bot-dry-run, codama
app/tests/    LiteSVM program tests for Pyth settlement (mock price accounts, clock warp)
PLAN.md   Scope, schedule, demo script, risks
```

## Run it

Requirements: Rust, Solana CLI 3.1 (Agave), Anchor CLI 1.1.2, Node 20+.

```bash
# program + tests (starts a local validator)
cd anchor && npm install && npm test        # = anchor test --validator legacy

# local end to end
solana-test-validator --reset --upgradeable-program EGyGbeK6DwdfkemC5XjYNx5R36eKDHECRuf8n5rhmArr anchor/target/deploy/claim.so ~/.config/solana/id.json
cd app && npm install
RPC_URL=http://127.0.0.1:8899 CLUSTER=localnet BACK_WINDOW=120 npm run bootstrap   # dUSDC mint + config, writes .env.local
RPC_URL=http://127.0.0.1:8899 npx tsx scripts/seed.ts                               # optional DEMO claims
npm run build && npx next start -p 3311
APP_URL=http://localhost:3311 RPC_URL=http://127.0.0.1:8899 npm run e2e              # 19 checks
npm run test:program                                                                # Pyth settlement tests in LiteSVM (after anchor build)
APP_URL=http://localhost:3311 npx tsx scripts/e2e-pyth.ts                           # devnet: price claims settled from Pyth
npm run codegen                                                                     # regenerate the client after changing the program
```

The server key (`OPS_SECRET`) is the attestor, faucet mint authority and demo resolver. It lives only in `.env.local` / Vercel env, never in git.

## What was built during the hackathon

Everything in this repo was written from scratch between Dec 2 and Dec 8, 2026. The commit history is the record.

## Status

- [x] Program: 12 instructions, 18 tests on a local validator + 5 LiteSVM Pyth tests + 3 unit tests
- [x] Re-link lock: a handle with money locked can't be moved to another wallet
- [x] IDL + generated Kit client
- [x] Wallet connect (Wallet Standard via Kit: Phantom, Solflare, Backpack…), create / claim / profile pages on the real program
- [x] dUSDC faucet + demo handle linking (server-attested, labelled demo)
- [x] Blinks for Back and Fade, verified by signing the Action's transaction end to end
- [x] Card image (Blink icon + receipt)
- [x] Deployed to devnet; e2e (19 checks) and Blink e2e (8 checks) pass against it
- [x] AI claim drafting from a post link or text, with rule-checked Pyth terms for price calls
- [x] Pyth auto-settlement (`create_price_claim` + `resolve_with_pyth`), devnet e2e: 13 checks
- [x] @claimonsol tag bot: free semi-automatic mode and paid automatic mode, dry-run from any post link
- [x] Fade market on the pm-AMM: live odds, price impact, Back/Fade in the app and the Blink, outcome mirrored on settle; devnet full cycle passes (`scripts/market-cycle.ts`)
- [x] Reputation badge (backed vs ducked, hit rate after 5 settled, total staked) on cards, profiles and the share card
- [ ] Bonded dispute window for non-price claims (documented above)
- [ ] Live X bot (needs the bot account's API keys), resolver console, receipt share flow, Vercel deploy

## License

MIT

Claims whose handle starts with `demo_` are labelled DEMO seed data. Handles starting with `e2e_` are automated test claims created by `npm run e2e`; they stay on-chain but are hidden from the feed.
