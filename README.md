# Digi Qala — AI Urban Digital Twin Platform

**«Қаланың болашағын салмай тұрып көр!» · Design Tomorrow. Before Building It.**

🌐 **Live site:** https://qala-2050creator.github.io/qala2050/ · ⬇️ **Download:** green *Code → Download ZIP* button, or `dist/QALA2050.html` (one-file app)

A working web digital twin of **Kyzylorda, Kazakhstan** (public name **Digi Qala** since 4 Dec 2026; formerly QALA 2050 — the repository, site URL and saved data keep the old technical names): warm paper, graphite ink, cobalt and terracotta, Golos Text (Kazakh / Russian / English), light and dark themes. It lets you place hypothetical schools, housing, parks, roads, bridges and solar plants on the real city map. A transparent simulation engine then recalculates school load, accessibility, traffic, environment, budget, risk and a City Health Index.

## Intro

Every page load starts with the Digi Qala intro (≈6 s, full screen, no clicks) while the app loads underneath; it then fades into the site. Add `?intro=0` to the URL to skip it (used by the tests).

## Негізгі құралдар — bridge, park, accessible city (Dec 2026)

- **Көпір салу:** pick two banks of the Syr Darya (or «Ұсынылған орын»), set length, width, lanes, capacity and structure type; see route time without / with the bridge, time saved, congestion change, cost and capacity, then build it — it appears in 3D with vehicles and joins the traffic model and Көлік AI routing.
- **Саябақ жобалау:** design a 1–10 ha park with a live isometric preview; budget, maintenance, irrigation, green area, residents served and shade update as you drag; place it on the map (water / road / building check) and build it in 3D.
- **Қолжетімді қала:** barrier-free walking routes for wheelchair, older person, stroller and pedestrian on the OSM walking network; select a barrier, simulate a ramp, lowered kerb, sidewalk or crossing and watch the route recalculate. «Демо сценарий» shows the home → hospital case. Stairs and crossings come from OSM; kerbs and sidewalk quality are modelled and labelled as such.

## Су AI and Энергия AI (Dec 2026)

Both modules cover **the whole city on both banks**: every building in the map's vector tiles (or all demo buildings offline) is placed on a bank and in a district, with analysis per building, per district and for the city. The water and power networks are synthetic and labelled as such.

- **Су шығыны (Water AI):** synthetic underground water network on the district (labelled demo) with pump, tower and animated flow; pipe failure simulator with leak animation, affected buildings and losses; city consumption calculator with a heatmap; drip vs sprinkler irrigation for parks from the Park designer.
- **Энергия (Energy AI):** synthetic grid with transformers and lit buildings at night; blackout simulator with restoration; rooftop solar on real footprints; smart street lighting fed by Көлік AI traffic; water–energy link (pump on a transformer, backup generator).

## Көлік AI — «Тиімді бағыт» (congestion-aware routing)

Open «Көлік AI», pick a start (A) and destination (B) on the map and press «Тиімді бағытты табу», or press «Демо маршрут». No sign-in.

- The route runs on the app's own street network: OpenStreetMap trunk–tertiary streets of Kyzylorda (about 390 km connected, one-way streets and roundabouts respected; residential streets are not included). Offline, the schematic demo network is used and labelled.
- Segment time = length ÷ free-flow speed (trunk 55, primary 45, secondary 38, tertiary 32 km/h) × (1 + (V/C)⁴), with V/C from the traffic model for the current scenario and condition (Таңғы шың / Шыңнан тыс / Кешкі шың). Closed segments are impassable.
- The panel shows the recommended route's time, distance, main streets and a one-line reason, and the shortest-distance route's time under the same condition with the minutes saved. Changing either point or the condition recalculates. Points more than 600 m from a covered street, or cut off by one-way streets or closures, get a clear message.
- If the street data cannot be loaded (Overpass busy) while the real map is shown, routing says so and offers «Қайталау» instead of routing on schematic streets.

## InnoFest Qyzylorda — housing tools (Dec 2026)

