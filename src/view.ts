// Camera controls in the spirit of Fusion 360: turn around the point you grab, slide, zoom to the cursor, and a clickable cube.
// "Centred" keeps the head in the middle of the picture. Turned off, the view can go anywhere.
import * as THREE from 'three';

export type Mode = 'turn' | 'pan' | 'zoom' | null;
type Point = { x: number; y: number };
export interface Pose { yaw: number; pitch: number; dist: number; x: number; y: number; z: number }

const STEEP = Math.PI / 2 - 0.002, NEAR = 14, FAR = 230, ROAM = 45; // cm; ROAM stops the head getting lost off screen
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
const calm = matchMedia('(prefers-reduced-motion: reduce)');
/** The nearest way round from one angle to another. */
export const shortWay = (from: number, to: number) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from));
/** Unit vector from the head towards the camera. */
export const facing = (yaw: number, pitch: number) => new THREE.Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
/** The camera angles that look at the head from direction (x, y, z). */
export const anglesFrom = (x: number, y: number, z: number) => ({ yaw: Math.atan2(x, z), pitch: clamp(Math.atan2(y, Math.hypot(x, z)), -STEEP, STEEP) });

export class View {
  readonly target = new THREE.Vector3();
  yaw = 0; pitch = 0; dist = 100;
  /** What the left button or one finger does. Null leaves it to the hair tools. */
  mode: Mode = 'turn';
  /** Called whenever the person moves the view by hand. */
  onUse: () => void = () => {};
  private locked = true;
  private fingers = new Map<number, Point>(); private doing: Mode = null;
  private pivot = new THREE.Vector3(); private hasPivot = false;
  private spin = { yaw: 0, pitch: 0 }; private pull = 0; private pullAt = new THREE.Vector3(); // movement still to be eased in
  private trip: { from: Pose; to: Pose; t: number } | null = null;

  readonly camera: THREE.PerspectiveCamera; private el: HTMLElement; private home: Pose; private pick: (e: Point) => THREE.Vector3 | null; private marker: HTMLElement;

  /** `pick` finds the hair or skin under a screen point, and `marker` is the dot shown on the grabbed point. */
  constructor(camera: THREE.PerspectiveCamera, el: HTMLElement, home: Pose, pick: (e: Point) => THREE.Vector3 | null, marker: HTMLElement) {
    this.camera = camera; this.el = el; this.home = home; this.pick = pick; this.marker = marker; this.set(home);
    el.addEventListener('pointerdown', (e) => this.down(e)); el.addEventListener('pointermove', (e) => this.move(e));
    for (const end of ['pointerup', 'pointercancel', 'lostpointercapture'] as const) el.addEventListener(end, (e) => { this.fingers.delete(e.pointerId); if (!this.fingers.size) { this.doing = null; this.marker.hidden = true; } });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
    el.addEventListener('auxclick', (e) => e.preventDefault());
    el.addEventListener('wheel', (e) => { e.preventDefault(); this.onUse(); this.zoom(clamp(e.deltaY * (e.deltaMode ? 33 : 1) * (e.ctrlKey ? 0.01 : 0.0013), -0.4, 0.4), { x: e.clientX, y: e.clientY }); }, { passive: false });
    el.addEventListener('dblclick', (e) => { const p = !this.locked && this.mode === 'turn' && this.pick({ x: e.clientX, y: e.clientY }); if (p) this.go({ x: p.x, y: p.y, z: p.z }); });
    el.addEventListener('keydown', (e) => this.key(e));
  }

  get centred() { return this.locked; }
  set centred(on: boolean) { this.locked = on; this.hasPivot = false; if (on) this.go({ x: this.home.x, y: this.home.y, z: this.home.z }); }
  get pose(): Pose { return { yaw: this.yaw, pitch: this.pitch, dist: this.dist, x: this.target.x, y: this.target.y, z: this.target.z }; }
  set(p: Pose) { this.yaw = p.yaw; this.pitch = p.pitch; this.dist = p.dist; this.target.set(p.x, p.y, p.z); this.place(); }
  goHome() { this.go(this.home); }

