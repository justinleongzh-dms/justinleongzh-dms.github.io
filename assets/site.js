// Page behaviour: light and dark, the scroll story, and starting each figure when it comes into view.
import { dmsFigure, countFigure, rootFigure, nameFigure } from './figures.js';
const $ = (s) => document.querySelector(s), root = document.documentElement;
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

$('.look').addEventListener('click', () => {
  const look = root.dataset.look === 'dark' ? 'light' : 'dark'; root.dataset.look = look;
  try { localStorage.setItem('look', look); } catch (e) { /* private window */ }
  dispatchEvent(new Event('look'));
});

document.querySelectorAll('.menu a').forEach(a => a.addEventListener('click', () => { $('.menu').open = false; }));
document.addEventListener('click', e => { if (!e.target.closest('.menu')) $('.menu').open = false; });

// The strand. Each text step has a number (data-p); between two steps the shape is in between.
const story = $('.story'), steps = [...document.querySelectorAll('.step')], bar = $('.bar');
let mids = [];
const measure = () => { mids = steps.map((s, i) => { const c = s.querySelector('.card'); const b = (c || s).getBoundingClientRect(); return i ? b.top + scrollY + b.height / 2 - innerHeight * (innerWidth < 820 ? 0.68 : 0.5) : 0; }); };
const progress = () => {
  let k = 0; while (k < mids.length - 2 && scrollY >= mids[k + 1]) k++;
  const f = (scrollY - mids[k]) / (mids[k + 1] - mids[k]);
  return Math.min(5, Math.max(0, k + Math.min(1, Math.max(0, (f - 0.16) / 0.68))));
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
    const { Strand } = await import('./strand.js'), c = $('#strand'), s = new Strand(c, { still });
    addEventListener('resize', () => s.resize()); s.p = progress();
    loop(c, (t, dt) => { s.p = still ? Math.round(progress()) : progress(); s.frame(t, dt); });
    window.__strand = s;
  } catch (e) { root.classList.add('no3d'); }
})();
later($('#bgl'), async () => { try { const { enzymeFigure } = await import('./enzyme.js'); enzymeFigure(loop, still); } catch (e) { root.classList.add('no3d'); } });
later($('#dms'), () => dmsFigure(still)); later($('#count'), () => countFigure(still)); rootFigure(); later($('#codes'), () => nameFigure(still));
