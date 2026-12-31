import * as THREE from 'three';
import { DEFAULT_EDGE, FULL_EDGE, PART_OFFSET, inside, thickness, type Edge, type Part } from './parting.ts';

interface HeadData { positions: number[]; body: number[]; eyes: number[]; lashes: { up: boolean; pairs: number[] }[]; morphs: Record<string, number[]> }
export interface Root { tri: number; b: [number, number, number] }

const AZ = 96, EL = 64;
const isEar = (x: number, y: number, z: number) => Math.abs(x) > 7.05 && y < 0.9 && y > -4.6 && z > -2.9 && z < 0.7;
export class Head {
  readonly group = new THREE.Group();
  readonly skin: THREE.MeshStandardMaterial;
  /** Distance from the head centre to the skin in each direction, used for collisions. */
  readonly radial = new Float32Array(AZ * EL);
  private base: Float32Array; private pos: Float32Array; private nor!: Float32Array;
  private bodyGeo = new THREE.BufferGeometry(); private eyeGeo = new THREE.BufferGeometry();
  private hairTone = { value: new THREE.Color() };
  private partLine = { value: new THREE.Vector3(0, 0, 1) };
  private capAmount = { value: 1 };
  private eyeAt = { value: new THREE.Vector3() }; readonly shirt = { a: { value: new THREE.Color(0.105, 0.125, 0.13) }, b: { value: new THREE.Color() }, split: { value: 0 } };
  private lipsAt = { value: new THREE.Vector2(2.2, -6.73) };

