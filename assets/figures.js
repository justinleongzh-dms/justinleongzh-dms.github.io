// The flat figures: counting molecules, and labeling a root.
const $ = (s) => document.querySelector(s);
const el = (n, a = {}, parent, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; parent?.append(e); return e; };
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

export function countFigure(still) {
  const svg = $('#count-svg'), range = $('#count input'), out = $('#count output'), note = $('#count-note'), RATE = .1, MOL = 300, X = (r) => 360 + (r - RATE) * 4300;
  const rows = [{ y: 176, t: 'Every read counted' }, { y: 396, t: 'Each molecule counted once' }];
  for (const r of rows) {
    r.band = el('rect', { y: r.y - 130, height: 130, rx: 8, fill: 'var(--bg2)', style: 'transition:x .6s,width .6s' }, svg);
    el('line', { x1: 20, x2: 700, y1: r.y, y2: r.y, stroke: 'var(--line)', 'stroke-width': 2 }, svg);
    el('text', { x: 20, y: r.y - 142, 'font-size': 21, class: 'big', 'font-weight': 600, fill: 'var(--ink)' }, svg, r.t); r.say = el('text', { x: 700, y: r.y - 142, 'text-anchor': 'end', 'font-size': 19, class: 'big', fill: 'var(--soft)' }, svg);
    r.dots = Array.from({ length: 100 }, () => el('circle', { r: 4.7, cx: 360, cy: r.y - 300, opacity: 0, style: 'transition:cy .6s cubic-bezier(.3,.9,.3,1),opacity .2s' }, svg));
  }
  const names = ['none', 'a few', 'many', 'a lot'], extra = [0, .5, 1.6, 4];
  const run = () => {
    const d = extra[+range.value], all = [], once = []; let reads = 0; out.textContent = names[+range.value];
    for (let e = 0; e < 100; e++) {
      let m = 0, c = 0, cm = 0;
      for (let i = 0; i < MOL; i++) { const hit = Math.random() < RATE ? 1 : 0; let k = 1; while (Math.random() < d / (1 + d)) k++; m += hit; c += k; cm += k * hit; }
      all.push(cm / c); once.push(m / MOL); reads += c / 100;
    }
    [[rows[0], all, reads], [rows[1], once, MOL]].forEach(([r, v, size]) => {
      const sd = Math.sqrt(RATE * (1 - RATE) / size), a = X(RATE - 1.96 * sd), b = X(RATE + 1.96 * sd), stack = {}; let inside = 0;
      r.band.setAttribute('x', a); r.band.setAttribute('width', b - a);
      v.sort((p, q) => p - q).forEach((x, i) => {
        const px = 360 + Math.round((X(x) - 360) / 14.333) * 14.333, k = stack[px] = (stack[px] || 0) + 1, ok = X(x) >= a && X(x) <= b, c = r.dots[i]; inside += ok;
        c.style.transition = 'none'; c.setAttribute('cx', px); c.setAttribute('cy', r.y - 130); c.setAttribute('opacity', 0); c.setAttribute('fill', ok ? 'var(--link)' : 'var(--lig)'); c.getBoundingClientRect();
        c.style.transition = still ? 'none' : `cy .5s cubic-bezier(.3,.9,.3,1) ${i * 6}ms,opacity .2s ${i * 6}ms`; c.setAttribute('cy', r.y - 7 - (k - 1) * 9.4); c.setAttribute('opacity', 1);
      }); r.say.textContent = `${inside} of 100 inside`;
    });
    note.textContent = 'A live simulation in your browser, not lab data. Each dot is one experiment. The band is where the statistics expect about 95 of 100. The top band is narrower because it treats every read as a new molecule.';
  };
  range.oninput = run; $('#count .go').onclick = run; run();
}

