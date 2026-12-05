// Synthetic OpenMapTiles-style vector tiles for the browser tests: a street grid with buildings, land use, POIs and
// neighbourhood names over both banks of the test river (fixture overpass-district.json runs along lat ≈ 44.84).
// Only for tests — encodes MVT (protobuf) by hand.
const enc = { varint(o, n) { while (n >= 0x80) { o.push((n & 0x7f) | 0x80); n = Math.floor(n / 128); } o.push(n); }, key(o, f, w) { enc.varint(o, f * 8 + w); }, bytes(o, f, b) { enc.key(o, f, 2); enc.varint(o, b.length); for (const x of b) o.push(x); }, str(o, f, s) { enc.bytes(o, f, [...Buffer.from(s, 'utf8')]); }, packed(o, f, arr) { const b = []; for (const v of arr) enc.varint(b, v); enc.bytes(o, f, b); } };
const zz = (n) => (n >= 0 ? n * 2 : -n * 2 - 1);
function geom(type, rings) { const out = []; let x = 0, y = 0; for (const r of rings) { const pts = type === 3 ? r.slice(0, -1) : r; out.push(1 | (1 << 3), zz(pts[0][0] - x), zz(pts[0][1] - y)); x = pts[0][0]; y = pts[0][1]; out.push(2 | ((pts.length - 1) << 3)); for (let i = 1; i < pts.length; i++) { out.push(zz(pts[i][0] - x), zz(pts[i][1] - y)); x = pts[i][0]; y = pts[i][1]; } if (type === 3) out.push(7 | (1 << 3)); } return out; }
function layer(name, feats) {
  const keys = [], vals = [], kid = new Map(), vid = new Map(), o = [];
  enc.key(o, 15, 0); enc.varint(o, 2); enc.str(o, 1, name);
  for (const f of feats) { const tags = []; for (const [k, v] of Object.entries(f.props || {})) { if (!kid.has(k)) { kid.set(k, keys.length); keys.push(k); } const vk = typeof v + ':' + v; if (!vid.has(vk)) { vid.set(vk, vals.length); vals.push(v); } tags.push(kid.get(k), vid.get(vk)); } const fo = []; enc.packed(fo, 2, tags); enc.key(fo, 3, 0); enc.varint(fo, f.type); enc.packed(fo, 4, geom(f.type, f.geom)); enc.bytes(o, 2, fo); }
  for (const k of keys) enc.str(o, 3, k);
  for (const v of vals) { const vo = []; if (typeof v === 'number') { enc.key(vo, 3, 1); const b = Buffer.alloc(8); b.writeDoubleLE(v); vo.push(...b); } else enc.str(vo, 1, String(v)); enc.bytes(o, 4, vo); }
  enc.key(o, 5, 0); enc.varint(o, 4096); return o;
}
const n = 2 ** 14, lon2x = (lon) => (lon + 180) / 360 * n, lat2y = (lat) => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
// test city: blocks every ~180 m inside two zones (right bank around the centre, left bank south of the river)
const ZONES = [{ name: 'Орталық', lon: [65.488, 65.530], lat: [44.845, 44.862], res: 'apartments' }, { name: 'Шұғыла', lon: [65.440, 65.470], lat: [44.846, 44.858], res: 'house' }, { name: 'Сол жағалау', lon: [65.470, 65.505], lat: [44.818, 44.834], res: 'house' }];
export function tile(z, tx, ty, dens = 1) {   // dens > 1 packs dens² times more buildings into each block (scale test)
  if (z !== 14) return Buffer.alloc(0);
  const P = (lon, lat) => [Math.round((lon2x(lon) - tx) * 4096), Math.round((lat2y(lat) - ty) * 4096)];
  const inT = (p) => p[0] >= -64 && p[0] <= 4160 && p[1] >= -64 && p[1] <= 4160;
  const B = [], T = [], L = [], POI = [], PL = [];
  ZONES.forEach((Z, zi) => {
    const dLon = 0.0023, dLat = 0.0016;
    for (let lon = Z.lon[0]; lon <= Z.lon[1] + 1e-9; lon += dLon) { const a = P(lon, Z.lat[0]), b = P(lon, Z.lat[1]); if (inT(a) || inT(b)) T.push({ type: 2, props: { class: 'minor', name: Z.name + ' көшесі ' + Math.round((lon - Z.lon[0]) / dLon + 1) }, geom: [[a, b]] }); }
    for (let lat = Z.lat[0]; lat <= Z.lat[1] + 1e-9; lat += dLat) { const a = P(Z.lon[0], lat), b = P(Z.lon[1], lat); if (inT(a) || inT(b)) T.push({ type: 2, props: { class: lat === Z.lat[0] ? 'secondary' : 'minor', name: Z.name + ' даңғылы' }, geom: [[a, b]] }); }
    const lu = [P(Z.lon[0], Z.lat[1]), P(Z.lon[1], Z.lat[1]), P(Z.lon[1], Z.lat[0]), P(Z.lon[0], Z.lat[0])]; lu.push(lu[0]); if (lu.some(inT)) L.push({ type: 3, props: { class: 'residential' }, geom: [lu] });
    const pc = P((Z.lon[0] + Z.lon[1]) / 2, (Z.lat[0] + Z.lat[1]) / 2); if (pc[0] >= 0 && pc[0] < 4096 && pc[1] >= 0 && pc[1] < 4096) PL.push({ type: 1, props: { class: 'suburb', name: Z.name }, geom: [[pc]] });
    let k = 0;
    for (let lon = Z.lon[0] + dLon * 0.25 / dens; lon < Z.lon[1]; lon += dLon / 2 / dens) for (let lat = Z.lat[0] + dLat * 0.25 / dens; lat < Z.lat[1]; lat += dLat / 2 / dens) {
      k++; const big = Z.res === 'apartments' || k % 7 === 0, w = (big ? 0.00045 : 0.00015) / dens, h = (big ? 0.00022 : 0.0001) / dens;
      const r = [P(lon, lat + h), P(lon + w, lat + h), P(lon + w, lat), P(lon, lat)]; r.push(r[0]);   // clockwise in tile coords (y down)
      const c = [(r[0][0] + r[2][0]) / 2, (r[0][1] + r[2][1]) / 2]; if (!(c[0] >= -64 && c[0] < 4160 && c[1] >= -64 && c[1] < 4160)) continue;
      B.push({ type: 3, props: { render_height: big ? 15 + (k % 4) * 3 : 4 }, geom: [r] });
      if (k % 23 === 0) POI.push({ type: 1, props: { class: k % 2 ? 'school' : 'hospital', subclass: k % 2 ? 'school' : 'hospital', name: (k % 2 ? 'Мектеп ' : 'Емхана ') + k }, geom: [[[ (r[0][0] + r[2][0]) >> 1, (r[0][1] + r[2][1]) >> 1 ]]] });
    }
  });
  // the river centre-line (waterway layer, digitised downstream = east → west), split into short pieces so every tile gets its part
  const WW = []; for (let lon = 65.62; lon > 65.38; lon -= 0.004) { const a = P(lon, 44.8395 + 0.0015 * Math.sin(lon * 40)), b = P(lon - 0.004, 44.8395 + 0.0015 * Math.sin((lon - 0.004) * 40)); if (inT(a) || inT(b)) WW.push({ type: 2, props: { class: 'river', name: 'Сырдария' }, geom: [[a, b]] }); }
  const o = [];
  for (const [name, feats] of [['building', B], ['transportation', T], ['landuse', L], ['poi', POI], ['place', PL], ['waterway', WW]]) if (feats.length) enc.bytes(o, 3, layer(name, feats));
  return Buffer.from(o);
}
