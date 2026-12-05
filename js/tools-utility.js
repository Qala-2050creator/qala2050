/* Digi Qala — shared citywide utility model for «Су AI» and «Энергия AI».
 * Coverage: the whole urban area of Kyzylorda (both banks of the Syr Darya). Live map: every building footprint and
 * street from the map's OpenMapTiles vector tiles (js/city-data.js); offline: all demo buildings and streets.
 * Newly built objects (proposals, «Үй салу» homes) are added as consumers automatically.
 * The water and electricity NETWORKS are SYNTHETIC demonstrations laid along real streets — not real utility data:
 *  - water: river-intake pump stations on both banks + water towers (k-means of demand) → branched pipe network =
 *    multi-source shortest-path tree over the street graph;
 *  - power: substations (k-means of load) → transformers (one per 350 m cell with buildings) through feeder trees.
 * Each building belongs to exactly one district, one bank, one pipe branch and one transformer, so citywide totals are
 * plain sums without double counting. Shared state Q.S.util. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK;
  const U = Q.U = { d: null, status: 'idle', prog: null };
  const CARS = new Set(['trunk', 'trunk_link', 'primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'residential', 'unclassified', 'living_street', 'service', 'road', 'minor', 'motorway']);
  const DEF = { scope: { level: 'city', district: null, bkey: null },
    water: { pipe: null, failOn: false, hours: 6, leak: 25, nb: 0, lpcd: 160, pop: 0, lpcdCity: 0, save: 10, season: 'summer', growth: 2.0, years: 10, tariff: 125, method: 'drip', perTree: 26, irrSeason: 'summer', under: false, heat: true },
    energy: { fail: null, failOn: false, repair: 3, crew: 25, backup: false, solar: [], sel: null, draft: null, light: { n: 60, w: 100, hours: 11, dim: 30, act: 120, tariff: 32, fromT: true }, night: true, heat: true } };
  U.st = () => {
    let s = Q.S.util; if (!s || typeof s !== 'object') s = Q.S.util = {};
    for (const k of ['water', 'energy', 'scope']) { if (!s[k] || typeof s[k] !== 'object') s[k] = {}; for (const f in DEF[k]) if (s[k][f] === undefined) s[k][f] = JSON.parse(JSON.stringify(DEF[k][f])); }
    if (!s.energy.light || typeof s.energy.light !== 'object') s.energy.light = Object.assign({}, DEF.energy.light);
    for (const f in DEF.energy.light) if (s.energy.light[f] === undefined) s.energy.light[f] = DEF.energy.light[f];
    if (!Array.isArray(s.energy.solar)) s.energy.solar = [];
    return s;
  };
  U.DEF = DEF;

  /* ---------- consumption per building (estimates) ---------- */
  const LM2 = { school: 2, health: 10, commercial: 4, industrial: 3, other: 1.5, house: 0, apartments: 0 };      // water L per m² floor per day (non-residential)
  const KWM2 = { school: 0.02, health: 0.05, commercial: 0.035, industrial: 0.03, other: 0.012, house: 0, apartments: 0 };   // evening peak kW per m² floor
  U.RES = new Set(['house', 'apartments']);
  U.CATS = ['house', 'apartments', 'school', 'health', 'commercial', 'industrial', 'other'];
  U.waterOf = (b, lpcd) => (b.pop * lpcd + (U.RES.has(b.cat) ? 0 : b.area * b.levels * (LM2[b.cat] || 1.5))) / 1000;   // m³/day
  U.kwOf = (b) => b.pop * 0.3 + (U.RES.has(b.cat) ? 0 : b.area * b.levels * (KWM2[b.cat] || 0.012));
  U.kwhOf = (b) => U.kwOf(b) * 24 * (U.RES.has(b.cat) ? 0.45 : 0.5);   // daily energy = peak × 24 h × load factor

  /* ---------- small helpers ---------- */
  const hash = (t) => { let h = 2166136261; for (let i = 0; i < t.length; i++) { h ^= t.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0) / 4294967296; };
  U.hash = hash;
  const grid = (cell) => ({ cell, m: new Map(), add(xy, v) { const k = Math.floor(xy[0] / cell) + ':' + Math.floor(xy[1] / cell); (this.m.get(k) || this.m.set(k, []).get(k)).push(v); },
    near(xy, r) { const R = Math.ceil(r / cell), gx = Math.floor(xy[0] / cell), gy = Math.floor(xy[1] / cell), o = []; for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const a = this.m.get((gx + dx) + ':' + (gy + dy)); if (a) for (const v of a) o.push(v); } return o; },
    box(x0, y0, x1, y1) { const o = []; for (let gx = Math.floor(x0 / cell); gx <= Math.floor(x1 / cell); gx++) for (let gy = Math.floor(y0 / cell); gy <= Math.floor(y1 / cell); gy++) { const a = this.m.get(gx + ':' + gy); if (a) for (const v of a) o.push(v); } return o; } });
  U.grid = grid;
  U.distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const hull = (pts, pad) => { const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p.length ? K.circle(p[0], pad || 60, 10) : []; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], hi = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); } hi.pop(); lo.pop(); const h = lo.concat(hi), c = h.reduce((m, q) => [m[0] + q[0] / h.length, m[1] + q[1] / h.length], [0, 0]); return h.map((q) => { const dx = q[0] - c[0], dy = q[1] - c[1], L = Math.hypot(dx, dy) || 1; return [q[0] + dx / L * (pad || 25), q[1] + dy / L * (pad || 25)]; }); };
  U.hull = hull;
  const kmeans = (pts, k, iters) => {   // pts: [{xy, w}] — deterministic seeding (farthest point, weight-biased)
    if (!pts.length) return [];
    let W = 0, cx = 0, cy = 0; for (const p of pts) { W += p.w; cx += p.xy[0] * p.w; cy += p.xy[1] * p.w; }
    const C = [[cx / (W || 1), cy / (W || 1)]];
    while (C.length < k) { let best = null, bd = -1; for (const p of pts) { let m = Infinity; for (const c of C) m = Math.min(m, Math.hypot(c[0] - p.xy[0], c[1] - p.xy[1])); const dd = m * Math.sqrt(p.w + 1); if (dd > bd) { bd = dd; best = p; } } if (!best) break; C.push(best.xy.slice()); }
    for (let it = 0; it < (iters || 8); it++) {
      const acc = C.map(() => [0, 0, 0]);
      for (const p of pts) { let bi = 0, bd = Infinity; C.forEach((c, i) => { const dd = (c[0] - p.xy[0]) ** 2 + (c[1] - p.xy[1]) ** 2; if (dd < bd) { bd = dd; bi = i; } }); acc[bi][0] += p.xy[0] * p.w; acc[bi][1] += p.xy[1] * p.w; acc[bi][2] += p.w; }
      acc.forEach((a, i) => { if (a[2] > 0) C[i] = [a[0] / a[2], a[1] / a[2]]; });
    }
    return C;
  };

  /* ---------- street graph ---------- */
  function graphFrom(nodes, edges) {   // largest connected component + spatial index
    const adj = nodes.map(() => []); edges.forEach((e, i) => { adj[e.a].push(i); adj[e.b].push(i); });
    const comp = new Int32Array(nodes.length).fill(-1); let best = -1, bestN = 0, k = 0;
    for (let i = 0; i < nodes.length; i++) { if (comp[i] >= 0 || !adj[i].length) continue; let n = 0; const st = [i]; comp[i] = k; while (st.length) { const x = st.pop(); n++; for (const ei of adj[x]) { const e = edges[ei], y = e.a === x ? e.b : e.a; if (comp[y] < 0) { comp[y] = k; st.push(y); } } } if (n > bestN) { bestN = n; best = k; } k++; }
    const map = new Int32Array(nodes.length).fill(-1), N = [], Ed = [];
    nodes.forEach((n, i) => { if (comp[i] === best) { map[i] = N.length; N.push(n); } });
    edges.forEach((e) => { if (map[e.a] >= 0 && map[e.b] >= 0 && map[e.a] !== map[e.b]) Ed.push(Object.assign({}, e, { a: map[e.a], b: map[e.b] })); });
    const A = N.map(() => []); Ed.forEach((e, i) => { A[e.a].push(i); A[e.b].push(i); });
    const gi = grid(150); N.forEach((n, i) => gi.add(n.xy, i));
    return { nodes: N, edges: Ed, adj: A, gi };
  }
  U.snap = (g, xy, maxD) => {   // nearest graph node, widening the search (no building is ever left out)
    for (let r = 150; r <= (maxD || 6000); r *= 2) { let b = -1, bd = Infinity; for (const i of g.gi.near(xy, r)) { const dd = Math.hypot(g.nodes[i].xy[0] - xy[0], g.nodes[i].xy[1] - xy[1]); if (dd < bd) { bd = dd; b = i; } } if (b >= 0 && bd <= r) return { node: b, d: bd }; }
    let b = 0, bd = Infinity; g.nodes.forEach((n, i) => { const dd = Math.hypot(n.xy[0] - xy[0], n.xy[1] - xy[1]); if (dd < bd) { bd = dd; b = i; } }); return { node: b, d: bd };
  };
  function graphFromLines(lines) {   // street segments from vector tiles → a noded street graph (crossings split, long segments subdivided, tile seams stitched, isolated pieces joined)
    const nodes = [], ids = new Map(), edges = [], seen = new Set();
    const nodeXY = (xy) => { const k = Math.round(xy[0] / 2) + ':' + Math.round(xy[1] / 2); let i = ids.get(k); if (i === undefined) { i = nodes.length; ids.set(k, i); nodes.push({ ll: E.toLL(xy[0], xy[1]), xy }); } return i; };
    const segs = []; for (const l of lines) { const a = E.toXY(l.a[0], l.a[1]), b = E.toXY(l.b[0], l.b[1]); if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5) continue; segs.push({ a, b, name: l.name, cls: l.cls, cut: [] }); }
    // crossings and T-junctions: segments are indexed on a 120 m grid and split where they meet
    const C = 120, cells = new Map(); segs.forEach((sg, i) => { const x0 = Math.floor(Math.min(sg.a[0], sg.b[0]) / C), x1 = Math.floor(Math.max(sg.a[0], sg.b[0]) / C), y0 = Math.floor(Math.min(sg.a[1], sg.b[1]) / C), y1 = Math.floor(Math.max(sg.a[1], sg.b[1]) / C); if ((x1 - x0 + 1) * (y1 - y0 + 1) > 2500) return; for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) { const k = x + ':' + y; (cells.get(k) || cells.set(k, []).get(k)).push(i); } });
    const tested = new Set();
    for (const list of cells.values()) for (let p = 0; p < list.length; p++) for (let q = p + 1; q < list.length; q++) {
      const i = list[p], j = list[q], key = i < j ? i * 1e6 + j : j * 1e6 + i; if (tested.has(key)) continue; tested.add(key);
      const A = segs[i], B = segs[j], rx = A.b[0] - A.a[0], ry = A.b[1] - A.a[1], sx = B.b[0] - B.a[0], sy = B.b[1] - B.a[1], den = rx * sy - ry * sx; if (Math.abs(den) < 1e-9) continue;
      const qx = B.a[0] - A.a[0], qy = B.a[1] - A.a[1], t = (qx * sy - qy * sx) / den, u = (qx * ry - qy * rx) / den, la = Math.hypot(rx, ry), lb = Math.hypot(sx, sy), ea = 3 / la, eb = 3 / lb;
      if (t < -ea || t > 1 + ea || u < -eb || u > 1 + eb) continue;
      const tc = Math.max(0, Math.min(1, t)), uc = Math.max(0, Math.min(1, u)), xy = [A.a[0] + rx * tc, A.a[1] + ry * tc];
      if (tc > 1e-6 && tc < 1 - 1e-6) A.cut.push({ t: tc, xy }); if (uc > 1e-6 && uc < 1 - 1e-6) B.cut.push({ t: uc, xy: [B.a[0] + sx * uc, B.a[1] + sy * uc] });
      if ((tc <= 1e-6 || tc >= 1 - 1e-6) && uc > 1e-6 && uc < 1 - 1e-6) B.cut[B.cut.length - 1].xy = tc <= 1e-6 ? A.a : A.b;   // T-junction: snap to the end of the other street
      if ((uc <= 1e-6 || uc >= 1 - 1e-6) && tc > 1e-6 && tc < 1 - 1e-6) A.cut[A.cut.length - 1].xy = uc <= 1e-6 ? B.a : B.b;
    }
    const addE = (a, b, sg) => { if (a === b) return; const k = a < b ? a + '-' + b : b + '-' + a; if (seen.has(k)) return; seen.add(k); edges.push({ a, b, len: Math.hypot(nodes[a].xy[0] - nodes[b].xy[0], nodes[a].xy[1] - nodes[b].xy[1]), name: sg.name, cls: sg.cls }); };
    for (const sg of segs) {
      const pts = [{ t: 0, xy: sg.a }].concat(sg.cut.sort((x, y) => x.t - y.t), [{ t: 1, xy: sg.b }]);
      for (let k = 1; k < pts.length; k++) { const a = pts[k - 1].xy, b = pts[k].xy, L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.ceil(L / 100)); let prev = nodeXY(a); for (let m = 1; m <= n; m++) { const cur = m === n ? nodeXY(b) : nodeXY([a[0] + (b[0] - a[0]) * m / n, a[1] + (b[1] - a[1]) * m / n]); addE(prev, cur, sg); prev = cur; } }
    }
    const deg = new Int32Array(nodes.length); edges.forEach((e) => { deg[e.a]++; deg[e.b]++; });
    const gi = grid(10); nodes.forEach((n, i) => { if (deg[i] === 1) gi.add(n.xy, i); });
    nodes.forEach((n, i) => { if (deg[i] !== 1) return; for (const j of gi.near(n.xy, 4)) if (j > i && Math.hypot(nodes[j].xy[0] - n.xy[0], nodes[j].xy[1] - n.xy[1]) < 4) edges.push({ a: i, b: j, len: 1, name: '', cls: 'minor' }); });
    joinComponents(nodes, edges, 600);
    return graphFrom(nodes, edges);
  }
  // pieces of the street network that the tiles leave disconnected are joined to the main network by the shortest synthetic connector (≤ maxGap m)
  function joinComponents(nodes, edges, maxGap) {
    const N = nodes.length, adj = nodes.map(() => []); edges.forEach((e) => { adj[e.a].push(e.b); adj[e.b].push(e.a); });
    const comp = new Int32Array(N).fill(-1), comps = [];
    for (let i = 0; i < N; i++) { if (comp[i] >= 0 || !adj[i].length) continue; const c = comps.length, m = [i]; comp[i] = c; for (let h = 0; h < m.length; h++) for (const y of adj[m[h]]) if (comp[y] < 0) { comp[y] = c; m.push(y); } comps.push(m); }
    if (comps.length < 2) return;
    comps.sort((a, b) => b.length - a.length);
    const main = grid(200), joined = comps[0].slice(); comps[0].forEach((i) => main.add(nodes[i].xy, i));
    for (let c = 1; c < comps.length; c++) {
      const gap = comps[c].length >= 20 ? maxGap * 5 : maxGap; let best = null, bd = gap;   // whole neighbourhoods may sit kilometres from the rest of the tiles' network
      for (const i of comps[c]) for (const j of main.near(nodes[i].xy, Math.min(gap, 400))) { const d = Math.hypot(nodes[i].xy[0] - nodes[j].xy[0], nodes[i].xy[1] - nodes[j].xy[1]); if (d < bd) { bd = d; best = [i, j]; } }
      if (!best && comps[c].length >= 20) for (let a = 0, sa = Math.ceil(comps[c].length / 60); a < comps[c].length; a += sa) for (let b = 0, sb = Math.ceil(joined.length / 3000); b < joined.length; b += sb) { const i = comps[c][a], j = joined[b], d = Math.hypot(nodes[i].xy[0] - nodes[j].xy[0], nodes[i].xy[1] - nodes[j].xy[1]); if (d < bd) { bd = d; best = [i, j]; } }
      if (!best) continue;
      edges.push({ a: best[0], b: best[1], len: Math.max(1, bd), name: '', cls: 'link', synth: true });
      comps[c].forEach((i) => { main.add(nodes[i].xy, i); joined.push(i); });
    }
  }
  function dijkstraMulti(g, srcs) {
    const N = g.nodes.length, dist = new Float64Array(N).fill(Infinity), pe = new Int32Array(N).fill(-1), root = new Int32Array(N).fill(-1);
    const hk = [], hv = []; const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const k0 = hk[0], v0 = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = lk; hv[i] = lv; } return [k0, v0]; };
    srcs.forEach((s, k) => { if (dist[s] > 0) { dist[s] = 0; root[s] = k; push(0, s); } });
    const done = new Uint8Array(N);
    while (hk.length) { const [dd, n] = pop(); if (done[n]) continue; done[n] = 1; for (const ei of g.adj[n]) { const e = g.edges[ei], m = e.a === n ? e.b : e.a, nd = dd + e.len; if (nd < dist[m]) { dist[m] = nd; pe[m] = ei; root[m] = root[n]; push(nd, m); } } }
    return { dist, pe, root };
  }
  function tree(g, srcs, demand) {   // links used to reach the demand nodes, with downstream loads
    const T = dijkstraMulti(g, srcs), N = g.nodes.length, load = new Float64Array(N), used = new Map(), need = new Uint8Array(N);
    for (const [n, w] of demand) if (T.dist[n] < Infinity) { load[n] += w; need[n] = 1; }
    const order = []; for (let i = 0; i < N; i++) if (T.dist[i] < Infinity) order.push(i); order.sort((a, b) => T.dist[b] - T.dist[a]);
    for (const n of order) { const ei = T.pe[n]; if (ei < 0 || !need[n]) continue; const e = g.edges[ei], p = e.a === n ? e.b : e.a; need[p] = 1; load[p] += load[n]; used.set(n, { child: n, parent: p, edge: ei, load: load[n], root: T.root[n], len: e.len, name: e.name }); }
    const kids = new Map(); for (const [c, x] of used) (kids.get(x.parent) || kids.set(x.parent, []).get(x.parent)).push(c);
    const sub = (n) => { const out = new Set([n]), st = [n]; while (st.length) { const x = st.pop(); for (const c of kids.get(x) || []) if (!out.has(c)) { out.add(c); st.push(c); } } return out; };
    const li = grid(250); for (const l of used.values()) { const a = g.nodes[l.parent].xy, b = g.nodes[l.child].xy; li.add([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], l); }
    return { links: used, sub, root: T.root, dist: T.dist, li };
  }

  /* ---------- sources of data ---------- */
  const fromDemo = (D) => {
    const blds = (D.buildings || []).filter((b) => b.ring && b.ring.length > 3).map((b) => ({ key: String(b.id), ring: b.ring, ringXY: b.ringXY || b.ring.map((q) => E.toXY(q[0], q[1])), xy: b.cxy, area: b.area, h: b.h || 6, levels: b.levels || Math.max(1, Math.round((b.h || 6) / 3.1)),
      cat: b.cat === 'house' ? 'house' : b.cat === 'apartments' ? 'apartments' : b.cat === 'commercial' ? 'commercial' : 'other', name: '', src: 'demo' }));
    for (const f of D.fac || []) { const c = /school|kindergarten|university/.test(f.cat) ? 'school' : /hospital|clinic/.test(f.cat) ? 'health' : null; if (!c) continue; const fxy = f.xy || E.toXY(f.lng, f.lat); let best = null, bd = 220; for (const b of blds) { const dd = Math.hypot(b.xy[0] - fxy[0], b.xy[1] - fxy[1]); if (dd < bd) { bd = dd; best = b; } } if (best) { best.cat = c; best.name = f.name; } }
    const net = G.QRoute.build(D), seen = new Set(), edges = [];
    for (const a of net.arcs) { if (a.connector) continue; const k = Math.min(a.from, a.to) + '-' + Math.max(a.from, a.to); if (seen.has(k)) continue; seen.add(k); edges.push({ a: a.from, b: a.to, len: a.len, name: a.name || '', cls: a.cls }); }
    return { blds, g: graphFrom(net.nodes.map((n) => ({ ll: n.ll, xy: n.xy })), edges), places: [], kind: 'demo', cover: 'city' };
  };
  const fromDistrict = (HD) => {   // fallback when the vector tiles cannot be read: OSM data of the housing district only
    const blds = []; for (const b of HD.buildings.values()) { const ring = b.ll && b.ll[0]; if (!ring || ring.length < 4 || b.area < 12) continue; const cll = G.QGeo.toLL(b.c); blds.push({ key: 'o' + (b.id || b.osm), ring, ringXY: ring.map((q) => E.toXY(q[0], q[1])), xy: E.toXY(cll[0], cll[1]), area: b.area, h: b.h || 5, levels: b.levels || Math.max(1, Math.round((b.h || 5) / 3.1)), cat: b.res ? 'apartments' : (b.kind === 'house' ? 'house' : 'other'), name: b.name || b.addr || '', src: 'osm' }); }
    const lines = []; for (const r of HD.roads.values()) { if (!CARS.has(r.cls) || !r.ll) continue; for (let k = 1; k < r.ll.length; k++) lines.push({ a: r.ll[k - 1], b: r.ll[k], name: r.name || '', cls: r.cls }); }
    return { blds, g: graphFromLines(lines), places: [], kind: 'osm', cover: 'district' };
  };

  /* ---------- new construction from the scenario (proposals, «Үй салу» homes) ---------- */
  const PCAT = { residential: 'apartments', apartment: 'apartments', school: 'school', kindergarten: 'school', university: 'school', hospital: 'health', clinic: 'health', shopping: 'commercial', business: 'commercial', hotel: 'commercial', factory: 'industrial', stadium: 'other', sports: 'other' };
  U.newBlds = () => (Q.S.proposals || []).filter((p) => PCAT[p.type] && !p.future).map((p) => {
    const d = E.derive(p, E.mergeA(Q.S.assumptions), Q.S.unitCosts), ring = E.rectRing(p.lng, p.lat, d.w, d.l, p.rot || 0), xy = E.toXY(p.lng, p.lat);
    return { key: 'p:' + p.id, ring, ringXY: ring.map((q) => E.toXY(q[0], q[1])), xy, area: d.w * d.l, h: d.height || (d.floors || 1) * 3.3, levels: Math.max(1, d.floors || 1), cat: PCAT[p.type], name: p.name || Q.typeName(p.type), src: 'new', popFix: d.pop || 0 };
  });
  const propKey = () => JSON.stringify((Q.S.proposals || []).filter((p) => PCAT[p.type]).map((p) => [p.id, p.type, p.lng, p.lat, p.w, p.l, p.floors, p.rot, p.future]));

  /* ---------- build the citywide model ---------- */
  U.build = (raw) => {
    const d = raw, g = d.g; if (!g.nodes.length || !d.blds.length) return null;
    // river and banks: the side of the Syr Darya with the city centre (origin of the local grid) is the right bank
    const rivers = (Q.D && Q.D.riverXY) || [], lenXY = (l) => l.reduce((t, q, i) => (i ? t + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0);
    d.river = rivers.length ? rivers.reduce((m, l) => (lenXY(l) > lenXY(m) ? l : m), rivers[0]) : null;
    const side = (p) => { if (!d.river) return 1; let bd = Infinity, s = 1; for (let i = 1; i < d.river.length; i++) { const a = d.river[i - 1], b = d.river[i], dd = U.distSeg(p, a, b); if (dd < bd) { bd = dd; s = Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) || 1; } } return s; };
    // with the river centre-line from the tiles (OSM waterways run downstream), the side of the nearest segment decides;
    // at a vertex the summed normals of the segments meeting there decide (correct on both sides of a bend)
    const segs = (raw.riverSegs || []).filter((s) => Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]) > 0.5);
    const sideSegs = (p) => {
      let bd = Infinity, bi = -1, bt = 0;
      for (let i = 0; i < segs.length; i++) { const [a, b] = segs[i], vx = b[0] - a[0], vy = b[1] - a[1], t = Math.max(0, Math.min(1, ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) / (vx * vx + vy * vy))), dd = Math.hypot(a[0] + vx * t - p[0], a[1] + vy * t - p[1]); if (dd < bd) { bd = dd; bi = i; bt = t; } }
      const [a, b] = segs[bi], nrm = (s) => { const L = Math.hypot(s[1][0] - s[0][0], s[1][1] - s[0][1]); return [-(s[1][1] - s[0][1]) / L, (s[1][0] - s[0][0]) / L]; };
      if (bt > 1e-6 && bt < 1 - 1e-6) return Math.sign((b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0])) || 1;
      const v = bt <= 1e-6 ? a : b; let nx = 0, ny = 0; for (const s of segs) if (Math.hypot(s[0][0] - v[0], s[0][1] - v[1]) < 1 || Math.hypot(s[1][0] - v[0], s[1][1] - v[1]) < 1) { const n = nrm(s); nx += n[0]; ny += n[1]; }
      return Math.sign((p[0] - v[0]) * nx + (p[1] - v[1]) * ny) || 1;
    };
    const sideOf = segs.length >= 5 ? sideSegs : side;
    if (segs.length >= 5) d.riverSegs = segs;
    const right = sideOf([0, 0]); d.bankOf = (p) => (sideOf(p) === right ? 'R' : 'L');
    // residents estimated from floor area, calibrated to the city population of the model
    for (const b of d.blds) { b.bank = d.bankOf(b.xy); b.raw = U.RES.has(b.cat) ? Math.min(b.cat === 'house' ? 9 : 1e9, b.area * b.levels * 0.8 / 28) : 0; }
    const rawSum = d.blds.reduce((t, b) => t + b.raw, 0), popTarget = (Q.M && Q.M.pop) || 316800;
    d.calib = rawSum ? Math.max(0.4, Math.min(3, popTarget / rawSum)) : 1;
    for (const b of d.blds) b.pop = b.raw * d.calib;
    d.base = d.blds;
    // districts: OSM neighbourhood names (nearest on the same bank) or, without names, k-means zones per bank
    let seeds = (d.places || []).map((p) => ({ name: p.name, xy: p.xy, bank: d.bankOf(p.xy) }));
    // a bank without any named neighbourhood (or a city with very few names) gets k-means zones instead
    if (seeds.length < 2) seeds = [];
    {
      const named = seeds.slice(), far = (b) => !named.some((x) => x.bank === b.bank && Math.hypot(x.xy[0] - b.xy[0], x.xy[1] - b.xy[1]) < 2500);
      for (const bank of ['R', 'L']) { const pts = d.blds.filter((b) => b.bank === bank && far(b)).map((b) => ({ xy: b.xy, w: b.pop + b.area / 400 })); if (!pts.length) continue; const xs = pts.map((q) => q.xy[0]), ys = pts.map((q) => q.xy[1]), spread = (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) / 6.25e6;   // scattered settlements get their own zones (~2.5 km)
        const k = Math.max(1, Math.min(8, Math.ceil(pts.length / 60), Math.max(Math.round(pts.length / (d.kind === 'demo' ? 160 : 1500)), Math.round(Math.sqrt(spread))))); kmeans(pts, k, 6).forEach((c, i) => seeds.push({ name: null, xy: c, bank, idx: i + 1 })); }
    }
    d.districts = seeds.map((s, i) => ({ id: 'D' + (i + 1), name: s.name, bank: s.bank, idx: s.idx || i + 1, xy: s.xy, blds: [] }));
    const assign = (b) => { let best = null, bd = Infinity; for (const x of d.districts) { const dd = Math.hypot(x.xy[0] - b.xy[0], x.xy[1] - b.xy[1]) + (x.bank === b.bank ? 0 : 1e7); if (dd < bd) { bd = dd; best = x; } } return best; };
    d.blds.forEach((b) => { const x = assign(b); b.dist = x.id; x.blds.push(b); });
    d.districts = d.districts.filter((x) => x.blds.length);
    d.districts.forEach((x) => { x.hull = hull(x.blds.map((b) => b.xy), 40); let cx = 0, cy = 0; x.blds.forEach((b) => { cx += b.xy[0]; cy += b.xy[1]; }); x.c = [cx / x.blds.length, cy / x.blds.length]; });
    d.distById = new Map(d.districts.map((x) => [x.id, x]));
    d.assign = assign;
    d.blds.forEach((b) => { const s = U.snap(g, b.xy); b.node = s.node; b.svc = s.d; });
    // water sources: up to two river-intake pump stations per bank + towers at demand centres
    let wsum = 0; d.blds.forEach((b) => { b.m3 = U.waterOf(b, 160); wsum += b.m3; });
    const pumps = [];
    for (const bank of ['R', 'L']) {
      const bb = d.blds.filter((b) => b.bank === bank); if (!bb.length) continue;
      let cx = 0, cy = 0, w = 0; bb.forEach((b) => { cx += b.xy[0] * (b.m3 + 0.1); cy += b.xy[1] * (b.m3 + 0.1); w += b.m3 + 0.1; }); const c = [cx / w, cy / w];
      const cand = []; g.nodes.forEach((n, i) => { if (!g.adj[i].length || d.bankOf(n.xy) !== bank) return; const dr = d.riverSegs ? Math.min(...d.riverSegs.map((q) => U.distSeg(n.xy, q[0], q[1]))) : d.river ? E.distPtLine(n.xy, d.river) : 0; if (!(d.river || d.riverSegs) || dr < 700) cand.push({ i, dr, dc: Math.hypot(n.xy[0] - c[0], n.xy[1] - c[1]) }); });
      if (!cand.length) { pumps.push({ node: U.snap(g, c).node, bank }); continue; }
      cand.sort((a, b) => a.dc + a.dr - (b.dc + b.dr)); const p1 = cand[0]; pumps.push({ node: p1.i, bank });
      let p2 = null, far = 0; for (const x of cand) { const dd = Math.hypot(g.nodes[x.i].xy[0] - g.nodes[p1.i].xy[0], g.nodes[x.i].xy[1] - g.nodes[p1.i].xy[1]); if (dd > 2500 && x.dc < 6000 && dd > far && bb.length > 300) { far = dd; p2 = x; } }
      if (p2) pumps.push({ node: p2.i, bank });
    }
    const kT = Math.max(2, Math.min(9, Math.round(wsum / 12000) + 2));
    const towers = kmeans(d.blds.map((b) => ({ xy: b.xy, w: b.m3 })), kT, 8).map((c) => ({ node: U.snap(g, c).node, bank: d.bankOf(c) }));
    d.wsrc = pumps.map((p, i) => ({ id: 'P' + (i + 1), kind: 'pump', node: p.node, bank: p.bank })).concat(towers.map((t, i) => ({ id: 'W' + (i + 1), kind: 'tower', node: t.node, bank: t.bank })));
    // power: substations + transformers (one per 350 m cell with buildings)
    let kwsum = 0; d.blds.forEach((b) => { b.kw = U.kwOf(b); kwsum += b.kw; });
    const kS = Math.max(2, Math.min(10, Math.round(kwsum / 25000) + 2));
    d.subs = kmeans(d.blds.map((b) => ({ xy: b.xy, w: b.kw })), kS, 8).map((c, i) => ({ id: 'S' + (i + 1), node: U.snap(g, c).node, bank: d.bankOf(c) }));
    d.subs.forEach((s) => { s.xy = g.nodes[s.node].xy; });
    const cells = new Map(); d.blds.forEach((b) => { const k = Math.floor(b.xy[0] / 350) + ':' + Math.floor(b.xy[1] / 350); (cells.get(k) || cells.set(k, []).get(k)).push(b); });
    const keys = [...cells.keys()].sort((a, b) => { const [ax, ay] = a.split(':').map(Number), [bx, by] = b.split(':').map(Number); return by - ay || ax - bx; });
    d.tf = []; d.tfById = new Map();
    keys.forEach((k) => { const bb = cells.get(k); let cx = 0, cy = 0, w = 0; bb.forEach((b) => { const ww = b.kw + 0.1; cx += b.xy[0] * ww; cy += b.xy[1] * ww; w += ww; }); const n = U.snap(g, [cx / w, cy / w]).node; const t = { id: 'T' + (d.tf.length + 1), node: n, xy: g.nodes[n].xy, kw: 0, blds: bb.slice(), dist: null }; bb.forEach((b) => { b.tf = t.id; t.kw += b.kw; }); d.tf.push(t); d.tfById.set(t.id, t); });
    d.tfi = grid(300); d.tf.forEach((t) => { d.tfi.add(t.xy, t); const cnt = {}; t.blds.forEach((b) => { cnt[b.dist] = (cnt[b.dist] || 0) + 1; }); t.dist = Object.keys(cnt).sort((a, b) => cnt[b] - cnt[a])[0]; });
    const nearestTf = (xy) => { let bt = d.tf[0], bd = Infinity; for (const t of d.tfi.near(xy, 1200).concat(d.tf.slice(0, 1))) { const dd = Math.hypot(t.xy[0] - xy[0], t.xy[1] - xy[1]); if (dd < bd) { bd = dd; bt = t; } } return bt; };
    d.nearestTf = nearestTf;
    d.wsrc.filter((s) => s.kind === 'pump').forEach((s) => { const t = nearestTf(g.nodes[s.node].xy); s.tf = t.id; t.kw += 75; });
    d.power = tree(g, d.subs.map((s) => s.node), d.tf.map((t) => [t.node, t.kw]));
    d.tf.forEach((t) => { t.sub = d.power.root[t.node]; });
    d.blds.sort((a, b) => Math.hypot(a.xy[0], a.xy[1]) - Math.hypot(b.xy[0], b.xy[1]));   // connection order (centre outward)
    d.c = [0, 0];
    return d;
  };
  // new construction becomes consumers (re-run when the proposals change)
  U.refreshNew = () => {
    const d = U.d; if (!d) return; const k = propKey(); if (d._pk === k) return; d._pk = k;
    d.newB = U.newBlds(); const g = d.g;
    d.newB.forEach((b) => { b.bank = d.bankOf(b.xy); b.pop = U.RES.has(b.cat) ? b.popFix : 0; const x = d.assign(b); b.dist = x.id; const s = U.snap(g, b.xy); b.node = s.node; b.svc = s.d; b.kw = U.kwOf(b); b.tf = d.nearestTf(b.xy).id; });
    d.all = d.base.concat(d.newB); d.blds = d.all;
    d.bi = grid(200); d.all.forEach((b) => d.bi.add(b.xy, b));
    d.byKey = new Map(d.all.map((b) => [b.key, b]));
    d.tf.forEach((t) => { t.blds = t.blds.filter((b) => b.src !== 'new'); }); d.newB.forEach((b) => d.tfById.get(b.tf).blds.push(b));
    d._wk = null;
  };
  // water network for the first n buildings (centre outward) and a per-capita use
  U.water = (n, lpcd) => {
    const d = U.d; U.refreshNew(); const N = Math.min(n || d.all.length, d.all.length), key = N + ':' + lpcd + ':' + d._pk; if (d._wk === key) return d.w;
    const con = d.all.slice(0, N), dem = new Map();
    for (const b of con) { b.m3 = U.waterOf(b, lpcd); dem.set(b.node, (dem.get(b.node) || 0) + b.m3); }
    const t = tree(d.g, d.wsrc.map((s) => s.node), [...dem]);
    for (const l of t.links.values()) l.dia = l.load > 20000 ? 800 : l.load > 8000 ? 600 : l.load > 2500 ? 400 : l.load > 900 ? 300 : l.load > 300 ? 200 : l.load > 80 ? 150 : 100;
    const served = d.wsrc.map(() => 0); for (const b of con) { const r = t.root[b.node]; if (r >= 0) served[r] += b.m3; }
    let pi = d.wsrc.findIndex((s) => s.kind === 'pump'); if (pi < 0) pi = 0; d.wsrc.forEach((s, i) => { if (s.kind === 'pump' && served[i] > served[pi]) pi = i; });
    d.pumpIdx = pi; d.pump = d.wsrc[pi].node; d.pumpTf = d.wsrc[pi].tf; d.tower = (d.wsrc.find((s) => s.kind === 'tower') || d.wsrc[0]).node;
    d.w = { con, t, conSet: new Set(con.map((b) => b.key)), demand: con.reduce((s, b) => s + b.m3, 0), served }; d._wk = key; return d.w;
  };

  U.ensure = async () => {
    const live = Q.map && Q.map.kind === 'live' && Q.D && Q.D.mode === 'osm';
    if (U.d && U.d.src === Q.D) return U.d;
    if (!Q.D || !Q.map) return null;
    if (U.loading) return U.loading;
    U.loading = (async () => {
      try {
        let raw = null;
        if (live) {
          U.status = 'loading'; U.prog = [0, 1]; Q.refreshView();
          try {
            const tpl = await G.QCity.tileTemplate(Q.map.map);
            if (tpl) {
              const res = await G.QCity.load(tpl, G.QData.BBOX, (a, b) => { U.prog = [a, b]; const el = document.getElementById('uProg'); if (el) el.textContent = a + ' / ' + b; });
              const p = G.QCity.process(res.raw);
              if (p.blds.length >= 50) raw = { blds: p.blds, g: graphFromLines(p.lines), places: p.places, riverSegs: p.riverSegs, kind: 'osm', cover: 'city', tiles: res.tiles, failed: res.failed };
            }
          } catch (e) { console.warn('city tiles', e); }
          if (!raw) { try { const ok = Q.H && Q.H._t && await Q.H._t.ensureData(); if (ok && Q.H.D) { const r = fromDistrict(Q.H.D); if (r.blds.length >= 20 && r.g.edges.length >= 20) raw = r; } } catch (e) { console.warn('district', e); } }
        }
        if (!raw) raw = fromDemo(Q.D.mode === 'demo' ? Q.D : (Q.demoD || (Q.demoD = G.QData.demo(316800))));
        const d = U.build(raw); if (!d) return null;
        d.src = Q.D; d._pk = null; U.d = d; U.refreshNew(); U.status = 'ok'; return d;
      } catch (e) { console.warn('utility', e); U.status = 'idle'; return null; } finally { U.loading = null; }
    })();
    return U.loading;
  };

  /* ---------- shared simulation: what is powered, what has water ---------- */
  U.powerState = () => {
    const d = U.d, s = U.st().energy; if (!d) return null; U.refreshNew();
    const f = s.failOn && s.fail ? s.fail : null, dead = new Set(); let deadNodes = new Set();
    if (f && f.kind === 'link' && d.power.links.has(f.node)) deadNodes = d.power.sub(f.node);
    const si = f && f.kind === 'sub' ? d.subs.findIndex((x) => x.id === f.id) : -1;
    for (const t of d.tf) if (deadNodes.has(t.node) || (f && f.kind === 'tf' && f.id === t.id) || (si >= 0 && t.sub === si)) dead.add(t.id);
    if (si >= 0) for (const l of d.power.links.values()) if (l.root === si) deadNodes.add(l.child);
    return { dead, deadNodes, pumpOff: !!d.pumpTf && dead.has(d.pumpTf) && !s.backup };
  };
  U.TOWER_M3 = 800;   // demo storage reserved for the primary pump zone (per two towers)
  U.outageHours = () => { const d = U.d, s = U.st().energy; if (!d || !s.failOn || !s.fail) return 0; const f = s.fail, xy = f.kind === 'tf' ? (d.tfById.get(f.id) || {}).xy : f.kind === 'sub' ? (d.subs.find((x) => x.id === f.id) || {}).xy : d.g.nodes[f.node] && d.g.nodes[f.node].xy; if (!xy) return +s.repair; let km = Infinity; for (const x of d.subs) km = Math.min(km, Math.hypot(x.xy[0] - xy[0], x.xy[1] - xy[1]) / 1000); return +s.repair + (f.kind === 'sub' ? 2 : 0) + km / Math.max(5, +s.crew) * 2; };
  U.waterState = () => {
    const d = U.d, s = U.st().water; if (!d) return null; const w = U.water(s.nb || d.all.length, s.lpcd);
    const P = U.powerState(); let aff = new Set(), cause = null;
    if (s.failOn && s.pipe != null && w.t.links.has(s.pipe)) { aff = w.t.sub(s.pipe); cause = 'pipe'; }
    const pumpZone = new Set(); for (const b of w.con) if (w.t.root[b.node] === d.pumpIdx) pumpZone.add(b.node);
    const pumpDem = w.con.filter((b) => pumpZone.has(b.node)).reduce((t, b) => t + b.m3, 0);
    const towerH = pumpDem > 0 ? U.TOWER_M3 * Math.max(1, d.wsrc.filter((x) => x.kind === 'tower').length / 2) / (pumpDem / 24) : Infinity;
    const outH = U.st().energy.failOn ? U.outageHours() : 0;
    let pumpDry = false; if (P && P.pumpOff && outH > towerH) { pumpDry = true; aff = new Set(aff); for (const n of pumpZone) aff.add(n); cause = cause || 'power'; }
    const affB = w.con.filter((b) => aff.has(b.node));
    return { w, aff, affB, cause, towerH, pumpOff: P && P.pumpOff, pumpDry, outH, pumpZone };
  };

  // for every link of a tree: how many items lie downstream and whether they all belong to one district ('*' = mixed)
  U.treeAgg = (t, items) => {
    if (t._agg && t._aggN === items.length) return t._agg;
    const agg = new Map(); for (const it of items) { const a = agg.get(it.node) || agg.set(it.node, { n: 0, dist: it.dist }).get(it.node); a.n++; if (a.dist !== it.dist) a.dist = '*'; }
    // children before parents by tree depth (distances can tie on zero-length edges)
    const depth = new Map(), dep = (n) => { let k = 0, x = n; const path = []; while (t.links.has(x) && !depth.has(x)) { path.push(x); x = t.links.get(x).parent; } k = depth.get(x) || 0; for (let i = path.length - 1; i >= 0; i--) depth.set(path[i], ++k); return depth.get(n) || 0; };
    const order = [...t.links.values()].sort((x, y) => dep(y.child) - dep(x.child));
    for (const l of order) { const c = agg.get(l.child); if (!c) continue; const p = agg.get(l.parent) || agg.set(l.parent, { n: 0, dist: c.dist }).get(l.parent); p.n += c.n; if (p.dist !== c.dist) p.dist = '*'; }
    t._agg = agg; t._aggN = items.length; return agg;
  };
  /* ---------- analysis scope: building · district · city ---------- */
  U.scope = () => U.st().scope;
  U.scoped = (sc) => { const d = U.d; sc = sc || U.scope(); if (!d) return []; U.refreshNew(); if (sc.level === 'building') { const b = d.byKey.get(sc.bkey); return b ? [b] : []; } if (sc.level === 'district') return d.all.filter((b) => b.dist === sc.district); return d.all; };
  U.distName = (x, tr) => (x ? (x.name || ((x.bank === 'R' ? tr('bankR') : tr('bankL')) + ' · ' + x.idx + '-' + tr('zoneW'))) : '—');
  U.bldAt = (xy) => { const d = U.d; if (!d) return null; for (const b of d.bi.near(xy, 200)) if (Math.abs(b.xy[0] - xy[0]) < 300 && Math.abs(b.xy[1] - xy[1]) < 300 && E.pip(xy, b.ringXY)) return b; return null; };
  U.districtAt = (xy) => { const d = U.d; if (!d) return null; let best = null, bd = 600; for (const b of d.bi.near(xy, 600)) { const dd = Math.hypot(b.xy[0] - xy[0], b.xy[1] - xy[1]); if (dd < bd) { bd = dd; best = b; } } return best ? d.distById.get(best.dist) : d.assign({ xy, bank: d.bankOf(xy) }); };
  U.setScope = (level, x) => { const sc = U.scope(); sc.level = level; if (level === 'district') sc.district = x || sc.district || (U.d && U.d.districts[0].id); if (level === 'building') sc.bkey = x || sc.bkey; Q.save(); };
  U.fitScope = () => {
    const d = U.d, sc = U.scope(); if (!d || !Q.map) return;
    if (sc.level === 'building') { const b = d.byKey.get(sc.bkey); if (b) Q.map.flyTo({ center: Q.pad(K.ll(b.xy), 17), zoom: 17, pitch: 55, duration: 1100 }); return; }
    const pts = sc.level === 'district' ? (d.distById.get(sc.district) || { blds: [] }).blds.map((b) => b.xy) : d.all.map((b) => b.xy);
    if (!pts.length) return; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (const p of pts) { x0 = Math.min(x0, p[0]); y0 = Math.min(y0, p[1]); x1 = Math.max(x1, p[0]); y1 = Math.max(y1, p[1]); }
    const span = Math.max(x1 - x0, y1 - y0, 400), z = Math.max(11.4, Math.min(16, 15.6 - Math.log2(span / 900))), c = [(x0 + x1) / 2, (y0 + y1) / 2];
    Q.map.flyTo({ center: Q.pad(K.ll(c), z), zoom: z, pitch: sc.level === 'city' ? 40 : 52, bearing: -15, duration: 1300 });
  };

  /* ---------- viewport (level of detail follows the camera) ---------- */
  U.view = () => {
    const m = Q.map; if (!m) return null; const v = m.getView ? m.getView() : null;
    if (m.kind === 'live' && m.map) { const b = m.map.getBounds(), a = E.toXY(b.getWest(), b.getSouth()), c = E.toXY(b.getEast(), b.getNorth()); return { box: [a[0] - 150, a[1] - 150, c[0] + 150, c[1] + 150], zoom: m.map.getZoom() }; }
    const c = v ? E.toXY(v.center[0], v.center[1]) : [0, 0], mpp = m.mpp ? m.mpp() : 4, el = document.getElementById('map'), W = (el ? el.clientWidth : 1200) * mpp, H = (el ? el.clientHeight : 800) * mpp, k = 1 + ((v && v.pitch) || 0) / 45;
    return { box: [c[0] - W * 0.75 * k, c[1] - H * 0.9 * k, c[0] + W * 0.75 * k, c[1] + H * 0.9 * k], zoom: v ? v.zoom : 14 };
  };
  U.inBox = (xy, box) => xy[0] >= box[0] && xy[0] <= box[2] && xy[1] >= box[1] && xy[1] <= box[3];
  U.bldsInView = (V, cap, prio) => { const d = U.d; if (!d) return []; const out = d.bi.box(V.box[0], V.box[1], V.box[2], V.box[3]).filter((b) => U.inBox(b.xy, V.box)); if (out.length <= cap) return out; const c = [(V.box[0] + V.box[2]) / 2, (V.box[1] + V.box[3]) / 2]; return out.sort((a, b) => (prio ? prio(b) - prio(a) : 0) || Math.hypot(a.xy[0] - c[0], a.xy[1] - c[1]) - Math.hypot(b.xy[0] - c[0], b.xy[1] - c[1])).slice(0, cap); };
  U.linksInView = (t, V, minLoad) => { const out = []; for (const l of t.li.box(V.box[0] - 250, V.box[1] - 250, V.box[2] + 250, V.box[3] + 250)) if (!minLoad || l.load >= minLoad) out.push(l); return out; };
  let mvT = 0; const movers = new Map(); let hooked = null;   // one redraw handler per source text: re-binding a module does not stack handlers
  U.onMove = (fn) => { movers.set(fn.toString(), fn); if (!Q.map || hooked === Q.map) return; hooked = Q.map; Q.map.on('move', () => { clearTimeout(mvT); mvT = setTimeout(() => movers.forEach((f) => { try { f(); } catch (e) { console.warn(e); } }), 220); }); };
  U.heat = (val) => { const d = U.d, cells = new Map(); for (const b of d.all) { const v = val(b); if (!v) continue; const k = Math.floor(b.xy[0] / 150) + ':' + Math.floor(b.xy[1] / 150), c = cells.get(k) || cells.set(k, { x: 0, y: 0, v: 0 }).get(k); c.x += b.xy[0] * v; c.y += b.xy[1] * v; c.v += v; } const arr = [...cells.values()].filter((c) => c.v > 0), mx = Math.max(1e-9, ...arr.map((c) => c.v)); return arr.map((c) => K.pt([c.x / c.v, c.y / c.v], { w: Math.min(1, Math.sqrt(c.v / mx)) })); };
  U.districtFeats = (vals, ramp, selId, label) => { const d = U.d, mx = Math.max(1e-9, ...d.districts.map((x) => vals.get(x.id) || 0)); const f = d.districts.map((x) => K.pg(x.hull, { color: ramp((vals.get(x.id) || 0) / mx), opacity: x.id === selId ? 0.5 : 0.26, outline: x.id === selId ? '#ffffff' : ramp(0.9) })); d.districts.forEach((x) => f.push(K.pt(x.c, { r: 0, label: label(x), lc: x.id === selId ? '#ffffff' : '#cbd5e1', ts: x.id === selId ? 12 : 10 }))); return f; };


  /* ---------- shared UI: analysis level + district picker + breakdowns ---------- */
  const DICT = {
    kk: { lv: 'Талдау деңгейі', lv_building: 'Ғимарат', lv_district: 'Аудан', lv_city: 'Бүкіл қала', bankR: 'Оң жағалау', bankL: 'Сол жағалау', zoneW: 'аймақ', pickHint: 'Картадан ғимаратты немесе ауданды басыңыз', noBld: 'Ғимарат таңдалмаған — картадан басыңыз',
      cover: 'Қамту: {n} ғимарат · {d} аудан · екі жағалау', coverD: 'Қамту: тек демо аудан (қала тайлдары жүктелмеді)', loadingC: 'Қала ғимараттары жүктелуде', calib: 'тұрғындар қала халқына калибрленген (×{k})',
      cat_house: 'Жеке үй', cat_apartments: 'Көппәтерлі үй', cat_school: 'Білім беру', cat_health: 'Денсаулық', cat_commercial: 'Сауда / қызмет', cat_industrial: 'Өнеркәсіп', cat_other: 'Басқа', newB: 'жаңа құрылыс: {n}', src_osm: 'OSM ғимараты', src_demo: 'демо ғимарат', src_new: 'жаңа құрылыс (сценарий)',
      byBank: 'Жағалаулар бойынша', topD: 'Ең көп тұтынатын аудандар', byCat: 'Санат бойынша', area: 'ауданы', floors: 'қабат', residents: 'тұрғын (бағалау)', checkSum: 'Аудандар қосындысы = қала жиыны ✓', est: 'Бағалау' },
    ru: { lv: 'Уровень анализа', lv_building: 'Здание', lv_district: 'Район', lv_city: 'Весь город', bankR: 'Правый берег', bankL: 'Левый берег', zoneW: 'зона', pickHint: 'Нажмите на здание или район на карте', noBld: 'Здание не выбрано — нажмите на карте',
      cover: 'Охват: {n} зданий · {d} районов · оба берега', coverD: 'Охват: только демо-район (тайлы города не загрузились)', loadingC: 'Загрузка зданий города', calib: 'жители откалиброваны по населению города (×{k})',
      cat_house: 'Частный дом', cat_apartments: 'Многоквартирный дом', cat_school: 'Образование', cat_health: 'Здравоохранение', cat_commercial: 'Торговля / услуги', cat_industrial: 'Промышленность', cat_other: 'Прочее', newB: 'новое строительство: {n}', src_osm: 'здание OSM', src_demo: 'демо-здание', src_new: 'новое строительство (сценарий)',
      byBank: 'По берегам', topD: 'Районы с наибольшим потреблением', byCat: 'По категориям', area: 'площадь', floors: 'эт.', residents: 'жителей (оценка)', checkSum: 'Сумма районов = итог по городу ✓', est: 'Оценка' },
    en: { lv: 'Analysis level', lv_building: 'Building', lv_district: 'District', lv_city: 'Whole city', bankR: 'Right bank', bankL: 'Left bank', zoneW: 'zone', pickHint: 'Click a building or a district on the map', noBld: 'No building selected — click one on the map',
      cover: 'Coverage: {n} buildings · {d} districts · both banks', coverD: 'Coverage: demo district only (city tiles did not load)', loadingC: 'Loading city buildings', calib: 'residents calibrated to the city population (×{k})',
      cat_house: 'Private house', cat_apartments: 'Apartment building', cat_school: 'Education', cat_health: 'Health', cat_commercial: 'Retail / services', cat_industrial: 'Industry', cat_other: 'Other', newB: 'new construction: {n}', src_osm: 'OSM building', src_demo: 'demo building', src_new: 'new construction (scenario)',
      byBank: 'By bank', topD: 'Districts with the highest use', byCat: 'By category', area: 'area', floors: 'floors', residents: 'residents (estimate)', checkSum: 'Sum of districts = city total ✓', est: 'Estimate' }
  };
  const tr = K.tr(DICT); U.tr = tr;
  U.dName = (x) => U.distName(x, tr);
  U.scopeBar = () => {
    const d = U.d, sc = U.scope(), esc = Q.esc; if (!d) return '';
    const opts = d.districts.slice().sort((a, b) => (a.bank + U.dName(a)).localeCompare(b.bank + U.dName(b))).map((x) => `<option value="${x.id}"${sc.district === x.id ? ' selected' : ''}>${esc((x.bank === 'R' ? '▲ ' : '▼ ') + U.dName(x))}</option>`).join('');
    return `<section class="xt-card xt-scope"><div class="xt-fld"><span>${esc(tr('lv'))}</span><div class="xt-seg xt-seg3" id="uLv">${['building', 'district', 'city'].map((k) => `<button data-lv="${k}" class="${sc.level === k ? 'on' : ''}" aria-pressed="${sc.level === k}">${esc(tr('lv_' + k))}</button>`).join('')}</div></div>
      ${sc.level === 'district' ? `<select id="uDist" class="xt-sel" aria-label="${esc(tr('lv_district'))}">${opts}</select>` : ''}
      <p class="xt-sm">${esc(tr('pickHint'))} · ${esc(d.cover === 'district' ? tr('coverD') : tr('cover', { n: Q.n(d.base.length), d: d.districts.length }))}</p></section>`;
  };
  U.bindScope = (el, after) => {
    Q.$$('#uLv [data-lv]', el).forEach((b) => b.onclick = () => { const lv = b.dataset.lv; if (lv === 'building' && !U.scope().bkey) { const x = U.d.all[0]; U.setScope('building', x && x.key); } else U.setScope(lv); if (after) after(); Q.refreshView(true); U.fitScope(); });
    const sel = Q.$('#uDist', el); if (sel) sel.onchange = () => { U.setScope("district", sel.value); if (after) after(); Q.refreshView(true); U.fitScope(); };
  };
  // pick on the map: building under the cursor → building level; otherwise the district there
  U.pickScope = (xy) => { const b = U.bldAt(xy); if (b) { U.setScope('building', b.key); return 'building'; } const x = U.districtAt(xy); if (x) { U.setScope('district', x.id); return 'district'; } return null; };
  // HTML blocks for the analysis card
  U.catBars = (list, val, fmt) => { const by = {}; for (const b of list) by[b.cat] = (by[b.cat] || 0) + val(b); const mx = Math.max(1e-9, ...Object.values(by)); return `<div class="xt-hb">${U.CATS.filter((c) => by[c] > 0).map((c) => `<div><span>${Q.esc(tr('cat_' + c))}</span><i><b style="width:${(by[c] / mx * 100).toFixed(1)}%"></b></i><em>${fmt(by[c])}</em></div>`).join('')}</div>`; };
  U.bankRows = (list, val, fmt) => { let r = 0, l = 0; for (const b of list) { if (b.bank === 'R') r += val(b); else l += val(b); } return `<div class="xt-kv"><span>${Q.esc(tr('bankR'))}</span><b>${fmt(r)}</b></div><div class="xt-kv"><span>${Q.esc(tr('bankL'))}</span><b>${fmt(l)}</b></div>`; };
  U.topDistricts = (val, fmt, n) => { const d = U.d, m = new Map(); for (const b of d.all) m.set(b.dist, (m.get(b.dist) || 0) + val(b)); const arr = [...m].sort((a, b) => b[1] - a[1]).slice(0, n || 5), mx = Math.max(1e-9, ...arr.map((x) => x[1])); return `<div class="xt-hb">${arr.map(([id, v]) => `<div data-dsel="${id}" class="xt-hb-a"><span>${Q.esc(U.dName(d.distById.get(id)))}</span><i><b style="width:${(v / mx * 100).toFixed(1)}%"></b></i><em>${fmt(v)}</em></div>`).join('')}</div>`; };
  U.bindTop = (el) => Q.$$('[data-dsel]', el).forEach((n) => n.onclick = () => { U.setScope('district', n.dataset.dsel); Q.refreshView(true); U.fitScope(); });
  U.distSum = (val) => { const d = U.d, m = new Map(); for (const b of d.all) m.set(b.dist, (m.get(b.dist) || 0) + val(b)); return m; };
  U.bldCard = (b, rows) => `<div class="xt-kv"><span>${Q.esc(tr('cat_' + b.cat))}${b.name ? ' · ' + Q.esc(b.name) : ''}</span><b>${Q.esc(U.dName(U.d.distById.get(b.dist)))}</b></div>
    <div class="xt-kv"><span>${Q.esc(tr('area'))}</span><b>${Q.n(b.area)} м² · ${b.levels} ${Q.esc(tr('floors'))} · ${Q.esc(b.bank === 'R' ? tr('bankR') : tr('bankL'))}</b></div>
    <div class="xt-kv"><span>${Q.esc(tr('residents'))}</span><b>${Q.n(b.pop, 0)}</b></div>${rows || ''}<p class="xt-sm">${Q.esc(tr('src_' + (b.src || 'osm')))}</p>`;

  /* ---------- map helpers ---------- */
  U.bldFeat = (b, color, hMul, base) => K.pg(b.ringXY || b.ring.map((q) => E.toXY(q[0], q[1])), { kind: 'ext', color, height: (base || 0) + Math.max(3, b.h * (hMul || 1)), base: base || 0 });
  const lo = Q.layerOn; Q.layerOn = (id) => (id === 'buildings' && U.hideBld ? false : lo(id));
  U.hideBuildings = (on) => { U.hideBld = !!on; if (Q.map) Q.map.setVisible('buildings', Q.layerOn('buildings')); };
  U.fit = (zoom, pitch, bearing) => { if (!U.d || !Q.map) return; U.fitScope(); };
  U.near = (xy, list, getXY, tolPx) => { const mpp = Q.map && Q.map.mpp ? Q.map.mpp() : 2, tol = (tolPx || 18) * mpp; let best = null, bd = tol; for (const x of list) { const p = getXY(x); const dd = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (dd < bd) { bd = dd; best = x; } } return best; };
})(window);
