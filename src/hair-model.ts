// Single-fibre hair model. No graphics here, so every rule can be tested alone.
// Where a number is an estimate the comment says so, and evidence.ts repeats it for the user.
import { curlLossRate } from './heat-damage.ts';

export const NODES = 32;
export interface CurlType { name: string; diameterMm: number; rest: number }
/** Diameters are ESTIMATED round numbers for the familiar labels, kept inside what 3D scans found: 20-30 mm for one
 *  medium-curl head and 2 mm or less for one high-curl head (van den Berg et al. 2024, three donors). `rest` (ESTIMATED) is the tightest a
 *  coil packs, as a fraction of true length, because neighbouring turns and hairs get in the way. */
export const CURL_TYPES: CurlType[] = [
  { name: '2A', diameterMm: 60, rest: 0.6 }, { name: '2B', diameterMm: 45, rest: 0.55 }, { name: '2C', diameterMm: 33, rest: 0.5 },
  { name: '3A', diameterMm: 25, rest: 0.45 }, { name: '3B', diameterMm: 17, rest: 0.4 }, { name: '3C', diameterMm: 10, rest: 0.35 },
  { name: '4A', diameterMm: 6.5, rest: 0.3 }, { name: '4B', diameterMm: 4.6, rest: 0.27 }, { name: '4C', diameterMm: 3, rest: 0.24 },
];
const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
export const smoothstep = (a: number, b: number, x: number) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Water in hair at rest (% of dry weight) by relative humidity. 29-70%: Robbins 2012. The ends are ESTIMATED.
const REGAIN: [number, number][] = [[0, 0], [29.2, 6], [40.3, 7.6], [50, 9.8], [65, 12.8], [70.3, 13.6], [90, 22], [100, 31]];
export const BOUND = 31, SOAKED = 124; // most the fibre itself holds; water first held by clean dripping hair (Clairol patent US4135524, not peer reviewed)
export function waterContent(rh: number): number {
  const h = clamp(rh, 0, 100);
  for (let i = 1; i < REGAIN.length; i++) { const [x0, y0] = REGAIN[i - 1], [x1, y1] = REGAIN[i]; if (h <= x1) return y0 + ((y1 - y0) * (h - x0)) / (x1 - x0); }
  return BOUND;
}

const DENSITY = 1300, G = 9.81;
// Stretch stiffness of curly hair at 45% humidity: 2.67-3.15 GPa across curl types, 12,050 fibres from people of African descent in
// five countries (Porter et al. 2009). The wet value is from other hair (Rebenfeld 1966, quoted by Mamada & Nakamura 2007).
// Below 45% humidity we have no value, so it stays flat.
const AIR_MODULUS = 2.91e9, AIR_WATER = 8.6, WET_MODULUS = 2.08e9;
// Curly hair is oval, 1.58-1.73 times wider than thick (same study). It bends across its thin side but carries its full weight.
const FLATNESS = 1.65;
const TWIST_RATIO = 0.7; // twisting / bending stiffness, ESTIMATED
export interface Fibre { bending: number; weightPerM: number; swelling: number }
/** @param water total water, % of dry weight
 *  @param diameterUm the round hair that would bend like this oval one */
export function fibre(water: number, diameterUm = 64): Fibre {
  const w = clamp(water / BOUND), r0 = (diameterUm / 2) * 1e-6;
  const swelling = 1 + 0.14 * w, r = r0 * swelling; // up to 14% wider, Stam et al. 1952, quoted by Gouws et al. 2024
  const modulus = AIR_MODULUS + (WET_MODULUS - AIR_MODULUS) * clamp((water - AIR_WATER) / (BOUND - AIR_WATER));
  return { swelling, bending: (modulus * Math.PI * r ** 4) / 4, weightPerM: DENSITY * Math.PI * r0 * r0 * Math.sqrt(FLATNESS) * (1 + water / 100) * G };
}

