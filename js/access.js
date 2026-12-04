/* QALA 2050 — accessibility: pedestrian graph from OSM ways, multi-target Dijkstra,
 * nearest amenities (network walk + straight-line reference), green-space share, mapped footpaths. */
(function (G) {
  'use strict';
  const Geo = G.QGeo, C = G.QConfig;

  class Heap {
    constructor() { this.k = []; this.v = []; }
    get size() { return this.k.length; }
    push(key, val) { const k = this.k, v = this.v; let i = k.length; k.push(key); v.push(val); while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= key) break; k[i] = k[p]; v[i] = v[p]; i = p; } k[i] = key; v[i] = val; }
    pop() {
      const k = this.k, v = this.v, topK = k[0], topV = v[0], lk = k.pop(), lv = v.pop(), n = k.length;
      if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && k[c + 1] < k[c]) c++; if (k[c] >= lk) break; k[i] = k[c]; v[i] = v[c]; i = c; } k[i] = lk; v[i] = lv; }
      return [topK, topV];
    }
  }

  /* ---------- graph ---------- */
  function buildGraph(roads) {
    const idx = new Map(), xy = [], adj = [];
    const nodeOf = (key, p) => { let i = idx.get(key); if (i === undefined) { i = xy.length; idx.set(key, i); xy.push(p); adj.push([]); } return i; };
    const segs = [], seg = new Geo.Grid(80);
    let edges = 0;
    for (const r of roads) {
      if (!r.walk) continue;
      let prev = -1;
      for (let k = 0; k < r.xy.length; k++) {
        const p = r.xy[k];
        const key = r.nodes ? 'n' + r.nodes[k] : 'q' + Math.round(p[0] * 2) + ',' + Math.round(p[1] * 2);
        const i = nodeOf(key, p);
        if (prev >= 0 && prev !== i) {
          const L = Geo.dist(xy[prev], p);
          adj[prev].push(i, L); adj[i].push(prev, L); edges++;
          const s = { a: prev, b: i, L, road: r.id }; segs.push(s); seg.insert(s, Geo.bbox([xy[prev], p]));
        }
        prev = i;
      }
    }
    return { xy, adj, segs, seg, nodes: xy.length, edges };
  }
  /* nearest point on the network (within maxD metres) */
  function snap(g, p, maxD) {
    let best = null;
    for (const s of g.seg.query([p[0], p[1], p[0], p[1]], maxD)) {
      const q = Geo.closestOnSeg(p, g.xy[s.a], g.xy[s.b]), d = Geo.dist(p, q);
      if (d <= maxD && (!best || d < best.d)) best = { s, q, d };
    }
    return best;
  }

  /* ---------- amenity targets ---------- */
  function targetsFor(D, cats) {
    const out = [];
    for (const p of D.pois.values()) if (cats.includes(p.cat)) out.push({ cat: p.cat, id: p.id, name: p.name, pts: [p.xy], ll: p.ll, osm: p.osm });
    if (cats.includes('park')) for (const pk of D.parks.values()) out.push({ cat: 'park', id: pk.id, name: pk.name, pts: pk.access, c: pk.c, poly: pk.poly, area: pk.area, src: pk.src });
    return out;
  }

  /* snap every amenity to the network once per dataset version */
  function prepare(D, g, cats) {
    const key = cats.join(',') + '|' + (D.version || 0);
    g = g || {}; g._prep = g._prep || new Map();
    if (g._prep.has(key)) return g._prep.get(key);
    const targets = targetsFor(D, cats), att = new Map(), snapped = [];
    if (g.nodes) for (const t of targets) for (const p of t.pts) {
      const sn = snap(g, p, 150); if (!sn) continue;
      snapped.push({ t, p, sn });
      [sn.s.a, sn.s.b].forEach((i) => { let a = att.get(i); if (!a) att.set(i, a = []); a.push({ t, p, tail: Geo.dist(g.xy[i], sn.q) + sn.d, q: sn.q, conn: sn.d }); });
    }
    const out = { targets, att, snapped };
    if (g.nodes) g._prep.set(key, out);
    return out;
  }

  /* nearest by straight line (reference) */
  function straightNearest(origin, targets, cat) {
    let best = null;
    for (const t of targets) if (t.cat === cat) for (const p of t.pts) { const d = Geo.dist(origin, p); if (!best || d < best.d) best = { t, p, d }; }
    if (best && best.t.poly && Geo.pipPoly(origin, best.t.poly)) best.d = 0;
    return best;
  }

  /* ---------- multi-target Dijkstra from one origin ---------- */
  function nearestAll(D, g, originXY, cats, opt = {}) {
    const limit = opt.limit || C.walkLimit, speed = C.walkSpeed;
    const prep = prepare(D, g, cats), targets = prep.targets;
    const res = {};
    for (const cat of cats) {
      const s = straightNearest(originXY, targets, cat);
      res[cat] = s ? { cat, name: s.t.name, id: s.t.id, straight: s.d, straightPt: s.p, net: null, route: null, method: 'straight', inside: s.d === 0 && !!s.t.poly } : { cat, missing: true };
    }
    const o = g && g.nodes ? snap(g, originXY, 300) : null;
    if (!o) { finish(res, speed); return { items: res, network: false, reason: g && g.nodes ? 'Жол желісінен 300 м-ден алыс' : 'Жаяу жол желісі жүктелмеген' }; }
    const att = prep.att, sameSeg = [];
    for (const x of prep.snapped) if (x.sn.s === o.s) sameSeg.push({ t: x.t, p: x.p, cost: o.d + Geo.dist(o.q, x.sn.q) + x.sn.d, q: x.sn.q, conn: x.sn.d });
    const n = g.nodes, dist = new Float64Array(n).fill(Infinity), prev = new Int32Array(n).fill(-1), done = new Uint8Array(n);
    const h = new Heap();
    const start = (i) => { const d0 = o.d + Geo.dist(o.q, g.xy[i]); if (d0 < dist[i]) { dist[i] = d0; h.push(d0, i); } };
    start(o.s.a); start(o.s.b);
    const best = {}; cats.forEach((c) => (best[c] = null));
    for (const x of sameSeg) if (!best[x.t.cat] || x.cost < best[x.t.cat].cost) best[x.t.cat] = { cost: x.cost, t: x.t, p: x.p, node: -1, q: x.q, conn: x.conn };
    const final = new Set();
    while (h.size) {
      const [d, u] = h.pop();
      if (done[u]) continue; done[u] = 1;
      if (d > limit) break;
      for (const c of cats) if (!final.has(c) && best[c] && d > best[c].cost) final.add(c);
      if (final.size === cats.length) break;
      const a = att.get(u);
      if (a) for (const x of a) { const cost = d + x.tail; const b = best[x.t.cat]; if (!b || cost < b.cost) best[x.t.cat] = { cost, t: x.t, p: x.p, node: u, q: x.q, conn: x.conn }; }
      const ad = g.adj[u];
      for (let k = 0; k < ad.length; k += 2) { const v = ad[k], nd = d + ad[k + 1]; if (nd < dist[v]) { dist[v] = nd; prev[v] = u; h.push(nd, v); } }
    }
    for (const c of cats) {
      const b = best[c]; if (!b || b.cost > limit) continue;
      const path = []; let u = b.node; while (u >= 0) { path.push(g.xy[u]); u = prev[u]; }
      path.reverse();
      const line = [originXY, o.q].concat(path, [b.q, b.p]);
      const r = res[c];
      Object.assign(r, { name: b.t.name, id: b.t.id, net: b.cost, route: line.map(Geo.toLL), method: 'network', connector: Math.round(o.d + b.conn), target: Geo.toLL(b.p) });
      r.straight = Geo.dist(originXY, b.p);
    }
    finish(res, speed);
    return { items: res, network: true, snapD: o.d };
  }
  function finish(res, speed) {
    for (const r of Object.values(res)) {
      if (r.missing) continue;
      if (r.method === 'straight' && r.straightPt) r.target = Geo.toLL(r.straightPt);
      const m = r.method === 'network' ? r.net : r.straight;
      r.metres = roundDist(m);
      r.minutes = Math.max(1, Math.ceil(m / speed));
      if (r.inside) { r.metres = 0; r.minutes = 0; }
    }
  }
  const roundDist = (m) => m < 100 ? Math.round(m / 5) * 5 : m < 1000 ? Math.round(m / 10) * 10 : Math.round(m / 50) * 50;

  /* ---------- 15-minute walkshed: network reachable from the origin, and amenities inside it ---------- */
  function walkshed(D, g, originXY, cats, minutes = 15) {
    const speed = C.walkSpeed, limit = minutes * speed;
    const empty = { network: false, minutes, counts: {}, bands: [[], [], []] };
    const o = g && g.nodes ? snap(g, originXY, 300) : null; if (!o) return empty;
    const n = g.nodes, dist = new Float64Array(n).fill(Infinity), done = new Uint8Array(n), h = new Heap();
    const start = (i) => { const d0 = o.d + Geo.dist(o.q, g.xy[i]); if (d0 < dist[i]) { dist[i] = d0; h.push(d0, i); } };
    start(o.s.a); start(o.s.b);
    while (h.size) {
      const [d, u] = h.pop(); if (done[u]) continue; done[u] = 1; if (d > limit) break;
      const ad = g.adj[u];
      for (let k = 0; k < ad.length; k += 2) { const v = ad[k], nd = d + ad[k + 1]; if (nd < dist[v]) { dist[v] = nd; h.push(nd, v); } }
    }
    // network edges in 5 / 10 / 15 minute bands
    const bands = [[], [], []], cut = [limit / 3, 2 * limit / 3, limit];
    for (const s of g.segs) {
      const da = dist[s.a], db = dist[s.b], m = Math.min(da, db), M = Math.max(da, db);
      if (m > limit) continue;
      const a = g.xy[s.a], b = g.xy[s.b];
      let p = a, q = b;
      if (M > limit) { const near = da <= db ? a : b, far = da <= db ? b : a, t = Math.max(0, Math.min(1, (limit - m) / s.L)); p = near; q = [near[0] + (far[0] - near[0]) * t, near[1] + (far[1] - near[1]) * t]; }
      const mid = (m + Math.min(M, limit)) / 2;
      bands[mid <= cut[0] ? 0 : mid <= cut[1] ? 1 : 2].push([Geo.toLL(p), Geo.toLL(q)]);
    }
    // amenities reachable within the limit
    const prep = prepare(D, g, cats), seen = {}, counts = {};
    cats.forEach((c) => { seen[c] = new Set(); counts[c] = 0; });
    for (const x of prep.snapped) {
      const c = x.t.cat; if (seen[c].has(x.t.id)) continue;
      const cost = Math.min(dist[x.sn.s.a] + Geo.dist(g.xy[x.sn.s.a], x.sn.q), dist[x.sn.s.b] + Geo.dist(g.xy[x.sn.s.b], x.sn.q)) + x.sn.d;
      if (cost <= limit) { seen[c].add(x.t.id); counts[c]++; }
    }
    return { network: true, minutes, counts, bands };
  }

  /* accessibility score 0–100 from walking minutes vs planning benchmarks (model) */
  const CORE = ['bus', 'park', 'school', 'clinic', 'grocery'];   // services scored for a plot or proposed home
  const BENCH = { bus: 5, park: 10, grocery: 10, school: 15, clinic: 20, kindergarten: 10, pharmacy: 10 };   // walking minutes, QALA 2050 planning benchmarks
  const fmtDist = (m) => m >= 1000 ? (Math.round(m / 100) / 10).toFixed(1).replace('.', ',') + ' км' : Math.round(m) + ' м';
  const fmtMin = (n) => n + ' мин';
  const SCORE_W = { bus: 0.25, park: 0.2, school: 0.2, clinic: 0.15, grocery: 0.2 };
  function score(items, bench) {
    let s = 0, w = 0;
    for (const [c, wt] of Object.entries(SCORE_W)) {
      const r = items[c]; w += wt;
      if (!r || r.missing) continue;
      const b = bench[c], m = r.minutes;
      s += wt * (m <= b ? 100 : Math.max(0, 100 * (1 - (m - b) / (2 * b))));
    }
    return Math.round(s / w);
  }

  /* ---------- green share & mapped footpaths within radius ---------- */
  function greenShare(D, c, radius = 500) {
    if (!D.green.length) return { share: null, radius };
    const g = new Geo.Grid(250); D.green.forEach((z) => { if (Geo.bboxHit(z.bb, [c[0] - radius, c[1] - radius, c[0] + radius, c[1] + radius])) g.insert(z, z.bb); });
    const step = 20; let tot = 0, hit = 0; const kinds = new Map();
    for (let x = -radius; x <= radius; x += step) for (let y = -radius; y <= radius; y += step) {
      if (x * x + y * y > radius * radius) continue; tot++;
      const p = [c[0] + x, c[1] + y];
      const z = g.query([p[0], p[1], p[0], p[1]]).find((zz) => Geo.pipPoly(p, zz.poly));
      if (z) { hit++; kinds.set(z.kind, (kinds.get(z.kind) || 0) + 1); }
    }
    const areaHa = hit * step * step / 1e4;
    return { share: tot ? hit / tot : 0, areaHa: Math.round(areaHa * 10) / 10, radius, kinds: [...kinds.keys()] };
  }
  function footpaths(D, c, radius = 500) {
    let foot = 0, sidewalkTagged = 0;
    for (const r of D.roads.values()) {
      if (!Geo.bboxHit(Geo.bbox(r.xy), [c[0] - radius, c[1] - radius, c[0] + radius, c[1] + radius])) continue;
      for (let i = 1; i < r.xy.length; i++) {
        const a = r.xy[i - 1], b = r.xy[i], m = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
        if (Geo.dist(m, c) > radius) continue;
        const L = Geo.dist(a, b);
        if (['footway', 'pedestrian', 'path', 'steps', 'living_street'].includes(r.cls)) foot += L;
        else if (r.sidewalk && !['no', 'none'].includes(r.sidewalk)) sidewalkTagged += L;
      }
    }
    return { footKm: Math.round(foot / 100) / 10, sidewalkKm: Math.round(sidewalkTagged / 100) / 10, radius };
  }

  const QAccess = { buildGraph, snap, nearestAll, walkshed, score, SCORE_W, CORE, BENCH, fmtDist, fmtMin, greenShare, footpaths, roundDist, Heap };
  G.QAccess = QAccess;
  if (typeof module !== 'undefined' && module.exports) module.exports = QAccess;
})(typeof window !== 'undefined' ? window : globalThis);
