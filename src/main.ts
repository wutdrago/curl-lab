import * as THREE from 'three';
import { View, viewCube, type Mode, type Pose } from './view.ts';
import { HAIRS_NAMED, LOOKS, SHIRTS, SKINS, curlDrawing } from './looks.ts';
import { Head } from './head.ts';
import { Locks, type V3 } from './locks.ts';
import { HAIRS, LIGHT, Strands } from './strands.ts';
import { FaceHair } from './face-hair.ts';
import { EVIDENCE } from './evidence.ts';
import { ROOMS, RoomLight, toHex, toLinear, type RGB, type Room } from './light.ts';
import { COWLICKS, PARTS, REGIONS, ZONES, partFor, zoneAt, type Cowlick, type Part, type Zone, type Zones } from './parting.ts';
import { CUTS, GROWTH, describe } from './cuts.ts';
import { CURL_TYPES, DRY_METHODS, IRON_SPEED, MARKS, NIGHTS, STYLES, fluff, grams, isBound, isPuff, lengthToShow, mist, sleep, type Mark, type Night, applyCream, applyGel, buildProfile, dryStep, dryingMinutes, freshHair, gelLifeHours, heatStep, ironPass, isDry, matchRest, mean, passDuration, scrunch, waterContent, takeDown, towel, wash, type DryKey, type Look, type Profile, type Size, type Style } from './hair-model.ts';

const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;
const num = (id: string) => +$(id).value;
const seeded = (s: number) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const fail = (why: string) => { $('status').textContent = why; $('status').style.display = 'block'; };
function makeRenderer() { try { return new THREE.WebGLRenderer({ canvas: $<HTMLCanvasElement>('view'), antialias: true }); } catch (e) { fail('This browser could not start 3D graphics. Try turning on hardware acceleration, or use another browser.'); throw e; } }
const renderer = makeRenderer();
renderer.setPixelRatio(Math.min(matchMedia('(pointer: coarse)').matches ? 1.5 : 2, devicePixelRatio));
const scene = new THREE.Scene(); scene.background = new THREE.Color('#f0cf9a');
const camera = new THREE.PerspectiveCamera(28, 1, 1, 400);
const HOME: Pose = { yaw: 0.31, pitch: 0.09, dist: 112, x: 0, y: -7, z: 0 };
const key = new THREE.DirectionalLight('#fff1e2', 2.5); key.position.set(55, 75, 75);
const rim = new THREE.DirectionalLight('#dfe7f5', 1.1); rim.position.set(-80, 50, -55);
const sky = new THREE.HemisphereLight('#ffffff', '#8b7a6d', 1.2); scene.add(sky, key, rim);
const LIGHTS: Record<string, { name: string; back: string; key: string; power: number; sky: string; fill: number; hair: string }> = {
  studio: { name: 'Studio', back: '#f0cf9a', key: '#fff1e2', power: 2.5, sky: '#ffffff', fill: 1.2, hair: '#ffffff' },
  sun: { name: 'Bright sun', back: '#c3d5e2', key: '#fff3d6', power: 4, sky: '#dcecff', fill: 1.5, hair: '#ffffff' },
  shade: { name: 'Open shade', back: '#c9cfd2', key: '#e6eefb', power: 1.4, sky: '#eaf2ff', fill: 1.7, hair: '#dfe8f5' },
  evening: { name: 'Low evening sun', back: '#7b6555', key: '#ffcf9f', power: 2.3, sky: '#cdb4a2', fill: 1, hair: '#f2cfae' },
};

const rand = seeded(7), [head, light] = await Promise.all([Head.load(), RoomLight.load()]).catch((e) => { fail('Some files did not load. Check that the app’s files are complete, then reload.'); throw e; });
/** Rooms where skin and shirts use measured light. Brightness and wall shade are chosen by eye; walls are grey so they do not sway how colours look. */
const ROOM_LOOK: Record<Room, { name: string; key: number; fill: number; wall: number; hair: number }> = { window: { name: 'Morning window', key: 2.4, fill: 1.25, wall: 0.62, hair: 1 }, tubes: { name: 'Office tubes', key: 1.7, fill: 1.75, wall: 0.55, hair: 0.97 }, lamp: { name: 'Warm lamp', key: 2.2, fill: 0.85, wall: 0.24, hair: 0.9 } };
const locks = new Locks(head, head.scatter(680, 0.05, rand), rand);
const strands = new Strands(head, locks, head.sprinkle(23000, rand), head.sprinkle(1150, rand), rand);
const brows = new FaceHair(), pivot = new THREE.Group();
const band = new THREE.Mesh(new THREE.TorusGeometry(1.25, 0.32, 12, 40), new THREE.MeshStandardMaterial({ color: '#1c1a1e', roughness: 0.7 })); band.visible = false;
pivot.add(head.group, strands.mesh, brows.mesh, band); scene.add(pivot);
const ray = new THREE.Raycaster();
/** A ray from the eye through a point on screen. */
function aim(p: { x: number; y: number }): { from: V3; dir: V3 } {
  const r = renderer.domElement.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2(((p.x - r.left) / r.width) * 2 - 1, 1 - ((p.y - r.top) / r.height) * 2), camera);
  return { from: ray.ray.origin.clone(), dir: ray.ray.direction.clone() };
}
/** The nearest hair or skin under a point on screen. */
function under(p: { x: number; y: number }): THREE.Vector3 | null {
  const { from, dir } = aim(p), hair = locks.touch(from, dir, 0.7)?.depth ?? Infinity, skin = ray.intersectObject(head.group, true)[0]?.distance ?? Infinity, t = Math.min(hair, skin);
  return Number.isFinite(t) ? new THREE.Vector3(from.x + dir.x * t, from.y + dir.y * t, from.z + dir.z * t) : null;
}
const view = new View(camera, renderer.domElement, HOME, under, $('pivot')), turnCube = viewCube($('cube'), view);

let type = CURL_TYPES.find((t) => t.name === '3B')!, state = freshHair(), profile: Profile, worn: Style = 'loose', mix: (string | null)[] = REGIONS.map(() => null), quality = matchMedia('(pointer: coarse)').matches ? 0.45 : 1, clock = 0; // start light on phones
type Job = { kind: 'iron'; t: number } | { kind: 'cool'; t: number } | { kind: 'dry'; method: DryKey; total: number; t: number };
let job: Job | null = null, finish: (() => void) | null = null;

const pct = (x: number) => `${Math.round(x * 100)}%`;
const lossText = (x: number) => (x < 0.01 ? 'under 1%' : pct(x));
const time = (m: number) => !Number.isFinite(m) ? 'over 2 days' : m < 60 ? `${Math.max(1, Math.round(m))} min` : `${Math.floor(m / 60)} h ${String(Math.round((m % 60) / 5) * 5 % 60).padStart(2, '0')}`;
const clump = () => num('clump') / 100, size = () => $<HTMLSelectElement>('size').value as Size;
const harsh = () => $<HTMLSelectElement>('study').value === 'harsh', lossShown = () => (harsh() ? state.lossHigh : state.loss);
const joined = () => !isBound(worn) ? Math.max(clump(), profile?.clump[16] ?? 0) : 1.4; // braids hold water longer. ESTIMATED

