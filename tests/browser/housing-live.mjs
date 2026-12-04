// Full original app + housing tools on the live (MapLibre) map, offline:
// MapLibre from a local copy, OpenFreeMap style/tiles/fonts stubbed (empty tiles), Overpass answered by the
// synthetic fixture (TEST ONLY). Serve the repo statically, e.g. python3 -m http.server 8765.
// Usage: node tests/browser/housing-live.mjs <baseUrl> <outDir> <maplibre.js>
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-full', mlPath = '/home/claude/testlib/maplibre-gl-4.7.1-test.js'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const fixture = fs.readFileSync(new URL('../fixtures/overpass-district.json', import.meta.url));
const ML = fs.readFileSync(mlPath);
const ML_CSS = '.maplibregl-map{position:relative;overflow:hidden}.maplibregl-canvas{position:absolute;left:0;top:0}.maplibregl-ctrl-bottom-right{position:absolute;right:0;bottom:0;z-index:2}.maplibregl-ctrl-attrib{background:rgba(255,255,255,.7);padding:0 5px;font-size:10px}.maplibregl-ctrl-attrib-button{display:none}';
const STYLE = JSON.stringify({ version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { openmaptiles: { type: 'vector', tiles: ['https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf'], maxzoom: 14 } },
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f1ede4' } }, { id: 'water', type: 'fill', source: 'openmaptiles', 'source-layer': 'water', paint: { 'fill-color': '#a0c8f0' } },
    { id: 'road', type: 'line', source: 'openmaptiles', 'source-layer': 'transportation', paint: { 'line-color': '#fff' } }, { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: { 'fill-color': '#ddd' } },
    { id: 'place', type: 'symbol', source: 'openmaptiles', 'source-layer': 'place', layout: { 'text-field': '{name}', 'text-font': ['Noto Sans Regular'] } }] });
