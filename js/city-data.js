/* Digi Qala — citywide building and street data for Су AI / Энергия AI.
 * Reads the OpenMapTiles vector tiles that the live 3D map already uses (OpenFreeMap, zoom 14) over the whole urban
 * area of Kyzylorda (QData.BBOX): every building footprint with its height, the street network, land use, POIs and
 * neighbourhood names. A tiny Mapbox-Vector-Tile decoder is included so no extra library is needed.
 * Building categories are inferred (POI inside the footprint → land use around it → size and height) and labelled
 * as estimates. Offline (demo data) the module is not used. */
(function (G) {
  'use strict';
  const E = G.QEngine;
  const C = G.QCity = {};

  /* ---------- protobuf / MVT ---------- */
  function Pbf(buf) { this.b = new Uint8Array(buf); this.dv = new DataView(this.b.buffer, this.b.byteOffset, this.b.byteLength); this.p = 0; }
  Pbf.prototype.varint = function () { let r = 0, s = 1, x; do { x = this.b[this.p++]; r += (x & 0x7f) * s; s *= 128; } while (x >= 0x80); return r; };
  Pbf.prototype.skip = function (t) { if (t === 0) this.varint(); else if (t === 1) this.p += 8; else if (t === 2) this.p += this.varint(); else if (t === 5) this.p += 4; else throw new Error('pbf wire ' + t); };
  Pbf.prototype.bytes = function () { const n = this.varint(), s = this.p; this.p += n; return [s, this.p]; };
  Pbf.prototype.str = function () { const [s, e] = this.bytes(); return new TextDecoder().decode(this.b.subarray(s, e)); };
  const packed = (pb) => { const [s, e] = pb.bytes(), out = [], q = new Pbf(pb.b.subarray(s, e)); while (q.p < q.b.length) out.push(q.varint()); return out; };
  const zz = (n) => (n % 2 ? -(n + 1) / 2 : n / 2);
  function value(pb) { const [s, e] = pb.bytes(), q = new Pbf(pb.b.subarray(s, e)); let v = null; while (q.p < q.b.length) { const t = q.varint(), f = t >> 3, w = t & 7; if (f === 1) v = q.str(); else if (f === 2) { v = q.dv.getFloat32(q.p, true); q.p += 4; } else if (f === 3) { v = q.dv.getFloat64(q.p, true); q.p += 8; } else if (f === 4 || f === 5) v = q.varint(); else if (f === 6) v = zz(q.varint()); else if (f === 7) v = !!q.varint(); else q.skip(w); } return v; }
  C.decode = (buf, want) => {   // → { layerName: { extent, features: [{ type, props, geom: [[x,y]…][] }] } }
    const pb = new Pbf(buf), out = {};
    while (pb.p < pb.b.length) {
      const t = pb.varint(); if (t >> 3 !== 3) { pb.skip(t & 7); continue; }
      const [s, e] = pb.bytes(), L = new Pbf(pb.b.subarray(s, e)); let name = '', extent = 4096; const keys = [], vals = [], feats = [];
      while (L.p < L.b.length) { const u = L.varint(), f = u >> 3; if (f === 1) name = L.str(); else if (f === 2) feats.push(L.bytes()); else if (f === 3) keys.push(L.str()); else if (f === 4) vals.push(value(L)); else if (f === 5) extent = L.varint(); else L.skip(u & 7); }
      if (want && !want.has(name)) continue;
      const lay = out[name] = { extent, features: [] };
      for (const [fs, fe] of feats) {
        const F = new Pbf(L.b.subarray(fs, fe)); let type = 0, tags = [], geo = [];
        while (F.p < F.b.length) { const u = F.varint(), f = u >> 3; if (f === 2) tags = packed(F); else if (f === 3) type = F.varint(); else if (f === 4) geo = packed(F); else F.skip(u & 7); }
        const props = {}; for (let i = 0; i < tags.length; i += 2) props[keys[tags[i]]] = vals[tags[i + 1]];
        const rings = []; let x = 0, y = 0, cur = null;
        for (let i = 0; i < geo.length;) { const ci = geo[i++], cmd = ci & 7, cnt = ci >> 3; if (cmd === 1 || cmd === 2) for (let k = 0; k < cnt; k++) { x += zz(geo[i++]); y += zz(geo[i++]); if (cmd === 1) { cur = []; rings.push(cur); } cur.push([x, y]); } else if (cmd === 7 && cur) cur.push(cur[0].slice()); }
        lay.features.push({ type, props, geom: rings });
      }
    }
    return out;
  };

  /* ---------- tiles over the city ---------- */
  const lon2x = (lon, n) => (lon + 180) / 360 * n, lat2y = (lat, n) => (1 - Math.log(Math.tan(lat * Math.PI / 180) + 1 / Math.cos(lat * Math.PI / 180)) / Math.PI) / 2 * n;
  C.tileList = (bbox, z) => { const n = 2 ** z, out = []; for (let x = Math.floor(lon2x(bbox[1], n)); x <= Math.floor(lon2x(bbox[3], n)); x++) for (let y = Math.floor(lat2y(bbox[2], n)); y <= Math.floor(lat2y(bbox[0], n)); y++) out.push([z, x, y]); return out; };
  const toLL = (z, tx, ty, ext) => (p) => { const n = 2 ** z, X = tx + p[0] / ext, Y = ty + p[1] / ext; return [X / n * 360 - 180, Math.atan(Math.sinh(Math.PI * (1 - 2 * Y / n))) * 180 / Math.PI]; };
  const areaOf = (r) => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j][0] * r[i][1] - r[i][0] * r[j][1]; return a / 2; };   // MVT: exterior rings > 0 (clockwise with y down)
  C.tileTemplate = async (map) => {   // the vector source of the live style
    const src = map && map.getSource && map.getSource('openmaptiles'); if (!src) return null;
    if (src.tiles && src.tiles.length) return src.tiles[0];
    if (src.url) { try { const j = await (await fetch(src.url)).json(); return j.tiles && j.tiles[0]; } catch (e) { return null; } }
    return null;
  };
  const WANT = new Set(['building', 'transportation', 'landuse', 'poi', 'place', 'waterway']);
  const ROADS = new Set(['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service']);
  C.load = async (template, bbox, onProgress) => {
    const z = 14, tiles = C.tileList(bbox, z), raw = { blds: [], lines: [], landuse: [], poi: [], place: [], river: [] };
    let done = 0, failed = 0;
    const one = async ([tz, tx, ty]) => {
      const url = template.replace('{z}', tz).replace('{x}', tx).replace('{y}', ty);
      let buf; try { const r = await fetch(url); if (!r.ok) throw new Error(r.status); buf = await r.arrayBuffer(); } catch (e) { failed++; return; } finally { done++; if (onProgress) onProgress(done, tiles.length); }
      if (!buf.byteLength) return;
      let T; try { T = C.decode(buf, WANT); } catch (e) { failed++; return; }
      for (const name in T) {
        const lay = T[name], ext = lay.extent, ll = toLL(tz, tx, ty, ext), inside = (p) => p[0] >= 0 && p[0] < ext && p[1] >= 0 && p[1] < ext;
        for (const f of lay.features) {
          if (name === 'building' && f.type === 3) {
            for (const r of f.geom) { if (r.length < 4 || areaOf(r) <= 0) continue; let cx = 0, cy = 0; for (const p of r) { cx += p[0]; cy += p[1]; } cx /= r.length; cy /= r.length; if (!inside([cx, cy])) continue;   // each building belongs to exactly one tile
              raw.blds.push({ ring: r.map(ll), h: +f.props.render_height || 0, minh: +f.props.render_min_height || 0, hide: !!f.props.hide_3d }); }
          } else if (name === 'transportation' && f.type === 2 && ROADS.has(f.props.class) && !(f.props.brunnel === 'tunnel')) {
            for (const l of f.geom) for (let i = 1; i < l.length; i++) if (inside(l[i - 1]) || inside(l[i])) raw.lines.push({ a: ll(l[i - 1]), b: ll(l[i]), cls: f.props.class, name: f.props.name || f.props['name:latin'] || '', bridge: f.props.brunnel === 'bridge' });
          } else if (name === 'landuse' && f.type === 3) {
            for (const r of f.geom) if (r.length > 3 && areaOf(r) > 0) raw.landuse.push({ ring: r.map(ll), cls: f.props.class });
          } else if (name === 'poi' && f.type === 1) {
            for (const r of f.geom) if (inside(r[0])) raw.poi.push({ ll: ll(r[0]), cls: f.props.class, sub: f.props.subclass, name: f.props.name || '' });
          } else if (name === 'waterway' && f.type === 2 && f.props.class === 'river') {   // river centre-lines, digitised in the direction of flow
            for (const l of f.geom) for (let i = 1; i < l.length; i++) if (inside(l[i - 1]) || inside(l[i])) raw.river.push({ a: ll(l[i - 1]), b: ll(l[i]), name: f.props['name:kk'] || f.props.name || '' });
          } else if (name === 'place' && f.type === 1) {
            for (const r of f.geom) if (inside(r[0])) raw.place.push({ ll: ll(r[0]), cls: f.props.class, name: f.props['name:kk'] || f.props.name || f.props['name:latin'] || '' });
          }
        }
      }
    };
    const q = tiles.slice(); const workers = Array.from({ length: 6 }, async () => { while (q.length) await one(q.shift()); });
    await Promise.all(workers);
    return { raw, tiles: tiles.length, failed };
  };

  /* ---------- classification ---------- */
  const POI_CAT = (c, s) => /school|kindergarten|college|university/.test(c + ' ' + s) ? 'school' : /hospital|clinic|doctors|dentist|pharmacy|health/.test(c + ' ' + s) ? 'health'
    : /shop|grocery|supermarket|mall|restaurant|cafe|fast_food|bank|marketplace|hotel|commercial|clothes|car/.test(c + ' ' + s) ? 'commercial' : /industrial|factory|works/.test(c + ' ' + s) ? 'industrial' : null;
  const LU_CAT = { residential: 'res', commercial: 'commercial', retail: 'commercial', industrial: 'industrial', railway: 'industrial', garages: 'industrial', school: 'school', kindergarten: 'school', university: 'school', college: 'school', hospital: 'health' };
  C.classify = (b, luHit, poiHit) => {
    if (poiHit) return poiHit;
    const lu = luHit ? LU_CAT[luHit] : null;
    if (lu && lu !== 'res') return lu;
    if (lu === 'res') return b.area < 350 && b.h <= 7.5 ? 'house' : b.area < 40 ? 'other' : 'apartments';
    if (b.h >= 10) return 'apartments';
    if (b.area < 30) return 'other';
    if (b.area < 320 && b.h <= 7.5) return 'house';
    if (b.area > 2500 && b.h < 9) return 'industrial';
    return 'other';
  };
  // build the analysis dataset (buildings with metric geometry and categories, street segments, places)
  C.process = (raw) => {
    const grid = (cell) => ({ cell, m: new Map(), add(xy, v) { const k = Math.floor(xy[0] / cell) + ':' + Math.floor(xy[1] / cell); (this.m.get(k) || this.m.set(k, []).get(k)).push(v); }, near(xy, r) { const R = Math.ceil(r / cell), gx = Math.floor(xy[0] / cell), gy = Math.floor(xy[1] / cell), o = []; for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const a = this.m.get((gx + dx) + ':' + (gy + dy)); if (a) for (const v of a) o.push(v); } return o; } });
    const lu = grid(400); raw.landuse.forEach((l) => { l.xy = l.ring.map((p) => E.toXY(p[0], p[1])); const xs = l.xy.map((p) => p[0]), ys = l.xy.map((p) => p[1]); l.bb = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)]; lu.add([(l.bb[0] + l.bb[2]) / 2, (l.bb[1] + l.bb[3]) / 2], l); });
    const pois = grid(200); raw.poi.forEach((p) => { p.xy = E.toXY(p.ll[0], p.ll[1]); const c = POI_CAT(p.cls || '', p.sub || ''); if (c) { p.cat = c; pois.add(p.xy, p); } });
    const seen = new Set(), blds = [];
    for (const b of raw.blds) {
      const xy = b.ring.map((p) => E.toXY(p[0], p[1])); let cx = 0, cy = 0; for (const p of xy) { cx += p[0]; cy += p[1]; } cx /= xy.length; cy /= xy.length;
      const area = Math.abs(areaOf(xy)); if (area < 12) continue;
      const key = Math.round(cx) + ':' + Math.round(cy); if (seen.has(key)) continue; seen.add(key);
      const o = { key: 't' + key, ring: b.ring, xy: [cx, cy], ringXY: xy, area, h: b.h || 4.5, levels: Math.max(1, Math.round((b.h || 4.5) / 3.1)) };
      let luHit = null; for (const l of lu.near(o.xy, 2500)) { if (cx < l.bb[0] || cx > l.bb[2] || cy < l.bb[1] || cy > l.bb[3]) continue; if (E.pip(o.xy, l.xy)) { luHit = l.cls; if (LU_CAT[l.cls] && LU_CAT[l.cls] !== 'res') break; } }
      let poiHit = null; for (const p of pois.near(o.xy, 200)) if (E.pip(p.xy, xy)) { poiHit = p.cat; o.name = p.name; break; }
      o.cat = C.classify(o, luHit, poiHit); o.src = 'osm';
      blds.push(o);
    }
    const places = raw.place.filter((p) => /suburb|quarter|neighbourhood|village|hamlet/.test(p.cls || '') && p.name).map((p) => ({ name: p.name, xy: E.toXY(p.ll[0], p.ll[1]), cls: p.cls }));
    // the main river = the named river with the longest mapped length (side channels and other rivers ignored)
    const len = new Map(); (raw.river || []).forEach((s) => { if (!s.name) return; const a = E.toXY(s.a[0], s.a[1]), b = E.toXY(s.b[0], s.b[1]); s.xy = [a, b]; len.set(s.name, (len.get(s.name) || 0) + Math.hypot(b[0] - a[0], b[1] - a[1])); });
    const main = [...len.entries()].sort((x, y) => y[1] - x[1])[0];
    const riverSegs = main && main[1] > 3000 ? raw.river.filter((s) => s.name === main[0]).map((s) => s.xy) : [];
    return { blds, lines: raw.lines, places, riverSegs, riverName: main ? main[0] : '' };
  };
})(window);
