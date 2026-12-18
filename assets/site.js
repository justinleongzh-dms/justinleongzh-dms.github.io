// Page behaviour: light and dark, the scroll story, and starting each figure when it comes into view.
const $ = (s) => document.querySelector(s), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

$('.look').addEventListener('click', () => {
  const look = root.dataset.look === 'dark' ? 'light' : 'dark'; root.dataset.look = look;
  try { localStorage.setItem('look', look); } catch (e) { /* private window */ }
  dispatchEvent(new Event('look'));
});

document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => { $('.menu').open = false; }));
document.addEventListener('click', e => { if (!e.target.closest('.menu')) $('.menu').open = false; });

// The story. The RNA folds a little between one text step and the next.
const story = $('.story'), about = $('#about'), steps = [...document.querySelectorAll('.step:not(.open)')], bar = $('.bar');
let mids = [], turnAt = 0;
const measure = () => {
  mids = steps.map(s => { const b = s.querySelector('.card').getBoundingClientRect(); return b.top + scrollY + b.height / 2 - innerHeight * (innerWidth < 820 && innerHeight > 520 ? 0.62 : 0.5); }); mids.unshift(mids[0] - innerHeight * 0.8);
  const a = about.getBoundingClientRect(); turnAt = a.top + scrollY + a.height / 2 - innerHeight / 2;
};
const progress = () => {
  let k = 0; while (k < mids.length - 2 && scrollY >= mids[k + 1]) k++;
  const f = (scrollY - mids[k]) / (mids[k + 1] - mids[k]);
  return Math.min(5, Math.max(0, k + Math.min(1, Math.max(0, (f - 0.14) / 0.7))));
};
const onScroll = () => { bar.classList.toggle('in', scrollY > innerHeight * 0.5); bar.classList.toggle('off', story.getBoundingClientRect().bottom < 90); };
addEventListener('scroll', onScroll, { passive: true }); addEventListener('resize', measure); measure(); onScroll(); document.fonts?.ready.then(measure);

const loop = (el, draw) => {                        // draw only while the figure is on screen
  let on = false, last = 0;
  const tick = (t) => { if (!on) return; draw(t / 1000, Math.max(0.001, (t - last) / 1000)); last = t; requestAnimationFrame(tick); };
  new IntersectionObserver(([e]) => { const was = on; on = e.isIntersecting; if (on && !was) { last = performance.now(); requestAnimationFrame(tick); } }).observe(el);
};
const later = (el, fn) => { const o = new IntersectionObserver(([e]) => { if (e.isIntersecting) { o.disconnect(); fn(); } }, { rootMargin: '300px' }); o.observe(el); };

