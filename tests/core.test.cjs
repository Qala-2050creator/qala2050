// node --test tests/   — logic tests on the synthetic fixture (no network)
const test = require('node:test');
const assert = require('node:assert');
const C = require('../js/config.js');
const Geo = require('../js/geo.js');
const OSM = require('../js/osm.js');
const A = require('../js/access.js');
const P = require('../js/plots.js');
const L = require('../js/listings.js');
const EP = require('../js/ecoai-prompt.js');
const E = require('../js/ecoai.js');
const fixture = require('./fixtures/overpass-district.json');

function dataset() { const D = OSM.emptyDataset(); OSM.ingest(D, fixture, C.district.bbox); D.version = 1; return D; }

test('geometry kernel', () => {
  const sq = [[0, 0], [10, 0], [10, 10], [0, 10]];
  assert.equal(Geo.area(sq), 100);
  assert.ok(Geo.pip([5, 5], sq)); assert.ok(!Geo.pip([15, 5], sq));
  assert.deepStrictEqual(Geo.centroid(sq).map(Math.round), [5, 5]);
  const off = Geo.offsetRing(sq, 1); assert.ok(Math.abs(Geo.area(off) - 144) < 0.5, 'offset area ' + Geo.area(off));
  assert.ok(Geo.fitsInside([[2, 2], [8, 2], [8, 8], [2, 8]], sq, 2));
  assert.ok(!Geo.fitsInside([[1, 1], [8, 1], [8, 8], [1, 8]], sq, 2));
  assert.ok(Geo.isSimple(sq)); assert.ok(!Geo.isSimple([[0, 0], [10, 10], [10, 0], [0, 10]]));
  const ll = [65.48, 44.82]; const back = Geo.toLL(Geo.toXY(ll)); assert.ok(Math.abs(back[0] - ll[0]) < 1e-6 && Math.abs(back[1] - ll[1]) < 1e-6);
  assert.ok(Math.abs(Geo.dist(Geo.toXY([65.48, 44.82]), Geo.toXY([65.49, 44.82])) - Geo.haversine([65.48, 44.82], [65.49, 44.82])) < 2);
  const rings = Geo.assembleRings([[[0, 0], [5, 0]], [[5, 5], [5, 0]], [[0, 0], [0, 5], [5, 5]]]); assert.equal(rings.rings.length, 1);
});

test('OSM normalisation: buildings, heights, residential, POIs', () => {
  const D = dataset();
  assert.ok(D.buildings.size > 100);
  const hs = { height: 0, levels: 0, default: 0 }; for (const b of D.buildings.values()) hs[b.hSrc]++;
  assert.ok(hs.height > 0 && hs.levels > 0 && hs.default > 0, JSON.stringify(hs));
  assert.ok([...D.buildings.values()].some((b) => b.res === 'landuse'), 'building=yes in residential landuse');
  assert.equal(OSM.heightOf({ 'building:levels': '5' }).h, 5 * 3.66);
  assert.equal(OSM.heightOf({ height: '27 m' }).h, 27);
  assert.equal(OSM.heightOf({}).src, 'default');
  const cats = new Set([...D.pois.values()].map((p) => p.cat));
  ['bus', 'school', 'clinic', 'grocery', 'kindergarten', 'pharmacy'].forEach((c) => assert.ok(cats.has(c), c));
  assert.ok(D.parks.size >= 1 && D.water.river.length >= 1 && D.water.polys.length >= 1);
  assert.equal(D.meta.osmBase, '2026-12-04T10:00:00Z');
});

test('amenity mapped as area becomes a point; duplicates merged', () => {
  const ring = [[65.47, 44.82], [65.471, 44.82], [65.471, 44.821], [65.47, 44.821], [65.47, 44.82]].map(([lon, lat]) => ({ lat, lon }));
  const D = OSM.emptyDataset();
  OSM.ingest(D, { elements: [{ type: 'way', id: 9, tags: { amenity: 'school', name: 'А' }, geometry: ring }] });
  OSM.ingest(D, { elements: [{ type: 'way', id: 9, tags: { amenity: 'school', name: 'А' }, center: { lat: 44.8205, lon: 65.4705 } }] });
  assert.equal([...D.pois.values()].filter((p) => p.cat === 'school').length, 1);
});

