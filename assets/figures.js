// The flat figures: DMS and ligand, counting molecules, label a root, a name as RNA.
const $ = (s) => document.querySelector(s);
const el = (n, a = {}, parent, text) => { const e = document.createElementNS('http://www.w3.org/2000/svg', n); for (const k in a) e.setAttribute(k, a[k]); if (text != null) e.textContent = text; parent?.append(e); return e; };
const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();

export function dmsFigure(still) {
  const svg = $('#dms-svg'), seq = 'GGCACAACGUCGACAAUACGACACAGUGCC', n = 30;
  const react = { 5: .75, 6: .9, 7: .55, 12: .85, 13: .5, 14: .95, 15: .8, 17: .7, 22: .8, 23: .5, 24: .95 }, pocket = [5, 6, 7, 22, 23, 24];
  const XY = (i) => {
    if (i >= 12 && i <= 17) { const a = (-100 + (i - 12) * 40) * Math.PI / 180; return [604 + 66 * Math.cos(a), 120 + 66 * Math.sin(a)]; }
    const col = i < 12 ? i : 29 - i, out = pocket.includes(i) ? (i === 6 || i === 23 ? 34 : 22) : 0; return [42 + col * 45, i < 12 ? 84 - out : 156 + out];
  };
  const pairs = [[0, 29], [1, 28], [2, 27], [3, 26], [4, 25], [8, 21], [9, 20], [10, 19], [11, 18]];
  for (const [a, b] of pairs) { const p = XY(a), q = XY(b); el('line', { x1: p[0], y1: p[1], x2: q[0], y2: q[1], stroke: 'var(--line)', 'stroke-width': 5 }, svg); }
  el('path', { d: seq.split('').map((_, i) => (i ? 'L' : 'M') + XY(i).map(v => v.toFixed(1))).join(''), fill: 'none', stroke: 'var(--cobalt)', 'stroke-width': 7, 'stroke-linejoin': 'round', style: 'stroke:var(--link)' }, svg);
  const lig = el('g', { style: 'transition:transform .8s cubic-bezier(.2,.8,.2,1),opacity .5s;opacity:0;transform:translate(312px,-60px)' }, svg);
  el('path', { d: 'M0-26L23-13V13L0 26L-23 13V-13Z', fill: 'var(--lig)' }, lig);
  const marks = [], bars = [], base = 520, bw = 720 / n;
  for (let i = 0; i < n; i++) {
    const [x, y] = XY(i); marks[i] = el('circle', { cx: x, cy: y, r: 0, fill: pocket.includes(i) ? 'var(--lig)' : 'var(--dms)', style: 'transition:r .5s' }, svg);
    el('circle', { cx: x, cy: y, r: 14, fill: 'var(--paper)', stroke: 'var(--link)', 'stroke-width': 2 }, svg); el('text', { x, y: y + 5.5, 'text-anchor': 'middle', 'font-size': 16, 'font-weight': 600, fill: 'var(--ink)', 'font-family': 'var(--mono)' }, svg, seq[i]);
    bars[i] = el('rect', { x: i * bw + 3, width: bw - 6, y: base - 2, height: 2, rx: 3, fill: pocket.includes(i) ? 'var(--lig)' : 'var(--dms)', style: `transition:y .6s cubic-bezier(.2,.8,.2,1) ${i * 8}ms,height .6s cubic-bezier(.2,.8,.2,1) ${i * 8}ms` }, svg);
    el('text', { x: (i + .5) * bw, y: base + 24, 'text-anchor': 'middle', 'font-size': 15, class: 'lets', fill: 'var(--soft)', 'font-family': 'var(--mono)' }, svg, seq[i]);
  }
  el('text', { x: 4, y: 278, 'font-size': 17, class: 'big', fill: 'var(--soft)' }, svg, 'How often each letter was marked (pocket in pink)');
  const btn = $('.dmsb'), range = $('#dms input'), out = $('#dms output');
  const draw = () => {
    const on = btn.getAttribute('aria-pressed') === 'true', L = +range.value / 100, f = L / (L + .18) * 1.18;
    for (let i = 0; i < n; i++) { let v = /[AC]/.test(seq[i]) ? (react[i] ?? .04) : 0; if (pocket.includes(i)) v *= 1 - .9 * f; if (!on) v = 0; const h = Math.max(2, v * 200); bars[i].setAttribute('y', base - h); bars[i].setAttribute('height', h); marks[i].setAttribute('r', v > .1 ? 15 + v * 10 : 0); }
    lig.style.opacity = L ? .35 + .65 * f : 0; lig.style.transform = L ? 'translate(312px,120px)' : 'translate(312px,-60px)';
    out.textContent = !L ? 'none' : L < .34 ? 'a little' : L < .7 ? 'some' : 'plenty'; btn.textContent = on ? 'Remove DMS' : 'Add DMS';
  };
  btn.onclick = () => { btn.setAttribute('aria-pressed', btn.getAttribute('aria-pressed') !== 'true'); draw(); }; range.oninput = () => { if (+range.value && btn.getAttribute('aria-pressed') !== 'true') btn.setAttribute('aria-pressed', 'true'); draw(); };
  draw(); setTimeout(() => btn.getAttribute('aria-pressed') === 'false' && btn.click(), still ? 0 : 900);
}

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
  const draw = () => { x.clearRect(0, 0, 1000, 1000); x.lineWidth = 2.2; x.strokeStyle = css('--bar'); for (const k of cells) { x.fillStyle = k.label ? k.label[2] : css('--bg2'); x.fill(k.path); x.stroke(k.path); } };
  const btns = [...box.querySelectorAll('[data-k]')], all = box.querySelector('.ans'); let shown = false;
  btns.forEach((b, i) => { b.onclick = () => { pick = kinds[i]; btns.forEach(o => o.setAttribute('aria-pressed', o === b)); }; });
  all.onclick = () => { shown = !shown; cells.forEach(k => { k.label = shown ? kinds.find(q => q[0] === k.kind) : null; }); all.textContent = shown ? 'Clear' : 'Show the answer'; draw(); say(); if (shown) note.textContent = 'The full answer. Press Clear to try it yourself.'; };
  const say = () => { const d = cells.filter(k => k.label), ok = d.filter(k => k.label[0] === k.kind).length; note.textContent = d.length ? `${d.length} of ${cells.length} cells labeled, ${ok} of them right. Now picture doing it for a whole set of images.` : 'A drawing, not a real image.'; };
  const paint = (e) => { const b = c.getBoundingClientRect(), px = (e.clientX - b.left) / b.width * 1000, py = (e.clientY - b.top) / b.height * 1000, h = cells.find(k => x.isPointInPath(k.path, px, py)); if (h && h.label !== pick) { h.label = pick; draw(); say(); } };
  c.addEventListener('pointerdown', e => { down = true; paint(e); }); c.addEventListener('pointermove', e => down && paint(e)); addEventListener('pointerup', () => down = false); addEventListener('look', draw); draw();
}

