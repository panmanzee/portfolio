import { hub, setActive, hubSubscribe, hubNotify, type Slug } from '../scene/hubStore';
import { isPlainMode, onPlainChange } from './motion';

const html = document.documentElement;
const items = [...document.querySelectorAll<HTMLElement>('[data-slug]')];
const cap = document.getElementById('hub-cap')!;
const titles: Record<string, string> = {};
items.forEach((i) => (titles[i.dataset.slug!] = i.dataset.title!));

hub.reduced = isPlainMode();
hub.mobile = matchMedia('(max-width: 768px), (pointer: coarse)').matches;

// the plain HTML list and the 3D room share one "active" project
items.forEach((li) => {
  const slug = li.dataset.slug as Slug;
  li.addEventListener('pointerenter', () => setActive(slug));
  li.addEventListener('pointerleave', () => setActive(null));
  li.addEventListener('focusin', () => setActive(slug));
  li.addEventListener('focusout', () => setActive(null));
});
hubSubscribe(() => {
  items.forEach((li) => li.classList.toggle('is-active', li.dataset.slug === hub.active));
  cap.textContent = hub.active && !hub.reduced ? `${titles[hub.active]}: click to open` : '';
  cap.classList.toggle('on', !!hub.active && !hub.reduced);
});
addEventListener('pointermove', (e) => { hub.px = e.clientX; hub.py = e.clientY; }, { passive: true });

let hubScheduled = false;
function hasWebGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
}
function load() {
  if (hub.reduced) { hubScheduled = false; return; }
  if (!hasWebGL()) { html.classList.add('no-webgl'); return; }
  import('../scene/mountHub')
    .then((m) => m.mountHub(document.getElementById('hub-canvas')!))
    .catch((err) => { console.warn('3D room unavailable', err); html.classList.add('no-webgl'); });
}
function schedule3D() {
  if (hubScheduled || hub.reduced) return;
  hubScheduled = true;
  if ('requestIdleCallback' in window) (window as unknown as { requestIdleCallback: (cb: () => void, opts: { timeout: number }) => void }).requestIdleCallback(load, { timeout: 1500 });
  else setTimeout(load, 200);
}

onPlainChange((plain) => {
  hub.reduced = plain;
  hubNotify();
  if (!plain) schedule3D();
});

schedule3D();
