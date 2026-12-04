/* Digi Qala — «Қолжетімді қала»: barrier-aware walking routes for wheelchair users, older people, strollers and pedestrians.
 * Graph: the OpenStreetMap walking network of the demo district (js/osm.js, same data as «Үй салу»); offline, the
 * demo street network. Barriers on edges: stairs (OSM highway=steps, verified), crossings (OSM footway=crossing; their
 * accessibility is modelled), high kerbs / missing ramps and poor sidewalks (modelled, deterministic per OSM way —
 * OSM rarely records kerb heights). Routing is Dijkstra with mode-specific costs; a barrier "fix" removes its cost. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK, esc = Q.esc, $ = Q.$, $$ = Q.$$;
  const DICT = {
    kk: {
      simT: 'Симуляция', sub: 'Мүмкіндігі шектеулі адамдарға арналған кедергісіз бағыт: баспалдақ, биік жиек, пандус, өткел және тротуар ескеріледі',
      hero: 'Кедергісіз маршрут', mode: 'Қозғалыс түрі', m_wheel: 'Мүгедектер арбасы', m_elder: 'Егде адам', m_stroller: 'Балалар арбасы', m_walk: 'Жаяу жүргінші',
      reqRamps: 'Жиектерде пандус міндетті', network: 'Желінің қолжетімділік картасы',
      from: 'Бастау', to: 'Баратын жер', pick: 'Картадан таңдау', picking: 'Картаны басыңыз…', notSet: 'таңдалмаған', demo: 'Демо сценарий: үйден ауруханаға', clear: 'Тазалау',
      home: 'Үй', hospital: 'Емхана / аурухана', near: '{n} маңы',
      dist: 'Қашықтық', time: 'Уақыт', barriers: 'Қалған кедергілер', fixes: 'Жақсартулар', cost: 'Жалпы құны', prev: 'бұрын {x}', min: 'мин', m: 'м',
      noRoute: 'Бұл қозғалыс түрі үшін кедергісіз жол жоқ — кедергіні түзетіп көріңіз', blockedShort: 'Ең қысқа жол {n} кедергіге тіреледі', longer: 'Кедергісіз жол {p} ұзағырақ',
      sameShort: 'Кедергісіз жол — ең қысқа жол', outside: 'Нүкте жаяу жүргінші желісінен алыс ({x})',
      sel: 'Таңдалған кедергі', clickHint: 'Картадағы қызыл белгіні басып, кедергіні таңдаңыз',
      b_stairs: 'Баспалдақ', b_curb: 'Биік жиек / пандус жоқ', b_sidewalk: 'Нашар немесе жоқ тротуар', b_crossing: 'Қолжетімсіз жаяу өткел',
      f_stairs: 'Пандус орнату', f_curb: 'Жиекті түсіру', f_sidewalk: 'Тротуарды жақсарту', f_crossing: 'Қолжетімді өткел жасау',
      fixed: 'Түзетілді (симуляция)', undo: 'Болдырмау', apply: '{f} — {c}', fixedList: 'Енгізілген жақсартулар', noneFixed: 'Әзірге жақсарту жоқ.',
      effect: 'Әсері: арба — {w}; егде — {e}; балалар арбасы — {s}', block: 'өтпейді', pen: '+{x} с', mult: '×{x}', none: 'әсер жоқ',
      src_osm: 'Тексерілген (OSM)', src_model: 'Модельдік дерек', src_demo: 'Демо кедергі', srcNote: 'OSM: баспалдақ (highway=steps), өткел (footway=crossing), тротуар тегі. Жиектің биіктігі мен тротуар сапасы OSM-да сирек жазылады — олар модельдік (әр жол үшін тұрақты), картада бөлек белгіленген.',
      dataOsm: 'OSM жаяу жүргінші желісі: {n} түйін, {e} буын', dataDemo: 'Демо көше желісі (офлайн): {n} түйін', loading: 'OSM жаяу жүргінші желісі жүктелуде…', loadFail: 'OSM желісі жүктелмеді — демо желі қолданылады',
      byMode: 'Қозғалыс түрі бойынша уақыт', legend: 'Белгілер', lg_ok: 'қолжетімді', lg_pen: 'қиындық бар', lg_block: 'өтпейді', lg_route: 'кедергісіз бағыт', lg_short: 'ең қысқа (кедергімен)',
      method: 'Әдістеме', methodT: 'Жылдамдық: арба 0,9 м/с, егде адам 0,95, балалар арбасы 1,1, жаяу 1,3. Баспалдақ: арба мен балалар арбасы өтпейді, егде адамға +45 с. Биік жиек: арба өтпейді (егер «пандус міндетті»), балалар арбасы +40 с, егде +20 с. Нашар тротуар: уақыт ×2,5 / ×1,8 / ×1,5. Қолжетімсіз өткел: +90 / +60 / +75 с. Бағыт — Дейкстра алгоритмі. Құн (бағалау): пандус 6 млн ₸, жиекті түсіру 0,4 млн ₸, тротуар 25 000 ₸/м, қолжетімді өткел 8 млн ₸.',
      nFix: '{f}: бағыт қайта есептелді', nUndo: 'Жақсарту алынып тасталды', nPickA: 'Бастау нүктесін картадан басыңыз', nPickB: 'Баратын жерді картадан басыңыз', nDemo: 'Демо: баспалдақ ең қысқа жолды жауып тұр — пандус орнатып көріңіз', nNoDemo: 'Демо сценарийге лайық жол табылмады'
    },
    ru: {
      simT: 'Симуляция', sub: 'Безбарьерный маршрут для маломобильных людей: учитываются лестницы, высокие бордюры, пандусы, переходы и тротуары',
      hero: 'Безбарьерный маршрут', mode: 'Тип передвижения', m_wheel: 'Инвалидная коляска', m_elder: 'Пожилой человек', m_stroller: 'Детская коляска', m_walk: 'Пешеход',
      reqRamps: 'Обязательны пандусы на бордюрах', network: 'Карта доступности сети',
      from: 'Откуда', to: 'Куда', pick: 'Выбрать на карте', picking: 'Нажмите на карту…', notSet: 'не выбрано', demo: 'Демо: из дома в больницу', clear: 'Очистить',
      home: 'Дом', hospital: 'Поликлиника / больница', near: 'район {n}',
      dist: 'Расстояние', time: 'Время', barriers: 'Осталось барьеров', fixes: 'Улучшения', cost: 'Общая стоимость', prev: 'было {x}', min: 'мин', m: 'м',
      noRoute: 'Для этого типа передвижения безбарьерного пути нет — попробуйте устранить барьер', blockedShort: 'Кратчайший путь упирается в {n} барьер(а)', longer: 'Безбарьерный путь длиннее на {p}',
      sameShort: 'Безбарьерный путь совпадает с кратчайшим', outside: 'Точка далеко от пешеходной сети ({x})',
      sel: 'Выбранный барьер', clickHint: 'Нажмите красную отметку на карте, чтобы выбрать барьер',
      b_stairs: 'Лестница', b_curb: 'Высокий бордюр / нет пандуса', b_sidewalk: 'Плохой или отсутствующий тротуар', b_crossing: 'Недоступный переход',
      f_stairs: 'Установить пандус', f_curb: 'Понизить бордюр', f_sidewalk: 'Улучшить тротуар', f_crossing: 'Сделать доступный переход',
      fixed: 'Устранено (симуляция)', undo: 'Отменить', apply: '{f} — {c}', fixedList: 'Внесённые улучшения', noneFixed: 'Улучшений пока нет.',
      effect: 'Влияние: коляска — {w}; пожилой — {e}; детская коляска — {s}', block: 'непроходимо', pen: '+{x} с', mult: '×{x}', none: 'нет',
      src_osm: 'Проверено (OSM)', src_model: 'Модельные данные', src_demo: 'Демо-барьер', srcNote: 'OSM: лестницы (highway=steps), переходы (footway=crossing), тег sidewalk. Высота бордюров и качество тротуаров в OSM почти не отмечены — они модельные (постоянные для каждой улицы) и отмечены отдельно.',
      dataOsm: 'Пешеходная сеть OSM: {n} узлов, {e} рёбер', dataDemo: 'Демо-сеть улиц (офлайн): {n} узлов', loading: 'Загрузка пешеходной сети OSM…', loadFail: 'Сеть OSM не загрузилась — используется демо-сеть',
      byMode: 'Время по типу передвижения', legend: 'Обозначения', lg_ok: 'доступно', lg_pen: 'затруднено', lg_block: 'непроходимо', lg_route: 'безбарьерный путь', lg_short: 'кратчайший (с барьером)',
      method: 'Методика', methodT: 'Скорость: коляска 0,9 м/с, пожилой 0,95, детская коляска 1,1, пешеход 1,3. Лестница: коляски не проходят, пожилому +45 с. Высокий бордюр: коляска не проходит (если «пандусы обязательны»), детская коляска +40 с, пожилой +20 с. Плохой тротуар: время ×2,5 / ×1,8 / ×1,5. Недоступный переход: +90 / +60 / +75 с. Маршрут — алгоритм Дейкстры. Стоимость (оценка): пандус 6 млн ₸, понижение бордюра 0,4 млн ₸, тротуар 25 000 ₸/м, доступный переход 8 млн ₸.',
      nFix: '{f}: маршрут пересчитан', nUndo: 'Улучшение отменено', nPickA: 'Нажмите на карте точку «Откуда»', nPickB: 'Нажмите на карте точку «Куда»', nDemo: 'Демо: лестница перекрывает кратчайший путь — попробуйте установить пандус', nNoDemo: 'Подходящий путь для демо не найден'
    },
    en: {
      simT: 'Simulation', sub: 'Barrier-free routes for people with limited mobility: stairs, high kerbs, ramps, crossings and sidewalks are taken into account',
      hero: 'Barrier-free routing', mode: 'Travel mode', m_wheel: 'Wheelchair', m_elder: 'Older person', m_stroller: 'Stroller', m_walk: 'Pedestrian',
      reqRamps: 'Require curb ramps', network: 'Network accessibility map',
      from: 'Start', to: 'Destination', pick: 'Pick on map', picking: 'Click the map…', notSet: 'not set', demo: 'Demo: home to hospital', clear: 'Clear',
      home: 'Home', hospital: 'Clinic / hospital', near: 'near {n}',
      dist: 'Distance', time: 'Time', barriers: 'Barriers left', fixes: 'Improvements', cost: 'Total cost', prev: 'was {x}', min: 'min', m: 'm',
      noRoute: 'No barrier-free route for this mode — try fixing a barrier', blockedShort: 'The shortest path hits {n} barrier(s)', longer: 'The barrier-free path is {p} longer',
      sameShort: 'The barrier-free path is the shortest path', outside: 'Point is far from the walking network ({x})',
      sel: 'Selected barrier', clickHint: 'Click a red marker on the map to select a barrier',
      b_stairs: 'Stairs', b_curb: 'High kerb / no ramp', b_sidewalk: 'Poor or missing sidewalk', b_crossing: 'Inaccessible crossing',
      f_stairs: 'Install a ramp', f_curb: 'Lower the kerb', f_sidewalk: 'Improve the sidewalk', f_crossing: 'Make an accessible crossing',
      fixed: 'Fixed (simulation)', undo: 'Undo', apply: '{f} — {c}', fixedList: 'Improvements made', noneFixed: 'No improvements yet.',
      effect: 'Effect: wheelchair — {w}; older person — {e}; stroller — {s}', block: 'impassable', pen: '+{x} s', mult: '×{x}', none: 'none',
      src_osm: 'Verified (OSM)', src_model: 'Modelled data', src_demo: 'Demo barrier', srcNote: 'OSM: stairs (highway=steps), crossings (footway=crossing), sidewalk tags. Kerb heights and sidewalk quality are rarely mapped in OSM — they are modelled (fixed per street) and marked separately.',
      dataOsm: 'OSM walking network: {n} nodes, {e} edges', dataDemo: 'Demo street network (offline): {n} nodes', loading: 'Loading the OSM walking network…', loadFail: 'OSM network did not load — using the demo network',
      byMode: 'Time by travel mode', legend: 'Legend', lg_ok: 'accessible', lg_pen: 'difficult', lg_block: 'impassable', lg_route: 'barrier-free route', lg_short: 'shortest (with barrier)',
      method: 'Method', methodT: 'Speed: wheelchair 0.9 m/s, older person 0.95, stroller 1.1, pedestrian 1.3. Stairs: wheelchairs and strollers cannot pass, older person +45 s. High kerb: impassable for wheelchairs (when ramps are required), stroller +40 s, older person +20 s. Poor sidewalk: time ×2.5 / ×1.8 / ×1.5. Inaccessible crossing: +90 / +60 / +75 s. Routing: Dijkstra. Cost (estimate): ramp 6 M ₸, lowered kerb 0.4 M ₸, sidewalk 25,000 ₸/m, accessible crossing 8 M ₸.',
      nFix: '{f}: route recalculated', nUndo: 'Improvement removed', nPickA: 'Click the start on the map', nPickB: 'Click the destination on the map', nDemo: 'Demo: stairs block the shortest path — try installing a ramp', nNoDemo: 'No suitable path for the demo was found'
    }
  };
  const tr = K.tr(DICT);
  const INF = Infinity;
  const MODES = {
    wheel: { v: 0.9, stairs: () => INF, curb: (req) => (req ? INF : 120), sidewalk: 2.5, crossing: 90 },
    elder: { v: 0.95, stairs: () => 45, curb: () => 20, sidewalk: 1.5, crossing: 75 },
    stroller: { v: 1.1, stairs: () => INF, curb: () => 40, sidewalk: 1.8, crossing: 60 },
    walk: { v: 1.3, stairs: () => 8, curb: () => 0, sidewalk: 1.1, crossing: 30 }
  };
  const FIXCOST = { stairs: () => 6e6, curb: () => 0.4e6, sidewalk: (e) => Math.max(1, e.len) * 25000, crossing: () => 8e6 };
  const CAR = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'trunk', 'trunk_link']);
  const LOCAL = new Set(['residential', 'service', 'unclassified', 'living_street', 'road', 'track']);
  const AX = Q.AX = { g: null, src: null, status: 'idle', picking: null, sel: null, prev: null };
  const st = () => { const d = { mode: 'wheel', req: true, net: true, a: null, b: null, aName: '', bName: '', demo: null }; if (!Q.S.accessT || typeof Q.S.accessT !== 'object') Q.S.accessT = d; if (!Q.S.accessFix || typeof Q.S.accessFix !== 'object') Q.S.accessFix = {}; return Q.S.accessT; };

  /* ---------- graph ---------- */
  const hash = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return ((h >>> 0) % 100000) / 100000; };
  const barrierFor = (e) => {
    if (e.cls === 'steps') return { kind: 'stairs', src: 'osm' };
    const r = hash(e.key);
    if (e.fw === 'crossing') return r < 0.5 ? { kind: 'crossing', src: 'model' } : null;
    if (CAR.has(e.cls)) return e.len > 30 && r < (e.len > 300 ? 0.06 : 0.16) ? { kind: 'curb', src: 'model' } : null;   // long demo links: keep the per-metre rate comparable
    if (LOCAL.has(e.cls)) { if (e.sw === 'no' || e.sw === 'none') return { kind: 'sidewalk', src: 'osm' }; return e.len > 20 && r < 0.22 ? { kind: 'sidewalk', src: 'model' } : (e.len > 30 && r > 0.93 ? { kind: 'curb', src: 'model' } : null); }
    if (e.cls === 'footway' || e.cls === 'path' || e.cls === 'pedestrian') return e.len > 20 && r < 0.08 ? { kind: 'sidewalk', src: 'model' } : null;
    return null;
  };
  function finish(g) {
    g.adj = g.nodes.map(() => []); g.edges.forEach((e, i) => { g.adj[e.a].push(i); g.adj[e.b].push(i); });
    g.barriers = []; g.byId = new Map();
    g.edges.forEach((e, i) => { const b = barrierFor(e); if (!b) return; const id = b.kind + ':' + e.key; const m = [(g.nodes[e.a].xy[0] + g.nodes[e.b].xy[0]) / 2, (g.nodes[e.a].xy[1] + g.nodes[e.b].xy[1]) / 2]; const x = Object.assign({ id, edge: i, xy: m, name: e.name }, b); e.bar = x; g.barriers.push(x); g.byId.set(id, x); });
    // spatial grid for snapping
    g.cell = 120; g.grid = new Map(); g.nodes.forEach((n, i) => { const k = Math.floor(n.xy[0] / g.cell) + ':' + Math.floor(n.xy[1] / g.cell); (g.grid.get(k) || g.grid.set(k, []).get(k)).push(i); });
    return g;
  }
  function fromOSM(D) {
    const nodes = [], ids = new Map(), edges = [];
    const node = (key, ll) => { let i = ids.get(key); if (i === undefined) { i = nodes.length; ids.set(key, i); nodes.push({ xy: E.toXY(ll[0], ll[1]), ll }); } return i; };
    for (const r of D.roads.values()) {
      if (!r.walk || !r.ll || r.ll.length < 2) continue;
      for (let k = 1; k < r.ll.length; k++) {
        const ka = r.nodes ? 'n' + r.nodes[k - 1] : r.id + ':' + (k - 1), kb = r.nodes ? 'n' + r.nodes[k] : r.id + ':' + k;
        const a = node(ka, r.ll[k - 1]), b = node(kb, r.ll[k]); if (a === b) continue;
        const len = Math.hypot(nodes[a].xy[0] - nodes[b].xy[0], nodes[a].xy[1] - nodes[b].xy[1]);
        edges.push({ a, b, len, cls: r.cls, name: r.name || '', sw: r.sidewalk, fw: r.footway, key: (ka < kb ? ka + '-' + kb : kb + '-' + ka) });
      }
    }
    return finish({ nodes, edges, kind: 'osm' });
  }
  function fromDemo() {
    const net = G.QRoute.build(Q.D), nodes = net.nodes.map((n) => ({ xy: n.xy, ll: n.ll })), seen = new Set(), edges = [];
    for (const a of net.arcs) { const k = Math.min(a.from, a.to) + '-' + Math.max(a.from, a.to); if (seen.has(k)) continue; seen.add(k); edges.push({ a: a.from, b: a.to, len: a.len, cls: a.cls === 'trunk' || a.cls === 'primary' || a.cls === 'secondary' ? a.cls : 'residential', name: a.name, sw: null, fw: null, key: 'd' + k }); }
    return finish({ nodes, edges, kind: 'demo' });
  }
  AX.ensure = async () => {
    if (AX.g && (AX.g.kind === 'demo' ? AX.gD === Q.D : true)) return AX.g;
    if (!Q.D || !Q.map) return null;   // the map is not up yet (page opened straight into this module); bind() runs again after boot
    if (AX.loading) return AX.loading;
    AX.loading = (async () => { try {
      let g = null;
      if (Q.map && Q.map.kind === 'live' && Q.H && Q.H._t && Q.H._t.ensureData) {
        AX.status = 'loading'; Q.refreshView();
        try { const ok = await Q.H._t.ensureData(); if (ok && Q.H.D) { g = fromOSM(Q.H.D); g.pois = [...Q.H.D.pois.values()].filter((p) => p.cat === 'clinic').map((p) => ({ name: p.name, xy: E.toXY(p.ll[0], p.ll[1]), ll: p.ll })); g.homes = [...Q.H.D.buildings.values()].filter((b) => b.res || /^(yes|house|apartments|residential|detached|semidetached_house|terrace|dormitory)$/.test(b.kind)).map((b) => { const ll = G.QGeo.toLL(b.c); return { xy: E.toXY(ll[0], ll[1]), ll, name: b.addr || b.name || '' }; }); } }
        catch (e) { console.warn('access data', e); }
        if (!g || g.edges.length < 30) { g = null; AX.failed = true; }
      }
      if (!g) { g = fromDemo(); g.pois = Q.D.fac.filter((f) => f.cat === 'hospital' || f.cat === 'clinic').map((f) => ({ name: f.name, xy: f.xy || E.toXY(f.lng, f.lat), ll: [f.lng, f.lat] })); g.homes = (Q.D.homes || []).map((h) => ({ xy: h.xy, ll: E.toLL(h.xy[0], h.xy[1]), name: '' })); AX.gD = Q.D; }
      AX.g = g; AX.status = 'ok'; return g;
    } catch (e) { console.warn('access graph', e); AX.status = 'idle'; return null; } finally { AX.loading = null; } })();
    return AX.loading;
  };
  const snap = (g, xy, maxD) => {
    const R = Math.ceil((maxD || 300) / g.cell), gx = Math.floor(xy[0] / g.cell), gy = Math.floor(xy[1] / g.cell); let best = -1, bd = INF;
    for (let dx = -R; dx <= R; dx++) for (let dy = -R; dy <= R; dy++) { const a = g.grid.get((gx + dx) + ':' + (gy + dy)); if (!a) continue; for (const i of a) { if (!g.adj[i].length) continue; const d = Math.hypot(g.nodes[i].xy[0] - xy[0], g.nodes[i].xy[1] - xy[1]); if (d < bd) { bd = d; best = i; } } }
    return { node: bd <= (maxD || 300) ? best : -1, dist: bd };
  };

  /* ---------- routing ---------- */
  const fixedSet = () => Q.S.accessFix || {};
  AX.edgeCost = (e, mode, req, fixes) => {
    const M = MODES[mode] || MODES.wheel; let t = e.len / M.v; const b = e.bar;
    if (!b || fixes[b.id]) return t;
    if (b.kind === 'stairs') { const x = M.stairs(e); return x === INF ? INF : t + x; }
    if (b.kind === 'curb') { const x = M.curb(req); return x === INF ? INF : t + x; }
    if (b.kind === 'sidewalk') return t * M.sidewalk;
    if (b.kind === 'crossing') return t + M.crossing;
    return t;
  };
  AX.state = (e, mode, req, fixes) => { const b = e.bar; if (!b || fixes[b.id]) return 'ok'; const c = AX.edgeCost(e, mode, req, fixes); return c === INF ? 'block' : (mode === 'walk' && b.kind !== 'stairs' && b.kind !== 'crossing') ? 'ok' : 'pen'; };
  function dijkstra(g, src, dst, cost) {
    const N = g.nodes.length, dist = new Float64Array(N).fill(INF), prev = new Int32Array(N).fill(-1), done = new Uint8Array(N);
    const hk = [], hv = []; const push = (k, v) => { let i = hk.length; hk.push(k); hv.push(v); while (i > 0) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
    const pop = () => { const k0 = hk[0], v0 = hv[0], lk = hk.pop(), lv = hv.pop(), n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= lk) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = lk; hv[i] = lv; } return [k0, v0]; };
    dist[src] = 0; push(0, src);
    while (hk.length) {
      const [d, n] = pop(); if (done[n]) continue; done[n] = 1; if (n === dst) break;
      for (const ei of g.adj[n]) { const e = g.edges[ei], c = cost(e); if (c === INF) continue; const m = e.a === n ? e.b : e.a, nd = d + c; if (nd < dist[m]) { dist[m] = nd; prev[m] = ei; push(nd, m); } }
    }
    if (!(dist[dst] < INF)) return null;
    const path = []; let n = dst; while (n !== src) { const ei = prev[n]; path.push(ei); const e = g.edges[ei]; n = e.a === n ? e.b : e.a; } path.reverse();
    return { cost: dist[dst], path };
  }
  const summarise = (g, r, src, mode, req, fixes) => {
    if (!r) return null; let len = 0, time = 0; const pts = [g.nodes[src].xy], bars = []; let n = src;
    for (const ei of r.path) { const e = g.edges[ei]; len += e.len; time += AX.edgeCost(e, mode, req, fixes); n = e.a === n ? e.b : e.a; pts.push(g.nodes[n].xy); if (e.bar && !fixes[e.bar.id]) bars.push(e.bar); }
    return { len, time, pts, bars, path: r.path };
  };
  AX.route = (g, a, b, mode, req, fixes) => {
    const r = dijkstra(g, a, b, (e) => AX.edgeCost(e, mode, req, fixes));
    return summarise(g, r, a, mode, req, fixes);
  };
  AX.compute = () => {
    const s = st(), g = AX.g; if (!g || !s.a || !s.b) return null;
    const sD = g.kind === 'osm' ? 400 : 900, sa = snap(g, K.xy(s.a), sD), sb = snap(g, K.xy(s.b), sD);
    if (sa.node < 0 || sb.node < 0) return { err: 'outside', d: Math.max(sa.dist, sb.dist) };
    const fixes = fixedSet(), req = s.req !== false;
    const route = AX.route(g, sa.node, sb.node, s.mode, req, fixes);
    const shortR = dijkstra(g, sa.node, sb.node, (e) => e.len), short = summarise(g, shortR, sa.node, s.mode, req, fixes);
    const blockers = short ? short.bars.filter((b) => AX.edgeCost(g.edges[b.edge], s.mode, req, fixes) === INF) : [];
    const modes = Object.keys(MODES).map((m) => { const r = AX.route(g, sa.node, sb.node, m, m === 'wheel' ? req : true, fixes); return { m, time: r ? r.time : null }; });
    return { sa, sb, route, short, blockers, modes, mode: s.mode };
  };

  /* ---------- demo: home → hospital, stairs on the shortest accessible path ---------- */
  AX.runDemo = async () => {
    const g = await AX.ensure(), s = st(); if (!g) return;
    const fixes = fixedSet(), req = true;
    // drop earlier demo state
    for (const id in fixes) if (id.startsWith('demo:')) delete fixes[id];
    if (g.demoBar) { g.edges[g.demoBar.edge].bar = g.demoBar.prevBar || null; g.barriers = g.barriers.filter((b) => b !== g.demoBar); g.byId.delete(g.demoBar.id); g.demoBar = null; }
    let cx = 0, cy = 0; g.nodes.forEach((n) => { cx += n.xy[0]; cy += n.xy[1]; }); cx /= g.nodes.length; cy /= g.nodes.length;
    const dests = g.pois.map((p) => Object.assign({ s: snap(g, p.xy, g.kind === 'osm' ? 250 : 700) }, p)).filter((p) => p.s.node >= 0).sort((x, y) => Math.hypot(x.xy[0] - cx, x.xy[1] - cy) - Math.hypot(y.xy[0] - cx, y.xy[1] - cy));
    const cands = [];
    for (const d of dests.slice(0, 16)) {
      // homes 450–1300 m from the clinic (straight line), in a stable shuffled order
      const homes = g.homes.map((h) => Object.assign({ d: Math.hypot(h.xy[0] - d.xy[0], h.xy[1] - d.xy[1]) }, h)).filter((h) => h.d > 450 && h.d < (g.kind === 'osm' ? 1300 : 2400)).sort((x, y) => hash(x.ll.join()) - hash(y.ll.join())).slice(0, 60);
      for (const h of homes) {
        const sh = snap(g, h.xy, g.kind === 'osm' ? 120 : 500); if (sh.node < 0 || sh.node === d.s.node) continue;
        const base = AX.route(g, sh.node, d.s.node, 'wheel', req, fixes); if (!base || base.len < 450 || base.bars.length > 10) continue;
        const s0 = dijkstra(g, sh.node, d.s.node, (e) => e.len); if (!s0 || base.len > s0.cost * 1.25) continue;   // clean story: the accessible path is close to the shortest one
        // a link in the middle of that path whose blocking forces a real detour
        const L = base.len; let acc = 0;
        for (const ei of base.path) {
          const e = g.edges[ei]; acc += e.len; if (acc < L * 0.2 || acc > L * 0.85 || e.len < 12 || e.bar) continue;
          e.bar = { kind: 'stairs', id: 'x' }; const alt = AX.route(g, sh.node, d.s.node, 'wheel', req, fixes); e.bar = null;
          if (alt && alt.len > L + Math.max(60, L * 0.06) && alt.len < L * (g.kind === 'osm' ? 2.4 : 3.5)) { cands.push({ d, h, sh, ei, gain: alt.len / L }); break; }
        }
        if (cands.length >= 10) break;
      }
      if (cands.length >= 10) break;
    }
    if (cands.length) {
      const c = cands.sort((x, y) => Math.min(y.gain, 1.6) - Math.min(x.gain, 1.6) || x.gain - y.gain)[0], d = c.d, h = c.h;
      const e = g.edges[c.ei], m = [(g.nodes[e.a].xy[0] + g.nodes[e.b].xy[0]) / 2, (g.nodes[e.a].xy[1] + g.nodes[e.b].xy[1]) / 2];
      const bar = { id: 'demo:' + e.key, kind: 'stairs', src: 'demo', edge: c.ei, xy: m, name: e.name, prevBar: e.bar };
      e.bar = bar; g.barriers.push(bar); g.byId.set(bar.id, bar); g.demoBar = bar;
      Object.assign(s, { a: E.toLL(h.xy[0], h.xy[1]), b: d.ll.slice(), aName: tr('home') + (h.name ? ' · ' + h.name : ''), bName: d.name || tr('hospital'), mode: 'wheel', req: true, demo: { bar: bar.id, edge: e.key } });
      AX.sel = bar.id; AX.prev = null; Q.save(); Q.notify(tr('nDemo'), 'info');
      Q.refreshView(true); AX.fit(); return true;
    }
    Q.notify(tr('nNoDemo'), 'warn'); return false;
  };
  // restore the demo staircase after a reload (it is part of the saved demo state, labelled «Демо кедергі»)
  const restoreDemo = (g) => {
    const s = st(); if (!s.demo || g.demoBar) return; const i = g.edges.findIndex((e) => e.key === s.demo.edge); if (i < 0) return;
    const e = g.edges[i], m = [(g.nodes[e.a].xy[0] + g.nodes[e.b].xy[0]) / 2, (g.nodes[e.a].xy[1] + g.nodes[e.b].xy[1]) / 2];
    const bar = { id: s.demo.bar, kind: 'stairs', src: 'demo', edge: i, xy: m, name: e.name, prevBar: e.bar }; e.bar = bar; g.barriers.push(bar); g.byId.set(bar.id, bar); g.demoBar = bar;
  };

  /* ---------- fixes ---------- */
  const fixCost = (b) => FIXCOST[b.kind](AX.g.edges[b.edge]);
  AX.fix = (id) => {
    const b = AX.g && AX.g.byId.get(id); if (!b) return; const r = AX.res; AX.prev = r && r.route ? { len: r.route.len, time: r.route.time, n: r.route.bars.length } : { none: true };
    Q.S.accessFix[id] = { kind: b.kind, cost: fixCost(b), name: b.name || '', ll: E.toLL(b.xy[0], b.xy[1]) }; Q.save(); Q.notify(tr('nFix', { f: tr('f_' + b.kind) }), 'ok'); Q.refreshView();
  };
  AX.unfix = (id) => { const r = AX.res; AX.prev = r && r.route ? { len: r.route.len, time: r.route.time, n: r.route.bars.length } : { none: true }; delete Q.S.accessFix[id]; Q.save(); Q.notify(tr('nUndo'), 'info'); Q.refreshView(); };

  /* ---------- map ---------- */
  const COL = { ok: '#10b981', pen: '#f59e0b', block: '#f43f5e' };
  AX.draw = () => {
    if (Q.S.view !== 'access' || !AX.g) { return; }
    const s = st(), g = AX.g, r = AX.res, fixes = fixedSet(), req = s.req !== false, f = [];
    if (s.net) {
      const groups = { ok: [], pen: [], block: [] };
      g.edges.forEach((e) => { groups[AX.state(e, s.mode, req, fixes)].push(e); });
      // merge into a few multi-features per class (fast for both map engines)
      for (const k of ['ok', 'pen', 'block']) for (const e of groups[k]) f.push(K.ln([g.nodes[e.a].xy, g.nodes[e.b].xy], { color: COL[k], w: k === 'ok' ? 1.3 : 2, opacity: k === 'ok' ? 0.38 : 0.85 }));
    }
    if (r && r.short && r.route && r.blockers.length) f.push(K.ln(r.short.pts, { color: '#f43f5e', w: 3.4, dash: 1, opacity: 0.95 }));
    else if (r && r.short && !r.route) f.push(K.ln(r.short.pts, { color: '#f43f5e', w: 3.4, dash: 1, opacity: 0.95 }));
    if (r && r.route) f.push(K.ln(r.route.pts, { color: '#34d399', w: 5.5, casing: 'rgba(16,185,129,0.28)', opacity: 1 }));
    // barriers near the routes (and every fixed one)
    const near = new Set(); const pts = [].concat(r && r.route ? r.route.pts : [], r && r.short ? r.short.pts : []);
    if (pts.length) for (const b of g.barriers) { if (near.size > 90) break; for (let i = 0; i < pts.length; i += 3) if (Math.abs(pts[i][0] - b.xy[0]) < 260 && Math.abs(pts[i][1] - b.xy[1]) < 260) { near.add(b); break; } }
    for (const id in fixes) { const b = g.byId.get(id); if (b) near.add(b); }
    AX.near = near;
    if (AX.sel && g.byId.get(AX.sel)) near.add(g.byId.get(AX.sel));
    for (const b of near) {
      const fx = !!fixes[b.id], on = AX.sel === b.id, blk = !fx && AX.edgeCost(g.edges[b.edge], s.mode, req, fixes) === INF;
      f.push(K.pt(b.xy, { color: fx ? '#10b981' : blk ? '#f43f5e' : '#f59e0b', r: on ? 10 : blk ? 7.5 : 5.5, stroke: on ? '#22d3ee' : '#0b1a2e', sw: on ? 3 : 1.6, label: fx ? '✓' : b.kind === 'stairs' ? '≡' : '!', ts: on ? 12 : 10 }));
    }
    const dom = Q.map && Q.map.kind === 'live';   // the live map shows DOM pins instead
    if (s.a && !dom) f.push(K.pt(K.xy(s.a), { color: '#0ea5e9', r: 12, stroke: '#e0f2fe', sw: 2.5, label: 'A', ts: 12 }));
    if (s.b && !dom) f.push(K.pt(K.xy(s.b), { color: '#e11d48', r: 12, stroke: '#ffe4e6', sw: 2.5, label: 'H', ts: 12 }));
    K.set('tool', f);
    AX.markers(near, s, r);
    if (r && r.route && r.route.pts.length > 1) K.animate('access', (sec) => { const out = []; const L = r.route.len, v = (MODES[s.mode] || MODES.wheel).v * 14; for (let k = 0; k < 3; k++) { const fr = ((sec * v / L) + k / 3) % 1; const a = K.along(r.route.pts, fr); out.push(K.pt(a.p, { color: '#a7f3d0', r: 5, stroke: 'rgba(16,185,129,0.45)', sw: 6, blur: 0.2 })); } return out; });
    else K.stop('access');
  };
  // DOM icons on the live map (wheelchair at the start, hospital at the destination, stairs on blocking barriers)
  const ICON = {
    wheel: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="4" r="1.8"/><path d="M11 7v6h6l2 5"/><path d="M11 9h5"/><path d="M8.5 10.5a5.5 5.5 0 1 0 7.4 7.2"/></svg>',
    hosp: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 6v12M6 12h12"/></svg>',
    curb: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 17h8v-6h10"/></svg>',
    stairs: '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 20h5v-5h5v-5h5V5h3"/></svg>'
  };
  let mk = [];
  AX.markers = (near, s) => {
    mk.forEach((m) => m.remove()); mk = [];
    if (!Q.map || Q.map.kind !== 'live' || !G.maplibregl || Q.S.view !== 'access') return;
    const add = (ll, cls, html, title, onClick) => { const el = document.createElement('div'); el.className = 'ax-mk ' + cls; el.innerHTML = '<div class="ax-pin">' + html + '</div>'; el.title = title; if (onClick) { el.style.cursor = 'pointer'; el.onclick = (ev) => { ev.stopPropagation(); onClick(); }; } mk.push(new G.maplibregl.Marker({ element: el, anchor: 'bottom' }).setLngLat(ll).addTo(Q.map.map)); };
    if (s.a) add(s.a, 'start', ICON.wheel, tr('from'));
    if (s.b) add(s.b, 'dest', ICON.hosp, tr('to'));
    const fixes = fixedSet(), req = s.req !== false;
    for (const b of near) { if (fixes[b.id] || b.kind !== 'stairs' && AX.edgeCost(AX.g.edges[b.edge], s.mode, req, fixes) !== INF) continue; add(E.toLL(b.xy[0], b.xy[1]), 'bar' + (AX.sel === b.id ? ' on' : ''), b.kind === 'stairs' ? ICON.stairs : ICON.curb, tr('b_' + b.kind), () => { AX.sel = b.id; Q.refreshView(); }); }
  };
  AX.fit = () => {
    const s = st(); if (!s.a || !s.b || !Q.map) return; const a = K.xy(s.a), b = K.xy(s.b), c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
    const z = Q.map.kind === 'live' ? Math.max(13.5, Math.min(16.5, 16.6 - Math.log2(Math.max(300, d) / 300))) : Math.max(12.5, Math.min(15.5, 15.6 - Math.log2(Math.max(300, d) / 300)));
    Q.map.flyTo({ center: Q.pad(E.toLL(c[0], c[1]), z), zoom: z, pitch: 45, bearing: -10, duration: 1300 });
  };

  /* ---------- panel ---------- */
  const modeIcon = {
    wheel: ICON.wheel,
    elder: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="10" cy="4" r="1.8"/><path d="M10 7l-1 6 3 3v5M9 13l-3 8M10 8l4 3M17 11v10"/></svg>',
    stroller: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 5h3l2 8h9a5 5 0 0 0-5-5V5"/><circle cx="9" cy="19" r="2"/><circle cx="17" cy="19" r="2"/></svg>',
    walk: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="4" r="1.8"/><path d="M12 7l-2 6 3 3 1 5M10 13l-3 8M12 8l4 3"/></svg>'
  };
  const effTxt = (b) => {
    const e = AX.g.edges[b.edge], f = (m) => { const M = MODES[m]; if (b.kind === 'sidewalk') return tr('mult', { x: Q.n(M.sidewalk, 1) }); const x = b.kind === 'stairs' ? M.stairs(e) : b.kind === 'curb' ? M.curb(st().req !== false) : M.crossing; return x === INF ? tr('block') : x ? tr('pen', { x: Q.n(x) }) : tr('none'); };
    return tr('effect', { w: f('wheel'), e: f('elder'), s: f('stroller') });
  };
  Q.views.access = {
    sub: null,
    form: () => {
      const s = st(), g = AX.g;
      const dataLine = AX.status === 'loading' ? tr('loading') : !g ? '' : g.kind === 'osm' ? tr('dataOsm', { n: Q.n(g.nodes.length), e: Q.n(g.edges.length) }) : (AX.failed ? tr('loadFail') + ' · ' : '') + tr('dataDemo', { n: Q.n(g.nodes.length) });
      return `<div class="xt">
        <section class="xt-hero"><div class="xt-hero-t"><span class="xt-eye">${esc(tr('hero'))}</span><p>${esc(tr('sub'))}</p></div><div class="xt-tags">${K.tag('ver', tr('src_osm'))}${K.tag('mod', tr('src_model'))}</div></section>
        <section class="xt-card"><h4>${esc(tr('mode'))}</h4>
          <div class="xt-modes" role="tablist">${Object.keys(MODES).map((m) => `<button role="tab" data-m="${m}" class="${s.mode === m ? 'on' : ''}" aria-selected="${s.mode === m}">${modeIcon[m]}<span>${esc(tr('m_' + m))}</span></button>`).join('')}</div>
          ${s.mode === 'wheel' ? K.toggle('axReq', tr('reqRamps'), s.req !== false) : ''}
          ${K.toggle('axNet', tr('network'), s.net)}
          <p class="xt-sm" id="axData">${esc(dataLine)}</p></section>
        <section class="xt-card">
          <div class="xt-ab">
            <button class="xt-pt a${AX.picking === 'a' ? ' on' : ''}" id="axA"><i>A</i><span><b>${esc(tr('from'))}</b><small>${esc(AX.picking === 'a' ? tr('picking') : s.a ? (s.aName || s.a.map((v) => v.toFixed(4)).join(', ')) : tr('notSet'))}</small></span></button>
            <button class="xt-pt h${AX.picking === 'b' ? ' on' : ''}" id="axB"><i>H</i><span><b>${esc(tr('to'))}</b><small>${esc(AX.picking === 'b' ? tr('picking') : s.b ? (s.bName || s.b.map((v) => v.toFixed(4)).join(', ')) : tr('notSet'))}</small></span></button>
          </div>
          <div class="xt-row"><button class="xt-btn pri" id="axDemo">${esc(tr('demo'))}</button><button class="xt-btn ghost" id="axClear">${esc(tr('clear'))}</button></div>
        </section>
        <div class="xt-legend"><span><i style="background:#34d399"></i>${esc(tr('lg_route'))}</span><span><i style="background:#f43f5e"></i>${esc(tr('lg_short'))}</span><span><i style="background:#10b981;opacity:.5"></i>${esc(tr('lg_ok'))}</span><span><i style="background:#f59e0b"></i>${esc(tr('lg_pen'))}</span><span><i style="background:#f43f5e"></i>${esc(tr('lg_block'))}</span></div>
      </div>`;
    },
    bind: (el) => {
      const s = st();
      if (Q.map && Q.map.setTheme) Q.map.setTheme('night');   // dark map while this module is open; the user's theme comes back on leave
      $$('[data-m]', el).forEach((b) => b.onclick = () => { const r = AX.res; AX.prev = r && r.route ? { len: r.route.len, time: r.route.time, n: r.route.bars.length } : null; s.mode = b.dataset.m; Q.save(); Q.refreshView(true); });
      const rq = $('#axReq', el); if (rq) rq.onchange = (e) => { const r = AX.res; AX.prev = r && r.route ? { len: r.route.len, time: r.route.time, n: r.route.bars.length } : null; s.req = e.target.checked; Q.save(); Q.refreshView(); };
      $('#axNet', el).onchange = (e) => { s.net = e.target.checked; Q.save(); AX.draw(); };
      $('#axA', el).onclick = () => { AX.picking = 'a'; Q.notify(tr('nPickA'), 'info'); Q.refreshView(true); };
      $('#axB', el).onclick = () => { AX.picking = 'b'; Q.notify(tr('nPickB'), 'info'); Q.refreshView(true); };
      $('#axDemo', el).onclick = () => AX.runDemo();
      $('#axClear', el).onclick = () => { Object.assign(s, { a: null, b: null, aName: '', bName: '' }); AX.prev = null; AX.sel = null; Q.save(); Q.refreshView(true); };
      if (!AX.g || (AX.g.kind === 'demo' && AX.gD !== Q.D)) Promise.resolve(AX.ensure()).then((g) => { if (!g) return; restoreDemo(g); if (Q.S.view === 'access') Q.refreshView(true); });
    },
    results: () => {
      const s = st(), g = AX.g;
      if (!g) { setTimeout(AX.draw, 0); return ''; }
      restoreDemo(g);
      const r = AX.res = AX.compute(); setTimeout(AX.draw, 0);
      const fixes = fixedSet(), fx = Object.entries(fixes), total = fx.reduce((t, [, v]) => t + (v.cost || 0), 0);
      let h = '<div class="xt">';
      if (r && r.err) h += `<div class="xt-msg bad">${esc(tr('outside', { x: Q.m(r.d) }))}</div>`;
      if (r && !r.err) {
        const R0 = r.route, P0 = AX.prev && !AX.prev.none ? AX.prev : null;
        const sub = (now, was, fmt) => P0 ? esc(tr('prev', { x: fmt(was) })) : '';
        h += `<section class="xt-card xt-res"><h4>${esc(tr('m_' + s.mode))} ${K.tag('sim', tr('simT'))}</h4>`;
        if (!R0) h += `<div class="xt-msg bad">${esc(tr('noRoute'))}</div>`;
        h += `<div class="xt-stats">
          ${K.stat(tr('dist'), R0 ? Q.m(R0.len) : '—', sub(R0 && R0.len, P0 && P0.len, (x) => Q.m(x)), P0 && R0 ? (R0.len < P0.len - 1 ? 'good' : R0.len > P0.len + 1 ? 'bad' : '') : 'cool')}
          ${K.stat(tr('time'), R0 ? K.min(R0.time) + ' <em>' + esc(tr('min')) + '</em>' : '—', sub(R0 && R0.time, P0 && P0.time, (x) => K.min(x) + ' ' + tr('min')), P0 && R0 ? (R0.time < P0.time - 1 ? 'good' : R0.time > P0.time + 1 ? 'bad' : '') : 'cool')}
          ${K.stat(tr('barriers'), R0 ? Q.n(R0.bars.length) : '—', r.blockers.length ? esc(tr('blockedShort', { n: r.blockers.length })) : '', R0 && R0.bars.length ? 'warm' : 'good')}
          ${K.stat(tr('fixes'), Q.n(fx.length), esc(tr('cost')) + ': ' + Q.kzt(total), fx.length ? 'good' : '')}
        </div>`;
        if (R0 && r.short) h += `<p class="xt-sm">${esc(R0.len > r.short.len + 5 ? tr('longer', { p: Q.pct(R0.len / r.short.len - 1, 0) + ' (' + Q.m(R0.len - r.short.len) + ')' }) : tr('sameShort'))}</p>`;
        const mx = Math.max(1, ...r.modes.map((x) => x.time || 0));
        h += `<div class="xt-sub"><h5>${esc(tr('byMode'))}</h5><div class="xt-hb">${r.modes.map((x) => `<div class="${x.m === s.mode ? 'on' : ''}"><span>${esc(tr('m_' + x.m))}</span><i><b style="width:${x.time ? (x.time / mx * 100).toFixed(1) : 0}%;${x.time ? '' : 'background:#f43f5e;width:100%'}"></b></i><em>${x.time ? K.min(x.time) + ' ' + esc(tr('min')) : esc(tr('block'))}</em></div>`).join('')}</div></div></section>`;
      }
      // selected barrier
      const b = AX.sel && g.byId.get(AX.sel);
      if (b) {
        const isF = !!fixes[b.id], c = fixCost(b);
        h += `<section class="xt-card xt-bar"><h4>${esc(tr('sel'))}: ${esc(tr('b_' + b.kind))} ${K.tag(b.src === 'osm' ? 'ver' : b.src === 'demo' ? 'demo' : 'mod', tr('src_' + b.src))}</h4>
          <p class="xt-sm">${b.name ? esc(b.name) + ' · ' : ''}${esc(effTxt(b))}</p>
          ${isF ? `<div class="xt-msg ok">${esc(tr('fixed'))} · ${esc(tr('f_' + b.kind))} · ${Q.kzt(fixes[b.id].cost)}</div><div class="xt-row"><button class="xt-btn" data-unfix="${esc(b.id)}">${esc(tr('undo'))}</button></div>`
            : `<div class="xt-row"><button class="xt-btn pri" data-fix="${esc(b.id)}">${esc(tr('apply', { f: tr('f_' + b.kind), c: Q.kzt(c) }))}</button></div>`}</section>`;
      } else if (r && !r.err) h += `<p class="xt-sm">${esc(tr('clickHint'))}</p>`;
      h += `<section class="xt-card"><h4>${esc(tr('fixedList'))}</h4>${fx.length ? fx.map(([id, v]) => `<div class="xt-item"><span class="xt-dot" style="background:#10b981;color:#10b981"></span><span class="xt-item-t"><b>${esc(tr('f_' + v.kind))}</b><small>${esc(v.name || tr('b_' + v.kind))} · ${Q.kzt(v.cost)}</small></span><button class="xt-btn sm" data-sel="${esc(id)}">⌖</button><button class="xt-btn sm dng" data-unfix="${esc(id)}">${esc(tr('undo'))}</button></div>`).join('') + `<div class="xt-kv"><span>${esc(tr('cost'))}</span><b>${Q.kzt(total)}</b></div>` : `<p class="xt-sm">${esc(tr('noneFixed'))}</p>`}</section>
        <details class="xt-card"><summary>${esc(tr('method'))}</summary><p class="xt-sm">${esc(tr('methodT'))}</p><p class="xt-sm">${esc(tr('srcNote'))}</p></details></div>`;
      return h;
    },
    bindResults: (el) => {
      $$('[data-fix]', el).forEach((b) => b.onclick = () => AX.fix(b.dataset.fix));
      $$('[data-unfix]', el).forEach((b) => b.onclick = () => AX.unfix(b.dataset.unfix));
      $$('[data-sel]', el).forEach((b) => b.onclick = () => { AX.sel = b.dataset.sel; const x = AX.g.byId.get(AX.sel); if (x && Q.map) Q.map.flyTo({ center: Q.pad(E.toLL(x.xy[0], x.xy[1]), 17), zoom: 17, duration: 900 }); Q.refreshView(); });
    },
    onMapClick: (e) => {
      const s = st();
      if (AX.picking) { s[AX.picking] = e.lngLat.slice(); s[AX.picking + 'Name'] = ''; if (AX.picking === 'a' && !s.b) { AX.picking = 'b'; Q.notify(tr('nPickB'), 'info'); } else AX.picking = null; AX.prev = null; Q.save(); Q.refreshView(true); return true; }
      if (!AX.g) return false;
      // nearest barrier marker within ~22 px
      const xy = K.xy(e.lngLat), mpp = Q.map && Q.map.mpp ? Q.map.mpp() : 2, tol = 22 * mpp; let best = null, bd = tol;
      for (const b of (AX.near || [])) { const d = Math.hypot(b.xy[0] - xy[0], b.xy[1] - xy[1]); if (d < bd) { bd = d; best = b; } }
      if (best) { AX.sel = best.id; Q.refreshView(); return true; }
      return false;
    },
    leave: () => { AX.picking = null; K.stop('access'); K.set('tool', []); mk.forEach((m) => m.remove()); mk = []; if (Q.map && Q.map.setTheme) Q.map.setTheme(Q.S.theme); }
  };
})(window);
