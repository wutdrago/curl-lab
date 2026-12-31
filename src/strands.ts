// Draws thousands of hairs as camera-facing ribbons, winding coils in the vertex shader.
// The wisp construction (loose roots merging into a coherent lock, locks that widen along
// their length, random strand lengths) follows Curly-Cue, Wu et al. 2024. See THIRD_PARTY.md.
import * as THREE from 'three';
import type { Head, Root } from './head.ts';
import type { Locks } from './locks.ts';
import { NODES, type Profile } from './hair-model.ts';
import { DEFAULT_EDGE, inside, sideOf, thickness, type Edge, type Part } from './parting.ts';

/** Hairs painted side by side inside every ribbon: real detail for no extra geometry. */
export const HAIRS = 4;
const VERT = /* glsl */ `
precision highp float; precision highp sampler2D;
uniform sampler2D uLock, uProf; uniform float uLen, uWidth, uTress; uniform vec3 uCam;
attribute vec3 iRoot; attribute vec4 iWisp; // lock or clone, position within it, head region
attribute vec4 iSeed; attribute vec3 iNear; // the simulated lock it belongs to, where it joins a cornrow, length
varying vec3 vT, vP; varying float vLow, vV, vS, vShade, vSeed; varying vec4 vState; varying float vSide;
const float N = float(${NODES});
vec3 node(float g, float i) { return texelFetch(uLock, ivec2(int(clamp(i, 0., N - 1.)), int(g) * 2), 0).xyz; }
vec3 frameN(float g, float i) { return texelFetch(uLock, ivec2(int(clamp(i, 0., N - 1.)), int(g) * 2 + 1), 0).xyz; }
vec3 centre(float g, float u) {
  float x = u * (N - 1.), i = min(floor(x), N - 2.), t = x - i;
  vec3 a = node(g, i - 1.), b = node(g, i), c = node(g, i + 1.), d = node(g, i + 2.);
  return b + .5 * t * (c - a + t * (2. * a - 5. * b + 4. * c - d + t * (3. * (b - c) + d - a)));
}
/** Light blocked by hair on the way to this point. */
float dark(float g, float u) { float x = u * (N - 1.), i = min(floor(x), N - 2.); int r = int(g) * 2 + 1; return mix(texelFetch(uLock, ivec2(int(i), r), 0).w, texelFetch(uLock, ivec2(int(i) + 1, r), 0).w, x - i); }
/** This lock's length as a share of the longest hair. */
float share() { return texelFetch(uLock, ivec2(0, int(iWisp.x) * 2), 0).w; }
vec3 frame(float g, float u) { float x = u * (N - 1.), i = min(floor(x), N - 2.); return mix(frameN(g, i), frameN(g, i + 1.), x - i); }
vec4 prof(float u, int row) {
  float x = u * (N - 1.), i = min(floor(x), N - 2.); row += int(iWisp.w) * 2;
  return mix(texelFetch(uProf, ivec2(int(i), row), 0), texelFetch(uProf, ivec2(int(i) + 1, row), 0), x - i);
}
vec3 wobble(float s, vec4 r) {
  return vec3(sin(s * 1.7 + r.x * 40.) + .5 * sin(s * 4.1 + r.y * 50.), sin(s * 1.9 + r.y * 40.) + .5 * sin(s * 3.7 + r.z * 50.), sin(s * 1.5 + r.z * 40.) + .5 * sin(s * 4.5 + r.x * 50.));
}
float hash(float x) { return fract(sin(x * 91.7 + 3.1) * 43758.5); }
vec3 strand(float u, out float light) {
  float F = share(), len = uLen * F;
  vec4 p = prof(u * F, 0), q = prof(u * F, 1); // radius, phase, frizz, lock spread | temperature, loss, wetness, clumping
  float g = iWisp.x, home = iNear.x, s = u * len, fr = p.z;
  if (uTress > 0.) { // braids and twists: each hair stays in one tress, and the tresses cross over
    float u0 = iNear.y, m = smoothstep(0., min(.6, 1.1 / len), u - u0), tress = floor(iSeed.y * uTress * .9999), ph = p.y + tress * 6.2832 / uTress;
    vec3 c = centre(g, u), T = normalize(centre(g, min(1., u + .015)) - centre(g, max(0., u - .015)) + 1e-5), n = frame(g, u);
    n = normalize(n - T * dot(n, T)); vec3 b = cross(T, n); vec2 d = iWisp.yz * p.x * (uTress > 2.5 ? .42 : uTress > 1.5 ? .52 : .96);
    if (uTress < 1.5) { float a = s * 1.1 + hash(g) * 6., bump = 1. + .13 * sin(s * 2.7 + hash(g + 3.) * 40.) + .08 * sin(s * 6.1 + hash(g + 9.) * 40.); d = mat2(cos(a), -sin(a), sin(a), cos(a)) * d * bump; } // locs: one matted rope, slightly uneven
    vec2 path = uTress > 2.5 ? vec2(sin(2. * ph) * .34, sin(ph) * .62) * p.x : vec2(cos(ph), sin(ph)) * p.x * (uTress > 1.5 ? .5 : 0.);
    vec3 o = c + (n * (path.x + d.x) + b * (path.y + d.y)) * mix(.4, 1., m) + (iRoot - centre(g, u0)) * (1. - m) + normalize(iRoot) * .1 * sin(3.14 * m);
    o += wobble(s * 2., iSeed) * fr * (.03 + .5 * pow(iSeed.w, 9.)) * m;
    // Light the outside of each tress and darken where it dives under its neighbour.
    light = mix(.62, .4 + .5 * smoothstep(.0, 1., length(path + d) / p.x) + .15 * dot(normalize(iWisp.yz + 1e-4), normalize(path + 1e-4)), m);
    if (uTress < 1.5) light = mix(.55, .34 + .5 * smoothstep(.3, 1., length(iWisp.yz)), m);
    return o;
  }
  // How far neighbours have joined: separate hairs, then small ringlets, then one thick ringlet around the simulated lock.
  float some = smoothstep(0., .55, q.w), all = smoothstep(.45, 1., q.w);
  vec3 c = mix(centre(g, u), centre(home, u), all), c2 = mix(centre(g, min(1., u + .02)), centre(home, min(1., u + .02)), all), c1 = mix(centre(g, max(0., u - .02)), centre(home, max(0., u - .02)), all);
  vec3 T = normalize(c2 - c1 + 1e-5), n = frame(home, u);
  n = normalize(n - T * dot(n, T)); vec3 b = cross(T, n);
  float merge = smoothstep(0., min(.55, 3.5 / len), u), gather = smoothstep(1.5, 6., len); // short hair stays over its own root
  float id = floor(iSeed.y * 1.999), subA = (id + hash(g)) * 3.1416, subP = hash(id * 5.3 + g * .7) * 6.283;
  // Hairs in one ringlet must share a coil phase, or they could not lie side by side.
  float own = (iSeed.x - .5) * 6.283, tight = (iSeed.x - .5) * (.45 + 2.6 * fr) * (.4 + u);
  // Loose waves fall in step with their neighbours; tight coils each turn at their own angle.
  float loner = 1. - .8 * smoothstep(.45, 1.3, p.x);
  float ph = p.y + loner * (6.283 * mix(hash(g * .37), hash(home * .37), all) + mix(own, mix(subP, 0., all) + tight, some));
  float pin = texelFetch(uLock, ivec2(1, int(g) * 2), 0).w, slick = pin > 0. ? smoothstep(pin - .05, pin + .06, u) : 1.; // brushed flat up to the band of a puff
  float R = p.x * mix(.1, 1., slick) * mix(.35, 1., merge) * (1. + (iSeed.z - .5) * mix(.5 + .7 * fr, .16, some)) * (1. + .3 * all);
  vec2 loose = iWisp.yz * .42, sub = vec2(cos(subA), sin(subA)) * .15 + iWisp.yz * .11, one = iWisp.yz * .2;
  vec2 off = mix(mix(loose, sub, some) * p.w, one, all) * mix(.55, 1.15, u) * (.75 + .6 * fr) * (1. - .3 * q.z);
  vec3 o = c + (iRoot - mix(node(g, 0.), node(home, 0.), all)) * (1. - merge * gather) * mix(1., 1. - u, gather);
  o += (n * off.x + b * off.y) * merge * gather + (n * cos(ph) + b * sin(ph)) * R * smoothstep(0., .06, u);
  o += wobble(s, iSeed) * fr * (.09 + .8 * pow(iSeed.w, 7.)) * smoothstep(0., .25, u);
  light = clamp(.2 + .5 * (1. - exp(-.35 * max(0., length(o) - length(iRoot)))) + .1 * length(iWisp.yz) + .12 * dot(normalize(o), vec3(.2, .9, .3))
    // Light the outer face of each coil and shade the inner one, which is what makes a ringlet read as round.
    + .26 * smoothstep(0., .15, p.x) * dot(n * cos(ph) + b * sin(ph), normalize(o)) * (.4 + .6 * some), .08, .95);
  return o;
}
void main() {
  if (iNear.z <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; } // left out to show a parting line
  float u = mix(iNear.y, 1., position.y * iNear.z), l0, l1;
  vec3 p = strand(u, l0), q = strand(min(u + max(.0009, .006 / (uLen * share())), 1.), l1);
  vec3 T = normalize(q - p + vec3(1e-6));
  vec3 v = normalize(uCam - p), side = normalize(cross(T, v) + 1e-6);
  float w = uWidth * (1. - .4 * smoothstep(.8, 1., position.y)) * mix(.75, 1.2, iSeed.z);
  l0 *= 1. - .6 * dark(iWisp.x, u);
  vLow = iRoot.y; vT = T; vP = p; vV = position.y; vS = u * uLen * share(); vSeed = iSeed.x; vSide = position.x; vShade = l0;
  vState = prof(u * share(), 1);
  gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(p + side * position.x * w * .5, 1.);
}`;
const FRAG = /* glsl */ `
precision highp float;
uniform vec3 uColor, uCam; uniform int uView; uniform float uShine, uGrey; uniform vec3 uColor2, uLight; uniform int uPattern;
varying vec3 vT, vP; varying float vLow, vV, vS, vShade, vSeed; varying vec4 vState; varying float vSide;
vec3 ramp(float t) { return mix(mix(vec3(.08, .16, .34), vec3(.93, .42, .12), smoothstep(0., .6, t)), vec3(1., .93, .6), smoothstep(.6, 1., t)); }
float lobe(vec3 T, vec3 H, float e) { float d = dot(T, H); return pow(max(0., sqrt(1. - d * d)), e); }
float hash(float x) { return fract(sin(x * 91.7) * 43758.5); }
void main() {
  // Split the ribbon into separate hairs with their own path, tone and end. Far away they blur into a solid lock.
  float x = (vSide * .5 + .5) * float(${HAIRS}), px = fwidth(x); x += .3 * sin(vS * 1.3 + vSeed * 40.);
  float hair = floor(x) + vSeed * 57., across = abs(fract(x) - .5) * 2., tone = hash(hair);
  float cover = mix(1. - smoothstep(.6, .6 + max(px * 2., .2), across), 1., smoothstep(.3, .8, px)) * (1. - smoothstep(0., .02, vV - .88 - .12 * hash(hair + 9.)));
  if (cover < .04) discard;
  vec3 T = normalize(vT), V = normalize(uCam - vP), key = normalize(vec3(.55, .75, .75)), rim = normalize(vec3(-.8, .5, -.55));
  float dk = dot(T, key), dr = dot(T, rim);
  vec3 dye = uColor;
  if (uPattern == 1) dye = mix(dye, uColor2, smoothstep(.3, .75, vV + .12 * (tone - .5)));
  if (uPattern == 2) dye = mix(dye, uColor2, step(hash(floor(vSeed * 400.) + 5.), .26) * smoothstep(.02, .12, vV));
  if (uPattern == 3) dye = mix(dye, uColor2, step(vLow, 3.5) * smoothstep(.02, .2, vV));
  if (hash(hair + 21.) < uGrey) dye = vec3(.27, .265, .26);
  vec3 base = dye * mix(.75, 1.2, tone) * mix(1., .72, smoothstep(.1, .45, dot(dye, vec3(.3, .6, .1))));
  float wet = vState.z;
  base *= 1. - .5 * wet; // a water film traps light, so wet hair looks darker and glossier
  float dull = (1. - .65 * vState.y) * (1. + uShine); // damaged hair reflects less light
  vec3 c = base * (.3 + .85 * sqrt(1. - dk * dk) + .35 * sqrt(1. - dr * dr));
  c += vec3(1., .86, .74) * .04 * lobe(T + V * .05, normalize(key + V), 90.) * dull;
  c += vec3(.9, .95, 1.) * .4 * wet * lobe(T + V * .03, normalize(key + V), 160.);
  c += (base * 1.7 + vec3(.012, .008, .006)) * .7 * lobe(T - V * .08, normalize(key + V), 18.) * dull;
  c += vec3(.9, .88, .9) * .015 * lobe(T, normalize(rim + V), 40.) * dull;
  c = 1. - exp(-c * 1.12); // keeps light shades from burning out
  c *= uLight;
  if (uView == 1) c = ramp(clamp((vState.x - 24.) / 206., 0., 1.)) * (.5 + .6 * sqrt(1. - dk * dk));
  if (uView == 2) c = ramp(vState.y) * (.5 + .6 * sqrt(1. - dk * dk));
  if (uView == 3) c = mix(vec3(.55, .4, .26), vec3(.05, .3, .75), wet) * (.5 + .6 * sqrt(1. - dk * dk));
  gl_FragColor = vec4(c * vShade * (1. - .3 * across * (1. - smoothstep(.3, .8, px))), cover);
  #include <colorspace_fragment>
}`;

