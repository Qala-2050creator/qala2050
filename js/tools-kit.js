/* Digi Qala — shared kit for the «Негізгі құралдар» tools (Қолжетімді қала, Су шығыны, Энергия, Интернет және байланыс).
 * Map overlay sets (both map engines): 'deco' = persistent 3D decorations of built objects (drawn in every module),
 * 'tool' = the active tool's overlay, 'toolfx' = animated objects (vehicles, walkers). */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, esc = Q.esc;
  const K = Q.TK = {};

  K.tr = (DICT) => (k, v) => { let s = (DICT[Q.S.lang] || DICT.kk)[k]; if (s === undefined) s = DICT.kk[k]; if (s === undefined) s = k; if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };

  /* ---------- geometry (local metres ↔ lng/lat) ---------- */
  K.ll = (q) => E.toLL(q[0], q[1]);
  K.xy = (ll) => E.toXY(ll[0], ll[1]);
  K.pt = (xy, P) => ({ type: 'Feature', properties: P || {}, geometry: { type: 'Point', coordinates: K.ll(xy) } });
  K.ln = (xys, P) => ({ type: 'Feature', properties: P || {}, geometry: { type: 'LineString', coordinates: xys.map(K.ll) } });
  K.pg = (xys, P) => { const r = xys.map(K.ll); const a = r[0], b = r[r.length - 1]; if (a[0] !== b[0] || a[1] !== b[1]) r.push(a.slice()); return { type: 'Feature', properties: P || {}, geometry: { type: 'Polygon', coordinates: [r] } }; };
  // oriented box around centre c (metres), u = unit axis, half-length a along u, half-width b across
  K.box = (c, u, a, b) => { const n = [u[1], -u[0]]; return [[-a, -b], [a, -b], [a, b], [-a, b]].map(([x, y]) => [c[0] + u[0] * x + n[0] * y, c[1] + u[1] * x + n[1] * y]); };
  K.sq = (c, s) => [[c[0] - s, c[1] - s], [c[0] + s, c[1] - s], [c[0] + s, c[1] + s], [c[0] - s, c[1] + s]];
  K.circle = (c, r, n) => { const o = []; n = n || 18; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; o.push([c[0] + r * Math.cos(a), c[1] + r * Math.sin(a)]); } return o; };
  K.ext = (ring, color, height, base) => K.pg(ring, { kind: 'ext', color, height, base: base || 0 });
  K.segX = (p1, p2, p3, p4) => {   // segment intersection point or null
    const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]); if (Math.abs(d) < 1e-9) return null;
    const ta = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d, tb = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
    return ta >= 0 && ta <= 1 && tb >= 0 && tb <= 1 ? [p1[0] + (p2[0] - p1[0]) * ta, p1[1] + (p2[1] - p1[1]) * ta, ta] : null;
  };
  K.along = (xy, f) => {   // point at fraction f of a polyline, with heading unit vector
    let L = 0; const seg = []; for (let i = 1; i < xy.length; i++) { const l = Math.hypot(xy[i][0] - xy[i - 1][0], xy[i][1] - xy[i - 1][1]); seg.push(l); L += l; }
    let d = Math.max(0, Math.min(1, f)) * L;
    for (let i = 0; i < seg.length; i++) { if (d <= seg[i] || i === seg.length - 1) { const t = seg[i] ? d / seg[i] : 0, a = xy[i], b = xy[i + 1]; return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], u: seg[i] ? [(b[0] - a[0]) / seg[i], (b[1] - a[1]) / seg[i]] : [1, 0], len: L }; } d -= seg[i]; }
    return { p: xy[0], u: [1, 0], len: 0 };
  };
  K.rng = (seed) => { let s = (seed >>> 0) || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };

  /* ---------- map sets ---------- */
  const FC = (f) => ({ type: 'FeatureCollection', features: f || [] });
  K.set = (id, feats) => { if (Q.map) Q.map.setData(id, FC(feats)); };
  K.decoFns = [];
  K.deco = (fn) => K.decoFns.push(fn);
  K.showBuilt = () => { if (Q.S.layers && !Q.S.layers.proposals) { Q.S.layers.proposals = true; if (Q.renderBottom) Q.renderBottom(); } };   // building something switches «Ұсынылған» back on, as the housing tools do
  const sync0 = Q.syncMap;
  Q.syncMap = function (mapRef, M, S0) {
    sync0.apply(this, arguments);
    const map = mapRef || Q.map; if (!map || !(M || Q.M)) return;
    const feats = []; if (Q.layerOn && !Q.layerOn('proposals')) { map.setData('deco', FC([])); return; }   // built objects follow the «Ұсынылған» layer
    for (const fn of K.decoFns) { try { feats.push(...(fn(S0 || Q.S, map) || [])); } catch (e) { console.warn('deco', e); } }
    map.setData('deco', FC(feats));
  };

  /* ---------- animation loop for 'toolfx' (one owner at a time) ---------- */
  let anim = null, raf = 0;
  const reduce = () => G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
  K.animate = (owner, fn) => {
    K.stop(); anim = { owner, fn, t0: performance.now(), last: 0 };
    const tick = (now) => {
      if (!anim) return; raf = requestAnimationFrame(tick);
      if (now - anim.last < 50) return; anim.last = now;   // ~20 fps is plenty for map markers
      try { K.set('toolfx', anim.fn((now - anim.t0) / 1000)); } catch (e) { console.warn('anim', e); K.stop(); }
    };
    if (Q.map && Q.map.setAnimating) Q.map.setAnimating(true);
    if (reduce()) { K.set('toolfx', fn(1.5)); anim = null; return; }
    raf = requestAnimationFrame(tick);
  };
  K.stop = (owner) => { if (owner && anim && anim.owner !== owner) return; if (raf) cancelAnimationFrame(raf); raf = 0; anim = null; K.set('toolfx', []); if (Q.map && Q.map.setAnimating && !Q.playing) Q.map.setAnimating(false); };
  K.animating = (owner) => !!anim && anim.owner === owner;

  /* ---------- panel helpers ---------- */
  K.slider = (id, lbl, v, min, max, step, out, hint) => `<label class="xt-sl"><span class="xt-sl-h"><span>${esc(lbl)}</span><output id="${id}O">${out}</output></span><input id="${id}" type="range" min="${min}" max="${max}" step="${step || 1}" value="${v}" style="--p:${((v - min) / (max - min) * 100).toFixed(1)}%">${hint ? `<small>${esc(hint)}</small>` : ''}</label>`;
  K.sliderFill = (inp) => { const p = (inp.value - inp.min) / (inp.max - inp.min) * 100; inp.style.setProperty('--p', p.toFixed(1) + '%'); };
  K.toggle = (id, lbl, on) => `<label class="xt-tg"><input id="${id}" type="checkbox"${on ? ' checked' : ''}><i></i><span>${esc(lbl)}</span></label>`;
  K.stat = (lbl, val, sub, tone) => `<div class="xt-stat${tone ? ' ' + tone : ''}"><span>${esc(lbl)}</span><b>${val}</b>${sub ? `<small>${sub}</small>` : ''}</div>`;
  K.tag = (kind, txt) => `<span class="xt-tag ${kind}">${esc(txt)}</span>`;
  K.min = (s) => !Number.isFinite(s) ? '—' : Q.n(s / 60, s < 600 ? 1 : 0);   // minutes
  K.bars = (vals, opts) => {   // tiny SVG bar chart (hourly profile etc.)
    const W = 300, H = 92, n = vals.length, mx = Math.max(1, ...vals.map((v) => Math.max(v.a || 0, v.b || 0))), bw = W / n;
    const y = (v) => H - 14 - (v / mx) * (H - 22);
    let s = `<svg class="xt-bars" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(opts.label || '')}">`;
    vals.forEach((v, i) => {
      if (v.b !== undefined) s += `<rect x="${(i * bw + 1).toFixed(1)}" y="${y(v.b).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(H - 14 - y(v.b)).toFixed(1)}" rx="1.5" class="b0"><title>${esc(v.t || '')}</title></rect>`;
      s += `<rect x="${(i * bw + 2.5).toFixed(1)}" y="${y(v.a).toFixed(1)}" width="${(bw - 5).toFixed(1)}" height="${(H - 14 - y(v.a)).toFixed(1)}" rx="1.5" class="b1${v.hi ? ' hi' : ''}"><title>${esc(v.t || '')}</title></rect>`;
    });
    (opts.ticks || []).forEach(([i, l]) => { s += `<text x="${(i * bw + bw / 2).toFixed(1)}" y="${H - 2}" text-anchor="middle">${esc(l)}</text>`; });
    return s + '</svg>';
  };
})(window);