(async () => {
  try {
    const { Strand, describe, SEQ, NIGHT } = await import('./strand.js'), { LETTER } = await import('./molecule.js'), c = $('#strand'), tag = $('.tag'), track = $('.track'); let s;
    // the sequence along the bottom: each letter lights up when its arm has folded
    track.innerHTML = [...SEQ].map(l => `<i style="--c:${LETTER[l]}">${l}</i>`).join(''); const lets = [...track.children];
    const onHover = (i) => {
      lets.forEach((l, k) => l.classList.toggle('hot', k === i)); tag.hidden = i < 0; if (i < 0) return;
      const d = describe(i); tag.innerHTML = `<b style="color:${LETTER[d.letter]}">${d.letter}${d.n}</b> ${d.where}<br>${d.pair ? 'pairs with ' + d.pair : 'not paired in a stem'}`;
    };
    s = new Strand(c, { still, onHover }); window.__strand = s; addEventListener('resize', () => s.resize());
    lets.forEach((l, i) => { l.addEventListener('pointerenter', () => s.show(i)); l.addEventListener('pointerleave', () => s.show(-1)); });
    const [thin, full] = $('#solid').children; [thin, full].forEach(b => { b.onclick = () => { thin.setAttribute('aria-pressed', b === thin); full.setAttribute('aria-pressed', b === full); s.solid(b === full); }; });
    loop(c, (t, dt) => {
      s.opening(scrollY < turnAt, 0); if (!s.open) s.p = still ? Math.round(progress()) : progress(); s.frame(t, dt);
      lets.forEach((l, i) => { const on = s.lit[i] > 0.28; if (l.on !== on) { l.on = on; l.classList.toggle('on', on); } });
      if (s.hot >= 0) { const [x, y] = s.where(s.hot); tag.style.transform = `translate(${Math.min(Math.max(x + 26, 8), innerWidth - 230)}px,${Math.max(70, y - 66)}px)`; }
    });
  } catch (e) { console.error(e); root.classList.add('no3d'); }
})();
later($('#bgl'), async () => { try { const { enzymeFigure } = await import('./enzyme.js'); enzymeFigure(loop, still); } catch (e) { root.classList.add('no3d'); } });
// each figure loads on its own, so one lost file on a weak connection can't stop the others
const figure = async (file, start) => { try { start(await import(file)); } catch (e) { console.error(e); } };
later($('#dms'), () => figure('./hairpin.js', m => m.hairpinFigure()));
later($('#count'), () => figure('./figures.js', m => m.countFigure(still)));
later($('#root-c'), () => figure('./figures.js', m => m.rootFigure()));
// gallery: photos are dealt into columns, each to the shortest one, so they read newest first from left to right
const wall = document.querySelector('.wall');
const photos = [...wall.children];
const deal = () => {
  const n = innerWidth <= 820 ? 2 : 3;
  if (wall.dataset.n == n) return;
  wall.dataset.n = n;
  wall.classList.add('rows');
  wall.textContent = '';
  const cols = [];
  const tall = [];
  for (let i = 0; i < n; i++) { cols.push(wall.appendChild(document.createElement('div'))); tall.push(0); }
  photos.forEach(f => {
    const i = tall.indexOf(Math.min(...tall));
    const img = f.querySelector('img');
    cols[i].append(f);
    tall[i] += img.height / img.width + 0.2;   // its shape, plus room for the caption
  });
};
deal();
addEventListener('resize', deal);
// a photo opens large; a click, a tap or Esc closes it
const big = document.createElement('dialog');
big.className = 'lightbox';
big.innerHTML = '<img alt=""><p></p>';
document.body.append(big);
big.addEventListener('click', () => big.close());
wall.querySelectorAll('a').forEach(a => a.addEventListener('click', e => {
  if (!big.showModal) return;   // very old browsers just open the photo file
  e.preventDefault();
  const img = big.firstChild;
  img.src = a.href;
  img.alt = a.firstChild.alt;
  big.lastChild.textContent = a.parentNode.querySelector('figcaption').textContent;
  big.classList.toggle('long', a.hasAttribute('data-long'));
  big.showModal();
  big.scrollTop = 0;
}));
// the robot clip plays only while it is on screen; a click pauses it
const clip = document.querySelector('.robot video');
if (matchMedia('(prefers-reduced-motion:reduce)').matches) clip.controls = true;
else {
  let held = false;
  new IntersectionObserver(([e]) => { if (e.isIntersecting && !held) clip.play().catch(() => { clip.controls = true; }); else clip.pause(); }, { threshold: 0.5 }).observe(clip);
  clip.addEventListener('click', () => { held = !clip.paused; if (held) clip.pause(); else clip.play(); });
}
// the menu marks the part of the page you are in: the last heading that has passed two fifths of the way down the screen
const links = [...document.querySelectorAll('.bar nav a, .menu div a')];
const parts = [...document.querySelectorAll('.bar nav a')].map(a => document.querySelector(a.hash));
const mark = () => {
  let now = '';
  for (const p of parts) if (p.getBoundingClientRect().top <= innerHeight * 0.4) now = '#' + p.id;
  if (innerHeight + scrollY >= root.scrollHeight - 4) now = '#contact';   // the end of the page
  links.forEach(a => { if (a.hash === now) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current'); });
};
addEventListener('scroll', mark, { passive: true });
addEventListener('resize', mark);
mark();
