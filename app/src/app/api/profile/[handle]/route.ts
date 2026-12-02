import { isDemoHandle } from "@/lib/solana";
import { resolveXProfile } from "@/lib/server/xProfile";
import { normalizeHandle } from "@/lib/xProfile";

export async function GET(_req: Request, ctx: RouteContext<"/api/profile/[handle]">) {
  const handle = normalizeHandle((await ctx.params).handle);
  if (isDemoHandle(handle)) {
    return Response.json({ handle, name: null, image: null, verified: false });
  }
  const profile = await resolveXProfile(handle);
  return Response.json({
    handle: profile.handle,
    name: profile.name,
    image: profile.image,
    verified: profile.verified,
  });
}