// ---- Lengths: zones x hand trimming + growth ----
const ZONE_KEYS = Object.keys(ZONES) as Zone[];
let zones: Zones = { ...CUTS.one.zones }, trims = new Float32Array(locks.count).fill(1), near: Zones[] = [], hairCm = 28;
const speed = () => Math.max(0, GROWTH[$<HTMLSelectElement>('rate').value as keyof typeof GROWTH].cm - num('dust') / 3); // cm a month after trims
const grown = () => num('months') * speed();
/** Share of new growth a lock keeps. With the sides tapered, the barber takes it back off there. */
const kept = (g: number) => $<HTMLSelectElement>('upkeep').value === 'taper' ? Math.max(0.04, 1 - near[g].sides * 0.88 - near[g].nape - near[g].burns - near[g].back * 0.35) : 1;
const share = (g: number) => ZONE_KEYS.reduce((t, k) => t + near[g][k] * zones[k], 0) * num('length');
const lengths = () => Float32Array.from({ length: locks.count }, (_, g) => Math.min(100, Math.max(0.15, share(g) * trims[g] + grown() * kept(g)) + (STYLES[worn].extend ? num('added') : 0)));
/** Record a new length for one lock as a change to its share of the cut, so later growth still adds on top. */
const setLength = (g: number, cm: number) => { trims[g] = (cm - grown() * kept(g)) / Math.max(0.05, share(g)); };

function refresh() {
  const cm = lengths(); let L = 0; for (let g = 0; g < locks.live; g++) if (!locks.off[g]) L = Math.max(L, cm[g]); hairCm = L = Math.max(0.3, L);
  const rh = num('rh'), base = num('length');
  const look: Look = { type, lengthCm: L, rh, hoursOut: num('hours'), clump: clump(), diameterUm: num('thick'), style: worn, size: size(), harsh: harsh() };
  const mine = Math.min(num('mine'), base); if (mine > 0) look.rest = matchRest({ ...look, lengthCm: base }, mine);
  profile = buildProfile(look, state);
  // Other regions use their own pattern; a personal measurement only applies to the main one.
  const all = mix.map((name) => !name || name === type.name ? profile : buildProfile({ ...look, type: CURL_TYPES.find((t) => t.name === name)!, rest: undefined }, state));
  locks.setProfiles(all, L, cm); locks.wind = num('wind') / 100;
  save();
  strands.setProfiles(all, L, STYLES[worn].tresses, { temp: state.temp, loss: lossShown() }, num('thick'), num('density') / 100, 1.5e6 * quality);
  let lo = 1e9, hi = 0, short = 1e9, s0 = 1, s1 = 0;
  for (let g = 0; g < locks.live; g++) if (!locks.off[g]) { const v = locks.rows || locks.band || worn === 'knots' ? profile.visibleCm * locks.frac[g] : locks.reach(g), t = locks.frac[g] * L, s = 1 - v / t; lo = Math.min(lo, v); hi = Math.max(hi, v); short = Math.min(short, t); s0 = Math.min(s0, s); s1 = Math.max(s1, s); }
  const cmText = (a: number, b: number) => b - a > 0.6 ? `${a < 1 ? a.toFixed(1) : a.toFixed(0)} to ${b.toFixed(0)} cm` : `${b.toFixed(1)} cm`;
  const iron = num('iron'), h = num('hours'), wet = mean(state.wet);
  const text: Record<string, string> = {
    'o-length': `${base} cm / ${(base / 2.54).toFixed(base < 5 ? 1 : 0)} in`, 'o-nape': pct(num('nape') / 100), 'o-burns': pct(num('burns') / 100), 'o-ball': `${(num('ball') * 2).toFixed(0)} cm across`, 'o-edges': pct(num('edges') / 100), 'o-crown': pct(num('crown') / 100), 'o-grey': pct(num('grey') / 100), 'o-added': num('added') ? `${num('added')} cm` : 'none', 'o-dust': num('dust') ? `${num('dust')} cm` : 'nothing',
    'o-months': num('months') ? `${num('months')} months, +${grown().toFixed(0)} cm` : 'not yet', 'o-clump': pct(clump()), 'o-density': pct(num('density') / 100), 'o-rh': `${rh}%`, 'o-hours': h ? `${h} h` : 'just now',
    'o-wind': num('wind') ? pct(num('wind') / 100) : 'still', 'o-iron': `${iron}°C / ${Math.round(iron * 1.8 + 32)}°F`, 'o-amount': pct(num('amount') / 100),
    'r-true': cmText(short, L), 'r-vis': cmText(lo, hi), 'r-shr': s1 - s0 > 0.03 ? `${pct(s0)} to ${pct(s1)}` : pct(s1),
    'r-gel': state.gel ? pct(state.gel * Math.exp(-num('hours') / gelLifeHours(rh))) : 'none', 'r-wat': `${profile.water.toFixed(0)}%`, 'r-set': pct(profile.styled), 'r-los': mean(state.lossHigh) < 5e-4 ? 'none' : `${lossText(mean(state.loss))} to ${lossText(mean(state.lossHigh))}`,
  };
  for (const k of ZONE_KEYS) { // the real average there now, after any trimming and growth
    let t = 0, n = 0; for (let g = 0; g < locks.count; g++) if (!locks.off[g] && near[g][k] > 0.5) { t += cm[g]; n++; } text[`o-z-${k}`] = n ? `${(t / n).toFixed(1)} cm` : 'no hair here';
  }
  for (const [id, t] of Object.entries(text)) $(id).textContent = t;
  $('r-bar').querySelector('i')!.style.width = pct(Math.min(1, hi / L)); sync();
  if (!job) for (const k of Object.keys(DRY_METHODS) as DryKey[]) {
    const b = $<HTMLButtonElement>(`d-${k}`), t = wet > 0.5 ? dryingMinutes(state, DRY_METHODS[k], rh, L, joined()) : 0;
    b.disabled = !t || !Number.isFinite(t) || (k === 'blow' && isBound(worn)); $(`t-${k}`).textContent = t ? time(t) : 'already dry';
  }
  if (!job) { for (const id of ['pass', 'pass50']) $<HTMLButtonElement>(id).disabled = worn !== 'loose'; $<HTMLButtonElement>('scrunch').disabled = !state.crunch || wet > 8; $<HTMLButtonElement>('gel').disabled = $<HTMLButtonElement>('cream').disabled = isBound(worn); }
  $('size-row').hidden = !isBound(worn); $('added-row').hidden = !STYLES[worn].extend; $('hair2-row').hidden = num('pattern') === 0; $('loss-why').hidden = mean(state.lossHigh) < 5e-4;
  styleNote(); planner(look, base);
  const note = wet > 8 && iron > 100 ? `Hair is still wet. Ironing now would boil the water inside it, which damages hair far faster. Dry it first.`
    : iron >= 215 ? 'Even the gentler study found lasting curl loss at 220°C.' : '';
  $('note').hidden = !note; $('note').textContent = note;
}
/** What to know about the current style: reach, weight and strain on the hairline. */
function styleNote() {
  const st = STYLES[worn], out: string[] = [];
  if (isPuff(worn)) out.push(locks.reaches > 0.97 ? 'All of your hair reaches the band.' : `About ${pct(locks.reaches)} of your hair is long enough to reach the band.`);
  if (st.extend && num('added')) out.push(`The added hair weighs roughly ${Math.round(grams(90000, num('added'), num('thick')) / 10) * 10} g (estimate), all carried by your roots.`);
  if (worn === 'braids' || worn === 'cornrows') out.push('Dermatologists advise wearing braids no longer than 6 to 8 weeks and keeping them loose at the hairline.');
  if (st.heavy) out.push('If your scalp hurts, it is too tight.'); if (worn === 'locs') out.push('Shown as mature locs. They are not meant to be taken out, so switching back is only for comparing.');
  if (isBound(worn) && $('part').value === 'out') out.push('“Picked out” only works on loose hair, so this style falls from a middle part.');
  $('style-note').textContent = out.join(' ');
}
const span = (m: number) => m <= 0.5 ? 'already there' : m < 24 ? `${Math.round(m)} months` : `${(m / 12).toFixed(m < 60 ? 1 : 0)} years`;
/** How long until hair reaches a mark, stretched and as it looks when dry. */
let planKey = '';
function planner(look: Look, base: number) {
  if ($('panels').dataset.on !== 'Grow') return;
  const mark = $<HTMLSelectElement>('goal').value as Mark, [name, need] = MARKS[mark], now = base + grown(), v = speed(), k = [mark, now, v, look.type.name, look.clump, look.rh, look.diameterUm, look.rest].join(); if (k === planKey) return; planKey = k;
  const show = lengthToShow({ ...look, hoursOut: 0, harsh: false }, freshHair(), need), row = (title: string, cm: number) => {
    const gap = cm - now, p = document.createElement('p'), b = document.createElement('b');
    b.textContent = !Number.isFinite(cm) ? 'Not without stretching it' : gap <= 0 ? 'Already there' : v < 0.02 ? 'Never at this rate of trimming' : `About ${span(gap / v)}`;
    p.append(title, b, Number.isFinite(cm) ? `Needs ${cm.toFixed(0)} cm of hair from the crown. You have ${now.toFixed(0)} cm.` : '');
    if (Number.isFinite(cm) && gap > 0 && v >= 0.02) { const cut = num('dust') / 3, quick = gap / Math.max(0.02, 1.15 - cut), slow = gap / Math.max(0.02, 0.5 - cut); p.append(` Growth varies: anywhere from ${span(quick)} to ${slow > 360 ? 'never' : span(slow)}.`); }
    if (cm > 90 && Number.isFinite(cm)) p.append(' Many people’s hair sheds before it gets this long.'); return p;
  };
  $('goal-out').replaceChildren(row(`${name} length when stretched`, need), row(`${name} length when dry and loose`, show));
}
/** A short message over the picture, with a bar when something is under way. */
let quiet = 0;
function say(what: string, share?: number, seconds = 2.6) {
  clearTimeout(quiet); const el = $('now'), bar = el.querySelector('i')!; el.hidden = false; el.querySelector('span')!.textContent = what; bar.hidden = share === undefined; bar.querySelector('b')!.style.width = pct(share ?? 0);
  if (share === undefined) quiet = window.setTimeout(() => { el.hidden = true; }, seconds * 1000);
}
const log = (what: string, minutes = 0) => { clock += minutes; queueMicrotask(() => { $('total').textContent = clock ? `Drying and waiting so far: about ${time(clock)}. Washing, detangling and styling take extra.` : ''; }); const li = document.createElement('li'); li.textContent = minutes ? `${what}, about ${time(minutes)}` : what; const box = $('log'); box.append(li); box.scrollTop = box.scrollHeight; say(what); }; // scroll only this list: scrollIntoView would drag the whole panel down with it
/** The Monk tones are flat paint colours, which look grey once lit. Give those ten the red of living skin at the same brightness. Ratios chosen by eye: real faces match the result for tones 6 to 10, and none is close to tones 1 to 5. */
function living(hex: string): THREE.Color {
  const c = new THREE.Color(hex); if (!SKINS.includes(hex)) return c; const light = (k: THREE.Color) => 0.2126 * k.r + 0.7152 * k.g + 0.0722 * k.b, was = light(c), t = THREE.MathUtils.smoothstep(c.r, 0.05, 0.85);
  c.g = Math.min(c.g, c.r / (2.15 - 0.78 * t)); c.b = Math.min(c.b, c.g / (1.6 - 0.12 * t)); const deep = 1 + 1.1 * (1 - THREE.MathUtils.smoothstep(c.r, 0.02, 0.13)); // the grey sheen on skin hides the brown in the deepest tones
  return c.multiplyScalar(Math.min(1.25, was / light(c), 0.92 / c.r) * deep);
}
/** Where the room slider stands, or null under one of the outdoor and studio lights. */
const roomAt = () => ((ROOMS as readonly string[]).includes($('light').value) ? num('room') : null);
/** Paint skin, shirts and lights. In a room, colours are worked out for that light and then divided by the light's own tint, because the 3D light adds the tint back. */
function lightUp(at: number | null, one?: 'a' | 'b') {
  const w = at === null ? [1, 1, 1] : light.white(at), put = (c: THREE.Color, v: ArrayLike<number>) => c.setRGB(v[0] / w[0], v[1] / w[1], v[2] / w[2], THREE.LinearSRGBColorSpace);
  const hex = $('skin').value, own = living(hex).toArray() as RGB, measured = light.skin(SKINS.indexOf(hex), at ?? 0), cloth = (h: string) => (at === null ? toLinear(h) : light.fabric(h, at));
  put(head.skin.color, measured ?? (at === null ? own : light.anySkin(own, at)));
  const worn = one ?? $('wearing').value, A = cloth($('shirt').value), B = cloth($('shirt2').value); put(head.shirt.a.value, worn === 'b' ? B : A); put(head.shirt.b.value, B); head.shirt.split.value = worn === 'both' ? 1 : 0;
  const back = scene.background as THREE.Color, hair = strands.mesh.material.uniforms.uLight.value as THREE.Color;
  if (at === null) { const l = LIGHTS[$('light').value] ?? LIGHTS.studio; hair.set(l.hair); back.set(l.back); key.color.set(l.key); key.intensity = l.power; sky.color.set(l.sky); sky.intensity = l.fill; rim.color.set('#dfe7f5'); return; }
  const i = Math.min(1, Math.floor(at)), [p, q] = [ROOM_LOOK[ROOMS[i]], ROOM_LOOK[ROOMS[i + 1]]], mix = (k: 'key' | 'fill' | 'wall' | 'hair') => p[k] + (q[k] - p[k]) * (at - i);
  const tint = (c: THREE.Color, k = 1) => c.setRGB(w[0] * k, w[1] * k, w[2] * k, THREE.LinearSRGBColorSpace); tint(key.color); tint(sky.color); tint(rim.color); tint(hair, mix('hair')); tint(back, mix('wall')); key.intensity = mix('key'); sky.intensity = mix('fill');
}
function colours() { const c = new THREE.Color($('hair').value); strands.mesh.material.uniforms.uColor.value.copy(c); head.setHairTone(c); brows.setTone(c);
  const u = strands.mesh.material.uniforms, at = roomAt(); u.uColor2.value.set($('hair2').value); u.uPattern.value = num('pattern'); u.uGrey.value = num('grey') / 100; lightUp(at);
  $('o-room').textContent = at === null ? 'move to use' : Number.isInteger(at) ? ROOM_LOOK[ROOMS[at]].name : `between ${ROOM_LOOK[ROOMS[Math.floor(at)]].name.toLowerCase()} and ${ROOM_LOOK[ROOMS[Math.floor(at) + 1]].name.toLowerCase()}`;
  $('hair2-row').hidden = num('pattern') === 0; $('shirt-note').hidden = at === null; save(); }
