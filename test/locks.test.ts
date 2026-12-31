import test from 'node:test';
import assert from 'node:assert/strict';
import { Locks } from '../src/locks.ts';
import { partFor, type Part } from '../src/parting.ts';
import { CURL_TYPES, NODES, buildProfile, freshHair } from '../src/hair-model.ts';

// A plain sphere stands in for the head, with roots spread over its upper half.
const R = 9;
const roots = Array.from({ length: 60 }, (_, i) => { const y = 0.15 + (0.8 * i) / 60, a = i * 2.4, c = Math.sqrt(1 - y * y); return { x: c * Math.cos(a), y, z: c * Math.sin(a) }; });
const head = { skinRadius: () => R, place: (r: any) => ({ p: { x: r.x * R, y: r.y * R, z: r.z * R }, n: r }) };
const look = (t: number, L: number, s = freshHair()) => buildProfile({ type: CURL_TYPES[t], lengthCm: L, rh: 45, hoursOut: 0, clump: 0.45, diameterUm: 62 }, s);
const four = <T,>(p: T) => [p, p, p, p];
function settle(straight: boolean, steps: number) {
  const s = freshHair(); if (straight) s.set.fill(1);
  let seed = 1; const l = new Locks(head as any, roots as any, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  l.setProfiles(four(look(4, 40, s)), 40); l.reset(); for (let i = 0; i < steps; i++) l.step(1 / 60); return l;
}
test('straightened hair hangs down at the tips instead of flaring', () => {
  const l = settle(true, 300); let tilt = 0;
  for (let g = 0; g < l.count; g++) {
    const o = (g * NODES + NODES - 1) * 3, d = [0, 1, 2].map((k) => l.pos[o + k] - l.pos[o - 3 + k]);
    tilt += (Math.acos(-d[1] / Math.hypot(...d)) * 180) / Math.PI / l.count;
  }
  assert.ok(tilt < 20, `mean tip tilt ${tilt.toFixed(0)} degrees`);
});
test('locks come to rest and survive a head shake', () => {
  const l = settle(false, 400), before = l.pos.slice(); l.step(1 / 60);
  const moves: number[] = [];
  for (let o = 0; o < before.length; o += 3) moves.push(Math.hypot(...[0, 1, 2].map((k) => before[o + k] - l.pos[o + k])));
  const p95 = moves.sort((x, y) => x - y)[Math.floor(moves.length * 0.95)];
  assert.ok(p95 < 0.12, `95% of points should be nearly still, got ${p95.toFixed(2)} cm per frame`);
  l.shake(); for (let i = 0; i < 200; i++) l.step(1 / 60);
  assert.ok(l.pos.every(Number.isFinite)); assert.equal(l.angle, 0);
});
test('a corrupted position recovers instead of freezing the page', () => {
  const l = settle(false, 5); l.pos.fill(NaN, 0, 3000); l.step(1 / 60); l.step(1 / 60);
  assert.ok(l.pos.every(Number.isFinite));
});
test('short coils stand up, long coils and loose hair fall', () => {
  const reach = (t: number, L: number) => {
    let seed = 1; const l = new Locks(head as any, roots as any, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
    l.setProfiles(four(look(t, L)), L); l.reset(); for (let i = 0; i < 300; i++) l.step(1 / 60);
    const top = [...Array(l.count).keys()].filter((g) => l.root(g)[1] > 0.6 * R); // the sides are combed down on purpose
    return top.reduce((t, g) => t + (l.pos[(g * NODES + NODES - 1) * 3 + 1] - l.pos[g * NODES * 3 + 1]) / top.length, 0);
  };
  assert.ok(reach(8, 10) > 0, `short 4C should stand up, got ${reach(8, 10).toFixed(1)}`);
  assert.ok(reach(8, 60) < -3, `long 4C should fall, got ${reach(8, 60).toFixed(1)}`);
  assert.ok(reach(0, 28) < -8, `2A ${reach(0, 28).toFixed(1)}`);
});
test('hair stays on its own side of a side part', async () => {
  const { sideOf, growth } = await import('../src/parting.ts');
  assert.equal(sideOf('left', 2, 5), -1); assert.equal(sideOf('left', 4, 5), 1); assert.equal(sideOf('middle', 2, 5), 1);
  assert.ok(growth('left', 'none', [2, 9, 5], [0.2, 0.9, 0.3]).dir[0] < 0); assert.ok(growth('middle', 'crown', [1.5, 9, -6], [0, 1, 0]).spring > 0.5);
});
test('braids use fewer, well spread locks and cornrows stay on the scalp', () => {
  let seed = 1; const l = new Locks(head as any, roots as any, () => (seed = (seed * 16807) % 2147483647) / 2147483647);
  const styled = (style: any) => four(buildProfile({ type: CURL_TYPES[8], lengthCm: 28, rh: 45, hoursOut: 0, clump: 0.45, diameterUm: 62, style, size: 'm' }, freshHair()));
  l.refreshRoots('middle', 'none', { sections: 12 }); l.setProfiles(styled('braids'), 28); l.reset(); assert.equal([...l.off.subarray(0, l.live)].filter((v) => !v).length, 12);
  let near = Infinity; for (let i = 0; i < 12; i++) for (let j = 0; j < i; j++) near = Math.min(near, Math.hypot(...[0, 1, 2].map((k) => l.root(i)[k] - l.root(j)[k])));
  assert.ok(near > 2.5, `closest sections ${near.toFixed(1)} cm apart`);
  l.refreshRoots('middle', 'none', { rows: 8 }); l.setProfiles(styled('cornrows'), 28); l.reset(); for (let i = 0; i < 300; i++) l.step(1 / 60);
  for (let g = 0; g < 8; g++) {
    assert.ok(l.pins[g] > 8 && l.pins[g] < NODES - 5, `pins ${l.pins[g]}`);
    const at = (n: number) => [0, 1, 2].map((k) => l.pos[(g * NODES + n) * 3 + k]); assert.ok(Math.abs(Math.hypot(...at(5)) - R - 0.16) < 0.05); assert.ok(at(NODES - 1)[1] < at(l.pins[g])[1] - 5, 'tails hang');
  }
});
test('settled hair goes to sleep and wakes when disturbed', () => {
  const l = settle(false, 320); assert.ok(l.asleep); const before = l.pos.slice(); l.step(1 / 60); assert.deepEqual(l.pos, before);
  l.shake(); assert.ok(!l.asleep); for (let i = 0; i < 20; i++) l.step(1 / 60); assert.ok(l.pos.some((v, i) => Math.abs(v - before[i]) > 0.1));
});
const fresh = () => { let seed = 1; return new Locks(head as any, roots as any, () => (seed = (seed * 16807) % 2147483647) / 2147483647); };
test('each lock keeps its own length, and a trimmed curl springs up', () => {
  const l = fresh(), cm = Float32Array.from({ length: l.count }, (_, g) => (g % 2 ? 40 : 10)); l.setProfiles(four(look(2, 40)), 40, cm); l.reset(); for (let i = 0; i < 200; i++) l.step(1 / 60);
  assert.ok(l.reach(0) < 10 && l.reach(1) > 20); assert.ok(l.reach(0) / 10 < l.reach(1) / 40 - 0.05, 'less weight, so a tighter curl');
  let along = 0; for (let i = 1; i < NODES; i++) along += Math.hypot(...[0, 1, 2].map((k) => l.pos[i * 3 + k] - l.pos[i * 3 - 3 + k])); assert.ok(Math.abs(along - l.reach(0)) < 0.05);
});
test('a hand moves hair, which falls back unless it is set in place', () => {
  const l = settle(false, 320), from = { x: 0, y: 0, z: 60 }, aim = (x: number, y: number) => { const d = [x, y, -60], n = Math.hypot(...d); return { x: d[0] / n, y: d[1] / n, z: d[2] / n }; };
  const start = l.pos.slice(), shift = () => { let m = 0; for (let k = 0; k < start.length; k += 3) m = Math.max(m, Math.abs(l.pos[k] - start[k])); return m; };
  const drag = (keep: boolean) => { assert.ok(l.grab(from, aim(10, -2), 3)); for (let i = 0; i < 60; i++) { l.moveHand(from, aim(10 + i / 6, -2 + i / 10)); l.step(1 / 60); } const far = shift(); l.release(keep); for (let i = 0; i < 280; i++) l.step(1 / 60); return [far, shift()]; };
  const [far, back] = drag(false); assert.ok(far > 4, `moved ${far.toFixed(1)}`); assert.ok(back < far * 0.7, `fell back to ${back.toFixed(1)}`);
  const kept = drag(true); assert.ok(kept[1] > kept[0] * 0.5, `kept ${kept[1].toFixed(1)} of ${kept[0].toFixed(1)}`); assert.ok(l.anyPosed); l.letFall(); assert.ok(!l.anyPosed);
});
test('steps are counted even when hair is asleep, so waiting for them always ends', () => { const l = settle(false, 400), n = l.steps; for (let i = 0; i < 5; i++) l.step(1 / 60); assert.equal(l.steps, n + 5); });
test('trimming to a ball leaves nothing outside it', () => {
  const l = fresh(), p = four(look(6, 40)), cm = new Float32Array(l.count).fill(40), c = { x: 0, y: 0, z: 0 }; l.setProfiles(p, 40, cm); l.reset();
  for (let n = 0; n < 4; n++) { for (let i = 0; i < 120; i++) l.step(1 / 60); for (const [g, v] of l.cutsToBall(c, 15)) cm[g] = v; l.setProfiles(p, 40, cm); }
  for (let i = 0; i < 120; i++) l.step(1 / 60); let out = 0; for (let k = 0; k < l.pos.length; k += 3) if (!l.off[Math.floor(k / 3 / NODES)] && Math.hypot(l.pos[k], l.pos[k + 1], l.pos[k + 2]) > 16) out++; assert.ok(out < l.count * NODES * 0.01, `${out} points outside`);
});
test('hairline and length zones respond to their controls', async () => {
  const { hairline, zoneAt } = await import('../src/parting.ts'), rad = Math.PI / 180;
  assert.ok(hairline(Math.PI, { nape: 1, burns: 0 }) < hairline(Math.PI, { nape: 0, burns: 0 }) - 0.2); assert.ok(hairline(76 * rad, { nape: 0, burns: 1 }) < hairline(76 * rad, { nape: 0, burns: 0 }) - 0.4);
  assert.ok(zoneAt(0, 10, 0).top > 0.7); assert.ok(zoneAt(-7, 3.4, 0).sides > 0.7); assert.ok(zoneAt(0, -4, -8).nape > 0.7);
});
test('a puff gathers long hair at the band and leaves short hair on the way', () => {
  const gather: [number, number, number] = [0, 0.9, -0.44], go = (L: number) => { const l = fresh(); l.refreshRoots('none', 'none', { gather }); l.setProfiles(four(look(6, L)), L); l.reset(); for (let i = 0; i < 200; i++) l.step(1 / 60); return l; };
  const long = go(40), short = go(4); assert.ok(long.reaches > 0.95, `${long.reaches}`); assert.ok(short.reaches < 0.4, `${short.reaches}`);
  const b = long.band!, g = [...Array(long.count).keys()].find((n) => !long.off[n])!, o = (g * NODES + long.pins[g] - 1) * 3; assert.ok(Math.hypot(long.pos[o] - b.x, long.pos[o + 1] - b.y, long.pos[o + 2] - b.z) < 2.5); assert.ok(long.pos.every(Number.isFinite));
});
test('Bantu knots stay compact on the scalp', () => {
  const l = fresh(); l.refreshRoots('middle', 'none', { sections: 14, knots: true }); l.setProfiles(four(buildProfile({ type: CURL_TYPES[7], lengthCm: 28, rh: 45, hoursOut: 0, clump: 0.6, diameterUm: 64, style: 'knots', size: 'l' }, freshHair())), 28); l.reset(); for (let i = 0; i < 60; i++) l.step(1 / 60);
  for (let g = 0; g < l.live; g++) if (!l.off[g]) for (let i = 0; i < NODES; i++) { const o = (g * NODES + i) * 3, r = l.root(g); assert.ok(Math.hypot(l.pos[o] - r[0], l.pos[o + 1] - r[1], l.pos[o + 2] - r[2]) < 7); }
});
test('hair casts shade below itself, not into empty space', () => { const l = settle(false, 60); l.fillFog(); const lit = Math.max(...[-6, -3, 0, 3, 6].map((x) => l.shadeAt(x, 4, 0, 0, 1, 0))); assert.ok(lit > 0.1, `${lit}`); assert.equal(l.shadeAt(0, -20, 0, 0, -1, 0), 0); });
test('sleeping on an afro flattens it', () => {
  const height = (flat: number) => { const s = freshHair(); s.flat = flat; const l = fresh(); l.refreshRoots('out'); l.setProfiles(four(look(8, 28, s)), 28); l.reset(); for (let i = 0; i < 250; i++) l.step(1 / 60); let t = 0, n = 0; for (let g = 0; g < l.count; g++) if (!l.off[g] && l.root(g)[1] > 5) { t += Math.hypot(...[0, 1, 2].map((k) => l.pos[(g * NODES + NODES - 1) * 3 + k])); n++; } return t / n; };
  assert.ok(height(0.9) < height(0) - 0.8, `${height(0.9).toFixed(1)} vs ${height(0).toFixed(1)}`);
});
test('short braids, twists and locs hang close to the head even when the afro they replace was picked out', () => {
  assert.equal(partFor('out', true), 'middle'); assert.equal(partFor('out', false), 'out'); assert.equal(partFor('left', true), 'left');
  for (const style of ['braids', 'twists', 'locs'] as const) {
    const tipsOut = (part: Part) => { const l = fresh(); l.refreshRoots(part, 'none', { sections: 14 }); l.setProfiles(four(buildProfile({ type: CURL_TYPES[8], lengthCm: 14, rh: 45, hoursOut: 0, clump: 0.45, diameterUm: 62, style, size: 'm' }, freshHair())), 14); l.reset(); for (let i = 0; i < 300; i++) l.step(1 / 60); let t = 0, n = 0; for (let g = 0; g < l.live; g++) if (!l.off[g]) { const o = (g * NODES + NODES - 1) * 3; t += Math.hypot(l.pos[o], l.pos[o + 2]); n++; } return t / n; };
    const usual = tipsOut('middle'), out = tipsOut('out'); assert.ok(out - usual < 1, `${style}: tips stand ${(out - usual).toFixed(1)} cm further out`);
  }
});
