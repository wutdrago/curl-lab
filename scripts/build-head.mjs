// Builds public/head.json from MakeHuman's CC0 base mesh and head-shape targets.
// Output is in centimetres, y up, z towards the face.
import { writeFile } from 'node:fs/promises';
const ROOT = 'https://raw.githubusercontent.com/makehumancommunity/makehuman/HEAD/makehuman/data/';
const SHAPES = ['oval', 'round', 'square', 'rectangular', 'diamond', 'triangular', 'invertedtriangular'];
const get = async (p) => {
  const r = await fetch(ROOT + p);
  if (!r.ok) throw new Error(`${r.status} for ${p}`);
  return r.text();
};
const parseTarget = (t) => t.split('\n').filter((l) => l && l[0] !== '#').map((l) => l.trim().split(/\s+/).map(Number));

const verts = [], faces = { body: [], eyes: [] }, lashFaces = {};
let group = '';
for (const line of (await get('3dobjs/base.obj')).split('\n')) {
  if (line.startsWith('v ')) verts.push(line.trim().split(/\s+/).slice(1, 4).map(Number));
  else if (line.startsWith('g ')) group = line.slice(2).trim();
  else if (line.startsWith('f ')) {
    const key = group === 'body' ? 'body' : /^helper-[lr]-eye$/.test(group) ? 'eyes' : null;
    if (/eyelashes/.test(group)) (lashFaces[group] ??= []).push(line.trim().split(/\s+/).slice(1).map((s) => parseInt(s) - 1));
    if (key) faces[key].push(line.trim().split(/\s+/).slice(1).map((s) => parseInt(s) - 1));
  }
}
// The raw base mesh is an abstract mannequin. Averaging every ancestry/sex target
// gives a neutral adult instead of defaulting to any one group.
const macros = ['african', 'asian', 'caucasian'].flatMap((r) => ['female', 'male'].map((s) => `${r}-${s}-young`));
for (const m of macros)
  for (const [i, x, y, z] of parseTarget(await get(`targets/macrodetails/${m}.target`))) {
    verts[i][0] += x / macros.length; verts[i][1] += y / macros.length; verts[i][2] += z / macros.length;
  }
const top = Math.max(...faces.body.flat().map((i) => verts[i][1]));
const CUT = 4.0; // dm below the crown: keeps head, neck and collar (the app trims a smooth edge)
const keep = (f) => f.every((i) => verts[i][1] > top - CUT && Math.abs(verts[i][0]) < 2.0);
const map = new Map(), positions = [];
const headVerts = faces.body.flat().filter((i) => verts[i][1] > top - 2.2);
const mean = (k) => { const v = headVerts.map((i) => verts[i][k]); return (Math.min(...v) + Math.max(...v)) / 2; };
const origin = [0, top - 1.05, mean(2) - 0.05];
const id = (i) => {
  if (!map.has(i)) { map.set(i, map.size); positions.push(...verts[i].map((c, k) => +((c - origin[k]) * 10).toFixed(4))); }
  return map.get(i);
};
const tris = (fs) => fs.flatMap((f) => (f.length === 4 ? [f[0], f[1], f[2], f[0], f[2], f[3]] : f).map(id));
const body = tris(faces.body.filter(keep)), eyes = tris(faces.eyes);
// Eyelash guides: root and tip vertex pairs along each lid, ordered across the eye.
const lashes = Object.entries(lashFaces).map(([name, fs]) => {
  const vs = [...new Set(fs.flat())], sx = Math.sign(verts[vs[0]][0]);
  const eye = [...new Set(faces.eyes.flat())].filter((i) => Math.sign(verts[i][0]) === sx);
  const c = [0, 1, 2].map((k) => { const v = eye.map((i) => verts[i][k]); return (Math.min(...v) + Math.max(...v)) / 2; });
  const rad = (i) => Math.hypot(...verts[i].map((v, k) => v - c[k])), xs = vs.map((i) => verts[i][0]), lo = Math.min(...xs), hi = Math.max(...xs), pairs = [];
  for (let b = 0; b < 11; b++) {
    const bin = vs.filter((i) => verts[i][0] >= lo + ((hi - lo) * b) / 11 - 1e-6 && verts[i][0] <= lo + ((hi - lo) * (b + 1)) / 11 + 1e-6).sort((p, q) => rad(p) - rad(q));
    if (bin.length > 1) pairs.push(id(bin[0]), id(bin.at(-1)));
  }
  const up = pairs.reduce((t, i, k) => t + (k % 2 ? 1 : -1) * positions[i * 3 + 1], 0) > 0;
  console.log(name, up ? 'upper' : 'lower', pairs.length / 2, 'root r', rad(vs.sort((p, q) => rad(p) - rad(q))[0]).toFixed(3));
  return { up, pairs };
});
const morphs = {};
for (const s of SHAPES)
  morphs[s] = parseTarget(await get(`targets/head/head-${s}.target`)).filter(([i]) => map.has(i))
    .flatMap(([i, x, y, z]) => [map.get(i), +(x * 10).toFixed(4), +(y * 10).toFixed(4), +(z * 10).toFixed(4)]);
await writeFile(new URL('../public/head.json', import.meta.url), JSON.stringify({ positions, body, eyes, lashes, morphs }));
const ax = (k) => { const v = positions.filter((_, i) => i % 3 === k); return [Math.min(...v), Math.max(...v)]; };
console.log({ verts: map.size, bodyTris: body.length / 3, eyeTris: eyes.length / 3, x: ax(0), y: ax(1), z: ax(2) },
  Object.fromEntries(Object.entries(morphs).map(([k, v]) => [k, v.length / 4])));