  /** Glide to a new view. Anything left out stays as it is. */
  go(to: Partial<Pose>) {
    this.rest(); const from = this.pose, end = { ...from, ...to }; end.yaw = shortWay(from.yaw, end.yaw);
    if (calm.matches) this.set(end); else this.trip = { from, to: end, t: 0 };
  }
  /** Look at the head from direction (x, y, z), as the cube does. */
  lookFrom(x: number, y: number, z: number) { this.go(this.locked ? { ...anglesFrom(x, y, z), x: this.home.x, y: this.home.y, z: this.home.z } : anglesFrom(x, y, z)); }
  /** Fill the picture with these points, keeping the current angle. */
  fit(points: Iterable<THREE.Vector3>, margin = 1.3) {
    const end = this.trip?.to ?? this.pose, out = facing(end.yaw, end.pitch), right = new THREE.Vector3(Math.cos(end.yaw), 0, -Math.sin(end.yaw)), up = out.clone().cross(right);
    const box = { l: Infinity, r: -Infinity, d: Infinity, u: -Infinity, n: -Infinity }, o = new THREE.Vector3(this.home.x, this.home.y, this.home.z), v = new THREE.Vector3();
    for (const p of points) { v.copy(p).sub(o); const a = v.dot(right), b = v.dot(up); box.l = Math.min(box.l, a); box.r = Math.max(box.r, a); box.d = Math.min(box.d, b); box.u = Math.max(box.u, b); box.n = Math.max(box.n, v.dot(out)); }
    if (!Number.isFinite(box.l)) return this.goHome();
    const a = this.locked ? 0 : (box.l + box.r) / 2, b = this.locked ? 0 : (box.d + box.u) / 2, t = o.addScaledVector(right, a).addScaledVector(up, b);
    const wide = Math.max(box.r - a, a - box.l), tall = Math.max(box.u - b, b - box.d), slope = Math.tan((this.camera.fov * Math.PI) / 360);
    this.go({ yaw: end.yaw, pitch: end.pitch, x: t.x, y: t.y, z: t.z, dist: clamp(Math.max(tall / slope, wide / (slope * this.camera.aspect)) * margin + box.n * 0.5, NEAR, FAR) });
  }

  /** Turn by these angles, around the grabbed point when the view is free. */
  turn(yaw: number, pitch: number, grabbed = true) { this.trip = null; if (!grabbed) this.hasPivot = false; this.spin.yaw += yaw; this.spin.pitch += pitch; }
  pan(dx: number, dy: number) {
    if (this.locked) return; this.trip = null;
    const s = (2 * Math.tan((this.camera.fov * Math.PI) / 360) * this.depth()) / this.el.clientHeight, e = this.camera.matrixWorld.elements;
    this.target.x -= (e[0] * dx - e[4] * dy) * s; this.target.y -= (e[1] * dx - e[5] * dy) * s; this.target.z -= (e[2] * dx - e[6] * dy) * s; this.keepNear(); this.place();
  }
  zoom(by: number, at?: Point) { this.trip = null; this.pull += by; this.pullAt.copy(at && !this.locked ? this.under(at) : this.target); }

  /** Ease in what is left of each movement. Call once a frame; returns true while the view is moving. */
  update(dt: number): boolean {
    if (this.trip) {
      const { from, to } = this.trip, t = (this.trip.t = Math.min(1, this.trip.t + dt / 0.45)), k = 1 - (1 - t) ** 3, mix = (key: keyof Pose) => from[key] + (to[key] - from[key]) * k;
      this.set({ yaw: mix('yaw'), pitch: mix('pitch'), dist: mix('dist'), x: mix('x'), y: mix('y'), z: mix('z') }); if (t === 1) this.trip = null; return true;
    }
    const k = calm.matches ? 1 : 1 - Math.exp(-dt * 16), moving = Math.abs(this.spin.yaw) + Math.abs(this.spin.pitch) + Math.abs(this.pull) > 1e-5; if (!moving) return false;
    const yaw = this.spin.yaw * k, pitch = this.spin.pitch * k, pull = this.pull * k; this.spin.yaw -= yaw; this.spin.pitch -= pitch; this.pull -= pull;
    if (yaw || pitch) {
      const free = !this.locked && this.hasPivot, seen = free ? this.pivot.clone().sub(this.camera.position).applyQuaternion(this.camera.quaternion.clone().invert()) : null;
      this.yaw += yaw; this.pitch = clamp(this.pitch + pitch, -STEEP, STEEP); this.place();
      if (seen) { // put the grabbed point back exactly where it was on screen
        const drift = this.pivot.clone().sub(seen.applyQuaternion(this.camera.quaternion).add(this.camera.position)); this.target.add(drift); this.keepNear(); this.place();
      }
    }
    if (pull) { const was = this.dist; this.dist = clamp(was * Math.exp(pull), NEAR, FAR); if (!this.locked) { this.target.sub(this.pullAt).multiplyScalar(this.dist / was).add(this.pullAt); this.keepNear(); } this.place(); }
    if (!this.marker.hidden) this.showPivot(); return true;
  }

