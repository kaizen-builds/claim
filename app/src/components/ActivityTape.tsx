import { Avatar } from "@/components/ClaimCard";
import { Marquee } from "@/components/fx";
import { activityOf, type ClaimView } from "@/lib/view";

export function ActivityTape({ claims, now }: { claims: ClaimView[]; now: number }) {
  const items = activityOf(claims, now);
  if (items.length === 0) return null;
  return (
    <div className="mt-10">
      <div className="mb-3 flex items-center justify-center gap-2 text-[11px] font-medium uppercase tracking-widest text-[#5C564E]">
        <span className="relative flex h-2 w-2">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#1B5E2F] opacity-40" />
          <span className="relative inline-flex h-2 w-2 rounded-full bg-[#1B5E2F]" />
        </span>
        Live on the record
      </div>
      <Marquee duration={45}>
        {items.map((it) => (
          <div key={it.key} className="glass flex w-72 shrink-0 items-center gap-3 rounded-2xl px-4 py-3">
            <Avatar handle={it.handle} size={28} />
            <p className="min-w-0 text-sm leading-snug text-[#161412]">
              <span className="font-medium">@{it.handle}</span>{" "}
              <span className="text-[#5C564E]">{it.line}</span>
            </p>
          </div>
        ))}
      </Marquee>
    </div>
  );
}
