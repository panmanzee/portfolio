import gsap from 'gsap';
import { view, notify } from '../scene/store';
import { isPlainMode, onPlainChange } from './motion';

const html = document.documentElement;
const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!;
const slides = [...document.querySelectorAll<HTMLElement>('.slide')];
const inners = slides.map((s) => s.querySelector<HTMLElement>('.slide-in')!);
const N = slides.length;
const dots = [...document.querySelectorAll<HTMLAnchorElement>('#dots a')];
const counter = $('#counter').querySelector('b')!;
const live = $('#live');
const brush = $('#brush');
const idx = (id: string) => slides.findIndex((s) => s.id === id);

const mqSmall = matchMedia('(max-width: 768px), (pointer: coarse)');
view.slides = N;

let deck = false;
let initialized = false;
let cur = Math.max(0, idx(location.hash.slice(1)));
let busy: gsap.core.Timeline | null = null;

/* ---------- 3D camera (handscroll) ---------- */
function moveCamera(i: number, instant = false) {
  gsap.killTweensOf(view);
  if (instant || view.reduced) {
    view.p = i;
    notify();
    return;
  }
  gsap.to(view, { p: i, duration: 1.9, ease: 'power2.inOut', onUpdate: notify });
}

/* ---------- ui state ---------- */
function paint(i: number) {
  dots.forEach((d, k) => (k === i ? d.setAttribute('aria-current', 'step') : d.removeAttribute('aria-current')));
  counter.textContent = String(i + 1);
  if (deck) live.textContent = `Slide ${i + 1} of ${N}: ${slides[i].dataset.title}`;
}
function setHash(i: number) {
  const h = '#' + slides[i].id;
  if (location.hash !== h) history.replaceState(null, '', h);
}

/* ---------- text transition: ink brush wipe ---------- */
function show(i: number) {
  slides.forEach((s, k) => s.classList.toggle('is-active', k === i));
  inners.forEach((e) => { e.classList.add('settled'); gsap.set(e, { '--wipe': 1 }); });
}

function transition(prev: number, next: number) {
  busy?.kill();
  if (view.reduced) { show(next); return; }
  const out = inners[prev], inn = inners[next];
  inners.forEach((e, k) => { if (k !== prev && k !== next) e.classList.add('settled'); });
  out.classList.remove('settled');
  inn.classList.remove('settled');
  const tl = gsap.timeline({ onComplete: () => { inn.classList.add('settled'); out.classList.add('settled'); busy = null; } });
  busy = tl;
  tl.to(out, { '--wipe': 0, duration: 0.45, ease: 'power2.in' });
  tl.add(() => {
    slides[prev].classList.remove('is-active');
    slides[next].classList.add('is-active');
    gsap.set(inn, { '--wipe': 0 });
    const r = inn.getBoundingClientRect();
    gsap.set(brush, { left: r.left - 20, top: r.top - 14, height: r.height + 28, x: 0, opacity: 0 });
    gsap.timeline()
      .to(brush, { opacity: 1, duration: 0.15 })
      .to(brush, { x: r.width, duration: 0.95, ease: 'power2.out' }, 0)
      .to(brush, { opacity: 0, duration: 0.3 }, 0.7);
  });
  tl.to(inn, { '--wipe': 1, duration: 1.0, ease: 'power2.out' });
}

function goto(i: number, instant = false) {
  i = Math.max(0, Math.min(N - 1, i));
  if (!deck) { slides[i].scrollIntoView({ behavior: view.reduced ? 'auto' : 'smooth' }); return; }
  if (i === cur && !instant) return;
  const prev = cur;
  cur = i;
  paint(i);
  setHash(i);
  moveCamera(i, instant);
  if (instant) show(i); else transition(prev, i);
}

