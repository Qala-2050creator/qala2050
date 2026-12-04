// Browser test of the InnoFest demo checklist (headless Chrome, offline):
//   MapLibre from a local copy, Overpass answered by the synthetic fixture, tiles blocked, Eco AI via a mock upstream.
// Usage: node tests/browser/demo.mjs <baseUrl> <outDir> <maplibre.js> [expectAI=1]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-shots', mlPath = '/home/claude/testlib/maplibre-gl-4.7.1-test.js', expectAI = '1'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const fixture = fs.readFileSync(new URL('../fixtures/overpass-district.json', import.meta.url));
const ML = fs.readFileSync(mlPath);
const ML_CSS = '.maplibregl-map{position:relative;overflow:hidden}.maplibregl-canvas{position:absolute;left:0;top:0}.maplibregl-ctrl-bottom-right{position:absolute;right:0;bottom:0;z-index:2}.maplibregl-ctrl-attrib{background:rgba(255,255,255,.7);padding:0 5px}.maplibregl-ctrl-attrib-button{display:none}';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
const results = []; const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };

const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function newPage(vp, mobile) {
  const ctx = await browser.newContext({ viewport: vp, deviceScaleFactor: 1, isMobile: !!mobile, hasTouch: !!mobile });
  const page = await ctx.newPage();
  const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/ERR_INTERNET_DISCONNECTED|Failed to load resource|openfreemap|AJAXError|fonts\.g/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  await page.route(/unpkg\.com|cdn\.jsdelivr\.net/, (r) => r.request().url().endsWith('.css') ? r.fulfill({ body: ML_CSS, contentType: 'text/css' }) : r.fulfill({ body: ML, contentType: 'text/javascript' }));
  await page.route(/overpass|maps\.mail\.ru/, (r) => r.fulfill({ body: fixture, contentType: 'application/json' }));
  await page.route(/tiles\.openfreemap\.org|fonts\.googleapis|fonts\.gstatic/, (r) => r.abort('internetdisconnected'));
  // satellite: 2025 unavailable, 2024 answers with CORS (tests the year fallback)
  await page.route(/tiles\.maps\.eox\.at/, (r) => /s2cloudless-2025/.test(r.request().url()) ? r.fulfill({ status: 404, body: '' }) : r.fulfill({ body: PNG, contentType: 'image/png', headers: { 'Access-Control-Allow-Origin': '*' } }));
  return { page, ctx, errs };
}
const ready = (page) => page.waitForFunction(() => window.QApp && QApp.S.data === 'ok' && document.getElementById('boot').hidden, null, { timeout: 60000 });
async function idle(page) { await page.evaluate(() => new Promise((r) => { const m = QMap.map; if (m.loaded() && !m.isMoving()) setTimeout(r, 250); else m.once('idle', () => setTimeout(r, 250)); setTimeout(r, 4000); })); }
async function clickLL(page, ll) {
  const p = await page.evaluate((ll) => { const pt = QMap.map.project(ll); const r = document.getElementById('map').getBoundingClientRect(); return [r.left + pt.x, r.top + pt.y]; }, ll);
  await page.mouse.click(p[0], p[1]); await page.waitForTimeout(350);
}
async function topDown(page, ll, zoom = 16.6) { await page.evaluate(([ll, z]) => QMap.map.jumpTo({ center: ll, zoom: z, pitch: 0, bearing: 0 }), [ll, zoom]); await idle(page); }

/* ================= desktop ================= */
const { page, errs } = await newPage({ width: 1440, height: 900 });
await page.goto(base); await ready(page); await page.waitForTimeout(3200); await idle(page);
await page.screenshot({ path: out + '/01_open_city.png' });
const st0 = await page.evaluate(() => ({ plots: QApp.S.plots.length, vac: QApp.S.plots.filter((p) => p.status === 'vacant').length, bld: QApp.S.D.buildings.size, pitch: QMap.map.getPitch(), zoom: QMap.map.getZoom(), layers: QMap.map.getStyle().layers.map((l) => l.id) }));
ok('1. 3D map opens with angled camera', st0.pitch > 40 && st0.zoom > 12, `pitch ${st0.pitch.toFixed(0)}, zoom ${st0.zoom.toFixed(1)}`);
ok('1. OSM-based layers present (buildings, water, roads, plots)', ['bld-tiles', 'water', 'road', 'bridge', 'q-bld', 'q-plots-fill', 'q-bus'].every((l) => st0.layers.includes(l)), st0.bld + ' buildings, ' + st0.plots + ' plots');
await page.click('#btnDistrict'); await page.waitForTimeout(2800); await idle(page);
await page.screenshot({ path: out + '/02_demo_district.png' });