/**
 * How far a coil is pulled out, as end-to-end length / true length (0 = closed, 1 = straight).
 * Minimises bending + twisting energy minus the work done by the load. Substituting the best
 * coil rate leaves  load = k*a / (1-(1-k)a^2)^2,  where load = tension / (bending * curvature^2),
 * the same weight-to-stiffness ratio as Miller et al. (2014). It rises steadily, so bisect.
 */
export function coilStretch(tension: number, bending: number, curvature: number): number {
  const load = tension / Math.max(1e-30, bending * curvature * curvature);
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) { const a = (lo + hi) / 2; if ((TWIST_RATIO * a) / (1 - (1 - TWIST_RATIO) * a * a) ** 2 < load) lo = a; else hi = a; }
  return lo;
}

/** State along one hair, root to tip. `set` is temporary styling, `loss` is permanent under the gentle study and
 *  `lossHigh` under the harsh one, `wet` is water beyond
 *  what the air would leave (% of dry weight), `fuzz` is how ruffled the hair was as it dried. */
export interface HairState { temp: Float32Array; set: Float32Array; loss: Float32Array; lossHigh: Float32Array; wet: Float32Array; fuzz: Float32Array;
  /** Products, 0-1. `crunch` is the stiff gel cast; `out` is the definition kept from a twist-out or braid-out. */
  gel: number; cream: number; crunch: number; out: number;
  /** How squashed the hair is from sleeping, 0-1. */ flat: number }
export const AMBIENT = 24;
const nodes = (v = 0) => new Float32Array(NODES).fill(v);
export const freshHair = (): HairState => ({ temp: nodes(AMBIENT), set: nodes(), loss: nodes(), lossHigh: nodes(), wet: nodes(), fuzz: nodes(0.25), gel: 0, cream: 0, crunch: 0, out: 0, flat: 0 });
export const copyHair = (s: HairState): HairState => ({ ...s, temp: s.temp.slice(), set: s.set.slice(), loss: s.loss.slice(), lossHigh: s.lossHigh.slice(), wet: s.wet.slice(), fuzz: s.fuzz.slice() });
export const mean = (a: Float32Array) => a.reduce((x, y) => x + y, 0) / a.length;

// ---- Washing and drying ----
export const wash = (s: HairState, rh: number) => { s.set.fill(0); s.temp.fill(AMBIENT); s.wet.fill(SOAKED - waterContent(rh)); s.gel = s.cream = s.crunch = s.out = s.flat = 0; };
/** Products spread evenly on wet hair and patchily on dry hair. Amounts ESTIMATED. */
export const applyGel = (s: HairState) => { s.gel = Math.max(s.gel, mean(s.wet) > 20 ? 1 : 0.4); s.crunch = s.gel; };
export const applyCream = (s: HairState) => { s.cream = Math.max(s.cream, mean(s.wet) > 20 ? 1 : 0.6); };
/** Breaks the hard gel cast but keeps most of the hold. */
export const scrunch = (s: HairState) => { s.crunch = 0; s.gel *= 0.85; };
/** Nights. Directions follow common advice and general friction logic; we found no trustworthy measurements on curly hair,
 *  only figures from silk sellers. Every number here is ESTIMATED. */
