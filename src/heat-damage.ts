/**
 * Permanent curl loss while a hair is hot.
 *
 * Only two studies we could find measured this on curly hair, and they disagree badly, so the app carries both:
 *
 *  gentle  Gandhi et al. 2018 (ghd, who sell 185C stylers). Afro-textured tresses, dry (50% humidity), light grip, 20 mm/s.
 *          50 passes at a 220C PLATE moved 37.5% of fibres to a straighter curl type. At 185C nothing was detected, but
 *          the method could not see changes under about 20%.
 *  harsh   Dussaud et al. 2013 (Momentive, who sell silicones). Curly tresses kept at 90% humidity, washed between cycles,
 *          pulled at about 100 g. Lasting straightening after 25 passes at 154C, 50 at 144C, or 5-10 at 175C. Still curly
 *          after 50 at 122C. Judged from photographs. Their temperature was read 1 cm above the iron, so the plates were
 *          probably hotter. Treating it as plate temperature, as we do, makes this case cautious.
 *
 * Steepness: 154C for 5 cycles matched 144C for 10, so the rate doubles about every 10C (Dussaud, by eye).
 * Moisture:  the temperature where Afro hair protein breaks down was measured from 0 to 97% humidity (Dussaud, Table I).
 *
 * ESTIMATED: reading "37.5% of fibres shifted" as 37.5% of curl lost, and "straight" as 85% lost.
 */
export type Study = 'gentle' | 'harsh';

// Breakdown temperature by water in the hair (% of dry weight). Dussaud Table I; the last point, in liquid water, is Gandhi.
const BREAKDOWN: [number, number][] = [[0, 213.2], [4.3, 186], [6.6, 181.7], [8.2, 180], [11.4, 177.1], [15.7, 167.6], [20.2, 166.6], [28.3, 163.5], [31, 157.9]];
export function breakdownC(water: number): number {
  for (let i = 1; i < BREAKDOWN.length; i++) { const [x0, y0] = BREAKDOWN[i - 1], [x1, y1] = BREAKDOWN[i]; if (water <= x1) return y0 + ((y1 - y0) * (Math.max(0, water) - x0)) / (x1 - x0); }
  return 157.9;
}
const STEP = 10 / Math.LN2; // degrees for the rate to grow e-fold
const FIT = { gentle: { at: 220, water: 9.8, rate: 0.00985 }, harsh: { at: 154, water: 22, rate: 0.0731 } } as const;

/**
 * @param tempC temperature of the hair itself
 * @param water all water in the hair, % of dry weight
 * @returns fraction of the REMAINING curl destroyed per second
 */
export function curlLossRate(tempC: number, water = 9.8, study: Study = 'gentle'): number {
  const f = FIT[study], t = tempC + breakdownC(f.water) - breakdownC(water); // the same hair at the study's moisture
  const x = Math.min(1, Math.max(0, (t - 100) / 35)); // nothing below 100C: no study found loss there, and the fit must not be stretched that far
  return Math.min(5, f.rate * Math.exp((t - f.at) / STEP) * x * x * (3 - 2 * x));
}
