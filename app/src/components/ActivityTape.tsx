import { Avatar } from "@/components/ClaimCard";
import { isDemoHandle } from "@/lib/solana";
import { Marquee } from "@/components/fx";
import { activityOf, type ClaimView } from "@/lib/view";
import type { XProfile } from "@/lib/xProfile";

export function ActivityTape({ claims, now, profiles = {} }: { claims: ClaimView[]; now: number; profiles?: Record<string, XProfile> }) {
  const items = activityOf(claims, now);
  if (items.length === 0) return null;
  return (
    <div className="mt-24">
      <div className="mb-3 flex items-center justify-center gap-2 font-mono text-[11px] uppercase tracking-[0.18em] text-gold-fg">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-yes opacity-40" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-yes" />
        </span>
        Live on the record
      </div>
      <Marquee duration={45}>
        {items.map((it) => (
          <div key={it.key} className="flex w-auto max-w-[22rem] shrink-0 items-center gap-3 rounded-full border border-border bg-white py-2 pl-2 pr-5">
            <Avatar handle={it.handle} size={28} image={profiles[it.handle]?.image} />
            <p className="min-w-0 truncate text-sm leading-snug text-foreground">
              <span className="font-medium">{(!isDemoHandle(it.handle) && profiles[it.handle]?.name) || `@${it.handle}`}</span>{" "}
              <span className="text-muted">{it.line}</span>
            </p>
          </div>
        ))}
      </Marquee>
    </div>
  );
}
