// Settles price claims from Pyth. resolve_with_pyth is permissionless; the ops
// key just pays the fee. It passes the sponsored push-feed account for the
// claim's feed, which the program checks (owner, full verification, feed id,
// publish time inside the window after the deadline).
import { address, getBase64Encoder } from "@solana/kit";
import { findProfilePda, getResolveWithPythInstructionAsync } from "@/claim-client";
import { feedById } from "@/lib/feeds";
import { chainNow, getClaim, rpc } from "@/lib/server/chain";
import { mirrorResolution } from "@/lib/server/market";
import { sendAsOps } from "@/lib/server/ops";
import { findClaimPda } from "@/lib/solana";

export const SETTLE_WINDOW = 300;

export type SettleResult =
  | { ok: true; signature: string; price: string }
  | { ok: false; status: number; error: string };

/** Read a PriceUpdateV2 account (Full layout). */
export async function readPush(account: string) {
  const info = await rpc.getAccountInfo(address(account), { encoding: "base64" }).send();
  if (!info.value) return null;
  const d = Buffer.from(getBase64Encoder().encode(info.value.data[0]));
  if (d[40] !== 1) return null;
  return { feedId: d.subarray(41, 73).toString("hex"), price: d.readBigInt64LE(73), expo: d.readInt32LE(89), publishTime: Number(d.readBigInt64LE(93)) };
}

export async function settlePriceClaim(id: number): Promise<SettleResult> {
  const claim = await getClaim(id);
  if (!claim?.price) return { ok: false, status: 404, error: "Not a price claim." };
  if (claim.status !== "backed") return { ok: false, status: 409, error: claim.status === "resolved" ? "Already settled." : "Only backed claims settle." };
  const now = await chainNow();
  if (now < claim.resolvesAt) return { ok: false, status: 425, error: "The deadline hasn't passed yet." };
  const feed = feedById(claim.price.feedId);
  if (!feed) return { ok: false, status: 400, error: "Unknown price feed." };
  const px = await readPush(feed.push);
  if (!px) return { ok: false, status: 503, error: "Couldn't read the Pyth price account." };
  if (px.publishTime < claim.resolvesAt) return { ok: false, status: 425, error: "Pyth hasn't published a price since the deadline yet. Try again in a minute." };
  if (px.publishTime > claim.resolvesAt + SETTLE_WINDOW) {
    return { ok: false, status: 410, error: "The live feed has moved past the settlement window. This one needs a historical Pyth update posted (requires a Pyth API key)." };
  }
  const [profile] = await findProfilePda({ handle: claim.handle });
  const signature = await sendAsOps([
    await getResolveWithPythInstructionAsync({ profile, claim: await findClaimPda(id), priceUpdate: address(feed.push) }),
  ]);
  // Same outcome into the claim's pm-AMM market (best effort; the cron retries).
  const settled = await getClaim(id);
  if (settled) await mirrorResolution(settled, await chainNow()).catch(() => null);
  return { ok: true, signature, price: String(Number(px.price) * 10 ** px.expo) };
}
