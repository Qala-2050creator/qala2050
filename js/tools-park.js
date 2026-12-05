/* Digi Qala — «Саябақ жобалау»: park designer with a live isometric preview.
 * One deterministic layout (paths, fountain, play and sport zones, benches, lights, flower beds, bike loop, trees)
 * feeds the preview, the 3D map objects and every calculation, so what you see is what is counted.
 * Trees are taken in a fixed order from stable candidate spots: adding trees keeps the ones already placed. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK, esc = Q.esc, $ = Q.$, $$ = Q.$$;
  const DICT = {
    kk: {
      waterAI: 'Су AI суару: дәстүрлі → тамшылату (тәулігіне)', srcBld: 'OSM ғимараттары бойынша бағалау (аудан × қабат × 0,8 / 28 м²)', sub: 'Саябақ жобалап, оның құнын, суды, көлеңкені және тұрғындарға қолжетімділігін бірден есептеңіз',
      hero: 'Жасыл аймақ конструкторы', live: 'Тірі алдын ала көрініс',
      area: 'Аумағы', trees: 'Ағаштар', benches: 'Орындықтар', paths: 'Жаяу жүргінші жолдары', fountains: 'Субұрқақтар', play: 'Балалар алаңдары', sport: 'Спорт нысандары', lights: 'Шамдар',
      flowers: 'Гүлзарлар', bike: 'Велосипед жолы', sport0: 'жоқ', sport1: 'баскетбол', sport2: 'баскетбол + футбол', sport3: 'баскетбол + футбол + воркаут',
      maxTrees: 'ең көбі {n} ағаш сыяды', ha: 'га', pcs: 'дана',
      place: 'Орнын картадан таңдау', placing: 'Саябақ орнын картадан басыңыз…', placed: 'Орны: {x}', notPlaced: 'Орны таңдалмаған', rotate: 'Бұру',
      build: 'Саябақ салу', edit: 'Өңдеу', save: 'Сақтау', del: 'Өшіру', reset: 'Бастапқы күйге қайтару', cancel: 'Болдырмау',
      built: 'Салынған саябақтар', none: 'Әзірге саябақ салынған жоқ.', editing: 'Өңделуде: {n}',
      budget: 'Құрылыс бюджеті', maint: 'Жылдық күтім', water: 'Суару суы', green: 'Жасыл аумақ', access: 'Тұрғындарға қолжетімді', shade: 'Көлеңке',
      perDay: 'м³/тәулік (жаз)', perYear: 'жылына', residents: 'тұрғын ≤{r} м жаяу', newRes: '{n} адам бұрын саябақсыз еді', shadeN: 'ағаштар өскенде (≈10 жыл)', ofArea: 'аумақтың {p}',
      noSpot: 'Қолжетімділік үшін картадан орын таңдаңыз',
      conflicts: 'Орын тексерісі', cOk: 'Қақтығыс жоқ — салуға болады', cWater: 'Суға түседі', cRoad: 'Негізгі жол кеседі: {n}', cRoadMinor: 'Ішкі жол/көше кеседі: {n}', cBld: 'Ғимараттармен қиылысады: {n}', cUnknown: 'Ғимараттарды тексеру үшін жақындатыңыз (zoom ≥ 14)',
      blocked: 'Бұл жерге салуға болмайды', breakdown: 'Бюджет құрамы', method: 'Әдістеме',
      methodT: 'Бірлік бағалары (бағалау, 2026, ₸): көгалдандыру 4 500/м², жаяу жол 18 000/м², веложол 22 000/м², ағаш 85 000, орындық 180 000, шам 650 000, субұрқақ 45 млн, балалар алаңы 35 млн, баскетбол 18 млн, футбол алаңы 60 млн, воркаут 12 млн, гүлзар 12 000/м², жоба және күтпеген шығын 12%. Су: көгал 4 л/м²/тәулік, ағаш 40 л, гүлзар 6 л/м², субұрқақ 2 м³ булану. Көлеңке: 1 − e^(−ағаш×38,5 м²/аумақ). Қолжетімділік: тұрғын үйден саябақ шетіне дейін түзу қашықтық × {d} ≤ {r} м (қала моделімен бірдей).',
      sim: 'Модель', est: 'Бағалау', osm: 'OSM деректері', demo: 'Демо деректер',
      nBuilt: 'Саябақ салынды: {n}', nSaved: 'Саябақ сақталды', nDraft: 'Жоба сақталды', nDel: 'Саябақ өшірілді', nPick: 'Саябақ орнын картадан басыңыз', confirmDel: '«{n}» саябағын өшіру керек пе?', name: 'Саябақ',
      i_grass: 'Көгал', i_paths: 'Жолдар', i_bike: 'Веложол', i_trees: 'Ағаштар', i_benches: 'Орындықтар', i_lights: 'Шамдар', i_fount: 'Субұрқақтар', i_play: 'Балалар алаңы', i_sport: 'Спорт', i_flowers: 'Гүлзарлар', i_extra: 'Жоба + резерв',
      lg_path: 'жол', lg_bike: 'веложол', lg_play: 'балалар', lg_sport: 'спорт', lg_water: 'су'
    },
    ru: {
      waterAI: 'Полив по Вода AI: обычный → капельный (в сутки)', srcBld: 'оценка по зданиям OSM (площадь × этажи × 0,8 / 28 м²)', sub: 'Спроектируйте парк и сразу получите стоимость, полив, тень и доступность для жителей',
      hero: 'Конструктор зелёной зоны', live: 'Живой предпросмотр',
      area: 'Площадь', trees: 'Деревья', benches: 'Скамейки', paths: 'Пешеходные дорожки', fountains: 'Фонтаны', play: 'Детские площадки', sport: 'Спортивные объекты', lights: 'Фонари',
      flowers: 'Клумбы', bike: 'Велодорожка', sport0: 'нет', sport1: 'баскетбол', sport2: 'баскетбол + футбол', sport3: 'баскетбол + футбол + воркаут',
      maxTrees: 'помещается до {n} деревьев', ha: 'га', pcs: 'шт',
      place: 'Выбрать место на карте', placing: 'Нажмите на карту, где будет парк…', placed: 'Место: {x}', notPlaced: 'Место не выбрано', rotate: 'Поворот',
      build: 'Построить парк', edit: 'Изменить', save: 'Сохранить', del: 'Удалить', reset: 'Вернуть по умолчанию', cancel: 'Отмена',
      built: 'Построенные парки', none: 'Парков пока нет.', editing: 'Редактируется: {n}',
      budget: 'Бюджет строительства', maint: 'Содержание в год', water: 'Вода на полив', green: 'Зелёная площадь', access: 'Доступен жителям', shade: 'Тень',
      perDay: 'м³/сут (лето)', perYear: 'в год', residents: 'жителей ≤{r} м пешком', newRes: '{n} чел. раньше без парка', shadeN: 'когда деревья вырастут (≈10 лет)', ofArea: '{p} площади',
      noSpot: 'Выберите место на карте, чтобы посчитать доступность',
      conflicts: 'Проверка места', cOk: 'Конфликтов нет — можно строить', cWater: 'Попадает на воду', cRoad: 'Пересекает магистраль: {n}', cRoadMinor: 'Пересекает улицу/проезд: {n}', cBld: 'Пересекает здания: {n}', cUnknown: 'Приблизьте карту (zoom ≥ 14), чтобы проверить здания',
      blocked: 'Здесь строить нельзя', breakdown: 'Состав бюджета', method: 'Методика',
      methodT: 'Удельные цены (оценка, 2026, ₸): озеленение 4 500/м², дорожки 18 000/м², велодорожка 22 000/м², дерево 85 000, скамейка 180 000, фонарь 650 000, фонтан 45 млн, детская площадка 35 млн, баскетбол 18 млн, футбольное поле 60 млн, воркаут 12 млн, клумбы 12 000/м², проект и резерв 12%. Вода: газон 4 л/м²/сут, дерево 40 л, клумбы 6 л/м², фонтан 2 м³ испарения. Тень: 1 − e^(−деревья×38,5 м²/площадь). Доступность: прямое расстояние от дома до края парка × {d} ≤ {r} м (как в модели города).',
      sim: 'Модель', est: 'Оценка', osm: 'Данные OSM', demo: 'Демо-данные',
      nBuilt: 'Парк построен: {n}', nSaved: 'Парк сохранён', nDraft: 'Проект сохранён', nDel: 'Парк удалён', nPick: 'Нажмите на карту, где будет парк', confirmDel: 'Удалить парк «{n}»?', name: 'Парк',
      i_grass: 'Газон', i_paths: 'Дорожки', i_bike: 'Велодорожка', i_trees: 'Деревья', i_benches: 'Скамейки', i_lights: 'Фонари', i_fount: 'Фонтаны', i_play: 'Детские площадки', i_sport: 'Спорт', i_flowers: 'Клумбы', i_extra: 'Проект + резерв',
      lg_path: 'дорожка', lg_bike: 'велодорожка', lg_play: 'дети', lg_sport: 'спорт', lg_water: 'вода'
    },
    en: {
      waterAI: 'Water AI irrigation: conventional → drip (per day)', srcBld: 'estimate from OSM buildings (area × floors × 0.8 / 28 m²)', sub: 'Design a park and instantly see its cost, irrigation, shade and how many residents it serves',
      hero: 'Green space designer', live: 'Live preview',
      area: 'Area', trees: 'Trees', benches: 'Benches', paths: 'Walking paths', fountains: 'Fountains', play: 'Playgrounds', sport: 'Sports facilities', lights: 'Streetlights',
      flowers: 'Flower beds', bike: 'Bike path', sport0: 'none', sport1: 'basketball', sport2: 'basketball + football', sport3: 'basketball + football + workout',
      maxTrees: 'room for up to {n} trees', ha: 'ha', pcs: 'pcs',
      place: 'Pick location on map', placing: 'Click the map where the park goes…', placed: 'Location: {x}', notPlaced: 'No location yet', rotate: 'Rotation',
      build: 'Build park', edit: 'Edit', save: 'Save', del: 'Delete', reset: 'Reset to defaults', cancel: 'Cancel',
      built: 'Built parks', none: 'No parks yet.', editing: 'Editing: {n}',
      budget: 'Construction budget', maint: 'Yearly maintenance', water: 'Irrigation water', green: 'Green area', access: 'Residents served', shade: 'Shade',
      perDay: 'm³/day (summer)', perYear: 'per year', residents: 'residents ≤{r} m walk', newRes: '{n} people had no park before', shadeN: 'when trees mature (≈10 yrs)', ofArea: '{p} of area',
      noSpot: 'Pick a location on the map to count access',
      conflicts: 'Site check', cOk: 'No conflicts — ready to build', cWater: 'Falls on water', cRoad: 'Crosses a main road: {n}', cRoadMinor: 'Crosses a street/lane: {n}', cBld: 'Overlaps buildings: {n}', cUnknown: 'Zoom in (≥ 14) to check buildings',
      blocked: 'Cannot build here', breakdown: 'Budget breakdown', method: 'Method',
      methodT: 'Unit prices (estimate, 2026, ₸): landscaping 4,500/m², paths 18,000/m², bike path 22,000/m², tree 85,000, bench 180,000, light 650,000, fountain 45 M, playground 35 M, basketball 18 M, football pitch 60 M, workout 12 M, flower beds 12,000/m², design and contingency 12%. Water: lawn 4 L/m²/day, tree 40 L, beds 6 L/m², fountain 2 m³ evaporation. Shade: 1 − e^(−trees×38.5 m²/area). Access: straight-line distance from home to park edge × {d} ≤ {r} m (same as the city model).',
      sim: 'Model', est: 'Estimate', osm: 'OSM data', demo: 'Demo data',
      nBuilt: 'Park built: {n}', nSaved: 'Park saved', nDraft: 'Design saved', nDel: 'Park deleted', nPick: 'Click the map where the park goes', confirmDel: 'Delete park “{n}”?', name: 'Park',
      i_grass: 'Lawn', i_paths: 'Paths', i_bike: 'Bike path', i_trees: 'Trees', i_benches: 'Benches', i_lights: 'Lights', i_fount: 'Fountains', i_play: 'Playgrounds', i_sport: 'Sport', i_flowers: 'Flower beds', i_extra: 'Design + contingency',
      lg_path: 'path', lg_bike: 'bike', lg_play: 'kids', lg_sport: 'sport', lg_water: 'water'
    }
  };
  const tr = K.tr(DICT);
  const DEF = { ha: 3, trees: 220, benches: 24, paths: 3, fountains: 1, play: 1, sport: 2, lights: 18, flowers: true, bike: true, at: null, rot: 0, edit: null };
  const COST = { grass: 4500, path: 18000, bike: 22000, tree: 85000, bench: 180000, light: 650000, fountain: 45e6, play: 35e6, basket: 18e6, foot: 60e6, workout: 12e6, flower: 12000, extra: 0.12 };
  const WATER = { grass: 4, tree: 40, flower: 6, fountain: 2000 };   // litres/day
  const CANOPY = 38.5;   // m² crown of a mature tree (r ≈ 3.5 m)
  const P = Q.PK = {};
  const st = () => { if (!Q.S.parkT || typeof Q.S.parkT !== 'object') Q.S.parkT = Object.assign({}, DEF); return Q.S.parkT; };
  const built = () => (Q.S.proposals || []).filter((p) => p.type === 'park' && p.park);

  /* ---------- layout (local metres, x east, y north, origin = centre) ---------- */
  const distSeg = (p, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = dx * dx + dy * dy; let t = L ? ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / L : 0; t = Math.max(0, Math.min(1, t)); return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dy); };
  const distPl = (p, pts) => { let d = Infinity; for (let i = 1; i < pts.length; i++) d = Math.min(d, distSeg(p, pts[i - 1], pts[i])); return d; };
  const plLen = (pts) => { let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return L; };
  const curve = (a, c, b, n) => { const o = []; for (let i = 0; i <= (n || 16); i++) { const t = i / (n || 16); o.push([(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]); } return o; };
  const rectPts = (hw, hh) => [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh], [-hw, -hh]];
  const LCACHE = new Map();
  P.layout = (c) => {
    const key = JSON.stringify([c.ha, c.trees, c.benches, c.paths, c.fountains, c.play, c.sport, c.lights, c.flowers, c.bike]);
    if (LCACHE.has(key)) return LCACHE.get(key);
    const A = c.ha * 10000, W = Math.sqrt(A * 1.4), H = A / W, hw = W / 2, hh = H / 2, s = Math.min(W, H);
    const paths = [], zones = [], fountains = [], benches = [], lights = [], flowers = [], trees = [];
    // perimeter promenade + inner network
    paths.push({ pts: rectPts(hw - 7, hh - 7), w: 4, kind: 'main' });
    const pr = Math.min(18 + s * 0.05, 40);   // plaza radius around the central fountain
    const net = [
      { pts: [[-hw + 7, 0], [-pr, 0]], w: 4 }, { pts: [[pr, 0], [hw - 7, 0]], w: 4 },
      { pts: [[0, -hh + 7], [0, -pr]], w: 3.5 }, { pts: [[0, pr], [0, hh - 7]], w: 3.5 },
      { pts: curve([-hw + 7, hh - 7], [-hw * 0.15, hh * 0.55], [-pr * 0.72, pr * 0.72]), w: 3 },
      { pts: curve([hw - 7, -hh + 7], [hw * 0.2, -hh * 0.5], [pr * 0.72, -pr * 0.72]), w: 3 }
    ];
    const nP = Math.max(1, Math.min(6, c.paths | 0));
    const order = [[0, 1], [2, 3], [4], [5]];
    let used = 0; for (const grp of order) { if (used >= nP) break; for (const i of grp) paths.push(Object.assign({ kind: 'inner' }, net[i])); used++; }
    if (nP >= 5) paths.push({ pts: K.circle([0, 0], pr + 3, 36).concat([[pr + 3, 0]]), w: 3, kind: 'ring' });
    if (nP >= 6) paths.push({ pts: curve([-hw + 7, -hh * 0.55], [-hw * 0.35, -hh * 0.05], [-hw * 0.12, -hh + 7]), w: 2.5, kind: 'inner' });
    const bike = c.bike ? { pts: rectPts(hw - 15, hh - 15), w: 2.6 } : null;
    // fountains
    const nF = Math.max(0, Math.min(3, c.fountains | 0));
    const fPos = [[0, 0], [-hw * 0.5, hh * 0.08], [hw * 0.5, -hh * 0.08]];
    for (let i = 0; i < nF; i++) fountains.push({ c: fPos[i], r: i ? Math.min(9, 4 + s * 0.012) : Math.min(15, 6 + s * 0.02) });
    // activity zones by quadrant
    const q = (sx, sy) => [sx * (hw * 0.52), sy * (hh * 0.5)];
    const fit = (a, b) => { const k = Math.min(1, (hw * 0.4) / a, (hh * 0.36) / b); return [a * k, b * k]; };
    const nPl = Math.max(0, Math.min(2, c.play | 0));
    if (nPl >= 1) { const [a, b] = fit(14, 11); zones.push({ kind: 'play', c: q(1, 1), a, b }); }
    if (nPl >= 2) { const [a, b] = fit(13, 10); zones.push({ kind: 'play', c: q(-1, -1), a, b }); }
    const nS = Math.max(0, Math.min(3, c.sport | 0));
    if (nS >= 1) { const [a, b] = fit(14, 7.5); zones.push({ kind: 'basket', c: q(1, -1), a, b }); }
    if (nS >= 2) { const [a, b] = fit(Math.min(30, 12 + s * 0.06), Math.min(20, 8 + s * 0.04)); zones.push({ kind: 'foot', c: q(-1, 1), a, b }); }
    if (nS >= 3) { const [a, b] = fit(8, 6); zones.push({ kind: 'workout', c: nPl >= 2 ? [hw * 0.5, hh * 0.02 + 14] : q(-1, -1), a, b }); }
    // flower beds around the plaza and along the main axis
    if (c.flowers) {
      for (let k = 0; k < 8; k++) { const a0 = k / 8 * Math.PI * 2 + 0.2, a1 = a0 + 0.5, r0 = pr - 6, r1 = pr - 1.5; const arc = []; for (let j = 0; j <= 6; j++) { const a = a0 + (a1 - a0) * j / 6; arc.push([r1 * Math.cos(a), r1 * Math.sin(a)]); } for (let j = 6; j >= 0; j--) { const a = a0 + (a1 - a0) * j / 6; arc.push([r0 * Math.cos(a), r0 * Math.sin(a)]); } flowers.push({ pts: arc, tone: k % 3 }); }
      for (const sx of [-1, 1]) for (let k = 1; k <= 3; k++) { const x = sx * (pr + k * (hw - pr - 10) / 4); flowers.push({ pts: [[x - 4, 3.2], [x + 4, 3.2], [x + 4, 6], [x - 4, 6]], tone: k % 3 }); flowers.push({ pts: [[x - 4, -6], [x + 4, -6], [x + 4, -3.2], [x - 4, -3.2]], tone: (k + 1) % 3 }); }
    }
    // benches and lights placed along the walking network, evenly
    const walk = paths.filter((p) => p.kind !== 'ring' || true), wl = walk.map((p) => plLen(p.pts)), WL = wl.reduce((a, b) => a + b, 0);
    const spread = (n, cb) => { for (let i = 0; i < n; i++) { let d = (i + 0.5) / n * WL, j = 0; while (j < walk.length - 1 && d > wl[j]) { d -= wl[j]; j++; } const a = K.along(walk[j].pts, wl[j] ? d / wl[j] : 0); cb(a, walk[j], i); } };
    spread(Math.max(0, c.benches | 0), (a, p, i) => { const n = [a.u[1], -a.u[0]], sd = i % 2 ? 1 : -1, off = p.w / 2 + 1.4; benches.push({ p: [a.p[0] + n[0] * off * sd, a.p[1] + n[1] * off * sd], u: a.u }); });
    spread(Math.max(0, c.lights | 0), (a, p, i) => { const n = [a.u[1], -a.u[0]], sd = i % 2 ? -1 : 1, off = p.w / 2 + 0.8; lights.push([a.p[0] + n[0] * off * sd, a.p[1] + n[1] * off * sd]); });
    // tree candidates: jittered grid with clearances; a fixed order so more trees = the same trees plus new ones
    const rnd = K.rng(9173 + Math.round(c.ha * 10)), cand = [], step = 5.5;
    const lines = paths.map((p) => ({ pts: p.pts, cl: p.w / 2 + 2.2 })).concat(bike ? [{ pts: bike.pts, cl: bike.w / 2 + 2 }] : []);
    for (let y = -hh + 5; y <= hh - 5; y += step) for (let x = -hw + 5; x <= hw - 5; x += step) {
      const p = [x + (rnd() - 0.5) * step * 0.7, y + (rnd() - 0.5) * step * 0.7], key = rnd();
      if (Math.abs(p[0]) > hw - 3.5 || Math.abs(p[1]) > hh - 3.5) continue;
      if (Math.hypot(p[0], p[1]) < pr + 3.5) continue;
      if (fountains.some((f) => Math.hypot(p[0] - f.c[0], p[1] - f.c[1]) < f.r + 5)) continue;
      if (zones.some((z) => Math.abs(p[0] - z.c[0]) < z.a + 3 && Math.abs(p[1] - z.c[1]) < z.b + 3)) continue;
      if (lines.some((l) => distPl(p, l.pts) < l.cl)) continue;
      if (flowers.some((f) => { const xs = f.pts.map((v) => v[0]), ys = f.pts.map((v) => v[1]); return p[0] > Math.min(...xs) - 2 && p[0] < Math.max(...xs) + 2 && p[1] > Math.min(...ys) - 2 && p[1] < Math.max(...ys) + 2; })) continue;
      const edge = Math.min(hw - Math.abs(p[0]), hh - Math.abs(p[1]));
      cand.push({ p, key: key * (edge < 18 ? 0.55 : 1), r: 2.6 + rnd() * 1.6, h: 6 + rnd() * 5, tone: Math.floor(rnd() * 4) });
    }
    cand.sort((a, b) => a.key - b.key);
    const nT = Math.max(0, Math.min(cand.length, c.trees | 0));
    for (let i = 0; i < nT; i++) trees.push(cand[i]);
    // quantities
    const pathArea = paths.reduce((t, p) => t + plLen(p.pts) * p.w, 0), bikeArea = bike ? plLen(bike.pts) * bike.w : 0;
    const zoneArea = zones.reduce((t, z) => t + 4 * z.a * z.b, 0), plaza = Math.PI * pr * pr;
    const flowerArea = flowers.reduce((t, f) => t + Math.abs(f.pts.reduce((s2, v, i) => { const w = f.pts[(i + 1) % f.pts.length]; return s2 + v[0] * w[1] - w[0] * v[1]; }, 0) / 2), 0);
    const green = Math.max(0, A - pathArea - bikeArea - zoneArea - plaza);
    const L = { A, W, H, hw, hh, pr, paths, bike, zones, fountains, benches, lights, flowers, trees, maxTrees: cand.length, pathArea, bikeArea, zoneArea, plaza, flowerArea, green };
    if (LCACHE.size > 30) LCACHE.clear(); LCACHE.set(key, L);
    return L;
  };

  /* ---------- residents: OSM buildings of the demo district when loaded (estimate), else the city model's home points ---------- */
  let bHomes = null, bKey = null;
  P.homes = (at) => {
    const HD = Q.H && Q.H.D, C = G.QConfig;
    if (HD && C && C.district && Q.D && Q.D.mode === 'osm') {
      const b = C.district.bbox, pad = 0.006;
      if (at[0] > b[0] - pad && at[0] < b[2] + pad && at[1] > b[1] - pad && at[1] < b[3] + pad) {
        if (bKey !== HD) { bKey = HD; bHomes = [...HD.buildings.values()].filter((x) => x.res || /^(yes|house|apartments|residential|detached|semidetached_house|terrace|dormitory)$/.test(x.kind)).map((x) => { const ll = G.QGeo.toLL(x.c), lv = x.levels || (x.kind === 'apartments' ? 5 : x.kind === 'house' || x.kind === 'detached' ? 1 : 2); return { xy: E.toXY(ll[0], ll[1]), w: x.area * lv * 0.8 / 28 }; }); }
        return { list: bHomes, src: 'bld' };
      }
    }
    return Q.D && Q.D.homes ? { list: Q.D.homes, src: 'model' } : null;
  };

  /* ---------- calculations ---------- */
  P.calc = (c, L, at) => {
    L = L || P.layout(c);
    const z = (k) => L.zones.filter((x) => x.kind === k).length;
    const items = [
      ['grass', Math.max(0, L.green - L.flowerArea) * COST.grass], ['paths', L.pathArea * COST.path + L.plaza * COST.path * 0.8], ['bike', L.bikeArea * COST.bike],
      ['trees', L.trees.length * COST.tree], ['benches', L.benches.length * COST.bench], ['lights', L.lights.length * COST.light],
      ['fount', L.fountains.length * COST.fountain], ['play', z('play') * COST.play], ['sport', z('basket') * COST.basket + z('foot') * COST.foot + z('workout') * COST.workout],
      ['flowers', L.flowerArea * COST.flower]
    ];
    const sub = items.reduce((t, x) => t + x[1], 0); items.push(['extra', sub * COST.extra]);
    const capex = sub * (1 + COST.extra);
    const waterL = L.green * WATER.grass + L.trees.length * WATER.tree + L.flowerArea * WATER.flower + L.fountains.length * WATER.fountain;
    const energy = L.lights.length * 0.1 * 11 * 365 * 32;   // 100 W LED, 11 h/night, 32 ₸/kWh
    const maint = capex * 0.035 + L.green * 250 + L.trees.length * 12000 + energy + waterL / 1000 * 180 * 150;   // irrigation season ≈150 days at 180 ₸/m³
    const shade = 1 - Math.exp(-L.trees.length * CANOPY / L.A);
    let acc = null;
    if (at && Q.D && P.homes(at)) {
      const A0 = E.mergeA(Q.S.assumptions), R = A0.radius.park, det = A0.detour, cx = K.xy(at), r = (c.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
      const toLocal = (q) => { const dx = q[0] - cx[0], dy = q[1] - cx[1]; return [dx * cs - dy * sn, dx * sn + dy * cs]; };
      const others = Q.D.fac.filter((f) => f.cat === 'park').map((f) => f.xy || E.toXY(f.lng, f.lat)).concat(Q.S.proposals.filter((p) => p.type === 'park' && p.id !== c.edit).map((p) => E.toXY(p.lng, p.lat)));
      let n = 0, nNew = 0;
      const HS = P.homes(at);
      for (const h of HS.list) {
        const l = toLocal(h.xy), dx = Math.max(0, Math.abs(l[0]) - L.hw), dy = Math.max(0, Math.abs(l[1]) - L.hh), d = Math.hypot(dx, dy) * det;
        if (d > R) continue; n += h.w;
        if (!others.some((o) => Math.hypot(o[0] - h.xy[0], o[1] - h.xy[1]) * det <= R)) nNew += h.w;
      }
      acc = { n, nNew, R, det, src: HS.src };
    }
    return { items, capex, waterM3: waterL / 1000, maint, shade, green: L.green, acc };
  };

  /* ---------- site check against water, roads and buildings ---------- */
  P.ring = (c, at) => { const L = P.layout(c); return E.rectRing(at[0], at[1], L.W, L.H, c.rot || 0); };
  P.check = (c, at) => {
    if (!at || !Q.D) return null;
    const ring = P.ring(c, at), ringXY = ring.map((q) => E.toXY(q[0], q[1])), out = { water: false, main: 0, minor: 0, bld: 0, unknown: false };
    const rivers = Q.D.riverXY || [], half = (Q.D.riverWidth || 180) / 2;
    const cxy = K.xy(at);
    for (const l of rivers) {
      if (l.some((v) => E.pip(v, ringXY)) || E.distPtLine(cxy, l) < half || ringXY.some((v) => E.distPtLine(v, l) < half)) { out.water = true; break; }
      for (let i = 1; i < l.length && !out.water; i++) for (let j = 1; j < ringXY.length; j++) if (K.segX(l[i - 1], l[i], ringXY[j - 1], ringXY[j])) { out.water = true; break; }
    }
    const edges = []; for (let i = 1; i < ringXY.length; i++) edges.push([ringXY[i - 1], ringXY[i]]);
    const names = { main: new Set(), minor: new Set() };
    for (const r of Q.D.roads) {
      const xy = r.xy || r.coords.map((q) => E.toXY(q[0], q[1])); let hit = xy.some((v) => E.pip(v, ringXY));
      for (let i = 1; !hit && i < xy.length; i++) for (const [a, b] of edges) if (K.segX(xy[i - 1], xy[i], a, b)) { hit = true; break; }
      if (hit) { const k = r.cls === 'trunk' || r.cls === 'primary' || r.cls === 'secondary' ? 'main' : 'minor'; names[k].add(r.name || r.id); }
    }
    out.main = names.main.size; out.minor = names.minor.size;
    if (Q.map && Q.map.kind === 'live' && Q.D.mode === 'osm') { const live = Q.map.checkSite(ring); if (!live || live.unknown) out.unknown = true; else { out.bld = live.buildings; if (live.water) out.water = true; } }
    else out.bld = (Q.D.buildings || []).filter((b) => b.ringXY && (E.pip(b.cxy, ringXY) || b.ringXY.some((v) => E.pip(v, ringXY)))).length;
    out.block = out.water || out.main > 0 || out.bld > 0;
    return out;
  };

  /* ---------- isometric SVG preview ---------- */
  const TREE = [['#166534', '#22c55e'], ['#15803d', '#4ade80'], ['#14532d', '#16a34a'], ['#3f6212', '#84cc16']];
  P.svg = (c) => {
    const L = P.layout(c), Wv = 360, Hv = 236, C30 = Math.cos(Math.PI / 6), S30 = 0.5;
    const span = (L.W + L.H) * C30, k = Math.min((Wv - 24) / span, (Hv - 40) / ((L.W + L.H) * S30 + 18));
    const ox = Wv / 2, oy = Hv / 2 + 10;
    const P2 = (x, y, z) => [ox + (x + y) * C30 * k, oy + (y - x) * S30 * k * -1 - (z || 0) * k];
    const pth = (pts) => pts.map((v, i) => { const p = P2(v[0], v[1]); return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('');
    const poly = (pts, fill, extra) => `<path d="${pth(pts)}Z" fill="${fill}"${extra || ''}/>`;
    const reduce = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const g = [];
    const edge = [[-L.hw, -L.hh], [L.hw, -L.hh], [L.hw, L.hh], [-L.hw, L.hh]];
    // ground slab with side faces
    const side = (a, b) => { const p1 = P2(a[0], a[1]), p2 = P2(b[0], b[1]); return `<path d="M${p1[0]} ${p1[1]}L${p2[0]} ${p2[1]}L${p2[0]} ${p2[1] + 7}L${p1[0]} ${p1[1] + 7}Z" fill="#0a3d2a"/>`; };
    g.push(side(edge[0], edge[1]), side(edge[1], edge[2]));
    g.push(poly(edge, 'url(#pGrass)'));
    g.push(`<path d="${pth(edge)}Z" fill="url(#pTex)" opacity=".5"/>`);
    // bike loop, paths, plaza
    if (L.bike) g.push(`<path d="${pth(L.bike.pts)}" fill="none" stroke="#b91c1c" stroke-width="${Math.max(1.2, L.bike.w * k)}" stroke-linejoin="round" opacity=".85"/><path d="${pth(L.bike.pts)}" fill="none" stroke="#fecaca" stroke-width=".5" stroke-dasharray="3 3"/>`);
    for (const p of L.paths) g.push(`<path d="${pth(p.pts)}" fill="none" stroke="#e7d8b8" stroke-width="${Math.max(1.4, p.w * k)}" stroke-linejoin="round" stroke-linecap="round"/>`);
    g.push(poly(K.circle([0, 0], L.pr, 40), '#ded0b0'));
    for (const f of L.flowers) g.push(poly(f.pts, ['#f472b6', '#facc15', '#c084fc'][f.tone]));
    // zones
    for (const z of L.zones) {
      const r = K.box(z.c, [1, 0], z.a, z.b);
      if (z.kind === 'basket') { g.push(poly(r, '#c2410c'), poly(K.box(z.c, [1, 0], z.a - 1.2, z.b - 1.2), '#ea580c')); g.push(`<path d="${pth([[z.c[0], z.c[1] - z.b + 1.2], [z.c[0], z.c[1] + z.b - 1.2]])}" stroke="#fff" stroke-width=".6"/>`, poly(K.circle(z.c, 1.8, 14), 'none', ' stroke="#fff" stroke-width=".6"')); }
      else if (z.kind === 'foot') { g.push(poly(r, '#15803d')); for (let i = 0; i < 6; i++) { const x0 = z.c[0] - z.a + i * z.a / 3; g.push(poly([[x0, z.c[1] - z.b], [x0 + z.a / 6, z.c[1] - z.b], [x0 + z.a / 6, z.c[1] + z.b], [x0, z.c[1] + z.b]], '#16a34a')); } g.push(poly(K.box(z.c, [1, 0], z.a - 1, z.b - 1), 'none', ' stroke="#fff" stroke-width=".7"'), `<path d="${pth([[z.c[0], z.c[1] - z.b + 1], [z.c[0], z.c[1] + z.b - 1]])}" stroke="#fff" stroke-width=".7"/>`, poly(K.circle(z.c, Math.min(z.b * 0.35, 4), 16), 'none', ' stroke="#fff" stroke-width=".7"')); }
      else if (z.kind === 'play') { g.push(poly(r, '#fb923c'), poly(K.box(z.c, [1, 0], z.a - 1, z.b - 1), '#fdba74')); const t = P2(z.c[0], z.c[1], 4); const b0 = P2(z.c[0] - z.a * 0.5, z.c[1]), b1 = P2(z.c[0] + z.a * 0.4, z.c[1] - z.b * 0.3); g.push(`<path d="M${b0[0]} ${b0[1]}L${t[0]} ${t[1]}L${b1[0]} ${b1[1]}" stroke="#0ea5e9" stroke-width="1.6" fill="none"/><circle cx="${t[0]}" cy="${t[1]}" r="2.2" fill="#facc15"/>`); const sw = P2(z.c[0] + z.a * 0.45, z.c[1] + z.b * 0.45, 3); g.push(`<rect x="${sw[0] - 4}" y="${sw[1]}" width="8" height="1.4" fill="#ef4444"/>`); }
      else { g.push(poly(r, '#334155')); for (let i = 0; i < 3; i++) { const p = P2(z.c[0] - z.a * 0.6 + i * z.a * 0.6, z.c[1], 0), q = P2(z.c[0] - z.a * 0.6 + i * z.a * 0.6, z.c[1], 2.6); g.push(`<path d="M${p[0]} ${p[1]}L${q[0]} ${q[1]}" stroke="#cbd5e1" stroke-width="1"/>`); } }
    }
    // objects sorted back to front (larger iso y = nearer)
    const obj = [];
    for (const f of L.fountains) obj.push({ d: f.c[0] - f.c[1], s: () => {
      const b = P2(f.c[0], f.c[1]), rx = f.r * C30 * k * 1.15, ry = f.r * S30 * k * 1.15;
      const jet = P2(f.c[0], f.c[1], 6);
      return `<ellipse cx="${b[0]}" cy="${b[1]}" rx="${rx + 2}" ry="${ry + 1.2}" fill="#cbd5e1"/><ellipse cx="${b[0]}" cy="${b[1]}" rx="${rx}" ry="${ry}" fill="url(#pWater)"/>` +
        (reduce ? '' : `<ellipse cx="${b[0]}" cy="${b[1]}" rx="${rx * 0.4}" ry="${ry * 0.4}" fill="none" stroke="#e0f2fe" stroke-width=".8"><animate attributeName="rx" values="${rx * 0.3};${rx * 0.95}" dur="2.4s" repeatCount="indefinite"/><animate attributeName="ry" values="${ry * 0.3};${ry * 0.95}" dur="2.4s" repeatCount="indefinite"/><animate attributeName="opacity" values="1;0" dur="2.4s" repeatCount="indefinite"/></ellipse>`) +
        `<path d="M${b[0]} ${b[1]}Q${b[0] - 3} ${jet[1]} ${b[0] - rx * 0.5} ${b[1] - 1}M${b[0]} ${b[1]}Q${b[0] + 3} ${jet[1]} ${b[0] + rx * 0.5} ${b[1] - 1}M${b[0]} ${b[1]}L${jet[0]} ${jet[1]}" stroke="#bae6fd" stroke-width="1.1" fill="none" opacity=".9"/>`;
    } });
    for (const t of L.trees) obj.push({ d: t.p[0] - t.p[1], s: () => {
      const b = P2(t.p[0], t.p[1]), top = P2(t.p[0], t.p[1], t.h * 0.55), r = Math.max(1.6, t.r * k * 1.05), c0 = TREE[t.tone];
      return `<ellipse cx="${b[0] + r * 0.9}" cy="${b[1] + r * 0.25}" rx="${r * 1.15}" ry="${r * 0.5}" fill="#052e16" opacity=".38"/><path d="M${b[0]} ${b[1]}L${top[0]} ${top[1] + r * 0.4}" stroke="#78350f" stroke-width="${Math.max(0.7, r * 0.28)}"/><circle cx="${top[0]}" cy="${top[1]}" r="${r}" fill="${c0[0]}"/><circle cx="${top[0] - r * 0.3}" cy="${top[1] - r * 0.35}" r="${r * 0.62}" fill="${c0[1]}"/>`;
    } });
    for (const bn of L.benches) obj.push({ d: bn.p[0] - bn.p[1], s: () => { const a = P2(bn.p[0] - bn.u[0] * 1, bn.p[1] - bn.u[1] * 1, 0.6), b = P2(bn.p[0] + bn.u[0] * 1, bn.p[1] + bn.u[1] * 1, 0.6); return `<path d="M${a[0]} ${a[1]}L${b[0]} ${b[1]}" stroke="#92400e" stroke-width="${Math.max(1.2, 0.9 * k)}" stroke-linecap="round"/>`; } });
    for (const l of L.lights) obj.push({ d: l[0] - l[1], s: () => { const b = P2(l[0], l[1]), t = P2(l[0], l[1], 4.5); return `<path d="M${b[0]} ${b[1]}L${t[0]} ${t[1]}" stroke="#94a3b8" stroke-width=".8"/><circle cx="${t[0]}" cy="${t[1]}" r="3.2" fill="url(#pGlow)"/><circle cx="${t[0]}" cy="${t[1]}" r=".9" fill="#fef9c3"/>`; } });
    obj.sort((a, b) => a.d - b.d);
    g.push(...obj.map((o) => o.s()));
    return `<svg class="xt-psvg" viewBox="0 0 ${Wv} ${Hv}" role="img" aria-label="${esc(tr('live'))}: ${Q.n(c.ha, 1)} ${esc(tr('ha'))}, ${L.trees.length} ${esc(tr('trees'))}">
      <defs><linearGradient id="pBg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a2e"/><stop offset="1" stop-color="#071222"/></linearGradient>
      <linearGradient id="pGrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2f9e57"/><stop offset="1" stop-color="#16733d"/></linearGradient>
      <pattern id="pTex" width="6" height="6" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".5" fill="#86efac" opacity=".35"/><circle cx="4" cy="4" r=".4" fill="#052e16" opacity=".35"/></pattern>
      <radialGradient id="pWater"><stop offset="0" stop-color="#7dd3fc"/><stop offset="1" stop-color="#0284c7"/></radialGradient>
      <radialGradient id="pGlow"><stop offset="0" stop-color="#fde68a" stop-opacity=".95"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></radialGradient></defs>
      <rect width="${Wv}" height="${Hv}" fill="url(#pBg)"/><g>${g.join('')}</g>
      <text x="10" y="${Hv - 8}" class="xt-psvg-l">${Q.n(c.ha, 1)} ${esc(tr('ha'))} · ${Q.n(L.W, 0)}×${Q.n(L.H, 0)} ${esc(Q.t('m'))}</text></svg>`;
  };

  /* ---------- map objects (built parks persist in every module; the draft shows in this module) ---------- */
  const mapFeats = (c, at, draft) => {
    const L = P.layout(c), cx = K.xy(at), r = (c.rot || 0) * Math.PI / 180, cs = Math.cos(r), sn = Math.sin(r);
    const T = (v) => [cx[0] + v[0] * cs + v[1] * sn, cx[1] - v[0] * sn + v[1] * cs];   // same rotation as the engine's rectRing
    const TT = (pts) => pts.map(T), out = [], op = draft ? 0.75 : 1;
    out.push(K.pg(TT([[-L.hw, -L.hh], [L.hw, -L.hh], [L.hw, L.hh], [-L.hw, L.hh]]), { color: '#16a34a', opacity: 0.78 * op, outline: draft ? '#22d3ee' : '#065f46' }));
    if (L.bike) out.push(K.ln(TT(L.bike.pts), { color: '#dc2626', w: L.bike.w * 0.9, opacity: 0.9 * op }));
    for (const p of L.paths) out.push(K.ln(TT(p.pts), { color: '#e7d8b8', w: p.w * 0.9, opacity: op }));
    out.push(K.pg(TT(K.circle([0, 0], L.pr, 28)), { color: '#e2d3b2', opacity: op }));
    for (const f of L.flowers) out.push(K.pg(TT(f.pts), { color: ['#f472b6', '#facc15', '#c084fc'][f.tone], opacity: 0.95 * op }));
    for (const z of L.zones) {
      const col = { basket: '#ea580c', foot: '#15803d', play: '#fb923c', workout: '#475569' }[z.kind];
      out.push(K.pg(TT(K.box(z.c, [1, 0], z.a, z.b)), { color: col, opacity: op, outline: '#ffffff' }));
      if (z.kind === 'play') { out.push(K.ext(TT(K.sq(z.c, 1.6)), '#0ea5e9', 3.2)); out.push(K.ext(TT(K.sq([z.c[0] + z.a * 0.5, z.c[1] + z.b * 0.4], 0.9)), '#facc15', 2.2)); }
      if (z.kind === 'basket') for (const sx of [-1, 1]) out.push(K.ext(TT(K.sq([z.c[0] + sx * (z.a - 1), z.c[1]], 0.35)), '#e2e8f0', 3.4));
      if (z.kind === 'foot') for (const sx of [-1, 1]) out.push(K.ext(TT(K.box([z.c[0] + sx * (z.a - 0.6), z.c[1]], [0, 1], 2.4, 0.3)), '#ffffff', 2.2));
    }
    for (const f of L.fountains) { out.push(K.ext(TT(K.circle(f.c, f.r + 0.8, 20)), '#cbd5e1', 0.6)); out.push(K.ext(TT(K.circle(f.c, f.r, 20)), '#38bdf8', 0.7, 0.55)); out.push(K.ext(TT(K.circle(f.c, 0.8, 8)), '#e0f2fe', 4.5)); }
    for (const b of L.benches) out.push(K.ext(TT(K.box(b.p, b.u, 1, 0.35)), '#92400e', 0.55));
    for (const l of L.lights) { out.push(K.ext(TT(K.sq(l, 0.15)), '#94a3b8', 4.5)); out.push(K.pt(T(l), { color: '#fde68a', r: 2.6, stroke: 'rgba(253,230,138,0.35)', sw: 3, z: 4.6 })); }
    for (const t of L.trees) {
      const sh = [t.p[0] + t.r * 0.8, t.p[1] - t.r * 0.5];
      out.push(K.pg(TT(K.circle(sh, t.r * 1.05, 8)), { color: '#052e16', opacity: 0.35 * op }));
      out.push(K.ext(TT(K.sq(t.p, 0.25)), '#78350f', t.h * 0.45));
      out.push(K.ext(TT(K.circle(t.p, t.r, 7)), TREE[t.tone][t.tone % 2], t.h, t.h * 0.42));
    }
    return out;
  };
  K.deco(() => built().filter((p) => !(Q.S.view === 'park' && st().edit === p.id && st().at)).flatMap((p) => mapFeats(Object.assign({}, p.park, { rot: p.rot }), [p.lng, p.lat], false)));

  P.draw = () => {
    if (Q.S.view !== 'park') return;
    const c = st(); const f = [];
    if (c.at) {
      const chk = P.check(c, c.at), ring = P.ring(c, c.at).map(K.xy);
      f.push(...mapFeats(c, c.at, true));
      f.push(K.ln(ring, { color: chk && chk.block ? '#f43f5e' : '#22d3ee', w: 3, dash: 1 }));
      const L = P.layout(c), rr = E.mergeA(Q.S.assumptions).radius.park;
      if (!P.drag) f.push(K.ln(K.circle(K.xy(c.at), Math.hypot(L.hw, L.hh) + rr / E.mergeA(Q.S.assumptions).detour, 64).concat([K.circle(K.xy(c.at), Math.hypot(L.hw, L.hh) + rr / E.mergeA(Q.S.assumptions).detour, 64)[0]]), { color: '#10b981', w: 1.6, dash: 1, opacity: 0.7 }));
    }
    K.set('tool', f);
  };

  /* ---------- panel ---------- */
  const sportName = (n) => tr('sport' + n);
  const calcHtml = (c) => {
    const L = P.layout(c), R = P.calc(c, L, c.at), mx = Math.max(...R.items.map((x) => x[1]));
    const chk = c.at ? P.check(c, c.at) : null;
    const chkH = !chk ? `<div class="xt-msg warn">${esc(tr('notPlaced'))}</div>` : [
      chk.water ? `<div class="xt-msg bad">${esc(tr('cWater'))}</div>` : '', chk.main ? `<div class="xt-msg bad">${esc(tr('cRoad', { n: chk.main }))}</div>` : '',
      chk.bld ? `<div class="xt-msg bad">${esc(tr('cBld', { n: chk.bld }))}</div>` : '', chk.minor ? `<div class="xt-msg warn">${esc(tr('cRoadMinor', { n: chk.minor }))}</div>` : '',
      chk.unknown ? `<div class="xt-msg warn">${esc(tr('cUnknown'))}</div>` : '', !chk.block && !chk.minor && !chk.unknown ? `<div class="xt-msg ok">${esc(tr('cOk'))}</div>` : ''].join('');
    return `<div class="xt-stats">
        ${K.stat(tr('budget'), Q.kzt(R.capex), esc(tr('est')), 'warm')}
        ${K.stat(tr('maint'), Q.kzt(R.maint), esc(tr('perYear')))}
        ${K.stat(tr('water'), Q.n(R.waterM3, 0) + ' <em>м³</em>', esc(tr('perDay')), 'cool')}
        ${K.stat(tr('green'), Q.n(R.green / 10000, 2) + ' <em>' + esc(tr('ha')) + '</em>', esc(tr('ofArea', { p: Q.pct(R.green / L.A, 0) })), 'good')}
        ${K.stat(tr('access'), R.acc ? Q.n(R.acc.n) : '—', R.acc ? esc(tr('residents', { r: R.acc.R })) + (R.acc.src === 'bld' ? '<br>' + esc(tr('srcBld')) : '') + (R.acc.nNew > 0 ? '<br>' + esc(tr('newRes', { n: Q.n(R.acc.nNew) })) : '') : esc(tr('noSpot')), R.acc && R.acc.n > 0 ? 'good' : '')}
        ${K.stat(tr('shade'), Q.pct(R.shade, 0), esc(tr('shadeN')), R.shade > 0.3 ? 'good' : '')}
      </div>
      ${Q.waterIrr ? (() => { const w = Q.waterIrr(c); return w ? `<div class="xt-kv"><span>${esc(tr('waterAI'))}</span><b>${Q.n(w.spr, 1)} → ${Q.n(w.drip, 1)} м³</b></div>` : ''; })() : ''}
      <div class="xt-sub"><h5>${esc(tr('conflicts'))}</h5>${chkH}</div>
      <div class="xt-sub"><h5>${esc(tr('breakdown'))} ${K.tag('est', tr('est'))}</h5><div class="xt-hb">${R.items.filter((x) => x[1] > 0).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div><span>${esc(tr('i_' + k))}</span><i><b style="width:${(v / mx * 100).toFixed(1)}%"></b></i><em>${Q.kzt(v)}</em></div>`).join('')}</div></div>`;
  };
  Q.views.park = {
    sub: null,
    form: () => {
      const c = st(), L = P.layout(c);
      return `<div class="xt">
        <section class="xt-hero"><div class="xt-hero-t"><span class="xt-eye">${esc(tr('hero'))}</span><p>${esc(tr('sub'))}</p></div><div class="xt-tags">${K.tag('sim', tr('sim'))}${K.tag(Q.D && Q.D.mode === 'osm' ? 'ver' : 'demo', Q.D && Q.D.mode === 'osm' ? tr('osm') : tr('demo'))}</div></section>
        <div class="xt-diag" id="pkPrev">${P.svg(c)}</div>
        <div class="xt-legend"><span><i style="background:#e7d8b8"></i>${esc(tr('lg_path'))}</span>${c.bike ? `<span><i style="background:#dc2626"></i>${esc(tr('lg_bike'))}</span>` : ''}<span><i style="background:#fb923c"></i>${esc(tr('lg_play'))}</span><span><i style="background:#ea580c"></i>${esc(tr('lg_sport'))}</span><span><i style="background:#38bdf8"></i>${esc(tr('lg_water'))}</span></div>
        <section class="xt-card">
          ${K.slider('pkHa', tr('area'), c.ha, 1, 10, 0.5, Q.n(c.ha, 1) + ' ' + tr('ha'))}
          ${K.slider('pkTrees', tr('trees'), c.trees, 0, 1500, 5, Q.n(Math.min(c.trees, L.maxTrees)) + ' ' + tr('pcs'), tr('maxTrees', { n: Q.n(L.maxTrees) }))}
          ${K.slider('pkBen', tr('benches'), c.benches, 0, 120, 1, Q.n(c.benches) + ' ' + tr('pcs'))}
          ${K.slider('pkPaths', tr('paths'), c.paths, 1, 6, 1, Q.n(c.paths))}
          ${K.slider('pkFount', tr('fountains'), c.fountains, 0, 3, 1, Q.n(c.fountains))}
          ${K.slider('pkPlay', tr('play'), c.play, 0, 2, 1, Q.n(c.play))}
          ${K.slider('pkSport', tr('sport'), c.sport, 0, 3, 1, esc(sportName(c.sport)))}
          ${K.slider('pkLights', tr('lights'), c.lights, 0, 120, 1, Q.n(c.lights) + ' ' + tr('pcs'))}
          <div class="xt-row">${K.toggle('pkFlowers', tr('flowers'), c.flowers)}${K.toggle('pkBike', tr('bike'), c.bike)}</div>
        </section>
        <section class="xt-card"><h4>${esc(tr('place'))}</h4>
          <div class="xt-row"><button class="xt-btn${P.picking ? ' pri' : ''}" id="pkPlace">${esc(P.picking ? tr('placing') : tr('place'))}</button></div>
          <p class="xt-sm" id="pkAt">${c.at ? esc(tr('placed', { x: c.at.map((v) => v.toFixed(4)).join(', ') })) : esc(tr('notPlaced'))}</p>
          ${c.at ? K.slider('pkRot', tr('rotate'), c.rot || 0, -90, 90, 5, (c.rot || 0) + '°') : ''}
          <div class="xt-acts">
            <button class="xt-btn pri" id="pkBuild"${c.edit ? ' hidden' : ''}>${esc(tr('build'))}</button>
            <button class="xt-btn${c.edit ? ' pri' : ''}" id="pkSave">${esc(tr('save'))}</button>
            ${c.edit ? `<button class="xt-btn" id="pkCancel">${esc(tr('cancel'))}</button><button class="xt-btn dng" id="pkDelE">${esc(tr('del'))}</button>` : ''}
            <button class="xt-btn ghost" id="pkReset">${esc(tr('reset'))}</button>
          </div>
          ${c.edit ? `<p class="xt-sm">${esc(tr('editing', { n: (built().find((p) => p.id === c.edit) || {}).name || '' }))}</p>` : ''}
        </section>
        <section class="xt-card"><h4>${esc(tr('built'))}</h4><div id="pkList"></div></section>
        <details class="xt-card"><summary>${esc(tr('method'))}</summary><p class="xt-sm">${esc(tr('methodT', { d: E.mergeA(Q.S.assumptions).detour, r: E.mergeA(Q.S.assumptions).radius.park }))}</p></details>
      </div>`;
    },
    bind: (el) => {
      const c = st();
      const upd = () => { P.live(el); };
      const sl = (id, key, fmt) => { const i = $('#' + id, el); if (!i) return; i.oninput = () => { c[key] = +i.value; K.sliderFill(i); $('#' + id + 'O', el).innerHTML = fmt(+i.value); upd(); }; i.onchange = () => { Q.save(); P.after(); }; };
      sl('pkHa', 'ha', (v) => Q.n(v, 1) + ' ' + esc(tr('ha')));
      sl('pkTrees', 'trees', (v) => Q.n(Math.min(v, P.layout(c).maxTrees)) + ' ' + esc(tr('pcs')));
      sl('pkBen', 'benches', (v) => Q.n(v) + ' ' + esc(tr('pcs')));
      sl('pkPaths', 'paths', (v) => Q.n(v));
      sl('pkFount', 'fountains', (v) => Q.n(v));
      sl('pkPlay', 'play', (v) => Q.n(v));
      sl('pkSport', 'sport', (v) => esc(sportName(v)));
      sl('pkLights', 'lights', (v) => Q.n(v) + ' ' + esc(tr('pcs')));
      sl('pkRot', 'rot', (v) => v + '°');
      $('#pkFlowers', el).onchange = (e) => { c.flowers = e.target.checked; Q.save(); upd(); P.after(); };
      $('#pkBike', el).onchange = (e) => { c.bike = e.target.checked; Q.save(); upd(); P.after(); };
      $('#pkPlace', el).onclick = () => { P.picking = !P.picking; if (P.picking) Q.notify(tr('nPick'), 'info'); Q.refreshView(true); };
      $('#pkBuild', el).onclick = P.build;
      $('#pkSave', el).onclick = P.saveEdit;
      const cn = $('#pkCancel', el); if (cn) cn.onclick = () => { Object.assign(c, DEF, { at: null }); Q.save(); Q.refreshView(true); P.draw(); };
      const dl = $('#pkDelE', el); if (dl) dl.onclick = () => P.del(c.edit);
      $('#pkReset', el).onclick = () => { const keep = { at: c.at, rot: c.rot, edit: c.edit }; Object.assign(c, DEF, keep); Q.save(); Q.refreshView(true); P.draw(); };
      P.draw();
      if (Q.map && Q.map.kind === 'live' && Q.H && !Q.H.D && Q.H._t && Q.H._t.ensureData) Q.H._t.ensureData().then((ok) => { if (ok && Q.S.view === 'park') P.live(); });
    },
    results: () => {
      const c = st();
      setTimeout(() => P.list(), 0);
      return `<div class="xt" id="pkCalcWrap"><section class="xt-card"><h4>${esc(tr('budget'))} · ${esc(tr('water'))} · ${esc(tr('access'))} ${K.tag('sim', tr('sim'))}</h4><div id="pkCalc">${calcHtml(c)}</div></section></div>`;
    },
    onMapClick: (e) => {
      const c = st();
      if (P.picking) { c.at = e.lngLat.slice(); P.picking = false; Q.save(); Q.refreshView(true); Q.changed(); P.draw(); return true; }
      const xy = K.xy(e.lngLat), hit = built().find((p) => E.pip(xy, E.rectRing(p.lng, p.lat, +p.w, +p.l, p.rot || 0).map((q) => E.toXY(q[0], q[1]))));
      if (hit) { P.edit(hit.id); return true; }
      return false;
    },
    leave: () => { P.picking = false; K.set('tool', []); }
  };
  let liveT = 0;
  P.live = (el) => {   // preview + numbers follow the slider immediately; map overlay throttled
    const c = st(), pv = $('#pkPrev', el || document); if (pv) pv.innerHTML = P.svg(c);
    const cc = $('#pkCalc'); if (cc) cc.innerHTML = calcHtml(c);
    clearTimeout(liveT); liveT = setTimeout(P.draw, 60);
  };
  P.after = () => { const c = st(); if (c.edit) { /* edits apply on Save */ } P.draw(); };
  P.list = () => {
    const h = $('#pkList'); if (!h) return; const c = st(), list = built();
    h.innerHTML = list.length ? list.map((p) => { const R = P.calc(Object.assign({}, p.park, { rot: p.rot, edit: p.id })); return `<div class="xt-item${c.edit === p.id ? ' on' : ''}"><span class="xt-dot" style="background:#22c55e;color:#22c55e"></span><span class="xt-item-t"><b>${esc(p.name || tr('name'))}</b><small>${Q.n(p.park.ha, 1)} ${esc(tr('ha'))} · ${Q.n(P.layout(p.park).trees.length)} ${esc(tr('trees').toLowerCase())} · ${esc(Q.kzt(R.capex))}</small></span><button class="xt-btn sm" data-ed="${p.id}">${esc(tr('edit'))}</button><button class="xt-btn sm dng" data-del="${p.id}">${esc(tr('del'))}</button></div>`; }).join('') : `<p class="xt-sm">${esc(tr('none'))}</p>`;
    $$('[data-ed]', h).forEach((b) => b.onclick = () => P.edit(b.dataset.ed)); $$('[data-del]', h).forEach((b) => b.onclick = () => P.del(b.dataset.del));
  };
  const cfgOf = (c) => ({ ha: c.ha, trees: Math.min(c.trees, P.layout(c).maxTrees), benches: c.benches, paths: c.paths, fountains: c.fountains, play: c.play, sport: c.sport, lights: c.lights, flowers: c.flowers, bike: c.bike });
  const fields = (c) => { const L = P.layout(c), R = P.calc(c, L, c.at); return { w: Math.round(L.W), l: Math.round(L.H), rot: c.rot || 0, budget: Math.round(R.capex), park: cfgOf(c), tool: 'park' }; };
  P.build = () => {
    const c = st(); if (!c.at) { P.picking = true; Q.notify(tr('nPick'), 'info'); Q.refreshView(true); return; }
    const chk = P.check(c, c.at); if (chk && chk.block) { Q.notify(tr('blocked') + ': ' + [chk.water ? tr('cWater') : '', chk.main ? tr('cRoad', { n: chk.main }) : '', chk.bld ? tr('cBld', { n: chk.bld }) : ''].filter(Boolean).join('; '), 'warn'); return; }
    const name = tr('name') + ' ' + (built().length + 1);
    K.showBuilt();
    const p = Q.addProposal('park', c.at, Object.assign({ name }, fields(c)));
    Q.notify(tr('nBuilt', { n: name }), 'ok'); c.at = null; c.edit = null; Q.save(); Q.refreshView(true); P.draw();
    return p;
  };
  P.saveEdit = () => {
    const c = st();
    if (!c.edit) { Q.save(); Q.notify(tr('nDraft'), 'ok'); return; }
    if (c.at) { const chk = P.check(c, c.at); if (chk && chk.block) { Q.notify(tr('blocked'), 'warn'); return; } }
    const id = c.edit, f = fields(c);
    Q.commit((S) => { const p = S.proposals.find((x) => x.id === id); if (p) { Object.assign(p, f); if (c.at) { p.lng = +c.at[0].toFixed(6); p.lat = +c.at[1].toFixed(6); } } });
    Q.notify(tr('nSaved'), 'ok'); Object.assign(c, { edit: null, at: null }); Q.save(); Q.refreshView(true); P.draw();
  };
  P.edit = (id) => {
    const p = built().find((x) => x.id === id); if (!p) return; const c = st();
    Object.assign(c, p.park, { at: [p.lng, p.lat], rot: p.rot || 0, edit: id }); Q.S.selId = id; Q.save(); Q.refreshView(true); Q.changed(); P.draw();
    if (Q.map) Q.map.flyTo({ center: Q.pad([p.lng, p.lat], 16.2), zoom: 16.2, pitch: 55, duration: 1200 });
  };
  P.del = (id) => {
    const p = built().find((x) => x.id === id); if (!p) return;
    Q.confirm(tr('confirmDel', { n: p.name || tr('name') }), () => {
      Q.commit((S) => { S.proposals = S.proposals.filter((x) => x.id !== id); if (S.selId === id) S.selId = null; });
      const c = st(); if (c.edit === id) Object.assign(c, { edit: null, at: null }); Q.save(); Q.notify(tr('nDel'), 'ok'); Q.refreshView(true); P.draw();
    });
  };
})(window);