// 2. red plot and existing building do not open a card
const intro = await page.$eval('#place', (e) => e.innerText);
ok('New: vacant plots ranked, best plot marked', /Ең ыңғайлы/.test(intro) && /\/100/.test(intro));
const red = await page.evaluate(() => { const p = QApp.S.plots.find((x) => x.status === 'unavailable') || QApp.S.plots.find((x) => x.status !== 'vacant'); return { id: p.id, c: p.cll, st: p.status }; });
await topDown(page, red.c);
await clickLL(page, red.c);
let sel = await page.evaluate(() => QApp.S.sel);
const silent = await page.evaluate(() => document.getElementById('mapMsg').hidden && !document.querySelector('#toasts .toast'));
ok('2. Click on red plot leaves selection empty', sel === null, red.id + ' (' + red.st + ')');
ok('2. Red plot gives no response at all (no message, no toast)', silent);
const occ = await page.evaluate(() => { const p = QApp.S.plots.find((x) => x.status === 'occupied'); return p ? { id: p.id, c: p.cll } : null; });
if (occ) { await topDown(page, occ.c); await clickLL(page, occ.c); sel = await page.evaluate(() => QApp.S.sel); ok('2. Click on occupied red plot leaves selection empty', sel === null, occ.id); }
const bld = await page.evaluate(() => { const b = [...QApp.S.D.buildings.values()].find((x) => x.res && x.area > 600); return QGeo.toLL(b.c); });
await topDown(page, bld); await clickLL(page, bld);
sel = await page.evaluate(() => QApp.S.sel);
const cardTitle = await page.$eval('#place h2', (e) => e.textContent);
ok('2. Click on existing building in «Үй салу» opens no card', sel === null && cardTitle === 'Үй салу', cardTitle);
await page.screenshot({ path: out + '/03_red_click_no_card.png' });

// 3. select green plot, amenities, place home, cannot build twice
const g = await page.evaluate(() => { const p = QApp.S.plots.find((x) => x.status === 'vacant'); return { id: p.id, c: p.cll }; });
await page.evaluate((ll) => QMap.map.jumpTo({ center: ll, zoom: 16.8, pitch: 50, bearing: 20 }), g.c); await idle(page);
await clickLL(page, g.c);
sel = await page.evaluate(() => QApp.S.sel && { kind: QApp.S.sel.kind, id: QApp.S.sel.id });
ok('3. Click selects green plot', sel && sel.kind === 'plot' && sel.id === g.id, JSON.stringify(sel));
const rows = await page.$$eval('#place .am', (els) => els.map((e) => e.innerText.replace(/\s+/g, ' ')));
ok('3. Panel lists 5 nearest amenities with distance + walk time', rows.length === 5 && rows.every((r) => /\d+(,\d)? (м|км)/.test(r) && /мин жаяу|ішінде/.test(r)), rows.join(' | '));
ok('3. Plot area shown', /м²/.test(await page.$eval('#place', (e) => e.innerText)));
const extra = await page.evaluate(() => ({ shed: (QMap.map.getSource('q-shed')._data.features || []).length, txt: document.getElementById('place').innerText }));
ok('New: 15-minute walkshed drawn and counted', extra.shed >= 1 && /15 минут жаяу/.test(extra.txt), 'bands ' + extra.shed);
ok('New: accessibility score shown', /Қолжетімділік ұпайы/.test(extra.txt) && /\d+\/100/.test(extra.txt));
await page.waitForTimeout(1400);
await page.screenshot({ path: out + '/04_plot_selected.png' });
await page.fill('#flRange', '9').catch(() => {});
await page.evaluate(() => { const r = document.getElementById('flRange'); r.value = 9; r.dispatchEvent(new Event('input')); });
await page.click('#placeBtn'); await page.waitForTimeout(1800); await idle(page);
const placed = await page.evaluate((id) => { const pr = QApp.S.proposals.find((p) => p.plotId === id); const plot = QApp.S.plots.find((p) => p.id === id); return pr && { floors: pr.floors, fits: QGeo.fitsInside(pr.fpXY, plot.xy, QPlots.SETBACK - 0.01), again: QPlots.validatePlacement(plot, 5, { proposals: QApp.S.proposals, D: QApp.S.D }).ok, feat: QMap.map.querySourceFeatures('q-prop').length, plotStatus: (QMap.map.querySourceFeatures('q-plots').find((f) => f.properties.fid === id) || {}).properties }; }, g.id);
ok('3. 3D home placed and footprint fits inside plot', placed && placed.fits && placed.feat >= 1, JSON.stringify(placed));
ok('3. Plot becomes unavailable (second placement rejected)', placed && placed.again === false && placed.plotStatus && placed.plotStatus.status === 'built');
await page.screenshot({ path: out + '/05_home_placed.png' });
await page.evaluate((id) => QApp.selectPlot(QApp.S.plots.find((p) => p.id === id)), g.id);
sel = await page.evaluate(() => QApp.S.sel && QApp.S.sel.kind);
ok('3. Built plot cannot be selected again as a plot', sel === 'proposal', 'sel=' + sel);
// remove and restore
const pid = await page.evaluate(() => QApp.S.proposals[0].id);
await page.click(`[data-remove="${pid}"]`); await page.waitForTimeout(600);
const restored = await page.evaluate((id) => ({ n: QApp.S.proposals.length, sel: QApp.S.sel && QApp.S.sel.kind, ok: QPlots.validatePlacement(QApp.S.plots.find((p) => p.id === id), 5, { proposals: QApp.S.proposals, D: QApp.S.D }).ok }), g.id);
ok('3. «Жобаланған үйді алып тастау» restores the plot', restored.n === 0 && restored.ok && restored.sel === 'plot', JSON.stringify(restored));
await page.click('#placeBtn'); await page.waitForTimeout(1200);

