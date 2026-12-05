# Test report — QALA 2050

Date: 26 Nov 2026 · Environment: Linux sandbox **without internet**, Node 22, Google Chrome (headless, via Playwright 1.63).

## What was actually executed

| Check | Command | Result |
|---|---|---|
| Engine, data and i18n unit tests | `node --test tests/engine.test.cjs` | **23 / 23 pass** |
| JavaScript syntax | `node --check` on every `js/*.js` and `pitch/build_deck.js` | pass |
| TypeScript checkJs (engine, data, i18n) | `tsc --allowJs --checkJs --noEmit --strict false` | **0 errors**, after fixing 2 real findings (an unreachable `stadium` comparison; an array type in the pitch scenario) |
| TypeScript checkJs (UI modules) | same, on all of `js/` | ~600 type diagnostics, almost all TS2339 "property does not exist on Window" from intentional shared globals (`window.Q`, …). These are not runtime errors. Converting to typed modules is on the roadmap |
| Browser smoke test: boot and open all 16 modules | `tests/browser/smoke.mjs` | **0 page errors**. Console shows only the expected blocked network requests (fonts, OpenFreeMap) |
| Browser interaction test | `tests/browser/interact.mjs` | **0 page errors**. See the list below |
| Pitch Mode, 11 steps | `tests/browser/pitch.mjs` | correct objects at every step; user scenario restored on exit |
| Road closure on a visible link | `tests/browser/close.mjs` | closure registered; traffic recalculated |
| Deck | PptxGenJS → `validate.py` → LibreOffice PDF | validation **passed**; PDF has 10 pages; 10 slides each with speaker notes; visual QA done on rendered images |

### Interaction coverage (interact.mjs)
Placing residential, school and park objects by clicking the map, with screening warnings · selecting an object · editing floors · undo and redo · duplicate · delete · dragging an object · traffic simulation playback · planting virtual trees (green per person updates) · flood slider and all 8 disaster scenarios · budget presets · optimiser and "place plan on map" · citizen report with map location, voting and clustering · Future Mode 2050 (15 hypothetical objects, population 441k) · infrastructure gap finder "place here" · business suitability with 2 candidates · AI Mayor with all 6 Kazakh example questions plus one free question (7 structured answers) · split-map comparison · all 6 downloads (scenario HTML, budget CSV, comparison HTML, anonymised citizen CSV, scenario JSON, map PNG) · KK/RU/EN switching · day/night · distance measurement · clicking a building for its info panel · global search · Pitch Mode · 10-slide web presentation with keyboard navigation · mobile (390×844) and tablet (1024×768) layouts captured.

## What could NOT be tested here (be honest on stage)
- **Live mode** (MapLibre + OpenFreeMap tiles + Overpass data) could not be loaded, because the sandbox has no internet. The code follows the documented MapLibre GL JS 4.7 and OpenMapTiles schemas, but it has not been seen running. **Open the deployed site once before the competition** and check that the badge shows "OPEN MAP DATA", that buildings extrude at zoom ≥ 14, and that schools and parks appear after "Loading … (Overpass)".
- **Safari / MacBook**: not tested (Chrome only). The code uses standard APIs (Pointer Events, Canvas 2D, ResizeObserver) supported by current Safari.
- **Claude-backed AI Mayor** (artifact `sample` capability) and artifact downloads were not exercised from the sandbox.
- Real-world accuracy of the model was not tested: it is not calibrated against municipal data, and no such data was available.

## Known limitations
- The offline geometry is schematic. Offline screening conflicts refer to demo buildings, not real ones.
- Accessibility uses straight-line distance × 1.3, not a routed network.
- Live building screening needs the site to be on screen at zoom ≥ 14. Otherwise the app says so.

## Redesign "QALA 2050 Urban Lab" — 26 Nov 2026
Visual redesign only: no formula changed. The only engine edit is colour (project palette and a colour-blind-checked congestion ramp, always paired with a text label).

| Check | Result |
|---|---|
| `node --test tests/engine.test.cjs` | 23 / 23 pass |
| `tests/browser/interact.mjs` (placement, edit, undo/redo, duplicate, delete, drag, closure, trees, flood and all 8 risk tabs, budget optimiser, citizen report and vote, future 2050, gap finder, business comparison, AI Әкім briefings, split compare, 6 exports, languages, measure, building info, search, Pitch Mode) | 0 page errors, all actions verified |
| `tests/browser/design-review.mjs` (all modules at 1600×900, 3-min Pitch Mode, dark theme, ҚАЗ/РУС/ENG, tablet 1024×768, mobile 390×844) | 0 page errors; automated overflow scan of top bar, navigation, sheet and dock: no overflowing elements |
| AI Әкім | 6 example questions → 6 briefing notes, 9 numbered sections each, source label shown |
| Single-file build | `python3 scripts/build_single.py` → `dist/QALA2050.html`, opens from `file://` without errors |