/** Hair is laid out pointing away from the head, so let it fall before it is seen. Stops early on slow devices, where the rest plays out on screen. */
function settle() { locks.reset(); const t = performance.now(); for (let i = 0; i < 90 && performance.now() - t < 400; i++) locks.step(1 / 60); }
function restyle() {
  const part = partFor($<HTMLSelectElement>('part').value as Part, isBound(worn));
  const count = STYLES[worn].count[size()];
  const edge = { nape: num('nape') / 100, burns: num('burns') / 100 };
  const full = { edges: num('edges') / 100, crown: num('crown') / 100 };
  head.setPart(isPuff(worn) ? 'none' : part, isBound(worn)); head.setEdge(edge, full); locks.refreshRoots(part, $<HTMLSelectElement>('cowlick').value as Cowlick, worn === 'cornrows' ? { rows: count } : worn === 'knots' ? { sections: count, knots: true } : worn === 'puff' ? { gather: [0, 0.9, -0.44] } : worn === 'low' ? { gather: [0, -0.12, -1] } : { sections: count }, edge);
  band.visible = !!locks.band; if (locks.band) { band.position.set(locks.band.x, locks.band.y, locks.band.z); band.lookAt(0, 0, 0); }
  near = Array.from({ length: locks.count }, (_, g) => zoneAt(...locks.root(g)));
  refresh(); if (worn !== 'loose') settle(); strands.refreshRoots(isPuff(worn) ? 'none' : part, edge, full);
}
function wear(next: Style) {
  if (next === worn) return;
  if (worn !== 'loose') { takeDown(state, worn); log(`Take down ${STYLES[worn].name.toLowerCase()}${isDry(state) ? '' : ' while wet'}`); }
  if (next !== 'loose') { state.out = 0; log(STYLES[next].name); }
  worn = next; $<HTMLSelectElement>('style').value = next; $('hours').value = '0'; restyle(); if (next === 'loose') settle();
}
function reshape() { head.setShape($<HTMLSelectElement>('shape').value, num('amount') / 100); brows.rebuild(head, seeded(3)); restyle(); }

