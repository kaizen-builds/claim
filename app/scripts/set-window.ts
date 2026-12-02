// Admin: set the backing window (seconds) for new claims. Usage: RPC_URL=... WINDOW=86400 npx tsx scripts/set-window.ts
import { appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc, createSolanaRpcSubscriptions, createTransactionMessage, pipe, sendAndConfirmTransactionFactory, setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners } from "@solana/kit";
import { readFileSync } from "node:fs";
import { fetchConfig, findConfigPda, getSetBackWindowInstruction } from "../src/claim-client";

const RPC_URL = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const rpc = createSolanaRpc(RPC_URL);
const u = new URL(RPC_URL); u.protocol = u.protocol === "https:" ? "wss:" : "ws:"; if (u.port) u.port = String(Number(u.port) + 1);
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(u.toString()) });
async function main() {
const admin = await createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(new URL("../../keys/ops.json", import.meta.url), "utf8"))));
const [config] = await findConfigPda();
const { value: blockhash } = await rpc.getLatestBlockhash().send();
const msg = pipe(createTransactionMessage({ version: 0 }), (m) => setTransactionMessageFeePayerSigner(admin, m), (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m), (m) => appendTransactionMessageInstructions([getSetBackWindowInstruction({ admin, config, backWindow: BigInt(process.env.WINDOW ?? "86400") })], m));
await sendAndConfirm((await signTransactionMessageWithSigners(msg)) as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
console.log("back window now", (await fetchConfig(rpc, config)).data.backWindow.toString(), "seconds");
}
main().catch((e) => { console.error(e); process.exit(1); });
