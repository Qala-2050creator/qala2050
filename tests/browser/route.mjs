// Көлік AI «Тиімді бағыт» on the offline demo network (canvas map, no internet needed) + brand checks.
// Usage: node tests/browser/route.mjs [baseUrl] [outDir]   (serve the repo first, e.g. python3 -m http.server 8765)
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-route'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const results = []; const ok = (n, c, i = '') => { results.push({ n, pass: !!c, i }); console.log((c ? 'PASS ' : 'FAIL ') + n + (i ? ' — ' + i : '')); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
async function run(vp, mobile, tag) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: mobile, hasTouch: mobile });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push(e.message));
  page.on('request', (r) => { if (/eco-ai|ecoai/i.test(r.url())) errs.push('ECO ' + r.url()); });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());        // offline: canvas map + demo data
  await page.goto(base + '?intro=0'); await page.waitForFunction(() => window.Q && Q.M && document.getElementById('loading').hidden, null, { timeout: 60000 });
  await page.click('[data-o]').catch(() => {}); await page.waitForTimeout(500);
  const brand = await page.evaluate(() => { const img = document.querySelector('#logo img'); const ic = document.querySelector('link[rel="icon"]'); return { title: document.title, bt: document.querySelector('.bt').textContent, img: img && img.complete && img.naturalWidth, ic: ic && ic.href }; });
  ok(tag + ': «Digi Qala» name and logo', brand.title.startsWith('Digi Qala') && brand.bt === 'Digi Qala' && brand.img >= 64 && /digi-qala-32\.png/.test(brand.ic), JSON.stringify(brand));
  const box = await page.evaluate(() => { const r = document.getElementById('map').getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; });
  const clickLL = async (ll) => { const p = await page.evaluate((ll) => { const xy = QEngine.toXY(ll[0], ll[1]); return Q.map.proj(xy[0], xy[1], 0); }, ll); await page.mouse.click(box.x + p[0], box.y + p[1]); await page.waitForTimeout(250); };
  await page.evaluate(() => Q.open('traffic')); await page.waitForTimeout(300);
  if (mobile) await page.evaluate(() => document.body.classList.add('panel-open'));
  await page.click('#rtDemo'); await page.waitForTimeout(800);
  const r1 = await page.evaluate(() => { const r = Q.R.result(); return r && r.ok && { t: r.fast.time, len: r.fast.len, differs: r.differs, saved: r.saved, txt: document.getElementById('rtRes').innerText, mode: Q.S.trafficMode }; });
  ok(tag + ': «Демо маршрут» gives a route with time, distance and reason', r1 && r1.t > 0 && /мин/.test(r1.txt) && /км/.test(r1.txt) && r1.mode === 'morning', r1 && `${(r1.t / 60).toFixed(1)} min, ${(r1.len / 1000).toFixed(2)} km, differs ${r1.differs}`);
  ok(tag + ': shortest route shown with minutes saved', r1 && r1.differs && r1.saved >= 30 && /үнемдейді/.test(r1.txt));
  await page.screenshot({ path: out + '/' + tag + '_demo_peak.png' });
  await page.click('[data-rmode="offpeak"]'); await page.waitForTimeout(500);
  const r2 = await page.evaluate(() => { const r = Q.R.result(); return { t: r.fast.time, mode: Q.S.trafficMode, txt: document.getElementById('rtRes').innerText }; });
  ok(tag + ': «Шыңнан тыс» recalculates', r2.mode === 'offpeak' && r2.t < r1.t, `${(r1.t / 60).toFixed(1)} → ${(r2.t / 60).toFixed(1)} min`);
  await page.click('[data-rmode="morning"]'); await page.waitForTimeout(500);
  // change B and A by clicking the map
  const pts = await page.evaluate(() => { const n = Q.R.net.nodes.filter((x) => x.comp === Q.R.net.main); return [n[Math.floor(n.length * 0.15)].ll, n[Math.floor(n.length * 0.8)].ll]; });
  if (mobile) await page.evaluate(() => document.body.classList.add('panel-open'));
  await page.click('[data-rpick="b"]'); await page.evaluate((ll) => Q.map.setView(Object.assign(Q.map.getView(), { center: ll })), pts[1]); await page.waitForTimeout(300); await clickLL(pts[1]);
  const r3 = await page.evaluate(() => { const r = Q.R.result(); return r && r.ok && { t: r.fast.time, b: Q.R.b }; });
  ok(tag + ': changing B recalculates', r3 && Math.abs(r3.t - r1.t) > 1, r3 && (r3.t / 60).toFixed(1) + ' min');
  if (mobile) await page.evaluate(() => document.body.classList.add('panel-open'));
  await page.click('[data-rpick="a"]'); await page.evaluate((ll) => Q.map.setView(Object.assign(Q.map.getView(), { center: ll })), pts[0]); await page.waitForTimeout(300); await clickLL(pts[0]);
  const r4 = await page.evaluate(() => { const r = Q.R.result(); return r && r.ok && { t: r.fast.time }; });
  ok(tag + ': changing A recalculates', r4 && Math.abs(r4.t - r3.t) > 1, r4 && (r4.t / 60).toFixed(1) + ' min');
  await page.screenshot({ path: out + '/' + tag + '_own_trip.png' });
  // no route: a point far from every covered street
  if (mobile) await page.evaluate(() => document.body.classList.add('panel-open'));
  await page.click('[data-rpick="b"]'); const far = await page.evaluate(() => QEngine.toLL(12000, -9000)); await page.evaluate((ll) => Q.map.setView(Object.assign(Q.map.getView(), { center: ll })), far); await page.waitForTimeout(300); await clickLL(far);
  const r5 = await page.evaluate(() => ({ r: Q.R.result(), msg: (document.querySelector('.rt-err') || {}).textContent }));
  ok(tag + ': no-route case shows a clear message', r5.r && !r5.r.ok && r5.r.reason === 'outside' && /қашықта/.test(r5.msg || ''), r5.msg);
  await page.screenshot({ path: out + '/' + tag + '_no_route.png' });
  // unreachable: close every street touching B's junction
  await page.click('#rtDemo'); await page.waitForTimeout(600);
  const un = await page.evaluate(() => { const net = Q.R.net, s = QRoute.snap(net, QEngine.toXY(Q.R.b[0], Q.R.b[1])); const ids = new Set(); net.arcs.forEach((e) => { if (e.from === s.node || e.to === s.node) ids.add(e.road); }); Q.commit((S) => { S.closures = [...ids]; }); return ids.size; });
  await page.waitForTimeout(600);
  const r6 = await page.evaluate(() => ({ r: Q.R.result(), msg: (document.querySelector('.rt-err') || {}).textContent }));
  ok(tag + ': closures that cut B off give «маршрут табылмады»', r6.r && r6.r.reason === 'unreachable' && /табылмады/.test(r6.msg || ''), un + ' closures');
  await page.evaluate(() => Q.commit((S) => { S.closures = []; }));
  ok(tag + ': no page errors', errs.length === 0, errs.slice(0, 3).join(' | '));
  await ctx.close();
}
await run({ width: 1440, height: 900 }, false, 'desktop');
await run({ width: 390, height: 844 }, true, 'mobile');
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`);
await browser.close(); process.exit(results.every((r) => r.pass) ? 0 : 1);
