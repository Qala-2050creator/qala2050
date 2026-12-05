# Methodology — QALA 2050 simulation engine (`js/engine.js`)

All indicators come from one deterministic, pure function, `compute(state, data)`. The map, charts, AI Mayor, reports and Pitch Mode all read the same shared scenario state. There is no randomness, and every ratio is bounded and protected against division by zero (`div(a, b, default)`). Every assumption below can be edited in **Settings → Methodology**. Unit costs are edited in **Budget AI**.

## Coordinates
Local tangent plane around the reference point 44.85278 N, 65.50917 E: x = Δlng × 111 320 × cos(lat₀) m, y = Δlat × 110 540 m. This is accurate to well under 1 % across the city.

## Proposed objects
| Quantity | Formula |
|---|---|
| Floor area (GFA) | width × length × floors (buildings); site area (parks, solar, parking…) |
| Dwelling units | GFA × 0.78 ÷ 65 m² |
| Residents | units × household size (3.4) |
| Capacity defaults | school GFA/12 m² per seat · kindergarten /14 · hospital /100 per bed · clinic /7 per visit/shift · university /15 · lane capacity 900 veh/h · solar 0.055 kW/m² · water plant 2 m³/day per m² |
| Construction cost | (GFA or site area or units) × unit cost; scenario total × (1 + 10 % contingency) |
| Operating cost / yr | capex × type rate (1.2–8 %) · lifecycle = capex + opex × lifetime |
| Jobs | GFA ÷ type ratio (e.g. offices 18 m²/job, factory 80 m²/job) |

## Population and services
- Baseline population **316,800** (Akimat of Kyzylorda, gov.kz, city with subordinate settlements). This is VERIFIED.
- Residents are spread over sample points. In OSM mode the weights follow OSM residential land-use area; in demo mode they follow residential floor area. Both are labelled ESTIMATED.
- School demand = population × 0.19. Existing seats = baseline demand × 0.92 (assumed). Load = demand ÷ capacity.
- Kindergarten: 0.085 share, 0.85 ratio. Beds: need 5.5 per 1,000, existing 5.0 per 1,000. Clinic: 2.2 visits/shift per 1,000 × 100.
- **Accessibility:** a resident counts as covered if straight-line distance × 1.3 (detour factor, "estimated walking") is within the threshold. Thresholds: school 1,000 m, kindergarten 500 m, clinic 1,500 m, park 500 m, bus stop 400 m, sport 1,200 m, fire 3,000 m (straight line). The UI states which method applies. A routed network model is on the roadmap.
- **Gap finder:** the uncovered sample point that would bring the most uncovered residents within the threshold.

## Traffic (SIMULATED — not real-time)
- Link capacity = lanes × 900 veh/h. Default lanes: trunk 4, primary 4, secondary 2, tertiary 2.
- Base load = capacity × class V/C (trunk 0.74, primary 0.70, secondary 0.56, tertiary 0.44) × time-of-day factor (morning 1.0, evening 1.08, off-peak 0.55) × background growth.
- Generated peak-hour trips = units × 0.45 + jobs × 0.30 (+ GFA × 0.012 for malls). They are assigned to links within 4 km with weight 1/(d + 300)² and multiplied by a 2.5 segment-exposure factor.
- A new road or bridge attracts min(35 %, new capacity ÷ (new + nearby capacity)) of nearby load. Nearby means within 1.2 km, or for bridges, any other bridge within 4 km.
- Each proposed bus stop trims link load within 600 m by 3 %, up to 15 %. Transit-priority mode applies −10 %.
- A closed link's load moves to the 4 nearest open links within 2 km, in proportion to capacity. Total load is conserved (tested).
- V/C classes: < 0.6 low, < 0.8 moderate, < 1.0 high, ≥ 1.0 critical. Traffic index = load-weighted mean V/C.
- Local demand factor (since 4 Dec 2026): each segment's base load is multiplied by 0.7 + 0.3 × (nearby activity ÷ capacity-weighted mean), clamped to 0.7–1.45 and re-scaled so the capacity-weighted mean is 1. Activity = population of homes + 400 per mapped facility within 2.7 km, weighted by exp(−(d / 900 m)²). The citywide base load is unchanged; streets among more homes and destinations carry more of it. Before this, every street of a class had the same V/C, so congestion could not change a route. The traffic index rose slightly (demo data: 0.68 → 0.73) because it is a load-weighted mean.