export const NIGHTS = {
  satin: { name: 'Satin bonnet or scarf', fuzz: 0.09, flat: 0.45, keep: 0.9 },
  pineapple: { name: 'Pineapple and satin', fuzz: 0.07, flat: 0.2, keep: 0.92 },
  cotton: { name: 'Loose on cotton', fuzz: 0.26, flat: 0.7, keep: 0.7 },
} as const;
export type Night = keyof typeof NIGHTS;
export function sleep(s: HairState, night: Night, bound = false): void {
  const n = NIGHTS[night], c = bound ? 0.35 : 1; // braids, twists and locs protect the hair inside them
  for (let i = 0; i < NODES; i++) { s.fuzz[i] = Math.min(1, s.fuzz[i] + n.fuzz * c * (0.5 + i / NODES)); s.set[i] *= 1 - (1 - n.keep) * 0.5 * c; }
  s.flat = Math.min(1, s.flat + n.flat * (1 - s.flat) * c); s.gel *= n.keep; s.crunch *= 0.5; s.out *= 1 - (1 - n.keep) * c;
}
/** A light mist lets curls spring back and clump again, at the cost of some stretch and gel. ESTIMATED. */
export function mist(s: HairState): void {
  for (let i = 0; i < NODES; i++) { s.wet[i] = Math.max(s.wet[i], 14); s.fuzz[i] *= 0.6; s.set[i] *= 0.6; } s.flat *= 0.35; s.gel *= 0.9; s.crunch = 0; s.out *= 0.8;
}
/** Shake out and pick the roots: volume back, a little frizz. ESTIMATED. */
export function fluff(s: HairState): void { s.flat = 0; s.crunch = 0; for (let i = 0; i < NODES; i++) s.fuzz[i] = Math.min(1, s.fuzz[i] + 0.05); }
/** Hours for gel hold to fall to 37%. At 90% humidity a PVP HAIR SPRAY kept 28% of a curl set into European hair
 *  after 3 hours (Micchelli & Koehler 1968), which gives about 2.4 hours. Using it for gel on natural curls is ESTIMATED. The dry-air end (72 h) is ESTIMATED. */
export const gelLifeHours = (rh: number) => 72 * Math.exp(-0.0756 * Math.max(0, rh - 45));

// ---- Styles ----
export type Style = 'loose' | 'twists' | 'braids' | 'cornrows' | 'locs' | 'knots' | 'puff' | 'low'; export type Size = 's' | 'm' | 'l';
export interface StyleInfo { name: string; tresses: number; count: Record<Size, number>; set: number; tight: number; standCm: number; extend?: boolean; heavy?: boolean }
/** `count` = sections on the head, `set` = stretch kept if hair dries in the style, `tight` = length kept by the coiliest hair,
 *  `heavy` = can pull on the hairline. All ESTIMATED. */
export const STYLES: Record<Style, StyleInfo> = {
  loose: { name: 'Loose', tresses: 0, count: { s: 0, m: 0, l: 0 }, set: 0, tight: 0, standCm: 0 },
  puff: { name: 'High puff', tresses: 0, count: { s: 0, m: 0, l: 0 }, set: 0.12, tight: 0, standCm: 0, heavy: true },
  low: { name: 'Low puff', tresses: 0, count: { s: 0, m: 0, l: 0 }, set: 0.12, tight: 0, standCm: 0, heavy: true },
  twists: { name: 'Two-strand twists', tresses: 2, count: { s: 230, m: 130, l: 70 }, set: 0.5, tight: 0.6, standCm: 4, extend: true },
  braids: { name: 'Box braids', tresses: 3, count: { s: 230, m: 130, l: 70 }, set: 0.6, tight: 0.74, standCm: 2.6, extend: true, heavy: true },
  cornrows: { name: 'Cornrows', tresses: 3, count: { s: 14, m: 10, l: 7 }, set: 0.6, tight: 0.74, standCm: 1, extend: true, heavy: true },
  locs: { name: 'Locs', tresses: 1, count: { s: 200, m: 110, l: 60 }, set: 0, tight: 0.55, standCm: 4.5 },
  knots: { name: 'Bantu knots', tresses: 2, count: { s: 40, m: 24, l: 14 }, set: 0.6, tight: 0.7, standCm: 1, heavy: true },
};
export const isPuff = (s: Style) => s === 'puff' || s === 'low';
/** Styles that bind hair into ropes, so clones and loose curls are not drawn. */
export const isBound = (s: Style) => STYLES[s].tresses > 0;
export const ROW_CM = 27; // typical length of a cornrow over this head, hairline to nape
/** Undo a style. Hair that dried in it keeps the stretch and definition; wet hair springs back. */
export function takeDown(s: HairState, style: Style): void {
  if (style === 'loose' || style === 'locs' || isPuff(style) || !isDry(s)) return;
  s.out = Math.min(1, mean(s.set) / STYLES[style].set + 0.35);
  for (let i = 0; i < NODES; i++) s.set[i] = Math.max(s.set[i], 0.2);
}
/** Leaves about 55% water beyond rest. ESTIMATED. */
export const towel = (s: HairState) => { for (let i = 0; i < NODES; i++) s.wet[i] = Math.min(s.wet[i], 55); };

