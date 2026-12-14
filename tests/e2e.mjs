import { chromium } from 'playwright';
import fs from 'node:fs';
const BASE = process.env.BASE || 'http://127.0.0.1:4321';
const OUT = 'shots';
fs.mkdirSync(OUT, { recursive: true });
const results = { consoleErrors: [], overflow: [], wheel: {}, notes: [] };
const GL = ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--enable-webgl'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function watch(page, label) {
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') results.consoleErrors.push(`[${label}] ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => results.consoleErrors.push(`[${label}] pageerror: ${e.message}`));
  page.on('requestfailed', (r) => results.consoleErrors.push(`[${label}] requestfailed: ${r.url()}`));
}
async function overflow(page, label) {
  const o = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: innerWidth, bw: document.body.scrollWidth }));
  results.overflow.push({ label, ...o, ok: o.sw <= o.iw && o.bw <= o.iw });
}
const counter = (page) => page.evaluate(() => document.querySelector('#counter b')?.textContent);

const browser = await chromium.launch({ args: GL });

/* ---- slide logic with the 3D chunk blocked (software GL is ~1 fps and would distort wheel timing) ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await ctx.route('**/mountInk*.js', (r) => r.abort());
  const page = await ctx.newPage();
  page.on('pageerror', (e) => results.consoleErrors.push('[logic] pageerror: ' + e.message));
  await page.goto(BASE + '/');
  await sleep(1500);
  await page.mouse.move(700, 450);
  await page.mouse.wheel(0, 120);
  await sleep(2200);
  results.wheel.afterOneNotch = await counter(page);
  results.wheel.hashAfterOne = await page.evaluate(() => location.hash);
  await page.evaluate(() => { window.__w = []; addEventListener('wheel', (e) => window.__w.push(e.timeStamp), { passive: true }); });
  for (let i = 0; i < 45; i++) { await page.mouse.wheel(0, Math.max(3, Math.round(90 * Math.exp(-i / 9)))); await sleep(25); }
  await sleep(2200);
  results.wheel.afterInertiaBurst = await counter(page);
  results.wheel.burstEventGapsMs = await page.evaluate(() => { const w = window.__w; const g = w.slice(1).map((t, i) => t - w[i]); return { events: w.length, maxGap: Math.round(Math.max(...g)), minGap: Math.round(Math.min(...g)) }; });
  await page.mouse.wheel(0, 120);
  await sleep(2200);
  results.wheel.afterSecondGesture = await counter(page);
  await page.mouse.wheel(0, -120);
  await sleep(2200);
  results.wheel.afterReverse = await counter(page);
  // two notches 120 ms apart (fast mouse-wheel flick) must still be one slide
  await page.mouse.wheel(0, 100); await sleep(120); await page.mouse.wheel(0, 100);
  await sleep(2200);
  results.wheel.afterTwoNotches120msApart = await counter(page) + ' (from 3 -> expect 4)';
  await page.keyboard.press('ArrowDown'); await sleep(1500);
  results.wheel.afterArrowDown = await counter(page);
  await page.keyboard.press('PageDown'); await sleep(1500);
  results.wheel.afterPageDown = await counter(page);
  await page.keyboard.press('ArrowUp'); await sleep(1500);
  results.wheel.afterArrowUp = await counter(page);
  await page.keyboard.press('End'); await sleep(1500);
  results.wheel.afterEnd = (await counter(page)) + ' ' + (await page.evaluate(() => location.hash));
  await page.keyboard.press('Home'); await sleep(1500);
  results.wheel.afterHome = (await counter(page)) + ' ' + (await page.evaluate(() => location.hash));
  await page.click('#dots li:nth-child(4) a'); await sleep(1500);
  results.wheel.afterDotClick4 = (await counter(page)) + ' ' + (await page.evaluate(() => location.hash));
  await page.goto(BASE + '/#skills');
  await sleep(1500);
  results.wheel.hashLoad = (await counter(page)) + ' (expected 5 for #skills)';
  await ctx.close();
}