  private place() { this.camera.position.copy(facing(this.yaw, this.pitch)).multiplyScalar(this.dist).add(this.target); this.camera.up.set(0, 1, 0); this.camera.lookAt(this.target); this.camera.updateMatrixWorld(); }
  private keepNear() { const o = new THREE.Vector3(this.home.x, this.home.y, this.home.z); this.target.sub(o).clampLength(0, ROAM).add(o); }
  private rest() { this.spin.yaw = this.spin.pitch = this.pull = 0; }
  private depth() { return this.hasPivot ? Math.max(5, this.pivot.clone().sub(this.camera.position).dot(facing(this.yaw, this.pitch).negate())) : this.dist; }
  /** The point under the cursor: on the hair or head, or level with the target when over empty space. */
  private under(e: Point) {
    const hit = this.pick(e); if (hit) return hit;
    const r = this.el.getBoundingClientRect(), p = new THREE.Vector3(((e.x - r.left) / r.width) * 2 - 1, 1 - ((e.y - r.top) / r.height) * 2, 0.5).unproject(this.camera).sub(this.camera.position).normalize();
    return p.multiplyScalar(this.dist / p.dot(facing(this.yaw, this.pitch).negate())).add(this.camera.position);
  }
  private showPivot() { const p = this.pivot.clone().project(this.camera); this.marker.style.left = `${(p.x + 1) * 50}%`; this.marker.style.top = `${(1 - p.y) * 50}%`; }

  private down(e: PointerEvent) {
    this.fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); const second = this.fingers.size === 2, slide: Mode = this.locked ? 'turn' : 'pan';
    this.doing = second ? null : e.button === 1 ? (e.shiftKey ? 'turn' : slide) : e.button === 2 ? (this.mode ? slide : 'turn') : e.shiftKey && this.mode === 'turn' ? slide : this.mode;
    if (!this.doing && !second) return; if (e.button === 1) e.preventDefault();
    this.el.setPointerCapture(e.pointerId); this.rest(); this.trip = null; this.onUse();
    const hit = this.locked ? null : this.pick({ x: e.clientX, y: e.clientY }); this.hasPivot = !!hit; if (hit) this.pivot.copy(hit);
    this.marker.hidden = !hit || this.doing !== 'turn'; if (hit) this.showPivot();
  }
  private move(e: PointerEvent) {
    const was = this.fingers.get(e.pointerId); if (!was) return; const now = { x: e.clientX, y: e.clientY }, dx = now.x - was.x, dy = now.y - was.y;
    if (this.fingers.size === 2) { // pinch to zoom, two fingers to slide
      const other = [...this.fingers].find(([id]) => id !== e.pointerId)![1], gap = (p: Point) => Math.max(20, Math.hypot(p.x - other.x, p.y - other.y));
      this.zoom(Math.log(gap(was) / gap(now)), { x: (now.x + other.x) / 2, y: (now.y + other.y) / 2 }); this.pan(dx / 2, dy / 2);
    } else if (this.doing === 'turn') { const s = (2 * Math.PI) / Math.max(420, this.el.clientHeight); this.turn(-dx * s, dy * s); }
    else if (this.doing === 'pan') this.pan(dx, dy);
    else if (this.doing === 'zoom') this.zoom(dy * 0.006);
    this.fingers.set(e.pointerId, now);
  }
  private key(e: KeyboardEvent) {
    const a = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] }[e.key], z = { '+': -0.15, '=': -0.15, '-': 0.15, _: 0.15 }[e.key];
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (a) { this.hasPivot = false; if (e.shiftKey) this.pan(-a[0] * 24, a[1] * 24); else this.turn(a[0] * 0.2, a[1] * 0.2); } else if (z) this.zoom(z); else if (e.key === 'Home') this.goHome(); else return;
    e.preventDefault(); this.onUse();
  }
}