// ---- Controls ----
for (const t of CURL_TYPES) {
  const i = CURL_TYPES.indexOf(t), b = document.createElement('button'); if (i % 3 === 0) { const row = document.createElement('span'); row.textContent = ['Wavy', 'Curly', 'Coily'][i / 3]; $('types').append(row); }
  b.innerHTML = curlDrawing(i); b.append(t.name); b.title = `Curls about ${t.diameterMm} mm across (estimate)`; b.onclick = () => { type = t; showType(); refresh(); }; $('types').append(b);
}
function showType() { for (const o of $('types').querySelectorAll('button')) o.setAttribute('aria-pressed', String(o.textContent === type.name)); }
showType();
const NAMES: Record<string, string> = { invertedtriangular: 'Inverted triangle', triangular: 'Triangle' };
for (const s of head.shapes) $('shape').append(new Option(NAMES[s] ?? s[0].toUpperCase() + s.slice(1), s));
for (const [v, n] of Object.entries(PARTS)) $('part').append(new Option(n, v));
for (const [v, n] of Object.entries(COWLICKS)) $('cowlick').append(new Option(n, v));
for (const [v, s] of Object.entries(STYLES)) $('style').append(new Option(s.name, v));
REGIONS.forEach((name, r) => {
  const label = document.createElement('label'), pick = document.createElement('select'); label.append(name, ' ', pick); pick.append(new Option('Same as main', '')); for (const t of CURL_TYPES) pick.append(new Option(t.name));
  pick.onchange = () => { mix[r] = pick.value || null; refresh(); }; $('regions').append(label);
});
for (const k of Object.keys(DRY_METHODS) as DryKey[]) {
  const b = document.createElement('button'); b.id = `d-${k}`; b.innerHTML = `${DRY_METHODS[k].name}<span id="t-${k}"></span>`; b.onclick = () => void dry(k); $('dry').append(b);
}
for (const e of EVIDENCE) {
  const dt = document.createElement('dt'), dd = document.createElement('dd'), tag = document.createElement('em');
  tag.className = e.kind; tag.textContent = { measured: 'Measured', adapted: 'Adapted', estimate: 'Caution: estimate' }[e.kind]; dt.append(e.what, ' ', tag); dd.append(e.says, ' ');
  if (e.url) { const a = document.createElement('a'); a.href = e.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = e.from; dd.append(a); } else dd.append(`(${e.from})`);
  $('evidence').querySelector('dl')!.append(dt, dd);
}
for (const id of ['length', 'density', 'clump', 'rh', 'hours', 'wind', 'iron', 'thick', 'mine', 'study', 'added', 'upkeep', 'dust', 'goal']) $(id).oninput = refresh;
$('style').onchange = () => wear($<HTMLSelectElement>('style').value as Style); $('size').onchange = restyle;
$('photo').onchange = () => { const f = $('photo').files?.[0], img = $('ref').querySelector('img')!; if (!f) return; URL.revokeObjectURL(img.src); img.src = URL.createObjectURL(f); $('ref').hidden = false; };
$('unref').onclick = () => { $('ref').hidden = true; $('photo').value = ''; };
for (const id of ['hair', 'skin', 'hair2', 'pattern', 'grey', 'shirt', 'shirt2', 'wearing']) $(id).oninput = () => { colours(); refresh(); };
$('light').oninput = () => { const i = (ROOMS as readonly string[]).indexOf($('light').value); if (i >= 0) $('room').value = String(i); colours(); refresh(); };
$('room').oninput = () => { $('light').value = ROOMS[Math.round(num('room'))]; colours(); refresh(); };
for (const id of ['part', 'cowlick', 'nape', 'burns', 'edges', 'crown']) $(id).onchange = restyle;
$('shape').onchange = reshape; $('amount').onchange = reshape;

// ---- Routine ----
const LOCKED = ['pass', 'pass50', 'wash', 'towel', 'fresh', 'length', 'months', 'grow-play', 'round', 'cut', 'rh', 'style', 'size', 'sleep', 'mist', 'fluff', 'added', 'timeline', 'cream', 'gel', 'scrunch', 'p-go', 'p-twist', 'p-out', 'browse', 'd-air', 'd-diffuse', 'd-blow'];
let focused: HTMLElement | null = null;
const run = (j: Job) => new Promise<void>((done) => { focused = document.activeElement as HTMLElement; job = j; finish = done; $('hours').value = '0'; for (const id of LOCKED) $<HTMLButtonElement>(id).disabled = true; sync(); });
function stop() { job = null; for (const id of LOCKED) $<HTMLButtonElement>(id).disabled = false; refresh(); if (document.activeElement === document.body) focused?.focus({ preventScroll: true }); const f = finish; finish = null; f?.(); } // disabling a button drops keyboard focus, so give it back
const pause = (s: number) => new Promise((r) => setTimeout(r, s * 1000));
const doWash = () => { wash(state, num('rh')); $('hours').value = '0'; log('Wash'); refresh(); };
const doTowel = () => { towel(state); log('Towel blot'); refresh(); };
const doCream = () => { applyCream(state); log(isDry(state) ? 'Leave-in on dry hair' : 'Leave-in'); refresh(); };
const doGel = () => { applyGel(state); log(isDry(state) ? 'Gel on dry hair, so it spreads unevenly' : 'Gel'); refresh(); };
const doScrunch = () => { scrunch(state); log('Scrunch out the gel cast'); refresh(); };
let wetClump = 0.5;
async function dry(k: DryKey) {
  const total = dryingMinutes(state, DRY_METHODS[k], num('rh'), hairCm, joined());
  if (isDry(state) || !Number.isFinite(total)) return;
  wetClump = joined(); log(DRY_METHODS[k].name, total); await run({ kind: 'dry', method: k, total, t: 0 });
}
async function iron() { log(`Flat iron at ${num('iron')}°C${mean(state.wet) > 8 ? ' while wet' : ''}`); await run({ kind: 'iron', t: 0 }); }
async function play(kind: 'go' | 'twist' | 'out') {
  if (worn !== 'loose') wear('loose');
  $('log').replaceChildren(); clock = 0; for (const id of ['p-go', 'p-twist', 'p-out']) $<HTMLButtonElement>(id).disabled = true;
  doWash(); await pause(1.8); doTowel(); await pause(1); doCream(); await pause(0.7);
  if (kind === 'go') { doGel(); await pause(1); await dry('air'); await pause(1); doScrunch(); }
  if (kind === 'twist') { wear('twists'); await pause(1.2); await dry('air'); await pause(1.2); wear('loose'); }
  if (kind === 'out') { await dry('blow'); await pause(0.8); await iron(); }
}
$('wash').onclick = doWash; $('towel').onclick = doTowel; $('pass').onclick = () => void iron();
$('pass50').onclick = () => { state.wet.fill(0); for (let i = 0; i < 50; i++) ironPass(state, hairCm, num('iron'), waterContent(num('rh'))); state.set.fill(0); state.gel = state.cream = state.crunch = state.out = 0; log(`50 passes at ${num('iron')}°C, then a wash`); refresh(); };
$('fresh').onclick = () => { if (worn !== 'loose') wear('loose'); planKey = ''; state = freshHair(); clock = 0; $('total').textContent = ''; locks.letFall(); $('hours').value = '0'; $('log').replaceChildren(); refresh(); };
$('cream').onclick = doCream; $('gel').onclick = doGel; $('scrunch').onclick = doScrunch;
$('sleep').onclick = () => { const n = $<HTMLSelectElement>('night').value as Night; sleep(state, n, isBound(worn)); $('hours').value = String(Math.min(120, num('hours') + 8)); log(`Sleep: ${NIGHTS[n].name.toLowerCase()}`); refresh(); };
$('mist').onclick = () => { mist(state); log('Mist with water'); refresh(); }; $('fluff').onclick = () => { fluff(state); log('Fluff the roots'); refresh(); };
$('p-go').onclick = () => void play('go'); $('p-twist').onclick = () => void play('twist'); $('p-out').onclick = () => void play('out');
$('shake').onclick = () => locks.shake();