const TILEJSON = JSON.stringify({ tilejson: '3.0.0', tiles: ['https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf'], version: '3.16.0' });
const results = []; const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
async function newPage(vp, mobile) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: !!mobile, hasTouch: !!mobile, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g|AJAXError/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  page.on('request', (r) => { if (/eco-ai|ecoai|\/api\/health/i.test(r.url())) errs.push('ECO-AI REQUEST ' + r.url()); });
  await page.route(/cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net/, (r) => r.request().url().endsWith('.css') ? r.fulfill({ body: ML_CSS, contentType: 'text/css' }) : r.fulfill({ body: ML, contentType: 'text/javascript' }));
  await page.route(/tiles\.openfreemap\.org/, (r) => { const u = r.request().url(); if (/\/styles\//.test(u)) return r.fulfill({ body: STYLE, contentType: 'application/json' }); if (/\/planet$/.test(u)) return r.fulfill({ body: TILEJSON, contentType: 'application/json' }); return r.fulfill({ status: 200, body: Buffer.alloc(0), contentType: 'application/x-protobuf' }); });
  await page.route(/overpass|maps\.mail\.ru/, (r) => r.fulfill({ body: fixture, contentType: 'application/json' }));
  await page.route(/fonts\.googleapis|fonts\.gstatic|nominatim/, (r) => r.abort());
  return { page, errs };
}
const ready = (page) => page.waitForFunction(() => window.Q && Q.M && Q.mode && document.getElementById('loading').hidden, null, { timeout: 60000 });
async function idle(page) { await page.evaluate(() => new Promise((r) => { const m = Q.map.map; if (m.loaded() && !m.isMoving()) setTimeout(r, 300); else m.once('idle', () => setTimeout(r, 300)); setTimeout(r, 4000); })); }
async function clickLL(page, ll) { const p = await page.evaluate((ll) => { const pt = Q.map.map.project(ll); const r = document.getElementById('map').getBoundingClientRect(); return [r.left + pt.x, r.top + pt.y]; }, ll); await page.mouse.click(p[0], p[1]); await page.waitForTimeout(400); }
async function topDown(page, ll, z = 16.6) { await page.evaluate(([ll, z]) => Q.map.map.jumpTo({ center: ll, zoom: z, pitch: 0, bearing: 0 }), [ll, z]); await idle(page); }

const { page, errs } = await newPage({ width: 1600, height: 900 });
await page.goto(base + '?intro=0'); await ready(page);
await page.click('[data-o]').catch(() => {}); await page.waitForTimeout(1500); await idle(page);
ok('Live 3D map (MapLibre) boots with the original app', await page.evaluate(() => Q.mode === 'live' && !!Q.map.map.getLayer('q-3d')), await page.evaluate(() => Q.mode + ' / data ' + Q.D.mode));
await page.screenshot({ path: out + '/01_open.png' });

/* ---------- 1. original module inventory ---------- */
const navs = await page.evaluate(() => Q.NAVG.flatMap(([, ks]) => ks));
const opened = [];
for (const k of navs) {
  await page.click(`#nav [data-v="${k}"]`); await page.waitForTimeout(350);
  const hd = await page.evaluate((k) => document.querySelector('#panel h2') && document.querySelector('#panel h2').textContent === Q.t('nav_' + k), k);
  if (hd) opened.push(k);
}
ok('All remaining modules open from the main navigation (' + navs.length + ')', opened.length === navs.length && !opened.some((x) => x.endsWith('?')), opened.join(', '));

/* ---------- 1b. removed modules: Мұрағат, Презентация, ЭКО AI, Салыстыру ---------- */
const REMOVED = ['reports', 'present', 'eco', 'compare'];
const rm = await page.evaluate((R) => {
  const res = { inNav: R.filter((k) => Q.NAV.includes(k) || document.querySelector(`#nav [data-v="${k}"]`)), views: R.filter((k) => Q.views[k]), opens: [] };
  for (const k of R) { Q.open(k); res.opens.push(Q.S.view); }
  res.groups = [...document.querySelectorAll('#nav .nav-g')].map((g) => g.querySelectorAll('.nav-i').length);
  res.dom = ['#map2', '#deck', '#lblA', '#lblB', '#hEcoCard'].filter((q) => document.querySelector(q));
  res.globals = ['QEcoAI', 'QEcoPrompt'].filter((g) => window[g]).concat(['openDeck', 'closeDeck'].filter((f) => window.QPitch && QPitch[f])).concat(['openCompare', 'closeCompare'].filter((f) => Q[f]));
  return res;
}, REMOVED);
ok('Removed modules are gone from navigation, registry and routing (open → Шолу)', !rm.inNav.length && !rm.views.length && rm.opens.every((v) => v === 'overview'), JSON.stringify(rm.opens));
ok('No empty navigation groups; no leftover split-map, deck or Eco AI elements', rm.groups.every((n) => n > 0) && !rm.dom.length && !rm.globals.length, 'groups ' + rm.groups.join('/') + (rm.dom.length || rm.globals.length ? ' leftovers ' + rm.dom.concat(rm.globals).join(',') : ''));
await page.evaluate(() => { localStorage.setItem('qala.state.v1', JSON.stringify(Object.assign(JSON.parse(localStorage.getItem('qala.state.v1') || '{}'), { view: 'compare', compare: { a: 'baseline', b: 'current' }, saved: { 'Ескі сценарий': { v: 1, proposals: [], trees: [], closures: [], t: 1, chi: 60 } } }))); });
await page.reload(); await ready(page); await page.waitForTimeout(800); await idle(page);
const st = await page.evaluate(() => ({ view: Q.S.view, saved: Object.keys(Q.S.saved), h2: document.querySelector('#panel h2').textContent, compare: 'compare' in Q.S }));
ok('Old saved state pointing to a removed module opens «Шолу» and keeps saved scenarios', st.view === 'overview' && st.h2 === 'Шолу' && st.saved.includes('Ескі сценарий') && !st.compare, JSON.stringify(st));
const ex = await page.evaluate(() => { document.getElementById('bExport').click(); const m = document.getElementById('modal'); return { open: !m.hidden, items: [...m.querySelectorAll('[data-rep]')].map((b) => b.dataset.rep) }; });
const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 10000 }).catch(() => null), page.click('#modal [data-rep="exportJson"]')]);
ok('«Экспорт» opens an export menu (reports, CSV, JSON, PNG, import) and downloads', ex.open && ['scenarioReport', 'budgetCsv', 'citizenCsv', 'exportJson', 'screenshot', 'methodology'].every((k) => ex.items.includes(k)) && !ex.items.includes('compareReport') && dl && /\.json$/.test(dl.suggestedFilename()), ex.items.join(',') + ' · ' + (dl && dl.suggestedFilename()));

