// Position-based dynamics for the centre line of each lock. Coils are wound around it on the GPU.
import type { Head, Root } from './head.ts';
import { NODES, type Profile } from './hair-model.ts';
import { DEFAULT_EDGE, growth, hairline, inside, regionOf, sideOf, type Cowlick, type Edge, type Part } from './parting.ts';

const BUCKETS = 1 << 14, LAST = NODES - 1, FOG = 44, CELL = 1.4;
/** `sections`/`rows` bind hair into ropes, `knots` coils each section at its base, `gather` pulls everything to a band in that direction. */
export interface Layout { sections?: number; rows?: number; knots?: boolean; gather?: [number, number, number] }
export type V3 = { x: number; y: number; z: number };
interface Hit { depth: number; touched: { lock: number; node: number; gap: number }[] }

export class Locks {
  readonly count: number;
  readonly pos: Float32Array; readonly rootDir: Float32Array;
  /** Which side of the part each lock belongs to, 1 = the wearer's left. */
  readonly side: Float32Array;
  /** 1 where the root lies outside the current hairline, so the lock is not grown. */
  readonly off: Uint8Array; readonly region: Uint8Array; readonly pins: Uint8Array;
  /** Each lock's length as a share of the longest hair. */
  readonly frac: Float32Array;
  /** How many locks are in use. Braids and twists gather the hair into fewer. Roots are ordered so the first n are always well spread. */
  live = 0; rows = 0; bound = false; wind = 0;
  /** Where a puff's band sits, or null. */
  band: V3 | null = null; private knots = false;
  angle = 0; lengthCm = 1;

  private prev: Float32Array; private rootPos: Float32Array; private jitter: Float32Array; private spring: Float32Array; private pinned: Float32Array;
  /** Resting line of each lock, relative to its root, and any pose it was combed into. */
  private rest: Float32Array; private pose: Float32Array; private posed: Uint8Array;
  // Per node: segment length, distance along, self-support, cowlick spring, personal space and skin clearance.
  private seg: Float32Array; private axial: Float32Array; private support: Float32Array; private springy: Float32Array; private want: Float32Array; private pad: Float32Array;
  private stiff = 0; private dent = 0; private paths: number[][] = []; private head: Head; private roots: Root[];
  private time = 0; private spin = 0; private shakeT = -1; private still = 0;
  private bucket = new Int32Array(BUCKETS); private next: Int32Array;
  private grabbed: { o: number; w: number; x: number; y: number; z: number }[] = []; private hand: V3 = { x: 0, y: 0, z: 0 }; private handDepth = 0;