## Көлік AI routing («Тиімді бағыт», `js/route.js`)
- Network: `D.roads` (OSM trunk–tertiary ways; vertices shared between ways are junctions). Offline demo network: segments are split where streets cross (same bridge status). One-way: OSM `oneway=yes/1/true/-1/reverse`, roundabouts.
- Coverage: the largest weakly connected component (Kyzylorda OSM, 4 Dec 2026: 390 of 404 km, 97 %). A point snaps to the nearest junction or vertex of that component within 600 m.
- Segment time = length ÷ free-flow speed × (1 + (V/C)⁴) (BPR form with α = 1, β = 4, chosen for signalised urban streets; not calibrated). Free-flow: trunk 55, primary 45, secondary 38, tertiary 32 km/h; a posted `maxspeed` gives 80 % of it, capped at class + 10 km/h. V/C comes from the traffic model of the current scenario and condition; closed segments are impassable.
- Fastest route = Dijkstra on time; shortest = Dijkstra on length, then timed with the same segment times. Minutes saved = difference of the two times. Reason: congested length avoided (V/C ≥ 0.8), lower average V/C, longer but faster, or same route.
- Demo trip: among junction pairs 2–7 km apart (sampled origins), the one with the largest peak-hour saving over the shortest route, preferring trips whose route differs between peak and off-peak.
- Limits: no turn penalties or signal timing, no residential streets, no live traffic; times are model estimates.

## Removed modules (5 Dec 2026)
«Инфрақұрылым», «Көпір салу», «Саябақ жобалау» and «Бизнес-модель» were removed with their navigation, panels and module code (`js/tools-bridge.js`, `js/tools-park.js`, the infrastructure and business-model views). Shared parts stay: bridges saved earlier remain road proposals (traffic model above, Көлік AI street graph via `Q.roadExtras`, drawn as a raised deck); parks saved earlier are ordinary park proposals (map, green-space and coverage model); the service-gap map layer and the Pitch Mode pricing slide keep working.

## Қолжетімді қала (`js/tools-access.js`)
- Graph: OSM ways with walking access in the demo district network area (same Overpass extract as the housing tools); offline, the demo street network.
- Barriers on edges: stairs = OSM `highway=steps` (verified); crossings = OSM `footway=crossing`, accessibility modelled (50 %); missing sidewalk = OSM `sidewalk=no` (verified); high kerb / missing ramp and poor sidewalk = modelled with a fixed hash of the OSM node pair (car roads: kerb 16 % of links > 30 m, 6 % for links > 300 m; local streets: poor sidewalk 22 %, kerb 7 %; footways: 8 %). The demo staircase is labelled «Демо кедергі».
- Costs per edge for each mode (speed wheelchair 0.9, older person 0.95, stroller 1.1, pedestrian 1.3 m/s): stairs impassable / +45 s / impassable / +8 s; kerb impassable when ramps are required (else +120 s) / +20 s / +40 s / 0; poor sidewalk time ×2.5 / ×1.5 / ×1.8 / ×1.1; inaccessible crossing +90 / +75 / +60 / +30 s. Fixed barriers cost nothing extra.
- Routing: Dijkstra on these costs; the shortest path by length is shown for comparison with the barriers that block it. Fix costs (estimate): ramp 6 M ₸, lowered kerb 0.4 M ₸, sidewalk 25 000 ₸/m, accessible crossing 8 M ₸.
- Demo: clinics nearest the network centre; homes (residential and untyped OSM buildings) 450–1 300 m away (demo network: up to 2.4 km) whose wheelchair route is within 25 % of the shortest path; for each, the first mid-route link whose blocking forces a detour of more than max(60 m, 6 %) is a candidate; the candidate with the clearest detour (up to +60 %) gets the demo staircase.
- Limits: no slope data, kerb heights or surface quality from surveys; treat modelled barriers as placeholders for a field audit.

