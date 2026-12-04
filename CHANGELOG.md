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

### Not verified here
- Live OpenFreeMap tiles and Overpass answers on the public site (the test environment has no internet; tests use a local MapLibre copy and a synthetic OSM fixture).
- Real Claude answers (tests use a mock upstream; no API key was available).
- Safari / iOS.
