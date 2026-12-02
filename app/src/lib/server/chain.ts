// Server-side reads from the claim program.
import {
  createSolanaRpc, getAddressEncoder, getBase58Decoder, getBase64Encoder, getProgramDerivedAddress, getUtf8Encoder,
  type Address, type Base58EncodedBytes, type ReadonlyUint8Array,
} from "@solana/kit";
import {
  CLAIM_DISCRIMINATOR,
  ClaimStatus,
  fetchMaybeProfile,
  findProfilePda,
  getClaimDecoder,
  getPriceTermsDecoder,
  PRICE_TERMS_DISCRIMINATOR,
  type Claim,
  type PriceTerms,
} from "@/claim-client";
import { feedById, formatFixed } from "@/lib/feeds";
import { PROGRAM_ID, RPC_URL, findClaimPda } from "@/lib/solana";
import type { ClaimView, PriceView, ProfileView } from "@/lib/view";
import { isOptedOut } from "@/lib/server/optout";

export const rpc = createSolanaRpc(RPC_URL);
const DEFAULT = "11111111111111111111111111111111";

const statusName = (s: ClaimStatus): ClaimView["status"] =>
  (["open", "backed", "unbacked", "resolved"] as const)[s];

const hex = (b: ArrayLike<number>) => Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");

function toPrice(t: PriceTerms): PriceView {
  const feedId = hex(t.feedId);
  const f = feedById(feedId);
  return {
    feedId,
    symbol: f?.symbol ?? "?",
    pair: f?.name ?? `feed ${feedId.slice(0, 8)}…`,
    above: t.above,
    threshold: formatFixed(t.threshold, t.expo),
    settledPrice: t.publishTime > 0n ? formatFixed(t.settledPrice, t.settledExpo) : null,
    publishTime: Number(t.publishTime),
  };
}

export async function getTerms(claim: Address): Promise<PriceTerms | null> {
  const [pda] = await getProgramDerivedAddress({ programAddress: PROGRAM_ID, seeds: [getUtf8Encoder().encode("terms"), getAddressEncoder().encode(claim)] });
  const info = await rpc.getAccountInfo(pda, { encoding: "base64" }).send();
  if (!info.value || info.value.owner !== PROGRAM_ID) return null;
  return getPriceTermsDecoder().decode(getBase64Encoder().encode(info.value.data[0]));
}

function toView(address: string, c: Claim, terms: PriceTerms | null = null): ClaimView {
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
    price: terms ? toPrice(terms) : null,
  };
}

const byDisc = (disc: ReadonlyUint8Array) =>
  rpc
    .getProgramAccounts(PROGRAM_ID, {
      encoding: "base64",
      filters: [{ memcmp: { offset: 0n, bytes: getBase58Decoder().decode(disc) as Base58EncodedBytes, encoding: "base58" } }],
    })
    .send();

export async function listClaims(): Promise<ClaimView[]> {
  const termsList = await byDisc(PRICE_TERMS_DISCRIMINATOR).catch(() => []);
  const tdec = getPriceTermsDecoder();
  const terms = new Map(termsList.map((a) => { const t = tdec.decode(getBase64Encoder().encode(a.account.data[0])); return [t.claim as string, t]; }));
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
    .map((a) => toView(a.pubkey, dec.decode(getBase64Encoder().encode(a.account.data[0])), terms.get(a.pubkey) ?? null))
    .filter((c) => !c.handle.startsWith("e2e_") && !isOptedOut(c.handle)) // test claims and opted-out authors stay off the feed
    .sort((a, b) => b.id - a.id);
}

export async function getClaim(id: number): Promise<ClaimView | null> {
  const pda = await findClaimPda(id);
  const info = await rpc.getAccountInfo(pda, { encoding: "base64" }).send();
  if (!info.value || info.value.owner !== PROGRAM_ID) return null;
  const c = getClaimDecoder().decode(getBase64Encoder().encode(info.value.data[0]));
  if (isOptedOut(c.handle)) return null;
  const terms = c.resolver === DEFAULT ? await getTerms(pda) : null;
  return toView(pda, c, terms);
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