/* ---------- 2. Transport AI («Көлік AI») normal workflow ---------- */
await page.click('#nav [data-v="traffic"]'); await page.waitForTimeout(300);
const t0 = await page.evaluate(() => ({ idx: Q.M.traffic.index, mode: Q.S.trafficMode, rows: document.querySelectorAll('#panel tr[data-ll]').length, title: document.querySelector('#panel h2').textContent }));
await page.selectOption('#tMode', 'evening'); await page.waitForTimeout(300);
const t1 = await page.evaluate(() => ({ idx: Q.M.traffic.index, mode: Q.S.trafficMode }));
await page.click('#tClose');
const road = await page.evaluate(() => { const r = Q.D.roads.find((x) => x.mid); return r.mid; });
await topDown(page, road, 15.5); await clickLL(page, road);
const t2 = await page.evaluate(() => ({ closures: Q.S.closures.length, idx: Q.M.traffic.index }));
await page.click('#tClose'); await page.click('#tPlay'); await page.waitForTimeout(600); await page.evaluate(() => Q.togglePlay(false));
ok('Көлік AI: title, time-of-day mode, bottleneck table', t0.title === 'Көлік AI' && t1.mode === 'evening' && t0.rows > 0 && t1.idx !== t0.idx, `index ${t0.idx.toFixed(3)} → ${t1.idx.toFixed(3)}, ${t0.rows} bottlenecks`);
ok('Көлік AI: road closure tool on the live map', t2.closures === 1, 'closures ' + t2.closures + ', index ' + t2.idx.toFixed(3));
await page.screenshot({ path: out + '/02_transport_ai.png' });
await page.evaluate(() => Q.commit((S) => { S.closures = []; })); await page.selectOption('#tMode', 'morning'); await page.waitForTimeout(500);

/* ---------- 2b. Көлік AI «Тиімді бағыт» on the live map ---------- */
await page.click('#rtDemo'); await page.waitForTimeout(1500); await idle(page);
const rt1 = await page.evaluate(() => { const r = Q.R.result(); const src = Q.map.map.getSource('route')._data.features; return { ok: r && r.ok, msg: Q.R.msg, t: r && r.ok && r.fast.time, differs: r && r.differs, kinds: src.map((f) => f.properties.kind), vis: Q.map.map.getLayoutProperty('q-route', 'visibility') || 'visible', cov: (document.querySelector('.rt-cov') || {}).textContent }; });
ok('Live map: «Демо маршрут» draws the recommended route (and the shortest one when different)', rt1.ok && rt1.kinds.includes('best') && rt1.kinds.includes('a') && rt1.kinds.includes('b') && rt1.vis === 'visible' && (!rt1.differs || rt1.kinds.includes('short')), JSON.stringify({ t: rt1.t && +(rt1.t / 60).toFixed(1), differs: rt1.differs, kinds: rt1.kinds, msg: rt1.msg }));
await page.screenshot({ path: out + '/02b_route_peak.png' });
await page.click('[data-rmode="offpeak"]'); await page.waitForTimeout(800);
const rt2 = await page.evaluate(() => { const r = Q.R.result(); return r && r.ok && r.fast.time; });
ok('Live map: switching to «Шыңнан тыс» recalculates the route', rt2 && rt2 < rt1.t, `${(rt1.t / 60).toFixed(1)} → ${(rt2 / 60).toFixed(1)} min`);
await page.click('[data-rmode="morning"]'); await page.waitForTimeout(500);
await page.click('#rtClear'); await page.waitForTimeout(300);

