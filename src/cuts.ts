// Haircuts as lengths per zone. `length` is the longest hair in cm and each zone is a share of it. Proportions are ESTIMATED by eye.
import type { Zones } from './parting.ts';
export interface Cut { name: string; length: number; zones: Zones; months?: number; /** Picked out, for coily hair. */ afro?: boolean;
  /** Finish by trimming to a ball of this radius, cm. */ ball?: number }
const z = (front: number, top: number, sides: number, back: number, nape: number, burns: number): Zones => ({ front, top, sides, back, nape, burns });
export const CUTS: Record<string, Cut> = {
  one: { name: 'All one length', length: 28, zones: z(1, 1, 1, 1, 1, 1) },
  buzz: { name: 'Buzz cut', length: 0.6, zones: z(1, 1, 1, 1, 1, 1), afro: true },
  buzzGrown: { name: 'Buzz cut, grown out', length: 0.6, zones: z(1, 1, 1, 1, 1, 1), months: 24, afro: true },
  taper: { name: 'Taper', length: 9, zones: z(1, 1, 0.3, 0.32, 0.05, 0.05), afro: true },
  taperGrown: { name: 'Taper, grown out', length: 18, zones: z(1, 1, 0.12, 0.14, 0.02, 0.02), months: 8, afro: true },
  round: { name: 'Rounded', length: 36, zones: z(0.5, 0.42, 1, 1, 0.85, 0.7), afro: true, ball: 12.4 },
  frohawk: { name: 'Frohawk', length: 22, zones: z(1, 1, 0.05, 0.75, 0.4, 0.03), afro: true },
  layers: { name: 'Long layers', length: 45, zones: z(0.5, 0.6, 0.8, 1, 1, 0.3) },
  curlyBob: { name: 'Curly bob', length: 34, zones: z(0.8, 0.85, 1, 0.95, 0.7, 0.5) },
  short: { name: 'Short natural (TWA)', length: 8, zones: z(1, 1, 0.8, 0.8, 0.5, 0.3), afro: true },
  bob: { name: 'Longer in front', length: 34, zones: z(1, 1, 0.85, 0.6, 0.35, 0.5) },
};
/** Centimetres a month, from averages of 256-280 micrometres a day for African hair, 367-396 for Caucasian and 411 for Asian hair. */
export const GROWTH = { slow: { name: 'Slower, 0.85 cm a month', cm: 0.85 }, mid: { name: 'Average, 1.1 cm a month', cm: 1.1 }, fast: { name: 'Faster, 1.25 cm a month', cm: 1.25 } };

export interface Outline { top: number; mid: number; low: number; above: number }
/** Name the shape seen from the front. The ratios separate simulated examples of each shape; exactly where to draw the line is ESTIMATED. */
export function describe({ top, mid, low, above }: Outline): { name: string; tip: string } {
  const wide = Math.max(top, mid);
  if (wide < 16.6 && above < 2.1) return { name: 'Close to the head', tip: 'Too short to change the shape of the head much.' };
  if (above > 1.5 && top > mid * 0.95) return { name: 'Top-heavy, like a T', tip: 'The crown is the widest part. Trim the top while the sides catch up, or keep the sides tight on purpose for a high top.' };
  if (low > wide * 1.06) return { name: 'Triangle', tip: 'It is widest at the bottom. Shorten the lower sides, or add shorter layers on top for lift.' };
  if (above > 1.2) return low > wide * 0.74 ? { name: 'Mushroom', tip: 'The lower edge stays wide and ends flat. Taper it in around the ears and nape, and take a little off the top.' } : { name: 'Round', tip: 'It narrows evenly towards the crown and the jaw.' };
  return { name: 'Long and even', tip: 'Shorter layers on top would add height. Shorter sides would slim it.' };
}
