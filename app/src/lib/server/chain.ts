// Server-side reads from the claim program.
import { createSolanaRpc, getBase58Decoder, getBase64Encoder, type Address, type Base58EncodedBytes } from "@solana/kit";
import {
  CLAIM_DISCRIMINATOR,
  ClaimStatus,
  fetchMaybeProfile,
  findProfilePda,
  getClaimDecoder,
  type Claim,
} from "@/claim-client";
import { PROGRAM_ID, RPC_URL, findClaimPda } from "@/lib/solana";
import type { ClaimView, ProfileView } from "@/lib/view";

export const rpc = createSolanaRpc(RPC_URL);
const DEFAULT = "11111111111111111111111111111111";

const statusName = (s: ClaimStatus): ClaimView["status"] =>
  (["open", "backed", "unbacked", "resolved"] as const)[s];

function toView(address: string, c: Claim): ClaimView {
  return {
    id: Number(c.id),
    address,
    creator: c.creator,
    handle: c.handle,
    text: c.text,
    source: c.source,
    postUrl: c.postUrl,
    resolver: c.resolver,
    backer: c.backer === DEFAULT ? null : c.backer,
    stake: Number(c.stake),
    createdAt: Number(c.createdAt),
    backBy: Number(c.backBy),
    resolvesAt: Number(c.resolvesAt),
    fadeTotal: Number(c.fadeTotal),
    faders: c.faders,
    status: statusName(c.status),
    authorRight: c.authorRight,
    resolvedAt: Number(c.resolvedAt),
    evidence: c.evidence,
    authorPaid: c.authorPaid,
  };
}

export async function listClaims(): Promise<ClaimView[]> {
  const accounts = await rpc
    .getProgramAccounts(PROGRAM_ID, {
      encoding: "base64",
      filters: [
        {
          memcmp: {
            offset: 0n,
            bytes: getBase58Decoder().decode(CLAIM_DISCRIMINATOR) as Base58EncodedBytes,
            encoding: "base58",
          },
        },
      ],
    })
    .send();
  const dec = getClaimDecoder();
  return accounts
    .map((a) => toView(a.pubkey, dec.decode(getBase64Encoder().encode(a.account.data[0]))))
    .filter((c) => !c.handle.startsWith("e2e_")) // automated test claims, kept off the public feed
    .sort((a, b) => b.id - a.id);
}

export async function getClaim(id: number): Promise<ClaimView | null> {
  const pda = await findClaimPda(id);
  const info = await rpc.getAccountInfo(pda, { encoding: "base64" }).send();
  if (!info.value || info.value.owner !== PROGRAM_ID) return null;
  return toView(pda, getClaimDecoder().decode(getBase64Encoder().encode(info.value.data[0])));
}

export async function getProfile(handle: string): Promise<ProfileView | null> {
  const [pda] = await findProfilePda({ handle });
  const p = await fetchMaybeProfile(rpc, pda);
  if (!p.exists) return null;
  const d = p.data;
  return {
    handle: d.handle,
    wallet: d.wallet === DEFAULT ? null : d.wallet,
    claims: d.claims,
    backed: d.backed,
    unbacked: d.unbacked,
    right: d.right,
    wrong: d.wrong,
    activeStakes: d.activeStakes,
  };
}

/** Cluster time (what the program's Clock sees), falling back to wall time. */
export async function chainNow(): Promise<number> {
  try {
    const slot = await rpc.getSlot({ commitment: "confirmed" }).send();
    const t = await rpc.getBlockTime(slot).send();
    if (t !== null) return Number(t);
  } catch {}
  return Math.floor(Date.now() / 1000);
}

export type { Address };
