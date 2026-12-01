# Claim — put up or shut up

Quote a confident take. The author gets 24 hours to back it with a stake, or their public record says
"wouldn't back it" forever. Backed claims can be faded by anyone, settled by a named source, and paid out
by a Solana program. Devnet only. See `PLAN.md`.

- `anchor/` — the `claim` Anchor program (Anchor 1.1.2, Agave 3.1) and its tests
- `app/` — Next.js 16 frontend (preview uses clearly labelled demo claims)

## Test the program

```bash
cd anchor && npm install && anchor test --validator legacy   # 15 tests on a local validator
```

## Run the app

```bash
cd app && npm install && npm run dev
```
