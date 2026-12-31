// Skin and fabric under different room lights, as eyes that have adjusted to the room see them.
// The numbers come from public/light.json, made by scripts/build-light.py from measured skin and standard light spectra.
import { Color as Fabric } from 'spectral.js';

export type RGB = [number, number, number]; // linear sRGB
export const ROOMS = ['window', 'tubes', 'lamp'] as const;
export type Room = typeof ROOMS[number];
interface RoomData { white: RGB; /** Null where no measured face is close. */ skin: (RGB | null)[]; /** Three rows of 38: how much each band of a fabric adds to red, green and blue. */ fabric: number[][] }
export interface LightData { /** For each tone: people with a close match, and how many of them are listed as African. */ people: [number, number][]; rooms: Record<Room, RoomData> }

const mix = (a: RGB, b: RGB, t: number) => a.map((v, i) => v + (b[i] - v) * t) as RGB;
const encode = (c: number) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
const decode = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const toLinear = (hex: string) => [1, 3, 5].map((i) => decode(parseInt(hex.slice(i, i + 2), 16) / 255)) as RGB;
export const toHex = (c: ArrayLike<number>) => '#' + [0, 1, 2].map((i) => Math.round(encode(Math.min(1, Math.max(0, c[i]))) * 255).toString(16).padStart(2, '0')).join('');

export class RoomLight {
  private fabrics = new Map<string, Record<Room, RGB>>();
  readonly data: LightData;
  constructor(data: LightData) { this.data = data; }
  static async load() { return new RoomLight(await (await fetch('./light.json')).json()); }

  /** `at` runs from 0 (morning window) through 1 (office tubes) to 2 (warm lamp). Between rooms it blends the two results, which is only for a smooth slider. */
  private blend(at: number, of: (r: Room) => RGB): RGB { const i = Math.min(1, Math.max(0, Math.floor(at))); return mix(of(ROOMS[i]), of(ROOMS[i + 1]), Math.min(1, Math.max(0, at - i))); }
  /** What white paper looks like here. Nearly white, since eyes adjust. */
  white(at: number) { return this.blend(at, (r) => this.data.rooms[r].white); }
  /** One of the ten tones, 0 to 9, or null if no real face is close enough to say how it shifts. */
  skin(tone: number, at: number): RGB | null { return this.data.rooms.window.skin[tone] ? this.blend(at, (r) => this.data.rooms[r].skin[tone]!) : null; }
  /** Any other skin colour. Near the measured tones it shifts as they do. Further away that fades out, leaving only the room's own tint, because there is nothing measured to go on. */
  anySkin(c: RGB, at: number): RGB {
    const near = this.data.rooms.window.skin.flatMap((s, i) => (s ? [{ i, s, d: Math.hypot(...s.map((v, k) => encode(v) - encode(c[k]))) + 0.01 }] : [])).sort((a, b) => a.d - b.d).slice(0, 2), total = near.reduce((t, n) => t + 1 / n.d, 0);
    const sure = Math.min(1, Math.max(0, (0.24 - near[0].d) / 0.12)), w = this.white(at), day = this.white(0);
    return c.map((v, k) => { const tint = w[k] / day[k], shift = near.reduce((t, n) => t + (this.skin(n.i, at)![k] / n.s[k]) / n.d / total, 0); return v * (tint + (shift - tint) * sure); }) as RGB;
  }
  /** A fabric whose screen colour is `hex` in daylight. Its full colour curve is ESTIMATED, so it cannot show two real shirts that only match in one light. */
  fabric(hex: string, at: number): RGB {
    let f = this.fabrics.get(hex);
    if (!f) {
      const R = new Fabric(hex).R, own = toLinear(hex), seen = (r: Room) => this.data.rooms[r].fabric.map((row) => row.reduce((t, w, i) => t + w * R[i], 0)), day = seen('window');
      f = Object.fromEntries(ROOMS.map((r) => [r, seen(r).map((v, k) => Math.max(0, own[k] + v - day[k]))])) as Record<Room, RGB>; if (this.fabrics.size > 200) this.fabrics.clear(); this.fabrics.set(hex, f);
    }
    return this.blend(at, (r) => f![r]);
  }
}
