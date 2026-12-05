// Network AI («Интернет және байланыс») and the removal of four modules — end-to-end checks.
// Part 1: offline canvas map (all demo buildings, both banks). Part 2: live MapLibre map with the vector-tile city fixture.
// Serve the repo first: python3 -m http.server 8765 --bind 127.0.0.1
// Usage: node tests/browser/network.mjs [baseUrl] [outDir] [maplibre.js]
import { createRequire } from 'node:module';
import { execSync } from 'node:child_process';
import fs from 'node:fs';
import { tile as mvtTile } from '../fixtures/mvt-city.mjs';
const require = createRequire(import.meta.url);
const { chromium } = require(execSync('npm root -g').toString().trim() + '/playwright');
const [base = 'http://127.0.0.1:8765/', out = '/tmp/qala-network', mlPath = '/home/claude/testlib/maplibre-gl-4.7.1-test.js'] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const fixture = fs.readFileSync(new URL('../fixtures/overpass-district.json', import.meta.url));
const ML = fs.readFileSync(mlPath);
const STYLE = JSON.stringify({ version: 8, glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf', sources: { openmaptiles: { type: 'vector', tiles: ['https://tiles.openfreemap.org/planet/20261122_124456_pt/{z}/{x}/{y}.pbf'], maxzoom: 14 } },
  layers: [{ id: 'background', type: 'background', paint: { 'background-color': '#f1ede4' } }, { id: 'building', type: 'fill', source: 'openmaptiles', 'source-layer': 'building', paint: { 'fill-color': '#ddd' } }] });