/* ---------- 3. «Үй салу» inside the map ---------- */
const traffic0 = await page.evaluate(() => Q.M.traffic.index), pop0 = await page.evaluate(() => Q.M.pop);
await page.click('#hBar [data-hm="build"]');
await page.waitForFunction(() => Q.H.status === 'ok' && Q.H.plots.length > 0, null, { timeout: 30000 }); await page.waitForTimeout(600); await idle(page);
const b0 = await page.evaluate(() => ({ view: Q.S.view, info: !document.getElementById('info').hidden, h3: document.querySelector('#info h3').textContent, nav: document.querySelectorAll('#nav .nav-i').length }));
ok('«Үй салу» opens inside the map; current module and navigation unchanged', b0.view === 'traffic' && b0.info && b0.h3 === 'Үй салу' && b0.nav === navs.length, JSON.stringify(b0));
await page.screenshot({ path: out + '/03_build_mode.png' });
const red = await page.evaluate(() => { const p = Q.H.plots.find((x) => x.status === 'unavailable') || Q.H.plots.find((x) => x.status !== 'vacant'); return { id: p.id, c: p.cll }; });
const notes0 = await page.evaluate(() => (Q.notes || []).length);
await topDown(page, red.c); await clickLL(page, red.c);
const r1 = await page.evaluate(() => ({ sel: Q.H.sel, h3: document.querySelector('#info h3').textContent, info: !document.getElementById('info').hidden }));
ok('Red plot ignores selection (no card, no message)', r1.sel === null && r1.h3 === 'Үй салу' && await page.evaluate((n) => (Q.notes || []).length === n, notes0), red.id);
const bld = await page.evaluate(() => { const b = [...Q.H.D.buildings.values()].find((x) => x.res && x.area > 600); return QGeo.toLL(b.c); });
await topDown(page, bld); await clickLL(page, bld);
ok('Existing building ignores selection in «Үй салу»', await page.evaluate(() => Q.H.sel === null && document.querySelector('#info h3').textContent === 'Үй салу'));
const road2 = await page.evaluate(() => { const r = [...Q.H.D.roads.values()].find((x) => x.width >= 6); return QGeo.toLL(r.xy[Math.floor(r.xy.length / 2)]); });
await topDown(page, road2); await clickLL(page, road2);
ok('Road ignores selection in «Үй салу»', await page.evaluate(() => Q.H.sel === null && Q.S.closures.length === 0 && !Q.tool));
const g = await page.evaluate(() => { const p = Q.H.plots.filter((x) => Q.H._t.available(x)).sort((a, b) => b.score - a.score)[0]; return { id: p.id, c: p.cll }; });
await page.evaluate((ll) => Q.map.map.jumpTo({ center: ll, zoom: 16.8, pitch: 50, bearing: 20 }), g.c); await idle(page);
await clickLL(page, g.c);
const s1 = await page.evaluate(() => Q.H.sel && { kind: Q.H.sel.kind, id: Q.H.sel.id, rows: document.querySelectorAll('#info .ham').length, txt: document.getElementById('info').innerText });
ok('Green plot opens its details in the info panel', s1 && s1.kind === 'plot' && s1.id === g.id, s1 && s1.id);
ok('Nearby bus stop, park, school, clinic, shop with distance and walking time', s1 && s1.rows === 5 && /мин жаяу/.test(s1.txt) && /(\d+ м|км)/.test(s1.txt));
ok('Walking route and 15-minute walk zone drawn', await page.evaluate(() => Q.map.map.getSource('qh-route')._data.features.length === 1 && Q.map.map.getSource('qh-shed')._data.features.length >= 1));
ok('Plot labelled «Модельдік телім»', /Модельдік телім/.test(s1.txt));
const sc = await page.evaluate(() => ({ score: Q.H._t.plotById(Q.H.sel.id).score, bus: QAccess.fmtDist(Q.H.acc.items.bus.metres), txt: document.getElementById('info').innerText }));
ok('Plot score and distances computed without Eco AI (QAccess)', Number.isFinite(sc.score) && sc.txt.includes(sc.score + '/100') && sc.txt.includes(sc.bus), sc.score + '/100, bus ' + sc.bus);
await page.screenshot({ path: out + '/04_plot_selected.png' });
await page.evaluate(() => { const r = document.getElementById('hFlRange'); r.value = 9; r.dispatchEvent(new Event('input')); });
await page.evaluate(() => { Q.S.layers.proposals = false; Q.changed(); });   // user had hidden the proposals layer
await page.click('#hPlace'); await page.waitForTimeout(1500); await idle(page);
const pl = await page.evaluate((id) => {
  const p = Q.S.proposals.find((x) => x.hPlot === id), plot = Q.H._t.plotById(id); if (!p) return null;
  const d = QEngine.derive(p, QEngine.mergeA(Q.S.assumptions));
  return { type: p.type, floors: p.floors, fits: QGeo.fitsInside(d.ring.slice(0, -1).map(QGeo.toXY), plot.xy, QPlots.SETBACK - 1), drawn: Q.map.map.getSource('proposals')._data.features.some((f) => f.properties.id === p.id), vis: Q.map.map.getLayoutProperty('q-proposals', 'visibility') || 'visible', status: (Q.map.map.getSource('qh-plots')._data.features.find((f) => f.properties.fid === id) || {}).properties.status, avail: Q.H._t.available(plot), sel: Q.H.sel && Q.H.sel.kind, traffic: Q.M.traffic.index, pop: Q.M.pop };
}, g.id);
ok('Proposed home appears in 3D inside the plot (proposals layer switched back on)', pl && pl.drawn && pl.fits && pl.floors === 9 && pl.vis === 'visible', JSON.stringify(pl && { type: pl.type, fits: pl.fits, drawn: pl.drawn }));
ok('Plot marked occupied; second placement impossible', pl && pl.status === 'built' && pl.avail === false);
await page.evaluate((id) => Q.H._t.selectPlot(Q.H._t.plotById(id)), g.id);
ok('Occupied plot cannot be selected for another build', await page.evaluate(() => Q.H.sel && Q.H.sel.kind === 'proposal'));
ok('New home reaches the original modules (population, Көлік AI index)', pl && pl.pop > pop0 && pl.traffic > traffic0, `pop ${Math.round(pop0)} → ${Math.round(pl.pop)}, traffic ${traffic0.toFixed(4)} → ${pl.traffic.toFixed(4)}`);
await page.screenshot({ path: out + '/05_home_placed.png' });
await page.keyboard.press('Control+z'); await page.waitForTimeout(500);
const und = await page.evaluate((id) => !Q.S.proposals.some((p) => p.hPlot === id), g.id);
await page.keyboard.press('Control+y'); await page.waitForTimeout(500);
const red2 = await page.evaluate((id) => Q.S.proposals.some((p) => p.hPlot === id), g.id);
ok('Undo / redo work for the placed home', und && red2);
await page.evaluate((id) => Q.H._t.selectProposal(Q.S.proposals.find((p) => p.hPlot === id)), g.id);
const pid = await page.evaluate(() => Q.H.sel.id);
await page.click(`#info [data-hremove="${pid}"]`); await page.waitForTimeout(600);
ok('«Жобаланған үйді алып тастау» restores the plot', await page.evaluate((id) => !Q.S.proposals.some((p) => p.hPlot === id) && Q.H._t.available(Q.H._t.plotById(id)) && Q.H.sel && Q.H.sel.kind === 'plot', g.id));

