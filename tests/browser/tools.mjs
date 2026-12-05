// «Негізгі құралдар»: Көпір салу, Саябақ жобалау, Қолжетімді қала — end-to-end checks.
// Part 1 runs offline on the canvas map with demo data; part 2 on the live MapLibre map with the OSM test fixture
// (same stubs as housing-live.mjs). Serve the repo first: python3 -m http.server 8765 --bind 127.0.0.1
// Usage: node tests/browser/tools.mjs [baseUrl] [outDir] [maplibre.js]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-tools', mlPath = '/home/claude/testlib/maplibre-gl-4.7.1-test.js'] = process.argv.slice(2);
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
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g|AJAXError/i.test(m.text())) errs.push('CONSOLE ' + m.text()); });
  page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); });
  await page.route(/cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net/, (r) => r.request().url().endsWith('.css') ? r.fulfill({ body: ML_CSS, contentType: 'text/css' }) : r.fulfill({ body: ML, contentType: 'text/javascript' }));
  await page.route(/tiles\.openfreemap\.org/, (r) => { const u = r.request().url(); if (/\/styles\//.test(u)) return r.fulfill({ body: STYLE, contentType: 'application/json' }); if (/\/planet$/.test(u)) return r.fulfill({ body: TILEJSON, contentType: 'application/json' }); return r.fulfill({ status: 200, body: Buffer.alloc(0), contentType: 'application/x-protobuf' }); });
  await page.route(/overpass|maps\.mail\.ru/, (r) => r.fulfill({ body: fixture, contentType: 'application/json' }));
  await page.route(/fonts\.googleapis|fonts\.gstatic|nominatim/, (r) => r.abort());
  return { page, errs };
}
async function litePage(vp, mobile) {
  const ctx = await browser.newContext({ viewport: vp, isMobile: !!mobile, hasTouch: !!mobile });
  const page = await ctx.newPage(); const errs = [];
  page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message));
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
  await page.evaluate(() => { Q.S.proposals = []; Q.changed(true); });
  const nav = await page.evaluate(() => { const g = [...document.querySelectorAll('#nav .nav-g')].find((x) => x.querySelector('.nav-gl').textContent === Q.t('ng_main')); return g && { label: g.querySelector('.nav-gl').textContent, items: [...g.querySelectorAll('.nav-i span')].map((s) => s.textContent) }; });
  ok('Navigation group «Негізгі құралдар» with the tools (bridge, park, access, water, energy)', nav && nav.label === 'Негізгі құралдар' && nav.items.join('|') === 'Көпір салу|Саябақ жобалау|Қолжетімді қала|Су шығыны|Энергия', JSON.stringify(nav));

  /* ---------- Көпір салу ---------- */
  await page.click('#nav [data-v="bridge"]'); await sleep(500);
  ok('Bridge: module opens with diagram, parameters and simulated/data labels', await page.evaluate(() => !!document.querySelector('#brDiag svg') && ['brLen', 'brW', 'brCap'].every((i) => document.getElementById(i)) && document.querySelectorAll('#brLanes button').length === 4 && document.querySelectorAll('#brType button').length === 4 && /Модель/.test(document.querySelector('.xt-tags').textContent)));
  // same bank → refused
  const same = await page.evaluate(() => { const r = Q.D.riverXY[0], m = r[3], n = [m[0], m[1] + 900]; const a = QEngine.toLL(n[0] - 300, n[1]), b = QEngine.toLL(n[0] + 300, n[1] + 50); return [a, b]; });
  await page.click('#brA'); await centre(page, same[0], 14); await clickLL(page, same[0]); await centre(page, same[1], 14); await clickLL(page, same[1]); await sleep(400);
  const inv = await page.evaluate(() => ({ s: !!(Q.S.bridgeT.a && Q.S.bridgeT.b), msg: document.getElementById('brStat').innerText }));
  await page.click('#brBuild'); await sleep(300);
  ok('Bridge: two points on the same bank are rejected (no bridge built)', inv.s && /кесіп өтпейді/.test(inv.msg) && await page.evaluate(() => !Q.S.proposals.some((p) => p.type === 'bridge')), inv.msg);
  await page.click('#brSug'); await sleep(2200);
  const r1 = await page.evaluate(() => { const r = Q.BR.res; return r && { before: r.tBefore, after: r.tAfter, saved: r.saved, cong: r.congRed, uses: r.usesBridge, cost: r.p.budget, w: r.p.w, l: r.p.l, unit: QEngine.CATALOG.bridge.costM2, txt: document.getElementById('vres').innerText }; });
  ok('Bridge: suggested site crosses the river; draft is simulated before building', r1 && r1.uses && r1.before > r1.after && r1.saved > 0 && /Үнемделген/i.test(r1.txt), r1 && `${(r1.before / 60).toFixed(1)} → ${(r1.after / 60).toFixed(1)} min`);
  ok('Bridge: cost = area × unit cost × structure factor (cable-stayed 1.45)', r1 && Math.abs(r1.cost - r1.w * r1.l * r1.unit * 1.45) < r1.cost * 0.002, r1 && (r1.cost / 1e9).toFixed(2) + ' bn ₸');
  await page.click('#brType [data-t="arch"]'); await sleep(900);
  const c2 = await page.evaluate(() => Q.BR.res && Q.BR.res.p.budget);
  ok('Bridge: changing the structure type changes cost (arch 1.25)', r1 && c2 && Math.abs(c2 / r1.cost - 1.25 / 1.45) < 0.003, r1 && c2 && (c2 / 1e9).toFixed(2) + ' bn ₸');
  await page.click('#brType [data-t="cable"]'); await sleep(600);
  await page.click('#brBuild'); await sleep(1500);
  const b1 = await page.evaluate(() => { const p = Q.S.proposals.find((x) => x.type === 'bridge'); const seg = p && Q.M.traffic.segs.find((s) => s.id === 'new-' + p.id); const net = Q.R.network(); return p && { id: p.id, bt: p.bt, lanes: p.lanes, cap: p.capacity, deco: (Q.map.data.deco || []).length, seg: seg && { load: seg.load, vc: seg.vc }, linked: net.arcs.some((a) => a.road === 'new-' + p.id), list: document.getElementById('brList').innerText }; });
  ok('Bridge: «Көпір салу» adds a 3D bridge (deck + pylons) to the map', b1 && b1.bt === 'cable' && b1.deco > 20 && /Көпір 1/.test(b1.list), b1 && 'deco ' + b1.deco);
  ok('Bridge: joins the traffic model (load moves onto it) and the street graph of Көлік AI', b1 && b1.seg && b1.seg.load > 0 && b1.linked, b1 && b1.seg && `load ${Math.round(b1.seg.load)} veh/h, V/C ${b1.seg.vc.toFixed(2)}`);
  const v1 = await page.evaluate(() => (Q.map.data.toolfx || []).map((f) => f.xy.join()).join('|')); await sleep(700);
  const v2 = await page.evaluate(() => (Q.map.data.toolfx || []).map((f) => f.xy.join()).join('|'));
  ok('Bridge: vehicles cross the bridge (animated)', v1.length > 0 && v1 !== v2, (v1.split('|').length) + ' vehicles');
  const tAI = await page.evaluate((id) => { const p = Q.S.proposals.find((x) => x.id === id); const e = Q.BR.analyse(id); return e && e.tw.ok && e.usesBridge; }, b1 && b1.id);
  ok('Bridge: Көлік AI fastest route between the banks uses the new bridge', tAI);
  // edit: 6 lanes → capacity 5400
  await page.click(`[data-ed="${b1.id}"]`); await sleep(700);
  await page.click('#brLanes [data-l="6"]'); await sleep(700);
  await page.click('#brBuild'); await sleep(900);
  const e1 = await page.evaluate((id) => { const p = Q.S.proposals.find((x) => x.id === id); return p && { lanes: p.lanes, cap: p.capacity, w: p.w, n: Q.S.proposals.filter((x) => x.type === 'bridge').length }; }, b1.id);
  ok('Bridge: «Өңдеу» → 6 lanes → saved to the same bridge (capacity 5 400 veh/h)', e1 && e1.lanes === 6 && e1.cap === 5400 && e1.n === 1 && e1.w >= 6 * 3.5, JSON.stringify(e1));
  await page.evaluate(() => Q.doUndo()); await sleep(400);
  ok('Bridge: undo restores the previous parameters', await page.evaluate((id) => Q.S.proposals.find((x) => x.id === id).lanes === 4, b1.id));
  await page.click('#brPick'); await sleep(200);
  await page.click('#brReset'); await sleep(300);
  ok('Bridge: «Қалпына келтіру» clears the draft and restores defaults', await page.evaluate(() => !Q.S.bridgeT.a && !Q.S.bridgeT.b && Q.S.bridgeT.lanes === 4 && Q.S.bridgeT.bt === 'cable' && !Q.BR.picking));
  await page.screenshot({ path: out + '/bridge_desktop.png' });
  await page.click(`[data-del="${b1.id}"]`); await sleep(300); await page.click('#modal [data-o]'); await sleep(700);
  ok('Bridge: «Өшіру» removes the bridge, its 3D objects and vehicles', await page.evaluate(() => !Q.S.proposals.some((x) => x.type === 'bridge') && !(Q.map.data.deco || []).length && !Q.M.traffic.segs.some((s) => s.isNew)));
  await page.click('#brSug'); await sleep(1500); await page.click('#brBuild'); await sleep(1200);

  /* ---------- Саябақ жобалау ---------- */
  await page.click('#nav [data-v="park"]'); await sleep(600);
  ok('Park: live isometric preview with grass, paths, fountain, playground, courts, trees, lights', await page.evaluate(() => { const s = document.querySelector('#pkPrev svg'); return !!s && s.querySelectorAll('circle').length > 100 && !!s.querySelector('[fill="url(#pWater)"]'); }));
  const L0 = await page.evaluate(() => { const L = Q.PK.layout(Q.S.parkT); return { n: L.trees.length, first: L.trees.slice(0, 50).map((t) => t.p.map((v) => v.toFixed(2)).join()).join('|'), zones: L.zones.map((z) => z.kind) }; });
  await setRange(page, '#pkTrees', 400); await sleep(300);
  const L1 = await page.evaluate(() => { const L = Q.PK.layout(Q.S.parkT); return { n: L.trees.length, first: L.trees.slice(0, 50).map((t) => t.p.map((v) => v.toFixed(2)).join()).join('|'), svg: document.querySelectorAll('#pkPrev svg circle').length, calc: document.getElementById('pkCalc').innerText }; });
  ok('Park: more trees appear immediately and the existing ones stay in place', L1.n > L0.n && L1.first === L0.first, `${L0.n} → ${L1.n} trees`);
  const calc = async () => page.evaluate(() => { const R = Q.PK.calc(Q.S.parkT, null, Q.S.parkT.at); return { capex: R.capex, water: R.waterM3, shade: R.shade, maint: R.maint, green: R.green }; });
  const k1 = await calc(); await setRange(page, '#pkTrees', 150); await sleep(200); const k2 = await calc();
  ok('Park: budget, water and shade follow the tree count', k1.capex > k2.capex && k1.water > k2.water && k1.shade > k2.shade, `shade ${(k2.shade * 100).toFixed(0)}% → ${(k1.shade * 100).toFixed(0)}%`);
  await setRange(page, '#pkPlay', 0); await setRange(page, '#pkSport', 3); await setRange(page, '#pkFount', 2); await sleep(300);
  const z1 = await page.evaluate(() => { const L = Q.PK.layout(Q.S.parkT); return { zones: L.zones.map((z) => z.kind).sort().join(','), f: L.fountains.length }; });
  ok('Park: playground off, sports (basketball + football + workout) and 2 fountains toggle in the layout', z1.zones === 'basket,foot,workout' && z1.f === 2, JSON.stringify(z1));
  await setRange(page, '#pkPlay', 1); await setRange(page, '#pkSport', 2); await setRange(page, '#pkFount', 1);
  await setRange(page, '#pkHa', 6); await sleep(300);
  const k3 = await calc(); ok('Park: area slider (1–10 ha) recalculates green area', k3.green > k2.green * 1.6, `${(k2.green / 1e4).toFixed(2)} → ${(k3.green / 1e4).toFixed(2)} ha`);
  await setRange(page, '#pkHa', 3); await sleep(200);
  // conflict: on the river
  const wet = await page.evaluate(() => { const r = Q.D.riverXY[0][4]; return QEngine.toLL(r[0], r[1]); });
  await page.click('#pkPlace'); await centre(page, wet, 14.5); await clickLL(page, wet); await sleep(500);
  const wc = await page.evaluate(() => ({ chk: Q.PK.check(Q.S.parkT, Q.S.parkT.at), txt: document.getElementById('pkCalc').innerText }));
  await page.click('#pkBuild'); await sleep(300);
  ok('Park: a site on the river is flagged and building is refused', wc.chk && wc.chk.water && /Суға түседі/.test(wc.txt) && await page.evaluate(() => !Q.S.proposals.some((p) => p.type === 'park')));
  const free = await page.evaluate(() => { for (let r = 0; r < 5000; r += 150) for (let a = 0; a < 6.28; a += 0.4) { const ll = QEngine.toLL(r * Math.cos(a), 1500 + r * Math.sin(a)); const k = Q.PK.check(Q.S.parkT, ll); if (k && !k.block && !k.minor) return ll; } return null; });
  await page.click('#pkPlace'); await centre(page, free, 15); await clickLL(page, free); await sleep(500);
  const acc = await page.evaluate(() => Q.PK.calc(Q.S.parkT, null, Q.S.parkT.at).acc);
  ok('Park: placed on a free site; residents within walking distance counted', acc && acc.n > 0 && /Қақтығыс жоқ/.test(await page.evaluate(() => document.getElementById('pkCalc').innerText)), acc && `${Math.round(acc.n)} residents ≤ ${acc.R} m`);
  await page.click('#pkBuild'); await sleep(900);
  const pk = await page.evaluate(() => { const p = Q.S.proposals.find((x) => x.type === 'park'); return p && { id: p.id, w: p.w, l: p.l, trees: p.park.trees, budget: p.budget, ext: (Q.map.data.deco || []).filter((f) => f.t === 'pg' && f.P.kind === 'ext').length, green: Q.M.greenPerCap, green0: Q.M0.greenPerCap }; });
  ok('Park: «Саябақ салу» builds it on the map in 3D (trees, fountain, courts) and the city model counts it', pk && pk.ext > 50 && pk.budget > 0 && pk.green > pk.green0, pk && `${pk.ext} 3D objects, green/cap ${pk.green0.toFixed(2)} → ${pk.green.toFixed(2)} m²`);
  await page.screenshot({ path: out + '/park_desktop.png' });
  await page.click(`#pkList [data-ed="${pk.id}"]`); await sleep(700);
  await setRange(page, '#pkTrees', 120); await setRange(page, '#pkSport', 1); await sleep(200); await page.click('#pkSave'); await sleep(700);
  const pk2 = await page.evaluate((id) => { const p = Q.S.proposals.find((x) => x.id === id); return p && { trees: p.park.trees, sport: p.park.sport, n: Q.S.proposals.filter((x) => x.type === 'park').length, budget: p.budget }; }, pk.id);
  ok('Park: «Өңдеу» → «Сақтау» updates the same park', pk2 && pk2.trees === 120 && pk2.sport === 1 && pk2.n === 1 && pk2.budget < pk.budget, JSON.stringify(pk2));
  await page.click('#pkReset'); await sleep(300);
  ok('Park: «Бастапқы күйге қайтару» restores default sliders', await page.evaluate(() => Q.S.parkT.ha === 3 && Q.S.parkT.trees === 220 && Q.S.parkT.play === 1));

  /* ---------- Қолжетімді қала ---------- */
  await page.click('#nav [data-v="access"]'); await sleep(900);
  ok('Accessible city: dark map, modes, ramp toggle, OSM/modelled labels', await page.evaluate(() => Q.map.th && Q.map.th.bg && document.querySelectorAll('.xt-modes button').length === 4 && !!document.getElementById('axReq') && /OSM/.test(document.querySelector('.xt-tags').textContent) && /Модельдік/.test(document.querySelector('.xt-tags').textContent)));
  await page.click('#axDemo'); await sleep(1500);
  const a1 = await page.evaluate(() => { const r = Q.AX.res; return r && r.route && { len: r.route.len, time: r.route.time, short: r.short.len, bl: r.blockers.map((b) => b.kind + ':' + b.src), sel: Q.AX.sel, a: Q.S.accessT.aName, b: Q.S.accessT.bName }; });
  ok('Accessible city: demo — wheelchair, home → hospital; stairs block the shortest path, a longer route is used', a1 && a1.bl.includes('stairs:demo') && a1.len > a1.short * 1.1 && /^Үй/.test(a1.a), a1 && `${Math.round(a1.len)} m vs shortest ${Math.round(a1.short)} m`);
  await page.click('[data-fix]'); await sleep(900);
  const a2 = await page.evaluate(() => { const r = Q.AX.res; return { len: r.route.len, time: r.route.time, fix: Object.values(Q.S.accessFix).map((f) => f.kind + ':' + f.cost), txt: document.getElementById('vres').innerText }; });
  ok('Accessible city: «Пандус орнату» → route recalculated, shorter and faster; previous values shown', a1 && a2.len < a1.len - 50 && a2.time < a1.time && /бұрын/.test(a2.txt) && a2.fix.includes('stairs:6000000'), a1 && `${Math.round(a1.len)} → ${Math.round(a2.len)} m, ${(a1.time / 60).toFixed(0)} → ${(a2.time / 60).toFixed(0)} min, cost 6 млн ₸`);
  await page.click('.xt-modes [data-m="walk"]'); await sleep(700);
  const a3 = await page.evaluate(() => Q.AX.res.route.len);
  await page.click('.xt-modes [data-m="stroller"]'); await sleep(700);
  const a4 = await page.evaluate(() => Q.AX.res.modes.map((m) => m.m + ':' + (m.time ? Math.round(m.time) : 'x')));
  ok('Accessible city: pedestrian / stroller / older-person modes route differently', a3 <= a2.len + 1 && a4.length === 4 && a4.every((x) => !/x$/.test(x)), a4.join(' '));
  await page.click('.xt-modes [data-m="wheel"]'); await sleep(600);
  await page.click('[data-unfix]'); await sleep(800);
  ok('Accessible city: undoing the ramp brings the detour back', await page.evaluate((L) => Math.abs(Q.AX.res.route.len - L) < 1, a1.len));
  await page.click('[data-fix]'); await sleep(600);
  await page.screenshot({ path: out + '/access_desktop.png' });
  await page.click('#nav [data-v="overview"]'); await sleep(500);
  ok('Accessible city: leaving the module restores the map theme and clears its overlay', await page.evaluate(() => Q.map.th === undefined || (!(Q.map.data.tool || []).length && !(Q.map.data.toolfx || []).length)));

  // persistence
  await page.reload(); await liteReady(page); await sleep(800);
  const per = await page.evaluate(() => ({ br: Q.S.proposals.filter((p) => p.type === 'bridge').length, pk: Q.S.proposals.filter((p) => p.type === 'park' && p.park).length, fix: Object.keys(Q.S.accessFix || {}).length, deco: (Q.map.data.deco || []).length }));
  ok('Bridges, parks and accessibility improvements persist after reload', per.br === 1 && per.pk === 1 && per.fix === 1 && per.deco > 50, JSON.stringify(per));
  await page.click('#nav [data-v="access"]'); await sleep(1200);
  ok('Accessible city: saved demo staircase and ramp restored after reload', await page.evaluate(() => { const r = Q.AX.res; return !!(r && r.route && Object.keys(Q.S.accessFix).every((id) => Q.AX.g.byId.get(id))); }));
  for (const k of ['bridge', 'park', 'access']) { await page.evaluate((k) => Q.open(k), k); await sleep(300); await page.reload(); await liteReady(page); await sleep(1500); }
  ok('Reloading while a tool is open restores it (bridge, park, accessible city)', await page.evaluate(() => Q.S.view === 'access' && !!Q.AX.g && !!(Q.AX.res && Q.AX.res.route) && document.querySelector('#panel h2').textContent === 'Қолжетімді қала'));
  // other modules still work
  await page.click('#nav [data-v="traffic"]'); await sleep(400); await page.click('#rtDemo'); await sleep(900);
  ok('Көлік AI «Демо маршрут» still works with the new bridge in the network', await page.evaluate(() => { const r = Q.R.result(); return r && r.ok && r.fast.time > 0; }));
  ok('No page errors (offline, desktop)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
/* ---------- mobile (offline) ---------- */
{
  const { page, errs } = await litePage({ width: 390, height: 844 }, true);
  await page.goto(base + '?intro=0'); await liteReady(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  const res = [];
  for (const k of ['bridge', 'park', 'access']) {
    await page.evaluate((k) => { Q.open(k); document.body.classList.add('panel-open'); }, k); await sleep(900);
    res.push(await page.evaluate(() => { const p = document.getElementById('panel'), b = p.getBoundingClientRect(), body = p.querySelector('.pbody'); const btn = [...p.querySelectorAll('.xt-btn')].filter((x) => x.offsetParent); return { k: Q.S.view, w: Math.round(b.width), fits: b.left >= -1 && b.right <= innerWidth + 1, noScrollX: body.scrollWidth <= body.clientWidth + 1, minBtn: Math.min(...btn.map((x) => x.getBoundingClientRect().height)) }; }));
  }
  if (true) { await page.evaluate(() => Q.open('access')); await sleep(600); await page.click('#axDemo'); await sleep(1500); }
  await page.screenshot({ path: out + '/access_mobile.png' });
  await page.evaluate(() => { Q.open('park'); document.body.classList.add('panel-open'); }); await sleep(600); await page.screenshot({ path: out + '/park_mobile.png' });
  ok('Mobile: the three tools fit the screen, no sideways scroll, buttons ≥ 30 px', res.every((r) => r.fits && r.noScrollX && r.minBtn >= 30), JSON.stringify(res));
  ok('Mobile: accessible-city demo runs', await page.evaluate(() => !!(Q.AX.res && Q.AX.res.route)));
  ok('No page errors (offline, mobile)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}

/* =================== PART 2 — live MapLibre map, OSM fixture =================== */
{
  const { page, errs } = await livePage({ width: 1600, height: 900 });
  await page.goto(base + '?intro=0'); await ready(page); await page.click('[data-o]').catch(() => {}); await sleep(1500); await idle(page);
  await page.evaluate(() => { Q.S.proposals = []; Q.S.accessFix = {}; Q.S.accessT = null; Q.changed(true); });
  ok('Live map: tool layers exist (decorations, overlay, animation)', await page.evaluate(() => ['q-deco-ext', 'q-deco-fill', 'q-tool-line', 'q-tool-pt', 'q-toolfx-pt'].every((l) => Q.map.map.getLayer(l))));
  await page.click('#nav [data-v="access"]'); await sleep(2500);
  const g = await page.evaluate(() => Q.AX.g && { kind: Q.AX.g.kind, n: Q.AX.g.nodes.length, e: Q.AX.g.edges.length, data: document.getElementById('axData').innerText });
  ok('Live map: accessible city builds its graph from the OSM walking network', g && g.kind === 'osm' && g.e > 20 && /OSM/.test(g.data), JSON.stringify(g));
  ok('Live map: accessible city switches the map to the dark theme', await page.evaluate(() => Q.map.theme === 'night'));
  const pts = await page.evaluate(() => { const g = Q.AX.g; let best = null; for (let s0 = 0; s0 < g.nodes.length; s0 += 7) { if (!g.adj[s0].length) continue; const seen = new Map([[s0, 0]]), q = [s0]; while (q.length) { const n = q.shift(); for (const ei of g.adj[n]) { const e = g.edges[ei], m = e.a === n ? e.b : e.a; if (!seen.has(m)) { seen.set(m, seen.get(n) + 1); q.push(m); } } } let far = s0, fd = 0; for (const [k, v] of seen) { const d = Math.hypot(g.nodes[k].xy[0] - g.nodes[s0].xy[0], g.nodes[k].xy[1] - g.nodes[s0].xy[1]); if (d > fd && d < 900) { fd = d; far = k; } } if (!best || fd > best.d) best = { d: fd, a: s0, b: far }; } return [g.nodes[best.a].ll, g.nodes[best.b].ll]; });   // two connected nodes of the fixture network
  await page.click('#axA'); await page.evaluate(([a, b]) => Q.map.map.fitBounds([a, b], { padding: { left: 560, right: 140, top: 140, bottom: 140 }, duration: 0 }), pts); await idle(page);
  await clickLL(page, pts[0]); await clickLL(page, pts[1]); await sleep(800);
  const lr = await page.evaluate(() => { const r = Q.AX.res; return r && { ok: !!(r.route || r.short), mk: document.querySelectorAll('.ax-mk').length }; });
  ok('Live map: start/destination picked on the map → route and DOM icons (wheelchair, hospital)', lr && lr.ok && lr.mk >= 2, JSON.stringify(lr));
  await page.screenshot({ path: out + '/access_live.png' });
  await page.click('#nav [data-v="overview"]'); await sleep(500);
  ok('Live map: leaving restores the user theme and removes icons', await page.evaluate(() => Q.map.theme === Q.S.theme && !document.querySelectorAll('.ax-mk').length));
  await page.click('#nav [data-v="park"]'); await sleep(600);
  const spot = await page.evaluate(() => { const c = Q.S.parkT; for (let r = 0; r < 3000; r += 150) for (let a = 0; a < 6.28; a += 0.5) { const ll = QEngine.toLL(QEngine.toXY(65.4803, 44.8249)[0] + r * Math.cos(a), QEngine.toXY(65.4803, 44.8249)[1] + r * Math.sin(a)); const k = Q.PK.check(c, ll); if (k && !k.water && !k.main) return ll; } return null; });
  await page.click('#pkPlace'); await page.evaluate((ll) => Q.map.map.jumpTo({ center: ll, zoom: 15.2, pitch: 0, bearing: 0 }), spot); await idle(page); await clickLL(page, spot); await sleep(600);
  const lc = await page.evaluate(() => Q.PK.check(Q.S.parkT, Q.S.parkT.at));
  ok('Live map: park site check uses the rendered buildings and roads', lc && !lc.unknown && typeof lc.bld === 'number', JSON.stringify(lc));
  if (lc && lc.block) await page.evaluate(() => { Q.S.parkT.ha = 1; });
  await page.evaluate(() => Q.PK.build()); await sleep(1200); await idle(page);
  const lp = await page.evaluate(() => { const s = Q.map.map.getSource('deco'); return { built: Q.S.proposals.some((p) => p.type === 'park'), feats: s && s._data && s._data.features ? s._data.features.length : -1, rendered: Q.map.map.queryRenderedFeatures({ layers: ['q-deco-ext'] }).length }; });
  ok('Live map: built park renders as 3D objects', lp.built && lp.rendered > 0, JSON.stringify(lp));
  await page.screenshot({ path: out + '/park_live.png' });
  ok('No page errors (live map)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
await browser.close();
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} passed`);
fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