Still not tested here: live OpenFreeMap tiles (no internet in the build sandbox), Safari.

## InnoFest housing tools in the original app — 4 Dec 2026
- `node --test tests/engine.test.cjs tests/core.test.cjs` → 32/32 (23 original engine tests + 9 housing logic tests).
- Original `tests/browser/smoke.mjs` and `interact.mjs` (offline canvas map) → all modules open, all interactions run, no page errors.
- `tests/browser/housing-live.mjs` (live MapLibre map, synthetic OSM fixture, mock AI) → 27/27: all 17 original modules open from the navigation; Көлік AI time-of-day mode, bottleneck table and road closure; «Үй салу» red plot / building / road ignore selection; green plot details, routes and 15-minute zone; 3D home inside the plot; plot occupied, no duplicate; population and traffic index updated; removal restores the plot; «Үйлерді қарау» sale home with «Модельдік дерек» and bus-stop route; second home updates distances and Eco AI; with the mode closed, clicks reach the original info panel; mobile tap and collapsible ЭКО AI panel; no page errors.
- Public site (commit `a215b75`, built-in browser): live tiles and Overpass data; 17 modules open with no page errors; Көлік AI controls; red plot ignored, green plot Т-38 details (80/100), 3D home placed and removed; «Үйлерді қарау» filters (85 / 9 / 4); Eco AI fallback status.
- Overpass was sometimes busy (502 / 504) on 4 Dec; the app then uses demo analysis data and offers «Қайталау». A successful load is cached for 7 days.
- Not tested: real Claude answers (no API key), Safari / iOS.

## Four modules removed — 4 Dec 2026 (evening)
- `node --test tests/engine.test.cjs tests/core.test.cjs` → 31/31 (Eco AI tests replaced by a test of the access constants).
- `tests/browser/housing-live.mjs` (live MapLibre map, synthetic OSM fixture) → 34/34: 13 modules open; the four removed modules are absent from navigation and the registry and `Q.open()` of each lands on «Шолу»; no empty nav groups; no `#map2`, `#deck`, Eco AI globals; stored state `view: 'compare'` reloads to «Шолу» with saved scenarios kept; «Экспорт» menu downloads JSON; Көлік AI time-of-day, bottleneck table, road closure; red plot / building / road ignored; green plot details, score and distances; 3D home inside the plot; undo / redo; removal; «Үйлерді қарау»; scenario save / load; «Питч режимі» start, steps, exit; mobile tap, placement and menu; no page errors and no requests to an Eco AI endpoint.
- Original `smoke.mjs`, `interact.mjs` (5 exports via the menu), `design-review.mjs`, `pitch.mjs` → no page errors.

