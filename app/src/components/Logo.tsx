// Claim mark: a speech bubble that resolves into a check. A take, settled.
export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <defs>
        <linearGradient id="claim-g" x1="8" y1="6" x2="58" y2="58" gradientUnits="userSpaceOnUse">
          <stop stopColor="#E4FF7A" />
          <stop offset="1" stopColor="#A6F000" />
        </linearGradient>
      </defs>
      <path d="M14 6h36a10 10 0 0 1 10 10v24a10 10 0 0 1-10 10H28l-12 10v-10h-2A10 10 0 0 1 4 40V16A10 10 0 0 1 14 6Z" fill="url(#claim-g)" />
      <path d="m19 28 8 8 17-17" stroke="#07080A" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-xl font-bold tracking-tight text-white">claim</span>
    </span>
  );
}
