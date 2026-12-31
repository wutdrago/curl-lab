// Dev helper, loaded into the page by hand: renders several setups side by side for visual checks.
window.sheet = async (cases, w = 420, h = 420, cols = 3) => {
  const out = document.createElement('canvas'); out.width = w * cols; out.height = h * Math.ceil(cases.length / cols);
  const c = out.getContext('2d'), src = document.getElementById('view');
  const fire = (id, v) => { const e = document.getElementById(id); if (e.value === String(v)) return; e.value = v; e.dispatchEvent(new Event('input')); e.dispatchEvent(new Event('change')); };
  for (const [n, k] of cases.entries()) {
    document.getElementById('fresh').click();
    [...document.querySelectorAll('#types button')].find((b) => b.textContent === (k.type ?? '3B')).click();
    fire('cut', 'one');
    for (const [id, v] of Object.entries({ length: 28, rh: 45, hours: 0, iron: 185, wind: 0, clump: 60, edges: 100, crown: 100, grey: 0, pattern: 0, added: 0, light: 'studio', size: 'm', part: 'middle', cowlick: 'none', shape: 'average', ...k.set })) fire(id, v);
    if (k.cut) { fire('cut', k.cut); for (const [id, v] of Object.entries(k.then ?? {})) fire(id, v); }
    for (const id of k.click ?? []) document.getElementById(id).click();
    k.js?.(); lab.refresh();
    document.querySelector(`#views [data-v="${k.view ?? 0}"]`).click();
    lab.locks.reset(); for (let i = 0; i < 220; i++) lab.locks.step(1 / 60);
    if (k.ball) for (let n = 0; n < 4; n++) { for (const [g, cm] of lab.locks.cutsToBall({ x: 0, y: 2.5, z: -1 }, k.ball)) lab.setLength(g, Math.max(0.3, cm)); lab.refresh(); for (let i = 0; i < 90; i++) lab.locks.step(1 / 60); }
    lab.controls.target.set(...(k.look ?? [0, -7, 0])); lab.camera.position.set(...(k.cam ?? [33, 2, 104])); lab.controls.update();
    const ok = await Promise.race([new Promise((r) => requestAnimationFrame(() => { const s = src.height / h, sw = w * s; c.drawImage(src, (src.width - sw) / 2, 0, sw, src.height, (n % cols) * w, Math.floor(n / cols) * h, w, h); r(true); })), new Promise((r) => setTimeout(() => r(false), 3000))]);
    if (!ok) return 'page is not drawing (hidden tab?)';
    c.fillStyle = '#000'; c.font = '17px sans-serif'; const o = lab.locks.outline(), d = lab.describe(o); if (k.cut) c.fillText(`${d.name}: ${o.top.toFixed(0)}/${o.mid.toFixed(0)}/${o.low.toFixed(0)}, +${o.above.toFixed(1)}`, (n % cols) * w + 10, Math.floor(n / cols) * h + h - 12); c.fillText(k.name, (n % cols) * w + 10, Math.floor(n / cols) * h + 22);
  }
  let i = document.getElementById('sheet'); if (!i) { i = new Image(); i.id = 'sheet'; i.style = 'position:fixed;inset:0;width:100vw;height:100vh;object-fit:contain;background:#fff;z-index:9'; i.onclick = () => i.remove(); document.body.append(i); } i.src = out.toDataURL();
  return 'ok';
};