## Су AI and Энергия AI — citywide model (`js/city-data.js`, `js/tools-utility.js`)
- **Coverage:** live map — every building in the OpenFreeMap/OpenMapTiles z14 tiles over the Kyzylorda box (S 44.79, W 65.40, N 44.90, E 65.62; 88 tiles, decoded in the browser). A building crossing tiles is kept once (the tile containing its centroid; duplicates by rounded centroid removed). Offline — all demo buildings. Fallback if the tiles fail — the OSM demo district (the panel says «demo district only»). Buildings added with the construction tools are appended automatically.
- **Category** (estimate): a POI inside the footprint decides first (school/kindergarten/college/university → school; hospital/clinic/doctors/dentist/pharmacy → health; shop/market/restaurant/café/bank/hotel → commercial; factory/works → industrial); then land use (commercial/retail → commercial, industrial/railway/garages → industrial, school/university → school, hospital → health; residential: < 350 m² and ≤ 7.5 m → house, otherwise apartments); otherwise size and height (≥ 10 m → apartments, < 320 m² and ≤ 7.5 m → house, > 2 500 m² and < 9 m → industrial, the rest → other). Floors = height ÷ 3.1 (default 5 m height = ESTIMATED).
- **Residents** (estimate): footprint × floors × 0.8 ÷ 28 m² for houses (at most 9 per house) and apartments, then scaled so the total equals the city population of the model (scale factor shown in the panel, clamped 0.4–3).
- **Banks and districts:** bank = side of the Syr Darya centre-line read from the same tiles (`waterway` class river, the named river with the longest length; OSM draws rivers downstream, and at a bend the summed normals of the two segments decide). The side with the city centre is the right bank. Without that layer (offline) the model's river polyline is used. District = nearest OSM place name (suburb, quarter, neighbourhood, village, hamlet) on the same bank; buildings > 2.5 km from any named place on their bank (or a bank without names) form numbered k-means zones (about one per 1 500 buildings, more where settlements are scattered, ≤ 8 per bank). Every building is in exactly one district, so city = Σ districts = Σ banks.
- **Street graph:** car-usable roads (motorway … service, bridges kept, tunnels dropped); segments split where they cross or meet (T-junctions within 3 m), split every ≤ 100 m, tile seams stitched (≤ 4 m), and separate pieces joined to the main network by the shortest synthetic connector (≤ 600 m; ≤ 3 km for pieces with ≥ 20 nodes). Each building attaches to the nearest node.
- **The networks are synthetic demonstrations**, not real utility data and not real underground locations: water — up to two pump stations per bank at the street nodes nearest the river, water towers at k-means centres of demand; pipes = multi-source shortest-path tree, diameter 100–800 mm by downstream demand. Power — substations at k-means centres of load, one transformer per 350 m cell with buildings, feeders = shortest-path tree from the substations; pump stations (75 kW each) on their nearest transformer.
- **Loads** (estimates): water = residents × L/person/day + floor area × (school 2, health 10, commercial 4, industrial 3, other 1.5 L/m²/day); evening peak = 0.3 kW per resident + floor area × (school 0.02, health 0.05, commercial 0.035, industrial 0.03, other 0.012 kW/m²); daily kWh = peak × 24 × load factor (residential 0.45, other 0.5).
- **Scope:** building / district / city. Totals are sums over the buildings in scope (no building counted twice). Selecting a district picks its largest pipe/feeder whose downstream buildings are all in that district, so a simulated failure stays inside it; at city level the default is a main carrying ≈ 5 % (water) or 8 % (power) of demand.
- **Map level of detail:** below zoom 13.4 — district choropleth, citywide heatmap (150 m cells) and mains only; above — buildings in view (up to 6 000, failures and the selection first) and links in view, redrawn 220 ms after each pan/zoom.

