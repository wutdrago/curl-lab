import { test } from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { ROOMS, RoomLight, toHex, toLinear, type RGB } from '../src/light.ts';
const data = JSON.parse(readFileSync(new URL('../public/light.json', import.meta.url), 'utf8')), room = new RoomLight(data), lum = (c: RGB) => 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2], MATCHED = [5, 6, 7, 8, 9];
const lab = (c: RGB) => { const f = (t: number) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116), X = f((0.4124 * c[0] + 0.3576 * c[1] + 0.1805 * c[2]) / 0.9505), Y = f(lum(c)), Z = f((0.0193 * c[0] + 0.1192 * c[1] + 0.9505 * c[2]) / 1.089); return [116 * Y - 16, 500 * (X - Y), 200 * (Y - Z)]; };
const gap = (a: RGB, b: RGB) => Math.hypot(...lab(a).map((v, i) => v - lab(b)[i])), skin = (i: number, at: number) => { const s = room.skin(i, at); assert.ok(s); return s; };

test('tones without a close real face are left alone, never filled in', () => { for (let i = 0; i < 10; i++) { assert.equal(room.skin(i, 0) === null, !MATCHED.includes(i)); assert.equal(data.people[i][0] >= 7, MATCHED.includes(i)); } assert.equal(room.skin(-1, 0), null); });
test('in daylight the matched tones look as they did when chosen by eye', () => { const published = ['#a57b59', '#825c42', '#604134', '#5b3c31', '#432c23']; MATCHED.forEach((i, k) => assert.ok(gap(skin(i, 0), toLinear(published[k])) < 2, `tone ${i + 1}: ${toHex(skin(i, 0))} was ${published[k]}`)); });
test('the deepest three stay brown, never grey, in every room', () => { for (const i of [7, 8, 9]) for (const at of [0, 1, 2]) { const [, a, b] = lab(skin(i, at)); assert.ok(a > 3 && b > 7 && Math.hypot(a, b) > 10, `${i + 1} at ${at}: ${a}, ${b}`); } });
test('eyes adjust: white paper stays nearly white, a little warm under a lamp', () => { for (const at of [0, 1, 2]) assert.ok(gap(room.white(at), [1, 1, 1]) < 9); assert.ok(room.white(2)[0] > room.white(2)[2]); });
test('every room changes every matched tone, and a lamp makes skin redder', () => { for (const i of MATCHED) { const [w, t, l] = [0, 1, 2].map((at) => skin(i, at)); assert.ok(gap(w, t) > 1.5 && gap(w, l) > 1.5 && gap(t, l) > 1.5, `tone ${i + 1}`); assert.ok(lab(l)[1] > lab(w)[1] + 1); } });
test('fabric keeps its own colour in daylight, and grey stays close to grey', () => {
  for (const hex of ['#1f4e8c', '#c8102e', '#f2d13b', '#ffffff', '#000000', '#5f8f4e']) assert.equal(toHex(room.fabric(hex, 0)), hex);
  for (const at of [1, 2]) { const g = room.fabric('#808080', at), w = room.white(at), k = toLinear('#808080')[0]; assert.ok(gap(g, w.map((v) => v * k) as RGB) < 3); assert.ok(gap(room.fabric('#1f4e8c', at), toLinear('#1f4e8c')) > 1); }
});
test('the slider moves smoothly and stops at its ends', () => { for (let at = 0; at < 2; at += 0.05) assert.ok(gap(skin(6, at), skin(6, at + 0.05)) < 1.5); assert.deepEqual(room.skin(9, 9), room.skin(9, 2)); assert.equal(ROOMS.length, 3); });
test('other skin colours shift like measured neighbours, and only by the room tint when there are none', () => {
  const c = toLinear('#8a5a3e'), pale = toLinear('#f6d5b4'), w = room.white(2), d = room.white(0); for (const s of [c, pale]) assert.ok(gap(room.anySkin(s, 0), s) < 0.01);
  assert.ok(lab(room.anySkin(c, 2))[1] > lab(c)[1] + 1); assert.ok(gap(room.anySkin(pale, 2), pale.map((v, k) => (v * w[k]) / d[k]) as RGB) < 0.01);
});
