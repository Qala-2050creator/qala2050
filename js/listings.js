/* QALA 2050 — «Модельдік дерек»: sample sale / rent listings for the demo.
 * No live listing feed is connected. Listings are generated deterministically from the OSM building id,
 * so the same building always shows the same sample. Every listing is labelled as model data in the UI. */
(function (G) {
  'use strict';
  const Geo = G.QGeo;
  const SALE_SHARE = 0.09, RENT_SHARE = 0.07;

  function listingFor(b) {
    if (!b || !b.res) return null;
    const h = Geo.hash01(b.id + '|listing');
    if (h >= SALE_SHARE + RENT_SHARE) return null;
    const type = h < SALE_SHARE ? 'sale' : 'rent';
    const r1 = Geo.hash01(b.id + '|a'), r2 = Geo.hash01(b.id + '|b'), r3 = Geo.hash01(b.id + '|c');
    const flat = b.kind === 'apartments' || b.kind === 'residential' || b.kind === 'dormitory' || (b.levels && b.levels >= 3);
    let area, rooms, floor = null, price;
    if (flat) {
      rooms = 1 + Math.floor(r1 * 4);
      area = Math.round([39, 56, 74, 95][rooms - 1] * (0.92 + r2 * 0.16));
      const lv = Math.max(1, Math.round(b.levels || 5)); floor = 1 + Math.floor(r3 * lv) + '/' + lv;
      price = type === 'sale' ? roundTo(area * 335000 * (0.88 + r3 * 0.24), 100000) : roundTo([115000, 155000, 195000, 245000][rooms - 1] * (0.9 + r2 * 0.2), 5000);
    } else {
      rooms = 3 + Math.floor(r1 * 3);
      area = Math.round(85 + r2 * 95);
      price = type === 'sale' ? roundTo(area * 225000 * (0.85 + r3 * 0.3), 500000) : roundTo((170000 + r2 * 140000), 10000);
    }
    return { type, kind: flat ? 'пәтер' : 'жеке үй', rooms, area, floor, price, perM2: type === 'sale' ? roundTo(price / area, 1000) : null, modeled: true };
  }
  const roundTo = (v, s) => Math.round(v / s) * s;
  const money = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' ₸';

  const QListings = { listingFor, money, SALE_SHARE, RENT_SHARE };
  G.QListings = QListings;
  if (typeof module !== 'undefined' && module.exports) module.exports = QListings;
})(typeof window !== 'undefined' ? window : globalThis);
