// Digi Qala intro overlay: first thing on screen, full screen, ~6 s, app boots underneath, fades out, removed,
// replays on reload but not on module switches. Desktop and mobile. Offline (external hosts blocked).
// Usage: node tests/browser/intro.mjs [baseUrl] [outDir]   (serve the repo first, e.g. python3 -m http.server 8765)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-intro'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const results = []; const ok = (n, c, i = '') => { results.push({ n, pass: !!c }); console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const dark = (buf) => { const png = buf; return png; };
const at = (page, ms) => page.waitForFunction((ms) => performance.now() - window.__t0 >= ms, ms, { timeout: 15000, polling: 25 });
async function run(vp, mobile, tag) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile, deviceScaleFactor: 1 });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  await page.addInitScript(() => { window.__t0 = performance.now(); window.addEventListener('dqintroend', () => { window.__introEnd = performance.now(); }); });
  await page.goto(base, { waitUntil: 'commit' });
  await page.waitForSelector('#intro', { state: 'attached', timeout: 10000 });
  const s0 = await page.evaluate(() => {
    const el = document.getElementById('intro'), r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    const css = document.getElementById('introCss'), app = document.querySelector('link[href*="css/app.css"]');
    return { first: document.body.firstElementChild === el, cssBeforeApp: !!(css && app && (css.compareDocumentPosition(app) & Node.DOCUMENT_POSITION_FOLLOWING)),
      full: r.left <= 0 && r.top <= 0 && r.right >= innerWidth && r.bottom >= innerHeight, z: +cs.zIndex, pos: cs.position,
      top: document.elementFromPoint(innerWidth / 2, innerHeight / 2) && document.elementFromPoint(innerWidth / 2, innerHeight / 2).closest('#intro') !== null,
      htmlClass: document.documentElement.className };
  });
  ok(tag + ': intro is the first element, full screen, on top, styled before app.css', s0.first && s0.cssBeforeApp && s0.full && s0.pos === 'fixed' && s0.z > 1e9 && s0.top && /intro-on/.test(s0.htmlClass), JSON.stringify(s0));
  await at(page, 150); const shot0 = await page.screenshot({ path: `${out}/${tag}_0150ms.png` });
  await at(page, 1750); await page.screenshot({ path: `${out}/${tag}_1750ms.png` });
  const s1 = await page.evaluate(() => {
    const t = document.querySelector('#intro .brand-title'), img = document.querySelector('#intro .avatar-img'), c = document.querySelector('#intro .avatar-circle');
    const ct = getComputedStyle(t), cc = getComputedStyle(c), ci = getComputedStyle(document.getElementById('intro'));
    return { text: t.textContent, transform: ct.textTransform, img: img.complete && img.naturalWidth, src: img.getAttribute('src'), durC: cc.animationDuration, durT: ct.animationDuration, out: ci.animationDuration + '@' + ci.animationDelay, cw: c.getBoundingClientRect().width, vw: innerWidth };
  });
  ok(tag + ': original avatar and animation, name shown as «Digi Qala»', s1.text === 'Digi Qala' && s1.transform === 'none' && s1.img === 1024 && s1.durC === '5.5s' && s1.durT === '5.5s' && s1.out === '0.8s@5.2s', JSON.stringify(s1));
  ok(tag + ': avatar fits the screen', s1.cw <= s1.vw * 0.9 && s1.cw >= 200, Math.round(s1.cw) + ' px of ' + s1.vw);
  await at(page, 4000);   // 4 s: the app has booted underneath
  const s2 = await page.evaluate(() => ({ intro: !!document.getElementById('intro'), app: !!(window.Q && Q.M && Q.map), loading: document.getElementById('loading').hidden }));
  ok(tag + ': website loads in the background while the intro plays', s2.intro && s2.app, JSON.stringify(s2));
  await at(page, 5350);   // 5.35 s: title at its largest
  const s3 = await page.evaluate(() => { const r = document.querySelector('#intro .brand-title').getBoundingClientRect(); return { l: r.left, r: r.right, vw: innerWidth }; });
  ok(tag + ': title stays inside the screen at full scale', s3.l >= -2 && s3.r <= s3.vw + 2, `${Math.round(s3.l)}–${Math.round(s3.r)} of ${s3.vw}`);
  await page.screenshot({ path: `${out}/${tag}_5400ms.png` });
  await page.waitForFunction(() => !document.getElementById('intro'), null, { timeout: 4000 });
  const s4 = await page.evaluate(() => ({ end: window.__introEnd - window.__t0, cls: document.documentElement.className }));
  ok(tag + ': fades out and is removed after ≈6 s', s4.end > 5800 && s4.end < 6800 && !/intro-on/.test(s4.cls), (s4.end / 1000).toFixed(2) + ' s');
  await page.waitForTimeout(400); await page.screenshot({ path: `${out}/${tag}_after.png` });
  await page.evaluate(() => { Q.open('traffic'); Q.open('build'); Q.open('overview'); });
  ok(tag + ': switching modules does not replay the intro', await page.evaluate(() => !document.getElementById('intro')));
  await page.reload({ waitUntil: 'commit' }); await page.waitForSelector('#intro', { state: 'attached', timeout: 10000 });
  ok(tag + ': reloading plays the intro again', await page.evaluate(() => !!document.getElementById('intro') && document.documentElement.classList.contains('intro-on')));
  ok(tag + ': no page errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  void shot0; void dark;
  await ctx.close();
}
await run({ width: 1440, height: 900 }, false, 'desktop');
await run({ width: 390, height: 844 }, true, 'mobile');
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`);
await browser.close(); process.exit(results.every((r) => r.pass) ? 0 : 1);
