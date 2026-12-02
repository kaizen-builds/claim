// Applied mark: a perforated claim ticket with a custom C. Lime marks the tear.
// A heavier small-size cut is used at 24px and under so the notches still read.
const BODY = "M20.500,5.000 H45.500 A6.500,6.500 0 0 1 52.000,11.500 V52.500 A6.500,6.500 0 0 1 45.500,59.000 H20.500 A6.500,6.500 0 0 1 14.000,52.500 V11.500 A6.500,6.500 0 0 1 20.500,5.000 Z M14.000,13.900 A5.300,5.300 0 1 0 14.000,24.500 A5.300,5.300 0 1 0 14.000,13.900 Z M14.000,39.500 A5.300,5.300 0 1 0 14.000,50.100 A5.300,5.300 0 1 0 14.000,39.500 Z";
const C = "M47.365,22.488 A12.800,12.800 0 1 0 47.365,41.512 L42.949,36.607 A6.200,6.200 0 1 1 42.949,27.393 Z";
const BODY_SM = "M18.500,3.500 H47.500 A8.000,8.000 0 0 1 55.500,11.500 V52.500 A8.000,8.000 0 0 1 47.500,60.500 H18.500 A8.000,8.000 0 0 1 10.500,52.500 V11.500 A8.000,8.000 0 0 1 18.500,3.500 Z M10.500,12.700 A6.800,6.800 0 1 0 10.500,26.300 A6.800,6.800 0 1 0 10.500,12.700 Z M10.500,37.700 A6.800,6.800 0 1 0 10.500,51.300 A6.800,6.800 0 1 0 10.500,37.700 Z";
const C_SM = "M48.385,20.816 A14.600,14.600 0 1 0 48.385,43.184 L43.371,37.209 A6.800,6.800 0 1 1 43.371,26.791 Z";

export function LogoMark({ size = 28, inverted = false }: { size?: number; inverted?: boolean }) {
  const small = size <= 24;
  const body = inverted ? "#F4EEDD" : "#1B5E2F";
  const cut = inverted ? "#1B5E2F" : "#F4EEDD";
  const stitch = inverted ? "#1B5E2F" : "#C8FF3D";
  const stitchRect = small
    ? { x: 22.2, y: 12.5, width: 4, height: 39, rx: 2 }
    : { x: 22.9, y: 13.2, width: 2.8, height: 37.6, rx: 1.4 };
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" fill="none" aria-hidden>
      <path fillRule="evenodd" d={small ? BODY_SM : BODY} fill={body} />
      <rect {...stitchRect} fill={stitch} />
      <path d={small ? C_SM : C} fill={cut} />
    </svg>
  );
}

export function Wordmark() {
  return (
    <span className="flex items-center gap-2">
      <LogoMark size={30} />
      <span className="text-xl font-bold tracking-tight text-[#161412]">claim</span>
    </span>
  );
}
