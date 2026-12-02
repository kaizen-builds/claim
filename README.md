# Claim — put up or shut up

> Everyone's sure on the timeline. Claim asks them to prove it.

Someone posts a confident take: *"ETH flips $5k before January. Easy."* You quote it on Claim. That creates an
on-chain claim with the exact words, a named resolution source, a deadline and a stake. The author gets
**24 hours to lock the stake**. If they back it, the claim becomes a market anyone can **fade** (take the other side)
straight from their X feed through a Blink. If they don't, their public record says **"wouldn't back it"**, permanently.
At the deadline the named resolver settles it, the escrow pays out, and both sides get a receipt.

Built for the Solana **Perps & Prediction Markets** hackathon (Dec 2026). Devnet only, test money only.

| | |
|---|---|
| Program ID | `EGyGbeK6DwdfkemC5XjYNx5R36eKDHECRuf8n5rhmArr` |
| Devnet | [Program on Solana Explorer](https://explorer.solana.com/address/EGyGbeK6DwdfkemC5XjYNx5R36eKDHECRuf8n5rhmArr?cluster=devnet) · dUSDC mint [`6hosNzDz4Rffwi2NPSpHQUG4x4MkqH4TC9bKMxzs9YdW`](https://explorer.solana.com/address/6hosNzDz4Rffwi2NPSpHQUG4x4MkqH4TC9bKMxzs9YdW?cluster=devnet) |
| IDL | [`idl/claim.json`](idl/claim.json) |
| Generated client | [`app/src/claim-client`](app/src/claim-client) (Codama, Kit-native) |
| Tests | 18 program tests (`anchor/tests`), 19-check app e2e and 8-check Blink e2e, both also run against devnet (`app/scripts`) |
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
        R->>P: resolve(author_right, evidence URL) after deadline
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
| Vault | `["vault", claim]` | SPL token account owned by the Claim PDA |
| `Position` | `["position", claim, fader]` | fader's amount and paid flag |

### Instructions

| Instruction | Who | What |
|---|---|---|
| `initialize` | admin | sets mint, attestor, back window |
| `set_back_window` | admin | sets the backing window for new claims (24h in production) |
| `link_handle` | attestor | binds an X handle to a wallet; blocked while that handle has money locked |
| `create_claim` | anyone | records the take, source, resolver, stake and deadline |
| `back_claim` | linked author | locks the stake before `back_by` |
| `expire_unbacked` | anyone | after `back_by`, stamps "wouldn't back it" |
| `fade` | anyone but the author | even money; total fades ≤ stake; closes at the deadline |
| `resolve` | named resolver | after the deadline; records outcome and evidence on-chain |
| `claim_payout` / `claim_author_payout` | faders / author | pull their share from the vault |

**Payouts (even money, no fees):** author right → author takes stake + all fades. Author wrong → each fader gets 2× their
fade, and the unmatched part of the stake goes back to the author.

### Trust model (honest version)

- **Handles:** a wallet can't prove it owns an X handle on-chain, so an attestor key run by the app links them. On devnet
  this is a clearly labelled demo step; X sign-in is the planned upgrade.
- **Resolution:** the resolver and the resolution source are fixed at creation, before any money moves, and shown on
  every claim. Automatic resolution from price oracles is on the roadmap.

## Blinks (Solana Actions)

Every claim page has an Action API, so a `/c/<id>` link unfurls as a Blink in any Actions-aware client.

| Endpoint | What it does |
|---|---|
| `GET /actions.json` | maps `/c/*` to `/api/actions/claim/*` |
| `GET /api/actions/claim/<id>` | Blink card: **Back it** while the author's window is open, **Fade 1 / 5 / 10 / custom** once backed, disabled when closed |
| `POST /api/actions/claim/<id>?action=back` | unsigned transaction for the linked author to lock the stake |
| `POST /api/actions/claim/<id>?action=fade&amount=<n>` | unsigned transaction to fade (creates the token account if needed) |
| `GET /api/og/claim/<id>` | the card image: Blink icon and shareable receipt (`?format=wide` for X) |

## App API

| Endpoint | What it does |
|---|---|
| `POST /api/faucet` | mints 100 test dUSDC, plus 0.05 SOL for fees if the wallet is empty |
| `POST /api/link` | demo handle link: the wallet signs a message, the attestor links the handle on-chain |

## Repo layout

```
anchor/   Anchor 1.1.2 workspace: programs/claim (Rust), tests/claim.ts
idl/      Anchor IDL (source of truth for the client)
app/      Next.js 16 app: pages, API routes (Actions, faucet, link), Codama client in src/claim-client
app/scripts/  bootstrap (mint + config), set-window, seed (DEMO claims), e2e + e2e-actions, codama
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
npm run codegen                                                                     # regenerate the client after changing the program
```

The server key (`OPS_SECRET`) is the attestor, faucet mint authority and demo resolver. It lives only in `.env.local` / Vercel env, never in git.

## What was built during the hackathon

Everything in this repo was written from scratch between Dec 2 and Dec 8, 2026. The commit history is the record.

## Status

- [x] Program: 10 instructions, 18 tests passing on a local validator
- [x] Re-link lock: a handle with money locked can't be moved to another wallet
- [x] IDL + generated Kit client
- [x] Wallet connect (Wallet Standard via Kit: Phantom, Solflare, Backpack…), create / claim / profile pages on the real program
- [x] dUSDC faucet + demo handle linking (server-attested, labelled demo)
- [x] Blinks for Back and Fade, verified by signing the Action's transaction end to end
- [x] Card image (Blink icon + receipt)
- [x] Deployed to devnet; e2e (19 checks) and Blink e2e (8 checks) pass against it
- [ ] Resolver console, receipt download/share flow, Vercel deploy

## License

MIT

Claims whose handle starts with `demo_` are labelled DEMO seed data. Handles starting with `e2e_` are automated test claims created by `npm run e2e`; they stay on-chain but are hidden from the feed.
