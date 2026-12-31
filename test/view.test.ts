import { test } from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
Object.assign(globalThis, { matchMedia: () => ({ matches: false }) });
const { View, anglesFrom, shortWay } = await import('../src/view.ts');
const HOME = { yaw: 0.3, pitch: 0.1, dist: 112, x: 0, y: -7, z: 0 };
/** A view on a stand-in 1000 x 800 page, with a fixed point under the cursor. */
function make(hit: THREE.Vector3 | null = null) {
  const on: Record<string, (e: unknown) => void> = {}, el = { clientHeight: 800, addEventListener: (n: string, f: (e: unknown) => void) => { on[n] = f; }, setPointerCapture() {}, getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 800 }) };
  const camera = new THREE.PerspectiveCamera(28, 1.25, 1, 400), view = new View(camera, el as never, HOME, () => hit?.clone() ?? null, { hidden: true, style: {} } as never);
  const settle = () => { for (let i = 0; i < 200; i++) view.update(1 / 60); }, spot = (p: THREE.Vector3) => p.clone().project(camera);
  const drag = (dx: number, dy: number, button = 0) => { const e = { pointerId: 1, button, shiftKey: false, preventDefault() {} }; on.pointerdown({ ...e, clientX: 500, clientY: 400 }); on.pointermove({ ...e, clientX: 500 + dx, clientY: 400 + dy }); on.pointerup(e); settle(); };
  return { view, camera, on, settle, spot, drag };
}
const near = (a: number, b: number, d = 1e-3) => assert.ok(Math.abs(a - b) < d, `${a} is not ${b}`);

test('centred: turning, sliding and zooming never move the middle', () => {
  const { view, drag, on, settle } = make(new THREE.Vector3(7, 4, 5)); drag(150, 60); drag(200, 90, 2); on.wheel({ deltaY: 300, deltaMode: 0, clientX: 100, clientY: 100, preventDefault() {} }); settle();
  assert.deepEqual([view.target.x, view.target.y, view.target.z], [0, -7, 0]); assert.ok(view.dist > 112); assert.notEqual(view.yaw, HOME.yaw);
});
test('free: the spot you grab stays put on screen while the head turns around it', () => {
  const p = new THREE.Vector3(7, 4, 5), { view, spot, drag, settle } = make(p); view.centred = false; const was = spot(p); drag(180, -70); settle(); const now = spot(p);
  near(now.x, was.x); near(now.y, was.y); assert.ok(view.target.length() > 7.5);
});
test('free: scrolling zooms towards the cursor', () => {
  const p = new THREE.Vector3(-6, 2, 6), { view, spot, on, settle } = make(p); view.centred = false; const was = spot(p); on.wheel({ deltaY: -250, deltaMode: 0, clientX: 300, clientY: 300, preventDefault() {} }); settle(); const now = spot(p);
  near(now.x, was.x); near(now.y, was.y); assert.ok(view.dist < 112);
});
test('free: sliding follows the pointer and cannot lose the head', () => {
  const p = new THREE.Vector3(0, -7, 0), { view, spot, drag } = make(p); view.centred = false; const was = spot(p); drag(100, 50, 2); const now = spot(p); near((now.x - was.x) * 500, 100, 0.5); near((was.y - now.y) * 400, 50, 0.5);
  for (let i = 0; i < 30; i++) drag(900, 0, 2); assert.ok(view.target.distanceTo(p) <= 45.001);
});
test('turning centring back on glides the head to the middle and keeps the angle', () => {
  const { view, drag, settle } = make(new THREE.Vector3(5, 5, 5)); view.centred = false; drag(200, 0, 2); const yaw = view.yaw; view.centred = true; settle(); near(view.target.x, 0); near(view.target.y, -7); near(view.yaw, yaw);
});
test('cube directions, and the short way round', () => {
  near(anglesFrom(0, 0, 1).yaw, 0); near(anglesFrom(1, 0, 0).yaw, Math.PI / 2); assert.ok(anglesFrom(0, 1, 0).pitch < Math.PI / 2); near(anglesFrom(1, 1, 1).yaw, Math.PI / 4); near(shortWay(3, -3), 2 * Math.PI - 3);
  const { view, settle } = make(); view.lookFrom(0, 0, -1); settle(); near(Math.abs(view.yaw), Math.PI); near(view.pitch, 0);
});
test('fit shows every point', () => {
  const { view, settle, spot } = make(), pts = [new THREE.Vector3(12, 14, 0), new THREE.Vector3(-12, 10, 4), new THREE.Vector3(3, -45, 2)]; for (const c of [true, false]) { view.centred = c; view.fit(pts); settle(); for (const p of pts) { const s = spot(p); assert.ok(Math.abs(s.x) < 1 && Math.abs(s.y) < 1, `${c}: ${s.x}, ${s.y}`); } }
});