  constructor(head: Head, roots: Root[], rand: () => number) {
    this.head = head; this.roots = spreadOut(head, roots); this.count = roots.length;
    const C = this.count, N = C * NODES, F = (n: number) => new Float32Array(n);
    this.pos = F(N * 3); this.prev = F(N * 3); this.pinned = F(N * 3); this.rest = F(N * 3); this.pose = F(N * 3);
    this.seg = F(N); this.axial = F(N); this.support = F(N); this.springy = F(N); this.want = F(N); this.pad = F(N); this.next = new Int32Array(N);
    this.side = F(C); this.spring = F(C); this.frac = F(C).fill(1); this.rootPos = F(C * 3); this.rootDir = F(C * 3);
    this.off = new Uint8Array(C); this.region = new Uint8Array(C); this.pins = new Uint8Array(C); this.posed = new Uint8Array(C);
    this.jitter = Float32Array.from({ length: C * 3 }, () => rand() - 0.5);
    this.refreshRoots();
  }
  /** Re-seat roots after a change of head shape, part, cowlick, hairline or style. */
  refreshRoots(part: Part = 'middle', cowlick: Cowlick = 'none', layout: Layout = {}, edge: Edge = DEFAULT_EDGE) {
    this.rows = layout.rows ?? 0; this.knots = !!layout.knots; this.bound = !!(layout.rows || layout.sections); this.band = null; this.pins.fill(0); const j = this.jitter;
    this.roots.forEach((r, g) => {
      const { p, n } = this.head.place(r), { dir, spring } = growth(part, cowlick, [p.x, p.y, p.z], [n.x, n.y, n.z]);
      const loose = 0.4 * (1 - 0.7 * spring), d = dir.map((v, k) => v + j[g * 3 + k] * loose), l = Math.hypot(d[0], d[1], d[2]);
      this.rootPos.set([p.x, p.y, p.z], g * 3); this.rootDir.set(d.map((v) => v / l), g * 3);
      this.side[g] = part === 'none' || part === 'out' ? Math.sign(p.x) || 1 : sideOf(part, p.x, p.z); this.spring[g] = this.bound ? 0 : spring; // ropes are too heavy to spring up at the root
      this.off[g] = inside(p.x, p.y, p.z, edge) < -0.01 ? 1 : 0;
      this.region[g] = regionOf(p.x + j[g * 3] * 2.5, p.y + j[g * 3 + 1] * 2.5, p.z + j[g * 3 + 2] * 2.5); // borders blend lock by lock
    });
    this.live = this.count;
    if (layout.sections) { let n = 0, g = 0; while (g < this.count && n < layout.sections) n += this.off[g++] ? 0 : 1; this.live = g; }
    if (this.rows) this.layRows(edge);
    if (layout.gather) { const [x, y, z] = layout.gather, l = Math.hypot(x, y, z), r = this.head.skinRadius(x / l, y / l, z / l, 1) + 0.9; this.band = { x: (x / l) * r, y: (y / l) * r, z: (z / l) * r }; }
    this.wake();
  }
  /** Cornrows: each row follows the scalp from hairline to nape, then hangs free. */
  private layRows(edge: Edge) {
    this.live = this.rows; this.paths = [];
    for (let g = 0; g < this.rows; g++) {
      const beta = (-62 + (124 * (g + 0.5)) / this.rows) * (Math.PI / 180), path: number[] = [];
      for (let phi = 5; phi < 230; phi += 1.5) {
        const f = (phi * Math.PI) / 180, x = Math.sin(beta), y = Math.cos(beta) * Math.sin(f), z = Math.cos(beta) * Math.cos(f);
        if (Math.asin(y) < hairline(Math.atan2(x, z), edge) + 0.02) { if (path.length > 60) break; path.length = 0; continue; }
        const r = this.head.skinRadius(x, y, z, 1) + 0.16; path.push(x * r, y * r, z * r);
      }
      this.paths.push(path); this.side[g] = Math.sign(beta) || 1; this.spring[g] = 0; this.region[g] = 1; this.off[g] = 0; this.rootPos.set(path.slice(0, 3), g * 3);
    }
  }

