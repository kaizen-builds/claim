// Demo handle linking. The wallet proves it's theirs by signing a message; the app's
// attestor key then links the handle on-chain. There is NO X sign-in yet, so anyone
// can link any unclaimed handle on devnet. The UI labels this as a demo step.
import { address, getBase64Encoder, getPublicKeyFromAddress, getUtf8Encoder, isAddress, signatureBytes, verifySignature } from "@solana/kit";
import { NextResponse } from "next/server";
import { getLinkHandleInstructionAsync } from "@/claim-client";
import { getOps, sendAsOps } from "@/lib/server/ops";
import { getProfile } from "@/lib/server/chain";
import { linkMessage } from "@/lib/linkMessage";

const HANDLE = /^[a-z0-9_]{1,15}$/;

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { wallet?: string; handle?: string; signature?: string };
  const handle = body.handle?.toLowerCase().replace(/^@/, "") ?? "";
  if (!body.wallet || !isAddress(body.wallet) || !HANDLE.test(handle) || !body.signature)
    return NextResponse.json({ error: "Need a wallet, a handle and a signature." }, { status: 400 });

  const key = await getPublicKeyFromAddress(address(body.wallet));
  const sig = signatureBytes(new Uint8Array(getBase64Encoder().encode(body.signature)));
  const ok = await verifySignature(key, sig, getUtf8Encoder().encode(linkMessage(handle, body.wallet)));
  if (!ok) return NextResponse.json({ error: "That signature doesn't match this wallet." }, { status: 401 });

  const existing = await getProfile(handle);
  if (existing?.wallet && existing.wallet !== body.wallet && existing.activeStakes > 0)
    return NextResponse.json({ error: `@${handle} has money locked with another wallet.` }, { status: 409 });

  try {
    const ops = await getOps();
    const ix = await getLinkHandleInstructionAsync({ attestor: ops, wallet: address(body.wallet), handle });
    const signature = await sendAsOps([ix]);
    return NextResponse.json({ signature });
  } catch (e) {
    return NextResponse.json({ error: (e as Error).message.split("\n")[0] }, { status: 500 });
  }
}