export interface DryMethod { name: string; airC: number; flow: number; set: number; fuzz: number }
/** Air temperatures at the hair: Lee et al. 2011 (47C at 15 cm, 61C at 10 cm). Flow, set and fuzz are ESTIMATED. */
export const DRY_METHODS = {
  air: { name: 'Air dry', airC: AMBIENT, flow: 1, set: 0, fuzz: 0.08 },
  diffuse: { name: 'Diffuser', airC: 47, flow: 1.7, set: 0, fuzz: 0.24 },
  blow: { name: 'Blow-dry stretched', airC: 61, flow: 2.6, set: 0.85, fuzz: 0.14 },
} satisfies Record<string, DryMethod>;
export type DryKey = keyof typeof DRY_METHODS;

const vapour = (c: number) => 611 * Math.exp((17.27 * c) / (c + 237.3)); // Pa, Tetens equation
/** Temperature wet hair settles at, where heat gained from the air equals heat lost to evaporation. */
export function wetBulb(airC: number, rh: number): number {
  const e = (clamp(rh, 0, 100) / 100) * vapour(AMBIENT); // a dryer heats room air without adding water
  let lo = -10, hi = airC;
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; if (vapour(m) - 66 * (airC - m) < e) lo = m; else hi = m; }
  return (lo + hi) / 2;
}
function hurt(s: HairState, i: number, restWater: number, seconds: number): void {
  const water = restWater + s.wet[i];
  s.loss[i] += (1 - s.loss[i]) * (1 - Math.exp(-seconds * curlLossRate(s.temp[i], water, 'gentle')));
  s.lossHigh[i] += (1 - s.lossHigh[i]) * (1 - Math.exp(-seconds * curlLossRate(s.temp[i], water, 'harsh')));
}
const FIBRE_WET = 25; // below this the water is inside the fibre and leaves ever more slowly
export function dryStep(s: HairState, m: DryMethod, rh: number, lengthCm: number, clump: number, minutes: number, styleSet = 0): void {
  const tw = wetBulb(m.airC, rh);
  // 0.24: ESTIMATED, tuned so towelled 28 cm curls air dry in about 4 hours at 45% humidity.
  // Lee et al. 2011 report "over 2 h" for a single blotted 2 g, 20 cm tress at 20C, so a full head should be slower.
  const base = ((0.24 * m.flow * (m.airC - tw)) / (1 + lengthCm / 30)) / (1 + 0.9 * clump);
  for (let i = 0; i < NODES; i++) {
    const rate = base * (0.6 + 0.4 * (i / (NODES - 1))); // roots are sheltered, so they dry last. ESTIMATED
    const before = s.wet[i]; let w = before, left = minutes;
    if (w > FIBRE_WET) { const t = Math.min(left, (w - FIBRE_WET) / Math.max(1e-6, rate)); w -= rate * t; left -= t; }
    if (left > 0) w *= Math.exp((-rate / FIBRE_WET) * left);
    s.wet[i] = w < 0.4 && rate > 1e-3 ? 0 : w;
    s.temp[i] = tw + (m.airC - tw) * (1 - Math.min(1, w / FIBRE_WET));
    // Hydrogen bonds re-form as the last water leaves, locking in the shape and texture of that moment.
    const f0 = 1 - Math.min(1, before / FIBRE_WET), f1 = 1 - Math.min(1, s.wet[i] / FIBRE_WET), gain = f1 > f0 ? (f1 - f0) / Math.max(1e-6, 1 - f0) : 0;
    s.set[i] += (Math.max(m.set, styleSet) - s.set[i]) * gain; s.fuzz[i] += (m.fuzz - s.fuzz[i]) * gain;
    hurt(s, i, waterContent(rh), minutes * 60);
  }
}
export const isDry = (s: HairState) => mean(s.wet) < 0.5;
/** Minutes until dry, or Infinity when the air is too damp to finish within two days. */
export function dryingMinutes(s: HairState, m: DryMethod, rh: number, lengthCm: number, clump: number): number {
  const c = copyHair(s), step = m.flow > 1 ? 0.5 : 5; let t = 0;
  while (!isDry(c)) { dryStep(c, m, rh, lengthCm, clump, step); t += step; if (t > 2880) return Infinity; }
  return t;
}

