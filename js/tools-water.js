/* Digi Qala — «Су AI · Су шығыны»: synthetic water network on the district streets, pipe failure simulator,
 * city consumption calculator with heatmap, and smart irrigation for parks from «Саябақ жобалау».
 * Network and failures are a DEMONSTRATION (js/tools-utility.js); building footprints come from OSM on the live map. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK, U = Q.U, esc = Q.esc, $ = Q.$, $$ = Q.$$;
  const DICT = {
    kk: {
      title: 'Су AI', hero: 'Су желісінің цифрлық егізі', sub: 'Жерасты су желісі, құбыр апаты, қала бойынша тұтыну және саябақтарды ақылды суару',
      t_net: 'Желі', t_use: 'Тұтыну', t_irr: 'Суару', t_link: 'Байланыс',
      demoNet: 'Демо желі (синтетикалық)', osmB: 'OSM ғимараттары', demoB: 'Демо ғимараттар', est: 'Бағалау', sim: 'Симуляция',
      vCity: 'Қала көрінісі', vUnder: 'Жерасты желісі', loading: 'Аудан деректері жүктелуде…', noData: 'Аудан деректері жоқ',
      dur: 'Апат ұзақтығы', leak: 'Су ағу жылдамдығы', nb: 'Қосылған ғимараттар', lpcd: 'Бір тұрғынның тәуліктік тұтынуы', h: 'сағ', ls: 'л/с', lpd: 'л/адам/тәу',
      pick: 'Картадан құбыр таңдау', picking: 'Картада құбырды басыңыз…', selPipe: 'Таңдалған құбыр: {n} · Ø{d} мм · {l}', noPipe: 'Құбыр таңдалмаған — автоматты түрде магистраль таңдалады',
      fail: 'Құбыр апатын модельдеу', fix: 'Құбырды жөндеу', failed: 'Апат белсенді', ok: 'Желі қалыпты жұмыс істейді',
      lostM3: 'Жоғалған су', lostL: 'литрмен', affB: 'Зардап шеккен ғимараттар', affR: 'Зардап шеккен тұрғындар', loss: 'Қаржылық шығын', avail: 'Сумен қамту',
      netStats: 'Желі көрсеткіштері', pipesKm: 'Құбыр ұзындығы', demand: 'Тәуліктік сұраныс', pumpT: 'Сорғы станциясы', towerT: 'Су мұнарасы', storage: 'қор {v} м³ · {h} сағатқа жетеді', served: 'қамтиды: {n} ғимарат',
      lossNote: 'Шығын = жоғалған су × 85 ₸/м³ (өндіріс құны) + жеткізілмеген су × тариф + жөндеу (0,35 млн ₸ + Ø × 3 000 ₸)',
      pop: 'Тұрғындар саны', save: 'Су үнемдеу деңгейі', season: 'Маусым', s_winter: 'Қыс ×0,85', s_spring: 'Көктем ×1,0', s_summer: 'Жаз ×1,3', s_autumn: 'Күз ×1,0',
      growth: 'Халық өсімі', years: 'Болжам мерзімі', yr: 'жыл', tariff: 'Су тарифі', perYr: '%/жыл',
      daily: 'Тәуліктік тұтыну', monthly: 'Айлық', annual: 'Жылдық', saved: 'Үнемделген су', savedMoney: 'Қаржылық үнем', future: '{y} жылдан кейінгі сұраныс',
      formula: 'Тәуліктік тұтыну (м³) = тұрғындар × бір адамның тұтынуы × (1 − үнем) × маусым коэффициенті ÷ 1000',
      chartM: 'Айлар бойынша тұтыну (мың м³)', base: 'үнемсіз', withS: 'үнеммен', heat: 'Тұтыну жылу картасы', capNow: 'Қазіргі су беру қуаты (модель): {x} м³/тәу',
      irrSub: 'Саябақтарды суару «Саябақ жобалау» құралымен байланысты: саябақ жасалса немесе өзгертілсе — сұраныс өздігінен жаңарады', parks: 'Саябақтар', draft: 'жоба (салынбаған)', noParks: 'Әзірге саябақ жоқ — «Саябақ жобалау» құралында жасаңыз', toPark: 'Саябақ жобалауға өту',
      method: 'Суару әдісі', m_spr: 'Дәстүрлі (жаңбырлатқыш)', m_drip: 'Тамшылатып суару', perTree: 'Бір ағаштың қажеттілігі', ha: 'га', trees: 'ағаш',
      conv: 'Дәстүрлі', drip: 'Тамшылатып', irrD: 'Тәуліктік су', irrM: 'Айлық су', irrSave: 'Тамшылатудың үнемі', irrNote: 'Қажеттілік (100% тиімділікте): көгал 2,6 л/м²/тәу, ағаш — таңдалған мән; маусым коэффициенті: көктем 0,7, жаз 1,0, күз 0,5, қыс 0. Тиімділік: жаңбырлатқыш 65%, тамшылату 90%. Берілетін су = қажеттілік ÷ тиімділік.',
      diag: 'Су желісінің сызбасы', river: 'Сырдария', zone: '{n}-аймақ', bld: 'ғимарат',
      nFail: 'Құбыр апаты: {n} ғимарат сусыз', nFix: 'Құбыр жөнделді — желі қалпына келді', nPick: 'Картада құбырды басыңыз', nPicked: 'Құбыр таңдалды'
    },
    ru: {
      title: 'Вода AI', hero: 'Цифровой двойник водопровода', sub: 'Подземная водопроводная сеть, авария трубы, городское водопотребление и умный полив парков',
      t_net: 'Сеть', t_use: 'Потребление', t_irr: 'Полив', t_link: 'Связь',
      demoNet: 'Демо-сеть (синтетическая)', osmB: 'Здания OSM', demoB: 'Демо-здания', est: 'Оценка', sim: 'Симуляция',
      vCity: 'Вид города', vUnder: 'Подземная сеть', loading: 'Загрузка данных района…', noData: 'Нет данных района',
      dur: 'Длительность аварии', leak: 'Скорость утечки', nb: 'Подключённые здания', lpcd: 'Суточное потребление на жителя', h: 'ч', ls: 'л/с', lpd: 'л/чел/сут',
      pick: 'Выбрать трубу на карте', picking: 'Нажмите на трубу на карте…', selPipe: 'Выбрана труба: {n} · Ø{d} мм · {l}', noPipe: 'Труба не выбрана — будет выбрана магистраль',
      fail: 'Смоделировать аварию трубы', fix: 'Отремонтировать трубу', failed: 'Авария активна', ok: 'Сеть работает нормально',
      lostM3: 'Потеряно воды', lostL: 'в литрах', affB: 'Затронуто зданий', affR: 'Затронуто жителей', loss: 'Финансовые потери', avail: 'Обеспеченность водой',
      netStats: 'Показатели сети', pipesKm: 'Длина труб', demand: 'Суточный спрос', pumpT: 'Насосная станция', towerT: 'Водонапорная башня', storage: 'запас {v} м³ · хватит на {h} ч', served: 'снабжает: {n} зданий',
      lossNote: 'Потери = потерянная вода × 85 ₸/м³ (себестоимость) + недопоставленная вода × тариф + ремонт (0,35 млн ₸ + Ø × 3 000 ₸)',
      pop: 'Население', save: 'Уровень экономии воды', season: 'Сезон', s_winter: 'Зима ×0,85', s_spring: 'Весна ×1,0', s_summer: 'Лето ×1,3', s_autumn: 'Осень ×1,0',
      growth: 'Рост населения', years: 'Горизонт прогноза', yr: 'лет', tariff: 'Тариф на воду', perYr: '%/год',
      daily: 'Суточное потребление', monthly: 'В месяц', annual: 'В год', saved: 'Сэкономлено воды', savedMoney: 'Финансовая экономия', future: 'Спрос через {y} лет',
      formula: 'Суточное потребление (м³) = население × потребление на человека × (1 − экономия) × сезонный коэффициент ÷ 1000',
      chartM: 'Потребление по месяцам (тыс. м³)', base: 'без экономии', withS: 'с экономией', heat: 'Тепловая карта потребления', capNow: 'Текущая мощность водоснабжения (модель): {x} м³/сут',
      irrSub: 'Полив парков связан с инструментом «Проект парка»: при создании или изменении парка спрос обновляется автоматически', parks: 'Парки', draft: 'проект (не построен)', noParks: 'Парков пока нет — создайте в «Проект парка»', toPark: 'Перейти к проекту парка',
      method: 'Способ полива', m_spr: 'Обычный (дождевание)', m_drip: 'Капельный полив', perTree: 'Потребность одного дерева', ha: 'га', trees: 'деревьев',
      conv: 'Обычный', drip: 'Капельный', irrD: 'Вода в сутки', irrM: 'Вода в месяц', irrSave: 'Экономия капельного', irrNote: 'Потребность (при 100% эффективности): газон 2,6 л/м²/сут, дерево — выбранное значение; сезонный коэффициент: весна 0,7, лето 1,0, осень 0,5, зима 0. Эффективность: дождевание 65%, капельный 90%. Подаваемая вода = потребность ÷ эффективность.',
      diag: 'Схема водопроводной сети', river: 'Сырдарья', zone: 'зона {n}', bld: 'зд.',
      nFail: 'Авария трубы: {n} зданий без воды', nFix: 'Труба отремонтирована — сеть восстановлена', nPick: 'Нажмите на трубу на карте', nPicked: 'Труба выбрана'
    },
    en: {
      title: 'Water AI', hero: 'Water network digital twin', sub: 'Underground water network, pipe failure, city water consumption and smart park irrigation',
      t_net: 'Network', t_use: 'Consumption', t_irr: 'Irrigation', t_link: 'Link',
      demoNet: 'Demo network (synthetic)', osmB: 'OSM buildings', demoB: 'Demo buildings', est: 'Estimate', sim: 'Simulation',
      vCity: 'City view', vUnder: 'Underground network', loading: 'Loading district data…', noData: 'No district data',
      dur: 'Failure duration', leak: 'Leak rate', nb: 'Connected buildings', lpcd: 'Daily use per resident', h: 'h', ls: 'L/s', lpd: 'L/person/day',
      pick: 'Pick a pipe on the map', picking: 'Click a pipe on the map…', selPipe: 'Selected pipe: {n} · Ø{d} mm · {l}', noPipe: 'No pipe selected — a main will be chosen',
      fail: 'Simulate pipe failure', fix: 'Repair pipe', failed: 'Failure active', ok: 'Network operating normally',
      lostM3: 'Water lost', lostL: 'in litres', affB: 'Buildings affected', affR: 'Residents affected', loss: 'Financial loss', avail: 'Water supply availability',
      netStats: 'Network figures', pipesKm: 'Pipe length', demand: 'Daily demand', pumpT: 'Pump station', towerT: 'Water tower', storage: 'storage {v} m³ · lasts {h} h', served: 'serves {n} buildings',
      lossNote: 'Loss = water lost × 85 ₸/m³ (production cost) + undelivered water × tariff + repair (0.35 M ₸ + Ø × 3,000 ₸)',
      pop: 'Population', save: 'Water-saving level', season: 'Season', s_winter: 'Winter ×0.85', s_spring: 'Spring ×1.0', s_summer: 'Summer ×1.3', s_autumn: 'Autumn ×1.0',
      growth: 'Population growth', years: 'Forecast horizon', yr: 'yrs', tariff: 'Water tariff', perYr: '%/yr',
      daily: 'Daily consumption', monthly: 'Monthly', annual: 'Annual', saved: 'Water saved', savedMoney: 'Financial savings', future: 'Demand in {y} years',
      formula: 'Daily consumption (m³) = population × use per person × (1 − saving) × seasonal factor ÷ 1000',
      chartM: 'Consumption by month (thousand m³)', base: 'no saving', withS: 'with saving', heat: 'Consumption heatmap', capNow: 'Current supply capacity (model): {x} m³/day',
      irrSub: 'Park irrigation is linked to the «Park designer»: creating or editing a park updates the demand automatically', parks: 'Parks', draft: 'draft (not built)', noParks: 'No parks yet — create one in the Park designer', toPark: 'Open the Park designer',
      method: 'Irrigation method', m_spr: 'Conventional (sprinkler)', m_drip: 'Drip irrigation', perTree: 'Need per tree', ha: 'ha', trees: 'trees',
      conv: 'Conventional', drip: 'Drip', irrD: 'Water per day', irrM: 'Water per month', irrSave: 'Drip saving', irrNote: 'Need (at 100% efficiency): lawn 2.6 L/m²/day, tree — selected value; seasonal factor: spring 0.7, summer 1.0, autumn 0.5, winter 0. Efficiency: sprinkler 65%, drip 90%. Water applied = need ÷ efficiency.',
      diag: 'Water network diagram', river: 'Syr Darya', zone: 'zone {n}', bld: 'bldg',
      nFail: 'Pipe failure: {n} buildings without water', nFix: 'Pipe repaired — network restored', nPick: 'Click a pipe on the map', nPicked: 'Pipe selected'
    }
  };
  const tr = K.tr(DICT);
  const SEASON = { winter: 0.85, spring: 1.0, summer: 1.3, autumn: 1.0 };
  const MONTH = [0.85, 0.85, 0.95, 1.0, 1.15, 1.3, 1.4, 1.35, 1.1, 0.95, 0.88, 0.85];   // demo seasonal profile used for the monthly chart
  const IRR_SEASON = { spring: 0.7, summer: 1.0, autumn: 0.5, winter: 0 };
  const EFF = { spr: 0.65, drip: 0.9 };
  const PROD = 85;   // ₸/m³ production cost of lost water (estimate)
  const W = Q.WT = { tab: 'net', picking: false };
  const st = () => U.st().water;

  /* ---------- failure statistics (deterministic) ---------- */
  W.autoPipe = () => {   // a mid-level main: the link whose subtree carries closest to a third of the demand
    const w = U.water(Math.min(st().nb || U.d.blds.length, U.d.blds.length), st().lpcd); let best = null, bd = Infinity;
    for (const l of w.t.links.values()) { const d = Math.abs(l.load - w.demand / 3); if (d < bd) { bd = d; best = l; } }
    return best ? best.child : null;
  };
  W.stats = () => {
    const s = st(), WS = U.waterState(); if (!WS) return null;
    const w = WS.w, l = s.pipe != null ? w.t.links.get(s.pipe) : null, fail = s.failOn && !!l;
    const lostM3 = fail ? s.leak * s.hours * 3.6 : 0;
    const affPop = WS.affB.reduce((t, b) => t + b.pop, 0), affDem = WS.affB.reduce((t, b) => t + b.m3, 0);
    const hrs = WS.cause === 'pipe' ? s.hours : WS.cause === 'power' ? Math.max(0, WS.outH - WS.towerH) : 0;
    const undel = affDem * hrs / 24;
    const money = lostM3 * PROD + undel * s.tariff + (fail ? 350000 + l.dia * 3000 : 0);
    let km = 0; for (const x of w.t.links.values()) km += x.len;
    return { WS, w, l, fail, lostM3, affPop, affDem, undel, money, avail: w.demand ? 1 - affDem / w.demand : 1, km: km / 1000 };
  };

  /* ---------- map ---------- */
  const flowDots = (w, sec, failedSet) => {
    const out = [], links = [...w.t.links.values()]; const step = Math.max(1, Math.floor(links.length / 160));
    for (let i = 0; i < links.length; i += step) {
      const l = links[i]; const a = U.d.g.nodes[l.parent].xy, b = U.d.g.nodes[l.child].xy, dead = failedSet.has(l.child);
      if (dead) continue;
      const v = 0.25 + Math.min(1, l.load / 900) * 0.6, f = (sec * v * 60 / Math.max(30, l.len) + i * 0.173) % 1;
      out.push(K.pt([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], { color: '#a5f3fc', r: 2.4 + Math.min(2, l.dia / 150), stroke: 'rgba(34,211,238,0.35)', sw: 3, z: st().under ? 0 : 0.5 }));
    }
    return out;
  };
  W.draw = () => {
    if (Q.S.view !== 'water' || !U.d) return;
    const s = st(), S = W.stats(), d = U.d, g = d.g, f = [], under = !!s.under, w = S.w, aff = S.WS.aff;
    // buildings: underground view shows ghost footprints, city view colours roofs by supply state
    for (const b of d.blds) {
      const con = w.conSet.has(b.key), bad = con && aff.has(b.node), col = !con ? '#334155' : bad ? '#ef4444' : under ? '#0c4a6e' : '#38bdf8';
      if (under) f.push(K.pg(b.ring.map(K.xy), { color: col, opacity: con ? 0.55 : 0.25, outline: bad ? '#fca5a5' : '#22d3ee' }));
      else if (con) f.push(K.pt(b.xy, { color: bad ? '#ef4444' : '#22c55e', r: 3.6, stroke: '#04121f', sw: 1, z: b.h + 1 }));
    }
    if (under) for (const b of w.con) f.push(K.ln([b.xy, g.nodes[b.node].xy], { color: aff.has(b.node) ? '#f87171' : '#0ea5e9', w: 0.8, opacity: 0.55 }));
    // affected area
    if (S.WS.affB.length > 2) { const hull = hullOf(S.WS.affB.map((b) => b.xy)); if (hull.length > 2) f.push(K.pg(hull, { color: '#ef4444', opacity: 0.16, outline: '#f87171' })); }
    // pipes
    for (const l of w.t.links.values()) {
      const a = g.nodes[l.parent].xy, b = g.nodes[l.child].xy, bad = aff.has(l.child), sel = s.pipe === l.child, wd = 1 + l.dia / 90;
      f.push(K.ln([a, b], { color: bad ? (sel && S.fail ? '#ef4444' : '#f87171') : l.root === 0 ? '#22d3ee' : '#38bdf8', w: under ? wd * 1.6 : wd, casing: under ? (bad ? 'rgba(239,68,68,0.3)' : 'rgba(34,211,238,0.28)') : undefined, opacity: under ? 1 : 0.85 }));
      if (sel) f.push(K.ln([a, b], { color: '#fde047', w: wd + 2.5, opacity: 0.55, dash: 1 }));
    }
    // pump and tower
    const pz = g.nodes[d.pump].xy, tz = g.nodes[d.tower].xy, pumpOff = S.WS.pumpOff;
    f.push(K.ext(K.sq(pz, 9), pumpOff ? '#64748b' : '#0284c7', 7), K.ext(K.sq([pz[0] + 4, pz[1] + 4], 3), '#e0f2fe', 10, 7));
    f.push(K.ext(K.circle(tz, 2.2, 10), '#94a3b8', 26), K.ext(K.circle(tz, 7.5, 16), S.WS.pumpDry ? '#475569' : '#0ea5e9', 34, 26));
    f.push(K.pt(pz, { r: 0, label: tr('pumpT') + (pumpOff ? ' ⚠' : ''), dy: 1, lc: pumpOff ? '#fca5a5' : '#a5f3fc', ts: 11, z: 12 }), K.pt(tz, { r: 0, label: tr('towerT'), dy: 1, lc: '#a5f3fc', ts: 11, z: 36 }));
    K.set('tool', f);
    // heatmap (consumption tab)
    K.set('uheat', W.tab === 'use' && s.heat ? heatFeats() : []);
    const failSet = S.fail ? aff : new Set();
    const leakAt = S.fail ? [(g.nodes[S.l.parent].xy[0] + g.nodes[S.l.child].xy[0]) / 2, (g.nodes[S.l.parent].xy[1] + g.nodes[S.l.child].xy[1]) / 2] : null;
    K.animate('water', (sec) => {
      const o = flowDots(w, sec, failSet);
      if (leakAt) for (let k = 0; k < 4; k++) { const ph = (sec * 0.7 + k / 4) % 1; o.push(K.pt(leakAt, { color: '#60a5fa', r: 4 + ph * 22, stroke: '#bfdbfe', sw: 1.2, opacity: 1 - ph, blur: 0.3 })); }
      if (leakAt) for (let k = 0; k < 10; k++) { const a = k / 10 * 6.283 + sec, rr = 4 + ((sec * 9 + k * 3) % 18); o.push(K.pt([leakAt[0] + Math.cos(a) * rr, leakAt[1] + Math.sin(a) * rr], { color: '#93c5fd', r: 1.8, sw: 0 })); }
      return o;
    });
  };
  const hullOf = (pts) => { const p = pts.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]); if (p.length < 3) return p; const cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); const lo = [], hi = []; for (const q of p) { while (lo.length >= 2 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); } for (let i = p.length - 1; i >= 0; i--) { const q = p[i]; while (hi.length >= 2 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); } hi.pop(); lo.pop(); const h = lo.concat(hi); const c = h.reduce((m, q) => [m[0] + q[0] / h.length, m[1] + q[1] / h.length], [0, 0]); return h.map((q) => { const dx = q[0] - c[0], dy = q[1] - c[1], L = Math.hypot(dx, dy) || 1; return [q[0] + dx / L * 25, q[1] + dy / L * 25]; }); };
  const heatFeats = () => {   // city homes (model) + district buildings, weight = use per point ÷ max
    const s = st(), k = s.lpcdCity * (1 - s.save / 100) * SEASON[s.season] / 180, pts = [];
    const homes = (Q.D && Q.D.homes) || []; const mx = Math.max(1, ...homes.map((h) => h.w));
    for (const h of homes) pts.push(K.pt(h.xy, { w: Math.min(1, Math.sqrt(h.w / mx) * k) }));
    if (U.d) { const mb = Math.max(1, ...U.d.blds.map((b) => b.pop)); for (const b of U.d.blds) if (b.pop > 0) pts.push(K.pt(b.xy, { w: Math.min(1, Math.sqrt(b.pop / mb) * 0.6 * k) })); }
    return pts;
  };

  /* ---------- panel pieces ---------- */
  const diagram = (S) => {   // schematic: river intake → pump → tower → zones (top branches), animated flow, failure in red
    const d = U.d, w = S.w, g = d.g, red = S.WS.aff, rd = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    // top-level branches from each source
    const tops = [...w.t.links.values()].filter((l) => l.parent === d.pump || l.parent === d.tower).sort((a, b) => b.load - a.load).slice(0, 6);
    const zoneN = (l) => { const sub = w.t.sub(l.child); return w.con.filter((b) => sub.has(b.node)).length; };
    const zy = (i, n) => 32 + i * (118 / Math.max(1, n - 1 || 1));
    let z = '';
    tops.forEach((l, i) => {
      const y = tops.length === 1 ? 90 : zy(i, tops.length), bad = red.has(l.child) || [...w.t.sub(l.child)].some((n) => red.has(n)), from = l.parent === d.pump ? [140, 112] : [226, 62];
      z += `<path d="M${from[0]} ${from[1]} C ${from[0] + 40} ${from[1]}, 270 ${y}, 300 ${y}" fill="none" stroke="${bad ? '#ef4444' : '#22d3ee'}" stroke-width="${1.5 + l.dia / 120}" ${rd ? '' : 'stroke-dasharray="5 6" class="wd-flow"'} opacity=".9"/>
        <g class="wd-z" data-zone="${l.child}" tabindex="0" role="button" aria-label="${esc(tr('zone', { n: i + 1 }))}"><rect x="300" y="${y - 11}" width="54" height="22" rx="6" fill="${bad ? 'rgba(239,68,68,.2)' : 'rgba(34,211,238,.12)'}" stroke="${bad ? '#ef4444' : '#22d3ee'}"/><text x="327" y="${y - 1}" text-anchor="middle" class="wd-t">${esc(tr('zone', { n: i + 1 }))}</text><text x="327" y="${y + 8}" text-anchor="middle" class="wd-s">${zoneN(l)} ${esc(tr('bld'))}</text></g>`;
    });
    const pumpOff = S.WS.pumpOff;
    return `<svg class="wd" viewBox="0 0 360 170" role="img" aria-label="${esc(tr('diag'))}">
      <defs><linearGradient id="wdRiv" x1="0" x2="1"><stop offset="0" stop-color="#0c4a6e"/><stop offset="1" stop-color="#0369a1"/></linearGradient></defs>
      <rect x="0" y="0" width="360" height="170" rx="12" fill="#06101f"/>
      <path d="M0 150 Q 60 130 120 150 T 240 150 T 360 150 V170 H0Z" fill="url(#wdRiv)" opacity=".9"/><text x="10" y="164" class="wd-s">${esc(tr('river'))}</text>
      <path d="M60 150 C 70 130, 90 118, 116 112" fill="none" stroke="#22d3ee" stroke-width="3" ${rd ? '' : 'stroke-dasharray="5 6" class="wd-flow"'}/>
      <g class="wd-n" data-go="pump" tabindex="0" role="button" aria-label="${esc(tr('pumpT'))}"><rect x="112" y="98" width="30" height="28" rx="5" fill="${pumpOff ? '#334155' : '#0284c7'}" stroke="#7dd3fc"/><circle cx="127" cy="112" r="7" fill="none" stroke="#e0f2fe" stroke-width="1.5"><animateTransform attributeName="transform" type="rotate" from="0 127 112" to="360 127 112" dur="${pumpOff ? 0 : 2}s" repeatCount="${pumpOff ? 0 : 'indefinite'}"/></circle><text x="127" y="138" text-anchor="middle" class="wd-s">${esc(tr('pumpT'))}</text></g>
      <path d="M142 112 C 175 112, 190 70, 214 64" fill="none" stroke="${pumpOff ? '#64748b' : '#22d3ee'}" stroke-width="3" ${rd || pumpOff ? '' : 'stroke-dasharray="5 6" class="wd-flow"'}/>
      <g class="wd-n" data-go="tower" tabindex="0" role="button" aria-label="${esc(tr('towerT'))}"><rect x="222" y="62" width="8" height="40" fill="#64748b"/><rect x="212" y="40" width="28" height="22" rx="8" fill="${S.WS.pumpDry ? '#334155' : '#0ea5e9'}" stroke="#7dd3fc"/><rect x="214" y="${42 + (S.WS.pumpOff ? 12 : 4)}" width="24" height="${S.WS.pumpOff ? 8 : 16}" rx="5" fill="#bae6fd" opacity=".55"/><text x="226" y="114" text-anchor="middle" class="wd-s">${esc(tr('towerT'))}</text></g>
      ${z}
      ${S.fail ? `<g><circle cx="300" cy="150" r="5" fill="#ef4444"><animate attributeName="r" values="4;9;4" dur="1.2s" repeatCount="indefinite"/></circle><text x="292" y="140" text-anchor="end" class="wd-s" fill="#fca5a5">${esc(tr('failed'))}</text></g>` : ''}
    </svg>`;
  };
  const tabs = () => `<div class="xt-tabs" role="tablist">${['net', 'use', 'irr', 'link'].map((k) => `<button role="tab" data-wt="${k}" class="${W.tab === k ? 'on' : ''}" aria-selected="${W.tab === k}">${esc(tr('t_' + k))}</button>`).join('')}</div>`;

  /* ---------- consumption calculator ---------- */
  W.calc = () => {
    const s = st(), f = SEASON[s.season], daily = s.pop * s.lpcdCity * (1 - s.save / 100) * f / 1000, base = s.pop * s.lpcdCity * f / 1000;
    const saved = base - daily, popF = s.pop * Math.pow(1 + s.growth / 100, s.years), dailyF = popF * s.lpcdCity * (1 - s.save / 100) * f / 1000;
    const months = MONTH.map((m) => ({ a: s.pop * s.lpcdCity * (1 - s.save / 100) * m / 1000 * 30.4 / 1000, b: s.pop * s.lpcdCity * m / 1000 * 30.4 / 1000 }));
    return { daily, monthly: daily * 30.4, annual: daily * 365, saved, savedMoney: saved * 30.4 * s.tariff, popF, dailyF, months, base };
  };
  /* ---------- irrigation (linked to the park designer) ---------- */
  W.parks = () => {
    const out = (Q.S.proposals || []).filter((p) => p.type === 'park' && p.park).map((p) => ({ name: p.name, cfg: p.park, built: true }));
    const dr = Q.S.parkT; if (dr && dr.at && !dr.edit) out.push({ name: tr('draft'), cfg: dr, built: false });
    return out;
  };
  W.irr = () => {
    const s = st(), k = IRR_SEASON[s.irrSeason], rows = W.parks().map((p) => {
      const L = Q.PK ? Q.PK.layout(p.cfg) : null, trees = L ? L.trees.length : p.cfg.trees, lawn = L ? L.green : p.cfg.ha * 6500;
      const need = (lawn * 2.6 + trees * s.perTree) * k;   // L/day at 100 % efficiency
      return { name: p.name, ha: p.cfg.ha, trees, lawn, need, spr: need / EFF.spr / 1000, drip: need / EFF.drip / 1000, built: p.built };
    });
    const tot = rows.reduce((t, r) => ({ spr: t.spr + r.spr, drip: t.drip + r.drip }), { spr: 0, drip: 0 });
    return { rows, tot, use: s.method === 'drip' ? tot.drip : tot.spr, save: tot.spr - tot.drip };
  };
  // used by the park designer: water per day for a park config with the Water AI method/season
  Q.waterIrr = (cfg) => { const s = st(), L = Q.PK ? Q.PK.layout(cfg) : null; if (!L) return null; const need = (L.green * 2.6 + L.trees.length * s.perTree) * IRR_SEASON[s.irrSeason]; return { spr: need / EFF.spr / 1000, drip: need / EFF.drip / 1000, method: s.method }; };

  Q.views.water = {
    sub: null,
    form: () => {
      const s = st(), d = U.d;
      const head = `<section class="xt-hero"><div class="xt-hero-t"><span class="xt-eye xt-eye-w">${esc(tr('hero'))}</span><p>${esc(tr('sub'))}</p></div><div class="xt-tags">${K.tag('demo', tr('demoNet'))}${d ? K.tag(d.kind === 'osm' ? 'ver' : 'demo', d.kind === 'osm' ? tr('osmB') : tr('demoB')) : ''}</div></section>${tabs()}`;
      if (!d) return `<div class="xt xt-w">${head}<p class="xt-sm">${esc(U.status === 'loading' ? tr('loading') : tr('loading'))}</p></div>`;
      const maxB = d.blds.length, nb = Math.min(s.nb || maxB, maxB);
      if (W.tab === 'net') return `<div class="xt xt-w">${head}
        <div class="xt-diag" id="wDiag"></div>
        <div class="xt-seg2"><button id="wCity" class="${s.under ? '' : 'on'}">${esc(tr('vCity'))}</button><button id="wUnder" class="${s.under ? 'on' : ''}">${esc(tr('vUnder'))}</button></div>
        <section class="xt-card">
          ${K.slider('wHours', tr('dur'), s.hours, 1, 72, 1, s.hours + ' ' + tr('h'))}
          ${K.slider('wLeak', tr('leak'), s.leak, 1, 150, 1, s.leak + ' ' + tr('ls'))}
          ${K.slider('wNb', tr('nb'), nb, Math.min(10, maxB), maxB, 1, Q.n(nb))}
          ${K.slider('wLpcd', tr('lpcd'), s.lpcd, 80, 300, 5, s.lpcd + ' ' + tr('lpd'))}
          <p class="xt-sm" id="wSel"></p>
          <div class="xt-row"><button class="xt-btn ghost${W.picking ? ' pri' : ''}" id="wPick">${esc(W.picking ? tr('picking') : tr('pick'))}</button></div>
          <div class="xt-acts"><button class="xt-btn pri dngp" id="wFail">${esc(tr('fail'))}</button><button class="xt-btn" id="wFix">${esc(tr('fix'))}</button></div>
        </section></div>`;
      if (W.tab === 'use') return `<div class="xt xt-w">${head}
        <section class="xt-card">
          ${K.slider('wPop', tr('pop'), s.pop, 100000, 600000, 5000, Q.n(s.pop))}
          ${K.slider('wLc', tr('lpcd'), s.lpcdCity, 50, 300, 5, s.lpcdCity + ' ' + tr('lpd'))}
          ${K.slider('wSave', tr('save'), s.save, 0, 50, 1, s.save + '%')}
          <div class="xt-fld"><span>${esc(tr('season'))}</span><div class="xt-seg" id="wSeason">${Object.keys(SEASON).map((k) => `<button data-s="${k}" class="${s.season === k ? 'on' : ''}" aria-pressed="${s.season === k}">${esc(tr('s_' + k))}</button>`).join('')}</div></div>
          ${K.slider('wGrow', tr('growth'), s.growth, 0, 5, 0.1, Q.n(s.growth, 1) + ' ' + tr('perYr'))}
          ${K.slider('wYears', tr('years'), s.years, 1, 25, 1, s.years + ' ' + tr('yr'))}
          ${K.slider('wTar', tr('tariff'), s.tariff, 50, 400, 5, s.tariff + ' ₸/м³')}
          ${K.toggle('wHeat', tr('heat'), s.heat)}
          <p class="xt-sm">${esc(tr('formula'))}</p></section></div>`;
      if (W.tab === 'irr') return `<div class="xt xt-w">${head}
        <section class="xt-card"><p class="xt-sm">${esc(tr('irrSub'))}</p>
          <div class="xt-fld"><span>${esc(tr('method'))}</span><div class="xt-seg" id="wMeth"><button data-m="spr" class="${s.method === 'spr' ? 'on' : ''}">${esc(tr('m_spr'))}</button><button data-m="drip" class="${s.method === 'drip' ? 'on' : ''}">${esc(tr('m_drip'))}</button></div></div>
          <div class="xt-fld"><span>${esc(tr('season'))}</span><div class="xt-seg" id="wIrrS">${Object.keys(IRR_SEASON).map((k) => `<button data-s="${k}" class="${s.irrSeason === k ? 'on' : ''}">${esc(tr('s_' + k).split(' ')[0])}</button>`).join('')}</div></div>
          ${K.slider('wTree', tr('perTree'), s.perTree, 10, 80, 1, s.perTree + ' л/тәу')}
          <div class="xt-row"><button class="xt-btn ghost" id="wToPark">${esc(tr('toPark'))}</button></div>
          <p class="xt-sm">${esc(tr('irrNote'))}</p></section></div>`;
      return `<div class="xt xt-w">${head}</div>`;
    },
    bind: (el) => {
      const s = st();
      if (Q.map && Q.map.setTheme) Q.map.setTheme('night');   // dark map while the module is open
      $$('[data-wt]', el).forEach((b) => b.onclick = () => { W.tab = b.dataset.wt; W.picking = false; Q.refreshView(true); });
      if (!U.d) { Promise.resolve(U.ensure()).then((d) => { if (!d) return; W.init(); if (Q.S.view === 'water') { Q.refreshView(true); U.fit(15.1, 55, -20); } }); return; }
      W.init();
      const sl = (id, key, fmt, live) => { const i = $('#' + id, el); if (!i) return; i.oninput = () => { s[key] = +i.value; K.sliderFill(i); $('#' + id + 'O', el).innerHTML = fmt(+i.value); if (live) W.live(); }; i.onchange = () => { Q.save(); Q.refreshView(); }; };
      sl('wHours', 'hours', (v) => v + ' ' + tr('h'), true); sl('wLeak', 'leak', (v) => v + ' ' + tr('ls'), true);
      sl('wNb', 'nb', (v) => Q.n(v)); sl('wLpcd', 'lpcd', (v) => v + ' ' + tr('lpd'));
      sl('wPop', 'pop', (v) => Q.n(v), true); sl('wLc', 'lpcdCity', (v) => v + ' ' + tr('lpd'), true); sl('wSave', 'save', (v) => v + '%', true);
      sl('wGrow', 'growth', (v) => Q.n(v, 1) + ' ' + tr('perYr'), true); sl('wYears', 'years', (v) => v + ' ' + tr('yr'), true); sl('wTar', 'tariff', (v) => v + ' ₸/м³', true);
      sl('wTree', 'perTree', (v) => v + ' л/тәу', true);
      const hb = $('#wHeat', el); if (hb) hb.onchange = (e) => { s.heat = e.target.checked; Q.save(); W.draw(); };
      $$('#wSeason [data-s]', el).forEach((b) => b.onclick = () => { s.season = b.dataset.s; Q.save(); Q.refreshView(true); });
      $$('#wIrrS [data-s]', el).forEach((b) => b.onclick = () => { s.irrSeason = b.dataset.s; Q.save(); Q.refreshView(true); });
      $$('#wMeth [data-m]', el).forEach((b) => b.onclick = () => { s.method = b.dataset.m; Q.save(); Q.refreshView(true); });
      const tp = $('#wToPark', el); if (tp) tp.onclick = () => Q.open('park');
      const c = $('#wCity', el), u = $('#wUnder', el);
      if (c) c.onclick = () => W.view(false); if (u) u.onclick = () => W.view(true);
      const pk = $('#wPick', el); if (pk) pk.onclick = () => { W.picking = !W.picking; if (W.picking) Q.notify(tr('nPick'), 'info'); Q.refreshView(true); };
      const fl = $('#wFail', el); if (fl) fl.onclick = W.fail;
      const fx = $('#wFix', el); if (fx) fx.onclick = W.fix;
      U.hideBuildings(W.tab === 'net' && s.under);
    },
    results: () => {
      if (!U.d) return '';
      const s = st(), S = W.stats(); setTimeout(() => { W.draw(); const dg = $('#wDiag'); if (dg) dg.innerHTML = diagram(S); W.bindDiag(); const sel = $('#wSel'); if (sel) sel.textContent = S.l ? tr('selPipe', { n: S.l.name || '—', d: S.l.dia, l: Q.m(S.l.len) }) : tr('noPipe'); }, 0);
      if (W.tab === 'net') {
        const pz = S.WS.pumpZone, pumpN = S.w.con.filter((b) => pz.has(b.node)).length;
        return `<div class="xt xt-w"><section class="xt-card xt-res"><h4>${esc(S.fail || S.WS.cause ? tr('failed') : tr('ok'))} ${K.tag('sim', tr('sim'))}</h4>
          <div class="xt-stats">
            ${K.stat(tr('lostM3'), Q.n(S.lostM3, 0) + ' <em>м³</em>', esc(tr('lostL')) + ': ' + Q.n(S.lostM3 * 1000), S.lostM3 ? 'bad' : 'good')}
            ${K.stat(tr('affB'), Q.n(S.WS.affB.length), '/ ' + Q.n(S.w.con.length), S.WS.affB.length ? 'bad' : 'good')}
            ${K.stat(tr('affR'), Q.n(S.affPop), esc(tr('est')), S.affPop ? 'warm' : 'good')}
            ${K.stat(tr('loss'), Q.kzt(S.money), esc(tr('est')), S.money ? 'warm' : '')}
            ${K.stat(tr('avail'), Q.pct(S.avail, 1), '', S.avail < 0.999 ? 'bad' : 'good')}
            ${K.stat(tr('demand'), Q.n(S.w.demand, 0) + ' <em>м³</em>', Q.n(S.w.demand * 1000 / 24 / 3600, 1) + ' ' + tr('ls'), 'cool')}
          </div>
          <div class="xt-gauge"><i style="width:${(S.avail * 100).toFixed(1)}%"></i></div>
          <p class="xt-sm">${esc(tr('lossNote'))}</p></section>
          <section class="xt-card"><h4>${esc(tr('netStats'))} ${K.tag('demo', tr('demoNet'))}</h4>
            <div class="xt-kv"><span>${esc(tr('pipesKm'))}</span><b>${Q.n(S.km, 1)} км · ${Q.n(S.w.t.links.size)}</b></div>
            <div class="xt-kv"><span>${esc(tr('pumpT'))}</span><b>${esc(tr('served', { n: pumpN }))}${S.WS.pumpOff ? ' · ⚠' : ''}</b></div>
            <div class="xt-kv"><span>${esc(tr('towerT'))}</span><b>${esc(tr('storage', { v: Q.n(U.TOWER_M3), h: Q.n(S.WS.towerH, 1) }))}</b></div></section></div>`;
      }
      if (W.tab === 'use') {
        const C = W.calc();
        return `<div class="xt xt-w"><section class="xt-card xt-res"><h4>${esc(tr('daily'))} ${K.tag('sim', tr('sim'))}</h4>
          <div class="xt-stats">
            ${K.stat(tr('daily'), Q.n(C.daily) + ' <em>м³</em>', Q.n(C.daily / 1000, 1) + ' мың м³', 'cool')}
            ${K.stat(tr('monthly'), Q.n(C.monthly / 1e6, 2) + ' <em>млн м³</em>', '')}
            ${K.stat(tr('annual'), Q.n(C.annual / 1e6, 1) + ' <em>млн м³</em>', '')}
            ${K.stat(tr('saved'), Q.n(C.saved) + ' <em>м³/тәу</em>', Q.n(C.saved * 30.4) + ' м³/ай', C.saved ? 'good' : '')}
            ${K.stat(tr('savedMoney'), Q.kzt(C.savedMoney), '/ ай · ' + esc(tr('est')), C.saved ? 'good' : '')}
            ${K.stat(tr('future', { y: s.years }), Q.n(C.dailyF) + ' <em>м³</em>', Q.n(C.popF) + ' ' + esc(tr('pop').toLowerCase()), C.dailyF > Q.M.waterSupply ? 'bad' : 'warm')}
          </div>
          <p class="xt-sm">${esc(tr('capNow', { x: Q.n(Q.M.waterSupply) }))}</p></section>
          <section class="xt-card"><h4>${esc(tr('chartM'))}</h4>${K.bars(C.months.map((m, i) => ({ a: m.a, b: m.b, t: (i + 1) + ': ' + Q.n(m.a) + ' / ' + Q.n(m.b), hi: i === 6 })), { label: tr('chartM'), ticks: [[0, '1'], [3, '4'], [6, '7'], [9, '10'], [11, '12']] })}
          <div class="xt-legend"><span><i style="background:#22d3ee"></i>${esc(tr('withS'))}</span><span><i style="background:rgba(148,163,184,.45)"></i>${esc(tr('base'))}</span></div></section></div>`;
      }
      if (W.tab === 'irr') {
        const I = W.irr();
        if (!I.rows.length) return `<div class="xt xt-w"><section class="xt-card"><h4>${esc(tr('parks'))}</h4><p class="xt-sm">${esc(tr('noParks'))}</p></section></div>`;
        const mx = Math.max(I.tot.spr, 0.001);
        return `<div class="xt xt-w"><section class="xt-card xt-res"><h4>${esc(tr('parks'))} ${K.tag('est', tr('est'))}</h4>
          ${I.rows.map((r) => `<div class="xt-item"><span class="xt-dot" style="background:#22c55e;color:#22c55e"></span><span class="xt-item-t"><b>${esc(r.name)}</b><small>${Q.n(r.ha, 1)} ${esc(tr('ha'))} · ${Q.n(r.trees)} ${esc(tr('trees'))} · ${esc(tr('conv'))} ${Q.n(r.spr, 1)} м³ · ${esc(tr('drip'))} ${Q.n(r.drip, 1)} м³</small></span></div>`).join('')}
          <div class="xt-stats">
            ${K.stat(tr('irrD'), Q.n(I.use, 1) + ' <em>м³</em>', esc(tr(st().method === 'drip' ? 'm_drip' : 'm_spr')), 'cool')}
            ${K.stat(tr('irrM'), Q.n(I.use * 30.4, 0) + ' <em>м³</em>', '')}
            ${K.stat(tr('irrSave'), Q.n(I.save, 1) + ' <em>м³/тәу</em>', Q.n(I.save * 30.4, 0) + ' м³/ай · ' + Q.pct(I.tot.spr ? I.save / I.tot.spr : 0, 0), 'good')}
          </div>
          <div class="xt-hb"><div><span>${esc(tr('conv'))}</span><i><b style="width:100%;background:linear-gradient(90deg,#f59e0b,#f97316)"></b></i><em>${Q.n(I.tot.spr, 1)} м³</em></div><div class="on"><span>${esc(tr('drip'))}</span><i><b style="width:${(I.tot.drip / mx * 100).toFixed(1)}%"></b></i><em>${Q.n(I.tot.drip, 1)} м³</em></div></div></section></div>`;
      }
      return `<div class="xt xt-w" id="uLinkRes">${U.linkHtml ? U.linkHtml('water') : ''}</div>`;
    },
    bindResults: (el) => { if (W.tab === 'link' && U.linkBind) U.linkBind(el, 'water'); },
    onMapClick: (e) => {
      if (!U.d) return false; const s = st(), xy = K.xy(e.lngLat), w = U.water(Math.min(s.nb || U.d.blds.length, U.d.blds.length), s.lpcd), g = U.d.g;
      if (W.picking || W.tab === 'net') {
        const mpp = Q.map && Q.map.mpp ? Q.map.mpp() : 2; let best = null, bd = (W.picking ? 30 : 14) * mpp;
        for (const l of w.t.links.values()) { const d = U.distSeg(xy, g.nodes[l.parent].xy, g.nodes[l.child].xy); if (d < bd) { bd = d; best = l; } }
        if (best) { if (s.failOn) s.failOn = false; s.pipe = best.child; W.picking = false; Q.save(); Q.notify(tr('nPicked'), 'info'); Q.refreshView(true); return true; }
        if (W.picking) return true;
      }
      return false;
    },
    leave: () => { W.picking = false; K.stop('water'); K.set('tool', []); K.set('uheat', []); U.hideBuildings(false); if (Q.map && Q.map.setTheme) Q.map.setTheme(Q.S.theme); }
  };
  W.init = () => { const s = st(), d = U.d; if (!s.nb || s.nb > d.blds.length) s.nb = d.blds.length; if (!s.pop) s.pop = Math.max(100000, Math.min(600000, Math.round((Q.M && Q.M.pop ? Q.M.pop : 320000) / 5000) * 5000)); if (!s.lpcdCity) s.lpcdCity = E.mergeA(Q.S.assumptions).waterLpcd; if (s.pipe == null || !U.water(Math.min(s.nb, d.blds.length), s.lpcd).t.links.has(s.pipe)) s.pipe = W.autoPipe(); };
  W.live = () => { const r = $('#vres'); if (r && Q.views.water) { r.innerHTML = Q.views.water.results(); Q.views.water.bindResults(r); } };
  W.view = (under) => { const s = st(); s.under = under; Q.save(); U.hideBuildings(under); Q.refreshView(true); if (U.d) U.fit(under ? 15.6 : 15.1, under ? 68 : 55, under ? 10 : -20); };
  W.fail = () => {
    const s = st(); if (s.pipe == null) s.pipe = W.autoPipe(); s.failOn = true; Q.save();
    const S = W.stats(); Q.notify(tr('nFail', { n: S.WS.affB.length }), 'warn'); Q.refreshView(true);
    if (S.l && Q.map) { const g = U.d.g, m = [(g.nodes[S.l.parent].xy[0] + g.nodes[S.l.child].xy[0]) / 2, (g.nodes[S.l.parent].xy[1] + g.nodes[S.l.child].xy[1]) / 2]; Q.map.flyTo({ center: Q.pad(K.ll(m), 15.6), zoom: 15.6, pitch: s.under ? 68 : 55, duration: 1200 }); }
  };
  W.fix = () => { const s = st(); s.failOn = false; Q.save(); Q.notify(tr('nFix'), 'ok'); Q.refreshView(true); };
  W.bindDiag = () => {
    const dg = $('#wDiag'); if (!dg) return; const g = U.d.g;
    $$('[data-go]', dg).forEach((n) => n.onclick = () => { const x = g.nodes[n.dataset.go === 'pump' ? U.d.pump : U.d.tower].xy; Q.map.flyTo({ center: Q.pad(K.ll(x), 16), zoom: 16, duration: 1000 }); });
    $$('[data-zone]', dg).forEach((n) => n.onclick = () => { const s = st(); s.pipe = +n.dataset.zone; s.failOn = false; Q.save(); Q.notify(tr('nPicked'), 'info'); Q.refreshView(true); });
  };
})(window);
