// Settles claims whose source is an @auto spec. Unlike Pyth, this isn't trustless: the resolver key
// reads the public source and signs the result. The program records the evidence link and the value read.
import { getResolveInstruction, findProfilePda } from "@/claim-client";
import { chainNow, getClaim } from "@/lib/server/chain";
import { getOps, sendAsOps } from "@/lib/server/ops";
import { readSpec } from "@/lib/server/sources";
import { checkUrl, parseSpec, specTrue } from "@/lib/sources";
import { findClaimPda } from "@/lib/solana";

/** How long after the deadline a read still counts as "at the deadline". */
export const READ_WINDOW = 3600;

export type SourceSettle =
  | { ok: true; signature: string; value: number; authorRight: boolean }
  | { ok: false; status: number; error: string };

export async function settleSourceClaim(id: number): Promise<SourceSettle> {
  const claim = await getClaim(id);
  if (!claim) return { ok: false, status: 404, error: "No such claim." };
  const spec = parseSpec(claim.source);
  if (!spec) return { ok: false, status: 404, error: "Not an auto-settle claim." };
  if (claim.status !== "backed") return { ok: false, status: 409, error: claim.status === "resolved" ? "Already settled." : "Only backed claims settle." };
  const now = await chainNow();
  if (now < claim.resolvesAt) return { ok: false, status: 425, error: "The deadline hasn't passed yet." };
  if (now > claim.resolvesAt + READ_WINDOW) return { ok: false, status: 410, error: "The window to read this source at the deadline has passed. A person settles it from the evidence link." };
  const ops = await getOps();
  if (claim.resolver !== ops.address) return { ok: false, status: 403, error: "This claim names a different resolver." };
  let value: number;
  try {
    value = await readSpec(spec);
  } catch (e) {
    return { ok: false, status: 503, error: e instanceof Error ? e.message : "Couldn't read the source." };
  }
  const authorRight = specTrue(spec, value);
  const evidence = `${checkUrl(spec)}#read=${value}@${now}`.slice(0, 200);
  const [profile] = await findProfilePda({ handle: claim.handle });
  const signature = await sendAsOps([getResolveInstruction({ resolver: ops, profile, claim: await findClaimPda(id), authorRight, evidence })]);
  return { ok: true, signature, value, authorRight };
}