Two local modes inside the existing map, next to the other modules. Since 4 Dec 2026 the app has 13 modules: «Мұрағат», «Презентация», «ЭКО AI» and «Салыстыру» were removed (exports stay on the bottom-bar «Экспорт» button; «Питч режимі» stays):

- **«Үй салу».** Explicitly vacant **modelled plots** (green) and occupied or unavailable plots (red) in the demo district Сол жағалау. Only green plots respond to click, tap or keyboard. Red plots, buildings, roads and empty map ignore selection. A selected plot shows its area, an accessibility score and the nearest bus stop, park, school, clinic and shop with walking route, distance and time. Choose the floor count and press «Үйді орналастыру». The home is validated, fitted inside the plot (5 m setback) and added as an «apartment» proposal of the construction simulator. Transport AI, the budget, AI Әкім, the KPIs and reports all include it. The plot becomes occupied. «Жобаланған үйді алып тастау» restores it.
- **«Үйлерді қарау».** Click a mapped residential building (OSM). Filters «Барлығы», «Сатылымда», «Жалға беріледі». The panel shows address, height (with its source), sample listing («Модельдік дерек») or «Хабарландыру жоқ», and the nearest amenities with routes. Homes outside the demo district load their neighbourhood from OSM on click.
- **15-minute walk zone** and **plot accessibility score** (0–100) for every selection.
- **3D map:** stronger building shading and height colours, light source, OpenMapTiles attribution. OSM height sources are shown per building (OSM value / estimated from levels / 5 m default).

Details: [CHANGELOG.md](CHANGELOG.md), data: [docs/DATA_SOURCES.md](docs/DATA_SOURCES.md).

## What runs where

| Mode | When | Map | Analytics data |
|---|---|---|---|
| **Live** | Opened from any web host or local server **with internet** | MapLibre GL JS + OpenFreeMap vector tiles: real OpenStreetMap building footprints, extruded with `render_height` | OpenStreetMap features via Overpass API (schools, clinics, parks, bus stops, main roads, Syr Darya), cached for 7 days |
| **Offline demo** | No internet, or a sandboxed preview that blocks map servers (such as the claude.ai artifact view) | Built-in canvas 2.5D renderer | Bundled **schematic** geometry, labelled DEMONSTRATION DATA everywhere |

The app picks the mode by itself (`Settings → Always use offline demo mode` forces offline). Every module, calculation, report and Pitch Mode step works in both modes.

## Run locally

No build step and no dependencies. It is plain HTML, CSS and JavaScript.

```bash
cd qala2050
python3 -m http.server 8080        # or: npx serve .
# open http://localhost:8080
```

Opening `index.html` directly with a double-click also works. A local server is still recommended, because some browsers restrict `file://` storage.

### Offline competition kit (optional)
To run the **live MapLibre renderer without CDN access**, download `maplibre-gl.js` and `maplibre-gl.css` (v4.7.1, BSD-3-Clause) into `vendor/`. Without internet the tiles are still unavailable, so the app falls back to the offline demo, which needs nothing.

## Deploy (free)

- **GitHub Pages:** push this folder to a repository, then go to Settings → Pages → Deploy from branch → `/ (root)`.
- **Netlify / Cloudflare Pages:** drag and drop this folder. There is no build command and the publish directory is `.`.

After deploying, open the URL. The live map should load and show the badge "OPEN MAP DATA".

## Tests

```bash
node --test tests/engine.test.cjs tests/core.test.cjs tests/route.test.cjs   # 23 engine + 8 housing + 7 routing tests
node tests/browser/route.mjs                         # routing on the offline network, desktop + mobile
node tests/browser/intro.mjs                         # intro overlay: first paint, timing, background loading, replay rules
node tests/browser/housing-live.mjs <url> <out> <maplibre.js>   # modules, removed-module routing, Transport AI, housing, save/load, Pitch Mode on the live map (36 checks); serve the repo first, e.g. python3 -m http.server 8765
node tests/browser/tools.mjs <url> <out> <maplibre.js>          # bridge, park and accessible-city tools: offline desktop + mobile and live map (46 checks)
node tests/browser/utility.mjs <url> <out> <maplibre.js>        # Water AI and Energy AI, citywide (72 checks)
DENS=8 node tests/browser/utility-scale.mjs <url>              # citywide model at ~59 000 buildings (timing)
```
Browser smoke and interaction tests used during development are described in `docs/TEST_REPORT.md`.