test('modelled plots: explicit statuses, never on buildings/roads/water', () => {
  const D = dataset(); const g = P.generate(D);
  const vac = g.plots.filter((p) => p.status === 'vacant'), red = g.plots.filter((p) => p.status !== 'vacant');
  assert.ok(vac.length >= 6, 'vacant ' + vac.length); assert.ok(red.length >= 6, 'red ' + red.length);
  for (const p of vac) {
    for (const b of D.buildings.values()) assert.ok(Geo.ringDist(p.xy, b.xy[0]) >= 3, p.id + ' touches building');
    for (const r of D.roads.values()) if (r.width) assert.ok(Geo.ringLineDist(p.xy, r.xy) >= r.width / 2, p.id + ' on road');
    assert.ok(p.source.includes('Модельдік'));
  }
  assert.ok(g.plots.some((p) => p.status === 'occupied'));
  assert.ok(new Set(g.plots.map((p) => p.id)).size === g.plots.length);
});

test('footprint fits inside plot; placement re-validates; plot cannot be built twice', () => {
  const D = dataset(); const g = P.generate(D); const plot = g.plots.find((p) => p.status === 'vacant');
  for (const fl of [2, 5, 9, 16]) { const fp = P.fitFootprint(plot.xy, fl); assert.ok(fp, 'fp ' + fl); assert.ok(Geo.fitsInside(fp.xy, plot.xy, P.SETBACK - 0.01)); }
  const ctx = { proposals: [], D };
  const v = P.validatePlacement(plot, 9, ctx); assert.ok(v.ok, v.errs.join());
  const pr = P.makeProposal(plot, 9, v.fp); ctx.proposals.push(pr);
  assert.equal(pr.height, 27); assert.ok(pr.units > 10);
  const v2 = P.validatePlacement(plot, 9, ctx); assert.ok(!v2.ok);
  const red = g.plots.find((p) => p.status !== 'vacant'); assert.ok(!P.validatePlacement(red, 5, { proposals: [], D }).ok);
});

test('walk network: multi-target Dijkstra reaches all categories, network ≥ straight', () => {
  const D = dataset(); const gr = A.buildGraph(D.roads.values());
  assert.ok(gr.nodes > 100 && gr.edges > 100);
  const plot = P.generate(D).plots.find((p) => p.status === 'vacant');
  const r = A.nearestAll(D, gr, plot.c, E.CORE);
  assert.ok(r.network);
  for (const c of E.CORE) {
    const it = r.items[c]; assert.ok(it && !it.missing, c);
    assert.equal(it.method, 'network', c);
    assert.ok(it.net + 1e-6 >= it.straight - 1, c + ' net ' + it.net + ' < straight ' + it.straight);
    assert.ok(it.route.length >= 2 && it.minutes >= 1);
  }
  // clinic is across the river: route must use the bridge
  assert.ok(r.items.clinic.net > 1500);
  // without a network everything is labelled straight-line
  const r2 = A.nearestAll(D, null, plot.c, E.CORE); assert.ok(!r2.network); assert.ok(Object.values(r2.items).every((x) => x.method === 'straight'));
  const gs = A.greenShare(D, plot.c, 500); assert.ok(gs.share !== null && gs.share >= 0 && gs.share <= 1);
});

test('sample listings are deterministic and only on residential buildings', () => {
  const D = dataset(); let sale = 0, rent = 0;
  for (const b of D.buildings.values()) { const l = L.listingFor(b); if (!b.res) assert.equal(l, null); if (l) { l.type === 'sale' ? sale++ : rent++; assert.deepStrictEqual(l, L.listingFor(b)); assert.ok(l.modeled); } }
  assert.ok(sale > 0 && rent > 0, sale + '/' + rent);
});