// ---- Cutting ----
interface Saved { zones: Zones; trims: Float32Array; length: string; months: string; part: string; cut: string; nape: string; burns: string }
const FIELDS = ['length', 'months', 'part', 'cut', 'nape', 'burns'] as const, undo: Saved[] = [];
const snapshot = (): Saved => ({ zones: { ...zones }, trims: trims.slice(), ...Object.fromEntries(FIELDS.map((f) => [f, $(f).value])) as Record<typeof FIELDS[number], string> });
const remember = () => { undo.push(snapshot()); if (undo.length > 40) undo.shift(); showUndo(); };
const showUndo = () => { for (const id of ['undo', 'undo-here']) $<HTMLButtonElement>(id).disabled = !undo.length; };
function restore(s: Saved) { putScissorsDown(); zones = { ...s.zones }; trims = s.trims.slice(); for (const f of FIELDS) $(f).value = s[f]; showZones(); restyle(); }
const showZones = () => { for (const k of ZONE_KEYS) $(`z-${k}`).value = String(Math.round(zones[k] * 100)); };
for (const k of ZONE_KEYS) {
  const label = document.createElement('label'); label.innerHTML = `${ZONES[k]} <output id="o-z-${k}"></output><input id="z-${k}" type="range" min="1" max="100">`; $('zones').append(label);
  $(`z-${k}`).onpointerdown = remember; $(`z-${k}`).oninput = () => { zones[k] = num(`z-${k}`) / 100; refresh(); };
}
for (const [v, c] of Object.entries(CUTS)) $('cut').append(new Option(c.name, v));
for (const [v, n] of Object.entries(NIGHTS)) $('night').append(new Option(n.name, v)); for (const [v, l] of [...Object.entries(LIGHTS), ...Object.entries(ROOM_LOOK)]) $('light').append(new Option(l.name, v)); for (const [v, m] of Object.entries(MARKS)) $('goal').append(new Option(`${m[0]} length`, v)); $<HTMLSelectElement>('goal').value = 'shoulder';
for (const [v, g] of Object.entries(GROWTH)) $('rate').append(new Option(g.name, v));
showZones();
let before = snapshot(); $('cut').onpointerdown = () => { before = snapshot(); };
$('cut').onchange = () => {
  putScissorsDown(); undo.push({ ...before }); showUndo(); const c = CUTS[$('cut').value];
  zones = { ...c.zones }; trims.fill(1); $('length').value = String(c.length); $('months').value = String(c.months ?? 0); showZones(); locks.letFall();
  const coily = 'ABC'.indexOf(type.name[1]) + +type.name[0] * 3 >= 11, part = $('part'); // 3C and tighter stands up when picked out
  if (c.afro && coily) part.value = 'out'; else if (part.value === 'out') part.value = 'middle'; restyle();
  if (c.ball && coily) { $('ball').value = String(c.ball); void trimToBall(); }
};
$('months').oninput = refresh; $('rate').onchange = refresh; $('months').onpointerdown = remember;
$('undo').onclick = $('undo-here').onclick = () => { const s = undo.pop(); if (s) restore(s); showUndo(); before = snapshot(); };
$('grow-play').onclick = async () => {
  remember(); const from = num('months') > 20 ? 0 : num('months'); $<HTMLButtonElement>('grow-play').disabled = true;
  for (let m = from; m <= Math.min(48, from + 24); m += 0.5) { $('months').value = String(m); refresh(); await pause(0.18); } $<HTMLButtonElement>('grow-play').disabled = false;
};
const BALL = { x: 0, y: 2.5, z: -1 }, ballRing = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(Array.from({ length: 96 }, (_, i) => new THREE.Vector3(Math.cos((i / 48) * Math.PI), Math.sin((i / 48) * Math.PI), 0))), new THREE.LineBasicMaterial({ color: '#9c3f1f' }));
ballRing.position.set(BALL.x, BALL.y, BALL.z); ballRing.visible = false; scene.add(ballRing); let ballUntil = 0;
const showBall = (s = 4) => { ballRing.scale.setScalar(num('ball')); ballRing.visible = true; ballUntil = performance.now() + s * 1000; };
$('ball').oninput = () => { showBall(); refresh(); };
let trimming = 0; /** Stop a round trim that is still going, so it cannot cut hair chosen since. */
const putScissorsDown = () => { trimming++; ballRing.visible = false; $<HTMLButtonElement>('round').disabled = !!job; };
/** Wait until hair has moved this many steps. Runs at normal speed, and does extra steps itself on devices that cannot keep up. */
async function hairMoves(steps: number, still: () => boolean) {
  const from = locks.steps, start = performance.now();
  while (locks.steps - from < steps && still()) { await pause(0.016); const t = performance.now(), due = Math.min(steps, ((t - start) / 1000) * 60 - 8); while (locks.steps - from < due && performance.now() - t < 40) locks.step(1 / 60); }
}
async function trimToBall() { // a few light passes, since every cut lets curls spring up and shift
  const mine = ++trimming; $<HTMLButtonElement>('round').disabled = true; showBall(8);
  for (let n = 0; n < 5; n++) { await hairMoves(66, () => mine === trimming); if (mine !== trimming) return; showBall(3); const cuts = locks.cutsToBall(BALL, num('ball')); if (!cuts.size) break; for (const [g, cm] of cuts) setLength(g, Math.max(0.3, cm)); refresh(); }
  $<HTMLButtonElement>('round').disabled = false;
}
$('round').onclick = () => { remember(); void trimToBall(); };
function draw() { pivot.updateMatrixWorld(); strands.mesh.material.uniforms.uCam.value.copy(pivot.worldToLocal(camera.position.clone())); renderer.render(scene, camera); }
/** A square picture from the current angle, always framed the same way so pictures can be compared. */
function photo(size: number, pose: Partial<Pose> = {}): string { const src = renderer.domElement, c = document.createElement('canvas'), side = Math.min(src.width, src.height), was = view.pose;
  view.set({ ...HOME, yaw: was.yaw, pitch: was.pitch, ...pose, dist: (pose.dist ?? 96) / Math.min(1, camera.aspect) }); const ring = ballRing.visible; ballRing.visible = false; draw(); ballRing.visible = ring; view.set(was); c.width = c.height = size; c.getContext('2d')!.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, size, size); return c.toDataURL('image/jpeg', 0.86); }