/* ---------- input: one gesture = one slide ---------- */
let lockUntil = 0, lastWheel = 0, peakAbs = 0;
const WHEEL_MIN = 10;     // ignore tiny deltas
const LOCK_MS = 850;      // minimum time between slides
const QUIET_MS = 200;     // a gap this long between wheel events = a new gesture
const RISE = 1.6;         // inside a continuous stream, a delta this much bigger than the recent peak = a new gesture
function onWheel(e: WheelEvent) {
  if (!deck) return;
  if ((e.target as HTMLElement).closest?.('[data-scrollable]')) return;
  e.preventDefault();
  const now = e.timeStamp; // event time, not handler time, so main-thread jank can't fake a gap
  const mult = e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1;
  const d = (Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? e.deltaY : e.deltaX) * mult;
  const a = Math.abs(d);
  const quiet = now - lastWheel >= QUIET_MS;
  // trackpad inertia keeps firing decaying deltas: only a pause or a clearly stronger delta starts a new gesture
  const fresh = quiet || a > peakAbs * RISE;
  peakAbs = quiet ? a : Math.max(a, peakAbs * 0.9);
  lastWheel = now;
  if (now < lockUntil || !fresh || a < WHEEL_MIN) return;
  lockUntil = now + LOCK_MS;
  goto(cur + (d > 0 ? 1 : -1));
}
function onKey(e: KeyboardEvent) {
  if (!deck || e.altKey || e.ctrlKey || e.metaKey) return;
  const t = e.target as HTMLElement;
  const onControl = t.closest?.('a, button, input, textarea, select, summary');
  let to: number | null = null;
  switch (e.key) {
    case 'ArrowDown': case 'ArrowRight': case 'PageDown': to = cur + 1; break;
    case 'ArrowUp': case 'ArrowLeft': case 'PageUp': to = cur - 1; break;
    case ' ': if (onControl) return; to = cur + (e.shiftKey ? -1 : 1); break;
    case 'Home': to = 0; break;
    case 'End': to = N - 1; break;
    default: return;
  }
  if ((e.key === 'ArrowLeft' || e.key === 'ArrowRight') && onControl) return;
  e.preventDefault();
  const now = e.timeStamp;
  if (e.repeat && now < lockUntil) return;
  lockUntil = now + 450;
  goto(to);
}
function onHash() {
  const i = idx(location.hash.slice(1));
  if (i >= 0) goto(i);
}
document.addEventListener('click', (e) => {
  const a = (e.target as HTMLElement).closest?.('a[href^="#"]') as HTMLAnchorElement | null;
  if (!a) return;
  const i = idx(a.getAttribute('href')!.slice(1));
  if (i < 0) return;
  e.preventDefault();
  lockUntil = e.timeStamp + 450;
  if (deck) goto(i); else { slides[i].scrollIntoView({ behavior: view.reduced ? 'auto' : 'smooth' }); history.replaceState(null, '', '#' + slides[i].id); }
});

/* ---------- free-scroll mode (phones, coarse pointers, plain mode) ---------- */
function onScroll() {
  if (deck) return;
  const y = scrollY + innerHeight * 0.5;
  let i = 0;
  while (i < N - 1 && slides[i + 1].offsetTop <= y) i++;
  const top = slides[i].offsetTop;
  const h = i < N - 1 ? slides[i + 1].offsetTop - top : slides[i].offsetHeight;
  const p = h > 0 ? Math.min(N - 1, i + Math.max(0, Math.min(1, (y - top) / h)) * 0.999) : i;
  cur = Math.round(p);
  if (view.reduced) {
    view.p = p;
  } else {
    gsap.to(view, { p, duration: 0.7, ease: 'power1.out', overwrite: true, onUpdate: notify });
  }
  paint(cur);
}

/* ---------- 3D: loaded after the text is on screen (skipped in plain mode) ---------- */
let inkScheduled = false;
function hasWebGL() {
  try {
    const c = document.createElement('canvas');
    return !!(c.getContext('webgl2') || c.getContext('webgl'));
  } catch { return false; }
}
function load3D() {
  if (view.reduced) { inkScheduled = false; return; }
  if (!hasWebGL()) { html.classList.add('no-webgl'); return; }
  import('../scene/mountInk')
    .then((m) => m.mountInk(document.getElementById('ink-canvas')!))
    .catch((err) => { console.warn('3D scene unavailable, showing static backdrop', err); html.classList.add('no-webgl'); });
}
function schedule3D() {
  if (inkScheduled || view.reduced) return;
  inkScheduled = true;
  if ('requestIdleCallback' in window) (window as unknown as { requestIdleCallback: (cb: () => void, opts: { timeout: number }) => void }).requestIdleCallback(load3D, { timeout: 1500 });
  else setTimeout(load3D, 300);
}

/* ---------- mode switching ---------- */
function applyMode() {
  const reduced = isPlainMode();
  const want = !mqSmall.matches && !reduced;
  view.mobile = mqSmall.matches;
  view.reduced = reduced;
  notify();
  if (!reduced) schedule3D();

  const first = !initialized;
  initialized = true;
  if (!first && want === deck) return;
  deck = want;
  html.classList.toggle('deck', deck);
  busy?.kill();
  busy = null;
  gsap.killTweensOf(view);
  gsap.killTweensOf(brush);
  gsap.set(brush, { opacity: 0 });
  if (deck) {
    scrollTo(0, 0);
    paint(cur);
    show(cur);
    moveCamera(cur, true);
  } else {
    slides.forEach((s) => s.classList.remove('is-active'));
    inners.forEach((e) => { e.classList.add('settled'); gsap.set(e, { '--wipe': 1 }); });
    requestAnimationFrame(() => {
      if (cur > 0) slides[cur].scrollIntoView({ behavior: 'auto' });
      onScroll();
    });
  }
}
addEventListener('wheel', onWheel, { passive: false });
addEventListener('keydown', onKey);
addEventListener('hashchange', onHash);
addEventListener('scroll', onScroll, { passive: true });
mqSmall.addEventListener('change', applyMode);
onPlainChange(applyMode);
applyMode();
html.classList.add('js-ready');