## Pitch deck

`pitch/QALA2050_PitchDeck_KZ.pptx` (editable) and `.pdf` contain 10 slides in Kazakh, with speaker notes. To rebuild them:
```bash
cd pitch && NODE_PATH=$(npm root -g) node build_deck.js    # needs pptxgenjs, react, react-dom, react-icons, sharp
FOUNDER="Your Name" node build_deck.js                     # change presenter name
```
Scripts: `pitch/PITCH_SCRIPTS_KZ.md` (2 and 3 minutes). Jury questions: `pitch/JURY_QA_KZ.md`.

## Structure

```
index.html          shell
css/app.css         design system (midnight navy, cyan, emerald, amber, red)
js/i18n.js          kk (default) / ru / en dictionaries — identical key sets (tested)
js/engine.js        deterministic simulation engine (pure, Node-testable)
js/data.js          Overpass loader + offline demo dataset + verified landmarks
js/map-live.js      MapLibre/OpenFreeMap adapter (3D buildings, screening, picking)
js/map-lite.js      offline canvas 2.5D adapter (same API)
js/core.js          shared scenario state, undo/redo, persistence, map sync, shell
js/views.js         module panels
js/mayor.js         AI Mayor (rule-based; optional Claude when hosted as a claude.ai artifact)
js/reports.js       HTML / CSV / JSON / PNG exports and the «Экспорт» menu
js/housing.js       «Үй салу» / «Үйлерді қарау» map modes and info panel
js/route.js         Көлік AI routing: street graph, BPR travel times, fastest vs shortest, demo trip
js/route-ui.js      «Тиімді бағыт» card, map picking, route drawing
js/tools-kit.js     shared map sets and controls for «Негізгі құралдар»
js/tools-bridge.js  «Көпір салу» bridge simulator
js/tools-park.js    «Саябақ жобалау» park designer
js/tools-access.js  «Қолжетімді қала» barrier-free routing
js/tools-utility.js shared district + synthetic water/power networks
js/city-data.js    citywide buildings/streets/places from the map's vector tiles (MVT decoder)
js/tools-water.js   «Су шығыны» Water AI
js/tools-energy.js  «Энергия» Energy AI
js/config.js        housing config: demo district, Overpass mirrors
js/geo.js · osm.js · access.js · plots.js · listings.js   housing libraries (access.js: walking routes, benchmarks, score)
js/pitch.js         Pitch Mode and business model page
tests/              Node tests
pitch/              deck generator, deck, PDF, scripts, Q&A, screenshots
docs/               methodology, data sources, test report, roadmap
```

## AI and API keys
No key is ever put in the frontend. AI Mayor uses a transparent rule engine by default. When the page runs as a claude.ai artifact with the `sample` capability, the user can switch AI Mayor to Claude. The rule engine's numbers are still passed in as context. To add another LLM, put it behind your own backend and see `.env.example`.

## Honesty rules built into the product
- Every metric carries a status label: VERIFIED, OPEN MAP DATA, ESTIMATED, SIMULATED, DEMONSTRATION or UNAVAILABLE.
- Unknown building attributes show as *unavailable* and are never invented.
- Traffic is simulated, not real-time. The flood module is an educational proxy, not a forecast. Costs are hypothetical, not procurement prices. Revenue figures are hypotheses with no customers.
- AI Mayor never claims municipal authority. Citizen reports are never sent to the akimat.

## Attribution
Map data © OpenStreetMap contributors (ODbL), https://www.openstreetmap.org/copyright · Vector tiles: OpenFreeMap · Renderer: MapLibre GL JS · Data queries: Overpass API · Font: Inter (OFL).
