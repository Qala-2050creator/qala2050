// Су AI and Энергия AI — end-to-end checks.
// Part 1 runs offline on the canvas map with demo data; part 2 on the live MapLibre map with the OSM test fixture
// (same stubs as housing-live.mjs). Serve the repo first: python3 -m http.server 8765 --bind 127.0.0.1
// Usage: node tests/browser/utility.mjs [baseUrl] [outDir] [maplibre.js]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { tile as mvtTile } from '../fixtures/mvt-city.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-utility', mlPath = '/home/claude/testlib/maplibre-gl-4.7.1-test.js'] = process.argv.slice(2);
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
const ready = (page) => page.waitForFunction(() => window.Q && Q.M && Q.mode && document.getElementById('loading').hidden, null, { timeout: 60000 });
async function idle(page) { await page.evaluate(() => new Promise((r) => { const m = Q.map.map; if (m.loaded() && !m.isMoving()) setTimeout(r, 300); else m.once('idle', () => setTimeout(r, 300)); setTimeout(r, 4000); })); }
async function livePage(vp, mobile) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: !!mobile, hasTouch: !!mobile, reducedMotion: 'reduce' });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => { errs.push('PAGEERROR ' + e.message); if (process.env.DBG) console.log('STACK', e.stack); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g|AJAXError/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await page.route(/cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net/, (r) => r.request().url().endsWith('.css') ? r.fulfill({ body: ML_CSS, contentType: 'text/css' }) : r.fulfill({ body: ML, contentType: 'text/javascript' }));
  await page.route(/tiles\.openfreemap\.org/, (r) => { const u = r.request().url(); if (/\/styles\//.test(u)) return r.fulfill({ body: STYLE, contentType: 'application/json' }); if (/\/planet$/.test(u)) return r.fulfill({ body: TILEJSON, contentType: 'application/json' }); return r.fulfill({ status: 200, body: Buffer.alloc(0), contentType: 'application/x-protobuf' }); });
  await page.route(/overpass|maps\.mail\.ru/, (r) => r.fulfill({ body: fixture, contentType: 'application/json' }));
  await page.route(/fonts\.googleapis|fonts\.gstatic|nominatim/, (r) => r.abort());
  await page.route(/tiles\.openfreemap\.org\/planet\/[^/]+\/\d+\/\d+\/\d+\.pbf/, (r) => { const m = r.request().url().match(/(\d+)\/(\d+)\/(\d+)\.pbf/); return r.fulfill({ status: 200, body: mvtTile(+m[1], +m[2], +m[3]), contentType: 'application/x-protobuf' }); });
  return { page, errs };
}
async function litePage(vp, mobile) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: !!mobile, hasTouch: !!mobile });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => { errs.push('PAGEERROR ' + e.message); if (process.env.DBG) console.log('STACK', e.stack); });
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort());
  return { page, errs };
}
const liteReady = (page) => page.waitForFunction(() => window.Q && Q.M && document.getElementById('loading').hidden, null, { timeout: 60000 });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const setRange = (page, sel, v) => page.$eval(sel, (i, v) => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, v);
async function clickLL(page, ll) {   // works on both map engines
  const p = await page.evaluate((ll) => { const r = document.getElementById('map').getBoundingClientRect(); if (Q.map.kind === 'live') { const q = Q.map.map.project(ll); return [r.left + q.x, r.top + q.y]; } const xy = QEngine.toXY(ll[0], ll[1]), q = Q.map.proj(xy[0], xy[1], 0); return [r.left + q[0], r.top + q[1]]; }, ll);
  await page.mouse.click(p[0], p[1]); await sleep(350);
}
async function centre(page, ll, zoom) { await page.evaluate(([ll, z]) => { if (Q.map.kind === 'live') Q.map.map.jumpTo({ center: ll, zoom: z, pitch: 0, bearing: 0 }); else Q.map.setView({ center: ll, zoom: z, pitch: 0, bearing: 0 }); }, [ll, zoom]); await sleep(400); }


