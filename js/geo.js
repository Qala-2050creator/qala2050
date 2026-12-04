/* QALA 2050 — geometry kernel (pure functions, no DOM; tested in Node).
 * Local metric projection around Kyzylorda, polygon tests, distances, offsets, spatial index. */
(function (G) {
  'use strict';
  const LNG0 = 65.50917, LAT0 = 44.85278;              // Kyzylorda centre (reference point only)
  const R = Math.PI / 180;
  const phi = LAT0 * R, e2 = 0.00669437999014;
  const KX = R * 6378137 * Math.cos(phi) / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const KY = 111132.954 - 559.822 * Math.cos(2 * phi) + 1.175 * Math.cos(4 * phi);

  const toXY = (ll) => [(ll[0] - LNG0) * KX, (ll[1] - LAT0) * KY];
  const toLL = (p) => [+(LNG0 + p[0] / KX).toFixed(7), +(LAT0 + p[1] / KY).toFixed(7)];
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function haversine(a, b) {
    const dLat = (b[1] - a[1]) * R, dLng = (b[0] - a[0]) * R;
    const h = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * R) * Math.cos(b[1] * R) * Math.sin(dLng / 2) ** 2;
    return 2 * 6371008.8 * Math.asin(Math.sqrt(h));
  }

  /* rings are arrays of [x,y]; the closing point may or may not repeat the first */
  const open = (r) => (r.length > 1 && r[0][0] === r[r.length - 1][0] && r[0][1] === r[r.length - 1][1]) ? r.slice(0, -1) : r;
  const close = (r) => { const o = open(r); return o.concat([o[0].slice()]); };
  function signedArea(ring) { const r = open(ring); let s = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) s += (r[j][0] * r[i][1] - r[i][0] * r[j][1]); return s / 2; }
  const area = (ring) => Math.abs(signedArea(ring));
  function centroid(ring) {
    const r = open(ring); let a = 0, cx = 0, cy = 0;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const f = r[j][0] * r[i][1] - r[i][0] * r[j][1]; a += f; cx += (r[j][0] + r[i][0]) * f; cy += (r[j][1] + r[i][1]) * f; }
    if (Math.abs(a) < 1e-9) { const n = r.length || 1; return [r.reduce((t, p) => t + p[0], 0) / n, r.reduce((t, p) => t + p[1], 0) / n]; }
    return [cx / (3 * a), cy / (3 * a)];
  }
  function bbox(pts) { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (const p of pts) { if (p[0] < a) a = p[0]; if (p[1] < b) b = p[1]; if (p[0] > c) c = p[0]; if (p[1] > d) d = p[1]; } return [a, b, c, d]; }
  const bboxHit = (a, b, pad = 0) => a[0] - pad <= b[2] && b[0] - pad <= a[2] && a[1] - pad <= b[3] && b[1] - pad <= a[3];
  function pip(p, ring) {
    const r = open(ring); let inside = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const xi = r[i][0], yi = r[i][1], xj = r[j][0], yj = r[j][1];
      if (((yi > p[1]) !== (yj > p[1])) && (p[0] < (xj - xi) * (p[1] - yi) / (yj - yi) + xi)) inside = !inside;
    }
    return inside;
  }
  /* polygon = [outer, hole, hole...] */
  const pipPoly = (p, poly) => pip(p, poly[0]) && !poly.slice(1).some((h) => pip(p, h));
  function segDist(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy);
  }
  function closestOnSeg(p, a, b) {
    const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy;
    let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t));
    return [a[0] + t * dx, a[1] + t * dy];
  }
  const cross = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  function segX(a, b, c, d) {
    const d1 = cross(c, d, a), d2 = cross(c, d, b), d3 = cross(a, b, c), d4 = cross(a, b, d);
    if (((d1 > 0 && d2 < 0) || (d1 < 0 && d2 > 0)) && ((d3 > 0 && d4 < 0) || (d3 < 0 && d4 > 0))) return true;
    const on = (p, q, r) => Math.min(p[0], q[0]) - 1e-9 <= r[0] && r[0] <= Math.max(p[0], q[0]) + 1e-9 && Math.min(p[1], q[1]) - 1e-9 <= r[1] && r[1] <= Math.max(p[1], q[1]) + 1e-9;
    if (d1 === 0 && on(c, d, a)) return true; if (d2 === 0 && on(c, d, b)) return true;
    if (d3 === 0 && on(a, b, c)) return true; if (d4 === 0 && on(a, b, d)) return true;
    return false;
  }
  const segSegDist = (a, b, c, d) => segX(a, b, c, d) ? 0 : Math.min(segDist(a, c, d), segDist(b, c, d), segDist(c, a, b), segDist(d, a, b));
  const edges = (ring) => { const r = open(ring), out = []; for (let i = 0; i < r.length; i++) out.push([r[i], r[(i + 1) % r.length]]); return out; };
  /* do two simple polygons (outer rings) overlap or touch? */
  function ringsIntersect(A, B) {
    if (!bboxHit(bbox(A), bbox(B))) return false;
    const ea = edges(A), eb = edges(B);
    for (const [a, b] of ea) for (const [c, d] of eb) if (segX(a, b, c, d)) return true;
    return pip(open(A)[0], B) || pip(open(B)[0], A);
  }
  function ringDist(A, B) {
    if (ringsIntersect(A, B)) return 0;
    let m = Infinity; const ea = edges(A), eb = edges(B);
    for (const [a, b] of ea) for (const [c, d] of eb) { const v = segSegDist(a, b, c, d); if (v < m) m = v; }
    return m;
  }
  /* distance from a ring (polygon) to a polyline; 0 if they cross or the line lies inside */
  function ringLineDist(ring, line) {
    let m = Infinity; const ea = edges(ring);
    for (let i = 1; i < line.length; i++) {
      const c = line[i - 1], d = line[i];
      if (pip(c, ring)) return 0;
      for (const [a, b] of ea) { const v = segSegDist(a, b, c, d); if (v < m) m = v; if (m === 0) return 0; }
    }
    if (line.length === 1) return pip(line[0], ring) ? 0 : Math.min(...ea.map(([a, b]) => segDist(line[0], a, b)));
    return m;
  }
  function lineLength(line) { let s = 0; for (let i = 1; i < line.length; i++) s += dist(line[i - 1], line[i]); return s; }
  /* rotated rectangle: centre c, size w (along angle) × h, angle in radians, counter-clockwise ring */
  function rect(c, w, h, ang) {
    const cs = Math.cos(ang), sn = Math.sin(ang), hw = w / 2, hh = h / 2;
    return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([x, y]) => [c[0] + x * cs - y * sn, c[1] + x * sn + y * cs]);
  }
  /* outward offset of a simple ring by d metres (mitre joins, limited) */
  function offsetRing(ring, d) {
    const r = open(ring); const n = r.length; if (n < 3) return r.slice();
    const s = signedArea(r) > 0 ? 1 : -1;            // ccw → outward normal is to the right of each edge
    const out = [];
    for (let i = 0; i < n; i++) {
      const p0 = r[(i - 1 + n) % n], p1 = r[i], p2 = r[(i + 1) % n];
      const n1 = norm([(p1[1] - p0[1]) * s, -(p1[0] - p0[0]) * s]), n2 = norm([(p2[1] - p1[1]) * s, -(p2[0] - p1[0]) * s]);
      let bx = n1[0] + n2[0], by = n1[1] + n2[1]; const bl = Math.hypot(bx, by);
      if (bl < 1e-6) { out.push([p1[0] + n1[0] * d, p1[1] + n1[1] * d]); continue; }
      bx /= bl; by /= bl;
      const cosHalf = bx * n1[0] + by * n1[1]; const k = Math.min(d / Math.max(cosHalf, 0.25), d * 4);
      out.push([p1[0] + bx * k, p1[1] + by * k]);
    }
    return out;
  }
  function norm(v) { const l = Math.hypot(v[0], v[1]) || 1; return [v[0] / l, v[1] / l]; }
  /* minimum distance from point p to the boundary of ring (positive) */
  const ringEdgeDist = (p, ring) => Math.min(...edges(ring).map(([a, b]) => segDist(p, a, b)));
  /* rectangle fits inside polygon with a clearance (all corners inside, no edge crossing, corners ≥ clearance from boundary) */
  function fitsInside(inner, outer, clearance = 0) {
    for (const p of open(inner)) { if (!pip(p, outer)) return false; if (clearance && ringEdgeDist(p, outer) < clearance - 1e-6) return false; }
    for (const [a, b] of edges(inner)) for (const [c, d] of edges(outer)) if (segX(a, b, c, d)) return false;
    return true;
  }
  function isSimple(ring) {
    const e = edges(ring), n = e.length; if (n < 3) return false;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      if (j === i + 1 || (i === 0 && j === n - 1)) continue;
      if (segX(e[i][0], e[i][1], e[j][0], e[j][1])) return false;
    }
    return area(ring) > 1;
  }

  /* join open way segments (arrays of points) into closed rings — for OSM multipolygons */
  function assembleRings(lines, tol = 0.05) {
    const segs = lines.filter((l) => l.length > 1).map((l) => l.slice());
    const same = (a, b) => Math.abs(a[0] - b[0]) < tol && Math.abs(a[1] - b[1]) < tol;
    const rings = [], openParts = [];
    while (segs.length) {
      let cur = segs.shift(), grown = true;
      while (!same(cur[0], cur[cur.length - 1]) && grown) {
        grown = false;
        for (let i = 0; i < segs.length; i++) {
          const s = segs[i], e = cur[cur.length - 1];
          if (same(e, s[0])) cur = cur.concat(s.slice(1));
          else if (same(e, s[s.length - 1])) cur = cur.concat(s.slice(0, -1).reverse());
          else if (same(cur[0], s[s.length - 1])) cur = s.slice(0, -1).concat(cur);
          else if (same(cur[0], s[0])) cur = s.slice(1).reverse().concat(cur);
          else continue;
          segs.splice(i, 1); grown = true; break;
        }
      }
      if (same(cur[0], cur[cur.length - 1]) && cur.length >= 4) rings.push(cur); else openParts.push(cur);
    }
    return { rings, open: openParts };
  }

  /* uniform grid spatial index over bboxes */
  class Grid {
    constructor(cell = 120) { this.c = cell; this.m = new Map(); }
    key(i, j) { return i * 100003 + j; }
    insert(item, bb) {
      const c = this.c;
      for (let i = Math.floor(bb[0] / c); i <= Math.floor(bb[2] / c); i++) for (let j = Math.floor(bb[1] / c); j <= Math.floor(bb[3] / c); j++) {
        const k = this.key(i, j); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(item);
      }
    }
    query(bb, pad = 0) {
      const c = this.c, out = new Set();
      for (let i = Math.floor((bb[0] - pad) / c); i <= Math.floor((bb[2] + pad) / c); i++) for (let j = Math.floor((bb[1] - pad) / c); j <= Math.floor((bb[3] + pad) / c); j++) {
        const a = this.m.get(this.key(i, j)); if (a) for (const x of a) out.add(x);
      }
      return [...out];
    }
  }

  /* deterministic hash → [0,1) */
  function hash01(s) { let h = 2166136261 >>> 0; s = String(s); for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995) >>> 0; h ^= h >>> 15; return (h >>> 0) / 4294967296; }

  const QGeo = { LNG0, LAT0, KX, KY, toXY, toLL, dist, haversine, open, close, signedArea, area, centroid, bbox, bboxHit, pip, pipPoly, segDist, closestOnSeg, segX, segSegDist, ringsIntersect, ringDist, ringLineDist, ringEdgeDist, lineLength, rect, offsetRing, fitsInside, isSimple, assembleRings, Grid, hash01, edges };
  G.QGeo = QGeo;
  if (typeof module !== 'undefined' && module.exports) module.exports = QGeo;
})(typeof window !== 'undefined' ? window : globalThis);