export function rootFigure() {
  const c = $('#root-c'), x = c.getContext('2d'), box = $('.labels'), note = $('#root-note');
  const kinds = [['air', 'Air space', '#ffc83a'], ['wall', 'Barrier layer', '#f0727c'], ['xy', 'Water vessel', '#4f7cff'], ['cor', 'Ordinary cell', '#4fb79a']];
  let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; const cells = [];
  const ring = (r0, r1, n, kind, off = 0) => { for (let i = 0; i < n; i++) { const a = (i + off) / n * Math.PI * 2, b = (i + 1 + off) / n * Math.PI * 2, j = () => (rnd() - .5) * (r1 - r0) * .16; cells.push({ kind, p: [[r0 + j(), a], [r1 + j(), a], [r1 + (r1 - r0) * .1, (a + b) / 2], [r1 + j(), b], [r0 + j(), b], [r0 + (r1 - r0) * .05, (a + b) / 2]] }); } };
  ring(440, 474, 70, 'cor'); ring(400, 438, 58, 'wall', .4);
  for (let k = 0; k < 10; k++) { const a = k / 10, w = 1 / 10; if (k % 2) { const A = a * Math.PI * 2 + .06, B = (a + w) * Math.PI * 2 - .06; cells.push({ kind: 'air', p: [[232, A + .05], [330, A], [394, A + .04], [396, (A + B) / 2], [392, B - .05], [318, B], [230, B - .04], [224, (A + B) / 2]] }); }
    else for (let q = 0; q < 4; q++) { const r0 = 224 + q * 43, m = 4 + (q > 1 ? 1 : 0); for (let i = 0; i < m; i++) { const A = (a + w * i / m) * Math.PI * 2, B = (a + w * (i + 1) / m) * Math.PI * 2, j = () => (rnd() - .5) * 8; cells.push({ kind: 'cor', p: [[r0 + j(), A], [r0 + 43 + j(), A], [r0 + 46, (A + B) / 2], [r0 + 43 + j(), B], [r0 + j(), B]] }); } } }
  ring(186, 220, 40, 'wall', .2); ring(156, 184, 34, 'cor'); ring(96, 154, 9, 'xy', .3); ring(60, 94, 14, 'cor'); ring(0.5, 58, 5, 'cor');
  for (const k of cells) { const pts = k.p.map(([r, a]) => [500 + r * Math.cos(a), 500 + r * Math.sin(a)]), m = pts.reduce((s, p) => [s[0] + p[0] / pts.length, s[1] + p[1] / pts.length], [0, 0]); const q = pts.map(p => { const l = Math.hypot(p[0] - m[0], p[1] - m[1]) || 1, f = Math.max(.6, 1 - 2.6 / l); return [m[0] + (p[0] - m[0]) * f, m[1] + (p[1] - m[1]) * f]; });
    const P = new Path2D(), mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; q.forEach((p, i) => { const a = q[(i + 1) % q.length], s = [p[0] + (a[0] - p[0]) * .18, p[1] + (a[1] - p[1]) * .18], e = [p[0] + (a[0] - p[0]) * .82, p[1] + (a[1] - p[1]) * .82]; i ? P.lineTo(...s) : P.moveTo(...s); P.lineTo(...e); const b = q[(i + 2) % q.length]; P.quadraticCurveTo(...a, a[0] + (b[0] - a[0]) * .18, a[1] + (b[1] - a[1]) * .18); }); P.closePath(); k.path = P; }
  let pick = kinds[0], down = false;
  const draw = () => { x.clearRect(0, 0, 1000, 1000); x.lineWidth = 2.2; x.strokeStyle = css('--edge'); for (const k of cells) { x.fillStyle = k.label ? k.label[2] : css('--bg2'); x.fill(k.path); x.stroke(k.path); } };
  const btns = [...box.querySelectorAll('[data-k]')], all = box.querySelector('.ans'); let shown = false;
  btns.forEach((b, i) => { b.onclick = () => { pick = kinds[i]; btns.forEach(o => o.setAttribute('aria-pressed', o === b)); }; });
  all.onclick = () => { shown = !shown; cells.forEach(k => { k.label = shown ? kinds.find(q => q[0] === k.kind) : null; }); all.textContent = shown ? 'Clear' : 'Show the answer'; draw(); say(); if (shown) note.textContent = 'The full answer. Press Clear to try it yourself.'; };
  const say = () => { const d = cells.filter(k => k.label), ok = d.filter(k => k.label[0] === k.kind).length; note.textContent = d.length ? `${d.length} of ${cells.length} cells labeled, ${ok} of them right. Now picture doing it for a whole set of images.` : 'A drawing, not a real image.'; };
  const paint = (e) => { const b = c.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * 1000, py = (e.clientY - b.top) / b.height * 1000, h = cells.find(k => x.isPointInPath(k.path, px, py)); if (h && h.label !== pick) { h.label = pick; draw(); say(); } };
  c.addEventListener('pointerdown', e => { down = true; paint(e); }); c.addEventListener('pointermove', e => down && paint(e)); addEventListener('pointerup', () => down = false); addEventListener('look', draw); draw();
}