## Су AI (`js/tools-water.js`)
- Pipe failure: buildings downstream of the failed pipe lose supply (branched network). Lost water = leak rate × duration × 3.6 m³. Loss = lost water × 85 ₸/m³ + undelivered water (affected demand × duration) × tariff + repair 0.35 M ₸ + Ø(mm) × 3 000 ₸. Availability = 1 − affected demand ÷ total demand.
- Consumption: daily m³ = population × L/person/day × (1 − saving) × seasonal factor ÷ 1000 (winter 0.85, spring 1.0, summer 1.3, autumn 1.0); monthly × 30.4, annual × 365 at the selected factor; demand after growth with population × (1 + g)^years. The monthly chart uses a demo seasonal profile. Heatmap weights: city home points of the model and district buildings × the same factors.
- Irrigation: need at 100 % efficiency = lawn 2.6 L/m²/day + trees × the selected litres, × season (spring 0.7, summer 1.0, autumn 0.5, winter 0); applied water = need ÷ efficiency (sprinkler 65 %, drip 90 %). Parks and playgrounds placed with «Құрылыс симуляторы»: lawn = 65 % (playground 30 %) of the footprint, one tree per 120 m² (250 m²) — estimates; parks saved by the former park designer keep their tree count.
- Water–power: pump zone = buildings fed from the selected pump station; tower storage 800 m³ per two towers lasts storage ÷ hourly pump-zone demand; if the pump is unpowered (and no backup) longer than that, the pump zone has no water.

## Энергия AI (`js/tools-energy.js`)
- Blackout: a failed feeder section disconnects every transformer downstream; a failed transformer only its own buildings; a failed substation all of its transformers (+2 h recovery). Recovery = base repair time + 2 × distance from the substation ÷ crew speed. Unserved energy = load cut × recovery time. Restoration relights buildings outward from the substation over ~2.6 s.
- Solar: roof grid of 1.13 × 2.28 m panels in rows 1.1 m apart, 1 m setback inside the real footprint, filled from the middle; max panels = cells that fit. kWp = panels × W ÷ 1000; daily kWh = kWp × sun hours × efficiency (default 450 W, 4.5 h, 80 %); monthly × 30.4; savings = monthly × (self-consumption × tariff + (1 − self-consumption) × export price) — exports do not earn the retail tariff; cost = W × ₸/W; payback = cost ÷ annual savings. Defaults (estimates): 25 ₸/kWh, 70 % self-consumption, 12 ₸/kWh export, 380 ₸/W.
- Smart lighting: conventional kWh/night = lights × W × hours. Smart = conventional × (dim + (1 − dim) × full-power share), full-power share = 1 − e^(−vehicles/h × 12 s ÷ 3600). Night traffic from Көлік AI = off-peak load of the nearest modelled road × 0.1 (or set manually). The street is the longest named street in the selected district (city level: within 900 m of the centre). Citywide lighting (estimate): one lamp per 35 m of street; main roads use the Көлік AI night flow, local streets 15 vehicles/h.

## Environment (ESTIMATED proxies)
- Green area = mapped parks + proposed parks/playgrounds + trees × 30 m² canopy. Benchmark 9 m²/person, a commonly cited planning reference.
- Heat proxy per 600 m cell = clamp(0.30 + 0.75 × density − 1.6 × green share, 0, 1). The city value is population-weighted.
- Electricity = population × 1,400 kWh + non-residential GFA × 150 kWh/m². Solar = MW × 1,500 kWh/kWp.
- CO₂ = (electricity − solar) × 0.6 t/MWh + population × 2.2 t (heating and transport).
- Water = population × 180 L/day. Supply = baseline demand × 1.12 + proposed water plants.