// ---- The cube ----
type V = [number, number, number];
/** Each side: name, the way it faces, which way is right and down on it, and how CSS turns it into place. Left and right are the wearer's own. */
const SIDES: [string, V, V, V, string][] = [
  ['Front', [0, 0, 1], [1, 0, 0], [0, -1, 0], ''], ['Left', [1, 0, 0], [0, 0, -1], [0, -1, 0], 'rotateY(90deg)'],
  ['Back', [0, 0, -1], [-1, 0, 0], [0, -1, 0], 'rotateY(180deg)'], ['Right', [-1, 0, 0], [0, 0, 1], [0, -1, 0], 'rotateY(-90deg)'],
  ['Top', [0, 1, 0], [1, 0, 0], [0, 0, 1], 'rotateX(90deg)'], ['Under', [0, -1, 0], [1, 0, 0], [0, 0, -1], 'rotateX(-90deg)'],
];
/** Build the cube in `box`. Sides, edges and corners can be clicked, and dragging it turns the head. Returns a function that turns it to match the camera. */
export function viewCube(box: HTMLElement, view: View): () => void {
  const cube = document.createElement('div'); cube.className = 'cube'; box.append(cube); const spots: HTMLElement[] = [], sides: [HTMLElement, string][] = [];
  for (const [name, n, right, down, turn] of SIDES) {
    const side = document.createElement('div'); side.className = 'side'; sides.push([side, `${turn} translateZ(calc(var(--cube) / 2))`]);
    for (const v of [-1, 0, 1]) for (const u of [-1, 0, 1]) {
      const middle = !u && !v, d = n.map((k, i) => k + right[i] * u + down[i] * v), b = document.createElement(middle ? 'button' : 'span');
      if (middle) { b.textContent = name; b.setAttribute('aria-label', `View from ${name === 'Top' ? 'above' : name === 'Under' ? 'below' : `the ${name.toLowerCase()}`}`); } b.dataset.d = d.join(); spots.push(b); side.append(b);
    }
    cube.append(side);
  }
  let from: Point | null = null, moved = false; const go = (e: Element | null) => { const d = (e as HTMLElement | null)?.dataset?.d?.split(',').map(Number); if (d) { view.lookFrom(d[0], d[1], d[2]); view.onUse(); } };
  const light = (d?: string) => { for (const s of spots) s.classList.toggle('lit', !!d && s.dataset.d === d); };
  box.addEventListener('pointerdown', (e) => { from = { x: e.clientX, y: e.clientY }; moved = false; });
  box.addEventListener('pointermove', (e) => {
    if (!from) return light((e.target as HTMLElement).dataset?.d); const dx = e.clientX - from.x, dy = e.clientY - from.y;
    if (!moved && Math.hypot(dx, dy) < 5) return; if (!moved) { moved = true; box.setPointerCapture(e.pointerId); light(); view.onUse(); } view.turn(-dx * 0.014, dy * 0.014, false); from = { x: e.clientX, y: e.clientY };
  });
  box.addEventListener('pointerup', () => { from = null; }); box.addEventListener('pointercancel', () => { from = null; }); box.addEventListener('pointerleave', () => light());
  box.addEventListener('click', (e) => { if (!moved || !e.detail) go(e.target as Element); moved = false; });
  let shown = ''; return () => { const t = `rotateX(${(-view.pitch * 57.29578).toFixed(1)}deg) rotateY(${(-view.yaw * 57.29578).toFixed(1)}deg)`; if (t === shown) return; shown = t;
    for (const [side, own] of sides) side.style.transform = `${t} ${own}`; }; // turn each side, not the cube: browsers ignore clicks inside a parent seen exactly edge-on
}
