// Blink check: a fader uses ONLY the Action API (GET + POST), signs the returned
// transaction like a wallet would, and the fade lands on-chain.
// Usage: APP_URL=http://localhost:3311 RPC_URL=http://127.0.0.1:8899 CLAIM_ID=<backed claim id> npx tsx scripts/e2e-actions.ts
import {
  airdropFactory, createSolanaRpc, createSolanaRpcSubscriptions, generateKeyPairSigner, getBase64Encoder,
  getTransactionDecoder, lamports, signTransaction, getSignatureFromTransaction, getBase64EncodedWireTransaction,
} from "@solana/kit";

const APP = process.env.APP_URL ?? "http://localhost:3311";
const RPC_URL = process.env.RPC_URL ?? "http://127.0.0.1:8899";
const ID = process.env.CLAIM_ID!;
const ws = (u: string) => { const x = new URL(u); x.protocol = x.protocol === "https:" ? "wss:" : "ws:"; if (x.port) x.port = String(Number(x.port) + 1); return x.toString(); };
const rpc = createSolanaRpc(RPC_URL);
const rpcSubscriptions = createSolanaRpcSubscriptions(ws(RPC_URL));
let passed = 0;
const ok = (c: unknown, m: string) => { if (!c) throw new Error("FAIL: " + m); passed++; console.log("  ✔", m); };

async function main() {
  const fader = await generateKeyPairSigner();
  await airdropFactory({ rpc, rpcSubscriptions })({ recipientAddress: fader.address, lamports: lamports(200_000_000n), commitment: "confirmed" });
  const f = await fetch(`${APP}/api/faucet`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ wallet: fader.address }) });
  ok(f.ok, "fader got test dUSDC");

  const rules = await (await fetch(`${APP}/actions.json`)).json();
  ok(rules.rules?.[0]?.apiPath === "/api/actions/claim/*", "actions.json maps /c/* to the Action API");
  const get = await fetch(`${APP}/api/actions/claim/${ID}`);
  const meta = await get.json();
  ok(get.headers.get("access-control-allow-origin") === "*" && get.headers.get("x-action-version"), "Action GET sends spec CORS + version headers");
  ok(meta.type === "action" && meta.label === "Fade" && meta.links.actions.some((a: { href: string }) => a.href.includes("{amount}")), `GET describes a Fade action: ${meta.title.slice(0, 60)}…`);
  const icon = await fetch(meta.icon);
  ok(icon.ok && icon.headers.get("content-type")?.includes("image/png"), "Blink icon renders as PNG");

  const fadeHref = meta.links.actions.find((a: { label: string }) => a.label === "Fade 1").href;
  const post = await fetch(fadeHref, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: fader.address }) });
  const body = await post.json();
  ok(post.ok && body.type === "transaction" && body.transaction, `POST returns an unsigned transaction ("${body.message}")`);

  const before = await fetch(`${APP}/api/actions/claim/${ID}`).then((r) => r.json());
  const tx = getTransactionDecoder().decode(getBase64Encoder().encode(body.transaction));
  const signed = await signTransaction([fader.keyPair], tx);
  // A decoded wire transaction carries no lifetime metadata, so send raw and poll (as a wallet does).
  const sig = await rpc.sendTransaction(getBase64EncodedWireTransaction(signed), { encoding: "base64" }).send();
  for (let i = 0; i < 40; i++) {
    const st = (await rpc.getSignatureStatuses([sig]).send()).value[0];
    if (st?.err) throw new Error("tx failed: " + JSON.stringify(st.err));
    if (st?.confirmationStatus === "confirmed" || st?.confirmationStatus === "finalized") break;
    await new Promise((r) => setTimeout(r, 500));
  }
  console.log("    tx", getSignatureFromTransaction(signed));
  const after = await fetch(`${APP}/api/actions/claim/${ID}`).then((r) => r.json());
  ok(after.description !== before.description, "fade landed on-chain (open amount went down)");

  const bad = await fetch(`${APP}/api/actions/claim/${ID}?action=fade&amount=99999`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ account: fader.address }) });
  ok(bad.status === 400, `oversized fade is refused with a readable message ("${(await bad.json()).message}")`);
  console.log(`\n${passed} checks passed`);
  process.exit(0);
}
main().catch((e) => { console.error(e); process.exit(1); });
