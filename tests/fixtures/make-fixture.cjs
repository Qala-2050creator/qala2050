// TEST-ONLY synthetic Overpass response for offline browser tests. NOT real Kyzylorda data.
const Geo = require('../../js/geo.js');
const fs = require('fs');
let nid = 1000, wid = 5000;
const nodes = new Map();
const nodeAt = (p) => { const k = Math.round((p[0] - F[0]) * 10) + ',' + Math.round((p[1] - F[1]) * 10); if (!nodes.has(k)) nodes.set(k, { id: nid++, p }); return nodes.get(k); };
const geomOf = (pts) => pts.map((p) => { const ll = Geo.toLL(p); return { lat: ll[1], lon: ll[0] }; });
const els = [];
const way = (pts, tags, withNodes) => { const e = { type: 'way', id: wid++, tags, geometry: geomOf(pts) }; if (withNodes) e.nodes = pts.map((p) => nodeAt(p).id); els.push(e); return e; };
const node = (p, tags) => { const ll = Geo.toLL(p); els.push({ type: 'node', id: nid++, lat: ll[1], lon: ll[0], tags }); };
const ring = (c, w, h) => { const r = Geo.rect(c, w, h, 0); return r.concat([r[0]]); };
const F = Geo.toXY([65.4803, 44.8249]);
const X = (dx) => F[0] + dx, Y = (dy) => F[1] + dy;
// river north of district (y ≈ +1650 m) and water polygon
way([[X(-3500), Y(1650)], [X(0), Y(1700)], [X(3500), Y(1640)]], { waterway: 'river', name: 'Сырдария' });
way(ring([X(0), Y(1680)], 7200, 170), { natural: 'water', water: 'river' });
// streets: grid every 160 m from -1200..1200, primary at y=400 and x=0
const xs = [], ys = []; for (let v = -1200; v <= 1200; v += 160) { xs.push(v); ys.push(v); }
const seg = (a, b, n) => { const out = []; for (let k = 0; k <= n; k++) out.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); return out; };
for (const y of ys) way(seg([X(-1200), Y(y)], [X(1200), Y(y)], 15), { highway: y === 400 ? 'primary' : 'residential', name: y === 400 ? 'Тест даңғылы' : 'Тест көшесі ' + (y + 1300) }, true);
for (const x of xs) way(seg([X(x), Y(-1200)], [X(x), Y(1200)], 15), { highway: x === 80 ? 'primary' : 'residential', name: x === 80 ? 'Тест өткелі' : undefined }, true);
// bridge to the north bank and a north-bank street
way(seg([X(80), Y(1200)], [X(80), Y(2300)], 6), { highway: 'primary', bridge: 'yes', name: 'Тест көпірі' }, true);
way(seg([X(-520), Y(2300)], [X(680), Y(2300)], 6), { highway: 'secondary', name: 'Солтүстік көше' }, true);
// footway diagonal in a block
way(seg([X(-160), Y(-160)], [X(0), Y(0)], 3), { highway: 'footway' }, true);
// residential landuse
way(ring([X(0), Y(0)], 2500, 2500), { landuse: 'residential' });
// buildings: blocks between streets; leave south-west quadrant (x<-200,y<-200) and one more block empty
let b = 0;
for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < ys.length - 1; j++) {
  const cx = (xs[i] + xs[i + 1]) / 2, cy = (ys[j] + ys[j + 1]) / 2;
  if (cx < -200 && cy < -200) continue;              // empty land → vacant plots
  if (Math.abs(cx - 320) < 1 && Math.abs(cy + 160) < 1) { way(ring([X(cx), Y(cy)], 130, 120), { leisure: 'park', name: 'Тест саябағы' }); continue; }
  if (Math.abs(cx + 160) < 1 && Math.abs(cy - 640) < 1) { way(ring([X(cx), Y(cy)], 120, 110), { amenity: 'school', name: 'Тест мектебі №1' }); node([X(cx), Y(cy)], { amenity: 'school', name: 'Тест мектебі №1' }); continue; }
  const k = b++;
  const tags = k % 7 === 3 ? { building: 'yes' } : k % 5 === 0 ? { building: 'house', 'building:levels': '2' } : { building: 'apartments', 'building:levels': String(5 + (k % 3) * 2), 'addr:street': 'Тест көшесі', 'addr:housenumber': String(k + 1) };
  if (k % 11 === 0) tags.height = '27';
  way(ring([X(cx - 25), Y(cy + 20)], 60, 16), tags);
  way(ring([X(cx + 25), Y(cy - 25)], 50, 14), Object.assign({}, tags, { 'addr:housenumber': tags['addr:housenumber'] ? tags['addr:housenumber'] + 'А' : undefined }));
}
// POIs
for (let x = -1200; x <= 1200; x += 400) node([X(x), Y(400 + 8)], { highway: 'bus_stop', name: 'Аялдама ' + (x + 1300) });
node([X(560), Y(250)], { shop: 'supermarket', name: 'Тест маркет' });
node([X(-700), Y(700)], { shop: 'convenience' });
node([X(100), Y(2320)], { amenity: 'clinic', name: 'Тест емханасы' });
node([X(420), Y(560)], { amenity: 'kindergarten', name: 'Балапан' });
node([X(80), Y(410)], { amenity: 'pharmacy', name: 'Дәріхана' });
const out = { version: 0.6, generator: 'QALA test fixture (synthetic)', osm3s: { timestamp_osm_base: '2026-12-04T10:00:00Z', copyright: 'TEST FIXTURE — synthetic geometry, not OpenStreetMap data' }, elements: els.map((e) => { if (e.tags) Object.keys(e.tags).forEach((k) => e.tags[k] === undefined && delete e.tags[k]); return e; }) };
fs.writeFileSync(__dirname + '/overpass-district.json', JSON.stringify(out));
console.log('elements', els.length);
