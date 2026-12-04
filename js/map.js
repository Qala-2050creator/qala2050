/* QALA 2050 — 3D map (MapLibre GL JS + OpenFreeMap vector tiles + QALA overlay layers). */
(function (G) {
  'use strict';
  const C = G.QConfig, Geo = G.QGeo;
  const NAME = ['coalesce', ['get', 'name:kk'], ['get', 'name']];
  const F_REG = ['Noto Sans Regular'], F_BOLD = ['Noto Sans Bold'], F_IT = ['Noto Sans Italic'];
  let map = null, mode = 'build', filter = 'all';
  const st = { hoverPlot: null, hoverBld: null, selPlot: null, selBld: null, selProp: null, focusPlot: null };
  const handlers = {};
  const on = (ev, fn) => { handlers[ev] = fn; };
  const emit = (ev, ...a) => handlers[ev] && handlers[ev](...a);
  const tileInfo = { date: null, version: null, attribution: null, ok: null };
  const sat = { on: false, year: null, state: 'idle' };          // idle | probing | ok | failed

  /* ---------- library loading ---------- */
  function loadCSS(href) { return new Promise((res) => { const l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.onload = res; l.onerror = res; document.head.appendChild(l); }); }
  function loadJS(src) { return new Promise((res, rej) => { const s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = () => rej(new Error('load ' + src)); document.head.appendChild(s); }); }
  async function ensureLib() {
    if (G.maplibregl) return G.maplibregl;
    for (const c of C.maplibre) {
      try { await Promise.all([loadJS(c.js), loadCSS(c.css)]); if (G.maplibregl) return G.maplibregl; } catch (e) { /* next mirror */ }
    }
    throw new Error('MapLibre GL JS жүктелмеді');
  }

  /* ---------- base style: OpenFreeMap / OpenMapTiles schema, QALA colours ---------- */
  const RW = (k, add = 0) => ['interpolate', ['exponential', 1.6], ['zoom'],
    11, ['+', add / 3, ['*', k, ['match', ['get', 'class'], ['motorway', 'trunk'], 1.8, 'primary', 1.5, 'secondary', 1.2, 'tertiary', 0.9, ['minor', 'service'], 0.4, 0.3]]],
    18, ['+', add, ['*', k, ['match', ['get', 'class'], ['motorway', 'trunk'], 30, 'primary', 26, 'secondary', 22, 'tertiary', 18, 'minor', 13, 'service', 8, 4]]]];
  const ROADS = ['match', ['get', 'class'], ['motorway', 'trunk', 'primary', 'secondary', 'tertiary', 'minor', 'service'], true, false];
  const ROAD_COL = ['match', ['get', 'class'], ['motorway', 'trunk'], '#f2b65c', 'primary', '#f7cd7e', 'secondary', '#fbe0a3', '#ffffff'];
  function style() {
    return {
      version: 8, name: 'QALA 2050', glyphs: C.tiles.glyphs,
      light: { anchor: 'viewport', color: '#ffffff', intensity: 0.38, position: [1.25, 205, 35] },
      sky: { 'sky-color': '#bcd9f0', 'horizon-color': '#efeae1', 'fog-color': '#efeae1', 'sky-horizon-blend': 0.55, 'horizon-fog-blend': 0.7, 'fog-ground-blend': 0.85, 'atmosphere-blend': ['interpolate', ['linear'], ['zoom'], 10, 1, 15, 0.4] },
      sources: { omt: { type: 'vector', url: C.tiles.tilejson } },
      layers: [
        { id: 'bg', type: 'background', paint: { 'background-color': '#efebe3' } },
        { id: 'landcover', type: 'fill', source: 'omt', 'source-layer': 'landcover', paint: { 'fill-color': ['match', ['get', 'class'], 'wood', '#d3e2c3', 'grass', '#dfe9cf', 'farmland', '#e9e6d0', 'sand', '#ece2c8', 'wetland', '#d6e6df', '#e3e8d6'], 'fill-opacity': 0.75 } },
        { id: 'landuse', type: 'fill', source: 'omt', 'source-layer': 'landuse', paint: { 'fill-color': ['match', ['get', 'class'], 'residential', '#ebe5d9', ['commercial', 'retail'], '#efe2da', 'industrial', '#e4e0da', 'cemetery', '#dbe3d1', ['school', 'university', 'college', 'kindergarten'], '#f1e5cc', 'hospital', '#f2dfdf', ['stadium', 'pitch', 'playground'], '#dde9cd', '#ebe6de'], 'fill-opacity': 0.85 } },
        { id: 'park', type: 'fill', source: 'omt', 'source-layer': 'park', paint: { 'fill-color': '#c9dfb4', 'fill-opacity': 0.9 } },
        { id: 'park-line', type: 'line', source: 'omt', 'source-layer': 'park', minzoom: 13, paint: { 'line-color': '#9fc287', 'line-width': 0.8 } },
        { id: 'water', type: 'fill', source: 'omt', 'source-layer': 'water', paint: { 'fill-color': '#7fbde6' } },
        { id: 'waterway', type: 'line', source: 'omt', 'source-layer': 'waterway', paint: { 'line-color': '#7fbde6', 'line-width': ['interpolate', ['linear'], ['zoom'], 10, ['match', ['get', 'class'], 'river', 2, 'canal', 1, 0.5], 17, ['match', ['get', 'class'], 'river', 10, 'canal', 5, 2]] } },
        { id: 'path', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 14, filter: ['match', ['get', 'class'], ['path', 'track'], true, false], paint: { 'line-color': '#b8a78a', 'line-width': ['interpolate', ['linear'], ['zoom'], 14, 0.6, 18, 2.2], 'line-dasharray': [2, 1.6] } },
        { id: 'rail', type: 'line', source: 'omt', 'source-layer': 'transportation', minzoom: 11, filter: ['==', ['get', 'class'], 'rail'], paint: { 'line-color': '#a29b91', 'line-width': 1.4, 'line-dasharray': [3, 2] } },
        { id: 'road-case', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['all', ROADS, ['!=', ['get', 'brunnel'], 'bridge']], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#d2c6b3', 'line-width': RW(1.15), 'line-gap-width': 0 } },
        { id: 'road', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['all', ROADS, ['!=', ['get', 'brunnel'], 'bridge']], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ROAD_COL, 'line-width': RW(0.85) } },
        { id: 'bridge-case', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['all', ROADS, ['==', ['get', 'brunnel'], 'bridge']], layout: { 'line-join': 'round' }, paint: { 'line-color': '#4b4239', 'line-width': RW(1.15, 4) } },
        { id: 'bridge', type: 'line', source: 'omt', 'source-layer': 'transportation', filter: ['all', ROADS, ['==', ['get', 'brunnel'], 'bridge']], layout: { 'line-join': 'round' }, paint: { 'line-color': ROAD_COL, 'line-width': RW(0.85) } },
        { id: 'bld-tiles', type: 'fill-extrusion', source: 'omt', 'source-layer': 'building', minzoom: 13, filter: ['!=', ['get', 'hide_3d'], true], paint: { 'fill-extrusion-color': ['interpolate', ['linear'], ['coalesce', ['get', 'render_height'], 5], 4, '#e4ddd0', 20, '#d4cbbb', 60, '#bfb4a2'], 'fill-extrusion-height': ['interpolate', ['linear'], ['zoom'], 13, 0, 13.8, ['coalesce', ['get', 'render_height'], 5]], 'fill-extrusion-base': ['coalesce', ['get', 'render_min_height'], 0], 'fill-extrusion-opacity': 0.9 } },
        { id: 'water-name', type: 'symbol', source: 'omt', 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'Point'], layout: { 'text-field': NAME, 'text-font': F_IT, 'text-size': 13, 'text-letter-spacing': 0.15 }, paint: { 'text-color': '#24618c', 'text-halo-color': 'rgba(255,255,255,.8)', 'text-halo-width': 1.4 } },
        { id: 'water-name-l', type: 'symbol', source: 'omt', 'source-layer': 'water_name', filter: ['==', ['geometry-type'], 'LineString'], layout: { 'text-field': NAME, 'text-font': F_IT, 'text-size': 13, 'symbol-placement': 'line', 'text-letter-spacing': 0.15 }, paint: { 'text-color': '#24618c', 'text-halo-color': 'rgba(255,255,255,.8)', 'text-halo-width': 1.4 } },
        { id: 'waterway-name', type: 'symbol', source: 'omt', 'source-layer': 'waterway', minzoom: 12, filter: ['==', ['get', 'class'], 'river'], layout: { 'text-field': NAME, 'text-font': F_IT, 'text-size': 14, 'symbol-placement': 'line', 'text-letter-spacing': 0.18 }, paint: { 'text-color': '#24618c', 'text-halo-color': 'rgba(255,255,255,.85)', 'text-halo-width': 1.5 } },
        { id: 'road-name', type: 'symbol', source: 'omt', 'source-layer': 'transportation_name', minzoom: 14, layout: { 'text-field': NAME, 'text-font': F_REG, 'text-size': ['interpolate', ['linear'], ['zoom'], 14, 10.5, 18, 13.5], 'symbol-placement': 'line', 'text-max-angle': 30 }, paint: { 'text-color': '#4a4239', 'text-halo-color': '#fffdf8', 'text-halo-width': 1.4 } },
        { id: 'housenum', type: 'symbol', source: 'omt', 'source-layer': 'housenumber', minzoom: 17.2, layout: { 'text-field': ['get', 'housenumber'], 'text-font': F_REG, 'text-size': 10.5 }, paint: { 'text-color': '#6f655a', 'text-halo-color': 'rgba(255,253,248,.9)', 'text-halo-width': 1.2 } },
        { id: 'place-sub', type: 'symbol', source: 'omt', 'source-layer': 'place', minzoom: 11.5, filter: ['match', ['get', 'class'], ['suburb', 'neighbourhood', 'quarter'], true, false], layout: { 'text-field': NAME, 'text-font': F_BOLD, 'text-size': ['interpolate', ['linear'], ['zoom'], 12, 11, 16, 14], 'text-transform': 'uppercase', 'text-letter-spacing': 0.08, 'text-max-width': 8 }, paint: { 'text-color': '#6b5f52', 'text-halo-color': 'rgba(255,253,248,.9)', 'text-halo-width': 1.6 } },
        { id: 'place-city', type: 'symbol', source: 'omt', 'source-layer': 'place', maxzoom: 14, filter: ['match', ['get', 'class'], ['city', 'town'], true, false], layout: { 'text-field': NAME, 'text-font': F_BOLD, 'text-size': 18 }, paint: { 'text-color': '#1d1b19', 'text-halo-color': 'rgba(255,253,248,.95)', 'text-halo-width': 2 } }
      ]
    };
  }

  /* ---------- canvas icons ---------- */
  function iconBus(dpr) {
    const s = 22 * dpr, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
    x.fillStyle = '#1f2937'; x.strokeStyle = '#fff'; x.lineWidth = 1.5 * dpr; rr(x, 1 * dpr, 1 * dpr, s - 2 * dpr, s - 2 * dpr, 5 * dpr); x.fill(); x.stroke();
    x.fillStyle = '#fff'; rr(x, 5.5 * dpr, 4.5 * dpr, 11 * dpr, 11 * dpr, 2 * dpr); x.fill();
    x.fillStyle = '#1f2937'; x.fillRect(7 * dpr, 6.2 * dpr, 8 * dpr, 4 * dpr);
    x.beginPath(); x.arc(8.2 * dpr, 13 * dpr, 1 * dpr, 0, 7); x.arc(13.8 * dpr, 13 * dpr, 1 * dpr, 0, 7); x.fill();
    x.fillStyle = '#fff'; x.fillRect(6.5 * dpr, 15.5 * dpr, 2 * dpr, 2 * dpr); x.fillRect(13.5 * dpr, 15.5 * dpr, 2 * dpr, 2 * dpr);
    return x.getImageData(0, 0, s, s);
  }
  function iconHatch(dpr) {
    const s = 12 * dpr, c = document.createElement('canvas'); c.width = c.height = s; const x = c.getContext('2d');
    x.strokeStyle = 'rgba(185,28,28,.75)'; x.lineWidth = 1.6 * dpr;
    for (let k = -s; k <= s; k += 6 * dpr) { x.beginPath(); x.moveTo(k, s); x.lineTo(k + s, 0); x.stroke(); }
    return x.getImageData(0, 0, s, s);
  }
  function rr(x, a, b, w, h, r) { x.beginPath(); x.moveTo(a + r, b); x.arcTo(a + w, b, a + w, b + h, r); x.arcTo(a + w, b + h, a, b + h, r); x.arcTo(a, b + h, a, b, r); x.arcTo(a, b, a + w, b, r); x.closePath(); }

  /* ---------- overlay layers ---------- */
  const EMPTY = { type: 'FeatureCollection', features: [] };
  function addOverlays() {
    const dpr = Math.min(2, G.devicePixelRatio || 1);
    if (!map.hasImage('qbus')) map.addImage('qbus', iconBus(dpr), { pixelRatio: dpr });
    if (!map.hasImage('qhatch')) map.addImage('qhatch', iconHatch(dpr), { pixelRatio: dpr });
    const src = (id, promote) => map.addSource(id, Object.assign({ type: 'geojson', data: EMPTY }, promote ? { promoteId: 'fid' } : {}));
    // text labels live in their own sources: if glyphs fail to load, only the labels are lost, not the geometry
    ['q-district', 'q-district-pt', 'q-route', 'q-near', 'q-near-pt', 'q-origin', 'q-bus', 'q-plots-pt', 'q-shed', 'q-poi'].forEach((s) => src(s));
    ['q-plots', 'q-bld', 'q-prop'].forEach((s) => src(s, true));
    const before = 'bld-tiles';
    map.addLayer({ id: 'q-district-line', type: 'line', source: 'q-district', paint: { 'line-color': '#1d1b19', 'line-width': 1.6, 'line-dasharray': [3, 2.5], 'line-opacity': 0.55 } }, before);
    map.addLayer({ id: 'q-plots-fill', type: 'fill', source: 'q-plots', paint: {
      'fill-color': ['match', ['get', 'status'], 'vacant', '#16a34a', '#dc2626'],
      'fill-opacity': ['case', ['==', ['get', 'status'], 'vacant'], ['case', ['boolean', ['feature-state', 'sel'], false], 0.72, ['boolean', ['feature-state', 'hover'], false], 0.62, ['boolean', ['feature-state', 'focus'], false], 0.62, 0.42], 0.2] } }, before);
    map.addLayer({ id: 'q-plots-hatch', type: 'fill', source: 'q-plots', filter: ['!=', ['get', 'status'], 'vacant'], paint: { 'fill-pattern': 'qhatch', 'fill-opacity': 0.9 } }, before);
    map.addLayer({ id: 'q-plots-line', type: 'line', source: 'q-plots', paint: {
      'line-color': ['case', ['boolean', ['feature-state', 'sel'], false], '#111827', ['==', ['get', 'status'], 'vacant'], '#15803d', '#b91c1c'],
      'line-width': ['case', ['boolean', ['feature-state', 'sel'], false], 4, ['any', ['boolean', ['feature-state', 'hover'], false], ['boolean', ['feature-state', 'focus'], false]], 3.2, 1.4] } }, before);
    map.addLayer({ id: 'q-shed', type: 'line', source: 'q-shed', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': ['match', ['get', 'band'], 0, '#1e3a8a', 1, '#2f6fde', '#9db7f5'], 'line-width': ['interpolate', ['linear'], ['zoom'], 13, 1.5, 17, ['match', ['get', 'band'], 0, 5, 1, 4, 3]], 'line-opacity': 0.85 } }, before);
    map.addLayer({ id: 'q-route-case', type: 'line', source: 'q-route', layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#fff', 'line-width': 9, 'line-opacity': 0.95 } }, before);
    map.addLayer({ id: 'q-route-net', type: 'line', source: 'q-route', filter: ['==', ['get', 'method'], 'network'], layout: { 'line-join': 'round', 'line-cap': 'round' }, paint: { 'line-color': '#1d1b19', 'line-width': 5 } }, before);
    map.addLayer({ id: 'q-route-str', type: 'line', source: 'q-route', filter: ['==', ['get', 'method'], 'straight'], paint: { 'line-color': '#b45309', 'line-width': 3.5, 'line-dasharray': [1.5, 1.5] } }, before);
    map.addLayer({ id: 'q-bld', type: 'fill-extrusion', source: 'q-bld', paint: { 'fill-extrusion-color': bldColor(), 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': ['get', 'base'], 'fill-extrusion-opacity': 0.95 } });
    map.addLayer({ id: 'q-prop', type: 'fill-extrusion', source: 'q-prop', paint: { 'fill-extrusion-color': ['case', ['boolean', ['feature-state', 'sel'], false], '#1e3a8a', '#2563eb'], 'fill-extrusion-height': ['get', 'h'], 'fill-extrusion-base': 0, 'fill-extrusion-opacity': 0.96 } });
    map.addLayer({ id: 'q-bus', type: 'symbol', source: 'q-bus', minzoom: 13.5, layout: { 'icon-image': 'qbus', 'icon-size': ['interpolate', ['linear'], ['zoom'], 13.5, 0.7, 17, 1.05], 'icon-allow-overlap': true, 'icon-pitch-alignment': 'viewport' } });
    map.addLayer({ id: 'q-poi', type: 'circle', source: 'q-poi', minzoom: 14.8, paint: { 'circle-radius': ['interpolate', ['linear'], ['zoom'], 15, 3, 18, 6], 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 1.5, 'circle-pitch-alignment': 'map' } });
    map.addLayer({ id: 'q-near', type: 'circle', source: 'q-near', paint: { 'circle-radius': 9, 'circle-color': ['get', 'color'], 'circle-stroke-color': '#fff', 'circle-stroke-width': 2.5, 'circle-pitch-alignment': 'viewport' } });
    map.addLayer({ id: 'q-near-t', type: 'symbol', source: 'q-near-pt', layout: { 'text-field': ['get', 'n'], 'text-font': F_BOLD, 'text-size': 11, 'text-allow-overlap': true }, paint: { 'text-color': '#fff' } });
    map.addLayer({ id: 'q-origin', type: 'circle', source: 'q-origin', paint: { 'circle-radius': 7, 'circle-color': '#1d4ed8', 'circle-stroke-color': '#fff', 'circle-stroke-width': 3, 'circle-pitch-alignment': 'viewport' } });
    map.addLayer({ id: 'q-plots-label', type: 'symbol', source: 'q-plots-pt', minzoom: 15.3, layout: { 'text-field': ['get', 'fid'], 'text-font': F_BOLD, 'text-size': 11.5, 'text-allow-overlap': false }, paint: { 'text-color': ['match', ['get', 'status'], 'vacant', '#14532d', '#7f1d1d'], 'text-halo-color': 'rgba(255,255,255,.9)', 'text-halo-width': 1.4 } });
    map.addLayer({ id: 'q-district-label', type: 'symbol', source: 'q-district-pt', minzoom: 12.5, maxzoom: 15.2, layout: { 'text-field': ['get', 'label'], 'text-font': F_BOLD, 'text-size': 13, 'symbol-placement': 'point' }, paint: { 'text-color': '#1e3a8a', 'text-halo-color': 'rgba(255,255,255,.95)', 'text-halo-width': 2 } });
    const b = C.district.bbox;
    setData('q-district', { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]], [b[0], b[1]]] } }] });
    setData('q-district-pt', { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { label: 'Демо ауданы · ' + C.district.name }, geometry: { type: 'Point', coordinates: [(b[0] + b[2]) / 2, b[3]] } }] });
    applyMode();
  }
  function bldColor() {
    const base = ['match', ['get', 'res'], 0, '#d9d5cd', '#ead9bb'];
    let col = base;
    if (mode === 'view') {
      if (filter === 'sale') col = ['case', ['==', ['get', 'lst'], 'sale'], '#f59e0b', ['==', ['get', 'res'], 0], '#e3e0da', '#efe8dc'];
      else if (filter === 'rent') col = ['case', ['==', ['get', 'lst'], 'rent'], '#14b8a6', ['==', ['get', 'res'], 0], '#e3e0da', '#efe8dc'];
      else col = ['match', ['get', 'lst'], 'sale', '#f59e0b', 'rent', '#14b8a6', base];
    }
    return ['case', ['boolean', ['feature-state', 'sel'], false], '#1d4ed8', ['boolean', ['feature-state', 'hover'], false], '#9cb8f6', col];
  }
  function applyMode() {
    if (!map || !map.getLayer('q-plots-fill')) return;
    const vis = mode === 'build' ? 'visible' : 'none';
    ['q-plots-fill', 'q-plots-hatch', 'q-plots-line', 'q-plots-label'].forEach((l) => map.setLayoutProperty(l, 'visibility', vis));
    map.setPaintProperty('q-bld', 'fill-extrusion-color', bldColor());
  }
  function setMode(m, f) { mode = m; if (f) filter = f; applyMode(); }
  function setFilter(f) { filter = f; applyMode(); }
  function setData(id, fc) { const s = map && map.getSource(id); if (s) s.setData(fc); }

  /* ---------- data → features ---------- */
  function buildingsFC(D, listingFor) {
    const feats = [];
    for (const b of D.buildings.values()) {
      const outer = Geo.offsetRing(b.xy[0], 0.6).map(Geo.toLL); outer.push(outer[0]);
      const rings = [outer].concat(b.ll.slice(1));
      const lst = listingFor(b);
      feats.push({ type: 'Feature', properties: { fid: b.id, res: b.res === 'tag' ? 1 : b.res === 'landuse' ? 2 : 0, lst: lst ? lst.type : '', h: Math.round((b.h + 0.6) * 10) / 10, base: Math.round((b.minH || 0) * 10) / 10 }, geometry: { type: 'Polygon', coordinates: rings } });
    }
    return { type: 'FeatureCollection', features: feats };
  }
  const plotsFC = (plots, builtIds) => ({ type: 'FeatureCollection', features: plots.map((p) => ({ type: 'Feature', properties: { fid: p.id, status: builtIds.has(p.id) ? 'built' : p.status }, geometry: { type: 'Polygon', coordinates: [p.ll] } })) });
  const propsFC = (list) => ({ type: 'FeatureCollection', features: list.map((p) => ({ type: 'Feature', properties: { fid: p.id, h: p.height }, geometry: { type: 'Polygon', coordinates: [p.fpLL] } })) });
  const busFC = (D) => ({ type: 'FeatureCollection', features: [...D.pois.values()].filter((p) => p.cat === 'bus').map((p) => ({ type: 'Feature', properties: { name: p.name }, geometry: { type: 'Point', coordinates: p.ll } })) });

  function setBuildings(D, listingFor) { setData('q-bld', buildingsFC(D, listingFor)); }
  function setPlots(plots, builtIds) {
    setData('q-plots', plotsFC(plots, builtIds));
    setData('q-plots-pt', { type: 'FeatureCollection', features: plots.map((p) => ({ type: 'Feature', properties: { fid: p.id, status: builtIds.has(p.id) ? 'built' : p.status }, geometry: { type: 'Point', coordinates: p.cll } })) });
  }
  function setProposals(list) { setData('q-prop', propsFC(list)); }
  function setBus(D, colors) {
    setData('q-bus', busFC(D));
    const f = [...D.pois.values()].filter((p) => p.cat !== 'bus').map((p) => ({ type: 'Feature', properties: { color: colors[p.cat] || '#555' }, geometry: { type: 'Point', coordinates: p.ll } }));
    for (const pk of D.parks.values()) if (pk.src === 'centre') f.push({ type: 'Feature', properties: { color: colors.park }, geometry: { type: 'Point', coordinates: Geo.toLL(pk.c) } });
    setData('q-poi', { type: 'FeatureCollection', features: f });
  }
  function setShed(w) {
    const feats = w && w.bands ? w.bands.map((segs, band) => ({ type: 'Feature', properties: { band }, geometry: { type: 'MultiLineString', coordinates: segs } })).filter((f) => f.geometry.coordinates.length) : [];
    setData('q-shed', { type: 'FeatureCollection', features: feats });
  }
  function setRoute(r) { setData('q-route', r && r.route ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { method: r.method }, geometry: { type: 'LineString', coordinates: r.route } }] } : (r && r.target && r.origin ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: { method: 'straight' }, geometry: { type: 'LineString', coordinates: [r.origin, r.target] } }] } : EMPTY)); }
  function setNear(items) { const fc = { type: 'FeatureCollection', features: items.map((x) => ({ type: 'Feature', properties: { color: x.color, n: x.n }, geometry: { type: 'Point', coordinates: x.ll } })) }; setData('q-near', fc); setData('q-near-pt', fc); }
  function setOrigin(ll) { setData('q-origin', ll ? { type: 'FeatureCollection', features: [{ type: 'Feature', properties: {}, geometry: { type: 'Point', coordinates: ll } }] } : EMPTY); }

  /* ---------- feature state ---------- */
  function fs(source, id, key, v) { if (id && map && map.getSource(source)) try { map.setFeatureState({ source, id }, { [key]: v }); } catch (e) { /* not yet rendered */ } }
  function selectPlot(id) { fs('q-plots', st.selPlot, 'sel', false); st.selPlot = id; fs('q-plots', id, 'sel', true); }
  function selectBld(id) { fs('q-bld', st.selBld, 'sel', false); st.selBld = id; fs('q-bld', id, 'sel', true); }
  function selectProp(id) { fs('q-prop', st.selProp, 'sel', false); st.selProp = id; fs('q-prop', id, 'sel', true); }
  function focusPlot(id) { fs('q-plots', st.focusPlot, 'focus', false); st.focusPlot = id; fs('q-plots', id, 'focus', true); }
  function hoverPlot(id) { if (st.hoverPlot === id) return; fs('q-plots', st.hoverPlot, 'hover', false); st.hoverPlot = id; fs('q-plots', id, 'hover', true); }
  function hoverBld(id) { if (st.hoverBld === id) return; fs('q-bld', st.hoverBld, 'hover', false); st.hoverBld = id; fs('q-bld', id, 'hover', true); }
  function reapplyStates() { const s = Object.assign({}, st); Object.keys(st).forEach((k) => (st[k] = null)); selectPlot(s.selPlot); selectBld(s.selBld); selectProp(s.selProp); focusPlot(s.focusPlot); }

  /* ---------- picking ---------- */
  const EXT = ['q-bld', 'q-prop', 'bld-tiles'];
  function pick(point) {
    const layers = EXT.concat(['q-plots-fill']).filter((l) => map.getLayer(l));
    const hits = map.queryRenderedFeatures(point, { layers });
    const ext = hits.find((f) => EXT.includes(f.layer.id));
    const own = hits.find((f) => f.layer.id === 'q-bld');
    const prop = hits.find((f) => f.layer.id === 'q-prop');
    const plot = hits.find((f) => f.layer.id === 'q-plots-fill');
    return { ext, own, prop, plot, tile: hits.find((f) => f.layer.id === 'bld-tiles') };
  }

  /* ---------- camera ---------- */
  const fly = (cam, d) => map && map.flyTo(Object.assign({ duration: d === undefined ? 2200 : d, essential: true, curve: 1.3 }, cam));
  function camera(cmd) {
    if (!map) return;
    const b = map.getBearing(), p = map.getPitch();
    if (cmd === 'in') map.zoomIn({ duration: 350 });
    else if (cmd === 'out') map.zoomOut({ duration: 350 });
    else if (cmd === 'left') map.easeTo({ bearing: b - 30, duration: 500 });
    else if (cmd === 'right') map.easeTo({ bearing: b + 30, duration: 500 });
    else if (cmd === 'tilt') map.easeTo({ pitch: p > 15 ? 0 : 60, duration: 600 });
    else if (cmd === 'north') map.easeTo({ bearing: 0, duration: 500 });
    else if (cmd === 'reset') fly(C.cityCamera, 2000);
    else if (cmd === 'district') fly(C.district.camera, 2400);
  }
  function fitTo(ll, opt) {
    const bb = Geo.bbox(ll);
    map.fitBounds([[bb[0], bb[1]], [bb[2], bb[3]]], Object.assign({ padding: { top: 90, bottom: 90, left: 90, right: 90 }, maxZoom: 17.2, pitch: map.getPitch() < 30 ? 55 : map.getPitch(), bearing: map.getBearing(), duration: 1300 }, opt || {}));
  }

  /* ---------- optional satellite basemap (EOX Sentinel-2 cloudless) ---------- */
  const lon2x = (lon, z) => Math.floor((lon + 180) / 360 * 2 ** z);
  const lat2y = (lat, z) => { const r = lat * Math.PI / 180; return Math.floor((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2 * 2 ** z); };
  const satUrl = (year) => C.satellite.url.replace('{year}', year);
  function probeTile(year) {
    return new Promise((res) => {
      const z = 13, c = C.cityCamera.center, img = new Image(); let done = false;
      const fin = (v) => { if (!done) { done = true; res(v); } };
      img.crossOrigin = 'anonymous';                 // WebGL textures need CORS
      img.onload = () => fin(img.naturalWidth > 0); img.onerror = () => fin(false);
      setTimeout(() => fin(false), 7000);
      img.src = satUrl(year).replace('{z}', z).replace('{y}', lat2y(c[1], z)).replace('{x}', lon2x(c[0], z));
    });
  }
  const BASE_FILLS = ['landcover', 'landuse', 'park', 'park-line', 'water', 'waterway'];
  async function setSatellite(on) {
    if (!map) return sat;
    if (on && !sat.year) {
      sat.state = 'probing';
      for (const y of C.satellite.years) if (await probeTile(y)) { sat.year = y; break; }
      if (!sat.year) { sat.state = 'failed'; sat.on = false; return sat; }
    }
    if (on && !map.getSource('q-sat')) {
      map.addSource('q-sat', { type: 'raster', tiles: [satUrl(sat.year)], tileSize: 256, maxzoom: C.satellite.maxzoom, attribution: C.satellite.attribution.replace('{year}', sat.year) });
      map.addLayer({ id: 'q-sat', type: 'raster', source: 'q-sat', paint: { 'raster-opacity': 1, 'raster-fade-duration': 200, 'raster-saturation': -0.1 } }, 'landcover');
    }
    if (map.getLayer('q-sat')) map.setLayoutProperty('q-sat', 'visibility', on ? 'visible' : 'none');
    BASE_FILLS.forEach((l) => map.getLayer(l) && map.setLayoutProperty(l, 'visibility', on ? 'none' : 'visible'));
    ['road', 'road-case', 'bridge', 'bridge-case'].forEach((l) => map.getLayer(l) && map.setPaintProperty(l, 'line-opacity', on ? 0.72 : 1));
    sat.on = on; sat.state = 'ok';
    return sat;
  }

  /* ---------- tile metadata (dataset date for the data panel) ---------- */
  async function readTileInfo() {
    try {
      const r = await fetch(C.tiles.tilejson, { cache: 'force-cache' }); const j = await r.json();
      const u = (j.tiles && j.tiles[0]) || ''; const m = u.match(/\/(\d{4})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})_pt\//);
      Object.assign(tileInfo, { ok: true, version: m ? m[0].replace(/\//g, '') : null, date: m ? `${m[1]}-${m[2]}-${m[3]}` : null, attribution: j.attribution || null, url: u });
    } catch (e) { tileInfo.ok = false; }
    return tileInfo;
  }

  /* ---------- init ---------- */
  async function init(container) {
    const ml = await ensureLib();
    map = new ml.Map({
      container, style: style(), center: C.cityCamera.center, zoom: C.cityCamera.zoom - 1.2, pitch: 35, bearing: 0,
      maxPitch: 78, maxBounds: C.maxBounds, attributionControl: false, hash: false, antialias: true, dragRotate: true, pitchWithRotate: true,
      locale: { 'AttributionControl.ToggleAttribution': 'Атрибуция', 'ScaleControl.Meters': 'м', 'ScaleControl.Kilometers': 'км' }
    });
    map.addControl(new ml.AttributionControl({ compact: true, customAttribution: '<a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a> (ODbL) · <a href="https://openfreemap.org" target="_blank" rel="noopener">OpenFreeMap</a> · <a href="https://openmaptiles.org/" target="_blank" rel="noopener">© OpenMapTiles</a> · QALA 2050 модельдік деректері' }), 'bottom-right');
    map.addControl(new ml.ScaleControl({ maxWidth: 110, unit: 'metric' }), 'bottom-right');
    let tileErr = false;
    map.on('error', (e) => {
      const msg = (e && e.error && e.error.message) || '';
      if (!tileErr && (e.sourceId === 'omt' || /openfreemap|tiles|glyph|font/i.test(msg))) { tileErr = true; emit('tilesError', msg); }
    });
    map.on('rotate', () => emit('rotate', map.getBearing()));
    map.on('pitchend', () => emit('pitch', map.getPitch()));
    await new Promise((res) => { if (map.loaded()) res(); else map.once('load', res); setTimeout(res, 15000); });
    if (!map.getSource('q-plots')) addOverlays();
    map.on('styledata', () => { if (map.isStyleLoaded() && !map.getSource('q-plots')) { addOverlays(); emit('restyled'); } });
    map.on('mousemove', (e) => {
      const h = pick(e.point); let cur = '';
      if (mode === 'build') {
        const ok = !h.ext && h.plot && h.plot.properties.status === 'vacant';
        hoverPlot(ok ? h.plot.properties.fid : null); if (ok) cur = 'pointer';
        if (h.prop) cur = 'pointer';
      } else {
        const ok = h.own && h.own.properties.res > 0 && (filter === 'all' || h.own.properties.lst === filter);
        hoverBld(ok ? h.own.properties.fid : null); if (ok || h.prop) cur = 'pointer';
        if (!h.own && h.tile) cur = 'help';
      }
      map.getCanvas().style.cursor = cur;
    });
    map.getCanvas().addEventListener('mouseleave', () => { hoverPlot(null); hoverBld(null); });
    map.on('click', (e) => emit('click', pick(e.point), e.lngLat));
    setTimeout(() => fly(C.cityCamera, 2600), 250);
    readTileInfo().then((t) => emit('tileinfo', t));
    return map;
  }

  G.QMap = { init, on, setSatellite, sat, setMode, setFilter, setBuildings, setPlots, setProposals, setBus, setShed, setRoute, setNear, setOrigin, selectPlot, selectBld, selectProp, focusPlot, reapplyStates, camera, fly, fitTo, tileInfo, readTileInfo, get map() { return map; } };
})(window);
