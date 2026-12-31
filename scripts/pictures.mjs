// Remakes the small pictures in public/pics. Run it with the dev server on, then paste the printed line into the app's browser console. Takes about two minutes.
import http from 'node:http'; import fs from 'node:fs'; const PORT = 5199, dir = new URL('../public/pics/', import.meta.url);
async function make(port, only) {
  const { lab } = window, small = Object.assign(document.createElement('canvas'), { width: 264, height: 264 }), wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const P = { yaw: 0.5, pitch: 0.07, dist: 84, y: -6 }, poses = { puff: { ...P, yaw: 0.95, dist: 96, y: -3 }, low: { ...P, yaw: 0.95 } };
  const snap = async (name, look) => {
    if (only && !only.includes(name)) return;
    lab.LOOKS.tmp = look; lab.start('tmp'); delete lab.LOOKS.tmp; if (lab.CUTS[look.cut].ball && look.type >= '3C') { const t = performance.now(); while (performance.now() - t < 6500) { for (let i = 0; i < 6; i++) lab.locks.step(1 / 60); await wait(0); } } // keep hair falling while it is trimmed, even in a slow tab
    for (let i = 0; i < 130; i++) { lab.locks.step(1 / 60); if (i % 40 === 39) await wait(0); }
    lab.strands.upload(); lab.shadeSkin(); const img = new Image(); img.src = lab.photo(700, poses[look.style] ?? P); await img.decode();
    const c = small.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(img, 0, 0, 264, 264); const blob = await new Promise((r) => small.toBlob(r, 'image/webp', 0.84));
    await fetch(`http://127.0.0.1:${port}/${name}.webp`, { method: 'POST', body: new Blob([blob], { type: 'text/plain' }) });
  };
  for (const [k, l] of Object.entries(lab.LOOKS)) await snap(`look-${k}`, { ...l });
  for (const [f, type, skin, hair] of [[2, '2B', 5, 2], [3, '3B', 7, 1], [4, '4B', 8, 0]]) {
    for (const cut in lab.CUTS) await snap(`cut-${f}-${cut}`, { type, cut, style: 'loose', skin, hair, part: lab.CUTS[cut].afro && f === 4 ? 'out' : 'middle' });
    for (const style in lab.STYLES) await snap(`style-${f}-${style}`, { type, cut: 'one', style, skin, hair, part: 'middle', length: 26 });
  }
  await fetch(`http://127.0.0.1:${port}/done`, { method: 'POST' });
}
fs.mkdirSync(dir, { recursive: true });
http.createServer((q, r) => {
  r.setHeader('Access-Control-Allow-Origin', '*'); const name = q.url.slice(1), parts = []; q.on('data', (d) => parts.push(d));
  q.on('end', () => { r.end('ok'); if (q.method !== 'POST') return; if (name === 'done') { console.log('Done.'); process.exit(); } if (/^[a-zA-Z0-9-]+\.webp$/.test(name)) { fs.writeFileSync(new URL(name, dir), Buffer.concat(parts)); console.log(name); } });
}).listen(PORT, '127.0.0.1', () => console.log(`This changes the hair on screen, so save anything you want to keep first.\n\n(${make})(${PORT})\n`));
