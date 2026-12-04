/* QALA 2050 — runtime configuration. Edit this file to point Eco AI at your own server. */
(function (G) {
  'use strict';
  const C = {
    version: '2026.12-innofest',
    // City overview camera: angled view over the Syr Darya, the left bank and the old city
    cityCamera: { center: [65.4935, 44.8330], zoom: 13.25, pitch: 60, bearing: 14 },
    // "Демо ауданы": Сол жағалау (Left Bank) microdistrict, centre 44.8249 N, 65.4803 E (geodzen.com, mkr Levyi bereg)
    district: {
      name: 'Сол жағалау',
      bbox: [65.4628, 44.8140, 65.4985, 44.8372],             // W, S, E, N — area where modelled plots are generated
      focus: [65.4803, 44.8249],
      camera: { center: [65.4803, 44.8262], zoom: 15.7, pitch: 58, bearing: 18 }
    },
    // OSM data area loaded for walking routes and amenities around the district (W, S, E, N)
    networkBbox: [65.4400, 44.7990, 65.5260, 44.8600],
    // City-wide amenities (bus stops, schools, clinics, grocery, parks) — W, S, E, N
    cityBbox: [65.3800, 44.7600, 65.6200, 44.9000],
    maxBounds: [[65.20, 44.62], [65.80, 45.02]],
    // Data services (all keyless, open data)
    overpass: ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'],
    tiles: { tilejson: 'https://tiles.openfreemap.org/planet', glyphs: 'https://tiles.openfreemap.org/fonts/{fontstack}/{range}.pbf' },
    maplibre: [
      { js: 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.js', css: 'https://unpkg.com/maplibre-gl@4.7.1/dist/maplibre-gl.css' },
      { js: 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.js', css: 'https://cdn.jsdelivr.net/npm/maplibre-gl@4.7.1/dist/maplibre-gl.css' }
    ],
    // Optional satellite basemap: EOX Sentinel-2 cloudless (10 m/pixel). 2018+ releases are CC BY-NC-SA 4.0 —
    // free for non-commercial use with attribution. The newest year that answers (with CORS) is used.
    satellite: {
      years: ['2025', '2024'],
      url: 'https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-{year}_3857/default/g/{z}/{y}/{x}.jpg',
      maxzoom: 14,
      attribution: '<a href="https://s2maps.eu" target="_blank" rel="noopener">Sentinel-2 cloudless</a> by EOX IT Services GmbH (Contains modified Copernicus Sentinel data {year}) · CC BY-NC-SA 4.0'
    },
    // Optional pre-fetched OSM snapshot (same JSON as Overpass). Leave null to load live.
    snapshotUrl: null,
    // Eco AI server endpoint. '' = same origin '/api/eco-ai' (node server/server.mjs).
    // For a static host (GitHub Pages) set the URL of your deployed worker, e.g. 'https://qala-eco-ai.<you>.workers.dev/api/eco-ai'.
    aiEndpoint: '',
    walkSpeed: 80,            // metres per minute (4.8 km/h)
    walkLimit: 4000,          // metres searched along the network
    cacheDays: 7
  };
  try { if (G.QALA_CONFIG) Object.assign(C, G.QALA_CONFIG); } catch (e) { /* no override */ }
  G.QConfig = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