$('save').onclick = () => {
  const s = snapshot(), b = document.createElement('button'), img = new Image(); img.src = photo(180); img.alt = ''; const grownFor = num('months') ? `, +${num('months')} months` : '';
  b.append(img, `${CUTS[$('cut').value].name}${grownFor}: ${$('shape-name').querySelector('strong')!.textContent}`);
  b.title = 'Go back to this cut'; b.onclick = () => { remember(); restore(s); }; $('saved').append(b); if ($('saved').children.length > 9) $('saved').firstChild!.remove();
};

// ---- Timeline: the same cut every six months, settled and photographed from the current angle ----
$('timeline').onclick = async () => {
  const was = $('months').value, box = $('strip').querySelector('div')!, button = $<HTMLButtonElement>('timeline'); button.disabled = true; box.className = ''; box.replaceChildren(); $('strip').hidden = false;
  for (const m of [0, 6, 12, 18, 24]) {
    $('months').value = String(m); refresh(); locks.reset(); for (let i = 0; i < 180; i++) { locks.step(1 / 60); if (i % 20 === 19) await pause(0); } strands.upload(); shadeSkin();
    const fig = document.createElement('figure'), img = new Image(), b = document.createElement('b'), d = worn === 'loose' ? describe(locks.outline()).name : STYLES[worn].name; img.src = photo(150); img.alt = `${m} months: ${d}`; b.textContent = m ? `${m} months` : 'Now'; fig.append(img, b, d); box.append(fig);
  }
  $('months').value = was; refresh(); locks.reset(); button.disabled = false;
};
$('unstrip').onclick = () => { $('strip').hidden = true; };
// ---- Shirts: both of them in all three rooms, as stills ----
$('rooms').onclick = () => {
  const box = $('strip').querySelector('div')!; box.replaceChildren(); box.className = 'rooms'; $('strip').hidden = false;
  for (const one of ['a', 'b'] as const) ROOMS.forEach((r, at) => { lightUp(at, one); const fig = document.createElement('figure'), img = new Image(), b = document.createElement('b'), name = `Shirt ${one.toUpperCase()}`; img.src = photo(260, { dist: 78, y: -8 }); img.alt = `${name}, ${ROOM_LOOK[r].name.toLowerCase()}`; b.textContent = name; fig.append(img, b, ROOM_LOOK[r].name); box.append(fig); });
  lightUp(roomAt());
};
$('picture').onclick = () => { draw(); const a = document.createElement('a'); a.download = 'curl-lab.png'; a.href = renderer.domElement.toDataURL('image/png'); a.click(); };

// ---- Tabs, views and memory ----
const sections = [...document.querySelectorAll<HTMLElement>('#panels > section')];
const places: Record<string, number> = {}; // where each tab was scrolled to
function openTab(name: string) { for (const s of sections) s.hidden = s.dataset.tab !== name; for (const b of $('tabs').children) { const on = (b as HTMLElement).dataset.tab === name; b.setAttribute('aria-selected', String(on)); (b as HTMLButtonElement).tabIndex = on ? 0 : -1; } places[$('panels').dataset.on ?? ''] = $('panels').scrollTop; $('panels').dataset.on = name; $('panels').scrollTop = places[name] ?? 0; $('sources').hidden = name === 'Sources'; planKey = ''; if (profile) refresh(); }
for (const s of sections) if (s.dataset.icon) { const b = document.createElement('button'); b.role = 'tab'; b.dataset.tab = s.dataset.tab; b.innerHTML = `<svg aria-hidden="true"><use href="#i-${s.dataset.icon}"/></svg>${s.dataset.tab}`; b.onclick = () => openTab(s.dataset.tab!); $('tabs').append(b); }
$('sources').onclick = () => openTab('Sources');
$('tabs').onkeydown = (e) => { const all = [...$('tabs').children] as HTMLButtonElement[], i = all.findIndex((b) => b.getAttribute('aria-selected') === 'true'), n = e.key === 'ArrowRight' ? i + 1 : e.key === 'ArrowLeft' ? i - 1 : -9; if (n > -9) { const b = all[(n + all.length) % all.length]; b.click(); b.focus(); } };

// ---- Pickers: a hidden select with buttons in front of it ----
const picks: (() => void)[] = []; function sync() { for (const f of picks) f(); }
for (const box of document.querySelectorAll<HTMLElement>('[data-pick]')) {
  const s = box.querySelector('select')!, group = document.createElement('div'), kind = box.dataset.pics, title = box.getAttribute('aria-label') ?? box.querySelector('span')!.textContent!; let key = ''; s.hidden = true; group.className = 'picks'; group.role = 'group'; group.setAttribute('aria-label', title);
  const all = [...s.options].map((o) => { const b = document.createElement('button'), t = document.createElement('span'); t.textContent = o.text; if (kind) { const img = new Image(); img.alt = ''; b.append(img); } b.append(t); b.onclick = () => { s.dispatchEvent(new Event('pointerdown')); s.value = o.value; s.dispatchEvent(new Event('input')); s.dispatchEvent(new Event('change')); sync(); }; group.append(b); return { b, v: o.value }; });
  box.append(group); picks.push(() => { // pictures show hair closest to your own: wavy, curly or coily
    const now = [s.value, s.disabled, kind && type.name[0]].join(); if (now === key) return; key = now;
    for (const { b, v } of all) { b.setAttribute('aria-pressed', String(v === s.value)); b.disabled = s.disabled; if (kind) b.querySelector('img')!.src = `pics/${kind}-${type.name[0]}-${v}.webp`; }
  });
}
for (const [box, id, list] of [['skins', 'skin', SKINS.map((c, i) => [c, `Skin tone ${i + 1} of 10`])], ['hairs', 'hair', HAIRS_NAMED], ['shirts', 'shirt', SHIRTS], ['shirts2', 'shirt2', SHIRTS]] as [string, string, [string, string][]][]) {
  const all = list.map(([c, name]) => { const b = document.createElement('button'); b.style.setProperty('--c', id === 'skin' ? toHex(light.skin(SKINS.indexOf(c), 0) ?? toLinear(c)) : c); b.title = name; b.setAttribute('aria-label', name); b.onclick = () => { $(id).value = c; $(id).dispatchEvent(new Event('input')); }; $(box).append(b); return { b, c }; });
  let key = ''; picks.push(() => { if (key === $(id).value) return; key = $(id).value; for (const { b, c } of all) b.setAttribute('aria-pressed', String(c === key)); });
}

