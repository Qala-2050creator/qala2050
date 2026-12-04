/* QALA 2050 — «Модельдік телім»: modelled land plots for the competition demo.
 * There is no open, verified land-status layer for Kyzylorda in this app, so plot status is MODELLED:
 * each plot carries an explicit status ('vacant' | 'occupied' | 'unavailable') written by this generator,
 * derived from OpenStreetMap context. Empty map space alone never makes a plot vacant: a plot must pass all
 * rules below AND be explicitly marked vacant here. Real use requires the state land cadastre. */
(function (G) {
  'use strict';
  const Geo = G.QGeo, C = G.QConfig;
  const PLOT_W = 60, PLOT_H = 44, GAP = 4, SETBACK = 5;
  const MAX_GREEN = 18, MAX_RED_OCC = 26, MAX_RED_UNAV = 12, INFILL_M = 120, GROUP_M = 650, MIN_GREEN = 10;
  const SERV = { bus: 0.25, park: 0.2, school: 0.2, clinic: 0.15, grocery: 0.2 }, BENCH = { bus: 5, park: 10, school: 15, clinic: 20, grocery: 10 };
  const RULES_VERSION = 'plots-v2';

  /* dominant street direction (mod 90°) from motor-road segments in the district */
  function dominantAngle(roads, box) {
    const bins = new Float64Array(90);
    for (const r of roads) {
      if (!r.width || r.width < 4) continue;
      for (let i = 1; i < r.xy.length; i++) {
        const a = r.xy[i - 1], b = r.xy[i];
        if (!Geo.bboxHit(Geo.bbox([a, b]), box)) continue;
        const L = Geo.dist(a, b); if (L < 5) continue;
        let deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI; deg = ((deg % 90) + 90) % 90;
        bins[Math.floor(deg) % 90] += L;
      }
    }
    let best = 0, bv = -1;
    for (let d = 0; d < 90; d++) { let s = 0; for (let k = -3; k <= 3; k++) s += bins[(d + k + 90) % 90] * (4 - Math.abs(k)); if (s > bv) { bv = s; best = d; } }
    return bv > 0 ? best * Math.PI / 180 : 0;
  }

  function generate(D) {
    const db = C.district.bbox, sw = Geo.toXY([db[0], db[1]]), ne = Geo.toXY([db[2], db[3]]);
    const box = [sw[0], sw[1], ne[0], ne[1]];
    const roads = [...D.roads.values()];
    const theta = dominantAngle(roads, box);
    const cs = Math.cos(theta), sn = Math.sin(theta);
    const toUV = (p) => [p[0] * cs + p[1] * sn, -p[0] * sn + p[1] * cs];
    const fromUV = (q) => [q[0] * cs - q[1] * sn, q[0] * sn + q[1] * cs];
    const corners = [[box[0], box[1]], [box[2], box[1]], [box[2], box[3]], [box[0], box[3]]].map(toUV);
    const ub = Geo.bbox(corners);
    // indexes
    const bIdx = new Geo.Grid(100); for (const b of D.buildings.values()) bIdx.insert(b, b.bb);
    const rIdx = new Geo.Grid(100); for (const r of roads) if (r.width) for (let i = 1; i < r.xy.length; i++) { const s = { a: r.xy[i - 1], b: r.xy[i], w: r.width }; rIdx.insert(s, Geo.bbox([s.a, s.b])); }
    const wIdx = new Geo.Grid(150); D.water.lines.forEach((w) => { for (let i = 1; i < w.line.length; i++) { const s = { a: w.line[i - 1], b: w.line[i] }; wIdx.insert(s, Geo.bbox([s.a, s.b])); } });
    D.water.polys.forEach((w) => { const r = w.poly[0]; for (let i = 1; i < r.length; i++) { const s = { a: r[i - 1], b: r[i] }; wIdx.insert(s, Geo.bbox([s.a, s.b])); } });
    const zIdx = new Geo.Grid(150); D.zones.forEach((z) => zIdx.insert(z, z.bb));
    const riverSegs = []; D.water.river.forEach((l) => { for (let i = 1; i < l.length; i++) riverSegs.push([l[i - 1], l[i]]); });
    const center = Geo.toXY(C.district.focus);

    const cells = [];
    for (let u = ub[0]; u + PLOT_W <= ub[2]; u += PLOT_W) for (let v = ub[1]; v + PLOT_H <= ub[3]; v += PLOT_H) {
      const cUV = [u + PLOT_W / 2, v + PLOT_H / 2], c = fromUV(cUV);
      if (c[0] < box[0] || c[0] > box[2] || c[1] < box[1] || c[1] > box[3]) continue;
      const ring = Geo.rect(c, PLOT_W - GAP, PLOT_H - GAP, theta);
      const rb = Geo.bbox(ring);
      // water: inside a water polygon, touching a water line, or in the river channel
      if (D.water.polys.some((w) => Geo.bboxHit(w.bb, rb) && Geo.pipPoly(c, w.poly))) continue;
      if (wIdx.query(rb, 6).some((s) => Geo.ringLineDist(ring, [s.a, s.b]) < 6)) continue;
      const dRiver = riverSegs.length ? Math.min(...riverSegs.map(([a, b]) => Geo.segDist(c, a, b))) : Infinity;
      if (dRiver < 110) continue;
      // roads are never plots
      if (rIdx.query(rb, 14).some((s) => Geo.ringLineDist(ring, [s.a, s.b]) < s.w / 2 + 1.5)) continue;
      // context: only where the city is (buildings or streets nearby)
      const nearB = bIdx.query(rb, 200).length, nearR = rIdx.query(rb, 60).length;
      if (!nearB && !nearR) continue;
      let status = 'vacant', reason = 'Модельдік мәртебе: бос телім (OSM-да ғимарат, жол, су, жасыл аймақ жоқ)';
      const hitB = bIdx.query(rb, 3).filter((b) => Geo.ringDist(ring, b.xy[0]) < 3);
      if (hitB.length) { status = 'occupied'; reason = 'Бос емес: OSM бойынша телімде ' + hitB.length + ' ғимарат бар'; }
      else {
        const z = zIdx.query(rb).find((zz) => Geo.ringsIntersect(ring, zz.poly[0]));
        if (z) { status = 'unavailable'; reason = z.reason; }
        else if (dRiver < 250) { status = 'unavailable'; reason = 'Өзен жағасы: су қорғау аймағы (модельдік шектеу, арнадан 250 м)'; }
      }
      cells.push({ ring, c, uv: cUV, status, reason, dFocus: Geo.dist(c, center), infill: bIdx.query(rb, INFILL_M).length > 0 });
    }
    // keep a readable planning area: the vacant plots nearest the district focus, plus red plots around them
    // Choose a coherent group of vacant plots: infill gaps next to mapped homes, ranked by straight-line access to
    // daily services (bus, park, school, clinic, grocery). The anchor is the best-served gap; the group is taken around it.
    const amen = [...D.pois.values()].filter((p) => SERV[p.cat]).map((p) => ({ cat: p.cat, xy: p.xy })).concat([...D.parks.values()].map((p) => ({ cat: 'park', xy: p.c })));
    const proxy = (c) => { let s = 0; for (const [cat, w] of Object.entries(SERV)) { let d = Infinity; for (const a of amen) if (a.cat === cat) { const v = Geo.dist(c, a.xy); if (v < d) d = v; } const m = d * 1.3 / C.walkSpeed, b = BENCH[cat]; s += w * (m <= b ? 1 : Math.max(0, 1 - (m - b) / (2 * b))); } return s; };
    let cand = cells.filter((x) => x.status === 'vacant' && x.infill);
    if (cand.length < 6) cand = cells.filter((x) => x.status === 'vacant');
    cand.forEach((x) => { x.proxy = amen.length ? proxy(x.c) : 1 - x.dFocus / 1e5; });
    cand.sort((a, b) => b.proxy - a.proxy || a.dFocus - b.dFocus);
    const anchor = cand[0] ? cand[0].c : center;
    cells.forEach((x) => { x.dFocus = Geo.dist(x.c, anchor); });
    let vac = [];
    for (const r of [GROUP_M, 900, 1200, 1600]) { vac = cand.filter((x) => x.dFocus <= r); if (vac.length >= MIN_GREEN) break; }
    vac = vac.sort((a, b) => b.proxy - a.proxy || a.dFocus - b.dFocus).slice(0, MAX_GREEN);
    const near = (x, m) => vac.some((g) => Geo.dist(g.c, x.c) < m);
    const occ = cells.filter((x) => x.status === 'occupied' && near(x, 160)).sort((a, b) => a.dFocus - b.dFocus).slice(0, MAX_RED_OCC);
    const una = cells.filter((x) => x.status === 'unavailable' && near(x, 260)).sort((a, b) => a.dFocus - b.dFocus).slice(0, MAX_RED_UNAV);
    const chosen = vac.concat(occ, una).sort((a, b) => (b.uv[1] - a.uv[1]) || (a.uv[0] - b.uv[0]));
    const plots = chosen.map((x, i) => ({
      id: 'Т-' + String(i + 1).padStart(2, '0'), status: x.status, reason: x.reason,
      xy: x.ring, ll: Geo.close(x.ring).map(Geo.toLL), c: x.c, cll: Geo.toLL(x.c), area: Math.round(Geo.area(x.ring)), theta,
      source: 'Модельдік телім · QALA 2050 (' + RULES_VERSION + ')'
    }));
    const cll = vac.length ? Geo.toLL(Geo.centroid(vac.map((x) => x.c))) : C.district.focus;
    return { plots, theta, center: cll, stats: { cells: cells.length, vacant: cells.filter((x) => x.status === 'vacant').length, occupied: cells.filter((x) => x.status === 'occupied').length, unavailable: cells.filter((x) => x.status === 'unavailable').length }, rules: RULES_VERSION, osmBase: D.meta.osmBase };
  }

  /* largest centred rectangle of the requested proportions inside the plot (with setback) */
  function fitFootprint(plotXY, floors) {
    const ring = Geo.open(plotXY);
    // orientation: longest edge
    let ang = 0, Lmax = 0;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Geo.dist(a, b); if (L > Lmax) { Lmax = L; ang = Math.atan2(b[1] - a[1], b[0] - a[0]); } }
    const c = Geo.centroid(ring);
    const cs = Math.cos(-ang), sn = Math.sin(-ang);
    const loc = ring.map((p) => [(p[0] - c[0]) * cs - (p[1] - c[1]) * sn, (p[0] - c[0]) * sn + (p[1] - c[1]) * cs]);
    const lb = Geo.bbox(loc);
    let L = Math.min(lb[2] - lb[0] - 2 * SETBACK, floors >= 4 ? 48 : 30), W = Math.min(lb[3] - lb[1] - 2 * SETBACK, floors >= 4 ? 16 : 13);
    for (let k = 0; k < 40 && L > 6 && W > 6; k++) {
      const fp = Geo.rect(c, L, W, ang);
      if (Geo.fitsInside(fp, ring, SETBACK)) return { xy: fp, L: Math.round(L * 10) / 10, W: Math.round(W * 10) / 10, area: Math.round(L * W), ang };
      L *= 0.95; W *= 0.97;
    }
    return null;
  }

  /* validation at the moment of placement: status, geometry, existing buildings, previous proposals */
  function validatePlacement(plot, floors, ctx) {
    const errs = [];
    if (!plot) return { ok: false, errs: ['Телім таңдалмаған'] };
    if (plot.status !== 'vacant') errs.push('Телім бос емес немесе қолжетімсіз (' + plot.reason + ')');
    if (ctx.proposals.some((p) => p.plotId === plot.id)) errs.push('Бұл телімде жобаланған үй бар');
    if (!Geo.isSimple(plot.xy)) errs.push('Телім геометриясы жарамсыз');
    if (Geo.area(plot.xy) < 400) errs.push('Телім тым шағын');
    if (!(floors >= 1 && floors <= 25)) errs.push('Қабат саны 1–25 аралығында болуы керек');
    if (ctx.D) for (const b of ctx.D.buildings.values()) if (Geo.bboxHit(b.bb, Geo.bbox(plot.xy), 3) && Geo.ringDist(plot.xy, b.xy[0]) < 3) { errs.push('Телімде OSM ғимараты табылды'); break; }
    const fp = errs.length ? null : fitFootprint(plot.xy, floors);
    if (!errs.length && !fp) errs.push('Ғимарат іздері телімге сыймайды');
    return { ok: !errs.length, errs, fp };
  }
  function makeProposal(plot, floors, fp) {
    const storey = 3.0, gfa = fp.area * floors, units = Math.max(1, Math.floor(gfa * 0.72 / 62));
    return {
      id: 'Ж-' + plot.id.replace('Т-', '') + '-' + Date.now().toString(36).slice(-4), plotId: plot.id, floors, height: Math.round(floors * storey * 10) / 10,
      fpXY: fp.xy, fpLL: Geo.close(fp.xy).map(Geo.toLL), L: fp.L, W: fp.W, area: fp.area, gfa, units, created: Date.now()
    };
  }

  const QPlots = { generate, fitFootprint, validatePlacement, makeProposal, dominantAngle, SETBACK, RULES_VERSION };
  G.QPlots = QPlots;
  if (typeof module !== 'undefined' && module.exports) module.exports = QPlots;
})(typeof window !== 'undefined' ? window : globalThis);
