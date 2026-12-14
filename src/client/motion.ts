// Shared "Skip animations" / plain mode preference across all pages.
// Turns on automatically when prefers-reduced-motion: reduce is set, unless the user explicitly toggled it.

const KEY = 'portfolio-plain-mode';
const html = document.documentElement;
const mqRM = matchMedia('(prefers-reduced-motion: reduce)');

type Listener = (plain: boolean) => void;
const listeners = new Set<Listener>();

function readStored(): boolean | null {
  try {
    const v = localStorage.getItem(KEY);
    if (v === '1') return true;
    if (v === '0') return false;
  } catch {
    // storage unavailable
  }
  return null;
}

function writeStored(value: boolean) {
  try {
    localStorage.setItem(KEY, value ? '1' : '0');
  } catch {
    // ignore storage write failures
  }
}

let stored = readStored();
let plain = stored !== null ? stored : mqRM.matches;

function syncUI() {
  html.classList.toggle('plain', plain);
  const btn = document.getElementById('motion-toggle');
  if (btn) btn.setAttribute('aria-pressed', String(plain));
}

function setPlain(next: boolean, persist: boolean) {
  if (persist) {
    stored = next;
    writeStored(next);
  }
  if (next === plain) {
    syncUI();
    return;
  }
  plain = next;
  syncUI();
  listeners.forEach((fn) => fn(plain));
}

export function isPlainMode(): boolean {
  return plain;
}

export function onPlainChange(fn: Listener): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

let bound = false;
function init() {
  syncUI();
  if (bound) return;
  bound = true;
  document.getElementById('motion-toggle')?.addEventListener('click', () => {
    setPlain(!plain, true);
  });
  mqRM.addEventListener('change', (e) => {
    if (stored === null) setPlain(e.matches, false);
  });
}

html.classList.toggle('plain', plain);
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', init, { once: true });
} else {
  init();
}
