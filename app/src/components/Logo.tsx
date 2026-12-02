// Applied mark: a notary seal with a custom C. A take, stamped on the record.
// Alternatives (ticket, monogram, clasp) live in brand/logo/.
const SEAL = "M32.000,5.500 A8.150,8.150 0 0 1 45.250,9.050 A8.150,8.150 0 0 1 54.950,18.750 A8.150,8.150 0 0 1 58.500,32.000 A8.150,8.150 0 0 1 54.950,45.250 A8.150,8.150 0 0 1 45.250,54.950 A8.150,8.150 0 0 1 32.000,58.500 A8.150,8.150 0 0 1 18.750,54.950 A8.150,8.150 0 0 1 9.050,45.250 A8.150,8.150 0 0 1 5.500,32.000 A8.150,8.150 0 0 1 9.050,18.750 A8.150,8.150 0 0 1 18.750,9.050 A8.150,8.150 0 0 1 32.000,5.500 Z";
const C = "M40.485,21.888 A13.200,13.200 0 1 1 40.485,42.112 L36.242,37.056 A6.600,6.600 0 1 0 36.242,26.944 Z";

export function LogoMark({ size = 28 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path d={SEAL} fill="#1B5E2F" />
      <circle cx="32" cy="32" r="18.2" stroke="#F4EEDD" strokeWidth="1.7" />
      <path d={C} fill="#F4EEDD" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark />
      <span className="text-xl font-bold tracking-tight text-[#161412]">claim</span>
    </span>
  );
}
