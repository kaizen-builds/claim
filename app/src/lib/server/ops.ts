// The app's server key ("ops"): attestor for handle links, dUSDC mint authority,
// and the demo resolver. Loaded from the OPS_SECRET env var (never committed).
import {
  appendTransactionMessageInstructions,
  createKeyPairSignerFromBytes,
  createSolanaRpcSubscriptions,
  createTransactionMessage,
  getSignatureFromTransaction,
  pipe,
  sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner,
  setTransactionMessageLifetimeUsingBlockhash,
  signTransactionMessageWithSigners,
  type Instruction,
  type KeyPairSigner,
} from "@solana/kit";
import { RPC_URL, wsUrl } from "@/lib/solana";
import { rpc } from "@/lib/server/chain";

let cached: Promise<KeyPairSigner> | null = null;
export function getOps(): Promise<KeyPairSigner> {
  if (!process.env.OPS_SECRET) throw new Error("OPS_SECRET is not set");
  cached ??= createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(process.env.OPS_SECRET)));
  return cached;
}

const rpcSubscriptions = createSolanaRpcSubscriptions(process.env.SOLANA_WS_URL ?? wsUrl(RPC_URL));
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions });

export async function sendAsOps(instructions: Instruction[]): Promise<string> {
  const ops = await getOps();
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(ops, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(instructions, m),
  );
  const signed = await signTransactionMessageWithSigners(msg);
  await sendAndConfirm(signed as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
  return getSignatureFromTransaction(signed);
}
