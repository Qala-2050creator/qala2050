# Changelog

## 2026-12-05 (later) — Су AI and Энергия AI cover the whole city

Water AI and Energy AI were limited to the OSM demo district on the left bank (the housing extract). They now model every building on the city map, on both banks. Nothing else changed: Transport AI, Smart Parking, the bridge, park and accessibility tools, construction tools and the intro are untouched, and all existing water/energy features, visuals, diagrams, animations and sliders remain.

- **Citywide data (`js/city-data.js`, new):** on the live map the module reads the same OpenFreeMap vector tiles the map shows (z14, 88 tiles over the whole Kyzylorda box) with a built-in protobuf/MVT decoder: every building footprint and height, streets (motorway … service, bridges included, tunnels excluded), land use, POIs and neighbourhood names. Each building is kept once (assigned to one tile by its centroid, deduplicated). Category = POI inside the footprint (school, hospital/clinic, shop …) → land use → size and height (house / apartments / other). Offline (canvas map) the module uses all 1,653 demo buildings, also on both banks. If the city tiles cannot be read, it falls back to the old demo district and says so.
- **Districts and banks:** each building is on the right or left bank (side of the Syr Darya centre-line from the same tiles) and in one district — the nearest OSM neighbourhood name on its bank; parts of a bank without names get numbered zones. City totals = Σ districts = Σ banks (checked in the tests).
- **Synthetic citywide networks:** the street graph is noded at crossings, long segments are split every ≤ 100 m and separate pieces are joined by short synthetic connectors. Water: pump stations nearest the river on each bank, water towers at demand clusters, pipes = multi-source shortest-path tree. Power: substations at load clusters, one transformer per ~350 m cell, feeders as a tree; the pump stations sit on transformers as before. Clearly labelled synthetic; no real pipes or cables are shown.
- **Three analysis levels** in both modules: «Ғимарат» (click any building), «Аудан» (pick from the list or click the map) and «Бүкіл қала». Each shows use per building/district/city, category breakdown, both banks, districts with the highest use, and a calibration note (residents are estimated from floor area and scaled to the city's population).
- **Map follows the camera:** zoomed out — districts coloured by use + citywide heatmap (blue for water, new gold `uheatE` for energy) + mains; zoomed in — the buildings and pipes/feeders in view, redrawn after every pan or zoom.
- **Water AI:** pipe failure anywhere (map, diagram or the main pipe of the selected district); the diagram shows pumps → towers → top districts. **Energy AI:** blackout on any feeder, transformer or a whole substation; rooftop solar on any suitable roof on either bank (unsuitable roofs are refused); smart lighting on the main street of the selected district plus citywide lamp totals; city demand (MW), daily MWh, solar production, net demand and savings.
- **New buildings and parks** from the construction tools join the networks, district totals and city totals automatically; parks feed irrigation as before.
- Tests: `tests/browser/utility.mjs` 72 checks (offline and live, left bank, right bank, centre, several districts); new `tests/browser/utility-scale.mjs` (≈ 59 000 buildings: model built in ~14 s, redraws < 0.3 s).

## 2026-12-05 — Су AI (Су шығыны) and Энергия AI

There were no water or energy modules in the site yet (water and power figures only appeared in the «Инфрақұрылым» table, and Eco AI had been removed earlier), so both were added to «Негізгі құралдар» as `water` and `energy` — no other navigation changed. Both use a shared utility district (`js/tools-utility.js`): real building footprints and streets (OSM district on the live map, demo buildings offline) with SYNTHETIC water and power networks laid along the streets, labelled «Демо желі (синтетикалық)».

- **Су AI (`js/tools-water.js`):** underground network (pump station at the Syr Darya, water tower, branched pipes sized by downstream demand, service lines), glowing pipes with animated flow, green/red building indicators, city vs underground view with camera transitions (3D buildings hidden underground), interactive diagram. «Құбыр апатын модельдеу» on a selected pipe (map or diagram): red pipe, leak animation, affected area and buildings = everything downstream; controls for duration, leak rate, connected buildings and use per person; lost m³ and litres, buildings, residents, financial loss, supply availability; «Құбырды жөндеу». Consumption calculator (population, L/person/day, saving, season, growth, tariff) with the requested formula, monthly chart and a blue heatmap layer on both maps. Smart irrigation from «Саябақ жобалау» parks (built and draft), sprinkler vs drip, updates when a park is created or edited; the park panel shows the same figures.
- **Энергия AI (`js/tools-energy.js`):** substation, transformers and feeders on the district, lit buildings in a night view, animated energy flow, ring diagram. Blackout on a feeder or transformer (map or diagram): affected buildings go dark, lines turn red, buildings without power, % served, residents, unserved energy, recovery time from repair time and crew speed; «Электр жүйесін қалпына келтіру» relights buildings outward from the substation. Rooftop solar on a clicked building: isometric preview with PV panels that fit the actual footprint, panels on the 3D roof, sliders for count, power, sun hours, tariff, efficiency, cost, self-consumption and export price; production, savings, cost, payback; install / edit / save / delete / reset. Smart street lighting on the district's main street: lamps brighten as simulated vehicles pass (map and animated diagram), night traffic taken from Көлік AI or set manually, conventional vs smart energy and savings.
- **Water–energy link:** the pump is fed by one transformer; cutting it stops the pump, the tower storage runs down and the pump zone loses water; a backup generator restores it. Same state in both modules (tab «Байланыс»).
- Saved in `Q.S.util` (localStorage). New map layer `uheat` (heatmap). Tests: `tests/browser/utility.mjs` (42 checks).

## 2026-12-05 — «Негізгі құралдар»: bridge simulator, park designer, accessible city

New navigation group «Негізгі құралдар» (Core tools / Основные инструменты) after «Қаланы талдау», with three modules. Nothing else was redesigned; the other 13 modules, the intro, Pitch Mode, exports, housing tools and Көлік AI routing are unchanged. The three panels share a dark navy look with cyan and emerald accents (in both UI themes).

- **Көпір салу (`js/tools-bridge.js`):** pick bank A and bank B on the map (or «Ұсынылған орын», the river point farthest from existing bridges that has streets on both banks); the line must cross the river and both ends must be on land. Parameters: length, width, lanes (2/4/6/8), capacity per lane, structure (beam / arch / cable-stayed / suspension). Results before building and after: route time between the banks without and with the bridge (fastest path on the street graph), time saved, congestion change on bridges within 4 km and the city index, construction cost, length, capacity, peak-hour load, an hourly flow chart (estimate) and an animated side-view diagram. «Көпір салу» adds the bridge: deck, piers and type-specific pylons, cables or arches in 3D on both maps, vehicles crossing it, a link in the traffic model and in the Көлік AI street graph (`js/route.js` `build(D, extras)`), so Transport AI routes use it. «Өңдеу», «Өшіру», «Қалпына келтіру», undo / redo.
- **Саябақ жобалау (`js/tools-park.js`):** live isometric preview (grass, trees with shadows, paths, central plaza and fountain, playground, basketball and football courts, workout area, benches, lights, flower beds, bike loop). Sliders: area 1–10 ha, trees, benches, paths, fountains, playgrounds, sports facilities, lights; toggles for flowers and bike path. Trees are placed from stable candidate spots, so adding trees keeps the existing ones. Live budget with breakdown, yearly maintenance, summer irrigation water, green area, residents within the city model's park walking distance (and how many had no park before) and mature shade cover. Site check against water, main roads and buildings (rendered OSM buildings on the live map); blocked sites cannot be built. «Саябақ салу», «Өңдеу», «Сақтау», «Өшіру», «Бастапқы күйге қайтару». Built parks appear in 3D on both maps and count in the city model (green space, coverage, budget).
- **Қолжетімді қала (`js/tools-access.js`):** barrier-aware walking routes for wheelchair, older person, stroller and pedestrian on the OSM walking network of the demo district (same data as «Үй салу»; offline: the demo street network). Stairs (OSM `highway=steps`) and crossings (OSM `footway=crossing`) come from OSM; kerb heights and sidewalk quality are modelled per street and labelled «Модельдік дерек». Dark map while open, network coloured by accessibility, green barrier-free route, red dashed shortest path when a barrier blocks it, pins for start, destination and stairs, animated route. Select a barrier and simulate a ramp, lowered kerb, better sidewalk or accessible crossing; the route recalculates and the panel shows previous vs new distance and time, remaining barriers, improvements and total cost. «Демо сценарий: үйден ауруханаға» finds a home and clinic where a (labelled demo) staircase blocks the shortest accessible path; installing a ramp shortens the route. Optional «Жиектерде пандус міндетті» toggle.
- **Persistence:** bridges and parks are scenario proposals (saved, undoable, in exports); tool drafts in `bridgeT` / `parkT`, accessibility settings and fixes in `accessT` / `accessFix` of the saved state.
- **Shared:** `js/tools-kit.js` (map sets `deco` / `tool` / `toolfx` on both map engines, animation loop, panel controls). Bridge decks now sit at 7.4–9.2 m on both maps; tool-built parks are drawn by the park module instead of a flat block.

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
