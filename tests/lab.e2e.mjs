// Assertion tests for /lab/ and /cli/ at phone and desktop size. BASE=<url> node tests/lab.e2e.mjs
import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4321';
const OUT = process.env.OUT || 'shots';
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const res = [];
async function t(name, fn) {
  try { await fn(); res.push({ name, ok: true }); console.log('PASS', name); }
  catch (e) { res.push({ name, ok: false, err: String(e.message || e) }); console.log('FAIL', name, e.message || e); }
}
const ok = (c, m) => { if (!c) throw new Error(m); };

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'] });
for (const [tag, vp] of [['1440', { width: 1440, height: 900 }], ['390', { width: 390, height: 844 }]]) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: tag === '390' ? 2 : 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') errs.push(m.text()); });
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('requestfailed', (r) => errs.push('requestfailed ' + r.url()));

  await t(`${tag} lab loads with nav link`, async () => {
    const r = await page.goto(BASE + '/lab/');
    ok(r.status() === 200, 'status ' + r.status());
    ok(await page.locator('.top a[href="/lab/"][aria-current="page"]').count() === 1, 'nav link not current');
    ok(await page.locator('.lab-node').count() >= 15, 'too few nodes');
  });
  await t(`${tag} lab no horizontal page overflow`, async () => {
    const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(o <= 1, 'overflow ' + o);
  });
  await t(`${tag} lab click node updates panel`, async () => {
    await page.locator('[data-node="traefik"]').click();
    ok((await page.textContent('#lab-name')) === 'Traefik', 'panel name');
    ok((await page.getAttribute('[data-node="traefik"]', 'aria-pressed')) === 'true', 'aria-pressed');
  });
  await t(`${tag} lab keyboard select`, async () => {
    await page.locator('[data-node="coolify"]').focus();
    await page.keyboard.press('Enter');
    ok((await page.textContent('#lab-name')) === 'Coolify', 'enter did not select');
  });
  await t(`${tag} lab trace runs all steps`, async () => {
    await page.click('[data-trace="visit"]');
    await sleep(4200);
    ok((await page.locator('.lab-edge.on').count()) === 3, 'lit edges ' + await page.locator('.lab-edge.on').count());
    ok((await page.textContent('#lab-say')).startsWith('3 of 3'), 'caption ' + await page.textContent('#lab-say'));
    await page.screenshot({ path: `${OUT}/lab-${tag}.png`, fullPage: true });
  });
  await t(`${tag} lab reduced motion shows trace at once`, async () => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.click('[data-trace="ship"]');
    ok((await page.locator('.lab-edge.on').count()) === 3, 'not instant');
    await page.emulateMedia({ reducedMotion: 'no-preference' });
  });
  await t(`${tag} cli commands`, async () => {
    const r = await page.goto(BASE + '/cli/');
    ok(r.status() === 200, 'status');
    await page.fill('#cli-in', 'ls'); await page.keyboard.press('Enter');
    ok((await page.textContent('#cli-out')).includes('homelab'), 'ls output');
    await page.fill('#cli-in', 'cat home'); await page.keyboard.press('Tab');
    ok((await page.inputValue('#cli-in')).startsWith('cat homelab'), 'tab complete');
    await page.keyboard.press('Enter');
    ok((await page.textContent('#cli-out')).includes('Homelab IaC'), 'cat output');
    await page.fill('#cli-in', 'nope'); await page.keyboard.press('Enter');
    ok((await page.textContent('#cli-out')).includes('command not found'), 'unknown cmd');
    await page.click('[data-cmd="why edge"]');
    ok((await page.textContent('#cli-out')).includes('no-transform'), 'quick button');
    const o = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    ok(o <= 1, 'overflow ' + o);
    await page.screenshot({ path: `${OUT}/cli-${tag}.png` });
  });
  await t(`${tag} existing pages still 200`, async () => {
    for (const p of ['/', '/projects/', '/projects/homelab/']) {
      const r = await page.goto(BASE + p); ok(r.status() === 200, p + ' ' + r.status());
    }
  });
  await t(`${tag} no console errors`, async () => { ok(errs.length === 0, errs.join(' | ')); });
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/lab-results.json`, JSON.stringify(res, null, 2));
const fail = res.filter((r) => !r.ok).length;
console.log(`${res.length - fail}/${res.length} passed`);
process.exit(fail ? 1 : 0);