## Risk (educational demonstrations)
- **Flood:** no validated DEM is used. Terrain is assumed to rise 0.4 m per 100 m from the river centre-line, so band width = water rise ÷ 0.004. The model reports exposed residents, facilities, roads, proposals and (demo mode) buildings.
- **Heat:** proxy + 0.04 per °C. Cells above 0.62 count as "hot". Vulnerable residents are assumed at 8 %.
- **Drought / water:** supply reduced by the selected percentage, then compared with demand.
- **Facility failure:** every n-th facility of the chosen type is switched off, deterministically.
- **Evacuation:** residents within 600 m of trunk or primary roads.

## City Health Index (internal, not an official ranking)
CHI = 0.20·T + 0.20·E + 0.20·I + 0.15·A + 0.15·Ec + 0.10·R, with each category clamped to 0–100.
- T = 100 × clamp(1 − (index − 0.55) / 0.6)
- E = 50 × min(1, green per person ÷ 9) + 30 × (1 − heat) + 20 × min(1, renewable share ÷ 0.3)
- I = mean of capacity ÷ demand (capped at 1) for schools, kindergartens, beds, clinics and water, × 100
- A = mean coverage of school, kindergarten, health, park and transit, × 100
- Ec = 50 × min(1, jobs ratio ÷ 0.45) + 50 × budget health (1 − overrun ÷ budget)
- R = 50 × (1 − exposed share at the 2 m reference flood) + 30 × fire coverage + 20 × water reserve score
- Risk score = 100 − (0.5 R + 0.25 T + 0.25 I)

## Budget optimiser
A greedy benefit/cost knapsack over 11 candidate projects. Benefit = Σ objective weight × base benefit × need multiplier. The need multiplier grows when modelled load is above 1 or coverage is low. Each additional copy of the same project is worth 0.7 times the previous one, with at most 4 picks per project. The plan never exceeds the remaining budget (tested).

## Business suitability
Score = 0.30 × residents within 800 m + 0.20 × road proximity + 0.15 × bus stops within 400 m + 0.20 × (1 − competitors within 500 m ÷ 6) + 0.15 × institutions within 700 m, each normalised to 0–1. The score does not claim real demand or profitability.

## Future mode
Fifteen hypothetical objects per strategy are added in 2030, 2040 and 2050, in zones on the left bank, east and west. Background population growth is 1.0 % (green), 1.6 % (economic) or 1.3 % (balanced) per year. Future residential capacity absorbs that growth first, and the remainder densifies existing areas. These are not official plans.

---

## Housing tools methodology (Үй салу, Үйлерді қарау)

### Координаттар
Қызылорда орталығы (44,85278 N, 65,50917 E) маңында жергілікті метрлік проекция қолданылады (WGS84 эллипсоиды бойынша меридиан мен параллель ұзындығы). Қала аумағында қатесі 0,1%-дан аз (`js/geo.js`).

### 3D ғимараттар
- Демо ауданнан тыс ғимараттар OpenFreeMap тайлдарынан алынады: `render_height`, `render_min_height`.
- Демо ауданда OSM контурлары (Overpass) өз қабатымызда 0,6 м кеңейтіліп сызылады. Сондықтан тайл ғимараты ішінде жасырынады, ал біздің ғимараттарда атрибуттар (түрі, мекенжайы, қабаты) бар.
- Биіктік: OSM `height` тегі бар болса — сол мән (OSM мәні); `building:levels` × 3,66 м — бағалау; тег жоқ болса 5 м — болжам. Контуры жоқ жер бос қалады.