/** Direction of the main light, matching the one that lights the skin. */
export const LIGHT = [0.46, 0.63, 0.63];
const floatTex = (w: number, h: number) => { const t = new THREE.DataTexture(new Float32Array(w * h * 4), w, h, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t; };

/** How full the hair is at the front hairline and crown, 0-1. */
export interface Fullness { edges: number; crown: number }
export class Strands {
  readonly mesh: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  drawn = 0; segments = 0; private tick = 0;
  /** True when the drawing budget, not the head, limits how many hairs show. */
  short = false;
  /** Share of the roots that lie inside the current hairline. */
  grown = 1;
  private wisp: Float32Array; private near: Float32Array; private chance: Float32Array;
  private lock: THREE.DataTexture; private prof = floatTex(NODES, 8);
  /** Clones: extra locks that copy a blend of their two nearest simulated neighbours, so they cost no physics. */
  private cloneRoot: Float32Array; private a: Int32Array; private b: Int32Array; private w: Float32Array; private centres: Float32Array;
  get clones() { return this.locks.bound ? 0 : this.cloneRoots.length; }

  constructor(private head: Head, private locks: Locks, private roots: Root[], private cloneRoots: Root[], rand: () => number) {
    const S = locks.count, C = cloneRoots.length, n = roots.length;
    this.lock = floatTex(NODES, (S + C) * 2); this.centres = new Float32Array((S + C) * NODES * 3);
    this.cloneRoot = new Float32Array(C * 3); this.a = new Int32Array(C); this.b = new Int32Array(C); this.w = new Float32Array(C);
    const seed = Float32Array.from({ length: n * 4 }, rand);
    this.wisp = new Float32Array(n * 4); this.near = new Float32Array(n * 3); this.chance = Float32Array.from({ length: n * 3 }, rand);
    const g = new THREE.InstancedBufferGeometry(), I = (d: Float32Array, k: number) => new THREE.InstancedBufferAttribute(d, k);
    g.setAttribute('iRoot', I(new Float32Array(n * 3), 3)); g.setAttribute('iWisp', I(this.wisp, 4)); g.setAttribute('iSeed', I(seed, 4)); g.setAttribute('iNear', I(this.near, 3));
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: FRAG, side: THREE.DoubleSide, alphaToCoverage: true,
      uniforms: { uLock: { value: this.lock }, uProf: { value: this.prof }, uLen: { value: 30 }, uWidth: { value: 0.05 }, uTress: { value: 0 }, uShine: { value: 0 }, uGrey: { value: 0 }, uColor2: { value: new THREE.Color() }, uLight: { value: new THREE.Color(1, 1, 1) }, uPattern: { value: 0 }, uCam: { value: new THREE.Vector3() }, uColor: { value: new THREE.Color() }, uView: { value: 0 } },
    }));
    this.mesh.frustumCulled = false; this.refreshRoots(); this.setSegments(64);
  }
  /** Seat clones between simulated locks, then every hair on its nearest lock or clone. Nothing reaches across the part. */
  refreshRoots(part: Part = 'middle', edge: Edge = DEFAULT_EDGE, full: Fullness = { edges: 1, crown: 1 }) {
    const { locks, wisp, near, chance, a, b, w } = this, G = this.mesh.geometry, at = G.getAttribute('iRoot') as THREE.InstancedBufferAttribute;
    const S = locks.live, sim = Array.from({ length: S }, (_, g) => locks.root(g));
    type P3 = { x: number; y: number; z: number };
    const two = (p: P3, side: number, list: number[][], sides: ArrayLike<number>) => {
      let i0 = -1, i1 = -1, d0 = 1e9, d1 = 1e9;
      for (let g = 0; g < list.length; g++) {
        if (side && sides[g] !== side) continue;
        const L = list[g], d = (L[0] - p.x) ** 2 + (L[1] - p.y) ** 2 + (L[2] - p.z) ** 2;
        if (d < d0) { i1 = i0; d1 = d0; i0 = g; d0 = d; } else if (d < d1) { i1 = g; d1 = d; }
      }
      return { i0: Math.max(0, i0), i1: i1 < 0 ? Math.max(0, i0) : i1, d0: Math.sqrt(d0), d1: Math.sqrt(d1) };
    };
    const all = [...sim], sides = sim.map((r, g) => locks.off[g] ? 9 : sideOf(part, r[0], r[2])), home = all.map((_, g) => g);
    if (!locks.bound) this.cloneRoots.forEach((root, c) => {
      const { p } = this.head.place(root), side = sideOf(part, p.x, p.z), t = two(p, side, sim, sides);
      a[c] = t.i0; b[c] = locks.region[t.i1] === locks.region[t.i0] && t.d1 < 4 ? t.i1 : t.i0; w[c] = t.d1 / (t.d0 + t.d1);
      this.cloneRoot.set([p.x, p.y, p.z], c * 3); all.push([p.x, p.y, p.z]); sides.push(inside(p.x, p.y, p.z, edge) < 0 ? 9 : side); home.push(t.i0);
    });
    let seen = 0;
    this.roots.forEach((root, i) => {
      const { p, n } = this.head.place(root); let lock = 0, u0 = 0, gap = 1; const grown = inside(p.x, p.y, p.z, edge) > chance[i * 3 + 2] * 0.07; if (grown) seen++;
      const thin = (i * 0.6180339887) % 1 > thickness(p.x, p.y, p.z, edge, full);
      if (locks.rows) { // join the nearest point of the nearest row
        let best = 1e9, second = 1e9;
        for (let g = 0; g < locks.rows; g++) {
          let d = 1e9, k = 0; for (let m = 0; m < locks.pins[g]; m++) { const o = (g * NODES + m) * 3, e = (locks.pos[o] - p.x) ** 2 + (locks.pos[o + 1] - p.y) ** 2 + (locks.pos[o + 2] - p.z) ** 2; if (e < d) { d = e; k = m; } }
          if (d < best) { second = best; best = d; lock = g; u0 = Math.min(1, (k + chance[i * 3 + 1] * 0.9) / (NODES - 1)); } else if (d < second) second = d;
        }
        gap = Math.sqrt(second) - Math.sqrt(best);
      } else { const t = two(p, sideOf(part, p.x, p.z), all, sides); lock = t.i0; if (locks.bound) gap = t.d1 - t.d0; }
      const r = Math.sqrt(chance[i * 3]), t = chance[i * 3 + 1] * 6.283;
      wisp.set([lock, r * Math.cos(t), r * Math.sin(t), locks.region[home[lock] ?? lock]], i * 4);
      near.set([home[lock] ?? lock, u0, gap < 0.2 || !grown || thin ? 0 : 0.92 + 0.08 * chance[i * 3 + 2]], i * 3); // hair on a parting line is combed away
      at.setXYZ(i, p.x - n.x * 0.05, p.y - n.y * 0.05, p.z - n.z * 0.05);
    });
    this.grown = seen / this.roots.length;
    at.needsUpdate = true; G.getAttribute('iWisp').needsUpdate = true; G.getAttribute('iNear').needsUpdate = true;
  }
  private setSegments(s: number) {
    if (s === this.segments) return; this.segments = s;
    const v = new Float32Array((s + 1) * 6), ix: number[] = [];
    for (let i = 0; i <= s; i++) { v.set([-1, i / s, 0, 1, i / s, 0], i * 6); if (i < s) { const k = i * 2; ix.push(k, k + 1, k + 2, k + 2, k + 1, k + 3); } }
    const g = this.mesh.geometry; g.setAttribute('position', new THREE.BufferAttribute(v, 3)); g.setIndex(ix);
  }
  setProfiles(ps: Profile[], lengthCm: number, tresses: number, state: { temp: Float32Array; loss: Float32Array }, diameterUm: number, density: number, budget: number) {
    const d = this.prof.image.data as Float32Array;
    ps.forEach((p, r) => { for (let i = 0; i < NODES; i++) { d.set([p.radius[i], p.phase[i], p.frizz[i], p.spread[i]], (r * 2 * NODES + i) * 4); d.set([state.temp[i], state.loss[i], p.film[i], p.clump[i]], ((r * 2 + 1) * NODES + i) * 4); } });
    this.prof.needsUpdate = true;
    // Enough segments to keep each turn round; fewer ribbons when each needs more, to hold the frame rate.
    const turns = Math.max(...ps.map((p) => p.turns)), need = Math.max(48, Math.min(320, Math.ceil(turns * (tresses ? 11 : 8)))); this.setSegments(Math.ceil(need / 16) * 16);
    this.short = budget / this.segments < this.roots.length;
    this.drawn = Math.round(Math.min(this.roots.length, budget / this.segments) * density);
    this.mesh.geometry.instanceCount = this.drawn;
    const u = this.mesh.material.uniforms; u.uLen.value = lengthCm; u.uTress.value = tresses; u.uShine.value = ps[0].shine;
    u.uWidth.value = 0.05 * (diameterUm / 64) * Math.min(1.7, Math.sqrt(18000 / Math.max(3000, this.drawn / density))) * ps[0].swelling * (tresses ? 0.8 : 1);
  }
  /** Copy simulated locks, build the clones from them, and send all centre lines to the GPU with a twist-free frame along each. */
  upload() {
    const d = this.lock.image.data as Float32Array, { centres: P, locks, a, b, w, cloneRoot: R } = this, row = NODES * 4, S = locks.live, total = S + this.clones;
    P.set(locks.pos.subarray(0, S * NODES * 3));
    for (let c = 0; c < total - S; c++) {
      const A = a[c] * NODES * 3, B = b[c] * NODES * 3, O = (S + c) * NODES * 3, wa = locks.band ? 1 : w[c], wb = 1 - wa; // in a puff neighbours reach the band at different points, so do not blend them
      const ex = R[c * 3] - P[A] * wa - P[B] * wb, ey = R[c * 3 + 1] - P[A + 1] * wa - P[B + 1] * wb, ez = R[c * 3 + 2] - P[A + 2] * wa - P[B + 2] * wb, r0 = Math.hypot(R[c * 3], R[c * 3 + 1], R[c * 3 + 2]);
      for (let k = 0; k < NODES * 3; k += 3) {
        const x = P[A + k] * wa + P[B + k] * wb, y = P[A + k + 1] * wa + P[B + k + 1] * wb, z = P[A + k + 2] * wa + P[B + k + 2] * wb;
        let fan = Math.min(1.8, Math.max(1, Math.hypot(x, y, z) / r0)); // gaps between locks widen away from the scalp
        if (locks.band) fan *= Math.max(0, 1 - k / 3 / Math.max(1, Math.min(7, locks.pins[a[c]]))); // everything meets at the band
        P[O + k] = x + ex * fan; P[O + k + 1] = y + ey * fan; P[O + k + 2] = z + ez * fan;
        if (locks.band && k / 3 < locks.pins[a[c]]) { // slicked hair hugs the scalp on its way to the band
          const X = P[O + k], Y = P[O + k + 1], Z = P[O + k + 2], r = Math.hypot(X, Y, Z), r1 = Math.hypot(x, y, z), q = r1 / r; P[O + k] = X * q; P[O + k + 1] = Y * q; P[O + k + 2] = Z * q;
        }
      }
    }
    for (let g = 0; g < total; g++) {
      let nx = 0.31, ny = 0.2, nz = 0.93; const pins = locks.rows ? locks.pins[g] : 0;
      for (let i = 0; i < NODES; i++) {
        const o = (g * NODES + i) * 3, p = i ? o - 3 : o, q = i < NODES - 1 ? o + 3 : o;
        if (i < pins) { nx = P[o]; ny = P[o + 1]; nz = P[o + 2]; } // cornrows lie flat against the scalp
        let tx = P[q] - P[p], ty = P[q + 1] - P[p + 1], tz = P[q + 2] - P[p + 2]; const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
        const k = nx * tx + ny * ty + nz * tz; nx -= k * tx; ny -= k * ty; nz -= k * tz;
        const m = Math.hypot(nx, ny, nz) || 1; nx /= m; ny /= m; nz /= m;
        const e = g * 2 * row + i * 4; if (i === 1) d[e + 3] = locks.band ? locks.pins[g < S ? g : a[g - S]] / NODES : 0;
        if (!i) d[e + 3] = g < S ? locks.frac[g] : locks.frac[a[g - S]] * w[g - S] + locks.frac[b[g - S]] * (1 - w[g - S]);
        d[e] = P[o]; d[e + 1] = P[o + 1]; d[e + 2] = P[o + 2]; d[e + row] = nx; d[e + row + 1] = ny; d[e + row + 2] = nz;
      }
    }
    // Shade each lock by the hair between it and the light; clones borrow from their nearest lock.
    if (this.tick++ % 3 === 0) {
      locks.fillFog(); const L = LIGHT;
      for (let g = 0; g < S; g++) if (!locks.off[g]) for (let i = 0; i < NODES; i++) { const o = (g * NODES + i) * 3; d[g * 2 * row + row + i * 4 + 3] = locks.shadeAt(P[o], P[o + 1], P[o + 2], L[0], L[1], L[2]); }
      for (let c = 0; c < total - S; c++) for (let i = 0; i < NODES; i++) d[(S + c) * 2 * row + row + i * 4 + 3] = d[a[c] * 2 * row + row + i * 4 + 3];
    }
    this.lock.needsUpdate = true;
  }
}
