/* QALA 2050 — OpenStreetMap data layer.
 * Loads an OSM extract through the Overpass API (keyless, ODbL), caches it in IndexedDB,
 * and normalises it into buildings, walkable ways, water, green areas, planning zones and amenities. */
(function (G) {
  'use strict';
  const Geo = G.QGeo, C = G.QConfig;
  const bb = (b) => `${b[1]},${b[0]},${b[3]},${b[2]}`;            // W,S,E,N → Overpass S,W,N,E
  const pad = (b, d) => [b[0] - d, b[1] - d, b[2] + d, b[3] + d];

  /* ---------- queries ---------- */
  function districtQuery() {
    const D = bb(C.district.bbox), N = bb(C.networkBbox), NP = bb(pad(C.networkBbox, 0.01)), CB = bb(C.cityBbox);
    return `[out:json][timeout:150][maxsize:536870912];
(way["building"](${D});relation["building"](${D}););out tags geom qt;
way["highway"](${N});out body geom qt;
(way["landuse"](${N});relation["landuse"](${N});way["leisure"](${N});relation["leisure"~"^(park|garden)$"](${N});
way["natural"~"^(water|wetland|wood|scrub|grassland|sand|beach)$"](${N});relation["natural"="water"](${N});
way["waterway"](${N});relation["waterway"="riverbank"](${N});way["water"](${N});
way["amenity"~"^(school|kindergarten|hospital|clinic|university|college)$"](${N}););out tags geom(${NP}) qt;
(nwr["highway"="bus_stop"](${CB});nwr["public_transport"="platform"](${CB});node["public_transport"="stop_position"]["bus"="yes"](${CB});
nwr["amenity"~"^(school|kindergarten|clinic|hospital|doctors|pharmacy)$"](${CB});nwr["healthcare"~"^(clinic|hospital|doctor|centre)$"](${CB});
nwr["shop"~"^(supermarket|convenience|grocery|greengrocer|general|food|dairy)$"](${CB});nwr["leisure"~"^(park|garden)$"](${CB}););out tags center qt;`;
  }
  /* extra area around a point (for inspecting homes outside the demo district) */
  function areaQuery(b) {
    const A = bb(b), N = bb(pad(b, 0.008));
    return `[out:json][timeout:90][maxsize:268435456];
(way["building"](${A});relation["building"](${A}););out tags geom qt;
way["highway"](${N});out body geom qt;
(way["landuse"](${N});way["leisure"](${N});way["natural"~"^(water|wood|scrub|grassland)$"](${N});way["waterway"](${N}););out tags geom(${N}) qt;`;
  }

  /* ---------- transport: Overpass with mirrors, IndexedDB cache ---------- */
  async function overpass(q, onStatus, timeoutMs = 120000) {
    let last;
    // a busy server answers 429/502/504 or an HTML page quickly: two rounds over the mirrors with a pause
    for (const url of C.overpass.concat(['wait'], C.overpass)) {
      if (url === 'wait') { await new Promise((r) => setTimeout(r, 6000)); continue; }
      const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), timeoutMs);
      try {
        onStatus && onStatus({ step: 'fetch', host: new URL(url).host });
        const r = await fetch(url, { method: 'POST', body: 'data=' + encodeURIComponent(q), headers: { 'Content-Type': 'application/x-www-form-urlencoded' }, signal: ctl.signal });
        if (!r.ok) throw new Error('HTTP ' + r.status);
        const j = await r.json();
        if (j.remark && /runtime error|timed out|out of memory/i.test(j.remark)) throw new Error(j.remark);
        j.__endpoint = url; return j;
      } catch (e) { last = e; } finally { clearTimeout(to); }
    }
    throw last || new Error('Overpass unavailable');
  }
  const idb = {
    open() { return new Promise((res, rej) => { if (!G.indexedDB) return rej(new Error('no idb')); const r = indexedDB.open('qala2050', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
    async get(k) { try { const db = await idb.open(); return await new Promise((res) => { const t = db.transaction('kv').objectStore('kv').get(k); t.onsuccess = () => res(t.result); t.onerror = () => res(null); }); } catch (e) { return null; } },
    async set(k, v) { try { const db = await idb.open(); await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = res; }); } catch (e) { /* private mode */ } },
    async del(k) { try { const db = await idb.open(); await new Promise((res) => { const t = db.transaction('kv', 'readwrite'); t.objectStore('kv').delete(k); t.oncomplete = res; t.onerror = res; }); } catch (e) { /* ignore */ } }
  };
  const CACHE_KEY = 'osm-district-' + C.version;
  async function loadDistrict(onStatus, force) {
    if (!force) {
      const c = await idb.get(CACHE_KEY);
      if (c && c.json && Date.now() - c.t < C.cacheDays * 864e5) { onStatus && onStatus({ step: 'cache' }); return { json: c.json, cachedAt: c.t, from: 'cache' }; }
    }
    try {
      const json = await overpass(districtQuery(), onStatus);
      await idb.set(CACHE_KEY, { t: Date.now(), json });
      return { json, from: 'live', cachedAt: Date.now() };
    } catch (e) {
      // Overpass busy or offline: use the OSM snapshot bundled with the site (its date stays visible in the app)
      if (C.snapshotUrl) { const r = await fetch(C.snapshotUrl); if (r.ok) { onStatus && onStatus({ step: 'snapshot' }); return { json: await r.json(), from: 'snapshot' }; } }
      throw e;
    }
  }
  async function loadArea(b, onStatus) { return overpass(areaQuery(b), onStatus, 90000); }
  const clearCache = () => { idb.del(MAST_KEY); return idb.del(CACHE_KEY); };
  // mobile communication masts mapped in OpenStreetMap (Network AI shows their positions; radio data is not in OSM)
  const MAST_KEY = 'osm-masts-' + C.version;
  async function loadMasts(bbox) {
    const c = await idb.get(MAST_KEY); if (c && c.list && Date.now() - c.t < C.cacheDays * 864e5) return c.list;
    const [S, W, N, E] = bbox, b = `${S},${W},${N},${E}`;
    const json = await overpass(`[out:json][timeout:25];(node["man_made"~"^(mast|tower|communications_tower)$"](${b});way["man_made"~"^(mast|tower|communications_tower)$"](${b}););out center tags;`, null, 30000);
    const list = (json.elements || []).filter((e) => e.tags && (e.tags['tower:type'] === 'communication' || e.tags['communication:mobile_phone'] === 'yes' || e.tags.man_made === 'communications_tower'))
      .map((e) => ({ osm: e.type + '/' + e.id, ll: [e.lon != null ? e.lon : e.center.lon, e.lat != null ? e.lat : e.center.lat], name: e.tags.name || e.tags.ref || '', height: num(e.tags.height), operator: e.tags.operator || '' }));
    await idb.set(MAST_KEY, { t: Date.now(), list }); return list;
  }

  /* ---------- normalisation ---------- */
  const RES_TAGS = new Set(['apartments', 'residential', 'house', 'detached', 'semidetached_house', 'terrace', 'dormitory', 'bungalow', 'cabin', 'farm', 'houseboat']);
  const WALK = new Set(['footway', 'pedestrian', 'path', 'steps', 'living_street', 'residential', 'service', 'unclassified', 'tertiary', 'tertiary_link', 'secondary', 'secondary_link', 'primary', 'primary_link', 'track', 'cycleway', 'corridor', 'road', 'bridleway']);
  const ROAD_W = { motorway: 14, trunk: 13, primary: 11, primary_link: 7, secondary: 9, secondary_link: 6, tertiary: 7.5, tertiary_link: 5, unclassified: 6, residential: 6, living_street: 5, road: 6, service: 4, pedestrian: 4, footway: 2, steps: 2, cycleway: 2 };
  const name = (t) => t['name:kk'] || t.name || t['name:ru'] || t['name:en'] || '';
  const num = (v) => { if (v === undefined || v === null) return null; const m = String(v).replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? +m[0] : null; };
  const lineLL = (geom) => { const parts = [[]]; for (const g of geom || []) { if (!g) { if (parts[parts.length - 1].length) parts.push([]); continue; } parts[parts.length - 1].push([g.lon, g.lat]); } return parts.filter((p) => p.length > 1); };
  const isClosed = (l) => l.length > 3 && l[0][0] === l[l.length - 1][0] && l[0][1] === l[l.length - 1][1];

  function relationRings(el) {
    const outer = [], inner = [];
    for (const m of el.members || []) { if (m.type !== 'way' || !m.geometry) continue; const parts = lineLL(m.geometry); (m.role === 'inner' ? inner : outer).push(...parts); }
    const o = Geo.assembleRings(outer, 1e-7), i = Geo.assembleRings(inner, 1e-7);
    return { outer: o.rings, inner: i.rings, openLines: o.open.concat(i.open) };
  }
  /* building height following the OpenMapTiles convention (height tag, else levels × 3.66 m, minimum 5 m) */
  function heightOf(t) {
    const h = num(t.height) ?? num(t['building:height']);
    const lv = num(t['building:levels']) ?? num(t.levels);
    const minH = num(t.min_height) ?? (num(t['building:min_level']) !== null ? num(t['building:min_level']) * 3.66 : 0);
    if (h !== null && h > 0) return { h: Math.max(h, 3), src: 'height', levels: lv, minH };
    if (lv !== null && lv > 0) return { h: Math.max(5, lv * 3.66), src: 'levels', levels: lv, minH };
    return { h: 5, src: 'default', levels: null, minH };
  }
  function classifyPOI(t) {
    const a = t.amenity, s = t.shop, hc = t.healthcare, pt = t.public_transport;
    if (t.highway === 'bus_stop') return 'bus';
    if (pt === 'platform' && t.bus !== 'no' && !t.tram && t.train !== 'yes' && t.railway === undefined) return 'bus';
    if (pt === 'stop_position' && t.bus === 'yes') return 'bus';
    if (a === 'school') return 'school';
    if (a === 'kindergarten') return 'kindergarten';
    if (a === 'clinic' || a === 'hospital' || a === 'doctors' || ['clinic', 'hospital', 'doctor', 'centre'].includes(hc)) return 'clinic';
    if (a === 'pharmacy') return 'pharmacy';
    if (s) return 'grocery';
    if (t.leisure === 'park' || t.leisure === 'garden') return 'park';
    return null;
  }
  function zoneReason(t) {
    const l = t.leisure, lu = t.landuse, am = t.amenity, n = t.natural;
    if (['park', 'garden', 'playground', 'dog_park'].includes(l)) return 'Саябақ / жасыл аймақ (OSM)';
    if (['pitch', 'stadium', 'sports_centre', 'track'].includes(l)) return 'Спорт нысаны (OSM)';
    if (['grass', 'recreation_ground', 'village_green', 'forest', 'meadow'].includes(lu)) return 'Жасыл аймақ (OSM)';
    if (lu === 'cemetery' || am === 'grave_yard') return 'Зират (OSM)';
    if (lu === 'religious') return 'Діни нысан аумағы (OSM)';
    if (lu === 'construction') return 'Құрылыс жүріп жатыр (OSM)';
    if (['industrial', 'railway', 'military', 'garages', 'landfill', 'quarry'].includes(lu)) return 'Тұрғын үйге арналмаған аумақ (OSM: ' + lu + ')';
    if (['school', 'kindergarten', 'hospital', 'clinic', 'university', 'college'].includes(am)) return 'Әлеуметтік нысан аумағы (OSM)';
    if (n === 'wetland') return 'Сулы-батпақты жер (OSM)';
    return null;
  }
  const GREEN = (t) => ['park', 'garden', 'playground'].includes(t.leisure) || ['grass', 'recreation_ground', 'village_green', 'forest', 'meadow'].includes(t.landuse) || ['wood', 'scrub', 'grassland'].includes(t.natural);
  const WATER = (t) => t.natural === 'water' || t.waterway === 'riverbank' || t.landuse === 'reservoir' || t.landuse === 'basin' || !!t.water;

  function emptyDataset() {
    return { meta: { osmBase: null, endpoints: [], fetchedAt: null, areas: [] }, buildings: new Map(), roads: new Map(), water: { polys: [], lines: [], river: [] }, green: [], zones: [], resLanduse: [], pois: new Map(), parks: new Map(), seen: new Set() };
  }
  const xyRing = (r) => r.map(Geo.toXY);

  function ingest(D, json, area) {
    if (json.osm3s && json.osm3s.timestamp_osm_base) D.meta.osmBase = json.osm3s.timestamp_osm_base;
    if (json.__endpoint && !D.meta.endpoints.includes(json.__endpoint)) D.meta.endpoints.push(json.__endpoint);
    if (area) D.meta.areas.push(area);
    for (const el of json.elements || []) {
      const t = el.tags || {}, key = el.type[0] + el.id;
      // --- buildings ---
      if (t.building && t.building !== 'no' && (el.geometry || el.members)) {
        if (D.buildings.has(key)) continue;
        let rings;
        if (el.type === 'way') { const l = lineLL(el.geometry)[0]; if (!l || !isClosed(l)) continue; rings = [l]; }
        else { const rr = relationRings(el); if (!rr.outer.length) continue; rings = [rr.outer[0], ...rr.inner]; }
        const xy = rings.map(xyRing), H = heightOf(t);
        const res = RES_TAGS.has(t.building) ? 'tag' : null;
        D.buildings.set(key, {
          id: key, osm: el.type + '/' + el.id, tags: t, kind: t.building, ll: rings, xy, bb: Geo.bbox(xy[0]), c: Geo.centroid(xy[0]), area: Geo.area(xy[0]),
          res, h: H.h, hSrc: H.src, levels: H.levels, minH: H.minH,
          addr: [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(', '), name: name(t)
        });
        continue;
      }
      // --- highways (walk network) ---
      if (el.type === 'way' && t.highway && el.geometry) {
        if (D.roads.has(key)) continue;
        const parts = lineLL(el.geometry); if (!parts.length) continue;
        const ll = parts[0];
        const foot = t.foot, acc = t.access;
        const walk = WALK.has(t.highway) && foot !== 'no' && !(['private', 'no'].includes(acc) && !['yes', 'designated', 'permissive'].includes(foot)) || (['trunk', 'trunk_link'].includes(t.highway) && (foot === 'yes' || !!t.sidewalk && t.sidewalk !== 'no'));
        const nodes = (el.nodes && el.nodes.length === el.geometry.length) ? el.nodes : null;
        D.roads.set(key, { id: key, cls: t.highway, name: name(t), ll, xy: ll.map(Geo.toXY), nodes, walk, bridge: t.bridge && t.bridge !== 'no', width: ROAD_W[t.highway] || 0, sidewalk: t.sidewalk || null, footway: t.footway || null });
        continue;
      }
      // --- areas & water lines ---
      if ((el.geometry || el.members) && !D.seen.has(key)) {
        D.seen.add(key);
        let polys = [], lines = [];
        if (el.type === 'way') { lineLL(el.geometry).forEach((l) => (isClosed(l) ? polys.push([l]) : lines.push(l))); }
        else { const rr = relationRings(el); polys = rr.outer.map((o) => [o]); if (rr.inner.length && polys.length) polys[0].push(...rr.inner); lines = rr.openLines; }
        const pxy = polys.map((p) => p.map(xyRing)), lxy = lines.map(xyRing);
        if (t.waterway && !WATER(t)) {
          const all = lxy.concat(pxy.map((p) => p[0]));
          D.water.lines.push(...all.map((l) => ({ line: l, kind: t.waterway, name: name(t) })));
          if (t.waterway === 'river') D.water.river.push(...all);
          continue;
        }
        if (WATER(t)) {
          pxy.forEach((p) => D.water.polys.push({ poly: p, bb: Geo.bbox(p[0]), name: name(t) }));
          lxy.forEach((l) => D.water.lines.push({ line: l, kind: 'edge', name: name(t) }));
          continue;
        }
        if (GREEN(t)) pxy.forEach((p) => D.green.push({ poly: p, bb: Geo.bbox(p[0]), kind: t.leisure || t.landuse || t.natural, name: name(t) }));
        const zr = zoneReason(t);
        if (zr) pxy.forEach((p) => D.zones.push({ poly: p, bb: Geo.bbox(p[0]), reason: zr }));
        if (t.landuse === 'residential') pxy.forEach((p) => D.resLanduse.push({ poly: p, bb: Geo.bbox(p[0]) }));
        if ((t.leisure === 'park' || t.leisure === 'garden') && pxy.length) {
          const ring = pxy[0][0], pts = [];
          for (let i = 1; i < ring.length; i++) { const a = ring[i - 1], b = ring[i], L = Geo.dist(a, b), n = Math.max(1, Math.ceil(L / 30)); for (let k = 0; k < n; k++) pts.push([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n]); }
          D.parks.set(key, { id: key, name: name(t), poly: pxy[0], area: Geo.area(ring), access: pts, c: Geo.centroid(ring), src: 'polygon' });
        }
        // amenities mapped as areas (schools, clinics…) also become points at their centroid
        const ac = classifyPOI(t);
        if (ac && ac !== 'park' && pxy.length && !D.pois.has(key)) { const c = Geo.centroid(pxy[0][0]); D.pois.set(key, { id: key, osm: el.type + '/' + el.id, cat: ac, name: name(t), ll: Geo.toLL(c), xy: c, tags: t }); }
      }
      // --- amenities (points / centres) ---
      const cat = classifyPOI(t);
      if (cat) {
        const lat = el.lat !== undefined ? el.lat : el.center && el.center.lat, lng = el.lon !== undefined ? el.lon : el.center && el.center.lon;
        if (lat === undefined || lng === undefined || D.pois.has(key)) continue;
        if (cat === 'park') { if (!D.parks.has(key)) D.parks.set(key, { id: key, name: name(t), poly: null, area: null, access: [Geo.toXY([lng, lat])], c: Geo.toXY([lng, lat]), src: 'centre' }); continue; }
        D.pois.set(key, { id: key, osm: el.type + '/' + el.id, cat, name: name(t), ll: [lng, lat], xy: Geo.toXY([lng, lat]), tags: t });
      }
    }
    // bus stops: drop duplicate platform/stop pairs closer than 25 m with the same name
    const bus = [...D.pois.values()].filter((p) => p.cat === 'bus');
    for (let i = 0; i < bus.length; i++) for (let j = i + 1; j < bus.length; j++) {
      if (D.pois.has(bus[i].id) && D.pois.has(bus[j].id) && Geo.dist(bus[i].xy, bus[j].xy) < 25 && (bus[i].name || '') === (bus[j].name || '')) D.pois.delete(bus[j].tags.highway === 'bus_stop' ? bus[i].id : bus[j].id);
    }
    // residential by landuse: building=yes inside landuse=residential
    if (D.resLanduse.length) {
      const g = new Geo.Grid(200); D.resLanduse.forEach((z) => g.insert(z, z.bb));
      for (const b of D.buildings.values()) if (!b.res && (b.kind === 'yes' || b.kind === 'building') && !b.tags.amenity && !b.tags.shop) {
        if (g.query([b.c[0], b.c[1], b.c[0], b.c[1]]).some((z) => Geo.pipPoly(b.c, z.poly))) b.res = 'landuse';
      }
    }
    D.meta.fetchedAt = D.meta.fetchedAt || Date.now();
    return D;
  }

  const CAT = {
    bus: { label: 'Аялдама', long: 'Ең жақын автобус аялдамасы', color: '#1f2937', unnamed: 'Атауы жоқ аялдама' },
    park: { label: 'Саябақ', long: 'Ең жақын саябақ', color: '#4d7c0f', unnamed: 'Атауы жоқ саябақ' },
    school: { label: 'Мектеп', long: 'Ең жақын мектеп', color: '#b45309', unnamed: 'Мектеп (атауы жоқ)' },
    clinic: { label: 'Емхана', long: 'Ең жақын емхана / аурухана', color: '#be185d', unnamed: 'Медициналық нысан (атауы жоқ)' },
    grocery: { label: 'Азық-түлік', long: 'Ең жақын азық-түлік дүкені', color: '#0369a1', unnamed: 'Дүкен (атауы жоқ)' },
    kindergarten: { label: 'Балабақша', long: 'Ең жақын балабақша', color: '#a16207', unnamed: 'Балабақша (атауы жоқ)' },
    pharmacy: { label: 'Дәріхана', long: 'Ең жақын дәріхана', color: '#7e22ce', unnamed: 'Дәріхана (атауы жоқ)' }
  };

  const QOSM = { districtQuery, areaQuery, loadDistrict, loadArea, loadMasts, clearCache, emptyDataset, ingest, heightOf, classifyPOI, CAT, RES_TAGS, num };
  G.QOSM = QOSM;
  if (typeof module !== 'undefined' && module.exports) module.exports = QOSM;
})(typeof window !== 'undefined' ? window : globalThis);