/* ---- desktop home ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page, 'home-1440');
  await page.goto(BASE + '/');
  await sleep(4500);
  results.notes.push('is-3d class: ' + (await page.evaluate(() => document.documentElement.classList.contains('is-3d'))));
  results.notes.push('deck class: ' + (await page.evaluate(() => document.documentElement.classList.contains('deck'))));
  await page.screenshot({ path: `${OUT}/home-1440-slide1.png` });
  await overflow(page, 'home-1440-slide1');

  // shots of slides 3,5,8 (via keyboard Home + N presses, waiting for transitions)
  await page.keyboard.press('Home'); await sleep(1500);
  const shots = { 3: 'slide3', 5: 'slide5', 8: 'slide8', 2: 'slide2', 4: 'slide4', 6: 'slide6', 7: 'slide7' };
  for (let n = 2; n <= 8; n++) {
    await page.keyboard.press('ArrowDown');
    await sleep(3200);
    if (shots[n]) await page.screenshot({ path: `${OUT}/home-1440-${shots[n]}.png` });
    await overflow(page, `home-1440-slide${n}`);
  }
  // frame-rate proxy (software GL, so only useful to compare before/after)
  results.notes.push('rAF frames in 3 s (software GL): ' + (await page.evaluate(() => new Promise((res) => { let n = 0; const t0 = performance.now(); const f = () => { n++; performance.now() - t0 < 3000 ? requestAnimationFrame(f) : res(n); }; f(); }))));
  await ctx.close();
}

/* ---- reduced motion ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' });
  const page = await ctx.newPage();
  watch(page, 'home-rm');
  await page.goto(BASE + '/');
  await sleep(2500);
  await page.keyboard.press('ArrowDown');
  await sleep(250);
  results.wheel.reducedMotionAfter250ms = await counter(page);
  const act = await page.evaluate(() => { const a = document.querySelector('.slide.is-active .slide-in'); return a ? getComputedStyle(a).maskImage : null; });
  results.wheel.reducedMotionMask = act;
  await ctx.close();
}

/* ---- no WebGL ---- */
{
  const b2 = await chromium.launch({ args: ['--disable-gpu', '--disable-3d-apis', '--disable-webgl'] });
  const ctx = await b2.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  watch(page, 'home-nowebgl');
  await page.goto(BASE + '/');
  await sleep(2500);
  results.notes.push('no-webgl class: ' + (await page.evaluate(() => document.documentElement.classList.contains('no-webgl'))));
  await page.screenshot({ path: `${OUT}/home-1440-nowebgl.png` });
  await b2.close();
}

/* ---- phone ---- */
{
  const ctx = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const page = await ctx.newPage();
  watch(page, 'home-390');
  await page.goto(BASE + '/');
  await sleep(4000);
  results.notes.push('mobile deck class (should be false): ' + (await page.evaluate(() => document.documentElement.classList.contains('deck'))));
  await page.screenshot({ path: `${OUT}/home-390-top.png` });
  await overflow(page, 'home-390-top');
  const h = await page.evaluate(() => document.documentElement.scrollHeight);
  results.notes.push('mobile scrollHeight ' + h);
  for (const [i, y] of [[1, 0.2], [2, 0.5], [3, 0.8]]) {
    await page.evaluate((yy) => scrollTo(0, yy), Math.round(h * y));
    await sleep(1800);
    await page.screenshot({ path: `${OUT}/home-390-scroll${i}.png` });
    await overflow(page, `home-390-scroll${i}`);
  }
  await ctx.close();
}

/* ---- projects hub + project pages ---- */
for (const [vw, vh, tag] of [[1440, 900, '1440'], [390, 844, '390']]) {
  const mobile = vw < 600;
  const ctx = await browser.newContext({ viewport: { width: vw, height: vh }, deviceScaleFactor: mobile ? 2 : 1, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage();
  watch(page, `projects-${tag}`);
  await page.goto(BASE + '/projects/');
  await sleep(4500);
  await page.screenshot({ path: `${OUT}/projects-${tag}.png` });
  await overflow(page, `projects-${tag}`);
  if (!mobile) {
    // hover the first list item: room camera + halo respond
    await page.hover('.hub-list li:nth-child(2) a');
    await sleep(2200);
    await page.screenshot({ path: `${OUT}/projects-1440-hover-homelab.png` });
    await page.hover('.hub-list li:nth-child(3) a');
    await sleep(2200);
    await page.screenshot({ path: `${OUT}/projects-1440-hover-delivery.png` });
    await page.hover('.hub-list li:nth-child(1) a');
    await sleep(2200);
    await page.screenshot({ path: `${OUT}/projects-1440-hover-network.png` });
    // click via list
    await page.click('.hub-list li:nth-child(1) a');
    await page.waitForLoadState();
    results.notes.push('hub list click -> ' + page.url());
  }
  for (const slug of ['company-network', 'homelab', 'delivery-platform']) {
    watch(page, `${slug}-${tag}`);
    await page.goto(`${BASE}/projects/${slug}/`);
    await sleep(900);
    await overflow(page, `${slug}-${tag}`);
    if (slug === 'company-network' || tag === '1440') await page.screenshot({ path: `${OUT}/project-${slug}-${tag}.png`, fullPage: true });
  }
  await ctx.close();
}
await browser.close();
fs.writeFileSync(`${OUT}/results.json`, JSON.stringify(results, null, 2));
console.log(JSON.stringify(results, null, 2));
