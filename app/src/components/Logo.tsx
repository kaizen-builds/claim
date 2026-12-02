// Applied mark: a heavy rounded C with a mint confirmation dot in the opening.
// Reads at 16px; mint stays mint on light and inverted colourways.
const C_PATH = "M40.713,17.445 A19.000,19.000 0 1 0 40.713,46.555";

export function LogoMark({ size = 28, inverted = false }: { size?: number; inverted?: boolean }) {
  const stroke = inverted ? "#FFFFFF" : "#171717";
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path d={C_PATH} stroke={stroke} strokeWidth={14} strokeLinecap="round" />
      <circle cx="50.7" cy="32" r="6.4" fill="#10B981" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={30} />
      <span className="text-[1.35rem] font-extrabold leading-none tracking-[-0.04em] text-foreground">claim</span>
    </span>
  );
}