// ---- Welcome and ready-made looks ----
const welcome = $<HTMLDialogElement>('welcome');
function start(name: keyof typeof LOOKS) {
  const l = LOOKS[name], c = CUTS[l.cut]; putScissorsDown(); if (!firstVisit) try { localStorage.setItem(LAST_KEY, pack()); } catch { /* storage blocked */ } firstVisit = false; remember(); state = freshHair(); clock = 0; planKey = ''; $('log').replaceChildren(); $('total').textContent = '';
  type = CURL_TYPES.find((t) => t.name === l.type)!; mix = REGIONS.map(() => null); $('regions').querySelectorAll('select').forEach((e) => { e.value = ''; }); zones = { ...c.zones }; trims.fill(1); worn = l.style;
  const set = { style: l.style, cut: l.cut, part: l.part, size: l.size ?? 'm', length: l.length ?? c.length, months: c.months ?? 0, added: l.added ?? 0, skin: SKINS[l.skin - 1], hair: HAIRS_NAMED[l.hair][0], mine: '', hours: 0, pattern: 0, grey: 0, density: 100, clump: 60, thick: 64, nape: 50, burns: 40, edges: 100, crown: 100, cowlick: 'none' };
  for (const [id, v] of Object.entries(set)) $(id).value = String(v); showZones(); showType(); colours(); locks.letFall(); restyle(); if (worn === 'loose') settle(); before = snapshot();
  if (c.ball && type.name >= '3C') { $('ball').value = String(c.ball); void trimToBall(); }
}
for (const [k, l] of Object.entries(LOOKS)) { const b = document.createElement('button'), img = new Image(), t = document.createElement('span'); img.src = `pics/look-${k}.webp`; img.alt = ''; t.textContent = l.name; b.append(img, t); b.onclick = () => { start(k); welcome.close(); view.goHome(); say(`${l.name}. Change anything you like.`, undefined, 4); }; $('looks').append(b); }
for (const b of document.querySelectorAll<HTMLElement>('[data-press]')) b.onclick = () => $(b.dataset.press!).click();
const touch = matchMedia('(pointer: coarse)').matches;
$('browse').onclick = () => {
  $('hello').textContent = 'Start from a look'; $('hello-text').textContent = 'Pick a head to start from, then change anything you like. Your hair now is kept, so you can bring it back.'; $('own').textContent = 'Keep my hair';
  try { $('back').hidden = !localStorage.getItem(LAST_KEY); } catch { /* storage blocked */ } welcome.showModal();
};
$('back').onclick = () => { // swap, so pressing it again undoes it
  try { const last = localStorage.getItem(LAST_KEY); localStorage.setItem(LAST_KEY, pack()); state = freshHair(); putScissorsDown(); worn = 'loose'; $('style').value = 'loose'; remind(last); } catch { /* storage blocked */ }
  colours(); reshape(); locks.letFall(); settle(); welcome.close(); say('Your last hair is back');
}; $('skip').onclick = () => welcome.close(); $('own').onclick = () => { welcome.close(); openTab('Hair'); $('panels').scrollTop = 0; };
welcome.onclick = (e) => { if (e.target === welcome) welcome.close(); };

// ---- Moving the view ----
const VIEW_KEY = 'curl-lab-centred', centre = $<HTMLButtonElement>('centre');
function keepCentred(on: boolean) { view.centred = on; centre.setAttribute('aria-checked', String(on)); if (on && tool === 'pan') useTool('turn'); try { localStorage.setItem(VIEW_KEY, on ? '1' : '0'); } catch { /* storage blocked */ } }
centre.onclick = () => { keepCentred(!view.centred); say(view.centred ? 'The head stays in the middle' : 'Free view: drag to turn around the spot you grab, ' + (touch ? 'two fingers to slide' : 'right-drag to slide'), undefined, view.centred ? 2 : 5); };
$('home').onclick = () => view.goHome();
function* outline() { // the hair, plus enough of the head to keep a buzz cut in proportion
  const p = new THREE.Vector3(), n = locks.pos.length / 3 / locks.count; for (const y of [10, -15]) yield p.set(0, y, 0); for (const x of [-9, 9]) yield p.set(x, 0, 0);
  for (let g = 0; g < locks.live; g++) if (!locks.off[g]) for (let i = 1; i < n; i += 3) yield p.fromArray(locks.pos, (g * n + i) * 3);
}
$('fit').onclick = () => view.fit(outline());

const KEY = 'curl-lab-hair', REMEMBER = [...document.querySelectorAll<HTMLInputElement>('#panels input[id], #panels select[id]')].filter((e) => !['photo', 'hours', 'style'].includes(e.id) && !e.id.startsWith('z-')); let saving = 0;
let firstVisit = false; const LAST_KEY = 'curl-lab-last-hair';
function remind(from = localStorage.getItem(KEY)) { // bring back the last hair on this device
  try {
    const m = JSON.parse(from ?? 'null'); firstVisit = !m; if (!m) return;
    for (const e of REMEMBER) if (typeof m.fields?.[e.id] === 'string') { const old = e.value; e.value = m.fields[e.id]; if (!e.value) e.value = old; }
    if (m.zones && ZONE_KEYS.every((k) => Number.isFinite(m.zones[k]))) zones = m.zones; if (Array.isArray(m.trims) && m.trims.length === trims.length && m.trims.every(Number.isFinite)) trims = Float32Array.from(m.trims);
    const t = CURL_TYPES.find((c) => c.name === m.type); if (t) { type = t; showType(); }
    if (Array.isArray(m.mix)) { mix = REGIONS.map((_, r) => CURL_TYPES.some((c) => c.name === m.mix[r]) ? m.mix[r] : null); $('regions').querySelectorAll('select').forEach((e, r) => { e.value = mix[r] ?? ''; }); } showZones();
  } catch { /* storage blocked or damaged: start fresh */ }
}

// ---- Mouse tools ----
type Tool = 'turn' | 'pan' | 'zoom' | 'move' | 'trim' | 'grow'; let tool: Tool = 'turn', pressed: PointerEvent | null = null; const stroke = new Set<number>();
const HELP: Record<Tool, string> = { turn: '', pan: '', zoom: '', move: 'Drag any hair. It falls back when you let go.', trim: 'Brush across hair to cut it where you touch it. Go over it again to cut shorter.', grow: 'Hold over hair to make it longer.' };
const canvas = renderer.domElement;
const toolButtons = document.querySelectorAll<HTMLButtonElement>('#dock [data-t]');
function useTool(next: Tool) {
  tool = next; const looking = next === 'turn' || next === 'pan' || next === 'zoom'; for (const o of toolButtons) o.setAttribute('aria-pressed', String(o.dataset.t === next));
  view.mode = looking ? (next as Mode) : null; if (next === 'pan' && view.centred) { keepCentred(false); say('Free view: drag to slide, or turn “Keep centred” back on', undefined, 4); }
  $('tool-options').hidden = looking; $('mirror-row').hidden = $('undo-here').hidden = next === 'move'; $('keep-row').hidden = $('fall').hidden = next !== 'move'; $('tool-help').textContent = `${HELP[next]} ${touch ? 'Drag the cube to turn the head.' : 'Right-drag still turns the head.'}`; if (!looking && innerWidth <= 760) say(HELP[next], undefined, 4); if (looking) $('ring').hidden = true;
  canvas.style.cursor = { turn: '', pan: 'move', zoom: 'ns-resize', move: 'grab', trim: 'crosshair', grow: 'crosshair' }[next];
}
for (const b of toolButtons) b.onclick = () => useTool(b.dataset.t as Tool);
$('fall').onclick = () => locks.letFall();
/** Trim or lengthen whatever is under the cursor, and the matching spot on the other side when asked. */
function brush(e: PointerEvent, seconds: number) {
  const a = aim({ x: e.clientX, y: e.clientY }), reach = num('reach'), sides = [a]; let changed = false; const now = lengths();
  if ($('mirror').checked) sides.push({ from: { ...a.from, x: -a.from.x }, dir: { ...a.dir, x: -a.dir.x } });
  for (const s of sides) {
    const hit = locks.touch(s.from, s.dir, reach, tool === 'trim' ? 1 : 2.5); if (!hit) continue; changed = true;
    if (tool === 'trim') for (const [g, cm] of locks.cutsAt(hit)) { // the outer layer only, once per stroke and never more than 60%, so one slip cannot shave a patch
      if (stroke.has(g)) continue; stroke.add(g); setLength(g, Math.max(0.3, now[g] * 0.4, Math.min(now[g], cm)));
    }
    else for (const g of new Set(hit.touched.map((h) => h.lock))) setLength(g, Math.min(80, now[g] + 7 * seconds));
  }
  if (changed) refresh();
}
canvas.addEventListener('pointerdown', (e) => {
  if (view.mode || e.button !== 0 || job) return; if (!e.isPrimary) return letGo(); /* a second finger moves the view */ canvas.setPointerCapture(e.pointerId); pressed = e;
  if (tool === 'move') { const a = aim({ x: e.clientX, y: e.clientY }); if (locks.grab(a.from, a.dir, num('reach'))) canvas.style.cursor = 'grabbing'; else pressed = null; } else { stroke.clear(); if (worn === 'cornrows') return void (pressed = null); remember(); if (tool === 'trim') brush(e, 0); }
});
canvas.addEventListener('pointermove', (e) => {
  if (view.mode) return; const r = canvas.getBoundingClientRect(), px = (num('reach') * r.height) / (Math.tan((camera.fov * Math.PI) / 360) * 2 * (camera.position.length() - 8));
  const ring = $('ring'); ring.hidden = e.pointerType === 'touch'; ring.style.cssText = `left:${e.clientX - r.left}px;top:${e.clientY - r.top}px;width:${px * 2}px;height:${px * 2}px`;
  if (!pressed) return; pressed = e; if (tool === 'move') { const a = aim({ x: e.clientX, y: e.clientY }); locks.moveHand(a.from, a.dir); } else if (tool === 'trim') brush(e, 0);
});
const letGo = () => { if (pressed && tool === 'move') { locks.release($('keep').checked); canvas.style.cursor = 'grab'; } pressed = null; };
canvas.addEventListener('pointerup', letGo); canvas.addEventListener('pointercancel', letGo); canvas.addEventListener('pointerleave', () => { if (!pressed) $('ring').hidden = true; });
const LEGEND: Record<number, [string, string, string]> = { 1: ['24°C', '230°C', ''], 2: ['No loss', 'All curl lost', ''], 3: ['Dry', 'Soaked', 'linear-gradient(90deg,#8c6642,#0d4dbf)'] };
for (const b of $('views').children as HTMLCollectionOf<HTMLButtonElement>) b.onclick = () => {
  const v = +b.dataset.v!; strands.mesh.material.uniforms.uView.value = v;
  for (const o of $('views').children) o.setAttribute('aria-pressed', String(o === b));
  $('legend').hidden = !v; if (v) { $('leg0').textContent = LEGEND[v][0]; $('leg1').textContent = LEGEND[v][1]; $('legend').querySelector('i')!.style.background = LEGEND[v][2]; }
};
function resize() { const { clientWidth: w, clientHeight: h } = $('stage'); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); }
new ResizeObserver(resize).observe($('stage')); resize();

