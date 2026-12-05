/* Digi Qala — shared utility district for «Су AI» and «Энергия AI».
 * Building footprints and streets are real (OSM district on the live map; demo buildings offline). The water and
 * electricity networks on top of them are SYNTHETIC demonstration networks laid along the streets — not real
 * critical-infrastructure data. Everything is deterministic: the same data gives the same network and numbers.
 *  - Water: a pump station (river intake) and a water tower feed a branched network = shortest-path tree over streets.
 *  - Power: a substation feeds transformers (farthest-point sampling of buildings) through feeder lines along streets.
 *  - Shared state Q.S.util: failures, backup power, solar roofs, lighting settings; the pump is powered by a transformer. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK;
  const U = Q.U = { d: null, status: 'idle' };
  const CARS = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service', 'road']);
  const DEF = { water: { pipe: null, failOn: false, hours: 6, leak: 25, nb: 0, lpcd: 160, pop: 0, lpcdCity: 0, save: 10, season: 'summer', growth: 2.0, years: 10, tariff: 125, method: 'drip', perTree: 26, irrSeason: 'summer', under: false, heat: true },
    energy: { fail: null, failOn: false, repair: 3, crew: 25, backup: false, solar: [], sel: null, draft: null, light: { n: 60, w: 100, hours: 11, dim: 30, act: 120, tariff: 32, fromT: true }, night: true } };
  U.st = () => {
    let s = Q.S.util; if (!s || typeof s !== 'object') s = Q.S.util = {};
    for (const k of ['water', 'energy']) { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; for (const f in DEF[k]) if (s[k][f] === undefined) s[k][f] = JSON.parse(JSON.stringify(DEF[k][f])); }
    if (!s.energy.light || typeof s.energy.light !== 'object') s.energy.light = Object.assign({}, DEF.energy.light);
    for (const f in DEF.energy.light) if (s.energy.light[f] === undefined) s.energy.light[f] = DEF.energy.light[f];
    if (!Array.isArray(s.energy.solar)) s.energy.solar = [];
    return s;
  };
  U.DEF = DEF;

  /* ---------- district: buildings + street graph ---------- */
  const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  const residentsOf = (b) => b.res ? b.area * Math.max(1, b.levels) * 0.8 / 28 : 0;
  function graphFrom(nodes, edges) {
    // keep the largest connected component
    const adj = nodes.map(() => []); edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
    const comp = new Int32Array(nodes.length).fill(-1); let best = -1, bestN = 0, k = 0;
    for (let i = 0; i < nodes.length; i++) { if (comp[i] >= 0 || !adj[i].length) continue; let n = 0; const st = [i]; comp[i] = k; while (st.length) { const x = st.pop(); n++; for (const ei of adj[x]) { const e = edges[ei], y = e.a === x ? e.b : e.a; if (comp[y] < 0) { comp[y] = k; st.push(y); } } } if (n > bestN) { bestN = n; best = k; } k++; }
    const map = new Int32Array(nodes.length).fill(-1), N = [], Ed = [];
    nodes.forEach((n, i) => { if (comp[i] === best) { map[i] = N.length; N.push(n); } });
    edges.forEach((e) => { if (map[e.a] >= 0 && map[e.b] >= 0 && map[e.a] !== map[e.b]) Ed.push(Object.assign({}, e, { a: map[e.a], b: map[e.b] })); });
    const A = N.map(() => []); Ed.forEach((e, i) => { A[e.a].push(i); A[e.b].push(i); });
    const cell = 150, grid = new Map(); N.forEach((n, i) => { const key = Math.floor(n.xy[0] / cell) + ':' + Math.floor(n.xy[1] / cell); (grid.get(key) || grid.set(key, []).get(key)).push(i); });
    return { nodes: N, edges: Ed, adj: A, grid, cell };
  }
  U.snap = (g, xy, maxD) => {
    const R = Math.ceil((maxD || 300) / g.cell), gx = Math.floor(xy[0] / g.cell), gy = Math.floor(xy[1] / g.cell); let b = -1, bd = Infinity;
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const a = g.grid.get((gx + dx) + ':' + (gy + dy)); if (a) for (const i of a) { const d = Math.hypot(g.nodes[i].xy[0] - xy[0], g.nodes[i].xy[1] - xy[1]); if (d < bd) { bd = d; b = i; } } }
    return bd <= (maxD || 300) ? { node: b, d: bd } : { node: -1, d: bd };
  };
  function fromOSM(HD) {
    const C = G.QConfig, bb = C.district.bbox, pad = 0.004, inB = (ll) => ll[0] > bb[0] - pad && ll[0] < bb[2] + pad && ll[1] > bb[1] - pad && ll[1] < bb[3] + pad;
    const blds = [];
    for (const b of HD.buildings.values()) {
      const ring = b.ll && b.ll[0]; if (!ring || ring.length < 4) continue; const cll = G.QGeo.toLL(b.c); if (!inB(cll)) continue;
      if (b.kind === 'construction' || b.area < 25) continue;
      const res = !!b.res || ((b.kind === 'yes' || b.kind === 'house') && b.area < 400 && (b.levels || 1) <= 3);
      blds.push({ id: b.id || b.osm, ring, cll, xy: E.toXY(cll[0], cll[1]), h: b.h || 5, levels: b.levels || Math.max(1, Math.round((b.h || 5) / 3.2)), area: b.area, res, kind: b.kind, name: b.name || b.addr || '' });
    }
    const nodes = [], ids = new Map(), edges = [];
    const node = (key, ll) => { let i = ids.get(key); if (i === undefined) { i = nodes.length; ids.set(key, i); nodes.push({ ll, xy: E.toXY(ll[0], ll[1]) }); } return i; };
    for (const r of HD.roads.values()) {
      if (!CARS.has(r.cls) || !r.ll || r.ll.length < 2 || !r.ll.some(inB)) continue;
      for (let k = 1; k < r.ll.length; k++) { const a = node(r.nodes ? 'n' + r.nodes[k - 1] : r.id + k + 'a', r.ll[k - 1]), b = node(r.nodes ? 'n' + r.nodes[k] : r.id + k + 'b', r.ll[k]); if (a === b) continue; edges.push({ a, b, len: Math.hypot(nodes[a].xy[0] - nodes[b].xy[0], nodes[a].xy[1] - nodes[b].xy[1]), name: r.name || '', cls: r.cls }); }
    }
    return { blds, g: graphFrom(nodes, edges), kind: 'osm', snapD: 220 };
  }
  function fromDemo(D) {
    const all = (D.buildings || []).filter((b) => b.ring && b.ring.length > 3);
    // densest 1.6 km area of demo buildings
    let best = null; for (const b of all) { if (hash(b.id) > 0.25) continue; let n = 0; for (const o of all) if (Math.abs(o.cxy[0] - b.cxy[0]) < 900 && Math.abs(o.cxy[1] - b.cxy[1]) < 900) n++; if (!best || n > best.n) best = { n, c: b.cxy }; }
    const c = best ? best.c : [0, 0];
    const blds = all.filter((b) => Math.hypot(b.cxy[0] - c[0], b.cxy[1] - c[1]) < 1300).slice(0, 420).map((b) => ({ id: b.id, ring: b.ring, cll: E.toLL(b.cxy[0], b.cxy[1]), xy: b.cxy, h: b.h, levels: b.levels || 2, area: b.area, res: b.cat === 'house' || b.cat === 'apartments', kind: b.cat, name: '' }));
    const net = G.QRoute.build(D), seen = new Set(), edges = [];
    for (const a of net.arcs) { if (a.connector) continue; const k = Math.min(a.from, a.to) + '-' + Math.max(a.from, a.to); if (seen.has(k)) continue; seen.add(k); edges.push({ a: a.from, b: a.to, len: a.len, name: a.name || '', cls: a.cls }); }
    const nodes = net.nodes.map((n) => ({ ll: n.ll, xy: n.xy }));
    // keep the street graph near the area (+1.5 km)
    const keep = nodes.map((n) => Math.hypot(n.xy[0] - c[0], n.xy[1] - c[1]) < 2800);
    return { blds, g: graphFrom(nodes, edges.filter((e) => keep[e.a] && keep[e.b])), kind: 'demo', snapD: 900 };
  }

  /* ---------- networks ---------- */
  function dijkstraMulti(g, srcs) {
    const N = g.nodes.length, dist = new Float64Array(N).fill(Infinity), pe = new Int32Array(N).fill(-1), root = new Int32Array(N).fill(-1);
    const hk = [], hv = []; const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const k0 = hk[0], v0 = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = lk; hv[i] = lv; } return [k0, v0]; };
    srcs.forEach((s, k) => { dist[s] = 0; root[s] = k; push(0, s); });
    const done = new Uint8Array(N);
    while (hk.length) { const [d, n] = pop(); if (done[n]) continue; done[n] = 1; for (const ei of g.adj[n]) { const e = g.edges[ei], m = e.a === n ? e.b : e.a, nd = d + e.len; if (nd < dist[m]) { dist[m] = nd; pe[m] = ei; root[m] = root[n]; push(nd, m); } } }
    return { dist, pe, root };
  }
  // tree from sources to the given demand nodes: pipes/feeders = edges used, with downstream loads
  function tree(g, srcs, demand) {
    const T = dijkstraMulti(g, srcs), N = g.nodes.length, load = new Float64Array(N), used = new Map(), parent = new Int32Array(N).fill(-1);
    for (const [n, w] of demand) if (T.dist[n] < Infinity) load[n] += w;
    const order = [...Array(N).keys()].filter((i) => T.dist[i] < Infinity).sort((a, b) => T.dist[b] - T.dist[a]);
    const need = new Uint8Array(N); for (const [n] of demand) need[n] = 1;
    for (const n of order) { const ei = T.pe[n]; if (ei < 0) continue; const e = g.edges[ei], p = e.a === n ? e.b : e.a; parent[n] = p; if (!need[n] && load[n] <= 0) continue; need[p] = 1; load[p] += load[n]; used.set(n, { child: n, parent: p, edge: ei, load: load[n], root: T.root[n], len: e.len, name: e.name }); }
    const kids = new Map(); for (const [c, x] of used) { (kids.get(x.parent) || kids.set(x.parent, []).get(x.parent)).push(c); }
    const sub = (n) => { const out = new Set([n]), st = [n]; while (st.length) { const x = st.pop(); for (const c of kids.get(x) || []) if (!out.has(c)) { out.add(c); st.push(c); } } return out; };
    return { links: used, sub, root: T.root, dist: T.dist, parent };
  }

  U.build = (src) => {
    const d = src, g = d.g; if (!g.nodes.length || !d.blds.length) return null;
    // attach buildings
    d.blds.forEach((b) => { const s = U.snap(g, b.xy, d.snapD); b.node = s.node; b.svc = s.d; b.pop = residentsOf(b); b.kw = b.res ? b.pop * 0.3 : b.area * Math.max(1, b.levels) * 0.025; b.key = String(b.id); });
    d.blds = d.blds.filter((b) => b.node >= 0);
    let cx = 0, cy = 0, W = 0; d.blds.forEach((b) => { const w = b.pop + 1; cx += b.xy[0] * w; cy += b.xy[1] * w; W += w; }); cx /= W; cy /= W; d.c = [cx, cy];
    // order of connection (for «connected buildings» slider): nearest to the centre first
    d.blds.sort((a, b) => Math.hypot(a.xy[0] - cx, a.xy[1] - cy) - Math.hypot(b.xy[0] - cx, b.xy[1] - cy));
    // water sources: pump at the river intake (nearest street node to the Syr Darya) and a tower near the centre
    const rivers = (Q.D && Q.D.riverXY) || []; let pump = -1, pd = Infinity;
    if (rivers.length) { const lenXY = (l) => l.reduce((t, q, i) => (i ? t + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0); const main = rivers.reduce((m, l) => (lenXY(l) > lenXY(m) ? l : m), rivers[0]); g.nodes.forEach((n, i) => { if (!g.adj[i].length) return; const dd = E.distPtLine(n.xy, main); if (dd < pd) { pd = dd; pump = i; } }); }
    if (pump < 0 || pd > 2500) pump = U.snap(g, [cx - 900, cy - 700], 5000).node;
    const tower = U.snap(g, [cx, cy], 3000).node;
    d.pump = pump; d.tower = tower;
    // power: substation on the edge of the area away from the river, transformers by farthest-point sampling
    let far = 0, sb = tower; g.nodes.forEach((n, i) => { const dd = Math.hypot(n.xy[0] - cx, n.xy[1] - cy) + (pump >= 0 ? Math.hypot(n.xy[0] - g.nodes[pump].xy[0], n.xy[1] - g.nodes[pump].xy[1]) * 0.6 : 0); if (dd > far && Math.hypot(n.xy[0] - cx, n.xy[1] - cy) < 1400) { far = dd; sb = i; } });
    d.sub = sb;
    const k = Math.max(4, Math.min(14, Math.round(d.blds.length / 24))), chosen = [d.blds[0]];
    while (chosen.length < k) { let bi = null, bd = -1; for (const b of d.blds) { const m = Math.min(...chosen.map((c) => Math.hypot(c.xy[0] - b.xy[0], c.xy[1] - b.xy[1]))); if (m > bd) { bd = m; bi = b; } } if (!bi || bd < 60) break; chosen.push(bi); }
    const tf = []; const usedN = new Set();
    chosen.forEach((b, i) => { if (usedN.has(b.node)) return; usedN.add(b.node); tf.push({ id: 'T' + (tf.length + 1), node: b.node, xy: g.nodes[b.node].xy, kw: 0, blds: [] }); });
    d.blds.forEach((b) => { let t = tf[0], bd = Infinity; for (const x of tf) { const dd = Math.hypot(x.xy[0] - b.xy[0], x.xy[1] - b.xy[1]); if (dd < bd) { bd = dd; t = x; } } b.tf = t.id; t.blds.push(b); t.kw += b.kw; });
    // the pump station draws power from its nearest transformer
    let pt = tf[0], pb = Infinity; for (const x of tf) { const dd = Math.hypot(x.xy[0] - g.nodes[pump].xy[0], x.xy[1] - g.nodes[pump].xy[1]); if (dd < pb) { pb = dd; pt = x; } }
    d.pumpTf = pt.id; pt.kw += 75;
    d.tf = tf; d.tfById = new Map(tf.map((t) => [t.id, t]));
    d.power = tree(g, [sb], tf.map((t) => [t.node, t.kw]));
    return d;
  };
  // water network for the first n connected buildings and a per-capita consumption
  U.water = (n, lpcd) => {
    const d = U.d; const key = n + ':' + lpcd; if (d._wk === key) return d.w;
    const con = d.blds.slice(0, n), dem = new Map();
    for (const b of con) { const m3 = (b.pop * lpcd + (b.res ? 0 : b.area * Math.max(1, b.levels) * 4)) / 1000; b.m3 = m3; dem.set(b.node, (dem.get(b.node) || 0) + m3); }
    const t = tree(d.g, [d.pump, d.tower], [...dem]);
    for (const l of t.links.values()) l.dia = l.load > 2500 ? 400 : l.load > 900 ? 300 : l.load > 300 ? 200 : l.load > 80 ? 150 : 100;
    d.w = { con, t, conSet: new Set(con.map((b) => b.key)), demand: con.reduce((s, b) => s + b.m3, 0) }; d._wk = key; return d.w;
  };

  U.ensure = async () => {
    if (U.d && U.d.src === Q.D && (U.d.kind !== 'demo' || !(Q.map && Q.map.kind === 'live' && Q.D.mode === 'osm'))) return U.d;
    if (!Q.D || !Q.map) return null;
    if (U.loading) return U.loading;
    U.loading = (async () => {
      try {
        let raw = null;
        if (Q.map.kind === 'live' && Q.D.mode === 'osm' && Q.H && Q.H._t && Q.H._t.ensureData) {
          U.status = 'loading'; Q.refreshView();
          try { const ok = await Q.H._t.ensureData(); if (ok && Q.H.D) raw = fromOSM(Q.H.D); } catch (e) { console.warn('utility data', e); }
          if (raw && (raw.blds.length < 20 || raw.g.edges.length < 20)) raw = null;
        }
        if (!raw) raw = fromDemo(Q.D.mode === 'demo' ? Q.D : (Q.demoD || (Q.demoD = G.QData.demo ? G.QData.demo(316800) : Q.D)));
        const d = U.build(raw); if (!d) return null;
        d.src = Q.D; U.d = d; U.status = 'ok'; return d;
      } catch (e) { console.warn('utility', e); U.status = 'idle'; return null; } finally { U.loading = null; }
    })();
    return U.loading;
  };

  /* ---------- shared simulation: what is powered, what has water ---------- */
  U.powerState = () => {
    const d = U.d, s = U.st().energy; if (!d) return null;
    const failed = s.failOn && s.fail ? s.fail : null;   // {kind:'link', node} | {kind:'tf', id}
    const deadNodes = failed && failed.kind === 'link' && d.power.links.has(failed.node) ? d.power.sub(failed.node) : new Set();
    const dead = new Set(); for (const t of d.tf) if (deadNodes.has(t.node) || (failed && failed.kind === 'tf' && failed.id === t.id)) dead.add(t.id);
    return { dead, deadNodes, pumpOff: dead.has(d.pumpTf) && !U.st().energy.backup };
  };
  U.waterState = () => {
    const d = U.d, s = U.st().water; if (!d) return null; const w = U.water(Math.min(s.nb || d.blds.length, d.blds.length), s.lpcd);
    const P = U.powerState(); let aff = new Set(), cause = null;
    if (s.failOn && s.pipe != null && w.t.links.has(s.pipe)) { aff = w.t.sub(s.pipe); cause = 'pipe'; }
    // pump without power: the tower covers its own zone, the pump zone runs dry once the tower storage is used up
    const pumpZone = new Set(); w.t.root.forEach((r, i) => { if (r === 0 && w.t.dist[i] < Infinity) pumpZone.add(i); });
    const pumpDem = w.con.filter((b) => pumpZone.has(b.node)).reduce((t, b) => t + b.m3, 0);
    const towerH = pumpDem > 0 ? U.TOWER_M3 / (pumpDem / 24) : Infinity;
    const outH = U.st().energy.failOn ? U.outageHours() : 0;
    let pumpDry = false; if (P && P.pumpOff && outH > towerH) { pumpDry = true; for (const n of pumpZone) aff.add(n); cause = cause || 'power'; }
    const affB = w.con.filter((b) => aff.has(b.node));
    return { w, aff, affB, cause, towerH, pumpOff: P && P.pumpOff, pumpDry, outH, pumpZone };
  };
  U.TOWER_M3 = 800;   // demo water tower storage
  U.outageHours = () => { const d = U.d, s = U.st().energy; if (!d || !s.failOn || !s.fail) return 0; const x = s.fail.kind === 'tf' ? d.tfById.get(s.fail.id) : { xy: d.g.nodes[s.fail.node].xy }; const km = x ? Math.hypot(x.xy[0] - d.g.nodes[d.sub].xy[0], x.xy[1] - d.g.nodes[d.sub].xy[1]) / 1000 : 0; return +s.repair + km / Math.max(5, +s.crew) * 2; };

  /* ---------- map helpers ---------- */
  U.bldFeat = (b, color, hMul, base) => K.pg(b.ring.map((q) => E.toXY(q[0], q[1])), { kind: 'ext', color, height: (base || 0) + Math.max(3, b.h * (hMul || 1)), base: base || 0 });
  const lo = Q.layerOn; Q.layerOn = (id) => (id === 'buildings' && U.hideBld ? false : lo(id));
  U.hideBuildings = (on) => { U.hideBld = !!on; if (Q.map) Q.map.setVisible('buildings', Q.layerOn('buildings')); };
  U.fit = (zoom, pitch, bearing) => { const d = U.d; if (!d || !Q.map) return; Q.map.flyTo({ center: Q.pad(E.toLL(d.c[0], d.c[1]), zoom || 15.2), zoom: zoom || 15.2, pitch: pitch === undefined ? 55 : pitch, bearing: bearing === undefined ? -20 : bearing, duration: 1500 }); };
  U.near = (xy, list, getXY, tolPx) => { const mpp = Q.map && Q.map.mpp ? Q.map.mpp() : 2, tol = (tolPx || 18) * mpp; let best = null, bd = tol; for (const x of list) { const p = getXY(x); const d = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (d < bd) { bd = d; best = x; } } return best; };
  U.distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  U.hash = hash;
})(window);
