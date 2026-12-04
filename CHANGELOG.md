# Changelog

## 2026-12-04 (late night) — intro animation

- The supplied `digi-qala-intro.html` is built into `index.html`: the overlay markup is the first element of `<body>` and its styles are inline in `<head>`, so it is the first thing painted and the site never shows before it. Full screen, no interaction, same avatar (original JPEG bytes in `assets/digi-qala-intro.jpg`, preloaded) and the same 5.5 s circle and title keyframes. The title reads «Digi Qala» (the source's `text-transform: uppercase` was dropped so the name shows exactly as written).
- The app loads and boots underneath while it plays. At 5.2 s a 0.8 s fade (opacity, slight zoom and blur) reveals the site; the overlay is removed at ≈6 s. It plays on every load or refresh; switching modules never replays it (the app has no page navigation).
- Phones: the circle and title scale with the screen so the zoomed title stays inside it. The Golos Text web font no longer blocks the first paint (it loads during the intro).
- `?intro=0` skips the intro (used by the automated tests). The single-file build inlines the avatar.

## 2026-12-04 (night) — Digi Qala and «Тиімді бағыт»

- **Brand:** public name «Digi Qala» in the header, browser title, loading screen, onboarding, Pitch Mode, overview, reports, exports and all KK / RU / EN strings. Logo and favicon from the supplied glowing-city image (`assets/`, centre crop; 16/32/64/128/192/512 px). The single-file build inlines the small images. Storage keys (`qala.state.v1`, `qala.osm.v2`), the site URL and `dist/QALA2050.html` are unchanged, so saved scenarios keep working. On phones the name now stays visible and the scenario chip gives way.
- **Көлік AI routing:** «Тиімді бағыт» card at the top of Көлік AI — pick A and B on the map, «Тиімді бағытты табу», «Демо маршрут», traffic-condition switch, recommended route (cobalt) and shortest route (dashed grey) on both maps, time, distance, main streets, one-line reason, minutes saved, coverage and model labels, no-route messages. Logic in `js/route.js`, UI in `js/route-ui.js`; see METHODOLOGY.
- **Traffic model:** local demand factor (0.7–1.45) so congestion varies by place; the OSM loader keeps `oneway` and `maxspeed`.

## 2026-12-04 (evening) — four modules removed

Removed «Мұрағат» (Archive), «Презентация» (Presentation), «ЭКО AI» (Eco AI) and «Салыстыру» (Compare). The app now has 13 modules in four groups; the last group is renamed «Жоба» / «Проект» / «Project» (Бизнес-модель, Баптаулар).

- **Navigation and routing:** removed from the sidebar, mobile menu, `Q.NAV` / `Q.NAVG`, the view registry and their icons. `Q.open()` sends any removed or unknown module to «Шолу». Saved state whose last module was one of the four opens «Шолу»; saved scenarios are kept.
- **Compare:** side-by-side map (`#map2`, A/B labels, camera sync), compare report, `metricsFor` / `stateFor` and the «Салыстыру» achievement removed. KPI changes against the baseline in the right panel are unchanged.
- **Presentation:** the 10-slide web deck and its button in the «Питч режимі» dialog removed. «Питч режимі» itself is unchanged (11 steps; none referred to a removed module).
- **Archive:** the page is removed. The bottom-bar «Экспорт» button now opens an export menu with the same exports: scenario report (HTML), budget and citizen CSV, scenario JSON export and import, map PNG, methodology link. Downloads of the app / deck files from the archive page were dropped (the live site and GitHub ZIP remain). Scenario save / load and undo / redo are unchanged.
- **Eco AI:** the ЭКО AI panel (tree planting, park / solar shortcuts, heat toggle, eco indicator chains), the housing Eco AI card, `js/ecoai.js`, `js/ecoai-prompt.js`, `server/` and `worker/` removed. The heat layer stays in the bottom-bar layer chips. Existing trees in saved scenarios still render; the tree-planting tool and the «Ағаш отырғызушы» achievement went with the module. Housing now takes its service list, walking benchmarks and number formatting from `js/access.js` (`CORE`, `BENCH`, `fmtDist`, `fmtMin`); plot scores are unchanged.
- **Housing:** placing a home switches the «Ұсынылған» (proposals) layer back on if it was hidden, so the new house is always visible.
- **Text:** 82 strings per language that only served the removed modules deleted from KK / RU / EN.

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