  constructor(private data: HeadData) {
    this.base = new Float32Array(data.positions);
    this.pos = this.base.slice();
    const attr = new THREE.BufferAttribute(this.pos, 3);
    this.bodyGeo.setAttribute('position', attr); this.bodyGeo.setIndex(data.body);
    this.eyeGeo.setAttribute('position', attr); this.eyeGeo.setIndex(data.eyes);
    this.skin = new THREE.MeshStandardMaterial({ color: '#9a6a4c', roughness: 0.62, side: THREE.DoubleSide });
    this.bodyGeo.setAttribute('cap', new THREE.BufferAttribute(new Float32Array(this.pos.length / 3), 1)); this.setEdge(DEFAULT_EDGE);
    this.bodyGeo.setAttribute('shade', new THREE.BufferAttribute(new Float32Array(this.pos.length / 3), 1));
    this.skin.onBeforeCompile = (s) => {
      s.uniforms.hairTone = this.hairTone; s.uniforms.uPart = this.partLine; s.uniforms.uCap = this.capAmount; s.uniforms.uLips = this.lipsAt; s.uniforms.uShirtA = this.shirt.a; s.uniforms.uShirtB = this.shirt.b; s.uniforms.uSplit = this.shirt.split;
      s.vertexShader = 'attribute float cap, shade; varying float vCap, vDark; varying vec3 vPos;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvCap = cap; vDark = shade; vPos = position;');
      s.fragmentShader = 'uniform vec3 hairTone, uPart; varying float vCap, vDark; varying vec3 vPos; uniform float uCap; uniform vec2 uLips; uniform vec3 uShirtA, uShirtB; uniform float uSplit; float cap, cloth, lips;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
if (vPos.y < -11. && length(vec3(vPos.x / 18.6, (vPos.y + 13.) / 15.5, vPos.z / 17.)) > 1.) discard; // a sculpted bust edge
        float bx = uPart.x * smoothstep(-10., -4., vPos.z) + (abs(fract(vPos.z / 3.2) - .5) * 4. - 1.) * uPart.y * smoothstep(-6., -4., vPos.z);
        float line = uPart.z * smoothstep(-5., -3.5, vPos.z) * step(5., vPos.y) * (1. - smoothstep(.07, .24, abs(vPos.x - bx)));
        cap = vCap * uCap * (1. - .85 * line);
        // Lips are redder than the skin around them, and cheeks and nose a little flushed. Amounts chosen by eye.
        float lx = abs(vPos.x) / (uLips.x * 1.06), ly = vPos.y - uLips.y, edge = ly > 0. ? (1. - pow(min(lx, 1.), 1.7)) * 1.02 + .1 * exp(-pow((lx - .24) * 6., 2.)) - .06 : (1. - pow(min(lx, 1.), 2.2)) * 1.16;
        lips = (1. - smoothstep(edge - .16, edge + .06, abs(ly))) * (1. - smoothstep(.9, 1., lx)) * step(7.5, vPos.z);
        float flush = exp(-(pow(abs(vPos.x) - 4.3, 2.) * .16 + pow(vPos.y + 3.2, 2.) * .16)) * step(4., vPos.z);
        diffuseColor.rgb *= mix(vec3(1.), vec3(1.04, .9, .89), flush);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.86, .56, .56) + vec3(.022, .004, .006), lips * .85);
        diffuseColor.rgb = mix(diffuseColor.rgb, hairTone * 0.35, cap * 0.94);
        float neckline = -15.6 - .05 * vPos.z * abs(vPos.z) * .25 + .02 * vPos.x * vPos.x * (1. - smoothstep(8., 12., abs(vPos.x))) + smoothstep(8., 12., abs(vPos.x)) * 4.;
        cloth = smoothstep(.0, .12, neckline - vPos.y); diffuseColor.rgb = mix(diffuseColor.rgb, mix(uShirtA, uShirtB, uSplit * smoothstep(-.06, .06, vPos.x)) * (1. - .35 * smoothstep(.5, .25, abs(neckline - vPos.y - .3))), cloth);`)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(mix(roughnessFactor, .42, lips), 1., max(cap, cloth));')
        .replace('#include <opaque_fragment>', 'outgoingLight = mix(outgoingLight, hairTone * .22, cap * .7) * (1. - .62 * vDark * vec3(.86, 1., 1.05));\n#include <opaque_fragment>');
    };
    const eye = new THREE.MeshStandardMaterial({ color: '#cfc6bc', roughness: 0.25 });
    eye.onBeforeCompile = (s) => {
      s.uniforms.eyeAt = this.eyeAt;
      s.vertexShader = 'varying vec3 vPos;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvPos = position;');
      s.fragmentShader = 'uniform vec3 eyeAt; varying vec3 vPos;\n' + s.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        float e = length(vec2(abs(vPos.x), vPos.y) - eyeAt.xy);
        if (vPos.z > eyeAt.z) diffuseColor.rgb = mix(vec3(.01), mix(vec3(.09, .04, .02), diffuseColor.rgb, smoothstep(.54, .6, e)), smoothstep(.2, .25, e));`);
    };
    this.group.add(new THREE.Mesh(this.bodyGeo, this.skin), new THREE.Mesh(this.eyeGeo, eye));
    this.setShape('average', 0);
  }
  static async load() { return new Head(await (await fetch('./head.json')).json()); }
  get shapes() { return ['average', ...Object.keys(this.data.morphs)]; }
  /** Tint the scalp out to the current hairline. */
  setEdge(e: Edge, full = { edges: 1, crown: 1 }) {
    const cap = this.bodyGeo.getAttribute('cap') as THREE.BufferAttribute;
    for (let i = 0; i < cap.count; i++) { const [x, y, z] = this.base.subarray(i * 3, i * 3 + 3); cap.setX(i, isEar(x, y, z) || y < -10 ? 0 : THREE.MathUtils.smoothstep(inside(x, y, z, e), -0.02, 0.12) * thickness(x, y, z, e, full)); }
    cap.needsUpdate = true;
  }
  /** Darken skin where hair blocks the main light. */
  castShade(dark: (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number) {
    const s = this.bodyGeo.getAttribute('shade') as THREE.BufferAttribute; if (!this.nor) return;
    for (let i = 0; i < s.count; i++) { const k = i * 3; s.setX(i, this.pos[k + 1] < -30 ? 0 : dark(this.pos[k], this.pos[k + 1], this.pos[k + 2], this.nor[k], this.nor[k + 1], this.nor[k + 2])); }
    s.needsUpdate = true;
  }
  setHairTone(c: THREE.Color) { this.hairTone.value.copy(c); }

  setShape(name: string, amount: number) {
    this.pos.set(this.base);
    const m = this.data.morphs[name] ?? [];
    for (let i = 0; i < m.length; i += 4) for (let k = 0; k < 3; k++) this.pos[m[i] * 3 + k] += m[i + 1 + k] * amount;
    for (const g of [this.bodyGeo, this.eyeGeo]) { g.attributes.position.needsUpdate = true; g.computeVertexNormals(); }
    const box = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9];
    for (const i of this.data.eyes) if (this.pos[i * 3] > 0) for (let k = 0; k < 3; k++) { const v = this.pos[i * 3 + k]; box[k * 2] = Math.min(box[k * 2], v); box[k * 2 + 1] = Math.max(box[k * 2 + 1], v); }
    this.eyeAt.value.set((box[0] + box[1]) / 2, (box[2] + box[3]) / 2, (box[4] + box[5]) / 2);
    const at = (x: number, y: number, z: number) => { let best = 0, d = Infinity; for (let i = 0; i < this.base.length; i += 3) { const e = (this.base[i] - x) ** 2 + (this.base[i + 1] - y) ** 2 + (this.base[i + 2] - z) ** 2; if (e < d) { d = e; best = i; } } return best; };
    this.lipsAt.value.set(Math.abs(this.pos[at(2.18, -6.73, 8.37)]), this.pos[at(0, -6.73, 9.34) + 1]);
    this.nor = this.bodyGeo.attributes.normal.array as Float32Array;
    this.layGround();
    for (let e = 0; e < EL; e++) for (let a = 0; a < AZ; a++) {
      const el = -Math.PI / 2 + (Math.PI * e) / (EL - 1), az = -Math.PI + (2 * Math.PI * a) / AZ;
      this.radial[e * AZ + a] = this.cast(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az))?.t ?? 0;
    }
  }

  /** Height of the shoulders and chest under a point beside the neck, or -99 where there is no body. */
  private ground = new Float32Array(41 * 25).fill(-99);
  private layGround() {
    const p = this.pos, ix = this.data.body, G = this.ground; G.fill(-99);
    for (let t = 0; t < ix.length; t += 3) { // drop every triangle onto a 1 cm grid, keeping the highest surface below the jaw
      const a = ix[t] * 3, b = ix[t + 1] * 3, c = ix[t + 2] * 3; if (Math.max(p[a + 1], p[b + 1], p[c + 1]) > -10.8) continue;
      const d = (p[b] - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (p[b + 2] - p[a + 2]); if (Math.abs(d) < 1e-9) continue;
      for (let i = Math.max(-20, Math.ceil(Math.min(p[a], p[b], p[c]))); i <= Math.min(20, Math.max(p[a], p[b], p[c])); i++) for (let k = Math.max(-14, Math.ceil(Math.min(p[a + 2], p[b + 2], p[c + 2]))); k <= Math.min(10, Math.max(p[a + 2], p[b + 2], p[c + 2])); k++) {
        const u = ((i - p[a]) * (p[c + 2] - p[a + 2]) - (p[c] - p[a]) * (k - p[a + 2])) / d, v = ((p[b] - p[a]) * (k - p[a + 2]) - (i - p[a]) * (p[b + 2] - p[a + 2])) / d; if (u < 0 || v < 0 || u + v > 1) continue;
        const n = (k + 14) * 41 + i + 20; G[n] = Math.max(G[n], p[a + 1] + u * (p[b + 1] - p[a + 1]) + v * (p[c + 1] - p[a + 1]));
      }
    }
  }
  shoulder(x: number, z: number): number {
    const a = x + 20, b = z + 14; if (a < 0 || b < 0 || a >= 40 || b >= 24) return -99;
    const i = a | 0, k = b | 0, u = a - i, v = b - k, G = this.ground, p = G[k * 41 + i], q = G[k * 41 + i + 1], r = G[k * 41 + 41 + i], s = G[k * 41 + 42 + i];
    return Math.min(p, q, r, s) < -90 ? -99 : (p * (1 - u) + q * u) * (1 - v) + (r * (1 - u) + s * u) * v;
  }

  /** Ray against the skin (Moller-Trumbore). Returns the farthest hit, or the nearest when `first` is set. */
  private cast(dx: number, dy: number, dz: number, ox = 0, oy = 0, oz = 0, first = false): { t: number; root: Root } | null {
    const p = this.pos, ix = this.data.body; let best: { t: number; root: Root } | null = null;
    for (let i = 0; i < ix.length; i += 3) {
      const a = ix[i] * 3, b = ix[i + 1] * 3, c = ix[i + 2] * 3;
      const e1x = p[b] - p[a], e1y = p[b + 1] - p[a + 1], e1z = p[b + 2] - p[a + 2];
      const e2x = p[c] - p[a], e2y = p[c + 1] - p[a + 1], e2z = p[c + 2] - p[a + 2];
      const hx = dy * e2z - dz * e2y, hy = dz * e2x - dx * e2z, hz = dx * e2y - dy * e2x;
      const det = e1x * hx + e1y * hy + e1z * hz; if (Math.abs(det) < 1e-9) continue;
      const sx = ox - p[a], sy = oy - p[a + 1], sz = oz - p[a + 2];
      const u = (sx * hx + sy * hy + sz * hz) / det; if (u < 0 || u > 1) continue;
      const qx = sy * e1z - sz * e1y, qy = sz * e1x - sx * e1z, qz = sx * e1y - sy * e1x;
      const v = (dx * qx + dy * qy + dz * qz) / det; if (v < 0 || u + v > 1) continue;
      const t = (e2x * qx + e2y * qy + e2z * qz) / det;
      if (t > 0 && (!best || (first ? t < best.t : t > best.t))) best = { t, root: { tri: i, b: [1 - u - v, u, v] } };
    }
    return best;
  }
  /** Skin point facing the viewer at (x, y), for placing eyebrows. */
  onFace(x: number, y: number) { const h = this.cast(0, 0, -1, x, y, 30, true); return h && this.place(h.root); }
  vertex(i: number) { return new THREE.Vector3().fromArray(this.pos, i * 3); }
  get lashes() { return this.data.lashes; }
  get eye() { return this.eyeAt.value; }
  /** `styled` lightens the scalp so the lines between braids show. */
  setPart(part: Part, styled = false) { this.partLine.value.set(PART_OFFSET[part], part === 'zigzag' ? 0.8 : 0, styled || part === 'none' || part === 'out' ? 0 : 1); this.capAmount.value = styled ? 0.3 : 1; }

  /** Random hair roots, even over the scalp's area and feathered at the hairline. */
  sprinkle(count: number, rand: () => number): Root[] {
    const p = this.base, ix = this.data.body, tris: number[] = [], sums: number[] = []; let sum = 0;
    const at = (i: number, b: number[]) => [0, 1, 2].map((k) => p[ix[i] * 3 + k] * b[0] + p[ix[i + 1] * 3 + k] * b[1] + p[ix[i + 2] * 3 + k] * b[2]);
    const el = (q: number[]) => inside(q[0], q[1], q[2], FULL_EDGE);
    for (let i = 0; i < ix.length; i += 3) {
      const c = at(i, [1 / 3, 1 / 3, 1 / 3]), r = Math.hypot(c[0], c[1], c[2]);
      if (c[1] < -9.5 || el(c) < -0.15 || isEar(c[0], c[1], c[2]) || Math.abs(this.skinRadius(c[0], c[1], c[2], r) - r) > 0.5) continue;
      const u = [0, 1, 2].map((k) => p[ix[i + 1] * 3 + k] - p[ix[i] * 3 + k]), v = [0, 1, 2].map((k) => p[ix[i + 2] * 3 + k] - p[ix[i] * 3 + k]);
      sum += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]); tris.push(i); sums.push(sum);
    }
    const out: Root[] = [];
    while (out.length < count) {
      const x = rand() * sum; let lo = 0, hi = sums.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (sums[m] < x) lo = m + 1; else hi = m; }
      let u = rand(), v = rand(); if (u + v > 1) { u = 1 - u; v = 1 - v; }
      const b: [number, number, number] = [1 - u - v, u, v], q = at(tris[lo], b);
      if (!isEar(q[0], q[1], q[2]) && el(q) > -0.02) out.push({ tri: tris[lo], b });
    }
    return out;
  }

  /** Evenly spread hair roots, stored on triangles so they follow the head when its shape changes. */
  scatter(count: number, jitter: number, rand: () => number): Root[] {
    const roots: Root[] = [], golden = Math.PI * (3 - Math.sqrt(5)), total = Math.round(count * 1.72);
    for (let i = 0; i < total; i++) {
      const y = 1 - (2 * (i + 0.5)) / total, el = Math.asin(y) + (rand() - 0.5) * jitter;
      let az = (i * golden + (rand() - 0.5) * jitter) % (2 * Math.PI); if (az > Math.PI) az -= 2 * Math.PI;
      if (inside(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az), FULL_EDGE) < 0.02 + rand() * 0.05) continue;
      const c = Math.cos(el), hit = this.cast(c * Math.sin(az), Math.sin(el), c * Math.cos(az));
      if (hit && !isEar(c * Math.sin(az) * hit.t, Math.sin(el) * hit.t, c * Math.cos(az) * hit.t)) roots.push(hit.root);
    }
    return roots;
  }
  place(r: Root): { p: THREE.Vector3; n: THREE.Vector3 } {
    const p = new THREE.Vector3(), n = new THREE.Vector3();
    for (let k = 0; k < 3; k++) {
      const v = this.data.body[r.tri + k] * 3;
      p.x += this.pos[v] * r.b[k]; p.y += this.pos[v + 1] * r.b[k]; p.z += this.pos[v + 2] * r.b[k];
      n.x += this.nor[v] * r.b[k]; n.y += this.nor[v + 1] * r.b[k]; n.z += this.nor[v + 2] * r.b[k];
    }
    n.normalize(); if (n.dot(p) < 0) n.negate();
    return { p, n };
  }
  skinRadius(x: number, y: number, z: number, r: number): number {
    const a = ((Math.atan2(x, z) + Math.PI) / (2 * Math.PI)) * AZ, e = ((Math.asin(Math.max(-1, Math.min(1, y / r))) + Math.PI / 2) / Math.PI) * (EL - 1);
    const a0 = Math.floor(a), e0 = Math.min(EL - 2, Math.floor(e)), fa = a - a0, fe = e - e0, R = this.radial;
    const i = a0 % AZ, j = (a0 + 1) % AZ;
    return (R[e0 * AZ + i] * (1 - fa) + R[e0 * AZ + j] * fa) * (1 - fe) + (R[(e0 + 1) * AZ + i] * (1 - fa) + R[(e0 + 1) * AZ + j] * fa) * fe;
  }
}