// 4. Eco AI matches distances
await page.waitForFunction(() => QApp.S.eco && QApp.S.eco.status !== 'loading', null, { timeout: 20000 });
const eco = await page.evaluate(() => ({ st: QApp.S.eco.status, txt: document.getElementById('ecoBody').innerText, title: QApp.S.eco.title, bus: QApp.S.acc.items.bus, park: QApp.S.acc.items.park }));
const busTxt = await page.evaluate(() => QEcoAI.fmtDist(QApp.S.acc.items.bus.metres));
if (expectAI === '1') ok('4. Eco AI (server, mock model) answered', eco.st === 'ok', eco.st);
ok('4. Eco AI text uses the same bus distance as the panel', eco.txt.includes(busTxt), busTxt);
ok('4. Eco AI names the analysed location', eco.txt.includes(eco.title), eco.title);
await page.screenshot({ path: out + '/06_ecoai.png' });

// 5. view mode: sale home, route / labelled distance; second home updates distances and Eco AI
await page.click('#mView'); await page.waitForTimeout(400);
await page.click('[data-filter="sale"]'); await page.waitForTimeout(400);
const homes = await page.evaluate(() => [...QApp.S.D.buildings.values()].filter((b) => { const l = QListings.listingFor(b); return l && l.type === 'sale'; }).slice(0, 2).map((b) => ({ id: b.id, c: QGeo.toLL(b.c) })));
await topDown(page, homes[0].c, 17); await clickLL(page, homes[0].c);
const h1 = await page.evaluate(() => QApp.S.sel && { kind: QApp.S.sel.kind, id: QApp.S.sel.id, bus: QApp.S.acc.items.bus.metres, method: QApp.S.acc.items.bus.method, route: (QMap.map.getSource('q-route')._data.features || []).length });
const t1 = await page.$eval('#place', (e) => e.innerText);
ok('5. Clicking a sale home opens its panel', h1 && h1.kind === 'home' && h1.id === homes[0].id, JSON.stringify(h1));
ok('5. Listing shown and labelled «Модельдік дерек»', /Сатылымда/.test(t1) && /Модельдік дерек/.test(t1) && /₸/.test(t1));
ok('5. Route (network) or «Түзу сызық бойынша» label to nearest bus stop', h1 && h1.route === 1 && (h1.method === 'network' ? /желі бойынша/.test(t1) : /Түзу сызық бойынша/.test(t1)), h1 && h1.method);
await page.waitForTimeout(1200);
await page.screenshot({ path: out + '/07_view_sale_home.png' });
const ecoA = await page.evaluate(() => QApp.S.eco && QApp.S.eco.title);
await topDown(page, homes[1].c, 17); await clickLL(page, homes[1].c);
const h2 = await page.evaluate(() => QApp.S.sel && { id: QApp.S.sel.id, bus: QApp.S.acc.items.bus.metres, title: QApp.S.sel.title });
await page.waitForFunction(() => QApp.S.eco && QApp.S.eco.status !== 'loading', null, { timeout: 20000 });
const ecoB = await page.evaluate(() => ({ title: QApp.S.eco.title, txt: document.getElementById('ecoBody').innerText, bus: QEcoAI.fmtDist(QApp.S.acc.items.bus.metres) }));
ok('5. Second home recalculates distances', h2 && h2.id === homes[1].id, `bus ${h1 && h1.bus} → ${h2 && h2.bus}`);
ok('5. Eco AI updates for the second home', ecoB.title === h2.title && ecoB.txt.includes(ecoB.bus), ecoA + ' → ' + ecoB.title);
// stale-response guard: two quick selections, only the last answer may be rendered
await page.evaluate(() => { window.__ecoRenders = []; const o = QEcoAI.analyse; QEcoAI.__o = o; });
await page.evaluate((ids) => { QApp.selectHome(QApp.S.D.buildings.get(ids[0]), { noFly: true }); setTimeout(() => QApp.selectHome(QApp.S.D.buildings.get(ids[1]), { noFly: true }), 120); }, [homes[0].id, homes[1].id]);
await page.waitForTimeout(250);
await page.waitForFunction(() => QApp.S.eco && QApp.S.eco.status !== 'loading', null, { timeout: 20000 });
const stale = await page.evaluate((id) => ({ sel: QApp.S.sel.id, title: QApp.S.eco.title, txt: document.getElementById('ecoBody').innerText, selTitle: QApp.S.sel.title, bus: QEcoAI.fmtDist(QApp.S.acc.items.bus.metres) }), homes[1].id);
ok('4/5. Stale Eco AI answer discarded after quick re-selection', stale.sel === homes[1].id && stale.title === stale.selTitle && stale.txt.includes(stale.bus), stale.title);
await page.screenshot({ path: out + '/08_view_second_home.png' });

