// Procedural amber dot-matrix: clustered blocks of dots that thin out at the edges.
// Deterministic (seeded), rendered as one static SVG, so it costs nothing at runtime.
function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

type Blob = { x: number; y: number; r: number };
type Dot = { x: number; y: number; s: number; o: number; c: number };

export function dotFieldDots(width: number, height: number, seed: number, blobs: number, cell: number): Dot[] {
  const r = rng(seed);
  const centers: Blob[] = Array.from({ length: blobs }, () => ({ x: r() * width, y: r() * height, r: 70 + r() * 120 }));
  const dots: Dot[] = [];
  for (let y = cell / 2; y < height; y += cell) {
    for (let x = cell / 2; x < width; x += cell) {
      let d = 0;
      for (const b of centers) {
        // blocky falloff: Chebyshev distance gives the squared-off clusters
        const q = Math.max(Math.abs(x - b.x), Math.abs(y - b.y)) / b.r;
        d = Math.max(d, 1 - q);
      }
      const n = r();
      if (d <= 0 || n > d * 1.35) continue;
      const s = d > 0.55 ? 1.7 : d > 0.3 ? 1.35 : 1;
      dots.push({ x, y, s, o: Math.min(1, 0.35 + d), c: n < 0.12 ? 1 : 0 });
    }
  }
  return dots;
}

/** Same field as an SVG data URI, for image routes. */
export function dotFieldDataUri(width: number, height: number, seed: number, blobs = 4, cell = 9): string {
  const rects = dotFieldDots(width, height, seed, blobs, cell)
    .map((p) => `<rect x="${(p.x - p.s).toFixed(1)}" y="${(p.y - p.s).toFixed(1)}" width="${(p.s * 2).toFixed(1)}" height="${(p.s * 2).toFixed(1)}" rx="${(p.s * 0.35).toFixed(2)}" fill="${p.c ? "#C9B79A" : "#EBA21A"}" opacity="${p.o.toFixed(2)}"/>`)
    .join("");
  return `data:image/svg+xml;base64,${Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${rects}</svg>`).toString("base64")}`;
}

export function DotField({
  width = 520,
  height = 520,
  seed = 7,
  blobs = 4,
  cell = 9,
  className = "",
}: {
  width?: number;
  height?: number;
  seed?: number;
  blobs?: number;
  cell?: number;
  className?: string;
}) {
  const dots = dotFieldDots(width, height, seed, blobs, cell);
  return (
    <svg aria-hidden width={width} height={height} viewBox={`0 0 ${width} ${height}`} className={`pointer-events-none ${className}`}>
      {dots.map((p, i) => (
        <rect key={i} x={p.x - p.s} y={p.y - p.s} width={p.s * 2} height={p.s * 2} rx={p.s * 0.35} fill={p.c ? "#C9B79A" : "#EBA21A"} opacity={p.o} />
      ))}
    </svg>
  );
}
