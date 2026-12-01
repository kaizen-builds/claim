// One-time setup per cluster: creates the dUSDC test mint (authority = ops key),
// initializes the program config, and writes app/.env.local.
// Usage: RPC_URL=http://127.0.0.1:8899 CLUSTER=localnet BACK_WINDOW=86400 npx tsx scripts/bootstrap.ts
import {
  appendTransactionMessageInstructions, createKeyPairSignerFromBytes, createSolanaRpc, createSolanaRpcSubscriptions,
  createTransactionMessage, generateKeyPairSigner, getSignatureFromTransaction, pipe, sendAndConfirmTransactionFactory,
  setTransactionMessageFeePayerSigner, setTransactionMessageLifetimeUsingBlockhash, signTransactionMessageWithSigners,
  type Instruction, type KeyPairSigner, address,
} from "@solana/kit";
import { getCreateAccountInstruction } from "@solana-program/system";
import { getInitializeMint2Instruction, getMintSize, TOKEN_PROGRAM_ADDRESS } from "@solana-program/token";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { getInitializeInstructionAsync, findConfigPda, fetchMaybeConfig } from "../src/claim-client";

const RPC_URL = process.env.RPC_URL ?? "https://api.devnet.solana.com";
const CLUSTER = process.env.CLUSTER ?? "devnet";
const BACK_WINDOW = BigInt(process.env.BACK_WINDOW ?? "86400");
const keys = new URL("../../keys/", import.meta.url).pathname;

function ws(u: string) {
  const x = new URL(u);
  x.protocol = x.protocol === "https:" ? "wss:" : "ws:";
  if (x.port) x.port = String(Number(x.port) + 1);
  return x.toString();
}
const rpc = createSolanaRpc(RPC_URL);
const sendAndConfirm = sendAndConfirmTransactionFactory({ rpc, rpcSubscriptions: createSolanaRpcSubscriptions(ws(RPC_URL)) });

async function send(payer: KeyPairSigner, ixs: Instruction[]) {
  const { value: blockhash } = await rpc.getLatestBlockhash().send();
  const msg = pipe(
    createTransactionMessage({ version: 0 }),
    (m) => setTransactionMessageFeePayerSigner(payer, m),
    (m) => setTransactionMessageLifetimeUsingBlockhash(blockhash, m),
    (m) => appendTransactionMessageInstructions(ixs, m),
  );
  const signed = await signTransactionMessageWithSigners(msg);
  await sendAndConfirm(signed as Parameters<typeof sendAndConfirm>[0], { commitment: "confirmed" });
  return getSignatureFromTransaction(signed);
}

const loadKey = async (p: string) => createKeyPairSignerFromBytes(Uint8Array.from(JSON.parse(readFileSync(p, "utf8"))));

async function main() {
  const opsBytes = readFileSync(keys + "ops.json", "utf8");
  const ops = await loadKey(keys + "ops.json");
  const statePath = keys + `state-${CLUSTER}.json`;
  const state: { mint?: string } = existsSync(statePath) ? JSON.parse(readFileSync(statePath, "utf8")) : {};

  if (!state.mint) {
    const mint = await generateKeyPairSigner();
    const space = BigInt(getMintSize());
    const rent = await rpc.getMinimumBalanceForRentExemption(space).send();
    const sig = await send(ops, [
      getCreateAccountInstruction({ payer: ops, newAccount: mint, lamports: rent, space, programAddress: TOKEN_PROGRAM_ADDRESS }),
      getInitializeMint2Instruction({ mint: mint.address, decimals: 6, mintAuthority: ops.address, freezeAuthority: null }),
    ]);
    state.mint = mint.address;
    writeFileSync(statePath, JSON.stringify(state, null, 2));
    console.log("dUSDC mint created:", mint.address, sig);
  } else console.log("dUSDC mint:", state.mint);

  const [configPda] = await findConfigPda();
  const existing = await fetchMaybeConfig(rpc, configPda);
  if (!existing.exists) {
    const ix = await getInitializeInstructionAsync({ admin: ops, mint: address(state.mint), backWindow: BACK_WINDOW, attestor: ops.address });
    console.log("config initialized:", await send(ops, [ix]));
  } else console.log("config exists; back window", existing.data.backWindow.toString(), "s");

  const env = [
    `NEXT_PUBLIC_SOLANA_RPC_URL=${RPC_URL}`,
    `NEXT_PUBLIC_SOLANA_CHAIN=solana:${CLUSTER}`,
    `NEXT_PUBLIC_DUSDC_MINT=${state.mint}`,
    `NEXT_PUBLIC_RESOLVER=${ops.address}`,
    `OPS_SECRET=${opsBytes.trim()}`,
    "",
  ].join("\n");
  writeFileSync(new URL("../.env.local", import.meta.url).pathname, env, { mode: 0o600 });
  console.log("wrote app/.env.local (secret not printed)");
}
main().catch((e) => { console.error(e); process.exit(1); });
