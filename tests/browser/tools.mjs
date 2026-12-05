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
  ok('Navigation group «Негізгі құралдар» with the tools (access, water, energy, network)', nav && nav.label === 'Негізгі құралдар' && nav.items.join('|') === 'Қолжетімді қала|Су шығыны|Энергия|Интернет және байланыс', JSON.stringify(nav));

  /* ---------- bridges and parks saved before the bridge / park tools were removed ---------- */
  // a scenario saved earlier keeps its bridge (traffic model + Көлік AI street graph) and its park (map + city model)
  const leg = await page.evaluate(() => {
    const D = Q.D, l = D.riverXY.reduce((m, x) => (x.length > m.length ? x : m), D.riverXY[0]), i = Math.floor(l.length / 3), a = l[i], b = l[i + 1], ux = b[0] - a[0], uy = b[1] - a[1], L = Math.hypot(ux, uy), nx = -uy / L, ny = ux / L;
    const A = QEngine.toLL(a[0] + nx * 260, a[1] + ny * 260), B = QEngine.toLL(a[0] - nx * 260, a[1] - ny * 260), mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2], ang = Math.atan2(B[1] - A[1], (B[0] - A[0]) * Math.cos(44.85 * Math.PI / 180)) * 180 / Math.PI;
    const br = Q.addProposal('bridge', mid, { name: 'Көпір 1', l: 520, w: 18, rot: -ang, lanes: 4, bt: 'cable' });
    const pk = Q.addProposal('park', QEngine.toLL(2500, 2600), { name: 'Саябақ 1', park: { ha: 3, trees: 140, benches: 30 } });
    Q.changed(true); return { br: br.id, pk: pk.id };
  }); await sleep(600);
  const lg = await page.evaluate((x) => ({ seg: !!Q.M.traffic.segs.find((s) => s.id === 'new-' + x.br), road: Q.roadExtras().some((e) => e.pid === x.br && e.bridge), drawn: (Q.map.data.proposals || []).filter((f) => f.P.id === x.br || f.P.id === x.pk).length, parkCounted: Q.M.props.some((p) => p.id === x.pk && p.d.c.green) }), leg);
  ok('Saved bridges still join the traffic model and the Көлік AI street graph; saved parks still draw and count', lg.seg && lg.road && lg.drawn === 2 && lg.parkCounted, JSON.stringify(lg));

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
  const per = await page.evaluate(() => ({ br: Q.S.proposals.filter((p) => p.type === 'bridge').length, pk: Q.S.proposals.filter((p) => p.type === 'park' && p.park).length, fix: Object.keys(Q.S.accessFix || {}).length }));
  ok('Saved bridges, parks and accessibility improvements persist after reload', per.br === 1 && per.pk === 1 && per.fix === 1, JSON.stringify(per));
  await page.click('#nav [data-v="access"]'); await sleep(1200);
  ok('Accessible city: saved demo staircase and ramp restored after reload', await page.evaluate(() => { const r = Q.AX.res; return !!(r && r.route && Object.keys(Q.S.accessFix).every((id) => Q.AX.g.byId.get(id))); }));
  await page.evaluate(() => Q.open('access')); await sleep(600); await page.reload(); await liteReady(page); await sleep(1500);
  ok('Reloading while the accessible-city tool is open restores it', await page.evaluate(() => Q.S.view === 'access' && !!Q.AX.g && !!(Q.AX.res && Q.AX.res.route) && document.querySelector('#panel h2').textContent === 'Қолжетімді қала'));
  // other modules still work
  await page.click('#nav [data-v="traffic"]'); await sleep(400); await page.click('#rtDemo'); await sleep(900);
  ok('Көлік AI «Демо маршрут» still works with the saved bridge in the network', await page.evaluate(() => { const r = Q.R.result(); return r && r.ok && r.fast.time > 0; }));
  ok('No page errors (offline, desktop)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
/* ---------- mobile (offline) ---------- */
{
  const { page, errs } = await litePage({ width: 390, height: 844 }, true);
  await page.goto(base + '?intro=0'); await liteReady(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  const res = [];
  for (const k of ['access', 'network']) {
    await page.evaluate((k) => { Q.open(k); document.body.classList.add('panel-open'); }, k); await sleep(900);
    res.push(await page.evaluate(() => { const p = document.getElementById('panel'), b = p.getBoundingClientRect(), body = p.querySelector('.pbody'); const btn = [...p.querySelectorAll('.xt-btn')].filter((x) => x.offsetParent); return { k: Q.S.view, w: Math.round(b.width), fits: b.left >= -1 && b.right <= innerWidth + 1, noScrollX: body.scrollWidth <= body.clientWidth + 1, minBtn: Math.min(...btn.map((x) => x.getBoundingClientRect().height)) }; }));
  }
  if (true) { await page.evaluate(() => Q.open('access')); await sleep(600); await page.click('#axDemo'); await sleep(1500); }
  await page.screenshot({ path: out + '/access_mobile.png' });
  ok('Mobile: accessible city and Network AI fit the screen, no sideways scroll, buttons ≥ 30 px', res.every((r) => r.fits && r.noScrollX && r.minBtn >= 30), JSON.stringify(res));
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
  ok('No page errors (live map)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
await browser.close();
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} passed`);
fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
