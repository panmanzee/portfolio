import { nodes, traces } from '../data/lab';

const byId = Object.fromEntries(nodes.map((n) => [n.id, n]));
const $ = (s: string) => document.querySelector(s) as HTMLElement;
const say = $('#lab-say');
const plain = () => document.documentElement.classList.contains('plain') || matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = 0;

function select(id: string) {
  const n = byId[id];
  if (!n) return;
  $('#lab-name').textContent = n.label;
  $('#lab-what').textContent = n.what;
  $('#lab-why').textContent = n.why;
  document.querySelectorAll('.lab-node').forEach((g) => g.setAttribute('aria-pressed', String((g as HTMLElement).dataset.node === id)));
}

function clearTrace() {
  clearTimeout(timer);
  document.querySelectorAll('.lab-edge.on, .lab-node.lit').forEach((e) => e.classList.remove('on', 'lit'));
  document.querySelectorAll('[data-trace]').forEach((b) => b.setAttribute('aria-pressed', 'false'));
}

function runTrace(id: string) {
  const t = traces.find((x) => x.id === id);
  if (!t) return;
  clearTrace();
  document.querySelector(`[data-trace="${id}"]`)?.setAttribute('aria-pressed', 'true');
  const show = (i: number) => {
    const s = t.steps[i];
    document.querySelector(`[data-edge="${s.from}-${s.to}"]`)?.classList.add('on');
    for (const n of [s.from, s.to]) document.querySelector(`[data-node="${n}"]`)?.classList.add('lit');
    select(s.to);
    say.textContent = `${i + 1} of ${t.steps.length}: ${s.say}`;
  };
  if (plain()) {
    t.steps.forEach((_, i) => show(i));
    say.textContent = t.steps.map((s, i) => `${i + 1}. ${s.say}`).join(' ');
    return;
  }
  let i = 0;
  const next = () => { show(i); if (++i < t.steps.length) timer = window.setTimeout(next, 1800); };
  next();
}

document.querySelectorAll<HTMLElement>('.lab-node').forEach((g) => {
  const go = () => { clearTrace(); select(g.dataset.node!); say.textContent = `${byId[g.dataset.node!].label} selected.`; };
  g.addEventListener('click', go);
  g.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); go(); } });
});
document.querySelectorAll<HTMLElement>('[data-trace]').forEach((b) => b.addEventListener('click', () => runTrace(b.dataset.trace!)));
select(nodes[0].id);
