import { projects, links } from '../data/projects';
import { nodes, builds } from '../data/lab';

const out = document.getElementById('cli-out') as HTMLElement;
const form = document.getElementById('cli-form') as HTMLFormElement;
const input = document.getElementById('cli-in') as HTMLInputElement;
const history: string[] = [];
let hi = 0;

type Line = string | { text: string; href: string };
function print(lines: Line[], cls = '') {
  for (const l of lines) {
    const p = document.createElement('p');
    if (cls) p.className = cls;
    if (typeof l === 'string') p.textContent = l;
    else { const a = document.createElement('a'); a.href = l.href; a.textContent = l.text; p.append(a); }
    out.append(p);
  }
  out.scrollTop = out.scrollHeight;
}

const cmds: Record<string, { help: string; run: (args: string[]) => Line[] }> = {
  help: { help: 'list commands', run: () => Object.entries(cmds).map(([k, v]) => `${k.padEnd(10)} ${v.help}`) },
  whoami: { help: 'who I am', run: () => [
    'Pongpanot Sribenjaluk (Pan), computer engineering student at KMITL, Bangkok.',
    'Looking for a network, cloud or DevOps internship, March-April 2027.',
  ] },
  ls: { help: 'list projects', run: () => [
    ...projects.map((p) => `${p.slug.padEnd(18)} ${p.title}`),
    ...builds.filter((b) => b.href).map((b) => `${b.title.toLowerCase().replace(/ /g, '-').padEnd(18)} ${b.title} (live app)`),
  ] },
  cat: { help: 'cat <project>: short summary', run: ([s]) => {
    const p = projects.find((x) => x.slug === s);
    if (p) return [p.title, p.short, `tags: ${p.tags}`, { text: `open /projects/${p.slug}/`, href: `/projects/${p.slug}/` }];
    const b = builds.find((x) => x.title.toLowerCase().replace(/ /g, '-') === s);
    if (b) return [b.title, b.text, b.proof, ...(b.href ? [{ text: b.href, href: b.href }] : [])];
    return [s ? `cat: ${s}: no such project (try ls)` : 'usage: cat <project>'];
  } },
  open: { help: 'open <project>: go to its page', run: ([s]) => {
    const p = projects.find((x) => x.slug === s);
    const b = builds.find((x) => x.href && x.title.toLowerCase().replace(/ /g, '-') === s);
    const url = p ? `/projects/${p.slug}/` : b?.href;
    if (!url) return [`open: ${s ?? ''}: not found (try ls)`];
    location.href = url;
    return [`opening ${url}`];
  } },
  lab: { help: 'parts of the homelab', run: () => nodes.map((n) => `${n.id.padEnd(10)} ${n.what}`) },
  why: { help: 'why <part>: reason for a homelab part', run: ([s]) => {
    const n = nodes.find((x) => x.id === s);
    return n ? [n.label, n.why] : ['usage: why <part> (see lab)'];
  } },
  contact: { help: 'how to reach me', run: () => [
    { text: `email     ${links.email}`, href: `mailto:${links.email}` },
    { text: 'github    github.com/panmanzee', href: links.github },
    { text: 'linkedin  pongpanot-sribenjaluk', href: links.linkedin },
  ] },
  clear: { help: 'clear the screen', run: () => { out.textContent = ''; return []; } },
  exit: { help: 'back to the normal site', run: () => { location.href = '/'; return ['bye']; } },
};

function runLine(raw: string) {
  const line = raw.trim();
  print([`$ ${line}`], 'cmd');
  if (!line) return;
  history.push(line); hi = history.length;
  const [name, ...args] = line.split(/\s+/);
  const c = cmds[name.toLowerCase()];
  if (!c) { print([`${name}: command not found. Type help.`], 'err'); return; }
  print(c.run(args));
}

form.addEventListener('submit', (e) => { e.preventDefault(); runLine(input.value); input.value = ''; });
input.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowUp' && hi > 0) { input.value = history[--hi]; e.preventDefault(); }
  else if (e.key === 'ArrowDown') { hi = Math.min(history.length, hi + 1); input.value = history[hi] ?? ''; e.preventDefault(); }
  else if (e.key === 'Tab') {
    const words = input.value.split(' ');
    const pool = words.length === 1 ? Object.keys(cmds) : [...projects.map((p) => p.slug), ...nodes.map((n) => n.id), ...builds.map((b) => b.title.toLowerCase().replace(/ /g, '-'))];
    const hit = pool.filter((k) => k.startsWith(words[words.length - 1]));
    if (hit.length === 1) { words[words.length - 1] = hit[0]; input.value = words.join(' ') + ' '; }
    else if (hit.length > 1) print([hit.join('  ')]);
    e.preventDefault();
  }
});
document.querySelectorAll<HTMLButtonElement>('[data-cmd]').forEach((b) => b.addEventListener('click', () => { runLine(b.dataset.cmd!); input.focus(); }));
print(['Type help, or tap a command below.']);
