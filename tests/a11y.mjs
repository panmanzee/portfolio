// Accessibility scan (axe-core) of every page at phone and desktop size, plus the 404 page.
// BASE=<url> node tests/a11y.mjs -> exit 1 on any serious/critical violation or a bad 404.
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4321';
const AXE = 'https://cdn.jsdelivr.net/npm/axe-core@4.10.2/axe.min.js';
const axe = await (await fetch(AXE)).text();
if (!axe.includes('axe.run')) { console.log('FAIL could not load axe-core'); process.exit(1); }
const pages = ['/', '/projects/', '/projects/company-network/', '/projects/homelab/', '/projects/delivery-platform/', '/lab/', '/cli/', '/nope'];
const browser = await chromium.launch();
let bad = 0;
const report = [];
for (const [w, h] of [[1440, 900], [390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, bypassCSP: true, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  for (const p of pages) {
    const resp = await page.goto(BASE + p, { waitUntil: 'networkidle' });
    if (p === '/nope') {
      const title = await page.title();
      const ok = resp.status() === 404 && title.startsWith('Page not found') && (await page.locator('a[href="/projects/"]').count()) > 0;
      console.log(`${ok ? 'PASS' : 'FAIL'} ${w} 404 page status ${resp.status()} title "${title}"`);
      if (!ok) bad++;
    } else if (resp.status() !== 200) { console.log(`FAIL ${w} ${p} status ${resp.status()}`); bad++; continue; }
    await page.evaluate(axe);
    const r = await page.evaluate(() => window.axe.run(document, { resultTypes: ['violations'] }));
    const serious = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
    const minor = r.violations.length - serious.length;
    for (const v of r.violations) report.push({ w, p, id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(' ')) });
    console.log(`${serious.length ? 'FAIL' : 'PASS'} ${w} ${p} serious/critical ${serious.length}, other ${minor}${serious.length ? ' -> ' + serious.map((v) => `${v.id}(${v.nodes.length})`).join(' ') : ''}`);
    if (serious.length) bad++;
  }
  await ctx.close();
}
await browser.close();
fs.mkdirSync('evidence', { recursive: true });
fs.writeFileSync('evidence/a11y.json', JSON.stringify(report, null, 1));
console.log(bad ? `${bad} failing checks` : 'all a11y checks passed');
process.exit(bad ? 1 : 0);