### Модельдік телімдер (`js/plots.js`)
- Жолдардың басым бағыты анықталады (сегмент ұзындығымен өлшенген гистограмма, mod 90°). Демо аудан осы бағытта 60 × 44 м торға бөлінеді (телім 56 × 40 м, аралық 4 м).
- Ұяшық телім ретінде алынбайды, егер: су полигонының ішінде болса, су сызығынан 6 м-ден жақын болса, өзен арнасынан 110 м-ден жақын болса, жолға тиіп тұрса (жол ені/2 + 1,5 м) немесе 200 м ішінде ғимарат пен жол болмаса.
- Мәртебе былай беріледі: ғимаратқа 3 м-ден жақын болса — «бос емес»; жасыл, спорт, әлеуметтік, құрылыс, өнеркәсіп аумағымен қиылысса немесе өзен арнасынан 250 м-ден жақын болса — «қолжетімсіз». Қалған ұяшықтарға генератор **айқын** «бос» мәртебесін береді. Барлығы «Модельдік телім» деп белгіленеді.
- Демо аудан орталығына ең жақын 18 бос телім, олардың 160 м маңындағы 26 бос емес телім және 260 м маңындағы 12 қолжетімсіз телім көрсетіледі.

### Үй орналастыру
- Ғимарат телімнің ең ұзын қабырғасы бағытында орналасады. Ұзындығы ≤ 48 м, ені ≤ 16 м (3 қабатқа дейін: 30 × 13 м), шекарадан 5 м шегініспен. Сыймаса, өлшемі кішірейтіледі.
- Орналастыру алдында қайта тексеріледі: мәртебе «бос», телімде жоба жоқ, геометрия қарапайым полигон, аудан ≥ 400 м², OSM ғимараты жоқ, іздері шегініспен сыяды.
- Үй құрылыс симуляторының «apartment» жобасы ретінде қосылады: биіктігі қабат × 3,3 м, пәтер саны мен құны симулятор формулаларымен. Пәтер саны = іздер × қабат × 0,72 ÷ 62 м² (модель бағасы).

### Жаяу қолжетімділік (`js/access.js`)
- Граф OSM `highway` жолдарынан құрылады: footway, path, steps, pedestrian, living_street, residential, service, unclassified, tertiary, secondary, primary, track, cycleway. `foot=no` және жеке жолдар алынып тасталады. Түйіндер OSM node id бойынша жалғанады.
- Бастау нүктесі ең жақын жол сегментіне 300 м шегінде, ал нысандар 150 м шегінде жапсырылады. Осы түзу жалғағыштар қашықтыққа қосылады.
- Бір мақсатты көп нысанды Dijkstra алгоритмі әр санаттың ең жақын нысанын 4 км шегінде табады. Саябақ үшін полигон шекарасы бойымен әр 30 м сайын қойылған кіру нүктелері қолданылады.
- Жаяу уақыт = желі қашықтығы ÷ 80 м/мин, жоғары қарай дөңгелектенеді. Желі табылмаса — түзу сызық қашықтығы, «Түзу сызық бойынша» белгісімен.
- **15 минуттық аймақ:** 1 200 м-ге дейінгі Dijkstra; көшелер 5, 10 және 15 минуттық белдеулерге бөлінеді; осы аймаққа кіретін нысандар саналады.
- **Қолжетімділік ұпайы (0–100):** әр санат үшін бағдарға дейін 100 ұпай, бағдардың 3 есесінде 0 ұпай. Бағдарлар: аялдама 5, саябақ 10, дүкен 10, мектеп 15, емхана 20 мин. Салмақтар: аялдама 0,25, саябақ 0,2, мектеп 0,2, емхана 0,15, дүкен 0,2.
- **Жасыл аймақ үлесі:** 500 м радиуста 20 м тормен OSM жасыл полигондарына түскен нүктелер үлесі.