  /**
   * Shape every lock. There is one profile per head region, worked out for the longest hair, and `cm` gives each lock's own length.
   * A shorter lock carries less weight, so its stretch is read from the same distance above the TIP of the long hair.
   * Damage, water and coil size are read from the same distance above the ROOT.
   */
  setProfiles(ps: Profile[], lengthCm: number, cm?: ArrayLike<number>) {
    this.lengthCm = lengthCm; this.stiff = ps[0].stiff; this.dent = ps[0].flat; const styled = this.bound;
    const read = (a: Float32Array, u: number) => { const x = Math.min(1, Math.max(0, u)) * LAST, i = Math.min(LAST - 1, x | 0); return a[i] + (a[i + 1] - a[i]) * (x - i); };
    for (let g = 0; g < this.live; g++) {
      const p = ps[this.region[g]], f = this.rows || !cm ? 1 : Math.min(1, cm[g] / lengthCm), ds = (f * lengthCm) / LAST, b = g * NODES; this.frac[g] = f;
      const flat = Math.min(1, p.flat * (this.rootPos[g * 3 + 2] < -1 ? 1.25 : 0.7)); // the back of the head takes the weight
      let last = 0, along = 0;
      for (let i = 0; i < NODES; i++) {
        const u = i / LAST, n = b + i, ratio = read(p.ratio, 1 - f + f * u), radius = read(p.radius, f * u);
        this.seg[n] = i ? (ds * (ratio + last)) / 2 : 0; last = ratio; along += this.seg[n]; this.axial[n] = along;
        this.support[n] = Math.min(1, (1 + 0.6 * p.stiff) / (1 + 2.5 * (along / read(p.standCm, f * u)) ** 3)); this.springy[n] = (0.93 * (1 - 0.8 * flat)) / (1 + (along / (6 * (1 - 0.5 * flat))) ** 4);
        // Tight coils act as solid tubes. Loose waves nest into each other, so their width counts for little.
        const room = styled ? radius * 2.1 : (0.42 + Math.min(radius, 0.8) * 1.2 * (1 - ratio) + read(p.frizz, f * u) * 1.05) * (1 - 0.35 * read(p.film, f * u)) * (1.1 - 0.25 * read(p.clump, f * u));
        this.want[n] = Math.min(1.7, room) * (1 - 0.6 * flat); this.pad[n] = Math.min(along * 0.6, 0.25 + Math.min(0.5, radius * 0.5) * Math.min(1, i / 4));
      }
    }
    if (this.rows) this.pinRows(); else if (this.knots) this.coilKnots(ps); else if (this.band) this.gatherAll();
    this.layRest(); this.wake();
  }
  private pinRows() {
    this.paths.forEach((path, g) => {
      const M = path.length / 3, along = [0], b = g * NODES; for (let m = 1; m < M; m++) along.push(along[m - 1] + Math.hypot(path[m * 3] - path[m * 3 - 3], path[m * 3 + 1] - path[m * 3 - 2], path[m * 3 + 2] - path[m * 3 - 1]));
      const tail = this.axial[b + LAST], grow = (along[M - 1] + tail) / tail; let m = 0, n = 0;
      for (let i = 0; i < NODES; i++) { this.seg[b + i] *= grow; this.axial[b + i] *= grow; }
      for (; n < NODES; n++) {
        const at = this.axial[b + n]; if (at > along[M - 1]) break; while (m < M - 2 && along[m + 1] < at) m++;
        const t = (at - along[m]) / Math.max(1e-6, along[m + 1] - along[m]); for (let k = 0; k < 3; k++) this.pinned[(b + n) * 3 + k] = path[m * 3 + k] + (path[m * 3 + 3 + k] - path[m * 3 + k]) * t;
      }
      this.pins[g] = n;
    });
  }
  /** Bantu knots: each rope winds round its own base into a small cone. Its shape is laid out directly, not simulated. */
  private coilKnots(ps: Profile[]) {
    for (let g = 0; g < this.live; g++) {
      const b = g * NODES, long = this.axial[b + LAST], r = ps[this.region[g]].radius[0], R = Math.max(r * 1.7, long / (2 * Math.PI * 0.72 * 4.2)), turns = long / (2 * Math.PI * 0.72 * R), H = Math.min(turns * 1.5 * r, R * 2);
      const [x, y, z] = this.root(g), l = Math.hypot(x, y, z), n = [x / l, y / l, z / l], a = Math.abs(n[1]) < 0.9 ? [n[2], 0, -n[0]] : [0, -n[2], n[1]], al = Math.hypot(a[0], a[1], a[2]), t1 = a.map((v) => v / al), t2 = [n[1] * t1[2] - n[2] * t1[1], n[2] * t1[0] - n[0] * t1[2], n[0] * t1[1] - n[1] * t1[0]];
      let turn = this.jitter[g * 3] * 6;
      for (let i = 0; i < NODES; i++) {
        const t = i / LAST, rho = R * (1 - 0.56 * t), up = r * 0.7 + H * t; if (i) turn += long / LAST / rho;
        for (let k = 0; k < 3; k++) this.pinned[(b + i) * 3 + k] = this.rootPos[g * 3 + k] + n[k] * up + (t1[k] * Math.cos(turn) + t2[k] * Math.sin(turn)) * rho * Math.min(1, i / 2);
      }
      this.pins[g] = NODES;
    }
  }
  /** Puffs: hair is smoothed flat along the scalp to the band, then springs free. Hair that is too short stops on the way. */
  private gatherAll() {
    const B = this.band!, bl = Math.hypot(B.x, B.y, B.z), bd = [B.x / bl, B.y / bl, B.z / bl], M = 24;
    for (let g = 0; g < this.live; g++) {
      const root = this.root(g), rl = Math.hypot(...root), rd = root.map((v) => v / rl), dot = Math.min(1, rd[0] * bd[0] + rd[1] * bd[1] + rd[2] * bd[2]), w = Math.acos(dot), path: number[] = [], along = [0], b = g * NODES;
      for (let m = 0; m <= M; m++) {
        const t = m / M, s0 = w < 1e-3 ? 1 - t : Math.sin((1 - t) * w) / Math.sin(w), s1 = w < 1e-3 ? t : Math.sin(t * w) / Math.sin(w), d = [0, 1, 2].map((k) => rd[k] * s0 + bd[k] * s1), l = Math.hypot(d[0], d[1], d[2]);
        const r = this.head.skinRadius(d[0] / l, d[1] / l, d[2] / l, 1) + 0.05 + 0.3 * Math.min(1, t * 5) + 0.6 * t ** 6; path.push((d[0] / l) * r, (d[1] / l) * r, (d[2] / l) * r);
        if (m) along.push(along[m - 1] + Math.hypot(path[m * 3] - path[m * 3 - 3], path[m * 3 + 1] - path[m * 3 - 2], path[m * 3 + 2] - path[m * 3 - 1]));
      }
      const step = (this.frac[g] * this.lengthCm * 0.97) / LAST; let n = 0, m = 0; // brushed flat, so nearly straight
      for (; n < NODES; n++) {
        const at = n * step; if (at > along[M]) break; while (m < M - 1 && along[m + 1] < at) m++;
        const t = Math.min(1, (at - along[m]) / Math.max(1e-6, along[m + 1] - along[m])); for (let k = 0; k < 3; k++) this.pinned[(b + n) * 3 + k] = path[m * 3 + k] + (path[m * 3 + 3 + k] - path[m * 3 + k]) * t;
      }
      this.pins[g] = n; let free = 0;
      for (let i = 0; i < NODES; i++) { if (i < n) { this.seg[b + i] = i ? step : 0; this.axial[b + i] = 0; } else { free += this.seg[b + i]; this.axial[b + i] = free; this.springy[b + i] = 0.95 / (1 + (free / 8) ** 4); } }
    }
  }
  /** Share of hair long enough to reach the band. */
  get reaches() { let yes = 0, all = 0; for (let g = 0; g < this.live; g++) if (!this.off[g]) { all++; if (this.pins[g] < NODES) yes++; } return yes / Math.max(1, all); }
  /** Real locks meander, so the resting line bends instead of standing like a quill. Combed locks rest where they were left. */
  private layRest() {
    const { rest, pose } = this;
    for (let g = 0; g < this.live; g++) {
      const j = g * 3, J = this.jitter, D = this.rootDir, b = g * NODES;
      for (let i = 0; i < NODES; i++) {
        const o = (b + i) * 3;
        if (this.posed[g]) { for (let k = 0; k < 3; k++) rest[o + k] = i ? rest[o - 3 + k] + pose[o + k] * this.seg[b + i] : 0; continue; }
        const s = this.axial[b + i], bend = s * (0.16 + 0.22 * this.dent), t = s * 0.55; // slept-on hair rests in uneven bends
        if (this.band) { // past the band hair bursts out in every direction, mostly away from the head
          const bl = Math.hypot(this.band.x, this.band.y, this.band.z), d = [this.band.x / bl + J[j] * 2.3, this.band.y / bl + J[j + 1] * 2.3, this.band.z / bl + J[j + 2] * 2.3], dl = Math.hypot(d[0], d[1], d[2]);
          for (let k = 0; k < 3; k++) rest[o + k] = (d[k] / dl) * s + Math.sin(t + J[j + k] * 9) * bend; continue;
        }
        rest[o] = D[j] * s + Math.sin(t + J[j] * 9) * bend; rest[o + 1] = D[j + 1] * s + Math.sin(t * 0.8 + J[j + 1] * 9) * bend; rest[o + 2] = D[j + 2] * s + Math.sin(t * 1.1 + J[j + 2] * 9) * bend;
      }
    }
  }
  /** Settled hair stops being simulated after five calm seconds, until something changes. */
  get asleep() { return this.still > 300 && !this.wind && this.shakeT < 0 && !this.grabbed.length; }
  wake() { this.still = 0; }
  shake() { this.shakeT = 0; this.wake(); }
  root(g: number): [number, number, number] { return [this.rootPos[g * 3], this.rootPos[g * 3 + 1], this.rootPos[g * 3 + 2]]; }
  /** End-to-end length of a lock as it looks, in cm. */
  reach(g: number) { return this.axial[g * NODES + LAST]; }
  /** Lay every lock straight out from the scalp, so it can fall into place. */
  reset() {
    this.wake();
    for (let g = 0; g < this.live; g++) for (let i = 0; i < NODES; i++) for (let k = 0; k < 3; k++) {
      const n = g * NODES + i, o = n * 3 + k;
      if (this.pins[g]) this.pos[o] = i < this.pins[g] ? this.pinned[o] : this.band ? this.pos[(g * NODES + this.pins[g] - 1) * 3 + k] + this.rest[o] : this.pos[o - 3] - (k === 1 ? this.seg[n] : 0);
      else this.pos[o] = this.rootPos[g * 3 + k] + this.rootDir[g * 3 + k] * this.axial[n];
    }
    this.prev.set(this.pos);
  }
  private holdAt(g: number, n: number) { return this.pins[g] && !this.band ? 0 : this.band ? Math.max(this.support[n], this.springy[n]) : this.posed[g] ? 0.9 : Math.max(this.support[n], this.spring[g] * this.springy[n]); }

