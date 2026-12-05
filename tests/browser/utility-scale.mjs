// Scale check for the citywide Water AI / Energy AI model: the vector-tile fixture with DENS× more buildings in each
// direction (DENS=4 → ~28 000 buildings), timing the citywide build, the first draw, redraws while panning between
// the banks, and a failure/blackout at that size. Usage: DENS=4 node tests/browser/utility-scale.mjs [baseUrl]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { tile as mvtTile } from '../fixtures/mvt-city.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const DENS = +(process.env.DENS || 4), [base = 'http://127.0.0.1:8765/', mlPath = '/home/claude/testlib/maplibre-gl-4.7.1-test.js'] = process.argv.slice(2);
const ML = fs.readFileSync(mlPath), fixture = fs.readFileSync(new URL('../fixtures/overpass-district.json', import.meta.url));
const STYLE = JSON.stringify({ version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { openmaptiles: { type: 'vector', tiles: ['https://tiles.openfreemap.org/planet/x/{z}/{x}/{y}.pbf'], maxzoom: 14 } }, layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f1ede4' } }, { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: { 'fill-color': '#ddd' } }] });
const results = []; const ok = (name, cond, info = '') => { results.push(!!cond); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, reducedMotion: 'reduce' }), page = await ctx.newPage(), errs = [];
page.on('pageerror', (e) => errs.push(e.message));
await page.route(/cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net/, (r) => r.request().url().endsWith('.css') ? r.fulfill({ body: '', contentType: 'text/css' }) : r.fulfill({ body: ML, contentType: 'text/javascript' }));
await page.route(/tiles\.openfreemap\.org/, (r) => { const u = r.request().url(), m = u.match(/(\d+)\/(\d+)\/(\d+)\.pbf/); if (/\/styles\//.test(u)) return r.fulfill({ body: STYLE, contentType: 'application/json' }); if (m) return r.fulfill({ body: mvtTile(+m[1], +m[2], +m[3], DENS), contentType: 'application/x-protobuf' }); return r.fulfill({ status: 200, body: Buffer.alloc(0) }); });
await page.route(/overpass|maps\.mail\.ru/, (r) => r.fulfill({ body: fixture, contentType: 'application/json' }));
await page.route(/fonts\.googleapis|fonts\.gstatic|nominatim/, (r) => r.abort());
await page.goto(base + '?intro=0'); await page.waitForFunction(() => window.Q && Q.M && Q.mode && document.getElementById('loading').hidden, null, { timeout: 60000 });
await page.click('[data-o]').catch(() => {}); await sleep(2500);
const t0 = Date.now(); await page.evaluate(() => { Q.S.util = null; Q.open('water'); });
await page.waitForFunction(() => Q.U.d && Q.U.d.cover === 'city' && Q.WT.lod, null, { timeout: 240000 }); const tBuild = Date.now() - t0;
const info = await page.evaluate(() => ({ n: Q.U.d.all.length, R: Q.U.d.all.filter((b) => b.bank === 'R').length, L: Q.U.d.all.filter((b) => b.bank === 'L').length, nodes: Q.U.d.g.nodes.length, tf: Q.U.d.tf.length, dist: Q.U.d.districts.length }));
ok(`Citywide model built from ${info.n} buildings in ${(tBuild / 1000).toFixed(1)} s (tiles + network + districts)`, info.n > 10000 && info.R > 0 && info.L > 0 && tBuild < 60000, JSON.stringify(info));
const tm = await page.evaluate(async () => { const t = []; const go = async (z, xy) => { const s = performance.now(); Q.map.map.jumpTo({ center: QEngine.toLL(xy[0], xy[1]), zoom: z }); Q.WT.draw(); t.push([z, Math.round(performance.now() - s), Q.WT.lod.blds, Q.WT.lod.links]); await new Promise((r) => setTimeout(r, 300)); };
  const d = Q.U.d, L = d.all.find((b) => b.bank === 'L'), R = d.all.find((b) => b.bank === 'R'); await go(12, [0, 0]); await go(15.5, L.xy); await go(15.5, R.xy); await go(14, [0, 0]); await go(17, R.xy); return t; });
ok('Water AI redraw stays interactive at every zoom (city → district → building)', tm.every((x) => x[1] < 1500), JSON.stringify(tm));
const ops = await page.evaluate(() => { const r = {}; let s = performance.now(); const sc = Q.U.d.districts.find((x) => x.bank === 'L'); Q.U.setScope('district', sc.id); Q.S.util.water.pipe = Q.WT.autoPipe(); Q.S.util.water.failOn = true; const S = Q.WT.stats(); r.fail = [Math.round(performance.now() - s), S.WS.affB.length, S.WS.affB.every((b) => b.dist === sc.id)]; Q.S.util.water.failOn = false;
  Q.open('energy'); s = performance.now(); Q.EN.draw && Q.EN.draw(); r.energy = Math.round(performance.now() - s); s = performance.now(); const kw = Q.U.d.all.reduce((t, b) => t + b.kw, 0); r.kw = Math.round(kw); r.city = Math.round(performance.now() - s); return r; });
ok('Pipe failure in a left-bank district and the Energy AI draw at this size', ops.fail[1] > 0 && ops.fail[2] && ops.fail[0] < 1500 && ops.energy < 2500, JSON.stringify(ops));
const nt0 = Date.now(); await page.evaluate(() => Q.open('network')); await page.waitForFunction(() => Q.NW && Q.NW._lastS, null, { timeout: 120000 }); const tNet = Date.now() - nt0;
const nw = await page.evaluate(() => { const r = {}; let s = performance.now(); Q.NW._cache.clear(); const R = Q.NW.compute('4g', 'all'); r.grid = Math.round(performance.now() - s); s = performance.now(); const S = Q.NW.stats(R); r.stats = Math.round(performance.now() - s); s = performance.now(); ['3g', '5g'].forEach((g) => Q.NW.stats(Q.NW.compute(g, 'all'))); r.gens = Math.round(performance.now() - s); s = performance.now(); r.recs = Q.NW.recs().length; r.recMs = Math.round(performance.now() - s); s = performance.now(); Q.NW.draw(); r.draw = Math.round(performance.now() - s); r.cells = Q.NW.dom().n; r.towers = R.T.length; r.pop = Math.round(S.popCov * 1000) / 10; r.totPop = Math.round(S.pop); r.byCls = S.byCls.map(Math.round); r.sites = Q.NW.demoSites().length; r.blds = Q.U.d.all.length; r.withCell = Q.NW.dom().bcell.filter((x) => x >= 0).length; return r; });
ok(`Network AI on ${nw.cells} cells: opened in ${(tNet / 1000).toFixed(1)} s; grid, generations, recommendations and redraw stay interactive`, tNet < 30000 && nw.grid < 3000 && nw.draw < 1500, JSON.stringify(nw));
ok('No page errors at scale', !errs.length, errs.slice(0, 3).join(' | '));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`); process.exit(results.every(Boolean) ? 0 : 1);