// ---- Flat iron ----
export const PLATE_CM = 2.5, IRON_SPEED = 2 /* cm/s, as in Gandhi 2018; Dussaud used 1.5 */, ROOT_GAP_CM = 1.2;
/** Advance the heat simulation. `plateCm` is the iron's position along the hair, or null when it is away. */
export function heatStep(s: HairState, lengthCm: number, plateCm: number | null, plateC: number, dt: number, restWater = 9.8): void {
  for (let i = 0; i < NODES; i++) {
    const at = (i / (NODES - 1)) * lengthCm;
    const touching = plateCm !== null && at >= ROOT_GAP_CM && Math.abs(at - plateCm) <= PLATE_CM / 2;
    // Water slows heating, yet ironing wet hair still does more structural harm (Christian et al. 2011). Times ESTIMATED.
    const [target, tau] = touching ? [plateC, 0.12 * (1 + 2 * Math.min(1, s.wet[i] / 60))] : [AMBIENT, 1.2];
    s.temp[i] = target + (s.temp[i] - target) * Math.exp(-dt / tau);
    hurt(s, i, restWater, dt);
    s.wet[i] *= Math.exp(-dt * 2.5 * smoothstep(90, 130, s.temp[i]));
    // Styling holds from about 60C and stops improving past ~100C (Harper et al. 2011, the 100C figure as quoted by Hahn et al. 2015). Wet hair cannot hold it.
    const dry = 1 - smoothstep(4, 25, s.wet[i]);
    s.set[i] += (1 - s.set[i]) * (1 - Math.exp(-dt * 8 * smoothstep(60, 105, s.temp[i]) * dry));
  }
}
export const passDuration = (lengthCm: number) => (lengthCm + PLATE_CM) / IRON_SPEED;
export function ironPass(s: HairState, lengthCm: number, plateC: number, restWater = 9.8): void {
  const dt = 0.02, end = passDuration(lengthCm);
  for (let t = 0; t < end; t += dt) heatStep(s, lengthCm, t * IRON_SPEED, plateC, dt, restWater);
  for (let t = 0; t < 5; t += 0.05) heatStep(s, lengthCm, null, plateC, 0.05, restWater);
}
/** Hours for a heat style to fade to 37%. Damp air loosens hydrogen bonds sooner. Direction known, numbers ESTIMATED. */
export const styleLifeHours = (rh: number) => 90 * Math.exp(-waterContent(rh) / 5.5);

// ---- What the hair looks like ----
export interface Look { type: CurlType; lengthCm: number; rh: number; hoursOut: number; clump: number; diameterUm: number;
  style?: Style; size?: Size; /** Coil packing measured from the user's own hair, replacing the type's estimate. */ rest?: number;
  /** Show the harsher of the two heat studies. */ harsh?: boolean;
  /** Extra length braided in, cm. */ added?: number }
