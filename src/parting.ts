// Where hair is parted and which way it leaves the scalp. x = the wearer's left, y = up, z = face. Centimetres.
export const PARTS = { middle: 'Middle', left: 'Left side', right: 'Right side', deep: 'Deep left side', zigzag: 'Zigzag', none: 'No part, swept back', out: 'Picked out (afro)' } as const;
export const COWLICKS = { none: 'None', front: 'Front hairline', crown: 'Crown swirl', double: 'Double crown' } as const;
export type Part = keyof typeof PARTS; export type Cowlick = keyof typeof COWLICKS;
export const PART_OFFSET: Record<Part, number> = { middle: 0, left: 3.2, right: -3.2, deep: 5, zigzag: 0, none: 0, out: 0 };
export const PART_BACK = -4; // the part runs from the hairline to the crown

const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Sideways position of the part at depth z. head.ts repeats this formula in its shader. */
export function partX(part: Part, z: number): number {
  const zig = part === 'zigzag' ? (Math.abs((((z / 3.2) % 1) + 1) % 1 - 0.5) * 4 - 1) * 0.8 : 0;
  return PART_OFFSET[part] * ss(-10, PART_BACK, z) + zig * ss(-6, PART_BACK, z);
}
export const sideOf = (part: Part, x: number, z: number) => (part === 'none' || part === 'out' || x >= partX(part, z) ? 1 : -1);