/* ---------- 4. «Үйлерді қарау» ---------- */
await page.click('#hBar [data-hm="view"]'); await page.waitForTimeout(300);
await page.click('#hBar [data-hf="sale"]'); await page.waitForTimeout(300);
const homes = await page.evaluate(() => [...Q.H.D.buildings.values()].filter((b) => { const l = QListings.listingFor(b); return l && l.type === 'sale'; }).slice(0, 2).map((b) => ({ id: b.id, c: QGeo.toLL(b.c) })));
await topDown(page, homes[0].c, 17); await clickLL(page, homes[0].c);
const v1 = await page.evaluate(() => Q.H.sel && { id: Q.H.sel.id, bus: Q.H.acc.items.bus.metres, txt: document.getElementById('info').innerText, route: Q.map.map.getSource('qh-route')._data.features.length });
ok('«Сатылымда» home opens in the info panel with listing «Модельдік дерек»', v1 && v1.id === homes[0].id && /Сатылымда/.test(v1.txt) && /Модельдік дерек/.test(v1.txt) && /₸/.test(v1.txt));
ok('Route / distance to nearest bus stop shown', v1 && v1.route === 1 && /автобус аялдамасы/.test(v1.txt));
await page.waitForTimeout(1200); await page.screenshot({ path: out + '/06_view_home.png' });
await topDown(page, homes[1].c, 17); await clickLL(page, homes[1].c);
const v2 = await page.evaluate(() => ({ id: Q.H.sel.id, bus: Q.H.acc.items.bus.metres, txt: document.getElementById('info').innerText, busTxt: QAccess.fmtDist(Q.H.acc.items.bus.metres) }));
ok('Another home updates the details and distances', v2.id === homes[1].id && v2.txt.includes(v2.busTxt), `bus ${v1 && v1.bus} → ${v2.bus}`);

