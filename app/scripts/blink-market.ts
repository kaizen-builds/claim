// Signs and sends the Blink's pm-AMM "Fade" transaction for a claim as the devnet trader, like a wallet would.
// Usage: APP_URL=http://localhost:3311 npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/blink-market.ts <id> <yes|no> <amount>
import { createKeyPairSignerFromBytes, getBase64Encoder, getTransactionDecoder, getBase64EncodedWireTransaction, signTransaction } from "@solana/kit";
import { readFileSync } from "node:fs";
import { rpc } from "@/lib/server/chain";

async function main() {
  const [id = "8", side = "no", amount = "5"] = process.argv.slice(2);
  const APP = process.env.APP_URL ?? "http://localhost:3311";
  const kp = JSON.parse(readFileSync("/workspace/claim/keys/market-trader.json", "utf8"));
  const trader = await createKeyPairSignerFromBytes(Uint8Array.from(kp));
  const r = await fetch(`${APP}/api/actions/claim/${id}?action=buy&side=${side}&amount=${amount}`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: trader.address }) });
  const j = (await r.json()) as { transaction?: string; message?: string };
  if (!j.transaction) throw new Error(`Blink refused: ${j.message}`);
  const tx = getTransactionDecoder().decode(getBase64Encoder().encode(j.transaction));
  const signed = await signTransaction([trader.keyPair], tx);
  const sig = await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64", preflightCommitment: "confirmed" }).send();
  console.log(j.message, sig);
}
main().catch((e) => { console.error(e); process.exit(1); });
