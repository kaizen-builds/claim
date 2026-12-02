// Devnet faucet: 100 test dUSDC per request (+ 1,000 mUSDC for the fade market when allowed), plus a small SOL drip for fees if the wallet is empty.
import { address, isAddress, lamports, type Instruction } from "@solana/kit";
import { getTransferSolInstruction } from "@solana-program/system";
import {
  findAssociatedTokenPda,
  getCreateAssociatedTokenIdempotentInstructionAsync,
  getMintToInstruction,
  TOKEN_PROGRAM_ADDRESS,
} from "@solana-program/token";
import { NextResponse } from "next/server";
import { rpc } from "@/lib/server/chain";
import { marketFaucet } from "@/lib/server/market";
import { getOps, sendAsOps } from "@/lib/server/ops";
import { DUSDC_MINT } from "@/lib/solana";

const last = new Map<string, number>();
const DRIP = 50_000_000n; // 0.05 SOL

export async function POST(req: Request) {
  const { wallet } = (await req.json().catch(() => ({}))) as { wallet?: string };
  if (!wallet || !isAddress(wallet)) return NextResponse.json({ error: "Send a valid wallet address." }, { status: 400 });
  if (!DUSDC_MINT) return NextResponse.json({ error: "Faucet isn't configured." }, { status: 503 });
  const now = Date.now();
  if (now - (last.get(wallet) ?? 0) < 30_000) return NextResponse.json({ error: "Easy, one top-up every 30 seconds." }, { status: 429 });
  last.set(wallet, now);

  try {
    const ops = await getOps();
    const owner = address(wallet);
    const [ata] = await findAssociatedTokenPda({ owner, mint: DUSDC_MINT, tokenProgram: TOKEN_PROGRAM_ADDRESS });
    const ixs: Instruction[] = [
      await getCreateAssociatedTokenIdempotentInstructionAsync({ payer: ops, owner, mint: DUSDC_MINT }),
      getMintToInstruction({ mint: DUSDC_MINT, token: ata, mintAuthority: ops, amount: 100_000_000n }),
    ];
    const [{ value: userSol }, { value: opsSol }] = await Promise.all([
      rpc.getBalance(owner).send(),
      rpc.getBalance(ops.address).send(),
    ]);
    const drip = userSol < 10_000_000n && opsSol > 500_000_000n;
    if (drip) ixs.push(getTransferSolInstruction({ source: ops, destination: owner, amount: lamports(DRIP) }));
    const signature = await sendAsOps(ixs);
    // Also 1,000 mUSDC for the fade market (pm-AMM devnet faucet, once an hour per wallet).
    const m = await marketFaucet(wallet).catch(() => ({ ok: false }));
    return NextResponse.json({ signature, dusdc: 100, musdc: m.ok ? 1000 : 0, sol: drip ? 0.05 : 0 });
  } catch (e) {
    last.delete(wallet);
    return NextResponse.json({ error: (e as Error).message.split("\n")[0] }, { status: 500 });
  }
}