type V = [number, number, number];
const norm = (v: V): V => { const l = Math.hypot(...v) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
/** Direction hair leaves the scalp, plus how strongly a cowlick springs it up (0-1). Angles are ESTIMATED by eye. */
/** The part a style can really have. A pick lifts loose hair, but not braids, twists, locs or knots, so those fall from a middle part. */
export const partFor = (part: Part, bound: boolean): Part => (bound && part === 'out' ? 'middle' : part);
export function growth(part: Part, cowlick: Cowlick, p: V, n: V): { dir: V; spring: number } {
  if (part === 'out') return { dir: norm([n[0], n[1] + 0.12, n[2]]), spring: 0.8 }; // lifted straight off the scalp with a pick
  const side = sideOf(part, p[0], p[2]), top = ss(2, 8, p[1]), front = Math.max(0, p[2] / 9);
  // Comb away from the part on top, backwards at the front, and downwards lower on the sides.
  let c: V = part === 'none' ? [0, 0.1 * top, -1.2 * top - 0.5 * front] : [side * 0.95 * top + side * 0.3 * front, 0, -0.35 * front];
  c[1] -= 0.7 * (1 - top);
  const along = c[0] * n[0] + c[1] * n[1] + c[2] * n[2]; // comb across the skin, not into it
  let d: V = [n[0] * 0.75 + c[0] - n[0] * along, n[1] * 0.75 + c[1] - n[1] * along, n[2] * 0.75 + c[2] - n[2] * along], spring = 0;
  const swirl = (cx: number, cz: number, size: number, power: number, turn: number) => {
    if (p[1] < 3) return;
    const x = p[0] - cx, z = p[2] - cz, r = Math.hypot(x, z) || 1e-6, w = Math.min(1, Math.exp(-((r / size) ** 2)) * power * 1.5);
    const s: V = [n[0] * 1.5 + (x / r) * 0.35 + (-z / r) * turn * 0.75, n[1] * 1.5 + 0.35, n[2] * 1.5 + (z / r) * 0.35 + (x / r) * turn * 0.75];
    d = [d[0] * (1 - w) + s[0] * w, d[1] * (1 - w) + s[1] * w, d[2] * (1 - w) + s[2] * w]; spring = Math.max(spring, w * Math.max(0, power - 0.4) * 1.5);
  };
  if (cowlick === 'double') { swirl(2.8, -5.5, 2.6, 1, 1); swirl(-2.8, -5.5, 2.6, 1, -1); }
  else swirl(1, -6, cowlick === 'crown' ? 3.4 : 2.4, cowlick === 'crown' ? 1 : 0.35, 1); // nearly everyone has a mild crown whorl
  if (cowlick === 'front') swirl(part === 'left' || part === 'deep' ? -2.6 : 2.6, 6.8, 2.8, 1, -1);
  return { dir: norm(d), spring: Math.min(1, spring) };
}

/** How far hair grows down the neck and in front of the ears, each 0-1. */
export interface Edge { nape: number; burns: number }
export const DEFAULT_EDGE: Edge = { nape: 0.5, burns: 0.4 }, FULL_EDGE: Edge = { nape: 1, burns: 1 };
/** Lowest elevation (radians) at which hair grows, by angle around the head (0 = face, PI = nape). Placed by eye. */
export function hairline(az: number, e: Edge = DEFAULT_EDGE): number {
  const a = (Math.abs(az) * 180) / Math.PI, burn = 8 - 32 * e.burns;
  const pts = [[0, 38], [28, 37], [48, 27], [63, 13], [69, burn], [83, burn - 1], [88, 7], [101, 7], [109, 0], [122, -14 - 8 * e.nape], [145, -28 - 17 * e.nape], [180, -31 - 19 * e.nape]];
  for (let i = 1; i < pts.length; i++) if (a <= pts[i][0]) {
    const t = (a - pts[i - 1][0]) / (pts[i][0] - pts[i - 1][0]); return ((pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * t) * Math.PI) / 180;
  }
  return (pts[pts.length - 1][1] * Math.PI) / 180;
}
/** How far (radians) a scalp point sits inside the hairline. */
export const inside = (x: number, y: number, z: number, e: Edge) => Math.asin(y / Math.hypot(x, y, z)) - hairline(Math.atan2(x, z), e);

/** Share of hair left at a scalp point, given how full the front hairline and crown are (0-1). The affected areas were placed by eye. */
export function thickness(x: number, y: number, z: number, e: Edge, full: { edges: number; crown: number }): number {
  const front = Math.abs(Math.atan2(x, z)) < 1.65 ? Math.max(0, 1 - Math.max(0, inside(x, y, z, e)) / 0.4) : 0, top = y > 4 ? Math.exp(-((x - 0.8) ** 2 + (z + 4) ** 2) / 14) : 0;
  return Math.max(0.03, 1 - Math.min(1, front * 1.4) * (1 - full.edges) - top * (1 - full.crown));
}

/** Areas a barber would cut separately, as [angle round the head, elevation] anchors in degrees. Lengths blend between them. */
export const ZONES = { front: 'Front', top: 'Top', sides: 'Sides', back: 'Back', nape: 'Nape', burns: 'Sideburns' } as const;
export type Zone = keyof typeof ZONES; export type Zones = Record<Zone, number>;
const ANCHORS: Record<Zone, [number, number][]> = { front: [[0, 52], [32, 48]], top: [[0, 82], [90, 72], [180, 72]], sides: [[62, 28], [90, 26], [118, 18]], back: [[150, 24], [180, 26]], nape: [[140, -20], [180, -26]], burns: [[76, -4]] };
const UNIT = Object.entries(ANCHORS).map(([k, list]) => [k as Zone, list.map(([a, e]) => { const A = (a * Math.PI) / 180, E = (e * Math.PI) / 180; return [Math.cos(E) * Math.sin(A), Math.sin(E), Math.cos(E) * Math.cos(A)]; })] as const);
export function zoneAt(x: number, y: number, z: number): Zones {
  const r = Math.hypot(x, y, z), u = [Math.abs(x) / r, y / r, z / r], out = {} as Zones; let sum = 0;
  for (const [k, list] of UNIT) { out[k] = Math.max(...list.map((q) => Math.exp(22 * (u[0] * q[0] + u[1] * q[1] + u[2] * q[2] - 1)))); sum += out[k]; }
  for (const k of Object.keys(out) as Zone[]) out[k] /= sum;
  return out;
}

/** Areas that can each have their own curl pattern. The borders are ESTIMATED. */
export const REGIONS = ['Front', 'Crown', 'Sides', 'Nape'] as const;
export function regionOf(x: number, y: number, z: number): number {
  if (y < 1 && z < 0) return 3;
  if (Math.abs(x) > 5.6 && y < 7) return 2;
  return z > 2.5 ? 0 : 1;
}