export function nameFigure(still) {
  const svg = $('#nm-svg'), input = $('#nm'), radio = $('#nm-radio');
  const words = 'Alfa Bravo Charlie Delta Echo Foxtrot Golf Hotel India Juliett Kilo Lima Mike November Oscar Papa Quebec Romeo Sierra Tango Uniform Victor Whiskey X-ray Yankee Zulu'.split(' ');
  const mate = { A: 'U', U: 'A', G: 'C', C: 'G' }, tone = { A: '#f6f5ff', C: '#c9d3ff', G: '#ffc83a', U: '#ffb3a6' };
  const draw = () => {
    const typed = input.value.trim(), name = typed.normalize('NFD').toUpperCase().replace(/Ø/g, 'O').replace(/Ł/g, 'L').replace(/Æ/g, 'AE').replace(/[^A-Z]/g, '').slice(0, 12); svg.replaceChildren(); radio.textContent = name ? [...name].map(l => words[l.charCodeAt(0) - 65]).join(', ') + '.' : typed ? 'This one only works with the letters A to Z.' : 'Type a name above.'; if (!name) return;
    const code = [...name].map(l => { const v = l.charCodeAt(0) - 65 + 19; return 'ACGU'[v >> 4] + 'ACGU'[(v >> 2) & 3] + 'ACGU'[v & 3]; }).join(''), n = code.length;
    const up = innerWidth < 820;                          // on a phone the hairpin stands upright
    const d = up ? 34 : Math.min(64, 930 / n), start = up ? 24 : (1100 - d * n - 80) / 2 + d / 2, r = up ? 14.5 : Math.min(17, d * .44), end = start + d * (n - 1);
    const at = (along, across) => up ? [across + 35, along] : [along, across];
    svg.setAttribute('viewBox', up ? `0 0 360 ${end + 130}` : '0 0 1100 250');
    const put = (along, across, b, from, wait) => {
      const [x, y] = at(along, across), [fx, fy] = at(along, from), g = el('g', { style: `transform:translate(${still ? x : fx}px,${still ? y : fy}px);transition:transform .8s cubic-bezier(.2,.8,.2,1) ${wait}ms` }, svg);
      el('circle', { r, fill: tone[b] }, g); el('text', { y: r * .36, 'text-anchor': 'middle', 'font-size': r * 1.15, 'font-weight': 600, fill: '#141a4a', 'font-family': 'var(--mono)' }, g, b);
      requestAnimationFrame(() => requestAnimationFrame(() => g.style.transform = `translate(${x}px,${y}px)`));
    };
    el('path', { d: `M${at(start, 92)}L${at(end, 92)}A68 68 0 1 ${up ? 0 : 1} ${at(end, 202)}L${at(start, 202)}`, fill: 'none', stroke: '#8f9cff', 'stroke-width': 3 }, svg);
    [...code].forEach((b, i) => {
      const s = start + i * d, [x1, y1] = at(s, 92), [x2, y2] = at(s, 202); el('line', { x1, y1, x2, y2, stroke: '#8f9cff', 'stroke-width': 3, opacity: .7 }, svg);
      put(s, 92, b, 92, 0); put(s, 202, mate[b], 290, (n - i) * 35);
      if (i % 3 === 1) { const [x, y] = at(s, up ? 40 : 48); el('text', { x, y: y + (up ? 11 : 0), 'text-anchor': 'middle', 'font-size': 34, fill: '#ffc83a', 'font-family': 'var(--disp)' }, svg, name[(i - 1) / 3]); }
    });
    [...'GAAA'].forEach((b, i) => { const a = (-126 + (i + 1) * 50.4) * Math.PI / 180, v = 147 + 68 * Math.sin(a); put(end + 40 + 68 * Math.cos(a), v, b, v, 0); });
  };
  input.addEventListener('input', draw); matchMedia('(max-width:819px)').addEventListener('change', draw); draw();
}
