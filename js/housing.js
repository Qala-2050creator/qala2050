/* QALA 2050 — housing tools inside the existing map: «Үй салу» and «Үйлерді қарау».
 * Local map modes on top of the original app. While a mode is active only its own targets respond to
 * clicks; when the mode is closed the original map interactions run unchanged.
 * Placed homes become ordinary «apartment» proposals of the construction simulator, so Transport AI,
 * the budget, AI Әкім and reports all see them. Eco AI analysis is shown in the original ЭКО AI panel. */
(function (G) {
  'use strict';
  const Q = G.Q, C = G.QConfig, Geo = G.QGeo, OSM = G.QOSM, A = G.QAccess, P = G.QPlots, L = G.QListings, EA = G.QEcoAI, E = G.QEngine;
  if (!Q || !C || !Geo) return;
  const esc = Q.esc;

  /* ---------- texts (Kazakh first; short UI labels also in Russian and English) ---------- */
  const D_KK = {
    title: 'Тұрғын үй', off: 'Өшірулі', build: 'Үй салу', view: 'Үйлерді қарау', all: 'Барлығы', sale: 'Сатылымда', rent: 'Жалға беріледі',
    lgVac: 'Бос телім — таңдауға болады', lgBad: 'Бос емес / қолжетімсіз', lgModel: 'Модельдік телім (кадастр емес)', lgProp: 'Жобаланған үй',
    lgSale: 'Сатылымда (модельдік дерек)', lgRent: 'Жалға беріледі (модельдік дерек)', lgRes: 'Тұрғын үй (OSM)', lgOth: 'Басқа ғимарат (OSM)', lgRoute: 'Жаяу маршрут (OSM желісі)', lgShed: 'Жаяу 5 · 10 · 15 мин аймағы',
    loading: 'OSM деректері жүктелуде…', loadErr: 'OSM деректері жүктелмеді', retry: 'Қайталау', district: 'Демо ауданы',
    needLive: '«Үй салу» мен «Үйлерді қарау» 3D картаны (WebGL) және OSM деректерін қажет етеді. Қазір офлайн карта ашық.',
    place: 'Үйді орналастыру', remove: 'Жобаланған үйді алып тастау', floors: 'Қабат саны', openSim: 'Құрылыс симуляторында ашу', ecoBtn: 'Eco AI талдауы'
  };
  const DICT = {
    kk: D_KK,
    ru: { title: 'Жильё', off: 'Выкл.', build: 'Үй салу', view: 'Үйлерді қарау', all: 'Все', sale: 'Продаётся', rent: 'Сдаётся', lgVac: 'Свободный участок — можно выбрать', lgBad: 'Занят / недоступен', lgModel: 'Модельный участок (не кадастр)', lgProp: 'Проектируемый дом', lgSale: 'Продаётся (модельные данные)', lgRent: 'Сдаётся (модельные данные)', lgRes: 'Жилой дом (OSM)', lgOth: 'Другое здание (OSM)', lgRoute: 'Пеший маршрут (сеть OSM)', lgShed: 'Пешая зона 5 · 10 · 15 мин', loading: 'Загрузка данных OSM…', loadErr: 'Данные OSM не загрузились', retry: 'Повторить', district: 'Демо-район', place: 'Үйді орналастыру', remove: 'Жобаланған үйді алып тастау', floors: 'Этажность', openSim: 'Открыть в симуляторе', ecoBtn: 'Анализ Eco AI' },
    en: { title: 'Housing', off: 'Off', build: 'Үй салу', view: 'Үйлерді қарау', all: 'All', sale: 'For sale', rent: 'For rent', lgVac: 'Vacant plot — selectable', lgBad: 'Occupied / unavailable', lgModel: 'Modelled plot (not cadastre)', lgProp: 'Proposed home', lgSale: 'For sale (model data)', lgRent: 'For rent (model data)', lgRes: 'Residential (OSM)', lgOth: 'Other building (OSM)', lgRoute: 'Walking route (OSM network)', lgShed: '5 · 10 · 15 min walk zone', loading: 'Loading OSM data…', loadErr: 'OSM data did not load', retry: 'Retry', district: 'Demo district', place: 'Үйді орналастыру', remove: 'Жобаланған үйді алып тастау', floors: 'Floors', openSim: 'Open in simulator', ecoBtn: 'Eco AI analysis' }
  };
  const h = (k) => { const d = DICT[Q.S.lang] || D_KK; return d[k] !== undefined ? d[k] : (D_KK[k] !== undefined ? D_KK[k] : k); };
  const HOME_CATS = ['bus', 'park', 'school', 'clinic', 'grocery', 'kindergarten', 'pharmacy'];
  const fmtM2 = (v) => Q.n(Math.round(v)) + ' м²';
  const scCls = (v) => v >= 80 ? 'hi' : v >= 55 ? 'mid' : 'lo';
  const tag = (cls, txt) => `<span class="htag ${cls}"><i></i>${esc(txt)}</span>`;
  const row = (k, v, st, note) => `<div class="kv"><span>${esc(k)}${note ? `<em class="hnote">${esc(note)}</em>` : ''}</span><b>${v === null || v === undefined || v === '' ? '<i class="na">Дерек жоқ</i>' : v}</b>${st ? Q.badge(st) : ''}</div>`;

  const H = Q.H = { mode: null, filter: 'all', D: null, graph: null, plots: [], stats: null, best: null, status: 'idle', sel: null, acc: null, routeCat: 'bus', eco: null, floors: 9, tileDate: null, layers: false };

  /* ---------- map layers (added to the live MapLibre map of the original LiveMap) ---------- */
  const mm = () => (Q.map && Q.map.kind === 'live' ? Q.map.map : null);
  const EMPTY = { type: 'FeatureCollection', features: [] };
  function hatch() {
    const dpr = Math.min(2, G.devicePixelRatio || 1), s = 12 * dpr, c = document.createElement('canvas'); c.width = c.height = s;
    const x = c.getContext('2d'); x.strokeStyle = 'rgba(185,28,28,.8)'; x.lineWidth = 1.6 * dpr;
    for (let k = -s; k <= s; k += 6 * dpr) { x.beginPath(); x.moveTo(k, s); x.lineTo(k + s, 0); x.stroke(); }
    return { img: x.getImageData(0, 0, s, s), dpr };
  }
  function ensureLayers() {
    const m = mm(); if (!m || H.layers) return !!m;
    const st = m.getStyle();
    const font = ((st.layers.find((l) => l.layout && l.layout['text-font']) || {}).layout || {})['text-font'] || ['Noto Sans Regular'];
    if (!m.hasImage('qh-hatch')) { const hh = hatch(); m.addImage('qh-hatch', hh.img, { pixelRatio: hh.dpr }); }
    const src = (id, promote) => m.addSource(id, Object.assign({ type: 'geojson', data: EMPTY }, promote ? { promoteId: 'fid' } : {}));
    ['qh-dist', 'qh-plots-pt', 'qh-route', 'qh-shed', 'qh-near', 'qh-near-pt', 'qh-origin'].forEach((s) => src(s));   // labels in their own sources
    ['qh-plots', 'qh-bld'].forEach((s) => src(s, true));
    const below3d = m.getLayer('q-3d') ? 'q-3d' : undefined, aboveBld = m.getLayer('q-future') ? 'q-future' : undefined;
    m.addLayer({ id: 'qh-dist', type: 'line', source: 'qh-dist', paint: { 'line-color': '#2244a8', 'line-width': 1.6, 'line-dasharray': [3, 2.5], 'line-opacity': 0.6 } }, below3d);
    m.addLayer({ id: 'qh-plots-fill', type: 'fill', source: 'qh-plots', paint: {
      'fill-color': ['match', ['get', 'status'], 'vacant', '#16a34a', '#dc2626'],
      'fill-opacity': ['case', ['==', ['get', 'status'], 'vacant'], ['case', ['boolean', ['feature-state', 'sel'], false], 0.74, ['any', ['boolean', ['feature-state', 'hover'], false], ['boolean', ['feature-state', 'focus'], false]], 0.62, 0.42], 0.2] } }, below3d);
    m.addLayer({ id: 'qh-plots-hatch', type: 'fill', source: 'qh-plots', filter: ['!=', ['get', 'status'], 'vacant'], paint: { 'fill-pattern': 'qh-hatch', 'fill-opacity': 0.9 } }, below3d);
    m.addLayer({ id: 'qh-plots-line', type: 'line', source: 'qh-plots', paint: {
      'line-color': ['case', ['boolean', ['feature-state', 'sel'], false], '#111827', ['==', ['get', 'status'], 'vacant'], '#15803d', '#b91c1c'],
      'line-width': ['case', ['boolean', ['feature-state', 'sel'], false], 4, ['any', ['boolean', ['feature-state', 'hover'], false], ['boolean', ['feature-state', 'focus'], false]], 3.2, 1.4] } }, below3d);
    m.addLayer({ id: 'qh-shed', type: 'line', source: 'qh-shed', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['match', ['get', 'band'], 0, '#1e3a8a', 1, '#3657c2', '#8ea6ec'], 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.5, 17, ['match', ['get', 'band'], 0, 5, 1, 4, 3]], 'line-opacity': 0.85 } }, below3d);
    m.addLayer({ id: 'qh-route-case', type: 'line', source: 'qh-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#ffffff', 'line-width': 9, 'line-opacity': 0.95 } }, below3d);
    m.addLayer({ id: 'qh-route-net', type: 'line', source: 'qh-route', filter: ['==', ['get', 'method'], 'network'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#111827', 'line-width': 5 } }, below3d);
    m.addLayer({ id: 'qh-route-str', type: 'line', source: 'qh-route', filter: ['==', ['get', 'method'], 'straight'], paint: { 'line-color': '#b45309', 'line-width': 3.5, 'line-dasharray': [1.5, 1.5] } }, below3d);
    m.addLayer({ id: 'qh-bld', type: 'fill-extrusion', source: 'qh-bld', paint: { 'fill-extrusion-color': bldColor(), 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 0.96 } }, aboveBld);
    m.addLayer({ id: 'qh-near', type: 'circle', source: 'qh-near', paint: { 'circle-radius': 9, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5, 'circle-pitch-alignment': 'viewport' } });
    m.addLayer({ id: 'qh-near-t', type: 'symbol', source: 'qh-near-pt', layout: { 'text-field': ['get', 'n'], 'text-font': font, 'text-size': 11, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
    m.addLayer({ id: 'qh-origin', type: 'circle', source: 'qh-origin', paint: { 'circle-radius': 7, 'circle-color': '#2244a8', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3, 'circle-pitch-alignment': 'viewport' } });
    m.addLayer({ id: 'qh-plots-lbl', type: 'symbol', source: 'qh-plots-pt', minzoom: 15.3, layout: { 'text-field': ['get', 'fid'], 'text-font': font, 'text-size': 11.5 }, paint: { 'text-color': ['match', ['get', 'status'], 'vacant', '#14532d', '#7f1d1d'], 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.4 } });
    const b = C.district.bbox;
    m.getSource('qh-dist').setData({ type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]] } }] });
    m.on('mousemove', onHover);
    m.getCanvas().addEventListener('mouseleave', () => { hover('qh-plots', null); hover('qh-bld', null); });
    H.layers = true; applyVisibility();
    return true;
  }
  const PLOT_L = ['qh-plots-fill', 'qh-plots-hatch', 'qh-plots-line', 'qh-plots-lbl'];
  const SEL_L = ['qh-route-case', 'qh-route-net', 'qh-route-str', 'qh-shed', 'qh-near', 'qh-near-t', 'qh-origin'];
  function bldColor() {
    const night = Q.S.theme === 'night';
    const res = night ? '#5a6f9c' : '#e8d5b2', oth = night ? '#34466a' : '#d9d4ca', dim = night ? '#2c3a57' : '#e6e2db';
    let col = ['match', ['get', 'res'], 0, oth, res];
    if (H.filter === 'sale') col = ['case', ['==', ['get', 'lst'], 'sale'], '#f59e0b', ['==', ['get', 'res'], 0], dim, res];
    else if (H.filter === 'rent') col = ['case', ['==', ['get', 'lst'], 'rent'], '#14b8a6', ['==', ['get', 'res'], 0], dim, res];
    else col = ['match', ['get', 'lst'], 'sale', '#f59e0b', 'rent', '#14b8a6', col];
    return ['case', ['boolean', ['feature-state', 'sel'], false], '#2244a8', ['boolean', ['feature-state', 'hover'], false], '#8ea6ec', col];
  }
  function applyVisibility() {
    const m = mm(); if (!m || !H.layers) return;
    const vis = (ids, on) => ids.forEach((id) => m.getLayer(id) && m.setLayoutProperty(id, 'visibility', on ? 'visible' : 'none'));
    vis(PLOT_L, H.mode === 'build'); vis(['qh-bld'], H.mode === 'view'); vis(SEL_L, !!H.mode); vis(['qh-dist'], !!H.mode);
    m.setPaintProperty('qh-bld', 'fill-extrusion-color', bldColor());
  }
  const setSrc = (id, fc) => { const m = mm(); const s = m && m.getSource(id); if (s) s.setData(fc || EMPTY); };
  const fstate = { };
  function fs(source, key, id) {
    const m = mm(); if (!m || !m.getSource(source)) return;
    const k = source + ':' + key, prev = fstate[k];
    if (prev === id) return;
    try { if (prev) m.setFeatureState({ source, id: prev }, { [key]: false }); if (id) m.setFeatureState({ source, id }, { [key]: true }); } catch (e) { /* not rendered yet */ }
    fstate[k] = id || null;
  }
  const hover = (src, id) => fs(src, 'hover', id);
  function reapplyStates() { const s = Object.assign({}, fstate); Object.keys(fstate).forEach((k) => delete fstate[k]); for (const k in s) { const [src, key] = k.split(':'); fs(src, key, s[k]); } }

  /* ---------- plots, occupancy, buildings ---------- */
  const plotById = (id) => H.plots.find((p) => p.id === id);
  let occ = { key: null, map: new Map() };
  function occupancy() {
    const props = (Q.S.proposals || []);
    const key = JSON.stringify(props.map((p) => [p.id, p.type, p.lng, p.lat, p.w, p.l, p.rot, p.hPlot]));
    if (occ.key === key && occ.n === H.plots.length) return occ.map;
    const A0 = E.mergeA(Q.S.assumptions), map = new Map();
    const rings = props.map((p) => { const d = E.derive(p, A0); return d ? { p, xy: d.ring.slice(0, -1).map(Geo.toXY) } : null; }).filter(Boolean);
    for (const pl of H.plots) {
      const own = props.find((p) => p.hPlot === pl.id); if (own) { map.set(pl.id, own.id); continue; }
      const o = rings.find((r) => Geo.ringsIntersect(r.xy, pl.xy)); if (o) map.set(pl.id, o.p.id);
    }
    occ = { key, map, n: H.plots.length }; return map;
  }
  const available = (pl) => !!pl && pl.status === 'vacant' && !occupancy().has(pl.id);
  const housingProps = () => (Q.S.proposals || []).filter((p) => p.hPlot);
  function pushPlots() {
    if (!H.layers) return;
    const om = occupancy();
    const st = (p) => (om.has(p.id) ? 'built' : p.status);
    setSrc('qh-plots', { type: 'FeatureCollection', features: H.plots.map((p) => ({ type: 'Feature', properties: { fid: p.id, status: st(p) }, geometry: { type: 'Polygon', coordinates: [p.ll] } })) });
    setSrc('qh-plots-pt', { type: 'FeatureCollection', features: H.plots.map((p) => ({ type: 'Feature', properties: { fid: p.id, status: st(p) }, geometry: { type: 'Point', coordinates: p.cll } })) });
    setTimeout(reapplyStates, 60);
  }
  function pushBuildings() {
    if (!H.layers || !H.D) return;
    const feats = [];
    for (const b of H.D.buildings.values()) {
      const outer = Geo.offsetRing(b.xy[0], 0.6).map(Geo.toLL); outer.push(outer[0]);
      const lst = L.listingFor(b);
      feats.push({ type: 'Feature', properties: { fid: b.id, res: b.res === 'tag' ? 1 : b.res === 'landuse' ? 2 : 0, lst: lst ? lst.type : '', h: Math.round((b.h + 0.6) * 10) / 10, base: Math.round((b.minH || 0) * 10) / 10 }, geometry: { type: 'Polygon', coordinates: [outer].concat(b.ll.slice(1)) } });
    }
    setSrc('qh-bld', { type: 'FeatureCollection', features: feats });
  }

  /* ---------- data ---------- */
  async function readTileDate() {
    if (H.tileDate) return;
    try { const r = await fetch(C.tiles.tilejson, { cache: 'force-cache' }); const j = await r.json(); const m = ((j.tiles && j.tiles[0]) || '').match(/\/(\d{4})(\d{2})(\d{2})_\d{6}_pt\//); if (m) H.tileDate = `${m[1]}-${m[2]}-${m[3]}`; } catch (e) { /* unknown */ }
  }
  let loadP = null;
  function ensureData(force) {
    if (H.D && !force) return Promise.resolve(true);
    if (loadP) return loadP;
    H.status = 'loading'; renderBar(); renderInfo();
    loadP = (async () => {
      try {
        if (force) await OSM.clearCache();
        const r = await OSM.loadDistrict(null, force);
        const D = OSM.emptyDataset(); OSM.ingest(D, r.json, C.district.bbox); D.version = 1; D.meta.from = r.from; D.meta.cachedAt = r.cachedAt;
        H.D = D; H.graph = A.buildGraph(D.roads.values());
        const g = P.generate(D); H.plots = g.plots; H.stats = g; H.center = g.center || C.district.focus;
        for (const p of H.plots) if (p.status === 'vacant') p.score = A.score(A.nearestAll(D, H.graph, p.c, EA.CORE).items, EA.BENCH);
        const best = H.plots.filter((p) => p.status === 'vacant').sort((a, b) => b.score - a.score)[0]; H.best = best ? best.id : null;
        H.status = 'ok'; pushPlots(); pushBuildings(); readTileDate().then(() => renderInfo());
        return true;
      } catch (e) { console.warn('housing data', e); H.status = 'error'; return false; }
      finally { loadP = null; renderBar(); renderInfo(); }
    })();
    return loadP;
  }

  function flyPlots(d) { const c = C.district.camera; Q.map.flyTo(Object.assign({}, c, { center: Q.pad(H.center, c.zoom), duration: d })); }

  /* ---------- accessibility of the current selection ---------- */
  function computeAccess(xy, cats) {
    const r = A.nearestAll(H.D, H.graph, xy, cats);
    r.green = A.greenShare(H.D, xy, 500); r.shed = A.walkshed(H.D, H.graph, xy, cats, 15); r.origin = Geo.toLL(xy);
    return r;
  }
  function showSelOnMap() {
    const acc = H.acc;
    setSrc('qh-shed', acc && acc.shed && acc.shed.bands ? { type: 'FeatureCollection', features: acc.shed.bands.map((segs, band) => ({ type: 'Feature', properties: { band }, geometry: { type: 'MultiLineString', coordinates: segs } })).filter((f) => f.geometry.coordinates.length) } : EMPTY);
    if (!acc) { setSrc('qh-route', null); setSrc('qh-near', null); setSrc('qh-near-pt', null); setSrc('qh-origin', null); return; }
    const near = []; H.sel.cats.forEach((c, i) => { const r = acc.items[c]; if (r && !r.missing && r.target) near.push({ type: 'Feature', properties: { color: OSM.CAT[c].color, n: String(i + 1) }, geometry: { type: 'Point', coordinates: r.target } }); });
    setSrc('qh-near', { type: 'FeatureCollection', features: near }); setSrc('qh-near-pt', { type: 'FeatureCollection', features: near });
    setSrc('qh-origin', { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: acc.origin } }] });
    const r = acc.items[H.routeCat];
    const line = r && !r.missing ? (r.route || (r.target ? [acc.origin, r.target] : null)) : null;
    setSrc('qh-route', line ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { method: r.route ? r.method : 'straight' }, geometry: { type: 'LineString', coordinates: line } }] } : null);
  }

  /* ---------- selection ---------- */
  function clearSel(silent) {
    H.sel = null; H.acc = null; fs('qh-plots', 'sel', null); fs('qh-bld', 'sel', null);
    if (H.layers) showSelOnMap(); EA.cancel(); H.eco = null;
    if (!silent) { renderInfo(); refreshEco(); }
  }
  function select(sel, xy, opts) {
    H.sel = sel; H.routeCat = 'bus';
    fs('qh-plots', 'sel', sel.kind === 'plot' ? sel.id : null); fs('qh-bld', 'sel', sel.kind === 'home' ? sel.id : null);
    H.acc = computeAccess(xy, sel.cats);
    showSelOnMap(); renderInfo(); runEco();
    if (opts && opts.fly) Q.map.flyTo({ center: Geo.toLL(xy), zoom: Math.max(Q.map.getView().zoom, 16.2), pitch: Math.max(Q.map.getView().pitch, 50), duration: 900 });
  }
  function selectPlot(p, opts) {
    if (!available(p)) return;
    select({ kind: 'plot', id: p.id, plot: p, cats: EA.CORE, title: 'Телім ' + p.id, area: p.area, score: p.score, dataStatus: 'Модельдік телім (мәртебесі модельдік, жер кадастры емес)' }, p.c, opts);
  }
  function selectHome(b, opts) {
    if (!b || !b.res) return;
    const lst = L.listingFor(b);
    select({ kind: 'home', id: b.id, b, lst, cats: HOME_CATS, title: b.addr || b.name || 'Мекенжайы көрсетілмеген тұрғын үй', address: b.addr || null, area: b.area, floors: b.levels || null, dataStatus: 'OSM ғимараты' + (b.res === 'landuse' ? ' (тұрғын аймақтағы building=yes)' : '') + (lst ? '; хабарландыру — модельдік дерек' : '; хабарландыру жоқ') }, b.c, opts);
  }
  function selectProposal(p, opts) {
    const plot = plotById(p.hPlot); if (!plot) return;
    const d = E.derive(p, E.mergeA(Q.S.assumptions));
    select({ kind: 'proposal', id: p.id, prop: p, plot, d, cats: EA.CORE, title: (p.name || 'Жобаланған үй') , area: plot.area, floors: d.floors, units: Math.round(d.units), score: plot.score, dataStatus: 'Жобаланған үй — модель (QALA 2050 құрылыс симуляторы), телім мәртебесі модельдік' }, plot.c, opts);
  }

  /* ---------- placement (validated, becomes an «apartment» proposal of the simulator) ---------- */
  function place() {
    const s = H.sel; if (!s || s.kind !== 'plot') return;
    const plot = plotById(s.id), fl = H.floors;
    if (!available(plot)) { Q.notify('Телім енді бос емес — орналастыру тоқтатылды.', 'warn'); clearSel(); pushPlots(); return; }
    const v = P.validatePlacement(plot, fl, { proposals: housingProps().map((p) => ({ plotId: p.hPlot })), D: H.D });
    if (!v.ok) { Q.notify('Орналастыру мүмкін емес: ' + v.errs.join('; '), 'warn'); return; }
    const ringE = Geo.open(plot.ll).map((c) => E.toXY(c[0], c[1]));          // fit in the engine's own coordinates
    const fp = P.fitFootprint(ringE, fl);
    if (!fp) { Q.notify('Ғимарат іздері телімге сыймайды.', 'warn'); return; }
    const c = Geo.centroid(fp.xy), ll = E.toLL(c[0], c[1]);
    const p = Q.addProposal('apartment', ll, { w: fp.L, l: fp.W, rot: +(-fp.ang * 180 / Math.PI).toFixed(3), floors: fl, name: 'Тұрғын үй · ' + plot.id, hPlot: plot.id });
    if (!p) return;
    const d = E.derive(p, E.mergeA(Q.S.assumptions));
    if (!Geo.fitsInside(d.ring.slice(0, -1).map(Geo.toXY), plot.xy, P.SETBACK - 0.8)) {   // final check on the geometry that is drawn
      Q.commit((S) => { S.proposals = S.proposals.filter((x) => x.id !== p.id); });
      Q.notify('Ғимарат телім шекарасынан шығып кетті — орналастыру тоқтатылды.', 'warn'); return;
    }
    Q.notify('Үй орналастырылды: ' + fl + ' қабат, ' + fp.L + ' × ' + fp.W + ' м · телім ' + plot.id, 'ok');
    pushPlots(); selectProposal(p);
    Q.map.flyTo({ center: plot.cll, zoom: Math.max(Q.map.getView().zoom, 16.6), pitch: 60, bearing: Q.map.getView().bearing + 25, duration: 1400 });
  }
  function removeProposal(id) {
    const p = (Q.S.proposals || []).find((x) => x.id === id); if (!p) return;
    const plot = plotById(p.hPlot);
    Q.commit((S) => { S.proposals = S.proposals.filter((x) => x.id !== id); if (S.selId === id) S.selId = null; });
    Q.notify('Жобаланған үй алынды — ' + (plot ? plot.id + ' телімі қайта бос' : 'телім босатылды'), 'ok');
    clearSel(true); pushPlots();
    if (H.mode === 'build' && plot && available(plot)) selectPlot(plot); else { renderInfo(); refreshEco(); }
  }

  /* ---------- clicks & hover (only while a mode is active) ---------- */
  const HIT = ['q-proposals', 'qh-bld', 'q-3d', 'q-future', 'qh-plots-fill'];
  function hits(point) { const m = mm(); return m.queryRenderedFeatures(point, { layers: HIT.filter((l) => m.getLayer(l) && m.getLayoutProperty(l, 'visibility') !== 'none') }); }
  H.click = (e) => {
    if (!H.mode) return false;
    if (!H.D || !mm()) return true;                       // still loading: ignore clicks in the mode
    const hs = hits([e.point[0], e.point[1]]);           // MapLibre reads a plain {x,y} object as a box
    const pf = hs.find((f) => f.layer.id === 'q-proposals');
    if (pf) { const p = (Q.S.proposals || []).find((x) => x.id === pf.properties.id); if (p && p.hPlot) selectProposal(p); return true; }
    if (H.mode === 'build') {
      if (hs.some((f) => f.layer.id === 'q-3d' || f.layer.id === 'qh-bld' || f.layer.id === 'q-future')) return true;   // existing building: no response
      const f = hs.find((x) => x.layer.id === 'qh-plots-fill'); if (!f) return true;                                     // road / empty land: no response
      const pl = plotById(f.properties.fid); if (available(pl)) selectPlot(pl);                                             // red plot: no response
      return true;
    }
    const own = hs.find((f) => f.layer.id === 'qh-bld');
    if (own) {
      const b = H.D.buildings.get(own.properties.fid);
      if (!b) return true;
      if (!b.res) { Q.notify('Бұл тұрғын үй емес (OSM: building=' + b.kind + ')', 'info'); return true; }
      const l = L.listingFor(b);
      if (H.filter !== 'all' && (!l || l.type !== H.filter)) { Q.notify('Сүзгі: тек «' + h(H.filter) + '» үйлері', 'info'); return true; }
      selectHome(b); return true;
    }
    if (hs.find((f) => f.layer.id === 'q-3d')) {
      const ll = e.lngLat;
      if (H.D.meta.areas.some((b) => ll[0] >= b[0] && ll[0] <= b[2] && ll[1] >= b[1] && ll[1] <= b[3])) { Q.notify('Бұл ғимарат туралы OSM атрибуттары жоқ', 'info'); return true; }
      loadAreaAt(ll);
    }
    return true;
  };
  function onHover(e) {
    if (!H.mode || !H.D) return;
    const hs = hits(e.point); let cur = '';
    const pf = hs.find((f) => f.layer.id === 'q-proposals'); const hp = pf && (Q.S.proposals || []).find((x) => x.id === pf.properties.id && x.hPlot);
    if (H.mode === 'build') {
      const blocked = hs.some((f) => f.layer.id === 'q-3d' || f.layer.id === 'qh-bld' || f.layer.id === 'q-future');
      const f = hs.find((x) => x.layer.id === 'qh-plots-fill'); const ok = !blocked && f && available(plotById(f.properties.fid));
      hover('qh-plots', ok ? f.properties.fid : null); if (ok || hp) cur = 'pointer';
    } else {
      const own = hs.find((f) => f.layer.id === 'qh-bld');
      const ok = own && own.properties.res > 0 && (H.filter === 'all' || own.properties.lst === H.filter);
      hover('qh-bld', ok ? own.properties.fid : null); if (ok || hp) cur = 'pointer'; else if (!own && hs.some((f) => f.layer.id === 'q-3d')) cur = 'help';
    }
    mm().getCanvas().style.cursor = cur;
  }
  let areaBusy = false;
  async function loadAreaAt(ll) {
    if (areaBusy) return; areaBusy = true;
    const dx = 0.0065, dy = 0.0045, bbox = [ll[0] - dx, ll[1] - dy, ll[0] + dx, ll[1] + dy];
    Q.notify('Осы маңайдың OSM деректері жүктелуде…', 'info');
    try {
      const json = await OSM.loadArea(bbox);
      OSM.ingest(H.D, json, bbox); H.D.version++; H.graph = A.buildGraph(H.D.roads.values()); pushBuildings();
      const p = Geo.toXY(ll); const b = [...H.D.buildings.values()].find((x) => Geo.bboxHit(x.bb, [p[0], p[1], p[0], p[1]], 2) && Geo.pipPoly(p, x.xy));
      if (b && b.res && H.mode === 'view') selectHome(b); else { renderInfo(); Q.notify(b ? 'Бұл тұрғын үй емес (OSM: building=' + b.kind + ')' : 'Осы маң жүктелді — тұрғын үйді басыңыз', 'info'); }
    } catch (e) { Q.notify('OSM деректерін жүктеу сәтсіз аяқталды. Кейінірек қайталаңыз.', 'warn'); }
    areaBusy = false;
  }

  /* ---------- mode switching ---------- */
  async function setMode(m) {
    m = m === 'off' ? null : m;
    if (m && Q.mode !== 'live') { Q.notify(h('needLive'), 'warn'); renderBar(); return; }
    const prev = H.mode; H.mode = m;
    document.body.classList.toggle('h-on', !!m);
    Q.tool = null; Q.placeType = null; if (Q.renderMeasure) Q.renderMeasure(); if (Q.map) Q.map.cursor('');
    if (!m) { clearSel(true); applyVisibility(); renderBar(); Q.hideInfo(); placeInfo(); refreshEco(); return; }
    ensureLayers();
    if (prev !== m) clearSel(true);
    applyVisibility(); renderBar();
    if (Q.S.view !== 'eco') { Q.open('eco'); if (G.innerWidth < 900) document.body.classList.remove('panel-open'); } else refreshEco();
    renderInfo();
    if (!prev) { const cam = C.district.camera; Q.map.flyTo(Object.assign({}, cam, { center: Q.pad(cam.center, cam.zoom), duration: 2200 })); }
    const ok = await ensureData();
    if (ok && H.mode) { pushPlots(); pushBuildings(); renderInfo(); if (H.mode === 'build' && !H.sel && H.center) flyPlots(1600); }
  }
  H.setMode = setMode;
  function setFilter(f) {
    H.filter = f; applyVisibility();
    if (H.sel && H.sel.kind === 'home' && f !== 'all' && (!H.sel.lst || H.sel.lst.type !== f)) clearSel(true);
    renderBar(); renderInfo(); refreshEco();
  }

  /* ---------- the bar inside the map ---------- */
  function counts() {
    if (!H.D) return null; let all = 0, sale = 0, rent = 0;
    for (const b of H.D.buildings.values()) if (b.res) { all++; const l = L.listingFor(b); if (l) l.type === 'sale' ? sale++ : rent++; }
    return { all, sale, rent };
  }
  function renderBar() {
    const el = document.getElementById('hBar'); if (!el) return;
    const n = counts();
    const legend = H.mode === 'build'
      ? `<div class="hlg"><span><i class="sw-vac"></i>${esc(h('lgVac'))}</span><span><i class="sw-bad"></i>${esc(h('lgBad'))}</span><span><i class="sw-prop"></i>${esc(h('lgProp'))}</span><span class="muted">${esc(h('lgModel'))}</span></div>`
      : H.mode === 'view' ? `<div class="hlg"><span><i class="sw-sale"></i>${esc(h('lgSale'))}</span><span><i class="sw-rent"></i>${esc(h('lgRent'))}</span><span><i class="sw-res"></i>${esc(h('lgRes'))}</span><span><i class="sw-oth"></i>${esc(h('lgOth'))}</span></div>` : '';
    const status = !H.mode ? '' : H.status === 'loading' ? `<div class="hst"><i class="spin"></i>${esc(h('loading'))}</div>` : H.status === 'error' ? `<div class="hst bad">${esc(h('loadErr'))} <button class="lnk" data-hretry>${esc(h('retry'))}</button></div>` : '';
    el.innerHTML = `<div class="hb-row"><span class="hb-t">${esc(h('title'))}</span><div class="seg" role="group" aria-label="${esc(h('title'))}">
      ${['off', 'build', 'view'].map((k) => `<button data-hm="${k}" class="${(H.mode || 'off') === k ? 'on' : ''}" aria-pressed="${(H.mode || 'off') === k}">${esc(h(k))}</button>`).join('')}</div>
      ${H.mode ? `<button class="btn sm" data-hfly title="${esc(h('district'))}" aria-label="${esc(h('district'))}">⌖<span class="hfly-t"> ${esc(h('district'))}</span></button>` : ''}</div>
      ${H.mode === 'view' ? `<div class="seg hb-f" role="group" aria-label="Сүзгі">${['all', 'sale', 'rent'].map((k) => `<button data-hf="${k}" class="${H.filter === k ? 'on' : ''}" aria-pressed="${H.filter === k}">${esc(h(k))}${n ? ` <small>${n[k]}</small>` : ''}</button>`).join('')}</div>` : ''}
      ${legend}${status}`;
    el.querySelectorAll('[data-hm]').forEach((b) => { b.onclick = () => setMode(b.dataset.hm); });
    el.querySelectorAll('[data-hf]').forEach((b) => { b.onclick = () => setFilter(b.dataset.hf); });
    const fl = el.querySelector('[data-hfly]'); if (fl) fl.onclick = () => { if (H.mode === 'build' && H.center) return flyPlots(1800); const c = C.district.camera; Q.map.flyTo(Object.assign({}, c, { center: Q.pad(c.center, c.zoom), duration: 1800 })); };
    const rt = el.querySelector('[data-hretry]'); if (rt) rt.onclick = () => ensureData(true).then((ok) => { if (ok) { pushPlots(); pushBuildings(); renderInfo(); } });
    placeInfo();
  }

  /* ---------- the existing information panel (#info) ---------- */
  function amenityRows(acc, cats) {
    return cats.map((c, i) => {
      const r = acc.items[c], cat = OSM.CAT[c];
      if (!r || r.missing) return `<div class="ham miss"><span class="ham-n" style="background:var(--line2)">${i + 1}</span><span class="ham-l">${esc(cat.long)}</span><span class="ham-v"><i class="na">Дерек жоқ</i></span></div>`;
      const time = r.inside ? 'саябақ ішінде' : EA.fmtMin(r.minutes) + ' жаяу';
      const meth = r.method === 'network' ? '<em class="m-net" title="OSM жол және жаяу жүргінші желісі бойынша маршрут">желі бойынша</em>' : '<em class="m-str" title="Желі бойынша маршрут табылмады">Түзу сызық бойынша</em>';
      return `<button class="ham${H.routeCat === c ? ' on' : ''}" data-route="${c}" aria-pressed="${H.routeCat === c}" title="Картада маршрутты көрсету"><span class="ham-n" style="background:${cat.color}">${i + 1}</span><span class="ham-l">${esc(cat.long)}<b>${esc(r.name || cat.unnamed)}</b></span><span class="ham-v"><b>${esc(EA.fmtDist(r.metres))}</b><span>${esc(time)}</span>${meth}</span></button>`;
    }).join('');
  }
  function accessBlock(acc, cats) {
    const w = acc.shed, g = acc.green;
    const shed = w && w.network ? `<div class="w15"><div class="w15-h"><b>15 минут жаяу жетуге болатыны</b><span>OSM желісі · картадағы көк аймақ</span></div><div class="w15-g">${cats.map((c) => `<span class="${w.counts[c] ? '' : 'zero'}"><i style="background:${OSM.CAT[c].color}"></i>${esc(OSM.CAT[c].label)} <b>${w.counts[c] || 0}</b></span>`).join('')}</div>${cats.some((c) => !w.counts[c]) ? '<p class="hn">0 — 15 минуттық жаяу аймақта мұндай нысан жоқ: бұл жоспарлау олқылығы.</p>' : ''}</div>` : '';
    return `<h4 class="hh4">Ең жақын нысандар — басқанда маршрут көрінеді</h4>${amenityRows(acc, cats)}${shed}
      <p class="hn">${acc.network ? 'Маршрут: OSM жол және жаяу жүргінші желісі, 4,8 км/сағ (модель есебі). Тротуардың бар-жоғы тексерілмеген.' : '<b>Жаяу желі қолжетімсіз:</b> ' + esc(acc.reason || '') + '. Қашықтықтар түзу сызық бойынша.'}</p>
      ${row('Жасыл аймақ үлесі, 500 м', g && g.share !== null ? Q.n(Math.round(g.share * 100)) + '% · ' + Q.n(g.areaHa, 1) + ' га' : null, 'EST', 'OSM полигондары бойынша')}`;
  }
  const head = (title, tags) => `<button class="x" data-hx aria-label="Жабу">×</button><h3>${esc(title)}</h3><div class="htags">${tags}</div>`;
  const dates = () => `<p class="hn">Карта: OpenFreeMap ${H.tileDate ? esc(H.tileDate) : '(күні анықталмады)'} · Талдау: OSM ${H.D && H.D.meta.osmBase ? esc(H.D.meta.osmBase.slice(0, 10)) : '(күні белгісіз)'} (Overpass)</p>`;
  function renderInfo() {
    const el = document.getElementById('info'); if (!el) return;
    if (!H.mode) return;
    let html = '';
    if (H.status === 'loading' && !H.D) html = head(h(H.mode), '') + `<div class="hst"><i class="spin"></i>${esc(h('loading'))}</div><p class="hn">Алғашқы жүктеу 10–40 секунд алады, кейін деректер құрылғыда 7 күн сақталады.</p>`;
    else if (!H.D) html = head(h(H.mode), '') + `<p class="warn w-warn">${esc(h('loadErr'))}. 3D карта мен басқа модульдер жұмыс істей береді.</p><button class="btn pri" data-hretry>${esc(h('retry'))}</button>`;
    else if (!H.sel) html = H.mode === 'build' ? buildIntro() : viewIntro();
    else if (H.sel.kind === 'plot') html = plotCard(H.sel);
    else if (H.sel.kind === 'home') html = homeCard(H.sel);
    else html = proposalCard(H.sel);
    el.innerHTML = html; el.hidden = false; el.classList.add('hinfo'); el.classList.toggle('h-intro', !H.sel);
    bindInfo(el); placeInfo();
  }
  /* keep the info panel below the housing bar so neither covers the other (desktop) */
  function placeInfo() {
    const el = document.getElementById('info'), bar = document.getElementById('hBar'); if (!el || !bar) return;
    if (!H.mode || G.innerWidth <= 760) { el.style.top = ''; el.style.maxHeight = ''; return; }
    const top = bar.offsetTop + bar.offsetHeight + 10;
    el.style.top = top + 'px'; el.style.maxHeight = `calc(100% - ${top + 14}px)`;
  }
  function buildIntro() {
    const vac = H.plots.filter(available).sort((a, b) => (b.score || 0) - (a.score || 0)), st = H.stats && H.stats.stats, hp = housingProps();
    return head(h('build'), tag('model', 'Модельдік телім') + tag('osm', 'OSM')) +
      `<p class="lead sm">Картадан <b class="g">жасыл</b> бос телімді таңдаңыз. Қызыл телімдер, бар ғимараттар және жолдар бұл режимде таңдалмайды.</p>
      <h4 class="hh4">Бос телімдер (${vac.length}) — тұруға ыңғайлылығы бойынша</h4>
      <div class="hlist">${vac.map((p) => `<button class="hli vac" data-plot="${esc(p.id)}"><span>${esc(p.id)}${p.id === H.best ? ' <em class="best">★ Ең ыңғайлы</em>' : ''}</span><small><b class="sc ${scCls(p.score)}">${p.score}/100</b> · ${fmtM2(p.area)}</small></button>`).join('') || '<p class="hn">Модель бойынша бос телім қалмады.</p>'}</div>
      ${hp.length ? `<h4 class="hh4">Жобаланған үйлер (${hp.length})</h4><div class="hlist">${hp.map((p) => `<div class="hprop"><div><b>${esc(p.name || p.id)}</b><span>${p.floors} қабат</span></div><div class="row"><button class="btn sm" data-hprop="${esc(p.id)}">Ашу</button><button class="btn sm dng" data-hremove="${esc(p.id)}">Алып тастау</button></div></div>`).join('')}</div>` : ''}
      <p class="hn"><b>Қолжетімділік ұпайы</b> — аялдама, саябақ, мектеп, емхана, дүкенге жаяу уақыттың жоспарлау бағдарларына сәйкестігі (модель есебі). Телім мәртебесі — модельдік: OSM-дағы ғимарат, жол, су және жасыл аймақтар бойынша белгіленді${st ? ` (ұяшық: ${st.cells}; бос: ${st.vacant}; бос емес: ${st.occupied}; қолжетімсіз: ${st.unavailable})` : ''}. Нақты мәртебе үшін жер кадастры қажет.</p>${dates()}`;
  }
  function viewIntro() {
    const focus = Geo.toXY(C.district.focus);
    const items = [...H.D.buildings.values()].filter((b) => b.res).map((b) => ({ b, l: L.listingFor(b) })).filter((x) => x.l && (H.filter === 'all' || x.l.type === H.filter)).sort((a, b) => Geo.dist(a.b.c, focus) - Geo.dist(b.b.c, focus));
    return head(h('view'), tag('osm', 'Ғимараттар: OSM') + tag('model', 'Хабарландырулар: модельдік дерек')) +
      `<p class="lead sm">Тұрғын үйді басыңыз: мекенжайы, хабарландыруы және ең жақын аялдама, саябақ, мектеп, емхана, дүкенге дейінгі жол көрсетіледі. Демо аудан сыртындағы үйді басқанда сол маңай OSM-нан жүктеледі.</p>
      <h4 class="hh4">${esc(H.filter === 'all' ? 'Хабарландырулары бар үйлер' : h(H.filter))} (${items.length})</h4>
      <div class="hlist">${items.slice(0, 30).map((x) => `<button class="hli ${x.l.type}" data-home="${esc(x.b.id)}"><span>${esc(x.b.addr || x.b.name || 'Мекенжайсыз үй · ' + x.b.osm)}</span><small>${esc(h(x.l.type))} · ${x.l.area} м²</small></button>`).join('') || '<p class="hn">Хабарландыру жоқ.</p>'}</div>${dates()}`;
  }
  function floorsBox(p) {
    const fp = P.fitFootprint(p.xy, H.floors);
    return `<div class="hplace"><h4 class="hh4" style="margin-top:0">Тұрғын үй жобалау</h4>
      <div class="hfl"><button data-hfl="-1" aria-label="Қабатты азайту">−</button><output id="hFlOut">${H.floors} <small>қабат</small></output><button data-hfl="1" aria-label="Қабатты көбейту">+</button></div>
      <input type="range" id="hFlRange" min="2" max="16" step="1" value="${H.floors}" aria-label="${esc(h('floors'))}">
      <p class="hn" id="hFpNote">${fpText(fp)}</p>
      <button class="btn pri" id="hPlace" ${fp ? '' : 'disabled'}>${esc(h('place'))}</button></div>`;
  }
  function fpText(fp) {
    if (!fp) return 'Бұл қабат санымен ғимарат іздері телімге сыймайды.';
    return `Іздер: ${fp.L} × ${fp.W} м (${fmtM2(fp.area)}), шекарадан ${P.SETBACK} м шегініс · биіктігі ≈ ${Q.n(H.floors * 3.3, 1)} м. Үй «Құрылыс симуляторы» жобасы ретінде қосылады: Көлік AI, бюджет және басқа модульдер оны есепке алады.`;
  }
  function plotCard(s) {
    const p = s.plot;
    return head('Телім ' + p.id, tag('vac', 'Бос · таңдауға болады') + tag('model', 'Модельдік телім')) +
      row('Телім ауданы', fmtM2(p.area), 'EST', 'модельдік контур бойынша') +
      row('Қолжетімділік ұпайы', `<span class="sc ${scCls(p.score)}">${p.score}/100</span>`, 'MODEL', '5 қызметке жаяу уақыт' + (p.id === H.best ? ' · ★ ең ыңғайлы телім' : '')) +
      row('Мәртебе негіздемесі', esc(p.reason), null) +
      floorsBox(p) + accessBlock(H.acc, s.cats);
  }
  function homeCard(s) {
    const b = s.b, l = s.lst;
    const hTxt = b.hSrc === 'height' ? [Q.n(b.h, 1) + ' м', 'OPEN', 'OSM height тегі'] : b.hSrc === 'levels' ? ['≈ ' + Q.n(b.h, 1) + ' м', 'EST', 'бағалау: ' + b.levels + ' қабат × 3,66 м'] : [null, 'EST', '3D үшін 5 м әдепкі мән (болжам)'];
    const listing = l ? `<div class="hplace"><div class="htags">${tag(l.type, h(l.type))}${tag('model', 'Модельдік дерек')}</div>
        ${row('Нысан', esc(l.rooms + ' бөлмелі ' + l.kind + (l.floor ? ', ' + l.floor + ' қабат' : '')), null)}
        ${row('Аудан', Q.n(l.area) + ' м²', null)}
        ${row(l.type === 'sale' ? 'Бағасы' : 'Айлық жалдау', esc(L.money(l.price)) + (l.perM2 ? ` <em class="hnote">≈ ${esc(L.money(l.perM2))}/м²</em>` : ''), null)}
        <p class="hn">Нақты хабарландыру емес: демо үшін OSM идентификаторынан жасалған үлгі.</p></div>` : row('Хабарландыру', '<i class="na">Хабарландыру жоқ</i>', null);
    return head(s.title, tag('osm', 'OSM ' + b.osm) + (b.res === 'landuse' ? tag('est', 'Тұрғын үй — landuse бойынша') : '')) +
      row('Мекенжай', b.addr ? esc(b.addr) : null, b.addr ? 'OPEN' : null) + (b.name ? row('Атауы', esc(b.name), 'OPEN') : '') +
      row('Ғимарат түрі', esc(b.kind), 'OPEN', 'OSM building тегі') + row('Қабат саны', b.levels ? Q.n(b.levels) : null, b.levels ? 'OPEN' : null) +
      row('Биіктігі', hTxt[0], hTxt[1], hTxt[2]) + row('Іздер ауданы', fmtM2(b.area), 'EST', 'OSM контуры бойынша') +
      listing + accessBlock(H.acc, s.cats);
  }
  function proposalCard(s) {
    const p = s.prop, d = s.d;
    return head(p.name || 'Жобаланған үй', tag('prop', 'Жоба · Құрылыс симуляторы') + tag('bad', 'Телім ' + p.hPlot + ' енді бос емес')) +
      `<div class="hok"><b>✓ Үй орналастырылды</b>
      ${row('Қабат саны', d.floors + ' қабат · ≈ ' + Q.n(d.height, 1) + ' м', 'PROPOSED')}
      ${row('Іздер', Q.n(d.w, 1) + ' × ' + Q.n(d.l, 1) + ' м · ' + fmtM2(d.area), 'PROPOSED')}
      ${row('Жалпы аудан', fmtM2(d.gfa), 'EST')}
      ${row('Пәтер саны', '≈ ' + Q.n(Math.round(d.units)), 'EST')}
      ${row('Тұрғындар', '≈ ' + Q.n(Math.round(d.pop)), 'EST')}
      ${row('Құрылыс құны', Q.kzt(d.capex), 'EST')}
      <p class="hn">Іздер телім шекарасынан ${P.SETBACK} м ішке орналастырылды; орналастыру алдында телім мәртебесі мен геометриясы қайта тексерілді.</p>
      <div class="row wrap"><button class="btn sm" data-hsim="${esc(p.id)}">${esc(h('openSim'))}</button><button class="btn sm dng" data-hremove="${esc(p.id)}">${esc(h('remove'))}</button></div></div>` +
      accessBlock(H.acc, s.cats);
  }
  function bindInfo(el) {
    const x = el.querySelector('[data-hx]'); if (x) x.onclick = () => (H.sel ? clearSel() : setMode(null));
    el.querySelectorAll('[data-plot]').forEach((b) => {
      b.onclick = () => selectPlot(plotById(b.dataset.plot), { fly: true });
      b.onfocus = b.onmouseenter = () => fs('qh-plots', 'focus', b.dataset.plot);
      b.onblur = b.onmouseleave = () => fs('qh-plots', 'focus', null);
    });
    el.querySelectorAll('[data-home]').forEach((b) => { b.onclick = () => selectHome(H.D.buildings.get(b.dataset.home), { fly: true }); });
    el.querySelectorAll('[data-hremove]').forEach((b) => { b.onclick = () => removeProposal(b.dataset.hremove); });
    el.querySelectorAll('[data-hprop]').forEach((b) => { b.onclick = () => { const p = (Q.S.proposals || []).find((q) => q.id === b.dataset.hprop); if (p) selectProposal(p, { fly: true }); }; });
    el.querySelectorAll('[data-hsim]').forEach((b) => { b.onclick = () => { const id = b.dataset.hsim; setMode(null); Q.S.selId = id; Q.open('build'); Q.changed(); }; });
    el.querySelectorAll('[data-hretry]').forEach((b) => { b.onclick = () => ensureData(true).then((ok) => { if (ok) { pushPlots(); pushBuildings(); renderInfo(); } }); });
    el.querySelectorAll('[data-route]').forEach((b) => {
      b.onclick = () => {
        H.routeCat = b.dataset.route; showSelOnMap();
        el.querySelectorAll('[data-route]').forEach((o) => { const on = o.dataset.route === H.routeCat; o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); });
        const r = H.acc.items[H.routeCat], line = r && (r.route || (r.target ? [H.acc.origin, r.target] : null));
        if (line) { const bb = Geo.bbox(line); mm().fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], { padding: { top: 80, bottom: 80, left: G.innerWidth > 900 ? 440 : 40, right: G.innerWidth > 900 ? 380 : 40 }, maxZoom: 17, pitch: Math.max(mm().getPitch(), 45), duration: 1100 }); }
      };
    });
    const rng = el.querySelector('#hFlRange');
    if (rng) {
      const set = (v) => { H.floors = Math.max(2, Math.min(16, v)); const fp = P.fitFootprint(H.sel.plot.xy, H.floors); rng.value = H.floors; el.querySelector('#hFlOut').innerHTML = H.floors + ' <small>қабат</small>'; el.querySelector('#hFpNote').textContent = fpText(fp); el.querySelector('#hPlace').disabled = !fp; };
      rng.oninput = () => set(+rng.value);
      el.querySelectorAll('[data-hfl]').forEach((b) => { b.onclick = () => set(H.floors + +b.dataset.hfl); });
      el.querySelector('#hPlace').onclick = place;
    }
  }

  /* ---------- Eco AI inside the original ЭКО AI panel ---------- */
  function runEco() {
    if (!H.sel || !H.acc) return;
    const facts = EA.buildFacts(Object.assign({ osmBase: H.D.meta.osmBase }, H.sel), H.acc);
    const title = H.sel.title;
    EA.analyse(facts, (state) => { H.eco = Object.assign({ title }, state); refreshEco(); });
  }
  function ecoInner() {
    const e = H.eco;
    const pill = !H.sel || !e ? '<span class="hpill">Күтуде</span>' : e.status === 'loading' ? '<span class="hpill busy">Талдап жатыр…</span>' : e.status === 'ok' ? '<span class="hpill ai">AI жауабы</span>' : `<span class="hpill off">${e.status === 'unavailable' ? 'AI қосылмаған' : e.status === 'rejected' ? 'AI жауабы қабылданбады' : 'AI қатесі'}</span>`;
    const top = `<div class="row sb"><h4>Eco AI · таңдалған орын</h4>${pill}</div>`;
    if (!H.sel || !e) {
      return top + `<p class="sm">Картадағы «Үй салу» немесе «Үйлерді қарау» режимінде телімді не үйді таңдаңыз. Eco AI сол орыннан қоғамдық көлікке, жасыл аймаққа және күнделікті қызметтерге жету қаншалықты оңай екенін қолданба есептеген қашықтықтар негізінде түсіндіреді.</p>
        <div class="row wrap"><button class="btn sm" data-hm="build">${esc(h('build'))}</button><button class="btn sm" data-hm="view">${esc(h('view'))}</button></div>`;
    }
    const where = `<p class="hwhere">Талданған орын: <b>${esc(e.title)}</b></p>`;
    const txt = (c) => `<div class="heco-t"><p>${esc(c.conclusion)}</p><p class="imp"><b>Ұсыныс:</b> ${esc(c.improvement)}</p></div><p class="hn">${esc(c.data_note)}</p>`;
    if (e.status === 'loading') return top + where + `<div class="hst"><i class="spin"></i>Eco AI таңдалған орынды талдап жатыр…</div>`;
    if (e.status === 'ok') return top + where + txt(e.answer) + `<p class="hn">AI: ${esc(e.source)}. Мәтіндегі әр қашықтық пен уақыт картада есептелген мәндермен автоматты түрде тексерілді.</p>`;
    return top + where + `<p class="warn w-warn">${esc(e.message)}</p><p class="hlbl">Есептелген қорытынды ${Q.badge('RULE')}</p>` + txt(e.computed);
  }
  function refreshEco() {
    const el = document.getElementById('hEcoCard'); if (!el) return;
    el.innerHTML = ecoInner();
    el.querySelectorAll('[data-hm]').forEach((b) => { b.onclick = () => setMode(b.dataset.hm); });
  }
  const V = Q.views;
  if (V && V.eco) {
    const f0 = V.eco.form, b0 = V.eco.bind;
    V.eco.form = () => `<section class="card heco" id="hEcoCard"></section>` + (f0 ? f0() : '');
    V.eco.bind = (el) => { if (b0) b0(el); refreshEco(); };
  }

  /* ---------- hooks into the original app ---------- */
  H.heightAt = (ll) => {      // OSM height source for a clicked building, when that area is loaded
    if (!H.D) return null; const p = Geo.toXY(ll);
    for (const b of H.D.buildings.values()) if (Geo.bboxHit(b.bb, [p[0], p[1], p[0], p[1]], 1) && Geo.pipPoly(p, b.xy)) return { h: b.h, src: b.hSrc, levels: b.levels };
    return null;
  };
  const changed0 = Q.changed;
  Q.changed = function () {
    const r = changed0.apply(this, arguments);
    if (H.layers && H.D) {
      pushPlots();
      if (H.sel && H.sel.kind === 'proposal' && !(Q.S.proposals || []).some((p) => p.id === H.sel.id)) { clearSel(true); renderInfo(); refreshEco(); }
      else if (H.sel && H.sel.kind === 'plot' && !available(H.sel.plot)) { clearSel(true); renderInfo(); refreshEco(); }
    }
    return r;
  };
  const open0 = Q.open;
  Q.open = function (k) { const r = open0.apply(this, arguments); if (H.mode && k !== 'present') { renderInfo(); renderBar(); } return r; };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && H.mode) setTimeout(() => { if (H.sel) clearSel(); else renderInfo(); }, 0); });
  document.addEventListener('DOMContentLoaded', () => {
    const st0 = Q.setTheme; if (st0) Q.setTheme = function () { const r = st0.apply(this, arguments); applyVisibility(); return r; };
    const sl0 = Q.setLang; if (sl0) Q.setLang = function () { const r = sl0.apply(this, arguments); renderBar(); if (H.mode) renderInfo(); return r; };
    renderBar();
    G.addEventListener('resize', placeInfo);
  });
  H._t = { place, selectPlot, selectHome, selectProposal, removeProposal, available, plotById, ensureData, housingProps };
})(window);
