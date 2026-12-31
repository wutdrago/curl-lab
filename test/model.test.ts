import test from 'node:test';
import assert from 'node:assert/strict';
import { describe } from '../src/cuts.ts';
import { curlLossRate } from '../src/heat-damage.ts';
import { MARKS, fluff, lengthToShow, mist, sleep, CURL_TYPES, DRY_METHODS as D, NODES, buildProfile, coilStretch, dryStep, dryingMinutes, fibre, freshHair, ironPass, towel, wash, waterContent, wetBulb, type HairState, type Look } from '../src/hair-model.ts';
const T = (n: string) => CURL_TYPES.find((c) => c.name === n)!;
const see = (n: string, s: HairState = freshHair(), o: Partial<Look> = {}) => buildProfile({ type: T(n), lengthCm: 28, rh: 45, hoursOut: 0, clump: 0.45, diameterUm: 70, ...o }, s);
const washed = (rh = 45) => { const s = freshHair(); wash(s, rh); towel(s); return s; };
const dryFully = (s: HairState, m: any, rh = 45) => { for (let i = 0; i < 400; i++) dryStep(s, m, rh, 28, 0.45, 5); return s; };

test('water content matches the published table', () => { for (const [rh, w] of [[29.2, 6], [50, 9.8], [70.3, 13.6]]) assert.ok(Math.abs(waterContent(rh) - w) < 1e-6); });
test('coil stretch solves its force balance', () => { const a = coilStretch(0.5, 1, 1); assert.ok(Math.abs((0.7 * a) / (1 - 0.3 * a * a) ** 2 - 0.5) < 1e-5); });
test('tighter curls shrink more', () => { const s = CURL_TYPES.map((c) => see(c.name).shrinkage); s.slice(1).forEach((x, i) => assert.ok(x > s[i])); });
const lost = (n: number, c: number, water: number, study: 'loss' | 'lossHigh') => { const s = freshHair(); for (let i = 0; i < n; i++) ironPass(s, 28, c, water); return s[study][16]; };
test('lower heat estimate reproduces Gandhi 2018', () => {
  assert.ok(Math.abs(lost(50, 220, 9.8, 'loss') - 0.375) < 0.02, 'fitted: 220C'); assert.ok(lost(50, 185, 9.8, 'loss') < 0.2, `not fitted: 185C must stay under what they could detect, got ${lost(50, 185, 9.8, 'loss')}`);
});
test('higher heat estimate reproduces Dussaud 2013', () => {
  const at = (n: number, c: number) => lost(n, c, 22, 'lossHigh'); assert.ok(Math.abs(at(25, 154) - 0.85) < 0.02, 'fitted: 154C');
  assert.ok(Math.abs(at(50, 144) - at(25, 154)) < 0.08, `sets the steepness: 144C twice as long looks the same, got ${at(50, 144)}`); assert.ok(at(10, 175) > 0.75, `not fitted: 175C straightens within 10 passes, got ${at(10, 175)}`); assert.ok(at(50, 122) < 0.5, `not fitted: 122C stays curly, got ${at(50, 122)}`);
});
test('heat damage rises with temperature and moisture, and is nil at dryer heat', () => {
  for (const st of ['gentle', 'harsh'] as const) { for (let c = 60; c < 230; c++) assert.ok(curlLossRate(c + 1, 9.8, st) >= curlLossRate(c, 9.8, st)); assert.ok(curlLossRate(170, 25, st) > curlLossRate(170, 6, st)); assert.equal(curlLossRate(61, 31, st), 0); }
});
test('ironing wet hair does more harm than ironing dry hair', () => { const s = washed(); ironPass(s, 28, 200); assert.ok(s.loss[16] > lost(1, 200, 9.8, 'loss') * 1.3, `${s.loss[16]} vs ${lost(1, 200, 9.8, 'loss')}`); });
test('wet bulb matches a psychrometric chart', () => assert.ok(Math.abs(wetBulb(24, 45) - 16.3) < 0.6));
test('drying is slower in damp air, for long hair and for joined curls, and faster with a dryer', () => {
  const t = (rh: number, L: number, c: number, m: any = D.air) => dryingMinutes(washed(rh), m, rh, L, c), base = t(45, 28, 0.45);
  assert.ok(base > 120 && base < 360, `${base}`); assert.ok(t(80, 28, 0.45) > base); assert.ok(t(45, 60, 0.45) > base); assert.ok(t(45, 28, 1) > base);
  assert.ok(t(45, 28, 0.45, D.diffuse) < base / 3); assert.ok(t(45, 28, 0.45, D.blow) < t(45, 28, 0.45, D.diffuse)); assert.equal(t(100, 28, 0.45), Infinity);
});
test('roots dry last', () => { const s = washed(); for (let i = 0; i < 20; i++) dryStep(s, D.air, 45, 28, 0.45, 5); assert.ok(s.wet[0] > s.wet[NODES - 1]); });
test('wet hair hangs longer, joins into locks and loses frizz', () => {
  const s = freshHair(); wash(s, 45);
  for (const n of ['3B', '4C']) { const d = see(n), w = see(n, s); assert.ok(w.visibleCm > d.visibleCm * 1.15); assert.ok(w.clump[16] > d.clump[16]); assert.ok(w.frizz[16] < d.frizz[16] * 0.3); }
});
test('air drying restores the curl, a stretched blow-dry holds it out', () => {
  const a = see('4C', dryFully(washed(), D.air)), b = see('4C', dryFully(washed(), D.blow)); assert.ok(Math.abs(a.shrinkage - see('4C').shrinkage) < 0.01); assert.ok(b.shrinkage < a.shrinkage * 0.5);
});
test('a heat style fades faster in damp air and washes out', () => {
  const s = freshHair(); ironPass(s, 28, 180); assert.ok(see('3C', s, { rh: 90, hoursOut: 6 }).shrinkage > see('3C', s, { rh: 30, hoursOut: 6 }).shrinkage + 0.1);
  wash(s, 45); assert.ok(s.set.every((x) => x === 0));
});
test('humid air softens hair and adds frizz', () => { assert.ok(fibre(22).bending !== fibre(6).bending); assert.ok(see('3B', undefined, { rh: 90 }).frizz[16] > see('3B').frizz[16] * 2); });
test('all outputs stay finite at the extremes', () => {
  for (const c of CURL_TYPES) for (const lengthCm of [3, 80]) for (const rh of [0, 100]) for (const clump of [0, 1]) for (const wet of [false, true]) {
    const s = freshHair(); if (wet) wash(s, rh); else ironPass(s, lengthCm, 230);
    const p = buildProfile({ type: c, lengthCm, rh, hoursOut: 0, clump, diameterUm: 90 }, s); for (const a of [p.ratio, p.radius, p.phase, p.frizz, p.standCm, p.clump, p.film]) assert.ok(a.every(Number.isFinite));
  }
});
test('shape names match outlines measured from the simulation', () => {
  const name = (top: number, mid: number, low: number, above: number) => describe({ top, mid, low, above }).name;
  assert.equal(name(14, 14, 12, 0), 'Close to the head'); assert.equal(name(18, 24, 25, 3.1), 'Mushroom'); assert.equal(name(19, 18, 12, 3.2), 'Top-heavy, like a T');
  assert.equal(name(18, 23, 14, 3.3), 'Round'); assert.equal(name(12, 18, 18, 0.4), 'Long and even'); assert.equal(name(12, 17, 21, 0.4), 'Triangle');
});
test('nights flatten and frizz hair, cotton most, and misting brings it back', () => {
  const night = (k: 'satin' | 'cotton' | 'pineapple', bound = false) => { const s = freshHair(); for (let i = 0; i < 3; i++) sleep(s, k, bound); return s; }, cotton = night('cotton'), satin = night('satin');
  assert.ok(see('3B', cotton).frizz[16] > see('3B', satin).frizz[16] * 1.2); assert.ok(cotton.flat > satin.flat && satin.flat > night('pineapple').flat); assert.ok(night('cotton', true).flat < cotton.flat, 'braided hair is protected');
  const f = see('3B', cotton).frizz[16]; mist(cotton); dryFully(cotton, D.air); fluff(cotton); assert.ok(see('3B', cotton).frizz[16] < f); assert.equal(cotton.flat, 0);
});
test('looking shoulder length takes far more hair the tighter the curl', () => {
  const need = (n: string) => lengthToShow({ type: T(n), lengthCm: 28, rh: 45, hoursOut: 0, clump: 0.6, diameterUm: 64 }, freshHair(), MARKS.shoulder[1]); assert.ok(need('2A') < 34); assert.ok(need('4C') > need('3B') * 1.6); assert.ok(need('4C') < 200);
});