/* =================== PART 1 — offline canvas map, demo data =================== */
{
  const { page, errs } = await litePage({ width: 1440, height: 900 });
  await page.goto(base + '?intro=0'); await liteReady(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  await page.evaluate(() => { Q.S.proposals = []; Q.S.util = null; Q.changed(true); });
  const nav = await page.evaluate(() => [...document.querySelectorAll('#nav .nav-g')].find((x) => x.querySelector('.nav-gl').textContent === Q.t('ng_main')).querySelectorAll('.nav-i span').length);
  ok('Su AI and Energy AI sit in «Негізгі құралдар» (no duplicate sections)', nav === 4 && await page.evaluate(() => Q.NAV.filter((k) => k === 'water' || k === 'energy').length === 2));

  /* ---------- Water AI ---------- */
  await page.click('#nav [data-v="water"]'); await sleep(2500);
  const w0 = await page.evaluate(() => ({ d: !!Q.U.d, n: Q.U.d && Q.U.d.blds.length, pipes: Q.U.water(Q.S.util.water.nb, Q.S.util.water.lpcd).t.links.size, tool: (Q.map.data.tool || []).length, night: Q.map.th === undefined || Q.map.th.bg !== undefined, diag: !!document.querySelector('#wDiag svg'), tags: document.querySelector('.xt-tags').textContent }));
  ok('Water: synthetic network on the district streets with pump, tower and diagram (labelled demo)', w0.d && w0.pipes > 5 && w0.tool > 50 && w0.diag && /Демо желі/.test(w0.tags), JSON.stringify(w0));
  const fx1 = await page.evaluate(() => (Q.map.data.toolfx || []).map((f) => f.xy.join()).join('|')); await sleep(500); const fx2 = await page.evaluate(() => (Q.map.data.toolfx || []).map((f) => f.xy.join()).join('|'));
  ok('Water: animated flow in the pipes', fx1.length > 0 && fx1 !== fx2);
  await page.click('#wFail'); await sleep(1000);
  const w1 = await page.evaluate(() => { const S = Q.WT.stats(), s = Q.S.util.water; return { aff: S.WS.affB.length, lost: S.lostM3, exp: s.leak * s.hours * 3.6, pop: S.affPop, money: S.money, avail: S.avail, red: (Q.map.data.tool || []).some((f) => f.t === 'pg' && f.P.color === '#ef4444'), leak: (Q.map.data.toolfx || []).some((f) => f.P.color === '#60a5fa'), txt: document.getElementById('vres').innerText }; });
  ok('Water: «Құбыр апатын модельдеу» — red pipe, leak animation, affected area, buildings and stats', w1.aff > 0 && w1.lost === w1.exp && w1.pop > 0 && w1.money > 0 && w1.avail < 1 && w1.red && w1.leak && /литрмен/i.test(w1.txt), `${w1.aff} buildings, ${w1.lost} m³, availability ${(w1.avail * 100).toFixed(1)}%`);
  await setRange(page, '#wHours', 12); await sleep(400);
  ok('Water: lost water follows duration × leak rate', await page.evaluate(() => Q.WT.stats().lostM3 === 12 * Q.S.util.water.leak * 3.6));
  const subtree = await page.evaluate(() => { const S = Q.WT.stats(); const sub = S.w.t.sub(Q.S.util.water.pipe); return S.WS.affB.every((b) => sub.has(b.node)) && S.w.con.filter((b) => sub.has(b.node)).length === S.WS.affB.length; });
  ok('Water: affected buildings = everything downstream of the failed pipe (graph search)', subtree);
  await page.click('#wUnder'); await sleep(1800);
  ok('Water: underground view hides the 3D buildings and shows ghost footprints', await page.evaluate(() => Q.layerOn('buildings') === false && (Q.map.data.tool || []).some((f) => f.t === 'pg' && f.P.kind !== 'ext' && f.P.opacity === 0.55)));
  await page.click('#wFix'); await sleep(800);
  ok('Water: «Құбырды жөндеу» restores the network and removes the leak', await page.evaluate(() => { const S = Q.WT.stats(); return !S.fail && S.WS.affB.length === 0 && S.avail === 1 && !(Q.map.data.toolfx || []).some((f) => f.P.color === '#60a5fa'); }));
  await page.click('#wCity'); await sleep(800);
  await page.click('[data-wt="use"]'); await sleep(600);
  await setRange(page, '#wPop', 400000); await setRange(page, '#wLc', 200); await setRange(page, '#wSave', 20); await page.click('#wSeason [data-s="summer"]'); await sleep(600);
  const c1 = await page.evaluate(() => { const C = Q.WT.calc(); return { daily: C.daily, saved: C.saved, heat: (Q.map.data.uheat || []).length, txt: document.getElementById('vres').innerText }; });
  ok('Water: consumption = population × L/person × (1 − saving) × season ÷ 1000', Math.abs(c1.daily - 400000 * 200 * 0.8 * 1.3 / 1000) < 0.01 && Math.abs(c1.saved - 400000 * 200 * 0.2 * 1.3 / 1000) < 0.01, `${Math.round(c1.daily)} m³/day, saved ${Math.round(c1.saved)}`);
  ok('Water: blue consumption heatmap on the map and monthly chart', c1.heat > 10 && await page.evaluate(() => !!document.querySelector('#vres .xt-bars')));
  await page.click('[data-wt="irr"]'); await sleep(500);
  ok('Water: irrigation tab asks for a park when none exists (link to the Build simulator)', await page.evaluate(() => /Құрылыс симуляторында/.test(document.getElementById('vres').innerText) && !!document.getElementById('wToPark')));
  // place a park with the Build simulator (the «Саябақ орналастыру» button) → irrigation updates
  await page.click('#wToPark'); await sleep(600);
  ok('Water: «Саябақ орналастыру» opens the Build simulator with the park selected', await page.evaluate(() => Q.S.view === 'build' && Q.placeType === 'park'));
  const free = await page.evaluate(() => { for (let r = 0; r < 5000; r += 150) for (let a = 0; a < 6.28; a += 0.4) { const ll = QEngine.toLL(r * Math.cos(a), 1500 + r * Math.sin(a)); const xy = QEngine.toXY(ll[0], ll[1]); if (!Q.D.riverXY.some((l) => QEngine.distPtLine(xy, l) < 400)) return ll; } return null; });
  const pid = await page.evaluate((ll) => Q.addProposal('park', ll).id, free); await sleep(500);
  await page.click('#nav [data-v="water"]'); await sleep(1200); await page.click('[data-wt="irr"]'); await sleep(600);
  const i1 = await page.evaluate(() => Q.WT.irr());
  await page.click('#wMeth [data-m="spr"]'); await sleep(500); const i2 = await page.evaluate(() => Q.WT.irr());
  ok('Water: a new park appears in irrigation demand; drip uses less than conventional', i1.rows.length === 1 && i1.tot.drip < i1.tot.spr && Math.abs(i1.tot.spr / i1.tot.drip - 0.9 / 0.65) < 0.001 && i2.use === i2.tot.spr, `${i1.tot.spr.toFixed(1)} → ${i1.tot.drip.toFixed(1)} m³/day`);
  await page.evaluate((id) => Q.commit((S) => { const p = S.proposals.find((x) => x.id === id); p.w = (p.w || 220) * 1.6; }), pid); await sleep(500);
  await page.evaluate(() => Q.refreshView(true)); await sleep(600);
  ok('Water: enlarging the park updates the irrigation demand automatically', await page.evaluate((x) => Q.WT.irr().tot.spr > x * 1.4, i1.tot.spr));
  await page.screenshot({ path: out + '/water_desktop.png' });

  /* ---------- Energy AI ---------- */
  await page.click('#nav [data-v="energy"]'); await sleep(1500);
  await page.evaluate(() => Q.map.setView({ center: QEngine.toLL(0, 0), zoom: 15, pitch: 50, bearing: 0 })); await sleep(900);
  const e0 = await page.evaluate(() => ({ tf: Q.U.d.tf.length, subs: Q.U.d.subs.length, feeders: Q.U.d.power.links.size, lit: (Q.map.data.tool || []).filter((f) => f.t === 'pg' && f.P.kind === 'ext' && /^#f/.test(f.P.color)).length, diag: document.querySelectorAll('#eDiag [data-tf]').length }));
  ok('Energy: substations, transformers, feeders and illuminated buildings (night)', e0.tf >= 4 && e0.subs >= 2 && e0.feeders > 3 && e0.lit > 20 && e0.diag === e0.subs + 1, JSON.stringify(e0));
  await page.click('#eFail'); await sleep(900);
  const e1 = await page.evaluate(() => { const S = Q.EN.stats(); return { dark: S.darkB.length, served: S.served, pop: S.pop, ens: S.ens, hrs: S.hrs, darkF: (Q.map.data.tool || []).filter((f) => f.t === 'pg' && f.P.color === '#111827').length, red: (Q.map.data.tool || []).some((f) => f.t === 'ln' && f.P.color === '#ef4444'), kw: S.kwCut }; });
  ok('Energy: «Электр апатын модельдеу» — buildings go dark, lines turn red, stats update', e1.dark > 0 && e1.darkF === e1.dark && e1.red && e1.served < 1 && e1.pop > 0 && Math.abs(e1.ens - e1.kw * e1.hrs) < 1e-6, `${e1.dark} dark, ${(e1.served * 100).toFixed(1)}% served, ${Math.round(e1.ens)} kWh unserved, ${e1.hrs.toFixed(1)} h`);
  await setRange(page, '#eRep', 8); await sleep(400);
  ok('Energy: recovery time follows the repair parameter', await page.evaluate((h) => Q.EN.stats().hrs > h + 4, e1.hrs));
  await page.click('#eRestore'); await sleep(3200);
  ok('Energy: «Электр жүйесін қалпына келтіру» brings the light back', await page.evaluate(() => Q.EN.stats().darkB.length === 0 && !(Q.map.data.tool || []).some((f) => f.t === 'pg' && f.P.color === '#111827')));
  // transformer pick from the diagram
  await page.evaluate(() => { Q.U.setScope('district', Q.U.d.districts[0].id); Q.refreshView(true); }); await sleep(700);
  const tId = await page.evaluate(() => document.querySelector('#eDiag [data-kind="tf"]').dataset.tf);
  await page.click(`#eDiag [data-tf="${tId}"]`); await sleep(400); await page.click('#eFail'); await sleep(600);
  ok('Energy: a transformer picked in the district diagram fails only its own buildings', await page.evaluate((id) => { const S = Q.EN.stats(); const t = Q.U.d.tfById.get(id); return S.darkB.length === t.blds.length && S.darkB.every((b) => b.tf === id); }, tId), tId);
  await page.evaluate(() => { Q.U.setScope('city'); Q.refreshView(true); }); await sleep(400);
  await page.click('#eRestore'); await sleep(500);
  // solar
  await page.click('[data-et="sun"]'); await sleep(500);
  const bl = await page.evaluate(() => { const b = Q.U.d.blds.slice().sort((a, c) => c.area - a.area)[2]; return { ll: QEngine.toLL(b.xy[0], b.xy[1]), key: b.key }; });
  await centre(page, bl.ll, 17); await clickLL(page, bl.ll); await sleep(700);
  const s0 = await page.evaluate(() => ({ bid: Q.S.util.energy.draft.bid, max: Q.EN.roof(Q.EN.bld(Q.S.util.energy.draft.bid)).max, svg: document.querySelectorAll('#eRoof svg path[fill="url(#sPv)"]').length }));
  ok('Energy: building picked on the map → isometric roof preview with blue PV panels', s0.bid === bl.key && s0.svg === Math.min(24, s0.max), JSON.stringify(s0));
  await setRange(page, '#sN', 40); await sleep(400);
  const s1 = await page.evaluate(() => ({ svg: document.querySelectorAll('#eRoof svg path[fill="url(#sPv)"]').length, map: (Q.map.data.tool || []).filter((f) => f.P.top).length }));
  ok('Energy: panel count updates the 3D roof (preview and map) within the roof space', s1.svg === Math.min(40, s0.max) && s1.map === s1.svg, JSON.stringify(s1));
  const sc = await page.evaluate(() => { const x = Q.S.util.energy.draft, C = Q.EN.calc(Object.assign({}, x, { n: Math.min(x.n, Q.EN.roof(Q.EN.bld(x.bid)).max) })); return { C, x }; });
  const n = Math.min(40, s0.max), day = n * 0.45 * 4.5 * 0.8;
  ok('Energy: production = panels × 0.45 kW × sun hours × 80 %; savings use self-consumption + export price', Math.abs(sc.C.day - day) < 1e-6 && Math.abs(sc.C.sav - day * 30.4 * (0.7 * 25 + 0.3 * 12)) < 1e-6 && Math.abs(sc.C.payback - sc.C.capex / (sc.C.sav * 12)) < 1e-9, `${sc.C.day.toFixed(1)} kWh/day, payback ${sc.C.payback.toFixed(1)} yrs`);
  await page.click('#sInst'); await sleep(600);
  const s2 = await page.evaluate(() => ({ n: Q.S.util.energy.solar.length, id: Q.S.util.energy.solar[0] && Q.S.util.energy.solar[0].id, list: document.getElementById('sList').innerText }));
  ok('Energy: «Күн панельдерін орнату» saves the system and lists it', s2.n === 1 && s2.list.length > 5);
  await page.click(`[data-se="${s2.id}"]`); await sleep(500); await setRange(page, '#sPw', 550); await page.click('#sSave'); await sleep(500);
  ok('Energy: «Өңдеу» → «Сақтау» updates the installed system', await page.evaluate(() => Q.S.util.energy.solar.length === 1 && Q.S.util.energy.solar[0].pw === 550));
  await page.click('#sReset'); await sleep(300);
  ok('Energy: «Бастапқы күйге қайтару» restores solar defaults', await page.evaluate(() => Q.S.util.energy.draft.pw === 450 && Q.S.util.energy.draft.n === 24));
  // lighting
  await page.click('[data-et="light"]'); await sleep(900);
  const l0 = await page.evaluate(() => { const C = Q.EN.lightCalc(), L = Q.S.util.energy.light; return { C, L, T: Q.EN.trafficNight(), lamps: (Q.map.data.toolfx || []).filter((f) => f.P.color === '#fde68a').length }; });
  ok('Energy: smart lighting uses Traffic AI night flow and the on-map lamps react', l0.T && l0.C.act === l0.T.v && l0.lamps > 5 && l0.C.smart < l0.C.conv, `night flow ${l0.T && l0.T.v} veh/h, ${(l0.C.red * 100).toFixed(0)}% saved`);
  await page.click('label:has(#lFromT)'); await sleep(400); await setRange(page, '#lAct', 30); await sleep(300);
  const l1 = await page.evaluate(() => Q.EN.lightCalc());
  ok('Energy: less traffic → more saving; conventional = lights × W × hours', l1.red > l0.C.red && Math.abs(l1.conv - l0.L.n * l0.L.w * l0.L.hours / 1000) < 1e-9, `${(l1.red * 100).toFixed(0)}% saved at 30 veh/h`);
  const sv1 = await page.evaluate(() => [...document.querySelectorAll('#enLight .sl-b')].map((x) => x.getAttribute('opacity')).join()); await sleep(700); const sv2 = await page.evaluate(() => [...document.querySelectorAll('#enLight .sl-b')].map((x) => x.getAttribute('opacity')).join());
  ok('Energy: animated street diagram — lamps brighten as cars pass', sv1 !== sv2);
  // integration
  await page.click('[data-et="link"]'); await sleep(600);
  await page.click('[data-lka="cut"]'); await sleep(700);
  await setRange(page, '#lkRepairenergy', 24); await sleep(700);
  const k1 = await page.evaluate(() => { const W = Q.U.waterState(); return { off: W.pumpOff, dry: W.pumpDry, aff: W.affB.length, outH: W.outH, towerH: W.towerH }; });
  ok('Link: cutting the pump transformer stops the pump; after the tower runs out, the pump zone has no water', k1.off && k1.dry && k1.aff > 0 && k1.outH > k1.towerH, JSON.stringify(k1));
  await page.click('label:has(#lkBackupenergy)'); await sleep(700);
  const k2 = await page.evaluate(() => { const W = Q.U.waterState(); return { off: W.pumpOff, aff: W.affB.length }; });
  ok('Link: backup generator restores the water service', !k2.off && k2.aff === 0, JSON.stringify(k2));
  await page.click('#nav [data-v="water"]'); await sleep(900); await page.click('[data-wt="link"]'); await sleep(600);
  ok('Link: the same shared state is visible from Water AI', await page.evaluate(() => /Резервтік генератор/.test(document.getElementById('vres').innerText) && Q.S.util.energy.backup === true));
  await page.click('[data-lka="restore"]'); await sleep(500);
  await page.screenshot({ path: out + '/energy_desktop.png' });
  // persistence + leaving
  await page.click('#nav [data-v="overview"]'); await sleep(500);
  ok('Leaving restores buildings and the map theme, clears overlays', await page.evaluate(() => Q.layerOn('buildings') !== false && !(Q.map.data.tool || []).length && !(Q.map.data.uheat || []).length));
  await page.reload(); await liteReady(page); await sleep(600);
  ok('Water/energy settings and solar systems persist after reload', await page.evaluate(() => Q.S.util && Q.S.util.energy.solar.length === 1 && Q.S.util.water.pop === 400000 && Q.S.util.water.save === 20));
  for (const k of ['water', 'energy']) { await page.evaluate((k) => { Q.open(k); Q.save(); }, k); await sleep(800); await page.reload(); await liteReady(page); await sleep(2500); }
  ok('Reloading while a utility module is open restores it', await page.evaluate(() => Q.S.view === 'energy' && !!Q.U.d && !!document.querySelector('#vres .xt-stats')));
  ok('No page errors (offline, desktop)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}

/* ---------- citywide coverage (offline demo city: both banks) ---------- */
async function citywide(page, tag) {
  const info = await page.evaluate(() => { const d = Q.U.d; const byD = new Map(); d.all.forEach((b) => byD.set(b.dist, (byD.get(b.dist) || 0) + 1)); return { n: d.all.length, R: d.all.filter((b) => b.bank === 'R').length, L: d.all.filter((b) => b.bank === 'L').length, districts: d.districts.length, distR: d.districts.filter((x) => x.bank === 'R').length, distL: d.districts.filter((x) => x.bank === 'L').length, oneEach: [...byD.values()].reduce((a, b) => a + b, 0) === d.all.length, allSnapped: d.all.every((b) => b.node >= 0 && b.tf && d.tfById.has(b.tf)) }; });
  ok(tag + ': every building on both banks is in the model, in exactly one district and on one transformer', info.R > 0 && info.L > 0 && info.distR > 0 && info.distL > 0 && info.oneEach && info.allSnapped, JSON.stringify(info));
  // totals: city = Σ districts = Σ banks (no double counting)
  const sums = await page.evaluate(() => { const d = Q.U.d, lp = Q.S.util.water.lpcd, w = Q.U.water(0, lp); const city = d.all.reduce((t, b) => t + Q.U.waterOf(b, lp), 0), dist = [...Q.U.distSum((b) => Q.U.waterOf(b, lp)).values()].reduce((a, b) => a + b, 0), kw = d.all.reduce((t, b) => t + b.kw, 0), kwD = [...Q.U.distSum((b) => b.kw).values()].reduce((a, b) => a + b, 0), tfKw = d.tf.reduce((t, x) => t + x.blds.reduce((a, b) => a + b.kw, 0), 0); return { city, dist, kw, kwD, tfKw, wDem: w.demand }; });
  ok(tag + ': citywide water and power = sum of districts = sum over transformers', Math.abs(sums.city - sums.dist) < 1e-6 && Math.abs(sums.kw - sums.kwD) < 1e-6 && Math.abs(sums.kw - sums.tfKw) < 1e-6 && Math.abs(sums.city - sums.wDem) < 1e-6, `${Math.round(sums.city)} m³/day, ${Math.round(sums.kw)} kW`);
  // three analysis levels in Water AI, left bank / right bank / centre
  await page.evaluate(() => { Q.open('water'); Q.WT.tab = 'net'; Q.refreshView(true); }); await sleep(800);
  for (const bank of ['L', 'R']) {
    const id = await page.evaluate((bank) => { const x = Q.U.d.districts.filter((z) => z.bank === bank).sort((a, b) => b.blds.length - a.blds.length)[0]; return x.id; }, bank);
    await page.click('#uLv [data-lv="district"]'); await sleep(400); await page.selectOption('#uDist', id); await sleep(1200);
    const a = await page.evaluate((id) => { const txt = document.getElementById('vres').innerText, list = Q.U.scoped(), lp = Q.S.util.water.lpcd; return { txt: txt.slice(0, 90), ok: list.length > 0 && list.every((b) => b.dist === id), use: list.reduce((t, b) => t + Q.U.waterOf(b, lp), 0) }; }, id);
    ok(`${tag}: Water AI district level on the ${bank === 'L' ? 'left' : 'right'} bank`, a.ok && a.use > 0 && /Талдау/.test(a.txt), `${a.txt.split('\n')[0]} · ${Math.round(a.use)} m³/day`);
    await page.click('#wFail'); await sleep(1000);
    const f = await page.evaluate((id) => { const S = Q.WT.stats(), s = Q.S.util.water, w = S.w, a = Q.U.treeAgg(w.t, w.con).get(s.pipe), by = {}; S.WS.affB.forEach((b) => { by[b.dist] = (by[b.dist] || 0) + 1; }); return { n: S.WS.affB.length, inD: S.WS.affB.every((b) => b.dist === id), lost: S.lostM3, pipe: s.pipe, agg: a, by, sc: Q.U.scope().district }; }, id);
    ok(`${tag}: pipe failure inside the ${bank === 'L' ? 'left' : 'right'}-bank district only affects that district`, f.n > 0 && f.inD && f.lost > 0, JSON.stringify(f));
    await page.click('#wFix'); await sleep(500);
  }
  // building level by clicking a building on each bank and in the centre
  for (const [label, pick] of [['left bank', 'L'], ['right bank', 'R'], ['centre', 'C']]) {
    const b = await page.evaluate((pick) => { const d = Q.U.d; const list = pick === 'C' ? d.all.slice().sort((a, c) => Math.hypot(a.xy[0], a.xy[1]) - Math.hypot(c.xy[0], c.xy[1])) : d.all.filter((x) => x.bank === pick && x.area > 150); const b = list[Math.floor(list.length / 3)]; return { key: b.key, ll: b.cll || QEngine.toLL(b.xy[0], b.xy[1]), cat: b.cat }; }, pick);
    await page.evaluate((ll) => (Q.map.kind === 'live' ? Q.map.map.jumpTo({ center: ll, zoom: 17, pitch: 0, bearing: 0 }) : Q.map.setView({ center: ll, zoom: 17, pitch: 0, bearing: 0 })), b.ll); await sleep(700);
    await clickLL(page, b.ll); await sleep(900);
    const r = await page.evaluate(() => ({ sc: Q.U.scope(), txt: document.getElementById('vres').innerText.slice(0, 260) }));
    ok(`${tag}: click a building (${label}) → building-level water use`, r.sc.level === 'building' && r.sc.bkey === b.key && /м³/.test(r.txt), r.txt.split('\n').slice(0, 3).join(' · '));
  }
  // camera-driven level of detail
  // the camera is moved like a user would (move events), the module redraws what is in view
  const lod = await page.evaluate(async () => { const set = (z, c) => Q.map.flyTo({ center: c, zoom: z, pitch: 0, bearing: 0, duration: 0 }); const d = Q.U.d; const L = d.all.filter((b) => b.bank === 'L'), R = d.all.filter((b) => b.bank === 'R'); const mid = (a) => a[Math.floor(a.length / 2)];
    const wait = () => new Promise((r) => setTimeout(r, 900)); const snap = () => Object.assign({}, Q.WT.lod);
    set(11.8, QEngine.toLL(0, 0)); await wait(); const far = snap();
    const l = mid(L), r = mid(R); set(15.6, QEngine.toLL(l.xy[0], l.xy[1])); await wait(); const nearL = snap();
    set(15.6, QEngine.toLL(r.xy[0], r.xy[1])); await wait(); const nearR = snap();
    return { far, nearL, nearR }; });
  ok(`${tag}: zooming out shows district choropleth + citywide heatmap; panning to either bank redraws its buildings`, lod.far.low && lod.far.dist >= 2 && lod.far.heat > 10 && !lod.nearL.low && lod.nearL.blds > 0 && lod.nearR.blds > 0, JSON.stringify(lod));
  // Energy AI: blackout in a left-bank district, solar on a left-bank roof, lighting street of that district
  await page.evaluate(() => { Q.open('energy'); Q.EN.tab = 'grid'; Q.refreshView(true); }); await sleep(900);
  const idL = await page.evaluate(() => Q.U.d.districts.filter((z) => z.bank === 'L').sort((a, b) => b.blds.length - a.blds.length)[0].id);
  await page.click('#uLv [data-lv="district"]'); await sleep(400); await page.selectOption('#uDist', idL); await sleep(1000);
  await page.click('#eFail'); await sleep(900);
  const bo = await page.evaluate((id) => { const S = Q.EN.stats(); return { n: S.darkB.length, inD: S.darkB.every((b) => b.dist === id), served: S.served }; }, idL);
  ok(`${tag}: blackout in a left-bank district only darkens that district`, bo.n > 0 && bo.inD && bo.served < 1, JSON.stringify(bo));
  await page.click('#eRestore'); await sleep(500);
  await page.click('[data-et="sun"]'); await sleep(500);
  const roof = await page.evaluate((id) => { const b = Q.U.d.all.filter((x) => x.dist === id && x.area > 250).sort((a, c) => c.area - a.area)[0]; return { key: b.key, ll: b.cll || QEngine.toLL(b.xy[0], b.xy[1]) }; }, idL);
  await page.evaluate((ll) => (Q.map.kind === 'live' ? Q.map.map.jumpTo({ center: ll, zoom: 17.3, pitch: 0, bearing: 0 }) : Q.map.setView({ center: ll, zoom: 17.3, pitch: 0, bearing: 0 })), roof.ll); await sleep(700);
  await clickLL(page, roof.ll); await sleep(800); await page.click('#sInst'); await sleep(700);
  const so = await page.evaluate((key) => { const s = Q.S.util.energy; Q.U.setScope('city'); const html = Q.EN.analysis(Q.EN.stats()); return { inst: s.solar.some((x) => x.bid === key), html: /Күн өндірісі/.test(html), day: s.solar.filter((x) => x.bid === key).length }; }, roof.key);
  ok(`${tag}: rooftop solar on a left-bank building is counted in the citywide solar production`, so.inst && so.html, JSON.stringify(so));
  await page.evaluate((id) => { Q.U.setScope('district', id); Q.EN.tab = 'light'; Q.refreshView(true); }, idL); await sleep(900);
  const li = await page.evaluate((id) => { const st = Q.EN.street(), d = Q.U.d, c = d.distById.get(id).c, m = st.segs[0][0]; return { name: st.name, near: Math.hypot(m[0] - c[0], m[1] - c[1]) < 2500, city: Q.EN.cityLights().n }; }, idL);
  ok(`${tag}: smart lighting uses a street of the selected district and gives citywide totals`, li.near && li.city > 10, JSON.stringify(li));
  // new construction is included automatically
  const nb = await page.evaluate(() => { const before = Q.U.d.all.length, kw0 = Q.U.d.all.reduce((t, b) => t + b.kw, 0); const L = Q.U.d.all.find((b) => b.bank === 'L'); const ll = QEngine.toLL(L.xy[0] + 30, L.xy[1] + 30); Q.addProposal('apartment', ll); Q.U.refreshNew(); const b = Q.U.d.all.find((x) => x.src === 'new'); return { added: Q.U.d.all.length - before, bank: b && b.bank, pop: b && Math.round(b.pop), dkw: Q.U.d.all.reduce((t, x) => t + x.kw, 0) - kw0, water: b && Q.U.waterOf(b, 160) }; });
  ok(`${tag}: a newly built apartment block joins water and energy totals on its bank`, nb.added === 1 && nb.bank === 'L' && nb.pop > 0 && nb.dkw > 0 && nb.water > 0, JSON.stringify(nb));
  await page.evaluate(() => { Q.S.proposals = Q.S.proposals.filter((p) => p.type !== 'apartment'); Q.changed(true); Q.U.setScope('city'); Q.EN.tab = 'grid'; Q.save(); });
}
{
  const { page, errs } = await litePage({ width: 1440, height: 900 });
  await page.goto(base + '?intro=0'); await liteReady(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  await page.evaluate(() => { Q.S.util = null; Q.open('water'); }); await sleep(2500);
  await citywide(page, 'Offline city');
  await page.screenshot({ path: out + '/citywide_offline.png' });
  ok('No page errors (citywide offline)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
/* ---------- mobile ---------- */
{
  const { page, errs } = await litePage({ width: 390, height: 844 }, true);
  await page.goto(base + '?intro=0'); await liteReady(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  const res = [];
  for (const k of ['water', 'energy']) for (const t of k === 'water' ? ['net', 'use', 'irr', 'link'] : ['grid', 'sun', 'light', 'link']) {
    await page.evaluate(([k, t]) => { if (k === 'water') Q.WT.tab = t; else Q.EN.tab = t; Q.open(k); Q.refreshView(true); document.body.classList.add('panel-open'); }, [k, t]); await sleep(1300);
    res.push(await page.evaluate(() => { const p = document.getElementById('panel'), b = p.getBoundingClientRect(), body = p.querySelector('.pbody'); return { v: Q.S.view, fits: b.left >= -1 && b.right <= innerWidth + 1, noX: body.scrollWidth <= body.clientWidth + 1 }; }));
  }
  await page.screenshot({ path: out + '/energy_mobile.png' });
  ok('Mobile: every tab of both modules fits, no sideways scroll', res.every((r) => r.fits && r.noX), JSON.stringify(res.filter((r) => !(r.fits && r.noX))));
  ok('No page errors (offline, mobile)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
/* =================== PART 2 — live MapLibre map, OSM fixture =================== */
{
  const { page, errs } = await livePage({ width: 1600, height: 900 });
  await page.goto(base + '?intro=0'); await ready(page); await page.click('[data-o]').catch(() => {}); await sleep(1500); await idle(page);
  await page.evaluate(() => { Q.S.util = null; Q.save(); });
  await page.click('#nav [data-v="water"]'); await sleep(4000);
  const d = await page.evaluate(() => Q.U.d && { kind: Q.U.d.kind, cover: Q.U.d.cover, n: Q.U.d.base.length, e: Q.U.d.g.edges.length, R: Q.U.d.base.filter((b) => b.bank === 'R').length, L: Q.U.d.base.filter((b) => b.bank === 'L').length, dist: Q.U.d.districts.map((x) => x.name).join(','), cats: [...new Set(Q.U.d.base.map((b) => b.cat))].join(',') });
  ok('Live map: the whole city is read from the map\'s vector tiles (both banks, named districts, categories)', d && d.cover === 'city' && d.n > 1500 && d.R > 300 && d.L > 300 && /Орталық/.test(d.dist) && /Сол жағалау/.test(d.dist) && /school/.test(d.cats) && /health/.test(d.cats), JSON.stringify(d));
  const rv = await page.evaluate(() => ({ segs: (Q.U.d.riverSegs || []).length, wrong: Q.U.d.all.filter((b) => { const ll = QEngine.toLL(b.xy[0], b.xy[1]); return (ll[1] > 44.842) !== (b.bank === 'R'); }).length }));
  ok('Live map: banks come from the river centre-line in the tiles (every building on the correct side)', rv.segs > 20 && rv.wrong === 0, JSON.stringify(rv));
  ok('Live map: heatmap layer and tool layers exist', await page.evaluate(() => !!Q.map.map.getLayer('q-uheat') && !!Q.map.map.getLayer('q-tool-ext')));
  await citywide(page, 'Live city');
  await page.evaluate(() => { Q.open('water'); Q.U.setScope('city'); Q.refreshView(true); }); await sleep(800);
  await page.click('#wFail'); await sleep(800); await page.click('#wUnder'); await sleep(2000); await idle(page);
  ok('Live map: underground view hides 3D buildings', await page.evaluate(() => Q.map.map.getLayoutProperty('q-3d', 'visibility') === 'none'));
  await page.screenshot({ path: out + '/water_live.png' });
  await page.click('#nav [data-v="energy"]'); await sleep(1500); await idle(page);
  ok('Live map: energy view renders lit buildings in 3D at night', await page.evaluate(() => Q.map.theme === 'night' && Q.map.map.queryRenderedFeatures({ layers: ['q-tool-ext'] }).length > 0));
  await page.screenshot({ path: out + '/energy_live.png' });
  await page.click('#nav [data-v="traffic"]'); await sleep(800);
  ok('Live map: leaving restores buildings and theme', await page.evaluate(() => Q.map.map.getLayoutProperty('q-3d', 'visibility') !== 'none' && Q.map.theme === Q.S.theme));
  ok('No page errors (live map)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
await browser.close();
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} passed`);
fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
