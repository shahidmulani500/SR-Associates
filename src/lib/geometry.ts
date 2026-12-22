export interface Point2D {
  x: number;
  y: number;
}

/** Shoelace formula: returns absolute polygon area in square units. */
export function polygonArea(points: Point2D[]): number {
  if (points.length < 3) return 0;
  let sum = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    sum += a.x * b.y - b.x * a.y;
  }
  return Math.abs(sum) * 0.5;
}

/** Perimeter of closed polygon. */
export function polygonPerimeter(points: Point2D[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 0; i < points.length; i++) {
    const a = points[i];
    const b = points[(i + 1) % points.length];
    if (points.length === 2 && i === 1) break;
    total += Math.hypot(b.x - a.x, b.y - a.y);
  }
  return total;
}

/** Segment length between two points. */
export function distance2D(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

/** Whole-circle bearing in degrees clockwise from North (+Y). */
export function bearingDeg(from: Point2D, to: Point2D): number {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  let deg = (Math.atan2(dx, dy) * 180) / Math.PI;
  if (deg < 0) deg += 360;
  return deg;
}

export function formatDMS(deg: number): string {
  const normalized = ((deg % 360) + 360) % 360;
  const d = Math.floor(normalized);
  const minFloat = (normalized - d) * 60;
  const m = Math.floor(minFloat);
  const s = Math.round((minFloat - m) * 60);
  const adjM = s === 60 ? m + 1 : m;
  const adjS = s === 60 ? 0 : s;
  const adjD = adjM === 60 ? (d + 1) % 360 : d;
  return `${String(adjD).padStart(3, '0')}° ${String(adjM % 60).padStart(2, '0')}' ${String(adjS).padStart(2, '0')}"`;
}

/** Deterministic terrain elevation shared by 3D mesh, pegs, prism, and contours. */
export function getTerrainHeight(x: number, z: number): number {
  const ridge = Math.sin(x * 0.24 + 0.4) * Math.cos(z * 0.21 - 0.3) * 0.62;
  const slope = (x * 0.085 - z * 0.055);
  const knoll = Math.exp(-((x + 2.2) ** 2 + (z - 1.6) ** 2) / 14) * 0.72;
  const swale = -Math.exp(-((x - 3.1) ** 2 + (z + 2.1) ** 2) / 10) * 0.42;
  return ridge + slope + knoll + swale;
}
