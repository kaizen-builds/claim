// Applied mark: four soft lobes around a squared centre, like a drone seen from above.
// Light grey for dark surfaces; the darker variant is for light surfaces (header, favicon tile uses the light one on ink).
export const MARK_PATH =
  "M32.00 20.50 C41.00 20.50 40.22 18.23 41.77 12.43 A8 8 0 1 1 51.57 22.23 C45.77 23.78 43.50 23.00 43.50 32.00 C43.50 41.00 45.77 40.22 51.57 41.77 A8 8 0 1 1 41.77 51.57 C40.22 45.77 41.00 43.50 32.00 43.50 C23.00 43.50 23.78 45.77 22.23 51.57 A8 8 0 1 1 12.43 41.77 C18.23 40.22 20.50 41.00 20.50 32.00 C20.50 23.00 18.23 23.78 12.43 22.23 A8 8 0 1 1 22.23 12.43 C23.78 18.23 23.00 20.50 32.00 20.50 Z";

export function LogoMark({ size = 28, light = false, id = "cm" }: { size?: number; light?: boolean; id?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <defs>
        <linearGradient id={id} x1="10" y1="56" x2="54" y2="8" gradientUnits="userSpaceOnUse">
          <stop stopColor={light ? "#AEB4BF" : "#1B1E2B"} />
          <stop offset="1" stopColor={light ? "#D6D9DF" : "#3A4052"} />
        </linearGradient>
      </defs>
      <path d={MARK_PATH} fill={`url(#${id})`} />
    </svg>
  );
}

export function Wordmark({ light = false, id = "cm-head" }: { light?: boolean; id?: string }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark size={32} light={light} id={id} />
      <span className={`text-[1.45rem] font-semibold leading-none tracking-[-0.05em] ${light ? "text-inverse-fg" : "text-foreground"}`}>claim</span>
    </span>
  );
}