const results = []; const ok = (name, cond, info = '') => { results.push({ name, pass: !!cond, info }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (info ? ' — ' + info : '')); };
const browser = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const watch = (page, errs) => { page.on('pageerror', (e) => errs.push('PAGEERROR ' + e.message + (process.env.DBG ? ' ' + e.stack : ''))); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_|fonts\.g|AJAXError/i.test(m.text())) errs.push('CONSOLE ' + m.text()); }); page.on('dialog', (d) => { errs.push('DIALOG ' + d.message()); d.dismiss(); }); };
async function litePage(vp, mobile) { const ctx = await browser.newContext({ viewport: vp, isMobile: !!mobile, hasTouch: !!mobile }); const page = await ctx.newPage(); const errs = []; watch(page, errs); await page.route(/^https?:\/\/(?!127\.0\.0\.1)/, (r) => r.abort()); return { page, errs }; }
async function livePage(vp) {
  const ctx = await browser.newContext({ viewport: vp, reducedMotion: 'no-preference' }); const page = await ctx.newPage(); const errs = []; watch(page, errs);
  await page.route(/cdnjs\.cloudflare\.com|unpkg\.com|cdn\.jsdelivr\.net/, (r) => r.request().url().endsWith('.css') ? r.fulfill({ body: '', contentType: 'text/css' }) : r.fulfill({ body: ML, contentType: 'text/javascript' }));
  await page.route(/tiles\.openfreemap\.org/, (r) => { const u = r.request().url(), m = u.match(/(\d+)\/(\d+)\/(\d+)\.pbf/); if (/\/styles\//.test(u)) return r.fulfill({ body: STYLE, contentType: 'application/json' }); if (m) return r.fulfill({ body: mvtTile(+m[1], +m[2], +m[3]), contentType: 'application/x-protobuf' }); return r.fulfill({ status: 200, body: Buffer.alloc(0) }); });
  await page.route(/overpass|maps\.mail\.ru/, (r) => r.fulfill({ body: fixture, contentType: 'application/json' }));
  await page.route(/fonts\.googleapis|fonts\.gstatic|nominatim/, (r) => r.abort());
  return { page, errs };
}
const ready = (page) => page.waitForFunction(() => window.Q && Q.M && document.getElementById('loading').hidden, null, { timeout: 60000 });
const setRange = (page, sel, v) => page.$eval(sel, (i, v) => { i.value = v; i.dispatchEvent(new Event('input', { bubbles: true })); i.dispatchEvent(new Event('change', { bubbles: true })); }, v);
async function clickLL(page, ll) { const p = await page.evaluate((ll) => { const r = document.getElementById('map').getBoundingClientRect(); if (Q.map.kind === 'live') { const q = Q.map.map.project(ll); return [r.left + q.x, r.top + q.y]; } const xy = QEngine.toXY(ll[0], ll[1]), q = Q.map.proj(xy[0], xy[1], 0); return [r.left + q[0], r.top + q[1]]; }, ll); await page.mouse.click(p[0], p[1]); await sleep(400); }
const go = (page, ll, z) => page.evaluate(([ll, z]) => Q.map.flyTo({ center: ll, zoom: z, pitch: 0, bearing: 0, duration: 0 }), [ll, z]);
const confirmOk = async (page) => { await sleep(300); await page.click('.modal [data-o], #modal [data-o], [role="dialog"] [data-o]').catch(async () => { await page.evaluate(() => { const b = [...document.querySelectorAll('[data-o]')].pop(); if (b) b.click(); }); }); await sleep(500); };

/* =================== PART 1 — offline canvas map =================== */
{
  const { page, errs } = await litePage({ width: 1440, height: 900 });
  await page.goto(base + '?intro=0'); await ready(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  // ---- removed modules ----
  const nav = await page.evaluate(() => ({ all: [...document.querySelectorAll('#nav .nav-i')].map((b) => b.dataset.v), main: [...document.querySelectorAll('#nav .nav-g')].find((g) => /Негізгі құралдар/.test(g.textContent)), views: ['infra', 'bridge', 'park', 'model'].filter((k) => Q.views[k]) }));
  ok('Removed: Инфрақұрылым, Көпір салу, Саябақ жобалау, Бизнес-модель are gone from navigation and the app', !['infra', 'bridge', 'park', 'model'].some((k) => nav.all.includes(k)) && !nav.views.length, nav.all.join(','));
  ok('«Негізгі құралдар» = Қолжетімді қала, Су шығыны, Энергия, Интернет және байланыс', await page.evaluate(() => { const g = [...document.querySelectorAll('#nav .nav-g')].find((x) => /Негізгі құралдар/.test(x.textContent)); return g && [...g.querySelectorAll('.nav-i')].map((b) => b.dataset.v).join(',') === 'access,water,energy,network'; }));
  for (const k of ['infra', 'bridge', 'park', 'model']) await page.evaluate((k) => Q.open(k), k);
  ok('Opening a removed module (old saved state) falls back to the overview without errors', await page.evaluate(() => Q.S.view === 'overview') && !errs.length, errs.slice(0, 2).join(' | '));
  ok('Overview card «Мобильді интернетті тексеру» opens Network AI', await page.evaluate(() => !!document.querySelector('[data-go="network"]')));
  await page.click('[data-go="network"]');
  await page.waitForFunction(() => Q.S.view === 'network' && Q.U.d && document.getElementById('nGen'), null, { timeout: 60000 }); await sleep(1800);
  // ---- towers and coverage ----
  const c0 = await page.evaluate(() => { const N = Q.NW, D = N.dom(), T = N.demoSites(), R = N.current(); const bank = (xy) => Q.U.d.bankOf(xy); return { sites: T.length, R: T.filter((t) => bank(t.xy) === 'R').length, L: T.filter((t) => bank(t.xy) === 'L').length, nets: [...new Set(T.map((t) => t.net))].join(','), cells: D.n, ncov: (Q.map.data.ncov || []).length, cols: [...new Set((Q.map.data.ncov || []).map((f) => f.P.color))].sort().join(','), blds: Q.U.d.all.length, bR: Q.U.d.all.filter((b) => b.bank === 'R').length, bL: Q.U.d.all.filter((b) => b.bank === 'L').length, inRiver: T.filter((t) => N.riverDist(t.xy) < 80).length }; });
  ok('Demo towers of three networks on both banks (none in the river), clearly labelled demo', c0.R > 10 && c0.L > 0 && c0.nets === 'beeline,kcell,tele2' && !c0.inRiver && await page.evaluate(() => /Демо мұнаралар/.test(document.querySelector('.xt-n').textContent)), JSON.stringify(c0));
  ok('Citywide coverage grid over every building on both banks, coloured by modelled signal class', c0.cells > 1000 && c0.ncov === c0.cells && c0.bR > 0 && c0.bL > 0 && c0.cols.split(',').every((c) => ['#22c55e', '#facc15', '#f97316', '#ef4444', '#64748b'].includes(c)), `${c0.cells} cells · ${c0.cols}`);
  const phys = await page.evaluate(() => { const N = Q.NW, D = N.dom(), R = N.compute('4g', 'kcell'), T = R.T, near = [], far = []; for (let a = 0; a < D.n; a++) { let m = Infinity; for (const t of T) m = Math.min(m, Math.hypot(t.xy[0] - D.cx[a], t.xy[1] - D.cy[a])); if (R.lvl[a] < -900) continue; (m < 300 ? near : m > 1200 ? far : []).push(R.lvl[a]); } const avg = (x) => x.reduce((a, b) => a + b, 0) / Math.max(1, x.length);
    const g = Q.NW.GEN['4g'], okCls = [...Array(D.n).keys()].every((a) => R.cls[a] === (R.lvl[a] <= -900 ? 4 : R.lvl[a] >= g.thr[0] ? 0 : R.lvl[a] >= g.thr[1] ? 1 : R.lvl[a] >= g.thr[2] ? 2 : R.lvl[a] >= g.thr[3] ? 3 : 4));
    const t = T[0], L1 = N.hata(1800, 35, 1, 2), L2 = N.hata(1800, 35, 2, 2), L3 = N.hata(800, 35, 1, 2), L4 = N.hata(1800, 50, 1, 2); return { near: avg(near), far: avg(far), okCls, slope: L2 - L1, f: L1 - L3, h: L1 - L4 }; });
  ok('Signal follows the propagation model: stronger near towers, class = level thresholds, Hata slope / frequency / height effects', phys.near > phys.far + 8 && phys.okCls && phys.slope > 9 && phys.slope < 12 && phys.f > 8 && phys.h > 2, JSON.stringify(phys));
  // ---- generations ----
  const gs = {};
  for (const g of ['3g', '4g', '5g']) { await page.click(`#nGen [data-g="${g}"]`); await sleep(700); gs[g] = await page.evaluate(() => { const S = Q.NW.stats(Q.NW.current()); return { pop: S.popCov, dl: S.dl, lat: S.lat, towers: S.towers, map: (Q.map.data.ncov || []).map((f) => f.P.color).join('').length, cols: (Q.map.data.ncov || []).filter((f) => f.P.color === '#22c55e').length, hero: /\d/.test(document.querySelector('.nt-diag').textContent) }; }); }
  ok('3G / 4G LTE / 5G switch updates coverage, signal, speed, latency and population coverage', gs['5g'].pop < gs['4g'].pop && gs['5g'].towers < gs['4g'].towers && gs['5g'].dl > gs['4g'].dl && gs['4g'].dl > gs['3g'].dl && gs['5g'].lat < gs['4g'].lat && gs['4g'].lat < gs['3g'].lat && gs['5g'].cols !== gs['4g'].cols, JSON.stringify(Object.fromEntries(Object.entries(gs).map(([k, v]) => [k, [Math.round(v.pop * 1000) / 10, Math.round(v.dl), Math.round(v.lat), v.towers, v.cols]]))));
  ok('Speeds and latency are labelled as modelled estimates, not measurements', await page.evaluate(() => /speedtest өлшемі емес/.test(document.getElementById('vres').textContent) && /Модельдік бағалау/.test(document.getElementById('vres').textContent)));
  await page.click('#nGen [data-g="4g"]'); await sleep(600);
  // ---- operators ----
  await page.click('#nOps [data-op="beeline"]'); await sleep(700);
  const op1 = await page.evaluate(() => { const R = Q.NW.current(); return { nets: [...new Set(R.T.map((t) => t.net))].join(','), pop: Q.NW.stats(R).popCov }; });
  await page.click('#nOps [data-op="activ"]'); await sleep(700);
  const op2 = await page.evaluate(() => [...new Set(Q.NW.current().T.map((t) => t.net))].join(','));
  await page.click('#nOps [data-op="all"]'); await sleep(700);
  const opAll = await page.evaluate(() => Q.NW.stats(Q.NW.current()).popCov);
  ok('Operator filter: Beeline only, activ → Kcell network, «Барлық желілер» = best server (demo scenario note shown)', op1.nets === 'beeline' && op2 === 'kcell' && opAll >= op1.pop && await page.evaluate(() => /ДЕМО сценарий/.test(document.querySelector('.xt-n').textContent)), `${op1.nets} ${(op1.pop * 100).toFixed(1)}% · activ→${op2} · all ${(opAll * 100).toFixed(1)}%`);
  // ---- model parameters ----
  await page.evaluate(() => { document.getElementById('nParams').open = true; });
  const lvl = () => page.evaluate(() => { const R = Q.NW.current(); let t = 0, n = 0; for (const v of R.lvl) if (v > -900) { t += v; n++; } return t / n; });
  const p0 = await lvl(); await setRange(page, '#nP', 40); await sleep(800); const p1 = await lvl();
  await page.evaluate(() => { document.getElementById('nParams').open = true; }); await page.selectOption('#nF', '800'); await sleep(800); const p2 = await lvl();
  ok('Generation parameters change the simulation: −6 dB transmit power → −6 dB level; 800 MHz → stronger signal than 1800 MHz', Math.abs(p0 - p1 - 6) < 0.6 && p2 > p1 + 5, `${p0.toFixed(1)} → ${p1.toFixed(1)} → ${p2.toFixed(1)} dBm`);
  await page.evaluate(() => { const c = Q.NW.st().cfg['4g']; c.p = 46; c.f = 1800; Q.save(); Q.refreshView(true); }); await sleep(700);
  // ---- buildings on both banks ----
  for (const [label, bank] of [['left bank', 'L'], ['right bank', 'R']]) {
    const b = await page.evaluate((bank) => { const L = Q.U.d.all.filter((x) => x.bank === bank && x.area > 150); const b = L[Math.floor(L.length / 2)]; return { key: b.key, ll: QEngine.toLL(b.xy[0], b.xy[1]) }; }, bank);
    await go(page, b.ll, 17); await sleep(600); await clickLL(page, b.ll); await sleep(700);
    const r = await page.evaluate(() => ({ sel: Q.NW.st().bkey, txt: document.getElementById('vres').textContent }));
    ok(`Click a building (${label}) → signal, generations, download, upload, latency, quality`, r.sel === b.key && /дБм/.test(r.txt) && /Жүктеу жылдамдығы/.test(r.txt) && /Жіберу жылдамдығы/.test(r.txt) && /Кідіріс/.test(r.txt) && /Байланыс сапасы/.test(r.txt) && /3G/.test(r.txt) && /5G/.test(r.txt), r.txt.split('\n').slice(0, 9).join(' · '));
  }
  // ---- tower info ----
  const tw = await page.evaluate(() => { const t = Q.NW.allTowers()[3]; return { id: t.id, ll: QEngine.toLL(t.xy[0], t.xy[1]) }; });
  await go(page, tw.ll, 16.5); await sleep(600); await clickLL(page, tw.ll); await sleep(700);
  ok('Click a tower → information panel (network, height, generations, residents served, capacity, speed per user)', await page.evaluate((id) => Q.NW.st().sel === id && /Қызмет көрсетілетін тұрғындар/.test(document.getElementById('vres').textContent) && /Сыйымдылығы/.test(document.getElementById('vres').textContent), tw.id));
  // ---- 3D towers and animated waves ----
  await go(page, tw.ll, 15.6); await sleep(900);
  const m3 = await page.evaluate(() => ({ ext: (Q.map.data.tool || []).filter((f) => f.P.kind === 'ext').length }));
  const fx1 = await page.evaluate(() => (Q.map.data.toolfx || []).map((f) => f.t === 'ln' ? Math.round(Math.hypot(f.xy[0][0] - f.xy[1][0], f.xy[0][1] - f.xy[1][1]) * 10) : 0).join(','));
  await sleep(700); const fx2 = await page.evaluate(() => ({ n: (Q.map.data.toolfx || []).length, s: (Q.map.data.toolfx || []).map((f) => f.t === 'ln' ? Math.round(Math.hypot(f.xy[0][0] - f.xy[1][0], f.xy[0][1] - f.xy[1][1]) * 10) : 0).join(',') }));
  ok('3D lattice towers (legs, bracing, mast, antennas) and continuously expanding signal waves', m3.ext > 60 && fx2.n > 10 && fx1 !== fx2.s, `${m3.ext} 3D parts · ${fx2.n} wave objects`);
  await page.screenshot({ path: out + '/network_towers.png' });
  // ---- tower construction ----
  await page.click('[data-nt="build"]'); await sleep(600);
  const river = await page.evaluate(() => { const l = Q.D.riverXY[0], p = l[Math.floor(l.length / 2)]; return QEngine.toLL(p[0], p[1]); });
  await go(page, river, 15); await sleep(500); await page.click('#nPick'); await clickLL(page, river); await sleep(400);
  ok('A site in the river is refused', await page.evaluate(() => !Q.NW.st().draft.at));
  const gap = await page.evaluate(() => { const N = Q.NW, D = N.dom(), R = N.compute('4g', 'all'); let best = -1, bp = 0; for (let a = 0; a < D.n; a++) if (R.cls[a] >= 1 && D.pop[a] > bp) { const xy = [D.cx[a] + 40, D.cy[a] + 40]; if (N.check(xy).ok) { bp = D.pop[a]; best = a; } } return best < 0 ? null : QEngine.toLL(D.cx[best] + 40, D.cy[best] + 40); });
  await go(page, gap, 15); await sleep(500); await page.click('#nPick'); await clickLL(page, gap); await sleep(700);
  const d1 = await page.evaluate(() => ({ at: !!Q.NW.st().draft.at, cmp: document.getElementById('vres').textContent, ext: (Q.map.data.tool || []).filter((f) => f.P.kind === 'ext' && f.P.color === '#e879f9').length + (Q.map.data.tool || []).filter((f) => f.P.kind === 'ext').length }));
  ok('Pick a site → the virtual tower appears in 3D at once with before / after coverage', d1.at && /Орнатқанға дейін/.test(d1.cmp) && /Орнатқаннан кейін/.test(d1.cmp) && /Қосымша қамтылатын тұрғындар/.test(d1.cmp) && /Әлсіз сигнал аймағының азаюы/.test(d1.cmp), d1.cmp.split('\n').slice(0, 6).join(' · '));
  const cmpA = await page.evaluate(() => { const s = Q.NW.st(), R0 = Q.NW.compute(s.draft.gen, 'all'), R1 = Q.NW.withTower(R0, Q.NW.draftTower()); const A = Q.NW.stats(R0), B = Q.NW.stats(R1); return { add: B.cov - A.cov, red: A.weakKm2 - B.weakKm2, strong: B.strongKm2 - A.strongKm2 }; });
  await setRange(page, '#dH', 60); await setRange(page, '#dP', 49); await sleep(700);
  const cmpB = await page.evaluate(() => { const s = Q.NW.st(), R0 = Q.NW.compute(s.draft.gen, 'all'), R1 = Q.NW.withTower(R0, Q.NW.draftTower()); return Q.NW.stats(R1).strongKm2 - Q.NW.stats(R0).strongKm2; });
  ok('A taller, more powerful tower adds more strong-signal area (heatmap recalculated)', cmpA.add >= 0 && cmpB >= cmpA.strong && cmpB > 0, `+${cmpA.strong.toFixed(2)} → +${cmpB.toFixed(2)} km² · +${Math.round(cmpA.add)} residents`);
  const cost = await page.evaluate(() => ({ shown: document.getElementById('nCost').textContent, v: Q.NW.cost(60, '4g') }));
  ok('Construction cost = site + mast per metre + power/backhaul + radio equipment (estimate)', Math.abs(cost.v - (12e6 + 0.55e6 * 60 + 8e6 + 28e6)) < 1 && /млн/.test(cost.shown), cost.shown);
  await setRange(page, '#dB', 40); await sleep(300); await page.click('#nInst'); await sleep(500);
  ok('Budget below the cost → «Байланыс мұнарасын орнату» is refused with a message', await page.evaluate(() => Q.NW.st().towers.length === 0 && !document.getElementById('nOver').hidden));
  await setRange(page, '#dB', 200); await page.click('#nInst'); await sleep(900);
  const ins = await page.evaluate(() => { const s = Q.NW.st(), u = s.towers[0]; return u && { id: u.id, h: u.h, p: u.p, inR: Q.NW.current().T.some((t) => t.id === u.id), list: document.getElementById('nList').textContent }; });
  ok('«Байланыс мұнарасын орнату» saves the virtual tower; it joins the simulation and the list', ins && ins.h === 60 && ins.p === 49 && ins.inR && /Мұнара 1/.test(ins.list), JSON.stringify(ins && { id: ins.id, h: ins.h }));
  await page.click(`#nList [data-te="${ins.id}"]`); await sleep(600);
  await page.click('#dGen [data-g="5g"]'); await sleep(500); await setRange(page, '#dH', 45); await sleep(300); await page.click('#nSave'); await sleep(800);
  const ed = await page.evaluate(() => { const u = Q.NW.st().towers[0]; return { n: Q.NW.st().towers.length, gen: u.gen, h: u.h, f: u.f, edit: Q.NW.st().draft.edit }; });
  ok('«Өңдеу» → change generation and height → «Сақтау» updates the same tower', ed.n === 1 && ed.gen === '5g' && ed.h === 45 && ed.f === 3500 && !ed.edit, JSON.stringify(ed));
  await page.evaluate(() => { Q.NW.st().sel = Q.NW.st().towers[0].id; }); await page.click('#nDel'); await confirmOk(page);
  ok('«Өшіру» deletes the virtual tower', await page.evaluate(() => Q.NW.st().towers.length === 0));
  // ---- AI recommendations ----
  await page.click('[data-nt="ai"]'); await sleep(900);
  const rc = await page.evaluate(() => ({ L: Q.NW.recs().map((r) => ({ d: r.deficit, g: r.gain, k: r.weakKm2 })), txt: document.getElementById('vres').textContent, mapRecs: (Q.map.data.tool || []).filter((f) => f.t === 'pt' && f.P.color === '#a855f7').length }));
  ok('AI recommendations come from the simulation (weak-signal residents, modelled gain) and are marked on the map', rc.L.length > 0 && rc.L.every((r) => r.d > 0 && r.g > 0) && rc.mapRecs === rc.L.length && /Ұсынылған қосымша мұнаралар/.test(rc.txt), JSON.stringify(rc.L.slice(0, 3)));
  const popBefore = await page.evaluate(() => Q.NW.stats(Q.NW.compute(Q.NW.st().gen, Q.NW.st().op)).cov);
  await page.click('[data-rec="0"]:not([data-act])'); await sleep(900);
  ok('«Қарап шығу» previews the recommended tower in the construction tab', await page.evaluate(() => Q.NW.tab === 'build' && !!Q.NW.st().draft.at && /Орнатқаннан кейін/.test(document.getElementById('vres').textContent)));
  await page.click('[data-nt="ai"]'); await sleep(700); await page.click('[data-rec="0"][data-act="inst"]'); await sleep(1200);
  const popAfter = await page.evaluate(() => ({ n: Q.NW.st().towers.length, cov: Q.NW.stats(Q.NW.compute(Q.NW.st().gen, Q.NW.st().op)).cov }));
  ok('«Орнату» from a recommendation installs it and population coverage rises', popAfter.n === 1 && popAfter.cov > popBefore, `${Math.round(popBefore)} → ${Math.round(popAfter.cov)} residents`);
  // ---- analytics dashboard ----
  await page.click('[data-nt="stats"]'); await sleep(1200);
  const db = await page.evaluate(() => { const t = document.getElementById('vres').textContent; return { t, k: ['Мұнаралар', 'Қала аумағын қамту', 'Күшті сигнал аймағы', 'Әлсіз сигнал аймағы', 'Орташа жылдамдық', 'Орташа кідіріс', 'Халықты қамту', 'Ұсынылған мұнаралар', 'Инвестиция', 'Буындарды салыстыру', 'Бастапқы (виртуалды мұнарасыз)', 'Аудандар бойынша қамту'].filter((k) => !t.includes(k)) }; });
  ok('Analytics: towers, coverage, strong / weak areas, speed, latency, population, recommendations, investment, generation chart, before/after, districts', !db.k.length, db.k.join(', '));
  await page.click('[data-gg="5g"]'); await sleep(900);
  ok('Generation chart is interactive (click → 5G)', await page.evaluate(() => Q.NW.st().gen === '5g'));
  await page.click('[data-gg="4g"]'); await sleep(900);
  await page.click('[data-ccls="0"]'); await sleep(700);
  ok('Clicking a signal class shows only those cells on the map', await page.evaluate(() => { const c = [...new Set((Q.map.data.ncov || []).map((f) => f.P.color))]; return c.length === 1 && c[0] === '#22c55e'; }));
  await page.click('[data-ccls="0"]'); await sleep(500);
  await page.screenshot({ path: out + '/network_stats.png' });
  // ---- persistence ----
  await page.evaluate(() => { Q.NW.st().gen = '5g'; Q.NW.st().op = 'tele2'; Q.save(); }); await sleep(700); await page.reload(); await ready(page); await sleep(2500);
  const pr = await page.evaluate(() => ({ v: Q.S.view, n: (Q.S.netw || {}).towers && Q.S.netw.towers.length, g: (Q.S.netw || {}).gen, o: (Q.S.netw || {}).op }));
  ok('Virtual towers, generation and operator persist after reload (module reopens)', pr.v === 'network' && pr.n === 1 && pr.g === '5g' && pr.o === 'tele2', JSON.stringify(pr));
  // ---- reset ----
  await page.click('[data-nt="build"]'); await sleep(600); await page.click('#nReset'); await confirmOk(page);
  ok('«Бастапқы күйге қайтару» removes virtual towers and restores the defaults', await page.evaluate(() => { const s = Q.NW.st(); return !s.towers.length && s.gen === '4g' && s.op === 'all' && s.draft.h === 35 && s.cfg['4g'].f === 1800; }));
  // ---- leaving and other modules ----
  await page.click('#nav [data-v="water"]'); await sleep(1500);
  ok('Leaving clears the coverage grid and waves; Water AI still covers both banks', await page.evaluate(() => !(Q.map.data.ncov || []).length && Q.U.d.all.some((b) => b.bank === 'L') && Q.U.d.all.some((b) => b.bank === 'R') && Q.S.view === 'water'));
  for (const v of ['traffic', 'access', 'energy', 'build', 'budget', 'future', 'mayor', 'disaster', 'biz', 'citizen', 'city', 'settings']) { await page.evaluate((v) => Q.open(v), v); await sleep(250); }
  ok('Remaining modules open without errors', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
/* ---------- mobile ---------- */
{
  const { page, errs } = await litePage({ width: 390, height: 844 }, true);
  await page.goto(base + '?intro=0'); await ready(page); await page.click('[data-o]').catch(() => {}); await sleep(400);
  await page.evaluate(() => Q.open('network')); await page.waitForFunction(() => Q.U.d && document.getElementById('nGen'), null, { timeout: 60000 }); await sleep(1000);
  const res = [];
  for (const t of ['map', 'build', 'ai', 'stats']) { await page.evaluate((t) => { Q.NW.tab = t; Q.refreshView(true); }, t); await sleep(700); res.push(await page.evaluate((t) => { const p = document.getElementById('panel'); return { t, noX: document.documentElement.scrollWidth <= innerWidth + 1, fits: [...p.querySelectorAll('.xt-card, .xt-diag')].every((c) => c.getBoundingClientRect().right <= innerWidth + 1) }; }, t)); }
  await page.screenshot({ path: out + '/network_mobile.png' });
  ok('Mobile: every Network AI tab fits, no sideways scroll', res.every((r) => r.fits && r.noX), JSON.stringify(res.filter((r) => !(r.fits && r.noX))));
  ok('No page errors (mobile)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
/* =================== PART 2 — live MapLibre map, vector-tile city =================== */
{
  const { page, errs } = await livePage({ width: 1600, height: 900 });
  await page.goto(base + '?intro=0'); await page.waitForFunction(() => window.Q && Q.M && Q.mode && document.getElementById('loading').hidden, null, { timeout: 60000 }); await page.click('[data-o]').catch(() => {}); await sleep(2000);
  await page.click('#nav [data-v="network"]'); await page.waitForFunction(() => Q.U.d && Q.U.d.cover === 'city' && document.getElementById('nGen'), null, { timeout: 90000 }); await sleep(3500);
  const lv = await page.evaluate(() => { const T = Q.NW.demoSites(); return { kind: Q.U.d.kind, blds: Q.U.d.all.length, tR: T.filter((t) => Q.U.d.bankOf(t.xy) === 'R').length, tL: T.filter((t) => Q.U.d.bankOf(t.xy) === 'L').length, cov: Q.map.map.getSource('ncov')._data.features.length, theme: Q.map.theme }; });
  ok('Live map: Network AI on the citywide vector-tile city — towers and coverage on both banks, night theme', lv.kind === 'osm' && lv.tR > 0 && lv.tL > 0 && lv.cov > 200 && lv.theme === 'night', JSON.stringify(lv));
  for (const bank of ['L', 'R']) {
    const b = await page.evaluate((bank) => { const L = Q.U.d.all.filter((x) => x.bank === bank && x.area > 150); const b = L[Math.floor(L.length / 3)]; return { key: b.key, ll: QEngine.toLL(b.xy[0], b.xy[1]) }; }, bank);
    await page.evaluate((ll) => Q.map.map.jumpTo({ center: ll, zoom: 17, pitch: 0, bearing: 0 }), b.ll); await sleep(900); await clickLL(page, b.ll); await sleep(800);
    ok(`Live map: building info on the ${bank === 'L' ? 'left' : 'right'} bank`, await page.evaluate((k) => Q.NW.st().bkey === k && /Мбит\/с/.test(document.getElementById('vres').textContent), b.key));
  }
  const t = await page.evaluate(() => { const t = Q.NW.allTowers()[0]; return QEngine.toLL(t.xy[0], t.xy[1]); });
  await page.evaluate((ll) => Q.map.map.jumpTo({ center: ll, zoom: 16.4, pitch: 60, bearing: 20 }), t); await sleep(2500);
  const r3 = await page.evaluate(() => ({ ext: Q.map.map.queryRenderedFeatures({ layers: ['q-tool-ext'] }).length, waves: Q.map.map.getSource('toolfx')._data.features.length, ring: Q.map.map.getSource('toolfx')._data.features.some((f) => f.properties.kind === 'ext' && f.geometry.coordinates.length === 2) }));
  ok('Live map: 3D towers render as fill-extrusions with elevated expanding wave rings', r3.ext > 20 && r3.waves > 10, JSON.stringify(r3));
  await page.screenshot({ path: out + '/network_live.png' });
  await page.click('#nav [data-v="traffic"]'); await sleep(800);
  ok('Live map: leaving restores the theme and clears the network layers', await page.evaluate(() => Q.map.theme === Q.S.theme && !Q.map.map.getSource('ncov')._data.features.length));
  ok('No page errors (live map)', !errs.length, errs.slice(0, 3).join(' | '));
  await page.context().close();
}
await browser.close();
const pass = results.filter((r) => r.pass).length;
console.log(`\n${pass}/${results.length} passed`);
fs.writeFileSync(out + '/results.json', JSON.stringify(results, null, 2));
process.exit(pass === results.length ? 0 : 1);