export interface Profile {
  ratio: Float32Array; radius: Float32Array; phase: Float32Array; frizz: Float32Array; spread: Float32Array;
  standCm: Float32Array; film: Float32Array; clump: Float32Array;
  visibleCm: number; water: number; shrinkage: number; curlLoss: number; styled: number; turns: number; swelling: number; stiff: number; shine: number; flat: number;
}
export function buildProfile(look: Look, s: HairState): Profile {
  const { type, lengthCm, rh } = look, lost = look.harsh ? s.lossHigh : s.loss, eq = waterContent(rh), k0 = 2000 / type.diameterMm;
  const fade = Math.exp(-look.hoursOut / styleLifeHours(rh)), ds = lengthCm / (NODES - 1), curliness = smoothstep(20, 500, k0);
  const p: Profile = { ratio: nodes(), radius: nodes(), phase: nodes(), frizz: nodes(), spread: nodes(), standCm: nodes(), film: nodes(), clump: nodes(), visibleCm: 0, water: 0, shrinkage: 0, curlLoss: 0, styled: 0, turns: 0, swelling: 1, stiff: 0, shine: 0, flat: 0 };
  const gel = s.gel * Math.exp(-look.hoursOut / gelLifeHours(rh)), out = s.out * fade, typeRest = look.rest ?? type.rest;
  // Gel seals out some damp air and cream some of it. Both ESTIMATED.
  const shield = (1 - 0.6 * gel) * (1 - 0.25 * s.cream);
  const F = Array.from({ length: NODES }, (_, i) => fibre(eq + s.wet[i], look.diameterUm));
  const tension = nodes(); // weight hanging below each node, in newtons, including water
  for (let i = NODES - 2; i >= 0; i--) tension[i] = tension[i + 1] + ((F[i].weightPerM + F[i + 1].weightPerM) / 2) * (ds / 100);
  let prevRate = 0;
  for (let i = 0; i < NODES; i++) {
    const total = eq + s.wet[i], film = smoothstep(28, 75, total); // liquid water between hairs
    const set = s.set[i] * fade * (1 - smoothstep(4, 25, s.wet[i])), keep = (1 - set) * (1 - lost[i]), k = Math.max(0.5, k0 * keep);
    const free = coilStretch(tension[i], F[i].bending, k);
    // Packed coils open as curl is lost, and slide open a little when water lubricates them. ESTIMATED
    const rest = 1 - (1 - typeRest) * keep ** 0.7 * (1 - 0.16 * film);
    const a = Math.min(0.997, rest + (1 - rest) * free), c2 = 1 - a * a, rate = (k * Math.sqrt(c2)) / (c2 + TWIST_RATIO * a * a);
    p.ratio[i] = a; p.radius[i] = Math.min(1.6, (Math.sqrt(c2) / Math.max(rate, 1)) * 100);
    p.phase[i] = i ? p.phase[i - 1] + ((rate + prevRate) / 2) * (ds / 100) : 0; prevRate = rate;
    const damp = smoothstep(9, 24, eq) * (1 - film) * shield;
    p.film[i] = film;
    // Surface tension gathers wet hair into fewer, thicker locks (Bico et al. 2004). Humidity loosens dry ones. Amounts ESTIMATED.
    p.clump[i] = clamp((look.clump + (1 - look.clump) * Math.max(0.7 * film, 0.75 * gel, 0.35 * s.cream, 0.7 * out)) * (1 - 0.35 * damp - 0.4 * lost[i]) * (1 - 0.55 * Math.max(0, s.fuzz[i] - 0.3) * (1 - film)));
    p.frizz[i] = ((0.2 + 2.3 * s.fuzz[i]) * (0.12 + 0.24 * curliness) * (1 - 0.8 * set) + damp * (0.75 + 0.35 * curliness) * (1 - 0.35 * set) + 0.55 * lost[i]) * (1 - 0.92 * film) * (1 - 0.45 * p.clump[i]) * (1 - 0.5 * gel) * (1 - 0.3 * s.cream) * (1 - 0.35 * out);
    p.spread[i] = 1 + 0.9 * (1 - smoothstep(0.15, 0.6, p.radius[i])) * (1 - smoothstep(0.4, 0.8, a));
    // Height hair can hold itself up: its elasto-gravity length. Separate coils prop each other up a little;
    // joined or wet ones hang as one heavy lock. Size of that help ESTIMATED.
    p.standCm[i] = Math.cbrt(F[i].bending / F[i].weightPerM) * 100 * (1 + 0.55 * curliness * (1 - p.clump[i])) * (1 - 0.3 * film);
    if (i) p.visibleCm += ((p.ratio[i] + p.ratio[i - 1]) / 2) * ds;
    p.curlLoss += lost[i] / NODES; p.styled += set / NODES; p.water += total / NODES; p.swelling = Math.max(p.swelling, F[i].swelling);
  }
  for (let i = 0; i < NODES; i++) p.standCm[i] *= 1 - 0.55 * s.flat;
  p.flat = s.flat; p.stiff = clamp(s.gel * s.crunch * (gel / Math.max(1e-6, s.gel || 1))) * (1 - p.film[16]); p.shine = 0.4 * gel + 0.5 * s.cream;
  if (look.style && isBound(look.style)) wrap(p, look, curliness);
  p.shrinkage = 1 - p.visibleCm / lengthCm; p.turns = p.phase[NODES - 1] / (2 * Math.PI);
  return p;
}

