// Eyebrows and eyelashes: small tapered ribbons rebuilt whenever the head changes shape.
import * as THREE from 'three';
import type { Head } from './head.ts';

export class FaceHair {
  readonly mesh = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ roughness: 0.75, side: THREE.DoubleSide }));
  setTone(c: THREE.Color) { this.mesh.material.color.copy(c).multiplyScalar(0.45); }

  rebuild(head: Head, rand: () => number) {
    const pos: number[] = [], ix: number[] = [], V = THREE.Vector3;
    const hair = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, width: number, face: THREE.Vector3) => {
      const S = 5, p = new V(), t = new V(), side = new V(), base = pos.length / 3;
      for (let i = 0; i <= S; i++) {
        const u = i / S, k = 1 - u;
        p.set(0, 0, 0).addScaledVector(a, k * k).addScaledVector(b, 2 * u * k).addScaledVector(c, u * u);
        t.set(0, 0, 0).addScaledVector(b, 2 * k).addScaledVector(a, -2 * k).addScaledVector(c, 2 * u).addScaledVector(b, -2 * u);
        side.crossVectors(t, face).normalize().multiplyScalar((width / 2) * (1 - 0.85 * u * u));
        pos.push(p.x - side.x, p.y - side.y, p.z - side.z, p.x + side.x, p.y + side.y, p.z + side.z);
        if (i < S) { const q = base + i * 2; ix.push(q, q + 1, q + 2, q + 2, q + 1, q + 3); }
      }
    };
    const eye = head.eye, mix = (a: number, b: number, t: number) => a + (b - a) * t;
    for (const sx of [1, -1]) for (let i = 0; i < 420; i++) {
      // Brow shape in eye-relative centimetres, placed by eye: full inner end, arch two thirds out, thin tail.
      const t = Math.pow(rand(), 0.9), v = rand() * 2 - 1, x = mix(-1.7, 2.75, t);
      const arch = 1.5 + 0.62 * Math.sin(Math.min(1, t / 0.68) * Math.PI * 0.5) - Math.max(0, t - 0.68) * 2.3, half = mix(0.4, 0.1, t ** 1.3) * Math.min(1, 0.45 + t * 5);
      const s = head.onFace(sx * (eye.x + x), eye.y + arch + v * half); if (!s) continue;
      const lean = mix(1.25, -0.42, Math.min(1, t * 1.7) ** 0.6) - v * 0.35 + (rand() - 0.5) * 0.35, len = mix(0.72, 0.5, t) * (0.75 + rand() * 0.4);
      const d = new V(sx * Math.cos(lean), Math.sin(lean), 0); d.addScaledVector(s.n, -d.dot(s.n)).normalize();
      const a = s.p.clone().addScaledVector(s.n, 0.005), b = a.clone().addScaledVector(d, len * 0.5).addScaledVector(s.n, 0.07), c = a.clone().addScaledVector(d, len).addScaledVector(s.n, 0.03);
      c.x += sx * 0.05; hair(a, b, c, 0.032, s.n);
    }
    const front = new V(0, 0.25, 1).normalize();
    for (const { up, pairs } of head.lashes) {
      const G = pairs.length / 2 - 1;
      for (let i = 0, n = up ? 95 : 46; i < n; i++) {
        const f = ((i + rand() * 0.8) / n) * G, k = Math.min(G - 1, Math.floor(f)), w = f - k;
        const a = head.vertex(pairs[k * 2]).lerp(head.vertex(pairs[k * 2 + 2]), w), c = head.vertex(pairs[k * 2 + 1]).lerp(head.vertex(pairs[k * 2 + 3]), w);
        c.lerp(a, rand() * 0.3); c.x += (rand() - 0.5) * 0.08;
        const b = a.clone().lerp(c, 0.55); b.y += up ? -0.1 : 0.05; b.z += 0.05; // curl
        hair(a, b, c, up ? 0.03 : 0.02, front);
      }
    }
    const g = this.mesh.geometry; g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(ix); g.computeVertexNormals();
  }
}