## Network AI — «Интернет және байланыс» (`js/tools-network.js`)
- **Data:** buildings, residents, banks and districts from the citywide model above. **Tower sites are demonstration locations** for three networks (Beeline; Kcell, also sold as activ; Tele2 / Altel, one network — operator structure per gov.kz): weighted k-means of residents + floor area per network (≈ residents ÷ 12 000 + urban km² ÷ 4.5 sites, 6–48), snapped to a street node ≥ 110 m from the river and ≥ 250 m from the network's other sites; heights 30–45 m; 3G and 4G on every site, 5G on each network's busiest 35 % (residents within 1 km). Market shares 36 / 38 / 26 % are demo assumptions. OSM communication masts (`man_made=mast|tower`, `tower:type=communication`) are fetched from Overpass and shown by position only (no radio data in OSM).
- **Grid:** 150 m cells around every building (3 × 3 neighbourhood); per cell building cover, area-weighted mean height and residents. Environment class: dense urban (cover ≥ 30 %, Cm = 3 dB), urban (≥ 14 %), suburban (≥ 4 %, Hata suburban correction), open (open-area correction + 5 dB).
- **Path loss:** Okumura-Hata (f < 1 500 MHz) or COST-231 Hata (≥ 1 500 MHz; used above 2 GHz as an approximation), mobile 1.5 m, base = tower height, d ≥ 20 m; never below free-space loss. Obstruction: along the tower → cell ray (samples every 150 m, from 20 % of the path), a cell with cover > 12 % whose mean height is above the ray adds 3 dB, at most 12 dB. Received power = Tx (dBm) + 17 dBi − 2 dB cable − loss − obstruction; a tower only serves cells within its coverage radius.
- **Level and SINR:** 3G RSCP = wideband − 10 dB; 4G RSRP = wideband − 10·log₁₀(1 200); 5G SS-RSRP = wideband − 10·log₁₀(3 276). Classes (strong / moderate / weak / very weak, below = none): 3G −80/−92/−102/−110 dBm, 4G −90/−100/−110/−118, 5G −88/−98/−108/−116. SINR = best server ÷ (0.5 × other towers of the same network + thermal noise −174 dBm/Hz + 10·log₁₀(B) + 7 dB). «Барлық желілер» picks the strongest network per cell.
- **Defaults per generation (editable):** 3G 2 100 MHz, 43 dBm, 5 km, 5 MHz, 1 layer; 4G 1 800 MHz, 46 dBm, 4 km, 20 MHz × 2 carriers, 2×2 MIMO; 5G 3 500 MHz, 49 dBm, 1.5 km, 100 MHz, 4 layers.
- **Indoor:** extra loss 3G 11, 4G 13, 5G 19 dB (+3 dB for footprints > 1 500 m²).
- **Speed and latency (estimates):** spectral efficiency = min(peak, 0.75·log₂(1 + SINR)), zero below −6.5 dB (peak 3G 2.8, 4G 5.5, 5G 7.4 b/s/Hz); peak user rate = bandwidth × SE × layers × 0.8. Tower capacity = bandwidth × mean SE of its users × layers × 0.8 × 3 sectors × carriers; busy-hour active users = served residents × network share × 0.8 % × device share (3G 15 %, 4G 85 %, 5G 40 %); download = min(peak, capacity ÷ active users × (0.6 + 0.4 q)), q = signal position between the very-weak and strong thresholds; upload = download × (3G 0.35, 4G 0.30, 5G 0.18) × max(0.15, q); latency = base (3G 65, 4G 32, 5G 14 ms) + 30 (1 − q) + 15 × load.
- **City figures:** population coverage = residents whose indoor signal is weak or better; area coverage, strong- and weak-signal area on outdoor cells (weak = weak + very weak + none); average speed and latency weighted by covered residents.
- **New tower:** same model; cost (estimate) = 12 M ₸ site + 0.55 M ₸ per metre of mast + 8 M ₸ power and backhaul + radio equipment (3G 18, 4G 28, 5G 55 M ₸). Not allowed within 80 m of the river centre-line, inside a building or within 60 m of another virtual tower; refused when the cost exceeds the budget limit. Before / after compares the network without and with the tower.
- **Recommendations:** cells whose residents have very weak or no indoor signal; the cell with the most such residents within 800 m (5G 500 m) is the centre of a gap; the site is the nearest free street node (≥ 110 m from the river, ≥ 250 m from towers, not in a building); a 35 m tower of the current generation is simulated there and kept if it covers ≥ 50 more residents; up to six, sorted by residents gained.
- **Limits:** no terrain model (flat city), no antenna azimuth / tilt, no real operator data, no measured speeds. Treat every value as a planning illustration.