/** Turn a loose-hair profile into one for a braid or twist: `radius` becomes its thickness, `phase` its crossing pattern. */
function wrap(p: Profile, look: Look, curliness: number): void {
  const st = STYLES[look.style!], row = look.style === 'cornrows', loc = look.style === 'locs', n = st.count[look.size ?? 'm'], ds = look.lengthCm / (NODES - 1);
  // Thickness follows from how many hairs share a section. Kinks trap air, so coily hair makes fuller braids (ESTIMATED).
  const hairs = 90000 / n, area = (hairs * Math.PI * (look.diameterUm * 5e-5) ** 2) / 0.5, R = (loc ? 1.15 : 1) * Math.min(row ? 0.42 : 0.6, Math.sqrt(area / Math.PI) * (1 + 1.1 * curliness));
  p.visibleCm = 0; let along = 0;
  for (let i = 0; i < NODES; i++) {
    const relaxed = 0.94 + (st.tight - 0.94) * Math.sqrt(curliness), held = p.styled;
    p.ratio[i] = relaxed + (0.96 - relaxed) * Math.max(held, 0.45 * p.film[i]);
    if (i) { const step = ((p.ratio[i] + p.ratio[i - 1]) / 2) * ds; p.visibleCm += step; along += row ? step + ROW_CM / (NODES - 1) : step; }
    p.radius[i] = R * (1 - (loc ? 0.2 : 0.45) * (i / (NODES - 1))) * (1 - 0.15 * p.film[i]);
    p.phase[i] = (2 * Math.PI * along) / (R * (st.tresses === 2 ? 7.5 : 8)); // constant pitch
    p.frizz[i] *= loc ? 0.8 : 0.45; p.spread[i] = 1; p.clump[i] = 1; p.standCm[i] = st.standCm;
  }
}
/** Find the coil packing that makes healthy dry hair of this type show `visibleCm`, from the user's own measurement. */
export function matchRest(look: Look, visibleCm: number): number {
  let lo = 0.05, hi = 0.98;
  for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (buildProfile({ ...look, style: 'loose', rest: m, hoursOut: 0 }, freshHair()).visibleCm < visibleCm) lo = m; else hi = m; }
  return (lo + hi) / 2;
}

// ---- Growth goals ----
/** Stretched length from the crown to each mark, cm. ESTIMATED from this head and common length charts; bodies differ. */
export const MARKS = { ear: ['Ear', 14], chin: ['Chin', 21], shoulder: ['Shoulder', 30], armpit: ['Armpit', 42], bra: ['Bra strap', 54], waist: ['Waist', 68] } as const;
export type Mark = keyof typeof MARKS;
/** True length needed for hair to LOOK `goalCm` long when dry, or Infinity past 3 m. */
export function lengthToShow(look: Look, s: HairState, goalCm: number): number {
  const seen = (L: number) => buildProfile({ ...look, style: 'loose', lengthCm: L }, s).visibleCm; if (seen(300) < goalCm) return Infinity;
  let lo = 0.5, hi = 300; for (let i = 0; i < 26; i++) { const m = (lo + hi) / 2; if (seen(m) < goalCm) lo = m; else hi = m; } return hi;
}
/** Weight of hair, grams, for `hairs` strands. */
export const grams = (hairs: number, cm: number, diameterUm: number) => hairs * Math.PI * (diameterUm * 5e-5) ** 2 * Math.sqrt(FLATNESS) * cm * 1.3;
