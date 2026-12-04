/* Digi Qala — Көлік AI congestion-aware routing (pure logic, Node-testable).
 * Network: the app's own road data (D.roads: OSM trunk–tertiary streets, or the offline demo network).
 * Travel time per segment = length ÷ free-flow speed × (1 + α·(V/C)^β), with V/C taken from the app's
 * traffic model for the current scenario and traffic condition (BPR delay function, α = 1, β = 4).
 * One-way streets (OSM oneway / roundabouts) are respected; closed segments are impassable.
 * Every number is a model estimate, not a measurement. */
(function (G) {
  'use strict';
  const E = G.QEngine;
  const SPEED = { trunk: 55, primary: 45, secondary: 38, tertiary: 32 };   // km/h free-flow on urban streets incl. junction delay (assumption)
  const BPR = { a: 1, b: 4 };
  const SNAP_M = 600;            // a point must be within 600 m of a covered street
  const CONGESTED = 0.8;         // V/C at or above this counts as congested (same threshold as the traffic legend)

  /* ---------- network ---------- */
  function speedOf(r) {
    const ms = +r.maxspeed;
    const def = SPEED[r.cls] || SPEED.tertiary;
    return ms > 0 ? Math.min(def + 10, 0.8 * ms) : def;    // posted limit → 80 % as an urban average, capped near the class default
  }
  // segment intersection (for the schematic offline network only; OSM ways share nodes at real junctions)
  function cross(p, p2, q, q2) {
    const r = [p2[0] - p[0], p2[1] - p[1]], s = [q2[0] - q[0], q2[1] - q[1]], d = r[0] * s[1] - r[1] * s[0];
    if (Math.abs(d) < 1e-9) return null;
    const t = ((q[0] - p[0]) * s[1] - (q[1] - p[1]) * s[0]) / d, u = ((q[0] - p[0]) * r[1] - (q[1] - p[1]) * r[0]) / d;
    return t > 1e-6 && t < 1 - 1e-6 && u >= -1e-6 && u <= 1 + 1e-6 ? t : null;
  }
  // extras: proposed roads / bridges [{ id, name, coords:[[lng,lat]…], cls }] — added as two-way links whose ends are
  // joined to the nearest street junction within 1.5 km by short connector links (modelled approach roads).
  function build(D, extras) {
    const demo = D.mode === 'demo';
    const key = demo ? (xy) => Math.round(xy[0] * 2) + ',' + Math.round(xy[1] * 2) : (xy, ll) => ll[0].toFixed(6) + ',' + ll[1].toFixed(6);
    const ids = new Map(), nodes = [], arcs = [];
    const node = (xy, ll) => { const k = key(xy, ll); let i = ids.get(k); if (i === undefined) { i = nodes.length; ids.set(k, i); nodes.push({ xy, ll, out: [], comp: -1 }); } return i; };
    const roads = D.roads.filter((r) => r.xy && r.xy.length > 1);
    // offline demo network: split segments where streets cross, so junctions exist
    const cuts = new Map();
    if (demo) {
      for (let i = 0; i < roads.length; i++) for (let j = i + 1; j < roads.length; j++) {
        const a = roads[i], b = roads[j];
        for (let k = 1; k < a.xy.length; k++) for (let m = 1; m < b.xy.length; m++) {
          if (a.bridge !== b.bridge) continue;
          const t = cross(a.xy[k - 1], a.xy[k], b.xy[m - 1], b.xy[m]); if (t === null) continue;
          const P = [a.xy[k - 1][0] + (a.xy[k][0] - a.xy[k - 1][0]) * t, a.xy[k - 1][1] + (a.xy[k][1] - a.xy[k - 1][1]) * t];
          for (const [rr, kk] of [[a, k], [b, m]]) { const c = cuts.get(rr) || []; c.push({ k: kk, P }); cuts.set(rr, c); }
        }
      }
    }
    let total = 0;
    for (const r of roads) {
      let xy = r.xy.slice(), ll = r.coords.slice();
      const c = cuts.get(r);
      if (c) {   // insert crossing points in order along the polyline
        const outXY = [xy[0]];
        for (let k = 1; k < xy.length; k++) {
          const here = c.filter((x) => x.k === k).sort((p, q) => Math.hypot(p.P[0] - xy[k - 1][0], p.P[1] - xy[k - 1][1]) - Math.hypot(q.P[0] - xy[k - 1][0], q.P[1] - xy[k - 1][1]));
          for (const h of here) outXY.push(h.P);
          outXY.push(xy[k]);
        }
        xy = outXY; ll = xy.map((q) => E.toLL(q[0], q[1]));
      }
      const v = speedOf(r), ow = r.oneway || 0;
      for (let k = 1; k < xy.length; k++) {
        const a = node(xy[k - 1], ll[k - 1]), b = node(xy[k], ll[k]); if (a === b) continue;
        const len = Math.hypot(xy[k][0] - xy[k - 1][0], xy[k][1] - xy[k - 1][1]); if (!(len > 0)) continue;
        total += len;
        const base = { road: r.id, name: r.name || '', cls: r.cls, len, t0: len / (v / 3.6) };
        if (ow !== -1) { const i = arcs.length; arcs.push(Object.assign({ from: a, to: b }, base)); nodes[a].out.push(i); }
        if (ow !== 1) { const i = arcs.length; arcs.push(Object.assign({ from: b, to: a }, base)); nodes[b].out.push(i); }
      }
    }
    // proposed links (bridges / roads from the construction tools)
    // nearest existing nodes (not created by another proposal) whose connector does not cross the river: up to 3 within 600 m, else the nearest within 1.5 km
    const rivers = D.riverXY || [];
    const segX = (p1, p2, p3, p4) => { const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); if (Math.abs(d) < 1e-9) return false; const ta = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d, tb = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d; return ta > 0 && ta < 1 && tb >= 0 && tb <= 1; };
    const wet = (a, b) => rivers.some((l) => { for (let i = 1; i < l.length; i++) if (segX(a, b, l[i - 1], l[i])) return true; return false; });
    const linkTo = (xy) => {
      const c = []; nodes.forEach((n, i) => { if (n.prop || !n.out.length) return; const d = Math.hypot(n.xy[0] - xy[0], n.xy[1] - xy[1]); if (d <= 1500) c.push({ node: i, d }); });
      c.sort((p, q) => p.d - q.d);
      const dry = c.filter((x) => !wet(xy, nodes[x.node].xy));
      const near = dry.filter((x) => x.d <= 600).slice(0, 3);
      return near.length ? near : dry.length ? [dry[0]] : c.length ? [c[0]] : [];
    };
    for (const x of extras || []) {
      const ll = x.coords, xy = ll.map((c) => E.toXY(c[0], c[1])); if (ll.length < 2) continue;
      const ids = xy.map((q, k) => { const i = node(q, ll[k]); nodes[i].prop = true; return i; });
      const v = SPEED[x.cls] || SPEED.primary;
      for (let k = 1; k < ids.length; k++) {
        const len = Math.hypot(xy[k][0] - xy[k - 1][0], xy[k][1] - xy[k - 1][1]); if (!(len > 0)) continue; total += len;
        const base = { road: x.id, name: x.name || '', cls: x.cls || 'primary', len, t0: len / (v / 3.6), proposed: true };
        let i = arcs.length; arcs.push(Object.assign({ from: ids[k - 1], to: ids[k] }, base)); nodes[ids[k - 1]].out.push(i);
        i = arcs.length; arcs.push(Object.assign({ from: ids[k], to: ids[k - 1] }, base)); nodes[ids[k]].out.push(i);
      }
      for (const end of [0, ids.length - 1]) {
        for (const j of linkTo(xy[end])) {
          const len = Math.max(1, j.d), base = { road: x.id + ':link', name: x.name || '', cls: 'tertiary', len, t0: len / (SPEED.tertiary / 3.6), proposed: true, connector: true };
          let i = arcs.length; arcs.push(Object.assign({ from: ids[end], to: j.node }, base)); nodes[ids[end]].out.push(i);
          i = arcs.length; arcs.push(Object.assign({ from: j.node, to: ids[end] }, base)); nodes[j.node].out.push(i);
          if (x['end' + end] === undefined) x['end' + end] = j.node;
        }
      }
    }
    // weakly connected components; the largest (by street length) is the routable coverage
    const adj = nodes.map(() => []); for (const e of arcs) { adj[e.from].push(e.to); adj[e.to].push(e.from); }
    const compLen = []; let c = 0;
    for (let s = 0; s < nodes.length; s++) {
      if (nodes[s].comp >= 0) continue; const st = [s]; nodes[s].comp = c; let L = 0;
      while (st.length) { const n = st.pop(); for (const i of nodes[n].out) L += arcs[i].len; for (const m of adj[n]) if (nodes[m].comp < 0) { nodes[m].comp = c; st.push(m); } }
      compLen.push(L); c++;
    }
    let main = 0; compLen.forEach((L, i) => { if (L > compLen[main]) main = i; });
    // grid index of main-component nodes for snapping
    const cell = 250, grid = new Map();
    nodes.forEach((n, i) => { if (n.comp !== main) return; const k = Math.floor(n.xy[0] / cell) + ':' + Math.floor(n.xy[1] / cell); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(i); });
    const roadsCovered = new Set(arcs.filter((e) => nodes[e.from].comp === main).map((e) => e.road));
    return { nodes, arcs, main, grid, cell, demo, oneway: roads.filter((r) => r.oneway).length,
      coverage: { mainKm: 0, totalKm: 0, share: 0, roads: roadsCovered.size, roadsAll: roads.length } };
  }
  function finishCoverage(net) {
    // arcs on two-way streets are counted twice; report street length once
    const seen = new Set(); let tot = 0, main = 0;
    for (const e of net.arcs) { const k = Math.min(e.from, e.to) + '-' + Math.max(e.from, e.to); if (seen.has(k)) continue; seen.add(k); tot += e.len; if (net.nodes[e.from].comp === net.main) main += e.len; }
    net.coverage.totalKm = tot / 1000; net.coverage.mainKm = main / 1000; net.coverage.share = tot ? main / tot : 0;
    return net;
  }

  /* ---------- snapping ---------- */
  function snap(net, xy) {
    const { grid, cell } = net, gx = Math.floor(xy[0] / cell), gy = Math.floor(xy[1] / cell), R = Math.ceil(SNAP_M / cell) + 1;
    let best = -1, bd = Infinity;
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) {
      const a = grid.get((gx + dx) + ':' + (gy + dy)); if (!a) continue;
      for (const i of a) { const n = net.nodes[i], d = Math.hypot(n.xy[0] - xy[0], n.xy[1] - xy[1]); if (d < bd) { bd = d; best = i; } }
    }
    if (best < 0) net.nodes.forEach((n) => { if (n.comp !== net.main) return; const d = Math.hypot(n.xy[0] - xy[0], n.xy[1] - xy[1]); if (d < bd) bd = d; });   // report the true gap
    return best >= 0 && bd <= SNAP_M ? { node: best, dist: bd } : { node: -1, dist: bd };
  }

  /* ---------- shortest paths ---------- */
  function heap() {
    const k = [], v = [];
    return {
      get size() { return k.length; },
      push(key, val) { k.push(key); v.push(val); let i = k.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (k[p] <= k[i]) break; [k[p], k[i]] = [k[i], k[p]]; [v[p], v[i]] = [v[i], v[p]]; i = p; } },
      pop() { const top = v[0], tk = k[0], lk = k.pop(), lv = v.pop(); if (k.length) { k[0] = lk; v[0] = lv; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < k.length && k[l] < k[m]) m = l; if (r < k.length && k[r] < k[m]) m = r; if (m === i) break; [k[m], k[i]] = [k[i], k[m]]; [v[m], v[i]] = [v[i], v[m]]; i = m; } } return [tk, top]; }
    };
  }
  // cost(arcIndex) → seconds (or metres); Infinity = impassable. Returns predecessor arcs and costs.
  function dijkstra(net, src, cost, dst) {
    const N = net.nodes.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const h = heap(); dist[src] = 0; h.push(0, src);
    while (h.size) {
      const [d, n] = h.pop(); if (done[n]) continue; done[n] = 1; if (n === dst) break;
      for (const i of net.nodes[n].out) { const c = cost(i); if (!(c < Infinity)) continue; const e = net.arcs[i], nd = d + c; if (nd < dist[e.to]) { dist[e.to] = nd; prev[e.to] = i; h.push(nd, e.to); } }
    }
    return { dist, prev };
  }
  function pathArcs(net, tree, dst) { const out = []; let n = dst; while (tree.prev[n] >= 0) { const i = tree.prev[n]; out.push(i); n = net.arcs[i].from; } return out.reverse(); }

  /* ---------- conditions from the app's traffic model ---------- */
  function conditions(segs) {
    const vc = new Map(), closed = new Set();
    for (const s of segs || []) { if (s.closed) closed.add(s.id); else vc.set(s.id, s.vc || 0); }
    return { vc, closed };
  }
  function costs(net, cond) {
    const t = new Float64Array(net.arcs.length), d = new Float64Array(net.arcs.length);
    net.arcs.forEach((e, i) => {
      if (cond.closed.has(e.road)) { t[i] = Infinity; d[i] = Infinity; return; }
      const x = cond.vc.get(e.road) || 0;
      t[i] = e.t0 * (1 + BPR.a * Math.pow(x, BPR.b)); d[i] = e.len;
    });
    return { time: (i) => t[i], dist: (i) => d[i], t, d };
  }
  function summarise(net, arcs, C, cond) {
    let time = 0, len = 0, cong = 0, vcw = 0; const byName = new Map(); const ll = [];
    arcs.forEach((i, k) => {
      const e = net.arcs[i], x = cond.vc.get(e.road) || 0;
      time += C.t[i]; len += e.len; vcw += x * e.len; if (x >= CONGESTED) cong += e.len;
      if (e.name) byName.set(e.name, (byName.get(e.name) || 0) + e.len);
      if (!k) ll.push(net.nodes[e.from].ll); ll.push(net.nodes[e.to].ll);
    });
    const streets = [...byName.entries()].sort((a, b) => b[1] - a[1]).slice(0, 2).map((x) => x[0]);
    return { arcs, time, len, congestedLen: cong, vcAvg: len ? vcw / len : 0, streets, ll, roads: new Set(arcs.map((i) => net.arcs[i].road)) };
  }
  const same = (a, b) => a.arcs.length === b.arcs.length && a.arcs.every((x, i) => x === b.arcs[i]);

  /* ---------- a trip: fastest vs shortest, same traffic conditions ---------- */
  function trip(net, aXY, bXY, segs) {
    const sa = snap(net, aXY), sb = snap(net, bXY);
    if (sa.node < 0 || sb.node < 0) return { ok: false, reason: 'outside', which: sa.node < 0 ? (sb.node < 0 ? 'both' : 'a') : 'b', dist: Math.round(sa.node < 0 ? sa.dist : sb.dist) };
    if (sa.node === sb.node) return { ok: false, reason: 'same' };
    const cond = conditions(segs), C = costs(net, cond);
    const ft = dijkstra(net, sa.node, C.time, sb.node);
    if (!(ft.dist[sb.node] < Infinity)) return { ok: false, reason: 'unreachable', closed: cond.closed.size, snapA: sa, snapB: sb };
    const st = dijkstra(net, sa.node, C.dist, sb.node);
    const fast = summarise(net, pathArcs(net, ft, sb.node), C, cond), short = summarise(net, pathArcs(net, st, sb.node), C, cond);
    const differs = !same(fast, short) && short.time - fast.time > 1;   // > 1 s difference
    return { ok: true, fast, short, differs, saved: differs ? short.time - fast.time : 0, snapA: sa, snapB: sb, closedOnNet: cond.closed.size,
      from: net.nodes[sa.node].ll, to: net.nodes[sb.node].ll };
  }

  /* ---------- demo trip: the pair where congestion changes the recommendation most ---------- */
  function demoTrip(net, segsPeak, segsOff) {
    const ids = []; net.nodes.forEach((n, i) => { if (n.comp === net.main && n.out.length >= 3) ids.push(i); });
    if (ids.length < 10) return null;
    const cp = costs(net, conditions(segsPeak)), co = segsOff ? costs(net, conditions(segsOff)) : null;
    const step = Math.max(1, Math.floor(ids.length / 9)); let best = null;
    for (let s = 0; s < ids.length && s < step * 9; s += step) {
      const src = ids[s], tf = dijkstra(net, src, cp.time), ts = dijkstra(net, src, cp.dist), to = co ? dijkstra(net, src, co.time) : null;
      // time along the shortest-distance tree, under peak conditions
      for (const dst of ids) {
        if (dst === src || !(tf.dist[dst] < Infinity) || !(ts.dist[dst] < Infinity)) continue;
        const d = Math.hypot(net.nodes[dst].xy[0] - net.nodes[src].xy[0], net.nodes[dst].xy[1] - net.nodes[src].xy[1]);
        if (d < 2000 || d > 7000) continue;
        let tShort = 0, n = dst; while (ts.prev[n] >= 0) { const i = ts.prev[n]; tShort += cp.t[i]; n = net.arcs[i].from; }
        const saved = tShort - tf.dist[dst];
        let changed = 0;
        if (to) { let a = dst, b = dst, diff = false; while (a !== src && b !== src) { const ia = tf.prev[a], ib = to.prev[b]; if (ia !== ib) { diff = true; break; } a = net.arcs[ia].from; b = net.arcs[ib].from; } changed = diff ? 1 : 0; }
        const score = saved + changed * 60;      // prefer trips whose route changes between peak and off-peak
        if (saved > 45 && (!best || score > best.score)) best = { score, src, dst, saved, changed: !!changed };
      }
    }
    if (!best) return null;
    return { a: net.nodes[best.src].xy, b: net.nodes[best.dst].xy, aLL: net.nodes[best.src].ll, bLL: net.nodes[best.dst].ll, savedPeak: best.saved, changesOffPeak: best.changed };
  }

  const QRoute = { SPEED, BPR, SNAP_M, CONGESTED, build: (D, extras) => finishCoverage(build(D, extras)), pathArcs, summarise, snap, trip, demoTrip, conditions, costs, dijkstra };
  G.QRoute = QRoute;
  if (typeof module !== 'undefined' && module.exports) module.exports = QRoute;
})(typeof window !== 'undefined' ? window : globalThis);