  /** Steps taken since the start. Anything that waits for hair to move should count these, not seconds, because slow devices take fewer. */
  steps = 0;
  step(dt: number) {
    this.steps++;
    if (this.asleep) return;
    this.still++; this.time += dt;
    const { pos, prev, rest, seg, stiff } = this, dt2 = dt * dt; let twist = 0;
    if (this.shakeT >= 0) {
      this.shakeT += dt;
      const env = Math.sin(Math.min(1, this.shakeT / 1.8) * Math.PI), next = 0.55 * env * Math.sin(this.shakeT * 9);
      const vel = (next - this.angle) / dt; twist = (vel - this.spin) / dt; this.spin = vel; this.angle = next;
      if (this.shakeT > 1.8) { this.shakeT = -1; this.angle = 0; this.spin = 0; }
    }
    for (let g = 0; g < this.live; g++) {
      if (this.off[g]) continue;
      for (let i = Math.max(1, this.pins[g]); i < NODES; i++) {
        const n = g * NODES + i, o = n * 3, x = pos[o], z = pos[o + 2], hold = this.holdAt(g, n);
        const gust = this.wind * (1 - 0.6 * stiff) * 520 * (0.65 + 0.35 * Math.sin(this.time * 2.3 + x * 0.25 + this.jitter[g * 3] * 5));
        // The head turns in its own frame, so hair feels the opposite push. A gel cast barely moves.
        const ax = gust - twist * z, ay = -981 * (1 - 0.97 * hold), az = -gust * 0.3 + twist * x, drag = 0.965 - 0.35 * hold - 0.25 * stiff * (1 - hold);
        const vx = (x - prev[o]) * drag, vy = (pos[o + 1] - prev[o + 1]) * drag, vz = (z - prev[o + 2]) * drag;
        prev[o] = x; prev[o + 1] = pos[o + 1]; prev[o + 2] = z;
        pos[o] += vx + ax * dt2; pos[o + 1] += vy + ay * dt2; pos[o + 2] += vz + az * dt2;
      }
    }
    // One bad number would spread to every lock and stall the neighbour search, so start over instead.
    let sum = 0; for (let k = 0; k < this.live * NODES * 3; k++) sum += pos[k];
    if (!Number.isFinite(sum)) { this.reset(); return; }
    for (let it = 0; it < 3; it++) {
      if (it === 1) this.separate();
      for (const h of this.grabbed) { // the hand pulls without adding speed, so hair is released gently
        const x = (this.hand.x + h.x - pos[h.o]) * h.w, y = (this.hand.y + h.y - pos[h.o + 1]) * h.w, z = (this.hand.z + h.z - pos[h.o + 2]) * h.w;
        pos[h.o] += x; pos[h.o + 1] += y; pos[h.o + 2] += z; prev[h.o] += x * 0.9; prev[h.o + 1] += y * 0.9; prev[h.o + 2] += z * 0.9;
      }
      for (let g = 0; g < this.live; g++) {
        if (this.off[g]) continue;
        const first = g * NODES, b = first * 3, pins = this.pins[g], h = this.band && pins ? b + (pins - 1) * 3 : b;
        if (pins) for (let k = 0; k < pins * 3; k++) pos[b + k] = prev[b + k] = this.pinned[b + k]; else for (let k = 0; k < 3; k++) pos[b + k] = this.rootPos[g * 3 + k];
        for (let i = Math.max(1, pins); i < NODES; i++) {
          const o = b + i * 3, q = o - 3, L = seg[first + i];
          // Self-support: near the scalp hair keeps its growing direction, further out weight wins.
          const hold = 0.22 * this.holdAt(g, first + i);
          const hx = (pos[h] + rest[o] - pos[o]) * hold, hy = (pos[h + 1] + rest[o + 1] - pos[o + 1]) * hold, hz = (pos[h + 2] + rest[o + 2] - pos[o + 2]) * hold;
          pos[o] += hx; pos[o + 1] += hy; pos[o + 2] += hz;
          prev[o] += hx; prev[o + 1] += hy; prev[o + 2] += hz; // the push adds no speed, so hair settles instead of vibrating
          const ex = pos[o] - pos[q], ey = pos[o + 1] - pos[q + 1], ez = pos[o + 2] - pos[q + 2], d = Math.hypot(ex, ey, ez) || 1e-6, f = L / d;
          pos[o] = pos[q] + ex * f; pos[o + 1] = pos[q + 1] + ey * f; pos[o + 2] = pos[q + 2] + ez * f;
          // Hand the reaction back to the node above (Muller et al. 2012). Without it the tips whip about forever.
          if (i > Math.max(1, pins)) { const w = 0.9 * (f - 1); prev[q] += ex * w; prev[q + 1] += ey * w; prev[q + 2] += ez * w; }
          this.collide(o, this.pad[first + i], this.side[g], this.axial[first + i]);
        }
      }
    }
  }
  private collide(o: number, pad: number, side: number, along: number) {
    const { pos, prev } = this, x = pos[o], y = pos[o + 1], z = pos[o + 2], r = Math.hypot(x, y, z) || 1e-6;
    if (r > 32) return;
    if (y < -7) { // the neck is an upright column, so push sideways only and let hair keep falling
      const nz = z + 1.6, d = Math.hypot(x, nz) || 1e-6;
      if (d < 5.6) { const f = 5.6 / d - 1; this.nudge(o, x * f, 0, nz * f); }
      const ground = this.head.shoulder?.(pos[o], pos[o + 2]) ?? -99, deep = ground + 0.25 + pad * 0.5 - pos[o + 1];
      if (deep > 0) {
        const X = pos[o], Z = pos[o + 2], H = (a: number, b: number) => { const h = this.head.shoulder(a, b); return h < -90 ? -40 : h; }, gx = (H(X + 0.8, Z) - H(X - 0.8, Z)) / 1.6, gz = (H(X, Z + 0.8) - H(X, Z - 0.8)) / 1.6, steep = Math.hypot(gx, gz);
        if (steep > 1.6) { // chest, back or arm: slide off the side of it
          const out = Math.min(0.6, deep / steep); this.nudge(o, (-gx / steep) * out, 0, (-gz / steep) * out);
        } else { // top of the shoulder: rest on it and slip down the slope
          const l = Math.min(deep, 1.5) / (1 + steep * steep); pos[o] -= gx * l; pos[o + 1] += l; pos[o + 2] -= gz * l;
          for (let k = 0; k < 3; k++) prev[o + k] += (pos[o + k] - prev[o + k]) * 0.3;
        }
      }
      return;
    }
    const skin = this.head.skinRadius(x, y, z, r); if (skin > 13.5) return; // shoulders trimmed from view
    const min = skin + pad;
    if (r < min) {
      const f = min / r; pos[o] *= f; pos[o + 1] *= f; pos[o + 2] *= f;
      for (let k = 0; k < 3; k++) prev[o + k] += (pos[o + k] - prev[o + k]) * 0.35; // friction on skin
    }
    // Keep the face visible: hair in front of it is brushed to its own side of the part. Hair rooted at the temples is left alone.
    const px = pos[o] * side, pz = pos[o + 2];
    const clear = Math.min(6.9, pz * 1.25);
    if (along > 1.2 && pz > 2.8 && pos[o + 1] < 6.5 && px < clear && !this.grabbed.length) { const s = side * Math.min(0.35, (clear + 0.2 - px) * 0.15); pos[o] += s; prev[o] += s; }
  }
  /** Locks push each other apart, which is what gives curly hair its volume. */
  private separate() {
    const { pos, bucket, next, off } = this, size = 1.7, total = this.live * NODES;
    const hash = (x: number, y: number, z: number) => ((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) & (BUCKETS - 1);
    const cell = (v: number) => Math.floor(v / size);
    bucket.fill(-1);
    for (let n = 0; n < total; n += 2) {
      if (n % NODES < 3 || off[(n / NODES) | 0]) continue;
      const h = hash(cell(pos[n * 3]), cell(pos[n * 3 + 1]), cell(pos[n * 3 + 2])); next[n] = bucket[h]; bucket[h] = n;
    }
    for (let n = 0; n < total; n += 2) {
      const i = n % NODES, g = (n - i) / NODES; if (i < 3 || off[g]) continue;
      const o = n * 3, cx = cell(pos[o]), cy = cell(pos[o + 1]), cz = cell(pos[o + 2]);
      const want = Math.min(this.want[n], 0.3 + this.axial[n]); // stubble does not jostle
      // Look only in neighbouring cells this lock can actually reach.
      const fx = pos[o] - cx * size, fy = pos[o + 1] - cy * size, fz = pos[o + 2] - cz * size, x0 = fx < want ? -1 : 0, x1 = size - fx < want ? 1 : 0, y0 = fy < want ? -1 : 0, y1 = size - fy < want ? 1 : 0, z0 = fz < want ? -1 : 0, z1 = size - fz < want ? 1 : 0;
      for (let a = x0; a <= x1; a++) for (let b = y0; b <= y1; b++) for (let c = z0; c <= z1; c++)
        for (let m = bucket[hash(cx + a, cy + b, cz + c)]; m >= 0; m = next[m]) {
          if (m <= n || Math.floor(m / NODES) === g) continue;
          const q = m * 3, d0 = pos[o] - pos[q], d1 = pos[o + 1] - pos[q + 1], d2 = pos[o + 2] - pos[q + 2], dd = d0 * d0 + d1 * d1 + d2 * d2;
          if (dd >= want * want || dd < 1e-8) continue;
          const d = Math.sqrt(dd), f = ((want - d) / d) * 0.14;
          this.nudge(o, d0 * f, d1 * f, d2 * f); this.nudge(q, -d0 * f, -d1 * f, -d2 * f);
        }
    }
  }
  /** Move a node without giving it speed: Verlet reads any change from `prev` as velocity. */
  private nudge(o: number, x: number, y: number, z: number) {
    this.pos[o] += x; this.pos[o + 1] += y; this.pos[o + 2] += z; this.prev[o] += x; this.prev[o + 1] += y; this.prev[o + 2] += z;
  }

  // ---- Shadows ----
  private fog = new Float32Array(FOG ** 3);
  /** Fill a coarse 3D grid with how much hair is where. */
  fillFog() {
    const { fog, pos } = this; fog.fill(0);
    for (let g = 0; g < this.live; g++) if (!this.off[g]) for (let i = 1; i < NODES; i++) {
      const o = (g * NODES + i) * 3, x = (pos[o] / CELL + FOG / 2) | 0, y = ((pos[o + 1] + 6) / CELL + FOG / 2) | 0, z = (pos[o + 2] / CELL + FOG / 2) | 0;
      if (x > 0 && y > 0 && z > 0 && x < FOG && y < FOG && z < FOG) fog[(z * FOG + y) * FOG + x] += Math.min(1.2, this.seg[g * NODES + i]) * (this.bound ? this.want[g * NODES + i] * 2.4 : 1);
    }
  }
  /** Share of light blocked between a point and a light in direction (dx, dy, dz), 0-1. */
  shadeAt(x: number, y: number, z: number, dx: number, dy: number, dz: number): number {
    let sum = 0;
    for (let s = 1; s < 9; s++) { const t = s * CELL, a = ((x + dx * t) / CELL + FOG / 2) | 0, b = ((y + dy * t + 6) / CELL + FOG / 2) | 0, c = ((z + dz * t) / CELL + FOG / 2) | 0; if (a > 0 && b > 0 && c > 0 && a < FOG && b < FOG && c < FOG) sum += this.fog[(c * FOG + b) * FOG + a]; }
    return 1 - Math.exp(-0.42 * sum);
  }

  // ---- Hands and scissors. `from` is the eye and `dir` a unit vector through the cursor. ----
  /** Every hair point under the cursor, on the near side of the head only. */
  touch(from: V3, dir: V3, radius: number, deep = 3): Hit | null {
    const { pos } = this, b = from.x * dir.x + from.y * dir.y + from.z * dir.z, c = from.x ** 2 + from.y ** 2 + from.z ** 2 - 8 ** 2, disc = b * b - c;
    const wall = disc > 0 ? -b - Math.sqrt(disc) + 1.5 : -b + 8; let depth = Infinity; const all: { lock: number; node: number; gap: number; t: number }[] = [];
    for (let g = 0; g < this.live; g++) if (!this.off[g]) for (let i = 1; i < NODES; i++) {
      const o = (g * NODES + i) * 3, x = pos[o] - from.x, y = pos[o + 1] - from.y, z = pos[o + 2] - from.z, t = x * dir.x + y * dir.y + z * dir.z;
      if (t > wall) continue; const gap = Math.sqrt(Math.max(0, x * x + y * y + z * z - t * t)); if (gap > radius) continue;
      all.push({ lock: g, node: i, gap, t }); if (t < depth) depth = t;
    }
    return all.length ? { depth, touched: all.filter((h) => h.t < depth + deep) } : null;
  }
  grab(from: V3, dir: V3, radius: number): boolean {
    const hit = this.touch(from, dir, radius); if (!hit) return false;
    this.handDepth = hit.depth + 1; this.moveHand(from, dir); this.grabbed = [];
    for (const { lock, node, gap } of hit.touched) {
      if (node < this.pins[lock]) continue; const o = (lock * NODES + node) * 3; this.posed[lock] = 0;
      this.grabbed.push({ o, w: 0.55 * (1 - (gap / radius) ** 2 * 0.7), x: this.pos[o] - this.hand.x, y: this.pos[o + 1] - this.hand.y, z: this.pos[o + 2] - this.hand.z });
    }
    this.layRest(); this.wake(); return true;
  }
  moveHand(from: V3, dir: V3) { const t = this.handDepth; this.hand = { x: from.x + dir.x * t, y: from.y + dir.y * t, z: from.z + dir.z * t }; this.wake(); }
  /** Let go. With `keep`, the moved locks hold their pose, as if set with gel or pins. */
  release(keep: boolean) {
    if (keep) for (const g of new Set(this.grabbed.map((h) => Math.floor(h.o / 3 / NODES)))) {
      this.posed[g] = 1;
      for (let i = 1; i < NODES; i++) { const o = (g * NODES + i) * 3, d = [0, 1, 2].map((k) => this.pos[o + k] - this.pos[o - 3 + k]), l = Math.hypot(d[0], d[1], d[2]) || 1; for (let k = 0; k < 3; k++) this.pose[o + k] = d[k] / l; }
    }
    this.grabbed = []; this.layRest(); this.wake();
  }
  get anyPosed() { return this.posed.some((v) => v > 0); }
  letFall() { this.posed.fill(0); this.layRest(); this.wake(); }
  /** True length, in cm, at which each touched lock would be cut. */
  cutsAt(hit: Hit): Map<number, number> {
    const cuts = new Map<number, number>();
    for (const { lock, node } of hit.touched) { const cm = (node / LAST) * this.frac[lock] * this.lengthCm; if (cm < (cuts.get(lock) ?? Infinity)) cuts.set(lock, cm); }
    return cuts;
  }
  /** Cuts that bring everything inside a ball, the way a barber rounds an afro. */
  cutsToBall(c: V3, radius: number): Map<number, number> {
    const cuts = new Map<number, number>(), far = (o: number) => Math.hypot(this.pos[o] - c.x, this.pos[o + 1] - c.y, this.pos[o + 2] - c.z);
    for (let g = 0; g < this.live; g++) if (!this.off[g]) for (let i = 1; i < NODES; i++) {
      const o = (g * NODES + i) * 3, out = far(o); if (out <= radius) continue;
      const before = far(o - 3), t = out > before ? Math.min(1, Math.max(0, (radius - before) / (out - before))) : 0; cuts.set(g, ((i - 1 + t) / LAST) * this.frac[g] * this.lengthCm); break;
    }
    return cuts;
  }
  /** Outline from the front, in cm: width near the crown, above the ears and at the jaw, plus height above the crown. */
  outline() {
    const top: number[] = [], mid: number[] = [], low: number[] = [], up: number[] = [], { pos } = this;
    for (let g = 0; g < this.live; g++) if (!this.off[g]) for (let i = 1; i < NODES; i++) {
      const o = (g * NODES + i) * 3, x = Math.abs(pos[o]), y = pos[o + 1]; if (y > 8 && y < 10) top.push(x); else if (y > 0 && y < 5) mid.push(x); else if (y < -4.5 && y > -7.5) low.push(x); if (x < 5) up.push(y);
    }
    const edge = (a: number[], q: number) => a.length < 12 ? 0 : a.sort((p, r) => p - r)[Math.floor(a.length * q)];
    return { top: 2 * Math.max(6.6, edge(top, 0.95)), mid: 2 * Math.max(7, edge(mid, 0.95)), low: 2 * Math.max(6, edge(low, 0.95)), above: Math.max(0, edge(up, 0.99) - 10.5) };
  }
}

/** Farthest-point order: any first n roots cover the scalp evenly, which lets braids reuse the same locks. */
function spreadOut(head: Head, roots: Root[]): Root[] {
  const P = roots.map((r) => head.place(r).p), far = P.map(() => Infinity), out: Root[] = []; let at = 0;
  for (let n = 0; n < roots.length; n++) {
    out.push(roots[at]); far[at] = -1; let best = 0;
    for (let i = 0; i < P.length; i++) { if (far[i] < 0) continue; far[i] = Math.min(far[i], (P[i].x - P[at].x) ** 2 + (P[i].y - P[at].y) ** 2 + (P[i].z - P[at].z) ** 2); if (far[i] > far[best] || far[best] < 0) best = i; }
    at = best;
  }
  return out;
}