// optional satellite basemap
await page.click('#satBtn'); await page.waitForTimeout(1500);
const satOn = await page.evaluate(() => ({ on: QMap.sat.on, year: QMap.sat.year, vis: QMap.map.getLayer('q-sat') && QMap.map.getLayoutProperty('q-sat', 'visibility'), water: QMap.map.getLayoutProperty('water', 'visibility'), pressed: document.getElementById('satBtn').getAttribute('aria-pressed') }));
ok('Satellite basemap toggles on (falls back 2025 → 2024)', satOn.on && satOn.year === '2024' && satOn.vis === 'visible' && satOn.water === 'none' && satOn.pressed === 'true', JSON.stringify(satOn));
await page.screenshot({ path: out + '/08b_satellite.png' });
await page.click('#satBtn'); await page.waitForTimeout(500);
const satOff = await page.evaluate(() => ({ on: QMap.sat.on, vis: QMap.map.getLayoutProperty('q-sat', 'visibility'), water: QMap.map.getLayoutProperty('water', 'visibility') }));
ok('Satellite basemap toggles off', !satOff.on && satOff.vis === 'none' && satOff.water === 'visible', JSON.stringify(satOff));

// 6a. comparison features are gone
const html = await page.content();
ok('6. No comparison controls (Бүгін/2050, салыстыру, split map)', !/Бүгін|Салыстыр|салыстыр|compare|split|map2/i.test(html.replace(/QALA 2050/g, '')), '');
ok('6. No page errors (desktop)', errs.length === 0, errs.slice(0, 3).join(' | '));

/* ================= mobile ================= */
const mob = await newPage({ width: 390, height: 844 }, true);
await mob.page.goto(base); await ready(mob.page); await mob.page.waitForTimeout(2500); await idle(mob.page);
await mob.page.screenshot({ path: out + '/09_mobile_open.png' });
const mg = await mob.page.evaluate(() => { const p = QApp.S.plots.find((x) => x.status === 'vacant'); return p.cll; });
await mob.page.evaluate((ll) => QMap.map.jumpTo({ center: ll, zoom: 16.5, pitch: 0, bearing: 0 }), mg); await idle(mob.page);
await mob.page.click('#sheetHandle'); await mob.page.waitForTimeout(400);   // minimise the sheet to tap the map
const mp = await mob.page.evaluate((ll) => { const pt = QMap.map.project(ll); const r = document.getElementById('map').getBoundingClientRect(); return [r.left + pt.x, r.top + pt.y]; }, mg);
await mob.page.touchscreen.tap(mp[0], mp[1]); await mob.page.waitForTimeout(800);
const msel = await mob.page.evaluate(() => ({ kind: QApp.S.sel && QApp.S.sel.kind, min: document.body.classList.contains('sheet-min') }));
ok('6. Mobile: tap selects green plot and opens sheet', msel.kind === 'plot' && !msel.min, JSON.stringify(msel));
await mob.page.screenshot({ path: out + '/10_mobile_plot.png' });
await mob.page.click('[data-tab="eco"]'); await mob.page.waitForTimeout(1600);
await mob.page.screenshot({ path: out + '/11_mobile_ecoai.png' });
const mvis = await mob.page.evaluate(() => getComputedStyle(document.getElementById('eco')).display !== 'none' && document.getElementById('ecoBody').innerText.length > 40);
ok('6. Mobile: Eco AI in collapsible panel', mvis);
ok('6. No page errors (mobile)', mob.errs.length === 0, mob.errs.slice(0, 3).join(' | '));

fs.writeFileSync(out + '/report.json', JSON.stringify(results, null, 2));
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`);
await browser.close();
process.exit(results.every((r) => r.pass) ? 0 : 1);
