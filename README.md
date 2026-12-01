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
| Devnet | deploy pending (see [Status](#status)) |
| IDL | [`idl/claim.json`](idl/claim.json) |
| Generated client | [`app/src/claim-client`](app/src/claim-client) (Codama, Kit-native) |
| Tests | `anchor/tests/claim.ts`, 17 passing on a local validator |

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

## Repo layout

```
anchor/   Anchor 1.1.2 workspace: programs/claim (Rust), tests/claim.ts
idl/      Anchor IDL (source of truth for the client)
app/      Next.js 16 app: pages, API routes (Actions, faucet, link), Codama client in src/claim-client
PLAN.md   Scope, schedule, demo script, risks
```

## Run it

Requirements: Rust, Solana CLI 3.1 (Agave), Anchor CLI 1.1.2, Node 20+.

```bash
# program + tests (starts a local validator)
cd anchor && npm install && npm test        # = anchor test --validator legacy

# app
cd app && npm install && npm run dev        # http://localhost:3000
npm run codegen                             # regenerate the client after changing the program
```

## What was built during the hackathon

Everything in this repo was written from scratch between Dec 2 and Dec 8, 2026. The commit history is the record.

## Status

- [x] Program: 9 instructions, 17 tests passing on a local validator
- [x] Re-link lock: a handle with money locked can't be moved to another wallet
- [x] IDL + generated Kit client
- [ ] Devnet deploy and dUSDC faucet
- [ ] Wallet connect + create / claim pages on devnet
- [ ] Blinks for Back and Fade
- [ ] Receipt cards

## License

MIT
