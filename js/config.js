/* QALA 2050 — housing tools configuration («Үй салу», «Үйлерді қарау», Eco AI). */
(function (G) {
  'use strict';
  const C = {
    version: '2026.12-housing',
    // Demo district for the competition: Сол жағалау (Left Bank), centre 44.8249 N, 65.4803 E
    district: {
      name: 'Сол жағалау',
      bbox: [65.4628, 44.8140, 65.4985, 44.8372],             // W, S, E, N — area where modelled plots are generated
      focus: [65.4803, 44.8249],
      camera: { center: [65.4803, 44.8262], zoom: 15.6, pitch: 58, bearing: 18 }
    },
    networkBbox: [65.4400, 44.7990, 65.5260, 44.8600],     // OSM walking network around the district
    cityBbox: [65.3800, 44.7600, 65.6200, 44.9000],        // city-wide amenities
    overpass: ['https://overpass-api.de/api/interpreter', 'https://maps.mail.ru/osm/tools/overpass/api/interpreter', 'https://overpass.private.coffee/api/interpreter'],
    tiles: { tilejson: 'https://tiles.openfreemap.org/planet' },   // read once for the tile build date
    snapshotUrl: null,         // optional bundled Overpass JSON, used only when Overpass does not answer
    // Eco AI server endpoint. '' = same origin '/api/eco-ai' (node server/server.mjs).
    // For GitHub Pages set your deployed worker URL, e.g. 'https://qala-eco-ai.<you>.workers.dev/api/eco-ai'.
    aiEndpoint: '',
    walkSpeed: 80,             // metres per minute (4.8 km/h)
    walkLimit: 4000,           // metres searched along the network
    cacheDays: 7
  };
  try { if (G.QALA_CONFIG) Object.assign(C, G.QALA_CONFIG); } catch (e) { /* no override */ }
  G.QConfig = C;
  if (typeof module !== 'undefined' && module.exports) module.exports = C;
})(typeof window !== 'undefined' ? window : globalThis);
