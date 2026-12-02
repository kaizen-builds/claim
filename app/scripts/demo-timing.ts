// Demo timing: shrink (or restore) the on-chain back window for NEW claims.
// Claims created while it's short show a "Demo timing" label on screen.
// Usage: npx tsx --env-file=.env.local --tsconfig tsconfig.json scripts/demo-timing.ts <seconds|off>
import { fetchConfig, findConfigPda, getSetBackWindowInstructionAsync } from "@/claim-client";
import { rpc } from "@/lib/server/chain";
import { getOps, sendAsOps } from "@/lib/server/ops";

export const FULL_WINDOW = 86_400;

export async function setBackWindow(seconds: number) {
  const sig = await sendAsOps([await getSetBackWindowInstructionAsync({ admin: await getOps(), backWindow: BigInt(seconds) })]);
  return sig;
}

async function main() {
  const arg = process.argv[2];
  if (!arg) {
    const c = await fetchConfig(rpc, (await findConfigPda())[0]);
    return console.log(`back window: ${c.data.backWindow}s`);
  }
  const s = arg === "off" ? FULL_WINDOW : Number(arg);
  if (!(s > 0)) throw new Error("seconds > 0 or 'off'");
  console.log(`back window → ${s}s`, await setBackWindow(s));
}
if (require.main === module) main().catch((e) => { console.error(e); process.exit(1); });
