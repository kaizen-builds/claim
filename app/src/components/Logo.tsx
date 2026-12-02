// Applied mark: a soft speech block (a take, said out loud) with an amber stake tab.
export const MARK_PATH =
  "M18 6 H46 C52.6 6 58 11.4 58 18 V38 C58 44.6 52.6 50 46 50 H26 L13.5 58.6 C11.2 60.2 8.1 58.4 8.3 55.6 L9.3 43.2 C7.2 41 6 38.1 6 35 V18 C6 11.4 11.4 6 18 6 Z";

export function LogoMark({ size = 28, inverted = false, id = "cm" }: { size?: number; inverted?: boolean; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="8" y1="58" x2="56" y2="6" gradientUnits="userSpaceOnUse">
          <stop stopColor={inverted ? "#E8F2D1" : "#3E4F0E"} />
          <stop offset="1" stopColor={inverted ? "#FFFFFF" : "#7C9A22"} />
        </linearGradient>
      </defs>
      <path d={MARK_PATH} fill={`url(#${id})`} />
      <rect x="34" y="17" width="13" height="13" rx="4.5" fill="#EBA21A" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={30} id="cm-head" />
      <span className="text-[1.45rem] font-semibold leading-none tracking-[-0.05em] text-foreground">claim</span>
    </span>
  );
}
