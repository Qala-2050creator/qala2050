# Changelog

## 2026-12-04 — InnoFest Qyzylorda: housing tools in the original app

Baseline: the full original QALA 2050 Urban Lab (commit `81e4aae`). An intermediate map-only draft (commits `fe34a62`–`52e74f3`) was replaced; its housing libraries were kept and integrated. The draft did not add «Бүгін / 2050» or two-plot comparison controls, and the new housing tools contain neither. The original «Салыстыру» and «Болашақ режимі» modules are unchanged.

### Added
- «Үй салу» map mode: modelled plots (green = explicitly vacant, red = occupied / unavailable), only green plots selectable (click, tap, keyboard list), nearest bus stop / park / school / clinic / shop with OSM walking routes, floor count, «Үйді орналастыру» with plot re-validation and footprint fitting, «Жобаланған үйді алып тастау».
- Placed homes are «apartment» proposals of the construction simulator, so Transport AI, budget, AI Әкім, KPIs, undo/redo and reports include them.
- «Үйлерді қарау» map mode: residential OSM buildings, filters «Барлығы» / «Сатылымда» / «Жалға беріледі», sample listings labelled «Модельдік дерек», «Хабарландыру жоқ», nearest amenities with routes, one-click loading outside the demo district.
- 15-minute walk zone and plot accessibility score (0–100).
- Eco AI card in the original ЭКО AI panel: grounded in computed distances, server-side endpoint (`server/`, `worker/`), stale-answer guard, number check, clear fallback status.
- 3D map: light source, stronger height colours, earlier extrusion, OpenMapTiles attribution, per-building height source in the original info panel where OSM data is loaded.

### Original modules verified (live MapLibre map, `tests/browser/housing-live.mjs`)
Шолу, Цифрлық қала, Инфрақұрылым, Көлік AI (time-of-day mode, bottleneck table, road closure, vehicle playback), ЭКО AI, Апат симуляторы, Құрылыс симуляторы, Бюджет AI, Болашақ режимі, Салыстыру, Бизнес талдау, Азамат үні, AI Әкім, Презентация, Бизнес-модель, Мұрағат, Баптаулар. The original `smoke.mjs` and `interact.mjs` runs (offline map) also pass with no page errors.

### Verified on the public site (4 Dec 2026, commit `a215b75`, built-in browser)
- Live MapLibre map with OpenFreeMap tiles; city analysis data from Overpass («Нақты ашық дерек»).
- All 17 modules open; Көлік AI time-of-day control and bottleneck table work.
- «Үй салу» on real OSM data: a red plot ignores selection; the best green plot (Т-38, 80/100) opens with bus 530 m / 7 min, park 1.9 km, clinic 970 m, shop 780 m; a 9-floor home appears in 3D; the plot becomes occupied; removal restores it.
- «Үйлерді қарау»: 85 residential buildings, filters «Сатылымда» 9, «Жалға беріледі» 4.
- Eco AI card: shows «AI қосылмаған» with the computed summary (no server endpoint configured on GitHub Pages).

### Also changed after the first release
- Modelled plots are now taken from infill gaps (a mapped home within 120 m), grouped around the gap with the best straight-line access to services; the camera flies there.
- Overpass: retry round with a pause, extra mirror, 80 s timeout for the city query (it takes 30–40 s).
- Script and stylesheet URLs carry `?v=` so returning visitors do not get stale files.

### Not verified here
- Real Claude answers (tests use a mock upstream; no API key was available).
- Safari / iOS.