- Public site (commit `40c0ecd`, built-in browser, real OSM data): stored `view: 'eco'` reloads to «Шолу» with saved scenarios kept; nav groups 5/4/2/2 («Жоба»: Бизнес-модель, Баптаулар); `Q.open()` of the four removed modules → «Шолу»; Көлік AI evening mode (index 0.574 → 0.620), 5 bottlenecks, vehicle simulation runs; red plot Т-11 ignored; green plot Т-38 (80/100) details; 9-floor home placed and rendered in 3D (proposals layer switched back on); «Үйлерді қарау» sale home with «Модельдік дерек» and bus route; scenario save / load; «Экспорт» menu (downloads not clicked in the user's browser); «Питч режимі» to step 4 and exit with the scenario restored; no runtime errors; no requests to an Eco AI endpoint. Test data was removed from that browser afterwards.

## Digi Qala brand and «Тиімді бағыт» — 4 Dec 2026 (night)
- `node --test tests/route.test.cjs tests/engine.test.cjs tests/core.test.cjs` → 37/37 (6 routing tests: crossings on the demo network, fastest ≤ shortest time under the same conditions, peak slower than off-peak, demo trip saves time, outside / same / cut-off cases, one-way streets).
- `tests/browser/route.mjs` (offline canvas map, desktop 1440×900 and mobile 390×844) → 18/18: name, logo and favicon; «Демо маршрут»; minutes saved vs shortest; «Шыңнан тыс» recalculates; changing B and A by map clicks recalculates; far point → message; closures cutting B off → «маршрут табылмады»; no page errors.
- `tests/browser/housing-live.mjs` (live MapLibre, synthetic OSM fixture) → 36/36, including route drawing and condition switch on the live map.
- Original `smoke.mjs`, `interact.mjs`, `pitch.mjs`, single-file build → no page errors.
- Public site (built-in browser, real OSM data, 708 px wide = phone layout): routing network 3 185 nodes, 390 of 404 km connected (97 %), 150 one-way segments. «Демо маршрут» — morning peak: 17.9 min / 9.4 km via Бейбітшілік and Қожа Ахмет Яссауи, avoiding 3.8 km of congested road; shortest route 19.1 min / 8.9 km; off-peak: the shortest route is the fastest (15.0 min). Picking B with a real map click recalculated the route; a point 2.9 km outside the network gave the no-route message. No runtime errors.

## Intro animation — 4 Dec 2026 (late night)
- `tests/browser/intro.mjs` (desktop 1440×900, mobile 390×844) → 18/18: overlay is the first body element, full screen, fixed, top z-index, its CSS precedes app.css; original 1024 px avatar, 5.5 s keyframes, «Digi Qala» without uppercase; avatar and zoomed title stay inside a phone screen; the app has booted underneath at 4 s; fade-out and removal at ≈6.1 s from document start; module switches do not replay it; reload replays it; no page errors. The same test on `dist/QALA2050.html` passes everything except the app.css order check (CSS is inlined there).
- All other suites rerun with `?intro=0`: housing-live 36/36, route 18/18, smoke, interact, pitch, single-file smoke — no page errors; node tests 37/37.


## «Негізгі құралдар» — bridge, park, accessible city — 5 Dec 2026
- `node --test tests/route.test.cjs tests/engine.test.cjs tests/core.test.cjs` → 38/38 (new: a proposed bridge joins the street graph and shortens a cross-river trip).
- `tests/browser/tools.mjs` → 46/46. Offline canvas map (desktop 1440×900): nav group; bridge — same-bank line refused, suggested site simulated (time before/after, saving), cost = area × unit × structure factor, type change recalculates, build adds 3D objects, traffic-model load and Көлік AI graph link, animated vehicles, edit (6 lanes → 5 400 veh/h), undo, reset, delete; park — preview, more trees keep existing ones, budget/water/shade follow sliders, play/sport/fountain toggles, area recalculates, river site refused, free site builds in 3D and raises green space per capita, edit + save, reset; accessible city — dark map, demo (stairs block the shortest path), ramp shortens route and shows previous values and cost, modes, undo; persistence after reload; reload while a tool is open; Көлік AI demo still works. Mobile 390×844: panels fit, no sideways scroll, demo runs. Live MapLibre with the OSM fixture: tool layers, OSM walking graph, dark theme on/off, start/destination pins and route, park site check with rendered buildings, built park rendered in 3D. No page errors.
- Regression: housing-live 36/36, route 18/18, intro 18/18; smoke, interact, pitch, design-review and the single-file build — no page errors.
- Public site (built-in browser, real OSM data, 708 px = phone layout): «Ұсынылған орын» put a 512 m bridge over the Syr Darya; trip between the banks 21.1 min / 11.0 km without it → 0.9 min / 625 m with it; load on nearby bridges −35 %; cost 13.0 bn ₸; 3D deck, red pylons, stays and vehicles rendered. Accessible city: OSM walking network 9 773 nodes / 11 469 edges, 5 OSM staircases, 23 crossings; demo «Тауелсиздык проспект, 3 → Поликлиника №1»: 2 425 m / 46 min for a wheelchair, after the ramp 1 495 m / 32 min (cost 6 M ₸). Park in the district: no conflicts, ≈2 230 residents within 500 m (estimate from OSM buildings). Test objects were removed from the browser's saved state afterwards.
- Not verified: real kerb heights, sidewalk surfaces and slopes (no data; modelled and labelled); bridge engineering feasibility.

## Network AI and module removal — 5 Dec 2026 (evening)
- `tests/browser/network.mjs` → 41/41. Offline canvas map: the four removed modules are gone (nav and `Q.views`), old saved views fall back to «Шолу», «Негізгі құралдар» = access, water, energy, network; demo towers of three networks on both banks, none in the river; coverage grid over every building with only the five class colours; level falls with distance, classes match thresholds, Hata slope / frequency / height effects; 3G / 4G / 5G change coverage, speed, latency and population coverage; operator filter (Beeline, activ → Kcell, all = best server); −6 dB power → −6 dB level, 800 MHz stronger than 1 800 MHz; building info on the left and right bank; tower info; 3D towers and moving waves; river site refused; picked site → 3D tower + before / after; taller / stronger tower → more strong area; cost formula; budget limit refuses install; install, edit (5G, 45 m) + save, delete, reset; AI recommendations with positive modelled gain, preview and install (coverage rises); dashboard KPIs, generation chart and class filter; persistence after reload; leaving clears the layers; Water AI still both banks; every other module opens. Mobile 390×844: all four tabs fit. Live MapLibre with the vector-tile city: towers and coverage on both banks, night theme, building info on both banks, fill-extrusion towers with elevated wave rings, theme restored on leave. No page errors.
- `tests/browser/tools.mjs` → 22/22 (accessible city; bridges and parks saved before the removal still join the traffic model, the Көлік AI graph and the map, and persist). `tests/browser/utility.mjs` → 73/73 (irrigation from a park placed with «Құрылыс симуляторы»). `utility-scale.mjs` 5/5. Regression: housing-live 36/36, route 18/18, intro 18/18, 38 node tests; smoke, interact, pitch, design-review without page errors.
- Public site (commit `511b9c6`, built-in browser, real OpenFreeMap tiles): navigation without the four removed modules; Network AI on 37 265 buildings and 4 843 cells, 141 demo sites (48 / 48 / 45, 6 on the left bank, 50 with 5G); 4G all networks: population coverage 97.5 %, 38.5 Mbit/s, 38 ms; 3G 99.9 %, 10.3 Mbit/s, 70 ms; 5G 21.8 %, 115.6 Mbit/s, 28 ms (all modelled); each generation computed in ≤ 70 ms; six recommendations in 84 ms; building info on the left bank; no console errors. OSM returned no communication masts inside the city box.
- Not verified: real operator coverage and speeds (no public data — the module says so).

## Су AI and Энергия AI citywide — 5 Dec 2026 (later)
- `tests/browser/utility.mjs` → 72/72 (incl. banks from the river centre-line in the tiles). All earlier water/energy checks still pass, plus the same citywide suite on two data sets — offline (1,653 demo buildings, 9 districts, both banks) and live MapLibre with a synthetic vector-tile fixture of the city (`tests/fixtures/mvt-city.mjs`: 1,767 buildings, named districts Орталық and Шұғыла on the right bank, Сол жағалау on the left): every building is in the model, in exactly one district and on one transformer; city water and power = Σ districts = Σ transformers; Water AI district level on the left and on the right bank; a pipe failure in each of those districts affects only that district; clicking a building on the left bank, the right bank and in the centre gives building-level results; zoomed out = district choropleth + heatmap, panning to either bank redraws its buildings; blackout in a left-bank district only darkens it; rooftop solar on a left-bank building counts in the city solar total; smart lighting takes a street of the selected district and gives citywide lamp totals; a new apartment block joins the totals on its bank. No page errors.
- `tests/browser/utility-scale.mjs` (fixture at 8× density): 58,776 buildings — citywide model built in 14 s including tile decoding; Water AI redraws 34–236 ms at zoom 12–17; pipe failure 58 ms; Energy AI draw 184 ms. No page errors.
- Regression: tools 46/46, housing-live 36/36, route 18/18, intro 18/18, 38 node tests; smoke, interact, pitch and close without page errors.
- Not verified: the real OpenFreeMap tiles for Kyzylorda (this environment cannot reach them; the decoder is tested against hand-encoded tiles in the same format) and the public site after this deploy. Real OSM place-name coverage decides how many named districts appear; parts without names get numbered zones.

## Су AI and Энергия AI — 5 Dec 2026
- `tests/browser/utility.mjs` → 42/42. Offline canvas map: nav (both modules inside «Негізгі құралдар», no duplicates); water — synthetic network, animated flow, pipe failure (red pipe, leak animation, affected area; affected = downstream subtree; lost water = rate × duration × 3.6), underground view hides 3D buildings, repair; consumption formula exact, heatmap and monthly chart; irrigation follows a park built and then edited in «Саябақ жобалау», drip < sprinkler by 0.65/0.9; energy — night grid with lit buildings, blackout (dark buildings = load cut, unserved energy = load × recovery time), recovery follows repair time, restoration, transformer failure from the diagram, solar on a clicked building (preview panels = 3D roof panels = min(count, roof fit)), production/savings/payback formulas exact, install / edit+save / reset, smart lighting with Көлік AI night flow and manual traffic, animated street diagram; water–energy link (pump transformer cut → tower empties → pump zone dry; backup generator restores; same state from both modules); persistence and reload while open; mobile 390×844 every tab fits; live MapLibre with the OSM fixture — OSM district (374 buildings) networks, heatmap layer, underground view, lit 3D buildings at night, theme and buildings restored on leave. No page errors.
- Regression: tools 46/46, housing-live 36/36, route 18/18, intro 18/18, 38 node tests; smoke, interact, pitch, design-review and the single-file build without page errors.
- Not verified: the public site after this deploy (the laptop used for live checks was offline). Utility networks are synthetic by design.