test('Eco AI facts, computed fallback and number check', () => {
  const D = dataset(); const gr = A.buildGraph(D.roads.values()); const plot = P.generate(D).plots.find((p) => p.status === 'vacant');
  const acc = A.nearestAll(D, gr, plot.c, E.CORE); acc.green = A.greenShare(D, plot.c); acc.foot = A.footpaths(D, plot.c);
  const f = E.buildFacts({ kind: 'plot', title: 'Телім ' + plot.id, area: plot.area, cats: E.CORE, dataStatus: 'Модельдік телім', osmBase: D.meta.osmBase }, acc);
  assert.equal(f.amenities.length, 5);
  const bus = f.amenities.find((a) => a.category === 'bus');
  assert.equal(bus.distance_text, E.fmtDist(acc.items.bus.metres));
  const cs = E.computedSummary(f);
  assert.ok(cs.conclusion.includes(bus.distance_text));
  assert.ok(EP.checkNumbers(cs, f).ok, 'computed summary uses only fact numbers: ' + EP.checkNumbers(cs, f).bad);
  const good = { conclusion: 'Аялдамаға ' + bus.distance_text + ', ' + bus.walk_time_text + '.', improvement: 'Сквер қосу.', data_note: 'OSM.' };
  assert.ok(EP.checkNumbers(good, f).ok);
  const bad = { conclusion: 'Аялдамаға 999 м, 2 мин.', improvement: '', data_note: '' };
  assert.deepStrictEqual(EP.checkNumbers(bad, f).bad, ['999 м', '2 мин'].filter((x) => !EP.numbersIn(JSON.stringify(f)).includes(x)));
  assert.equal(EP.parseAnswer('blah {"conclusion":"A","improvement":"B","data_note":"C"} tail').improvement, 'B');
  assert.equal(EP.validateFacts({}), 'location missing');
  assert.equal(E.fmtDist(1234), '1,2 км'); assert.equal(E.fmtDist(420), '420 м');
});

test('server core: key stays server-side, prompt fixed, upstream errors mapped', async () => {
  const { ecoAnswer } = await import('../server/eco-ai-core.mjs');
  const facts = { location: { type: 'vacant_plot', title: 'Т-01' }, amenities: [{ category: 'bus', distance_text: '420 м', walk_time_text: '6 мин', method: 'network' }] };
  assert.equal((await ecoAnswer(EP, facts, {})).status, 503);
  assert.equal((await ecoAnswer(EP, { amenities: [] }, { ANTHROPIC_API_KEY: 'k' })).status, 400);
  let seen;
  const fake = async (url, opt) => { seen = { url, opt: JSON.parse(opt.body), headers: opt.headers }; return { ok: true, status: 200, json: async () => ({ model: 'test-model', content: [{ type: 'text', text: '{"conclusion":"Аялдамаға 420 м (6 мин).","improvement":"Сквер.","data_note":"OSM."}' }] }) }; };
  const out = await ecoAnswer(EP, facts, { ANTHROPIC_API_KEY: 'secret', ECO_AI_BASE_URL: 'https://example.test' }, fake);
  assert.equal(out.status, 200); assert.ok(out.body.ok && out.body.numbers_ok);
  assert.equal(seen.url, 'https://example.test/v1/messages'); assert.equal(seen.headers['x-api-key'], 'secret');
  assert.equal(seen.opt.system, EP.SYSTEM); assert.ok(seen.opt.messages[0].content.includes('420 м'));
  assert.ok(!JSON.stringify(out.body).includes('secret'));
  const err = await ecoAnswer(EP, facts, { ANTHROPIC_API_KEY: 'k' }, async () => ({ ok: false, status: 401, json: async () => ({ error: { type: 'authentication_error' } }) }));
  assert.equal(err.status, 502); assert.ok(err.body.error.includes('authentication_error'));
});