/* ---------- 5. mode closed: original map interactions ---------- */
await page.click('#hBar [data-hm="off"]'); await page.waitForTimeout(300);
const fac = await page.evaluate(() => { const f = Q.D.fac.find((x) => Q.facVisible(x)); return f ? [f.lng, f.lat] : null; });
let orig = null;
if (fac) { await topDown(page, fac, 16.5); await clickLL(page, fac); orig = await page.evaluate(() => ({ info: !document.getElementById('info').hidden, h3: (document.querySelector('#info h3') || {}).textContent, housing: Q.H.mode })); }
ok('With the mode closed, map clicks go to the original info panel', orig && orig.info && orig.housing === null && orig.h3 !== 'Үй салу', JSON.stringify(orig));

/* ---------- 5b. scenario save / load, Pitch Mode ---------- */
await page.evaluate(() => Q.addProposal('park', Q.map.getView().center)); await page.waitForTimeout(300);
await page.click('#bSave'); await page.fill('#pIn', 'Тест сценарий'); await page.click('#modal [data-o]'); await page.waitForTimeout(400);
const n0 = await page.evaluate(() => Q.S.proposals.length);
await page.evaluate(() => Q.commit((S) => { S.proposals = []; })); await page.waitForTimeout(300);
await page.selectOption('#bLoad', 'Тест сценарий'); await page.waitForTimeout(500);
const ld = await page.evaluate(() => ({ n: Q.S.proposals.length, name: Q.S.scName, saved: Object.keys(Q.S.saved) }));
ok('Scenario save and load', n0 > 0 && ld.n === n0 && ld.name === 'Тест сценарий' && ld.saved.includes('Ескі сценарий'), `${n0} objects · ${ld.saved.join(', ')}`);
await page.click('#pitchBtn'); await page.waitForTimeout(300);
const pm = await page.evaluate(() => [...document.querySelectorAll('#modal [data-m]')].map((b) => b.dataset.m));
await page.click('#modal [data-m="2"]'); await page.waitForTimeout(1500);
const p1 = await page.evaluate(() => QPitch.isOn() && !document.getElementById('pitch').hidden);
await page.click('#pitch [data-p="next"]'); await page.waitForTimeout(800); await page.click('#pitch [data-p="next"]'); await page.waitForTimeout(800);
const step = await page.evaluate(() => (document.querySelector('#pitch .pstep') || {}).textContent);
await page.click('#pitch [data-p="exit"]'); await page.waitForTimeout(800);
const p2 = await page.evaluate(() => !QPitch.isOn() && Q.S.proposals.length);
ok('«Питч режимі» starts, steps and exits (no Presentation button)', p1 && !pm.includes('deck') && /^3 \//.test(step) && p2 === n0, `modes ${pm.join(',')} · step ${step}`);
ok('No page errors and no Eco AI requests (desktop)', errs.length === 0, errs.slice(0, 3).join(' | '));

/* ---------- 6. mobile ---------- */
const mob = await newPage({ width: 390, height: 844 }, true);
await mob.page.goto(base + '?intro=0'); await ready(mob.page); await mob.page.click('[data-o]').catch(() => {}); await mob.page.waitForTimeout(800);
await mob.page.click('#hBar [data-hm="build"]');
await mob.page.waitForFunction(() => Q.H.status === 'ok', null, { timeout: 30000 }); await idle(mob.page);
const mg = await mob.page.evaluate(() => Q.H.plots.find((x) => Q.H._t.available(x)).cll);
await mob.page.evaluate((ll) => {   // put the plot in the visible gap between the bar and the panel, as a user would pan it
  const m = Q.map.map; m.jumpTo({ center: ll, zoom: 16.5, pitch: 0, bearing: 0 });
  const r = document.getElementById('map').getBoundingClientRect(), bar = document.getElementById('hBar').getBoundingClientRect(), inf = document.getElementById('info').getBoundingClientRect();
  const target = (bar.bottom + inf.top) / 2 - r.top; m.panBy([0, r.height / 2 - target], { duration: 0 });
}, mg); await idle(mob.page);
const mp = await mob.page.evaluate((ll) => { const pt = Q.map.map.project(ll); const r = document.getElementById('map').getBoundingClientRect(); return [r.left + pt.x, r.top + pt.y]; }, mg);
await mob.page.touchscreen.tap(mp[0], mp[1]); await mob.page.waitForTimeout(800);
ok('Mobile: tap selects a green plot', await mob.page.evaluate(() => Q.H.sel && Q.H.sel.kind === 'plot'));
await mob.page.screenshot({ path: out + '/07_mobile_plot.png' });
await mob.page.click('#hPlace'); await mob.page.waitForTimeout(1200);
ok('Mobile: house placed on the map', await mob.page.evaluate(() => { const p = Q.S.proposals.find((x) => x.hPlot); return !!p && Q.map.map.getSource('proposals')._data.features.some((f) => f.properties.id === p.id); }));
const mn = await mob.page.evaluate(() => { document.body.classList.add('nav-open'); const g = [...document.querySelectorAll('#nav .nav-g')].map((x) => x.querySelectorAll('.nav-i').length); const ids = [...document.querySelectorAll('#nav .nav-i')].map((b) => b.dataset.v); return { g, ids }; });
ok('Mobile: menu has no removed modules or empty groups', mn.g.every((n) => n > 0) && !mn.ids.some((k) => ['reports', 'present', 'eco', 'compare'].includes(k)), mn.ids.join(','));
await mob.page.screenshot({ path: out + '/08_mobile_nav.png' });
ok('No page errors and no Eco AI requests (mobile)', mob.errs.length === 0, mob.errs.slice(0, 3).join(' | '));

fs.writeFileSync(out + '/report.json', JSON.stringify(results, null, 2));
console.log(`\n${results.filter((r) => r.pass).length}/${results.length} passed`);
await browser.close(); process.exit(results.every((r) => r.pass) ? 0 : 1);