/** Skin is darker under hair: half from the main light being blocked, half from the open sky. */
function shadeSkin() {
  locks.fillFog(); const [x, y, z] = LIGHT, spread = [[0, 0], [0.16, 0.05], [-0.13, 0.12], [0.04, -0.17], [-0.08, -0.1]]; // several nearly parallel rays give a soft edge
  head.castShade((a, b, c, nx, ny, nz) => {
    const px = a + nx * 0.9, py = b + ny * 0.9, pz = c + nz * 0.9, facing = Math.max(0, nx * x + ny * y + nz * z); let sun = 0;
    for (const [u, v] of spread) sun += locks.shadeAt(px + u * 6, py + v * 6, pz - u * 4, x + u, y + v, z - u) / spread.length;
    return Math.min(1, sun * (0.35 + 0.65 * facing) * 0.7 + locks.shadeAt(px, py, pz, nx, ny, nz) * 0.3);
  });
}
/** Remember this hair on this device a moment after changes stop. */
function save() { clearTimeout(saving); saving = window.setTimeout(() => { try { localStorage.setItem(KEY, pack()); } catch { /* storage blocked */ } }, 600); }
const pack = () => JSON.stringify({ fields: Object.fromEntries(REMEMBER.map((e) => [e.id, e.value])), zones, trims: Array.from(trims, (v) => +v.toFixed(3)), type: type.name, mix });
try { remind(); } catch { /* storage blocked */ } openTab('Hair'); try { if (localStorage.getItem(VIEW_KEY) === '0') keepCentred(false); } catch { /* storage blocked */ } colours(); reshape(); locks.reset();
for (let i = 0; i < 120; i++) locks.step(1 / 60); // start settled
$('status').hidden = true; if (firstVisit) welcome.showModal(); else say(touch ? 'Drag to turn, pinch to zoom' : 'Drag to turn, scroll to zoom', undefined, 5);

function advance(real: number) {
  if (!job) return;
  if (job.kind === 'dry') { // the whole drying time plays in about eight seconds
    const minutes = (job.total / 8) * real; job.t += minutes;
    for (let k = 0; k < 4; k++) dryStep(state, DRY_METHODS[job.method], num('rh'), hairCm, wetClump, minutes / 4, STYLES[worn].set);
    if (isDry(state)) { state.wet.fill(0); state.temp.fill(24); say('All dry'); return stop(); }
    say(`${DRY_METHODS[job.method].name}: ${time(job.t)} of ${time(job.total)}`, job.t / job.total);
  } else if (job.kind === 'iron') { // six times real speed, in small steps so the temperature stays accurate
    for (let k = 0; k < 12; k++) { job.t += real / 2; heatStep(state, hairCm, job.t * IRON_SPEED, num('iron'), real / 2, waterContent(num('rh'))); }
    say(`Ironing at ${num('iron')}°C`, Math.min(1, job.t / passDuration(hairCm))); if (job.t > passDuration(hairCm)) job = { kind: 'cool', t: 2 };
  } else { job.t -= real; heatStep(state, hairCm, null, 0, real * 3, waterContent(num('rh'))); if (job.t <= 0) { say('Cooled down'); return stop(); } }
  refresh();
}
let last = performance.now(), fps = 60, tick = 0, owed = 0, stale = true;
function frame(now: number) {
  const gap = Math.max(0.001, (now - last) / 1000), real = Math.min(0.05, gap); fps += (1 / gap - fps) * 0.05; last = now;
  advance(real); if (pressed && tool === 'grow') brush(pressed, real);
  if (ballRing.visible) { ballRing.quaternion.copy(camera.quaternion); if (now > ballUntil) ballRing.visible = false; }
  owed = Math.min(owed + real, 2 / 60); // same speed on any screen; slow machines drop time instead of stalling
  while (owed >= 1 / 60 - 1e-4) { locks.step(1 / 60); owed -= 1 / 60; }
  if (!locks.asleep || stale) { strands.upload(); stale = !locks.asleep; if (tick % 6 === 0 || !stale) shadeSkin(); }
  pivot.rotation.y = locks.angle; view.update(Math.min(gap, 0.25)); turnCube(); draw();
  if (++tick % 20 === 0) { const d = worn === 'loose' ? describe(locks.outline()) : { name: STYLES[worn].name, tip: 'Your cut is tucked into this style. Choose Loose in the Style tab to see it.' }, el = $('shape-name'); el.querySelector('strong')!.textContent = d.name; el.querySelector('span')!.textContent = d.tip; }
  if (tick % 60 === 0) {
    // Draw fewer hairs on slower graphics cards, and add more to tight curls on fast ones.
    const q = fps < 40 ? Math.max(0.25, quality * 0.8) : fps > 90 && strands.short ? Math.min(3, quality * 1.25) : fps > 58 && quality < 1 ? Math.min(1, quality * 1.1) : quality; if (Math.abs(q - quality) > 0.02 && !document.hidden) { quality = q; refresh(); }
    if ($('panels').dataset.on === 'Sources') $('engine').textContent = `Drawing ${Math.round(strands.drawn * HAIRS * strands.grown).toLocaleString()} hairs: ${locks.live - locks.off.subarray(0, locks.live).reduce((a, b) => a + b, 0)} simulated ${!isBound(worn) ? `locks and ${strands.clones} clones` : worn === 'cornrows' ? 'rows' : STYLES[worn].name.toLowerCase()}, ${Math.round(fps)} frames a second.`;
  }
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
if (import.meta.env.DEV) Object.assign(window, { lab: { light, lightUp, living, head, camera, view, photo, draw, start, LOOKS, CUTS, STYLES, shadeSkin, pause, locks, strands, refresh, describe, lengths, setLength, dry, wear, setMix: (m: typeof mix) => { mix = m; refresh(); }, get state() { return state; }, get profile() { return profile; } } });
