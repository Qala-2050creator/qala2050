/* Digi Qala — «Көпір салу»: bridge simulator over the Syr Darya.
 * Pick two points on opposite banks → a bridge proposal joins the traffic model (load diverted from nearby bridges, js/engine.js)
 * and the street graph (js/route.js build(D, extras)). Every figure in the panel comes from those two models:
 * route time before/after = fastest-path search on the street graph with BPR travel times; congestion = V/C of nearby bridges. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, R = G.QRoute, K = Q.TK, esc = Q.esc, $ = Q.$, $$ = Q.$$;
  const DICT = {
    kk: {
      sub: 'Сырдария үстінен көпір жобалап, оның көлікке әсерін модельде тексеріңіз',
      hero: 'Көпір цифрлық егізі', heroD: 'Екі жағалаудан нүкте таңдаңыз — көпір көше желісіне қосылады, көліктер оны бірден пайдаланады.',
      step1: '1. Жағалаулар', step2: '2. Параметрлер', step3: '3. Нәтиже',
      a: 'A жағалауы', b: 'B жағалауы', pick: 'Картадан таңдау', picking: 'Картаны басыңыз…', notSet: 'таңдалмаған', demoSite: 'Ұсынылған орын',
      len: 'Ұзындығы', width: 'Ені', lanes: 'Жолақтар', capLane: 'Бір жолақтың өткізу қабілеті', type: 'Құрылым түрі', autoLen: 'нүктелер арасы {x}',
      bt_beam: 'Арқалықты', bt_arch: 'Аркалы', bt_cable: 'Ванталы', bt_susp: 'Аспалы',
      btd_beam: 'Арзан, тіректері жиі', btd_arch: 'Берік, орта аралық', btd_cable: 'Заманауи, ұзын аралық', btd_susp: 'Ең ұзын аралық, қымбат',
      build: 'Көпір салу', save: 'Өзгерісті сақтау', edit: 'Өңдеу', del: 'Өшіру', reset: 'Қалпына келтіру', cancel: 'Болдырмау',
      built: 'Салынған көпірлер', none: 'Әзірге көпір салынған жоқ.', editing: 'Өңделуде: {n}', draft: 'Жоба (әлі салынбаған)',
      ok: 'Көпір өзенді кесіп өтеді', noCross: 'Сызық өзенді кесіп өтпейді — нүктелерді әр жағалаудан таңдаңыз', inWater: 'Нүкте суда тұр — жағалауға жылжытыңыз', noRiver: 'Өзен деректері жоқ — тексеру мүмкін емес',
      short: 'Көпір тым қысқа (кемінде 60 м)', far: 'Көше желісі алыс: {x}', linked: 'Желіге қосылды: {a} және {b}',
      tBefore: 'Бұрынғы бағыт', tAfter: 'Жаңа бағыт', tSaved: 'Үнемделген уақыт', cong: 'Кептеліс азаюы', cost: 'Құрылыс құны', capT: 'Өткізу қабілеті', lenT: 'Ұзындығы',
      min: 'мин', vehH: 'көл/сағ', vehD: 'көл/тәулік', noRoute: 'көпірсіз жол жоқ', viaB: 'жаңа көпір арқылы', notUsed: 'Жылдам бағыт көпірді пайдаланбайды',
      nearB: 'Маңайдағы көпірлер (≤4 км), V/C', idx: 'Қала кептеліс индексі', load: 'Көпірдегі жүктеме (шың сағаты)', daily: 'Тәуліктік ағын',
      hourly: 'Көпірдегі сағаттық ағын', hourlyN: 'Шың сағатының жүктемесі × типтік тәуліктік профиль (бағалау)', before: 'бұрын', after: 'кейін',
      trip: 'Тексерілген сапар: A жағалауы → B жағалауы (көпір ұштарынан 250 м)', cond: 'Жағдай: {m}', morning: 'таңғы шың', offpeak: 'шыңнан тыс', evening: 'кешкі шың',
      method: 'Әдістеме', methodT: 'Көпір көше графына екі бағытты буын ретінде қосылады (ұштары ең жақын түйінге қосқыш жолмен, ≤1,5 км). Бағыт уақыты — Дейкстра алгоритмі, BPR формуласы t = t₀·(1 + 0,15·(V/C)⁴). Жүктеме: жаңа көпір 4 км ішіндегі көпірлерден жүктеменің 35%-на дейін алады (өткізу қабілетіне пропорционал). Құн: аудан × бірлік құн × құрылым коэффициенті (арқалықты 1,0; аркалы 1,25; ванталы 1,45; аспалы 1,7).',
      sim: 'Модель (симуляция)', est: 'Бағалау', osm: 'OSM деректері', demo: 'Демо деректер',
      nBuilt: 'Көпір салынды: {n}', nSaved: 'Көпір жаңартылды', nDel: 'Көпір өшірілді', nPickA: 'A жағалауын картадан басыңыз', nPickB: 'Енді B жағалауын басыңыз', nNoSite: 'Ұсынылған орын табылмады',
      confirmDel: '«{n}» көпірін өшіру керек пе?', vehOn: 'Көліктерді көрсету', name: 'Жаңа көпір', diag: 'Көпір сызбасы',
      saveFirst: 'Алдымен A және B нүктелерін таңдаңыз', invalid: 'Көпірді салу мүмкін емес', lanesU: 'жолақ'
    },
    ru: {
      sub: 'Спроектируйте мост через Сырдарью и проверьте его влияние на движение в модели',
      hero: 'Цифровой двойник моста', heroD: 'Выберите точки на двух берегах — мост подключится к улично-дорожной сети, и машины сразу начнут им пользоваться.',
      step1: '1. Берега', step2: '2. Параметры', step3: '3. Результат',
      a: 'Берег A', b: 'Берег B', pick: 'Выбрать на карте', picking: 'Нажмите на карту…', notSet: 'не выбран', demoSite: 'Рекомендуемое место',
      len: 'Длина', width: 'Ширина', lanes: 'Полосы', capLane: 'Пропускная способность полосы', type: 'Тип конструкции', autoLen: 'между точками {x}',
      bt_beam: 'Балочный', bt_arch: 'Арочный', bt_cable: 'Вантовый', bt_susp: 'Висячий',
      btd_beam: 'Дешёвый, частые опоры', btd_arch: 'Прочный, средний пролёт', btd_cable: 'Современный, длинный пролёт', btd_susp: 'Самый длинный пролёт, дорогой',
      build: 'Построить мост', save: 'Сохранить изменения', edit: 'Изменить', del: 'Удалить', reset: 'Сбросить', cancel: 'Отмена',
      built: 'Построенные мосты', none: 'Мостов пока нет.', editing: 'Редактируется: {n}', draft: 'Проект (ещё не построен)',
      ok: 'Мост пересекает реку', noCross: 'Линия не пересекает реку — выберите точки на разных берегах', inWater: 'Точка в воде — сдвиньте на берег', noRiver: 'Нет данных о реке — проверка невозможна',
      short: 'Мост слишком короткий (минимум 60 м)', far: 'Улица далеко: {x}', linked: 'Подключён к сети: {a} и {b}',
      tBefore: 'Прежний маршрут', tAfter: 'Новый маршрут', tSaved: 'Экономия времени', cong: 'Снижение заторов', cost: 'Стоимость', capT: 'Пропускная способность', lenT: 'Длина',
      min: 'мин', vehH: 'авт/ч', vehD: 'авт/сут', noRoute: 'без моста пути нет', viaB: 'через новый мост', notUsed: 'Быстрый маршрут не использует мост',
      nearB: 'Соседние мосты (≤4 км), V/C', idx: 'Индекс заторов города', load: 'Нагрузка на мост (час пик)', daily: 'Суточный поток',
      hourly: 'Почасовой поток по мосту', hourlyN: 'Нагрузка часа пик × типовой суточный профиль (оценка)', before: 'до', after: 'после',
      trip: 'Проверенная поездка: берег A → берег B (250 м от концов моста)', cond: 'Условия: {m}', morning: 'утренний пик', offpeak: 'вне пика', evening: 'вечерний пик',
      method: 'Методика', methodT: 'Мост добавляется в граф улиц двусторонним звеном (концы соединяются с ближайшим узлом, ≤1,5 км). Время маршрута — алгоритм Дейкстры, формула BPR t = t₀·(1 + 0,15·(V/C)⁴). Нагрузка: новый мост забирает до 35% нагрузки мостов в радиусе 4 км (пропорционально пропускной способности). Стоимость: площадь × удельная стоимость × коэффициент конструкции (балочный 1,0; арочный 1,25; вантовый 1,45; висячий 1,7).',
      sim: 'Модель (симуляция)', est: 'Оценка', osm: 'Данные OSM', demo: 'Демо-данные',
      nBuilt: 'Мост построен: {n}', nSaved: 'Мост обновлён', nDel: 'Мост удалён', nPickA: 'Нажмите на карте берег A', nPickB: 'Теперь нажмите берег B', nNoSite: 'Подходящее место не найдено',
      confirmDel: 'Удалить мост «{n}»?', vehOn: 'Показывать машины', name: 'Новый мост', diag: 'Схема моста',
      saveFirst: 'Сначала выберите точки A и B', invalid: 'Мост построить нельзя', lanesU: 'полос'
    },
    en: {
      sub: 'Design a bridge over the Syr Darya and test its traffic impact in the model',
      hero: 'Bridge digital twin', heroD: 'Pick points on both banks — the bridge joins the street network and vehicles start using it at once.',
      step1: '1. Banks', step2: '2. Parameters', step3: '3. Result',
      a: 'Bank A', b: 'Bank B', pick: 'Pick on map', picking: 'Click the map…', notSet: 'not set', demoSite: 'Suggested site',
      len: 'Length', width: 'Width', lanes: 'Lanes', capLane: 'Capacity per lane', type: 'Structure type', autoLen: 'between points {x}',
      bt_beam: 'Beam', bt_arch: 'Arch', bt_cable: 'Cable-stayed', bt_susp: 'Suspension',
      btd_beam: 'Cheapest, frequent piers', btd_arch: 'Robust, medium span', btd_cable: 'Modern, long span', btd_susp: 'Longest span, costly',
      build: 'Build bridge', save: 'Save changes', edit: 'Edit', del: 'Delete', reset: 'Reset', cancel: 'Cancel',
      built: 'Built bridges', none: 'No bridges yet.', editing: 'Editing: {n}', draft: 'Draft (not built yet)',
      ok: 'The bridge crosses the river', noCross: 'The line does not cross the river — pick points on opposite banks', inWater: 'A point is in the water — move it to the bank', noRiver: 'No river data — cannot check',
      short: 'Bridge too short (min 60 m)', far: 'Street network is far: {x}', linked: 'Linked to the network: {a} and {b}',
      tBefore: 'Previous route', tAfter: 'New route', tSaved: 'Time saved', cong: 'Congestion reduction', cost: 'Construction cost', capT: 'Capacity', lenT: 'Length',
      min: 'min', vehH: 'veh/h', vehD: 'veh/day', noRoute: 'no route without it', viaB: 'via the new bridge', notUsed: 'The fastest route does not use the bridge',
      nearB: 'Nearby bridges (≤4 km), V/C', idx: 'City congestion index', load: 'Bridge load (peak hour)', daily: 'Daily flow',
      hourly: 'Hourly flow on the bridge', hourlyN: 'Peak-hour load × typical daily profile (estimate)', before: 'before', after: 'after',
      trip: 'Tested trip: bank A → bank B (250 m beyond the bridge ends)', cond: 'Conditions: {m}', morning: 'morning peak', offpeak: 'off-peak', evening: 'evening peak',
      method: 'Method', methodT: 'The bridge is added to the street graph as a two-way link (ends joined to the nearest node, ≤1.5 km). Route time: Dijkstra with BPR t = t₀·(1 + 0.15·(V/C)⁴). Load: the new bridge takes up to 35% of the load of bridges within 4 km (in proportion to capacity). Cost: area × unit cost × structure factor (beam 1.0, arch 1.25, cable-stayed 1.45, suspension 1.7).',
      sim: 'Model (simulation)', est: 'Estimate', osm: 'OSM data', demo: 'Demo data',
      nBuilt: 'Bridge built: {n}', nSaved: 'Bridge updated', nDel: 'Bridge deleted', nPickA: 'Click bank A on the map', nPickB: 'Now click bank B', nNoSite: 'No suitable site found',
      confirmDel: 'Delete bridge “{n}”?', vehOn: 'Show vehicles', name: 'New bridge', diag: 'Bridge diagram',
      saveFirst: 'Pick points A and B first', invalid: 'The bridge cannot be built', lanesU: 'lanes'
    }
  };
  const tr = K.tr(DICT);
  const TYPES = { beam: { f: 1.0, span: 60, col: '#94a3b8' }, arch: { f: 1.25, span: 140, col: '#f59e0b' }, cable: { f: 1.45, span: 220, col: '#e11d48' }, susp: { f: 1.7, span: 380, col: '#ef4444' } };
  const H24 = [0.8, 0.5, 0.4, 0.4, 0.6, 1.5, 4.0, 7.2, 8.0, 6.0, 5.2, 5.0, 5.2, 5.3, 5.4, 5.9, 7.0, 7.8, 6.6, 4.8, 3.6, 2.8, 2.0, 1.3];   // % of daily flow per hour, typical urban profile
  const PEAK = 8.0 / 100;
  const DEF = { a: null, b: null, len: 0, w: 0, lanes: 4, capLane: 900, bt: 'cable', edit: null, veh: true };
  const B = Q.BR = {};

  const st = () => { if (!Q.S.bridgeT || typeof Q.S.bridgeT !== 'object') Q.S.bridgeT = Object.assign({}, DEF); return Q.S.bridgeT; };
  const built = () => (Q.S.proposals || []).filter((p) => p.type === 'bridge');
  const unit = () => (+Q.S.unitCosts.bridge > 0 ? +Q.S.unitCosts.bridge : E.CATALOG.bridge.costM2);
  const minW = (lanes) => lanes * 3.5 + 2;
  B.widthFor = (lanes) => +(lanes * 3.5 + 2 * 2.25 + 1).toFixed(1);
  B.costOf = (w, l, bt) => w * l * unit() * (TYPES[bt] || TYPES.beam).f;

  /* ---------- geometry of the draft ---------- */
  B.geom = (s) => {
    s = s || st(); if (!s.a || !s.b) return null;
    const A = K.xy(s.a), Bp = K.xy(s.b), d = Math.hypot(Bp[0] - A[0], Bp[1] - A[1]); if (d < 1) return null;
    const u = [(Bp[0] - A[0]) / d, (Bp[1] - A[1]) / d], mid = [(A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2];
    const L = s.len > 0 ? s.len : d, a = [mid[0] - u[0] * L / 2, mid[1] - u[1] * L / 2], b = [mid[0] + u[0] * L / 2, mid[1] + u[1] * L / 2];
    const lanes = s.lanes || 4, w = s.w > 0 ? Math.max(minW(lanes), s.w) : B.widthFor(lanes);
    return { a, b, mid, u, L, d, w, lanes, cap: lanes * (s.capLane || 900), rot: Math.atan2(u[0], u[1]) * 180 / Math.PI, cost: B.costOf(w, L, s.bt) };
  };
  B.check = (g) => {
    if (!g) return { ok: false, k: 'saveFirst' };
    if (g.L < 60) return { ok: false, k: 'short' };
    const rivers = (Q.D && Q.D.riverXY) || [];
    if (!rivers.length) return { ok: true, warn: 'noRiver' };
    let hit = 0; for (const l of rivers) for (let i = 1; i < l.length; i++) if (K.segX(g.a, g.b, l[i - 1], l[i])) hit++;
    if (!hit) return { ok: false, k: 'noCross' };
    const half = ((Q.D && Q.D.riverWidth) || 180) * 0.35;
    const wet = [g.a, g.b].some((p) => rivers.some((l) => E.distPtLine(p, l) < half));
    if (wet) return { ok: false, k: 'inWater' };
    return { ok: true };
  };
  const asProposal = (g, s, id) => ({ id: id || 'draft', type: 'bridge', lng: +K.ll(g.mid)[0].toFixed(6), lat: +K.ll(g.mid)[1].toFixed(6), rot: +g.rot.toFixed(2), w: +g.w.toFixed(1), l: Math.round(g.L), floors: 0,
    capacity: g.cap, budget: Math.round(g.cost), name: s.name || '', bt: s.bt, lanes: g.lanes, capLane: s.capLane, ends: [K.ll(g.a).map((v) => +v.toFixed(6)), K.ll(g.b).map((v) => +v.toFixed(6))], tool: 'bridge' });
  const endsOf = (p) => { const r = (p.rot || 0) * Math.PI / 180, u = [Math.sin(r), Math.cos(r)], c = K.xy([p.lng, p.lat]), L = (+p.l || 450) / 2; return { a: [c[0] - u[0] * L, c[1] - u[1] * L], b: [c[0] + u[0] * L, c[1] + u[1] * L], u, c, L: L * 2 }; };

  B.net = () => (Q.R && Q.R.network ? Q.R.network() : R.build(Q.D, Q.roadExtras()));

  /* ---------- simulation: before/after with the real models ---------- */
  const cache = new Map();
  B.analyse = (pid) => {
    const s = st(); let withL, withoutL, p, g;
    if (pid) { p = Q.S.proposals.find((x) => x.id === pid); if (!p) return null; const e = endsOf(p); g = { a: e.a, b: e.b, u: e.u, mid: e.c, L: e.L }; withL = Q.S.proposals; withoutL = Q.S.proposals.filter((x) => x.id !== pid); }
    else { g = B.geom(s); if (!g || !B.check(g).ok) return null; p = asProposal(g, s); withL = Q.S.proposals.filter((x) => x.id !== s.edit).concat([p]); withoutL = Q.S.proposals.filter((x) => x.id !== s.edit); }
    const key = JSON.stringify([pid || 'draft', withL.map((x) => [x.id, x.type, x.lng, x.lat, x.rot, x.l, x.w, x.capacity, x.floors, x.budget, x.bt]), Q.S.trafficMode, Q.S.closures, Q.D && Q.D.mode, Q.S.assumptions]);
    if (cache.has(key)) return cache.get(key);
    const Mw = E.compute(Q.scenarioState({ proposals: withL }), Q.D), Mo = E.compute(Q.scenarioState({ proposals: withoutL }), Q.D);
    const exW = Q.roadExtras(withL), exO = Q.roadExtras(withoutL);
    const netW = R.build(Q.D, exW), netO = R.build(Q.D, exO);
    const A2 = [g.a[0] - g.u[0] * 250, g.a[1] - g.u[1] * 250], B2 = [g.b[0] + g.u[0] * 250, g.b[1] + g.u[1] * 250];
    const tw = R.trip(netW, A2, B2, Mw.traffic.segs), to = R.trip(netO, A2, B2, Mo.traffic.segs);
    const sid = 'new-' + p.id, seg = Mw.traffic.segs.find((x) => x.id === sid);
    const near = (M) => { const L = M.traffic.segs.filter((x) => x.bridge && !x.isNew && x.load > 0 && Math.hypot(x.xy[0] - g.mid[0], x.xy[1] - g.mid[1]) < 4000); let n = 0, d = 0; for (const x of L) { n += x.load; d += x.cap; } return { vc: d ? n / d : 0, n: L.length, list: L }; };
    const nb0 = near(Mo), nb1 = near(Mw);
    const usesBridge = tw.ok && tw.fast.arcs.some((i) => netW.arcs[i].road === sid);
    const link = netW.nodes.length ? (() => { const x = exW.find((e) => e.id === sid); return x ? [x.end0, x.end1] : null; })() : null;
    const res = { p, g, tw, to, usesBridge, seg, nb0, nb1, idx0: Mo.traffic.index, idx1: Mw.traffic.index, link,
      tBefore: to.ok ? to.fast.time : null, tAfter: tw.ok ? tw.fast.time : null,
      lineW: tw.ok ? tw.fast.ll : null, lineO: to.ok ? to.fast.ll : null };
    res.saved = res.tBefore !== null && res.tAfter !== null ? res.tBefore - res.tAfter : null;
    res.congRed = nb0.vc > 0 ? (nb0.vc - nb1.vc) / nb0.vc : 0;
    if (cache.size > 24) cache.clear(); cache.set(key, res);
    return res;
  };

  /* ---------- suggested site: river point farthest from existing bridges, with streets on both banks ---------- */
  B.suggest = () => {
    const rivers = (Q.D && Q.D.riverXY) || []; if (!rivers.length) return null;
    const net = B.net(); const br = Q.D.roads.filter((r) => r.bridge).map((r) => E.toXY(r.mid[0], r.mid[1]));
    const halfW = (Q.D.riverWidth || 180) / 2 + 60;
    let best = null;
    const lenXY = (l) => l.reduce((t, q, i) => (i ? t + Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) : 0), 0), main = rivers.reduce((m, l) => (lenXY(l) > lenXY(m) ? l : m), rivers[0]);   // the Syr Darya: the longest waterway in the data
    for (const l of [main]) for (let i = 1; i < l.length; i++) {
      const a = l[i - 1], b = l[i], sl = Math.hypot(b[0] - a[0], b[1] - a[1]); if (sl < 1) continue;
      const u = [(b[0] - a[0]) / sl, (b[1] - a[1]) / sl], n = [-u[1], u[0]];
      for (let f = 0.2; f < 1; f += 0.3) {
        const m = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
        const dB = br.length ? Math.min(...br.map((q) => Math.hypot(q[0] - m[0], q[1] - m[1]))) : 3000;
        if (dB < 1200) continue;
        const sideA = [m[0] + n[0] * halfW * 1.6, m[1] + n[1] * halfW * 1.6], sideB = [m[0] - n[0] * halfW * 1.6, m[1] - n[1] * halfW * 1.6];
        const sa = R.snap(net, sideA), sb = R.snap(net, sideB); if (sa.node < 0 || sb.node < 0 || sa.dist > 450 || sb.dist > 450) continue;
        const centre = Math.hypot(m[0] - (Q.D.mode === 'demo' ? 0 : E.toXY(65.509, 44.845)[0]), m[1] - (Q.D.mode === 'demo' ? 0 : E.toXY(65.509, 44.845)[1]));
        const score = Math.min(dB, 4000) - centre * 0.35 - (sa.dist + sb.dist);
        if (!best || score > best.score) best = { score, a: sideA, b: sideB };
      }
    }
    return best;
  };

  /* ---------- map: persistent 3D decorations for every built bridge ---------- */
  const decoFor = (p) => {
    const e = endsOf(p), u = e.u, n = [u[1], -u[0]], w = +p.w || 18, half = w / 2, out = [], bt = TYPES[p.bt] ? p.bt : 'beam', T = TYPES[bt], L = e.L;
    const at = (f, off) => [e.a[0] + u[0] * L * f + n[0] * off, e.a[1] + u[1] * L * f + n[1] * off];
    // piers
    const nP = Math.max(2, Math.round(L / T.span)); for (let i = 0; i <= nP; i++) { const c = at(i / nP, 0); out.push(K.ext(K.box(c, u, 3, half * 0.7), '#64748b', 7.4)); }
    // lane markings and glowing edges (2D on the deck footprint)
    out.push(K.ln([at(0, 0), at(1, 0)], { color: '#facc15', w: 1, opacity: 0.85 }));
    out.push(K.ln([at(0, half), at(1, half)], { color: '#22d3ee', w: 1.4, opacity: 0.9, blur: 0.6 }), K.ln([at(0, -half), at(1, -half)], { color: '#22d3ee', w: 1.4, opacity: 0.9, blur: 0.6 }));
    const pylon = (f, H, col) => { for (const s of [1, -1]) out.push(K.ext(K.sq(at(f, s * (half + 1.6)), 1.8), col, H)); out.push(K.ext(K.box(at(f, 0), n, half + 2.6, 1.2), col, H, H - 2.2)); };
    const cable = (p1, h1, p2, h2, col, k) => { const N = k || 12, dx = p2[0] - p1[0], dy = p2[1] - p1[1], L = Math.hypot(dx, dy) || 1, uh = [dx / L, dy / L], dz = Math.abs(h2 - h1) / N; for (let i = 0; i < N; i++) { const f = (i + 0.5) / N, m = [p1[0] + dx * f, p1[1] + dy * f], h = h1 + (h2 - h1) * f; out.push(K.ext(K.box(m, uh, L / N / 2 + 0.2, 0.22), col, h + dz / 2 + 0.25, h - dz / 2 - 0.25)); } };   // stepped segments read as a continuous stay
    if (bt === 'cable') {
      const fs = L > 500 ? [0.33, 0.67] : [0.5], H = Math.min(95, 38 + L * 0.06);
      for (const f of fs) { pylon(f, H, '#e11d48'); for (const s of [1, -1]) for (let k = 1; k <= 5; k++) for (const dir of [1, -1]) { const g = f + dir * k * (fs.length > 1 ? 0.055 : 0.085); if (g <= 0.01 || g >= 0.99) continue; cable(at(f, s * (half + 1.6)), H - 3 - k * 2.5, at(g, s * half), 9.4, '#fda4af', 16); } }
    } else if (bt === 'susp') {
      const H = Math.min(120, 45 + L * 0.07), f1 = 0.18, f2 = 0.82; pylon(f1, H, '#ef4444'); pylon(f2, H, '#ef4444');
      for (const s of [1, -1]) {
        const sag = (f) => { if (f <= f1) return 9.4 + (H - 9.4) * (f / f1); if (f >= f2) return 9.4 + (H - 9.4) * ((1 - f) / (1 - f2)); const x = (f - f1) / (f2 - f1); return 14 + (H - 14) * Math.pow(2 * x - 1, 2); };
        for (let i = 0; i < 40; i++) { const f = (i + 0.5) / 40; const h = sag(f); out.push(K.ext(K.sq(at(f, s * (half + 0.6)), 0.6), '#fecaca', h + 0.6, h - 0.6)); if (f > f1 && f < f2 && i % 2 === 0) out.push(K.ext(K.sq(at(f, s * (half + 0.6)), 0.2), '#fca5a5', h, 9.2)); }
      }
    } else if (bt === 'arch') {
      const nA = Math.max(1, Math.round(L / 260));
      for (let j = 0; j < nA; j++) for (const s of [1, -1]) for (let i = 0; i < 26; i++) {
        const x = (i + 0.5) / 26, f = (j + x) / nA, h = 9.2 + Math.min(42, (L / nA) * 0.18) * 4 * x * (1 - x);
        out.push(K.ext(K.box(at(f, s * (half - 0.5)), u, L / nA / 52 + 0.4, 0.9), '#f59e0b', h + 0.9, h - 0.9));
        if (i % 3 === 1) out.push(K.ext(K.sq(at(f, s * (half - 0.5)), 0.18), '#fcd34d', h, 9.2));
      }
    }
    // ramps (approach slopes) as low extrusions
    for (const [f, dir] of [[0, -1], [1, 1]]) for (let k = 1; k <= 3; k++) { const c = [at(f, 0)[0] + u[0] * dir * k * 9, at(f, 0)[1] + u[1] * dir * k * 9]; out.push(K.ext(K.box(c, u, 4.6, half), '#475569', 7.4 * (1 - k / 4) + 1.2, 0)); }
    return out;
  };
  K.deco(() => built().flatMap(decoFor));

  /* ---------- map: active tool overlay + vehicles ---------- */
  B.draw = () => {
    if (Q.S.view !== 'bridge') return;
    const s = st(), f = [], g = B.geom(s), chk = g ? B.check(g) : null;
    if (g) {
      const col = chk.ok ? '#22d3ee' : '#f43f5e';
      f.push(K.ln([g.a, g.b], { color: col, w: 4, dash: 1, opacity: 0.95 }));
      f.push(K.pt(g.mid, { r: 0, label: Q.m(g.L), dy: 1, lc: col, ts: 13 }));
    }
    const res = B.res; if (res && res.lineO && !B.picking) f.push(K.ln(res.lineO.map(K.xy), { color: '#f97316', w: 3.2, dash: 1, opacity: 0.85 }));
    if (res && res.lineW && !B.picking) f.push(K.ln(res.lineW.map(K.xy), { color: '#10b981', w: 3.4, casing: 'rgba(16,185,129,0.22)', opacity: 0.8 }));
    if (s.a) f.push(K.pt(K.xy(s.a), { color: '#0ea5e9', r: 11, stroke: '#e0f2fe', sw: 2.5, label: 'A', ts: 12 }));
    if (s.b) f.push(K.pt(K.xy(s.b), { color: '#10b981', r: 11, stroke: '#d1fae5', sw: 2.5, label: 'B', ts: 12 }));
    const sel = s.edit && built().find((p) => p.id === s.edit); if (sel) { const e = endsOf(sel); f.push(K.ln([e.a, e.b], { color: '#22d3ee', w: (+sel.w || 18) / 2.2, opacity: 0.35, blur: 2 })); }
    K.set('tool', f);
  };
  const vehicles = (sec) => {
    const out = [], M = Q.M; if (!M) return out;
    for (const p of built()) {
      const e = endsOf(p), u = e.u, n = [u[1], -u[0]], lanes = +p.lanes || Math.max(2, Math.round((+p.w || 18) / 4.5)), w = +p.w || 18;
      const seg = M.traffic.segs.find((x) => x.id === 'new-' + p.id), vc = seg ? seg.vc : 0.3;
      const per = Math.max(1, Math.min(9, Math.round(e.L / 120 * (0.35 + vc)))), speed = 15 / (1 + 0.15 * Math.pow(vc, 4));   // m/s, BPR-slowed
      for (let ln = 0; ln < lanes; ln++) {
        const dir = ln < lanes / 2 ? 1 : -1, off = (ln + 0.5 - lanes / 2) * Math.min(3.5, (w - 2) / lanes);
        for (let k = 0; k < per; k++) {
          let fr = ((sec * speed / e.L) + k / per + ln * 0.137) % 1; if (dir < 0) fr = 1 - fr;
          const c = [e.a[0] + u[0] * e.L * fr + n[0] * off, e.a[1] + u[1] * e.L * fr + n[1] * off];
          out.push(K.pt(c, { color: dir > 0 ? '#fde68a' : '#fb923c', r: 2.6, stroke: dir > 0 ? '#fef9c3' : '#fdba74', sw: 0.8, blur: 0.15, z: 9.4 }));
        }
      }
    }
    return out;
  };
  B.anim = () => { const s = st(); if (Q.S.view === 'bridge' && s.veh && built().length) K.animate('bridge', vehicles); else K.stop('bridge'); };

  /* ---------- panel ---------- */
  const typeIcon = {
    beam: '<path d="M2 14h28M5 14v6M12 14v6M19 14v6M26 14v6"/>',
    arch: '<path d="M2 16h28M4 16Q16 2 28 16"/><path d="M10 16V9M16 16V7M22 16V9"/>',
    cable: '<path d="M2 18h28M16 18V3"/><path d="M16 4L5 18M16 4l-6 14M16 4l11 14M16 4l6 14"/>',
    susp: '<path d="M2 18h28M8 18V4M24 18V4"/><path d="M1 12Q8 4 8 4Q16 15 24 4Q24 4 31 12"/><path d="M12 18v-6M16 18v-5M20 18v-6"/>'
  };
  B.svg = () => {   // side elevation (dusk), type-specific, animated traffic
    const s = st(), g = B.geom(s), bt = s.bt, lanes = s.lanes || 4, L = g ? g.L : 600, reduce = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const X0 = 18, X1 = 342, Y = 96, nP = Math.max(2, Math.min(10, Math.round(L / TYPES[bt].span)));
    let st1 = '', st2 = '';
    for (let i = 0; i <= nP; i++) { const x = X0 + (X1 - X0) * i / nP; st1 += `<rect x="${(x - 2.5).toFixed(1)}" y="${Y + 4}" width="5" height="${132 - Y}" fill="url(#bPier)"/>`; }
    if (bt === 'cable') {
      const fs = L > 500 ? [1 / 3, 2 / 3] : [0.5]; for (const f of fs) { const x = X0 + (X1 - X0) * f, top = 26; st2 += `<path d="M${x - 4} ${Y} L${x - 1.6} ${top} L${x + 1.6} ${top} L${x + 4} ${Y}Z" fill="#e11d48"/>`; for (let k = 1; k <= 6; k++) for (const d of [1, -1]) { const tx = x + d * k * (fs.length > 1 ? 15 : 24); if (tx < X0 || tx > X1) continue; st2 += `<line x1="${x}" y1="${top + 4 + k * 3}" x2="${tx}" y2="${Y}" stroke="#fda4af" stroke-width=".7" opacity=".85"/>`; } }
    } else if (bt === 'susp') {
      const x1 = X0 + (X1 - X0) * 0.18, x2 = X0 + (X1 - X0) * 0.82, top = 22;
      st2 += `<rect x="${x1 - 3}" y="${top}" width="6" height="${Y - top}" fill="#ef4444"/><rect x="${x2 - 3}" y="${top}" width="6" height="${Y - top}" fill="#ef4444"/>`;
      st2 += `<path d="M${X0} ${Y - 4} Q${(X0 + x1) / 2} ${(Y + top) / 2 - 6} ${x1} ${top + 2} Q${(x1 + x2) / 2} ${Y + 30} ${x2} ${top + 2} Q${(x2 + X1) / 2} ${(Y + top) / 2 - 6} ${X1} ${Y - 4}" fill="none" stroke="#fecaca" stroke-width="1.4"/>`;
      for (let i = 1; i < 22; i++) { const x = x1 + (x2 - x1) * i / 22, tt = i / 22, yy = (1 - tt) * (1 - tt) * (top + 2) + 2 * (1 - tt) * tt * (Y + 30) + tt * tt * (top + 2); st2 += `<line x1="${x.toFixed(1)}" y1="${yy.toFixed(1)}" x2="${x.toFixed(1)}" y2="${Y}" stroke="#fca5a5" stroke-width=".6" opacity=".8"/>`; }
    } else if (bt === 'arch') {
      const nA = Math.max(1, Math.min(4, Math.round(L / 260))); for (let j = 0; j < nA; j++) { const a = X0 + (X1 - X0) * j / nA, b = X0 + (X1 - X0) * (j + 1) / nA, top = Y - Math.min(60, 150 / nA); st2 += `<path d="M${a} ${Y} Q${(a + b) / 2} ${2 * top - Y} ${b} ${Y}" fill="none" stroke="#f59e0b" stroke-width="3"/>`; for (let i = 1; i < 10; i++) { const tt = i / 10, x = a + (b - a) * tt, yy = Y + (top - Y) * 4 * tt * (1 - tt) * 1; st2 += `<line x1="${x.toFixed(1)}" y1="${yy.toFixed(1)}" x2="${x.toFixed(1)}" y2="${Y}" stroke="#fcd34d" stroke-width=".7"/>`; } }
    }
    let cars = '';
    const n = Math.min(12, lanes * 2);
    for (let i = 0; i < n; i++) {
      const dir = i % 2 ? -1 : 1, y = dir > 0 ? Y - 3.2 : Y - 1.2, dur = (5 + (i * 1.7) % 4).toFixed(1), beg = (-(i * 1.3) % 6).toFixed(1);
      const car = `<g><rect x="-5" y="${y - 1.6}" width="10" height="3.2" rx="1.2" fill="${dir > 0 ? '#e2e8f0' : '#fbbf24'}"/><rect x="${dir > 0 ? 3.6 : -5.4}" y="${y - 0.8}" width="1.8" height="1.6" fill="${dir > 0 ? '#fef08a' : '#f97316'}"/><line x1="${dir > 0 ? -5 : 5}" y1="${y}" x2="${dir > 0 ? -22 : 22}" y2="${y}" stroke="${dir > 0 ? '#fde68a' : '#fb923c'}" stroke-width="1.2" opacity=".55"/>`;
      cars += reduce ? car.replace('<g>', `<g transform="translate(${X0 + (X1 - X0) * ((i * 0.37) % 1)} 0)">`) + '</g>'
        : car + `<animateTransform attributeName="transform" type="translate" from="${dir > 0 ? X0 - 10 : X1 + 10} 0" to="${dir > 0 ? X1 + 10 : X0 - 10} 0" dur="${dur}s" begin="${beg}s" repeatCount="indefinite"/></g>`;
    }
    const sky = [[300, 40], [70, 24], [210, 18], [140, 30], [30, 12], [255, 10], [330, 22]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r=".8" fill="#e0f2fe" opacity=".7"/>`).join('');
    const city = [[0, 74, 16], [18, 66, 12], [32, 80, 20], [54, 60, 10], [66, 72, 18], [250, 70, 14], [266, 58, 10], [278, 76, 22], [302, 64, 12], [316, 72, 20], [338, 62, 22]].map(([x, y, w]) => `<rect x="${x}" y="${y}" width="${w}" height="${110 - y}" fill="#0f1b33"/>${Array.from({ length: 3 }, (_, k) => `<rect x="${x + 3 + k * 4}" y="${y + 6}" width="1.4" height="1.6" fill="#fbbf24" opacity=".6"/>`).join('')}`).join('');
    const water = reduce ? '' : `<animate attributeName="x" from="-40" to="0" dur="4s" repeatCount="indefinite"/>`;
    return `<svg class="xt-bsvg" viewBox="0 0 360 150" role="img" aria-label="${esc(tr('diag'))}: ${esc(tr('bt_' + bt))}, ${esc(Q.m(L))}">
      <defs><linearGradient id="bSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#071226"/><stop offset=".62" stop-color="#1e3a5f"/><stop offset="1" stop-color="#f59e0b" stop-opacity=".55"/></linearGradient>
      <linearGradient id="bWater" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b3a5c"/><stop offset="1" stop-color="#04182b"/></linearGradient>
      <linearGradient id="bPier" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#334155"/><stop offset="1" stop-color="#64748b"/></linearGradient>
      <pattern id="bRip" width="40" height="8" patternUnits="userSpaceOnUse"><path d="M0 4 Q10 1 20 4 T40 4" fill="none" stroke="#38bdf8" stroke-width=".6" opacity=".35"/></pattern></defs>
      <rect width="360" height="110" fill="url(#bSky)"/>${sky}${city}
      <rect y="108" width="360" height="42" fill="url(#bWater)"/><rect x="-40" y="110" width="440" height="40" fill="url(#bRip)">${water}</rect>
      ${st1}${st2}<rect x="${X0 - 6}" y="${Y}" width="${X1 - X0 + 12}" height="5" rx="1" fill="#cbd5e1"/><rect x="${X0 - 6}" y="${Y + 5}" width="${X1 - X0 + 12}" height="1.4" fill="#22d3ee" opacity=".8"/>
      ${cars}
      <text x="${(X0 + X1) / 2}" y="${Y + 20}" text-anchor="middle" class="xt-bsvg-l">${esc(Q.m(L))} · ${lanes} ${esc(tr('lanesU'))}</text></svg>`;
  };

  const condName = () => tr(Q.S.trafficMode === 'offpeak' ? 'offpeak' : Q.S.trafficMode === 'evening' ? 'evening' : 'morning');
  B.status = () => {
    const s = st(), g = B.geom(s), c = B.check(g);
    if ((!s.a && !s.b) || !Q.D) return '';
    const net = B.net(), gap = g ? [R.snap(net, g.a), R.snap(net, g.b)] : null;
    let h = `<div class="xt-msg ${c.ok ? (c.warn ? 'warn' : 'ok') : 'bad'}">${esc(tr(c.ok ? (c.warn || 'ok') : c.k))}</div>`;
    if (c.ok && gap && gap.some((x) => x.node < 0 || x.dist > 1500)) h += `<div class="xt-msg warn">${esc(tr('far', { x: Q.m(Math.max(...gap.map((x) => x.dist))) }))}</div>`;
    return h;
  };

  Q.views.bridge = {
    sub: null,
    form: () => {
      const s = st(), g = B.geom(s);
      const lens = g ? Math.round(g.d) : 600;
      return `<div class="xt">
        <section class="xt-hero"><div class="xt-hero-t"><span class="xt-eye">${esc(tr('hero'))}</span><p>${esc(tr('sub'))}</p></div><div class="xt-tags">${K.tag('sim', tr('sim'))}${K.tag(Q.D && Q.D.mode === 'osm' ? 'ver' : 'demo', Q.D && Q.D.mode === 'osm' ? tr('osm') : tr('demo'))}</div></section>
        <div class="xt-diag" id="brDiag">${B.svg()}</div>
        <section class="xt-card"><h4>${esc(tr('step1'))}</h4><p class="xt-sm">${esc(tr('heroD'))}</p>
          <div class="xt-ab">
            <button class="xt-pt a${B.picking === 'a' ? ' on' : ''}" id="brA"><i>A</i><span><b>${esc(tr('a'))}</b><small>${s.a ? s.a.map((v) => v.toFixed(4)).join(', ') : esc(B.picking === 'a' ? tr('picking') : tr('notSet'))}</small></span></button>
            <button class="xt-pt b${B.picking === 'b' ? ' on' : ''}" id="brB"><i>B</i><span><b>${esc(tr('b'))}</b><small>${s.b ? s.b.map((v) => v.toFixed(4)).join(', ') : esc(B.picking === 'b' ? tr('picking') : tr('notSet'))}</small></span></button>
          </div>
          <div class="xt-row"><button class="xt-btn ghost" id="brPick">${esc(tr('pick'))}</button><button class="xt-btn ghost" id="brSug">${esc(tr('demoSite'))}</button></div>
          <div id="brStat">${B.status()}</div></section>
        <section class="xt-card"><h4>${esc(tr('step2'))}</h4>
          ${K.slider('brLen', tr('len'), g ? Math.round(g.L) : lens, 60, Math.max(3000, lens + 400), 10, Q.m(g ? g.L : lens), g ? tr('autoLen', { x: Q.m(g.d) }) : '')}
          ${K.slider('brW', tr('width'), g ? +g.w.toFixed(1) : B.widthFor(s.lanes), minW(s.lanes), 44, 0.5, Q.n(g ? g.w : B.widthFor(s.lanes), 1) + ' ' + Q.t('m'))}
          <div class="xt-fld"><span>${esc(tr('lanes'))}</span><div class="xt-seg" id="brLanes">${[2, 4, 6, 8].map((n) => `<button data-l="${n}" class="${s.lanes === n ? 'on' : ''}" aria-pressed="${s.lanes === n}">${n}</button>`).join('')}</div></div>
          ${K.slider('brCap', tr('capLane'), s.capLane, 600, 1200, 50, Q.n(s.capLane) + ' ' + tr('vehH'))}
          <div class="xt-fld"><span>${esc(tr('type'))}</span><div class="xt-types" id="brType">${Object.keys(TYPES).map((k) => `<button data-t="${k}" class="${s.bt === k ? 'on' : ''}" aria-pressed="${s.bt === k}"><svg viewBox="0 0 32 22" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">${typeIcon[k]}</svg><b>${esc(tr('bt_' + k))}</b><small>${esc(tr('btd_' + k))}</small><em>×${TYPES[k].f.toFixed(2)}</em></button>`).join('')}</div></div>
          ${K.toggle('brVeh', tr('vehOn'), s.veh)}
          <div class="xt-acts">
            <button class="xt-btn pri" id="brBuild">${esc(tr(s.edit ? 'save' : 'build'))}</button>
            ${s.edit ? `<button class="xt-btn" id="brCancel">${esc(tr('cancel'))}</button>` : ''}
            <button class="xt-btn" id="brReset">${esc(tr('reset'))}</button>
          </div>
        </section>
        <section class="xt-card"><h4>${esc(tr('built'))}</h4><div id="brList"></div></section>
      </div>`;
    },
    bind: (el) => {
      const s = st();
      const redrawForm = () => Q.refreshView(true);
      $('#brA', el).onclick = () => { B.picking = 'a'; Q.notify(tr('nPickA'), 'info'); redrawForm(); };
      $('#brB', el).onclick = () => { B.picking = 'b'; Q.notify(tr('nPickB'), 'info'); redrawForm(); };
      $('#brPick', el).onclick = () => { s.a = null; s.b = null; s.len = 0; B.picking = 'a'; B.res = null; Q.notify(tr('nPickA'), 'info'); Q.save(); redrawForm(); B.draw(); };
      $('#brSug', el).onclick = () => {
        const x = B.suggest(); if (!x) { Q.notify(tr('nNoSite'), 'warn'); return; }
        s.a = K.ll(x.a); s.b = K.ll(x.b); s.len = 0; B.picking = null; Q.save(); B.fit(); redrawForm(); Q.changed();
      };
      const live = (fn) => (ev) => { fn(+ev.target.value); K.sliderFill(ev.target); B.preview(); };
      $('#brLen', el).oninput = live((v) => { s.len = v; $('#brLenO', el).textContent = Q.m(v); });
      $('#brW', el).oninput = live((v) => { s.w = v; $('#brWO', el).textContent = Q.n(v, 1) + ' ' + Q.t('m'); });
      $('#brCap', el).oninput = live((v) => { s.capLane = v; $('#brCapO', el).textContent = Q.n(v) + ' ' + tr('vehH'); });
      for (const id of ['brLen', 'brW', 'brCap']) $('#' + id, el).onchange = () => { Q.save(); Q.changed(); };
      $$('#brLanes button', el).forEach((b) => b.onclick = () => { s.lanes = +b.dataset.l; s.w = 0; Q.save(); redrawForm(); Q.changed(); });
      $$('#brType button', el).forEach((b) => b.onclick = () => { s.bt = b.dataset.t; Q.save(); redrawForm(); Q.changed(); });
      $('#brVeh', el).onchange = (ev) => { s.veh = ev.target.checked; Q.save(); B.anim(); };
      $('#brBuild', el).onclick = B.build;
      const c = $('#brCancel', el); if (c) c.onclick = () => { Object.assign(s, DEF, { veh: s.veh }); B.res = null; Q.save(); redrawForm(); Q.changed(); };
      $('#brReset', el).onclick = () => { Object.assign(s, DEF, { veh: s.veh }); B.picking = null; B.res = null; Q.save(); redrawForm(); Q.changed(); };
      B.draw(); B.anim();
    },
    results: () => {
      const s = st(); let res = null;
      if (s.a && s.b && !B.picking) res = B.analyse(s.edit && !B.dirty ? s.edit : null) || (s.edit ? B.analyse(s.edit) : null);
      else if (!s.a && !s.b && built().length) { const last = built()[built().length - 1]; res = B.analyse(last.id); }
      B.res = res; setTimeout(B.draw, 0);
      const list = built();
      const lh = list.length ? list.map((p) => `<div class="xt-item${s.edit === p.id ? ' on' : ''}"><span class="xt-dot" style="background:${TYPES[p.bt] ? TYPES[p.bt].col : '#94a3b8'}"></span><span class="xt-item-t"><b>${esc(p.name || tr('name'))}</b><small>${esc(tr('bt_' + (TYPES[p.bt] ? p.bt : 'beam')))} · ${esc(Q.m(+p.l))} · ${esc(Q.kzt(E.derive(p, E.mergeA(Q.S.assumptions), Q.S.unitCosts).capex))}</small></span><button class="xt-btn sm" data-ed="${p.id}">${esc(tr('edit'))}</button><button class="xt-btn sm dng" data-del="${p.id}">${esc(tr('del'))}</button></div>`).join('') : `<p class="xt-sm">${esc(tr('none'))}</p>`;
      setTimeout(() => { const h = $('#brList'); if (h) { h.innerHTML = lh; $$('[data-ed]', h).forEach((b) => b.onclick = () => B.edit(b.dataset.ed)); $$('[data-del]', h).forEach((b) => b.onclick = () => B.del(b.dataset.del)); } const st2 = $('#brStat'); if (st2) st2.innerHTML = B.status(); }, 0);
      if (!res) return '';
      const sv = res.saved, cong = res.congRed, seg = res.seg, load = seg ? seg.load : 0, cap = res.p.capacity || (seg ? seg.cap : 0);
      const tone = (x) => x > 0.5 ? 'good' : x < -0.5 ? 'bad' : '';
      const bars = H24.map((v, h) => ({ a: load / PEAK * v / 100, t: h + ':00 — ' + Q.n(load / PEAK * v / 100) + ' ' + tr('vehH'), hi: h === (Q.S.trafficMode === 'evening' ? 17 : 8) }));
      return `<div class="xt">
        <section class="xt-card xt-res"><h4>${esc(tr('step3'))} ${K.tag('sim', tr('sim'))}</h4><p class="xt-sm">${esc(s.edit || !s.a ? (res.p.name || tr('name')) : tr('draft'))} · ${esc(tr('cond', { m: condName() }))}</p>
          <div class="xt-stats">
            ${K.stat(tr('tBefore'), res.tBefore !== null ? K.min(res.tBefore) + ' <em>' + esc(tr('min')) + '</em>' : '—', res.tBefore !== null ? Q.m(res.to.fast.len) : esc(tr('noRoute')), 'warm')}
            ${K.stat(tr('tAfter'), res.tAfter !== null ? K.min(res.tAfter) + ' <em>' + esc(tr('min')) + '</em>' : '—', res.tAfter !== null ? Q.m(res.tw.fast.len) + (res.usesBridge ? ' · ' + esc(tr('viaB')) : '') : '', 'cool')}
            ${K.stat(tr('tSaved'), sv !== null ? K.min(Math.max(0, sv)) + ' <em>' + esc(tr('min')) + '</em>' : '—', sv !== null && res.tBefore ? (sv > 0 ? '−' : '') + Q.pct(Math.max(0, sv) / res.tBefore, 0) : esc(tr('noRoute')), sv !== null ? tone(sv / 60) : 'good')}
            ${K.stat(tr('cong'), Q.pct(cong, 1), tr('nearB').split(',')[0] + ': ' + Q.n(res.nb0.vc, 2) + ' → ' + Q.n(res.nb1.vc, 2), tone(cong * 100))}
            ${K.stat(tr('cost'), Q.kzt(res.p.budget || E.derive(res.p, E.mergeA(Q.S.assumptions), Q.S.unitCosts).capex), esc(tr('est')))}
            ${K.stat(tr('lenT'), Q.m(+res.p.l || res.g.L), Q.n(+res.p.w || 0, 1) + ' ' + Q.t('m'))}
            ${K.stat(tr('capT'), Q.n(cap) + ' <em>' + esc(tr('vehH')) + '</em>', (res.p.lanes || '') + ' ' + esc(tr('lanesU')))}
            ${K.stat(tr('load'), Q.n(load) + ' <em>' + esc(tr('vehH')) + '</em>', 'V/C ' + Q.n(seg ? seg.vc : 0, 2))}
          </div>
          ${res.tw.ok && !res.usesBridge ? `<div class="xt-msg warn">${esc(tr('notUsed'))}</div>` : ''}
          <div class="xt-kv"><span>${esc(tr('idx'))}</span><b>${Q.n(res.idx0, 3)} → ${Q.n(res.idx1, 3)}</b></div>
          <div class="xt-kv"><span>${esc(tr('daily'))}</span><b>≈ ${Q.n(load / PEAK)} ${esc(tr('vehD'))}</b></div>
          <p class="xt-sm">${esc(tr('trip'))}</p></section>
        <section class="xt-card"><h4>${esc(tr('hourly'))} ${K.tag('est', tr('est'))}</h4>${K.bars(bars, { label: tr('hourly'), ticks: [[0, '0'], [6, '6'], [12, '12'], [18, '18'], [23, '23']] })}<p class="xt-sm">${esc(tr('hourlyN'))}</p></section>
        <details class="xt-card"><summary>${esc(tr('method'))}</summary><p class="xt-sm">${esc(tr('methodT'))}</p></details></div>`;
    },
    onMapClick: (e) => {
      const s = st();
      if (B.picking) {
        s[B.picking] = e.lngLat.slice(); s.len = 0; B.dirty = true;
        B.picking = B.picking === 'a' && !s.b ? 'b' : null; if (B.picking === 'b') Q.notify(tr('nPickB'), 'info');
        Q.save(); Q.refreshView(true); Q.changed(); return true;
      }
      if (e.hit && e.hit.layer === 'proposals' && e.hit.props && e.hit.props.id) { const p = built().find((x) => x.id === e.hit.props.id); if (p) { B.edit(p.id); return true; } }
      return false;
    },
    leave: () => { B.picking = null; K.stop('bridge'); K.set('tool', []); }
  };

  B.preview = () => {   // cheap redraw while dragging a slider; the simulation runs on release
    const d = $('#brDiag'); if (d) d.innerHTML = B.svg(); B.draw();
  };
  B.fit = (p) => {
    let g = B.geom(); if (p) { const e = endsOf(p); g = { L: e.L, mid: e.c, rot: +p.rot || 0 }; } if (!g || !Q.map) return; const z = Math.max(13.4, Math.min(16, 15.6 - Math.log2(Math.max(150, g.L) / 400)));
    Q.map.flyTo({ center: Q.pad(K.ll(g.mid), z), zoom: z, pitch: 60, bearing: g.rot - 70, duration: 1400 });
  };
  B.build = () => {
    const s = st(), g = B.geom(s), c = B.check(g);
    if (!c.ok) { Q.notify(tr('invalid') + ': ' + tr(c.k), 'warn'); return; }
    const n = built().length + 1, base = asProposal(g, s);
    if (s.edit) {
      const id = s.edit; Q.commit((S) => { const p = S.proposals.find((x) => x.id === id); if (p) Object.assign(p, base, { id, name: p.name || base.name }); });
      Q.notify(tr('nSaved'), 'ok');
    } else {
      const name = (Q.S.lang === 'en' ? 'Bridge ' : Q.S.lang === 'ru' ? 'Мост ' : 'Көпір ') + n;
      K.showBuilt();
      const p = Q.addProposal('bridge', [base.lng, base.lat], Object.assign({}, base, { name })); s.edit = null;
      Q.notify(tr('nBuilt', { n: name }), 'ok'); s.lastId = p.id; setTimeout(() => B.fit(p), 50);
    }
    s.a = null; s.b = null; s.len = 0; s.edit = null; s.w = 0; B.dirty = false; B.picking = null; Q.save();
    Q.refreshView(true); Q.changed(); B.anim();
  };
  B.edit = (id) => {
    const p = built().find((x) => x.id === id); if (!p) return; const s = st(), e = endsOf(p);
    Object.assign(s, { a: K.ll(e.a), b: K.ll(e.b), len: 0, w: +p.w || 0, lanes: +p.lanes || Math.max(2, Math.round((+p.w || 18) / 4.5)), capLane: +p.capLane || 900, bt: TYPES[p.bt] ? p.bt : 'beam', edit: id });
    B.dirty = false; B.picking = null; Q.S.selId = id; Q.save(); Q.refreshView(true); Q.changed(); B.fit();
  };
  B.del = (id) => {
    const p = built().find((x) => x.id === id); if (!p) return;
    Q.confirm(tr('confirmDel', { n: p.name || tr('name') }), () => {
      Q.commit((S) => { S.proposals = S.proposals.filter((x) => x.id !== id); if (S.selId === id) S.selId = null; });
      const s = st(); if (s.edit === id) Object.assign(s, DEF, { veh: s.veh }); Q.notify(tr('nDel'), 'ok'); Q.refreshView(true); B.anim();
    });
  };
  // keep slider/param edits on an existing bridge marked as "dirty" so the results compare the draft
  const markDirty = (ev) => { if (ev.target && /^br(Len|W|Cap)$/.test(ev.target.id)) B.dirty = true; };
  document.addEventListener('input', markDirty, true);
  document.addEventListener('click', (ev) => { const b = ev.target.closest && ev.target.closest('#brLanes button, #brType button'); if (b) B.dirty = true; }, true);
})(window);
