/* Digi Qala — «Энергия AI»: synthetic electricity grid on the district (substation → feeders → transformers →
 * buildings), blackout simulator on that graph, rooftop solar on real building footprints, smart street lighting,
 * and the shared water–power scenario (the water pump is fed by one of the transformers). All networks are a
 * DEMONSTRATION (js/tools-utility.js); costs and tariffs are editable estimates. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK, U = Q.U, esc = Q.esc, $ = Q.$, $$ = Q.$$;
  const DICT = {
    kk: {
      an: 'Талдау', anKw: 'Кешкі ең жоғары жүктеме', anKwh: 'Тәуліктік тұтыну', anSolar: 'Күн өндірісі', anNet: 'Желіден алынатын', anSave: 'Болжамды үнем', anB: 'Ғимараттар', anLights: 'Көше шамдары (бағалау)', anLightsN: '{n} шам · ақылды режимде {p} үнем', anHint: 'Шатырға күн панелін орнату үшін «Күн панелі» қойындысын ашыңыз', cityL: 'Қала бойынша ақылды жарық', streetL: 'Таңдалған көше: {s}', unsuitable: 'Бұл шатыр күн панеліне жарамайды (кемінде 5 панель сыюы керек)', mw: 'МВт', hero: 'Ақылды энергия желісі', sub: 'Электр желісі, апат симуляторы, шатырдағы күн панельдері және ақылды көше жарығы',
      t_grid: 'Желі', t_sun: 'Күн панелі', t_light: 'Жарықтандыру', t_link: 'Байланыс',
      demoNet: 'Демо желі (синтетикалық)', osmB: 'OSM ғимараттары', demoB: 'Демо ғимараттар', est: 'Бағалау', sim: 'Симуляция', loading: 'Аудан деректері жүктелуде…',
      repair: 'Жөндеу уақыты (базалық)', crew: 'Бригада жылдамдығы', h: 'сағ', kmh: 'км/сағ',
      pick: 'Картадан желі/трансформатор таңдау', picking: 'Картада желіні немесе трансформаторды басыңыз…', selT: 'Таңдалды: трансформатор {id}', selL: 'Таңдалды: желі учаскесі · {n}', noSel: 'Таңдалмаған — ірі фидер автоматты таңдалады',
      fail: 'Электр апатын модельдеу', restore: 'Электр жүйесін қалпына келтіру', failed: 'Электр апаты белсенді', ok: 'Барлық ғимарат электрмен жабдықталған',
      noPow: 'Электрсіз ғимараттар', served: 'Электрмен қамту', affR: 'Зардап шеккен тұрғындар', ens: 'Берілмеген энергия', rec: 'Қалпына келу уақыты', kwh: 'кВт·сағ',
      recNote: 'Қалпына келу = базалық жөндеу уақыты + екі есе жол (қосалқы станциядан қашықтық ÷ бригада жылдамдығы). Берілмеген энергия = өшкен жүктеме × қалпына келу уақыты.',
      gridStats: 'Желі көрсеткіштері', subst: 'Қосалқы станция', tfs: 'Трансформаторлар', feeders: 'Фидер ұзындығы', peak: 'Кешкі ең жоғары жүктеме', kw: 'кВт',
      diag: 'Электр желісінің сызбасы',
      sunPick: 'Шатырды картадан таңдау', sunPicking: 'Картада ғимаратты басыңыз…', noBld: 'Ғимарат таңдалмаған — картадан шатырды басыңыз', bldInfo: '{a} м² · {l} қабат · шатырға ең көбі {m} панель',
      panels: 'Панель саны', pw: 'Панель қуаты', psh: 'Күн сағаттарының эквиваленті', tariff: 'Электр тарифі', eff: 'Жүйенің тиімділігі', cost: 'Орнату құны', selfc: 'Өз қажетіне пайдалану үлесі', exp: 'Желіге сату бағасы',
      install: 'Күн панельдерін орнату', edit: 'Өңдеу', save: 'Сақтау', del: 'Өшіру', reset: 'Бастапқы күйге қайтару', installed: 'Орнатылған жүйелер', none: 'Әзірге жоқ.',
      kWp: 'Орнатылған қуат', day: 'Тәуліктік өндіріс', month: 'Айлық', year: 'Жылдық', savM: 'Айлық үнем', capex: 'Орнату құны', payback: 'Өтелу мерзімі', yrs: 'жыл',
      sunFormula: 'Тәуліктік өндіріс = панельдер × панель қуаты (кВт) × күн сағаттары × тиімділік. Үнем = өз қажетіне жұмсалған энергия × тариф + желіге берілген энергия × сату бағасы (бөлшек тариф емес).',
      roofFull: 'Шатырға тек {m} панель сыяды', nInst: 'Күн панельдері орнатылды: {n} дана', nSaved: 'Сақталды', nDel: 'Өшірілді', nPickB: 'Картада ғимаратты басыңыз', confirmDel: 'Бұл күн жүйесін өшіру керек пе?',
      ln: 'Шамдар саны', lw: 'Шам қуаты', lh: 'Жұмыс уақыты', ldim: 'Үнемдеу режиміндегі жарық', lact: 'Түнгі қозғалыс', perH: 'көл/сағ', fromT: 'Көлік AI-дан алу',
      occ: 'толық жарық үлесі {p}', conv: 'Дәстүрлі жарық', smart: 'Ақылды жарық', saved: 'Үнемделген электр', savM2: 'Айлық қаржы үнемі', red: 'Энергия азаюы', perNight: 'кВт·сағ/түн',
      lNote: 'Ақылды: шам көлік өткенде 40 м радиуста ~12 с толық жанады, қалған уақытта — үнемдеу деңгейінде. Толық жану үлесі = 1 − e^(−қозғалыс × 12 с / 3600).', fromTNote: 'Көлік AI: {s} көшесінің түнгі жүктемесі ≈ шыңнан тыс жүктеме × 0,1 = {v} көл/сағ',
      link: 'Су мен энергия байланысы', linkSub: 'Синтетикалық ауданда сорғы станциясы бір трансформатордан қоректенеді. Электр өшсе — сорғы тоқтайды, су мұнарасының қоры біткенде аймақ сусыз қалады.',
      cut: 'Сорғы трансформаторын өшіру', backup: 'Резервтік генератор', restoreAll: 'Қалпына келтіру', pumpOn: 'Сорғы жұмыс істейді', pumpOff: 'Сорғы тоқтады', pumpBackup: 'Сорғы резервтік генератордан жұмыс істейді',
      towerLeft: 'Мұнара қоры', outage: 'Электр өшу ұзақтығы', dry: 'Сусыз ғимараттар', lHours: '{h} сағ', linkDemo: 'Синтетикалық демо — нақты инфрақұрылымның осалдық картасы емес',
      nFail: 'Электр апаты: {n} ғимарат жарықсыз', nRestore: 'Электр жүйесі қалпына келді', nPick: 'Картада желіні немесе трансформаторды басыңыз'
    },
    ru: {
      an: 'Анализ', anKw: 'Вечерний пик нагрузки', anKwh: 'Суточное потребление', anSolar: 'Солнечная выработка', anNet: 'Из сети', anSave: 'Оценка экономии', anB: 'Здания', anLights: 'Уличные фонари (оценка)', anLightsN: '{n} фонарей · экономия {p} в умном режиме', anHint: 'Чтобы поставить панели на крышу, откройте вкладку «Солнечные панели»', cityL: 'Умное освещение по городу', streetL: 'Выбранная улица: {s}', unsuitable: 'Эта крыша не подходит для панелей (нужно не меньше 5 панелей)', mw: 'МВт', hero: 'Умная энергосеть', sub: 'Электросеть, симулятор аварий, солнечные панели на крышах и умное уличное освещение',
      t_grid: 'Сеть', t_sun: 'Солнечные панели', t_light: 'Освещение', t_link: 'Связь',
      demoNet: 'Демо-сеть (синтетическая)', osmB: 'Здания OSM', demoB: 'Демо-здания', est: 'Оценка', sim: 'Симуляция', loading: 'Загрузка данных района…',
      repair: 'Время ремонта (базовое)', crew: 'Скорость бригады', h: 'ч', kmh: 'км/ч',
      pick: 'Выбрать линию/трансформатор на карте', picking: 'Нажмите на линию или трансформатор…', selT: 'Выбран: трансформатор {id}', selL: 'Выбран: участок линии · {n}', noSel: 'Не выбрано — будет выбран крупный фидер',
      fail: 'Смоделировать аварию электросети', restore: 'Восстановить электросеть', failed: 'Авария электросети активна', ok: 'Все здания обеспечены электроэнергией',
      noPow: 'Здания без электричества', served: 'Электроснабжение', affR: 'Затронуто жителей', ens: 'Недоотпуск энергии', rec: 'Время восстановления', kwh: 'кВт·ч',
      recNote: 'Восстановление = базовое время ремонта + дорога туда и обратно (расстояние от подстанции ÷ скорость бригады). Недоотпуск = отключённая нагрузка × время восстановления.',
      gridStats: 'Показатели сети', subst: 'Подстанция', tfs: 'Трансформаторы', feeders: 'Длина фидеров', peak: 'Вечерний пик нагрузки', kw: 'кВт',
      diag: 'Схема электросети',
      sunPick: 'Выбрать крышу на карте', sunPicking: 'Нажмите на здание на карте…', noBld: 'Здание не выбрано — нажмите на крышу на карте', bldInfo: '{a} м² · {l} эт. · на крыше до {m} панелей',
      panels: 'Число панелей', pw: 'Мощность панели', psh: 'Эквивалент солнечных часов', tariff: 'Тариф на электричество', eff: 'КПД системы', cost: 'Стоимость установки', selfc: 'Доля собственного потребления', exp: 'Цена продажи в сеть',
      install: 'Установить солнечные панели', edit: 'Изменить', save: 'Сохранить', del: 'Удалить', reset: 'Вернуть по умолчанию', installed: 'Установленные системы', none: 'Пока нет.',
      kWp: 'Установленная мощность', day: 'Выработка в сутки', month: 'В месяц', year: 'В год', savM: 'Экономия в месяц', capex: 'Стоимость установки', payback: 'Срок окупаемости', yrs: 'лет',
      sunFormula: 'Суточная выработка = панели × мощность панели (кВт) × солнечные часы × КПД. Экономия = собственное потребление × тариф + отдача в сеть × цена продажи (не розничный тариф).',
      roofFull: 'На крыше помещается только {m} панелей', nInst: 'Установлено солнечных панелей: {n}', nSaved: 'Сохранено', nDel: 'Удалено', nPickB: 'Нажмите на здание на карте', confirmDel: 'Удалить эту солнечную систему?',
      ln: 'Число фонарей', lw: 'Мощность фонаря', lh: 'Часы работы', ldim: 'Яркость в режиме экономии', lact: 'Ночное движение', perH: 'авт/ч', fromT: 'Взять из Трафик AI',
      occ: 'доля полной яркости {p}', conv: 'Обычное освещение', smart: 'Умное освещение', saved: 'Сэкономлено электроэнергии', savM2: 'Экономия в месяц', red: 'Снижение потребления', perNight: 'кВт·ч/ночь',
      lNote: 'Умное: при проезде фонари в радиусе 40 м горят полностью ~12 с, остальное время — на уровне экономии. Доля полной яркости = 1 − e^(−движение × 12 с / 3600).', fromTNote: 'Трафик AI: ночная нагрузка улицы {s} ≈ внепиковая нагрузка × 0,1 = {v} авт/ч',
      link: 'Связь воды и энергии', linkSub: 'В синтетическом районе насосная станция питается от одного трансформатора. Если пропадёт электричество — насос остановится, и когда запас башни закончится, зона останется без воды.',
      cut: 'Отключить трансформатор насоса', backup: 'Резервный генератор', restoreAll: 'Восстановить', pumpOn: 'Насос работает', pumpOff: 'Насос остановлен', pumpBackup: 'Насос работает от резервного генератора',
      towerLeft: 'Запас башни', outage: 'Длительность отключения', dry: 'Здания без воды', lHours: '{h} ч', linkDemo: 'Синтетическая демонстрация — не карта уязвимостей реальной инфраструктуры',
      nFail: 'Авария электросети: {n} зданий без света', nRestore: 'Электроснабжение восстановлено', nPick: 'Нажмите на линию или трансформатор'
    },
    en: {
      an: 'Analysis', anKw: 'Evening peak load', anKwh: 'Daily consumption', anSolar: 'Solar production', anNet: 'From the grid', anSave: 'Estimated savings', anB: 'Buildings', anLights: 'Streetlights (estimate)', anLightsN: '{n} lamps · {p} saved in smart mode', anHint: 'Open the «Solar» tab to put panels on a roof', cityL: 'Smart lighting citywide', streetL: 'Selected street: {s}', unsuitable: 'This roof is not suitable for panels (at least 5 must fit)', mw: 'MW', hero: 'Smart energy grid', sub: 'Power grid, blackout simulator, rooftop solar and smart street lighting',
      t_grid: 'Grid', t_sun: 'Solar', t_light: 'Lighting', t_link: 'Link',
      demoNet: 'Demo network (synthetic)', osmB: 'OSM buildings', demoB: 'Demo buildings', est: 'Estimate', sim: 'Simulation', loading: 'Loading district data…',
      repair: 'Repair time (base)', crew: 'Crew speed', h: 'h', kmh: 'km/h',
      pick: 'Pick a line or transformer on the map', picking: 'Click a line or transformer…', selT: 'Selected: transformer {id}', selL: 'Selected: line section · {n}', noSel: 'Nothing selected — a large feeder will be used',
      fail: 'Simulate power outage', restore: 'Restore power grid', failed: 'Power outage active', ok: 'All buildings have power',
      noPow: 'Buildings without power', served: 'Power availability', affR: 'Residents affected', ens: 'Unserved energy', rec: 'Recovery time', kwh: 'kWh',
      recNote: 'Recovery = base repair time + travel there and back (distance from the substation ÷ crew speed). Unserved energy = load cut × recovery time.',
      gridStats: 'Grid figures', subst: 'Substation', tfs: 'Transformers', feeders: 'Feeder length', peak: 'Evening peak load', kw: 'kW',
      diag: 'Power grid diagram',
      sunPick: 'Pick a roof on the map', sunPicking: 'Click a building on the map…', noBld: 'No building selected — click a roof on the map', bldInfo: '{a} m² · {l} floors · room for up to {m} panels',
      panels: 'Number of panels', pw: 'Panel power', psh: 'Peak sun hours', tariff: 'Electricity tariff', eff: 'System efficiency', cost: 'Installation cost', selfc: 'Self-consumption share', exp: 'Export price',
      install: 'Install solar panels', edit: 'Edit', save: 'Save', del: 'Delete', reset: 'Reset to defaults', installed: 'Installed systems', none: 'None yet.',
      kWp: 'Installed power', day: 'Daily production', month: 'Monthly', year: 'Annual', savM: 'Monthly savings', capex: 'Installation cost', payback: 'Payback period', yrs: 'yrs',
      sunFormula: 'Daily production = panels × panel power (kW) × peak sun hours × efficiency. Savings = self-consumed energy × tariff + exported energy × export price (not the retail tariff).',
      roofFull: 'Only {m} panels fit on this roof', nInst: 'Solar panels installed: {n}', nSaved: 'Saved', nDel: 'Deleted', nPickB: 'Click a building on the map', confirmDel: 'Delete this solar system?',
      ln: 'Number of streetlights', lw: 'Lamp power', lh: 'Operating hours', ldim: 'Energy-saving brightness', lact: 'Night traffic', perH: 'veh/h', fromT: 'Take from Traffic AI',
      occ: 'full-power share {p}', conv: 'Conventional lighting', smart: 'Smart lighting', saved: 'Electricity saved', savM2: 'Monthly savings', red: 'Energy reduction', perNight: 'kWh/night',
      lNote: 'Smart: when a vehicle passes, lamps within 40 m run at full power for ~12 s, otherwise at the saving level. Full-power share = 1 − e^(−traffic × 12 s / 3600).', fromTNote: 'Traffic AI: night load of {s} ≈ off-peak load × 0.1 = {v} veh/h',
      link: 'Water–energy link', linkSub: 'In the synthetic district the pump station is fed by one transformer. If power fails, the pump stops, and when the water tower runs out the zone loses water.',
      cut: 'Cut power to the pump transformer', backup: 'Backup generator', restoreAll: 'Restore', pumpOn: 'Pump running', pumpOff: 'Pump stopped', pumpBackup: 'Pump running on the backup generator',
      towerLeft: 'Tower storage', outage: 'Outage duration', dry: 'Buildings without water', lHours: '{h} h', linkDemo: 'Synthetic demonstration — not a vulnerability map of real infrastructure',
      nFail: 'Power outage: {n} buildings dark', nRestore: 'Power restored', nPick: 'Click a line or transformer'
    }
  };
  const tr = K.tr(DICT);
  const SUN = { n: 24, pw: 450, psh: 4.5, tariff: 25, eff: 80, cost: 380, sc: 70, exp: 12 };
  const P = Q.EN = { tab: 'grid', picking: false, sunPick: false };
  const st = () => U.st().energy;
  const draftOf = () => { const s = st(); if (!s.draft || typeof s.draft !== 'object') s.draft = Object.assign({ bid: null }, SUN); for (const k in SUN) if (s.draft[k] === undefined) s.draft[k] = SUN[k]; return s.draft; };

  /* ---------- grid / blackout ---------- */
  P.autoFail = () => {   // highest feeder section that only cuts the selected district; citywide: a section with ≈8 % of the load
    const d = U.d, sc = U.scope(); U.refreshNew();
    if (sc.level !== 'city') {
      const dist = sc.level === 'district' ? sc.district : (d.byKey.get(sc.bkey) || {}).dist, agg = U.treeAgg(d.power, d.tf.map((t) => ({ node: t.node, dist: t.dist })));
      let best = null; for (const l of d.power.links.values()) { const a = agg.get(l.child); if (a && a.dist === dist && (!best || l.load > best.load)) best = l; }
      if (best) return { kind: 'link', node: best.child };
      const t = d.tf.find((x) => x.dist === dist); if (t) return { kind: 'tf', id: t.id };
    }
    let best = null, bd = Infinity; const tot = d.tf.reduce((t, x) => t + x.kw, 0); for (const l of d.power.links.values()) { const x = Math.abs(l.load - tot * 0.08); if (x < bd) { bd = x; best = l; } }
    return best ? { kind: 'link', node: best.child } : { kind: 'tf', id: d.tf[0].id };
  };
  P.stats = () => {
    const d = U.d, s = st(), PS = U.powerState(), dead = PS.dead;
    U.refreshNew(); const darkB = d.all.filter((b) => dead.has(b.tf)), kwCut = d.tf.filter((t) => dead.has(t.id)).reduce((x, t) => x + t.kw, 0);
    const hrs = U.outageHours(); let km = 0; for (const l of d.power.links.values()) km += l.len;
    return { PS, darkB, kwCut, hrs, ens: kwCut * hrs, served: 1 - darkB.length / d.all.length, pop: darkB.reduce((x, b) => x + b.pop, 0), km: km / 1000, peak: d.all.reduce((x, b) => x + b.kw, 0) };
  };
  let restoreT = 0;
  const RAMP = (v) => { const a = [[66, 32, 6], [245, 158, 11], [254, 240, 138]], t = Math.max(0, Math.min(1, v)) * 2, i = Math.min(1, Math.floor(t)), f = t - i, c = a[i].map((x, k) => Math.round(x + (a[i + 1][k] - x) * f)); return 'rgb(' + c.join(',') + ')'; };
  P.draw = () => {
    if (Q.S.view !== 'energy' || !U.d) return;
    const d = U.d, g = d.g, s = st(), S = P.stats(), dead = S.PS.dead, f = [], now = performance.now(), V = U.view(), low = V.zoom < 13.4, sc = U.scope();
    const rest = restoreT && now - restoreT < 2600 ? (now - restoreT) / 2600 : 1, solarB = new Set((s.solar || []).map((x) => x.bid));
    const subOf = (b) => { const t = d.tfById.get(b.tf); return t && d.subs[t.sub] ? d.subs[t.sub].xy : [0, 0]; };
    if (low) f.push(...U.districtFeats(U.distSum((b) => (dead.has(b.tf) ? 0 : b.kw)), RAMP, sc.level === 'district' ? sc.district : null, (x) => U.dName(x)));
    else {
      const sel = sc.level === 'building' ? sc.bkey : null, vis = U.bldsInView(V, 5000, (b) => (dead.has(b.tf) ? 1 : 0) + (b.key === sel ? 2 : 0));
      for (const b of vis) {
        const p0 = subOf(b), lit = !dead.has(b.tf) && (rest >= 1 || Math.hypot(b.xy[0] - p0[0], b.xy[1] - p0[1]) / 4000 < rest), isSel = (P.tab === 'sun' && draftOf().bid === b.key) || b.key === sel;
        const col = isSel ? '#1e293b' : !lit ? '#111827' : solarB.has(b.key) ? '#93c5fd' : b.src === 'new' ? '#a7f3d0' : U.RES.has(b.cat) ? ['#fbbf24', '#f59e0b', '#fcd34d'][Math.floor(U.hash(b.key) * 3)] : b.cat === 'industrial' ? '#fb923c' : '#fde68a';
        f.push(U.bldFeat(b, col));
        if (b.key === sel) f.push(K.ln(b.ringXY.concat([b.ringXY[0]]), { color: '#22d3ee', w: 2.6 }));
      }
      if (sc.level === 'district') { const x = d.distById.get(sc.district); if (x) f.push(K.ln(x.hull.concat([x.hull[0]]), { color: '#fde68a', w: 2, dash: 1, opacity: 0.9 })); }
      for (const t of d.tfi.box(V.box[0], V.box[1], V.box[2], V.box[3])) { const off = dead.has(t.id), sl = s.fail && s.fail.kind === 'tf' && s.fail.id === t.id; f.push(K.ext(K.sq(t.xy, 3.2), off ? '#7f1d1d' : sl ? '#22d3ee' : '#06b6d4', 3.4)); if (V.zoom > 14.6) { f.push(K.pt(t.xy, { r: 0, label: t.id + (t.id === d.pumpTf ? ' ⛲' : ''), dy: 1, lc: off ? '#fca5a5' : '#a5f3fc', ts: 10, z: 4 })); for (const b of t.blds) if (Math.hypot(b.xy[0] - t.xy[0], b.xy[1] - t.xy[1]) < 400) f.push(K.ln([t.xy, b.xy], { color: off ? '#7f1d1d' : '#22d3ee', w: 0.6, opacity: 0.3 })); } }
    }
    const links = U.linksInView(d.power, V, low ? 2500 : 0);
    for (const l of links) {
      const a = g.nodes[l.parent].xy, b = g.nodes[l.child].xy, off = S.PS.deadNodes.has(l.child), wd = 1.2 + Math.min(3.5, l.load / 2500);
      f.push(K.ln([a, b], { color: off ? '#ef4444' : '#facc15', w: wd, casing: off ? 'rgba(239,68,68,0.25)' : 'rgba(250,204,21,0.22)', opacity: 0.95 }));
    }
    if (s.fail && s.fail.kind === 'link' && !s.failOn) { const l = d.power.links.get(s.fail.node); if (l) f.push(K.ln([g.nodes[l.parent].xy, g.nodes[l.child].xy], { color: '#22d3ee', w: 6, dash: 1, opacity: 0.85 })); }
    for (const sb of d.subs) { const off = s.failOn && s.fail && s.fail.kind === 'sub' && s.fail.id === sb.id; f.push(K.ext(K.sq(sb.xy, 14), off ? '#7f1d1d' : '#0e7490', 6), K.ext(K.sq([sb.xy[0] - 6, sb.xy[1] - 6], 2), '#e2e8f0', 13, 6), K.ext(K.sq([sb.xy[0] + 6, sb.xy[1] + 6], 2), '#e2e8f0', 13, 6), K.pt(sb.xy, { r: 0, label: tr('subst') + ' ' + sb.id, dy: 1, lc: off ? '#fca5a5' : '#fde68a', ts: 11, z: 14 })); }
    f.push(...P.solarFeats(P.tab !== 'sun'));
    K.set('tool', f);
    K.set('uheatE', s.heat && low ? U.heat((b) => (dead.has(b.tf) ? 0 : b.kw)) : []);
    if (rest < 1) setTimeout(P.draw, 150);
    const dl = links.length > 200 ? links.filter((l, i) => i % Math.ceil(links.length / 200) === 0) : links;
    K.animate('energy', (sec) => {
      const o = [];
      dl.forEach((l, i) => { if (S.PS.deadNodes.has(l.child)) return; const a = g.nodes[l.parent].xy, b = g.nodes[l.child].xy, fr = (sec * 0.9 * 60 / Math.max(25, l.len) + i * 0.29) % 1; o.push(K.pt([a[0] + (b[0] - a[0]) * fr, a[1] + (b[1] - a[1]) * fr], { color: '#fef08a', r: 2.4, stroke: 'rgba(250,204,21,0.4)', sw: 3, z: 1 })); });
      if (P.tab === 'light') o.push(...P.lightFeats(sec));
      return o;
    });
  };

  /* ---------- solar ---------- */
  const pip = E.pip;
  P.roof = (b) => {   // panel grid on the roof: local axis = longest footprint edge, 1.13 × 2.28 m panels in rows 1.1 m apart, 1 m setback
    if (P._rc && P._rc.key === b.key) return P._rc.r;
    const xy = b.ring.map(K.xy), c = b.xy; let ax = [1, 0], best = 0;
    for (let i = 1; i < xy.length; i++) { const dx = xy[i][0] - xy[i - 1][0], dy = xy[i][1] - xy[i - 1][1], L = Math.hypot(dx, dy); if (L > best) { best = L; ax = [dx / L, dy / L]; } }
    const nx = [-ax[1], ax[0]], loc = xy.map((q) => [(q[0] - c[0]) * ax[0] + (q[1] - c[1]) * ax[1], (q[0] - c[0]) * nx[0] + (q[1] - c[1]) * nx[1]]);
    const inset = loc.map((q) => { const L = Math.hypot(q[0], q[1]) || 1; return [q[0] - q[0] / L * 1.0, q[1] - q[1] / L * 1.0]; });
    const xs = loc.map((q) => q[0]), ys = loc.map((q) => q[1]), cells = [], pw = 1.13, ph = 2.28, gx = 0.05, gy = 1.1;
    for (let y = Math.min(...ys) + 1; y + ph <= Math.max(...ys) - 1; y += ph + gy) for (let x = Math.min(...xs) + 1; x + pw <= Math.max(...xs) - 1; x += pw + gx) {
      const q = [[x, y], [x + pw, y], [x + pw, y + ph], [x, y + ph]]; if (q.every((v) => pip(v, inset))) cells.push(q);
    }
    cells.sort((p, q) => Math.hypot((p[0][0] + p[2][0]) / 2, (p[0][1] + p[2][1]) / 2 * 1.6) - Math.hypot((q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2 * 1.6));   // fill from the middle of the roof outward
    const toW = (q) => [c[0] + q[0] * ax[0] + q[1] * nx[0], c[1] + q[0] * ax[1] + q[1] * nx[1]];
    const r = { cells, loc, ax, nx, toW, max: cells.length }; P._rc = { key: b.key, r }; return r;
  };
  P.calc = (x) => {
    const kW = x.n * x.pw / 1000, day = kW * x.psh * x.eff / 100, month = day * 30.4, year = day * 365;
    const sav = month * (x.sc / 100 * x.tariff + (1 - x.sc / 100) * x.exp), capex = kW * 1000 * x.cost;
    return { kW, day, month, year, sav, capex, payback: sav > 0 ? capex / (sav * 12) : Infinity };
  };
  P.bld = (key) => U.d && (U.refreshNew(), U.d.byKey.get(key));
  P.solarFeats = (installedOnly) => {
    const out = [], s = st(), list = (s.solar || []).slice();
    const dr = draftOf(); if (!installedOnly && dr.bid && !list.some((x) => x.bid === dr.bid && x.editing)) list.push(Object.assign({ draft: true }, dr));
    for (const x of list) {
      const b = P.bld(x.bid); if (!b) continue; const R = P.roof(b), n = Math.min(x.n, R.max), top = Math.max(3, b.h);
      for (let i = 0; i < n; i++) out.push(K.pg(R.cells[i].map(R.toW), { kind: 'ext', color: x.draft ? '#38bdf8' : '#1d4ed8', height: top + 0.45, base: top + 0.05, top: 1 }));
      if (x.draft) out.push(K.ln(b.ring.map(K.xy), { color: '#22d3ee', w: 2.2, dash: 1 }));
    }
    return out;
  };
  P.svgRoof = (b, x) => {   // isometric building with panels, sun and shadow
    const R = P.roof(b), n = Math.min(x.n, R.max), loc = R.loc, h = Math.max(3, b.h), W = 360, H = 220, C = Math.cos(Math.PI / 6);
    const xs = loc.map((q) => q[0]), ys = loc.map((q) => q[1]), span = Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) + 8;
    const k = Math.min((W - 60) / (span * C), (H - 70) / (span * 0.5 + h * 1.0)), ox = W / 2, oy = H / 2 + h * k * 0.45 + 10;
    const P2 = (q, z) => [ox + (q[0] + q[1]) * C * k, oy + (q[0] - q[1]) * 0.5 * k - z * k];
    const path = (pts, z) => pts.map((q, i) => { const p = P2(q, z); return (i ? 'L' : 'M') + p[0].toFixed(1) + ' ' + p[1].toFixed(1); }).join('') + 'Z';
    let walls = '';
    for (let i = 1; i < loc.length; i++) { const a = loc[i - 1], bq = loc[i], nrm = (bq[1] - a[1]) - (bq[0] - a[0]); const A = P2(a, 0), B = P2(bq, 0), A2 = P2(a, h), B2 = P2(bq, h); const shade = nrm > 0 ? '#1e3a5f' : '#2b4a73'; walls += `<path d="M${A[0]} ${A[1]}L${B[0]} ${B[1]}L${B2[0]} ${B2[1]}L${A2[0]} ${A2[1]}Z" fill="${shade}" stroke="#0b1a2e" stroke-width=".4"/>`; }
    // windows on two faces
    const shadow = path(loc.map((q) => [q[0] + h * 0.45, q[1] - h * 0.25]), 0);
    let pan = '';
    for (let i = 0; i < n; i++) { const q = R.cells[i]; pan += `<path d="${path(q, h + 0.4)}" fill="url(#sPv)" stroke="#bfdbfe" stroke-width=".35"/>`; const m1 = [(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], m2 = [(q[3][0] + q[2][0]) / 2, (q[3][1] + q[2][1]) / 2], a = P2(m1, h + 0.41), b2 = P2(m2, h + 0.41); pan += `<path d="M${a[0]} ${a[1]}L${b2[0]} ${b2[1]}" stroke="#93c5fd" stroke-width=".3" opacity=".7"/>`; }
    const rd = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    return `<svg class="xt-psvg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(tr('panels'))}: ${n}">
      <defs><linearGradient id="sSky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#0b1a2e"/><stop offset="1" stop-color="#132b46"/></linearGradient>
      <linearGradient id="sPv" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#1e40af"/><stop offset=".55" stop-color="#2563eb"/><stop offset="1" stop-color="#60a5fa"/></linearGradient>
      <radialGradient id="sSun"><stop offset="0" stop-color="#fef9c3"/><stop offset=".4" stop-color="#fde047" stop-opacity=".9"/><stop offset="1" stop-color="#f59e0b" stop-opacity="0"/></radialGradient></defs>
      <rect width="${W}" height="${H}" fill="url(#sSky)"/>
      <circle cx="${W - 40}" cy="34" r="30" fill="url(#sSun)">${rd ? '' : '<animate attributeName="r" values="27;32;27" dur="4s" repeatCount="indefinite"/>'}</circle>
      ${[0, 1, 2].map((i) => `<line x1="${W - 60 - i * 6}" y1="${50 + i * 8}" x2="${ox + 20}" y2="${oy - h * k - 10 + i * 10}" stroke="#fde68a" stroke-width=".8" opacity=".25"/>`).join('')}
      <path d="${shadow}" fill="#020617" opacity=".45"/>${walls}<path d="${path(loc, h)}" fill="#475569" stroke="#94a3b8" stroke-width=".6"/>${pan}
      <text x="10" y="${H - 8}" class="xt-psvg-l">${n} × ${x.pw} W · ${Q.n(n * x.pw / 1000, 1)} kWp</text></svg>`;
  };

  /* ---------- smart lighting ---------- */
  P.street = () => {   // the longest named street in the selected district (citywide: near the centre)
    const d = U.d, sc = U.scope(), g = d.g, dist = sc.level === 'district' ? sc.district : sc.level === 'building' ? (d.byKey.get(sc.bkey) || {}).dist : null, key = (dist || 'city') + ':' + d._pk;
    if (P._st && P._st.key === key && P._st.d === d) return P._st.s;
    const x = dist && d.distById.get(dist), c = x ? x.c : [0, 0], R = x ? 1200 : 900, by = new Map();
    g.edges.forEach((e, i) => { if (!e.name) return; const m = [(g.nodes[e.a].xy[0] + g.nodes[e.b].xy[0]) / 2, (g.nodes[e.a].xy[1] + g.nodes[e.b].xy[1]) / 2]; if (Math.hypot(m[0] - c[0], m[1] - c[1]) > R) return; const o = by.get(e.name) || by.set(e.name, { len: 0, ed: [] }).get(e.name); o.len += e.len; o.ed.push(i); });
    let best = null; for (const [n, o] of by) if (!best || o.len > best.len) best = Object.assign({ name: n }, o);
    if (!best) { let bi = 0, bl = Infinity; g.edges.forEach((e, i) => { const m = g.nodes[e.a].xy, dd = Math.hypot(m[0] - c[0], m[1] - c[1]); if (dd < bl) { bl = dd; bi = i; } }); best = { name: '', len: g.edges[bi].len, ed: [bi] }; }
    const segs = best.ed.map((i) => [g.nodes[g.edges[i].a].xy, g.nodes[g.edges[i].b].xy]);
    const out = { name: best.name, len: best.len, segs }; P._st = { key, d, s: out }; P._lamps = null; return out;
  };
  P.cityLights = () => {   // citywide estimate: one lamp per 35 m of street, main roads at Traffic AI night flow, local streets 15 veh/h
    const d = U.d, L = st().light; if (P._cl && P._cl.d === d) return P._cl.v(L);
    let main = 0, local = 0; for (const e of d.g.edges) { if (/^(trunk|primary|secondary|motorway)/.test(e.cls || '')) main += e.len; else if (e.cls !== 'service') local += e.len; }
    const M = Q.M, segs = M ? M.traffic.segs : [], night = segs.length ? segs.reduce((t, x) => t + x.load, 0) / segs.length * (Q.S.trafficMode === 'offpeak' ? 1 : 0.62) * 0.1 : 60;
    const v = (L2) => { const occ = (a) => 1 - Math.exp(-a * 12 / 3600), nM = main / 35, nL = local / 35, conv = (nM + nL) * L2.w * L2.hours / 1000, smart = (nM * (L2.dim / 100 + (1 - L2.dim / 100) * occ(night)) + nL * (L2.dim / 100 + (1 - L2.dim / 100) * occ(15))) * L2.w * L2.hours / 1000; return { n: Math.round(nM + nL), conv, smart, saved: conv - smart, red: conv ? (conv - smart) / conv : 0, money: (conv - smart) * 30.4 * L2.tariff, night: Math.round(night) }; };
    P._cl = { d, v }; return v(L);
  };
  P.trafficNight = () => {   // Traffic AI: off-peak load on the nearest modelled road segment × 0.25
    const s = P.street(), M = Q.M; if (!M || !s.segs.length) return null; const m = s.segs[Math.floor(s.segs.length / 2)][0];
    let best = null, bd = Infinity; for (const x of M.traffic.segs) { const d = Math.hypot(x.xy[0] - m[0], x.xy[1] - m[1]); if (d < bd) { bd = d; best = x; } }
    if (!best) return null; const off = Q.S.trafficMode === 'offpeak' ? best.load : best.load * 0.62;
    return { v: Math.max(5, Math.round(off * 0.1)), name: best.name || s.name };
  };
  P.lightCalc = () => {
    const L = st().light, act = L.fromT && P.trafficNight() ? P.trafficNight().v : L.act;
    const conv = L.n * L.w * L.hours / 1000, occ = 1 - Math.exp(-act * 12 / 3600), smart = conv * (L.dim / 100 + (1 - L.dim / 100) * occ);
    return { act, conv, smart, saved: conv - smart, red: conv ? (conv - smart) / conv : 0, money: (conv - smart) * 30.4 * L.tariff, occ };
  };
  P.lampsOnStreet = () => {
    const s = P.street(), L = st().light, tot = s.segs.reduce((t, q) => t + Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]), 0), n = Math.max(2, Math.min(L.n, 200)), out = [];
    for (let i = 0; i < n; i++) { let dd = (i + 0.5) / n * tot; for (const q of s.segs) { const l = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]); if (dd <= l) { const t = dd / l, nx = (q[1][1] - q[0][1]) / (l || 1), ny = -(q[1][0] - q[0][0]) / (l || 1), sd = i % 2 ? 9 : -9; out.push({ p: [q[0][0] + (q[1][0] - q[0][0]) * t + nx * sd, q[0][1] + (q[1][1] - q[0][1]) * t + ny * sd], seg: q, t }); break; } dd -= l; } }
    return out;
  };
  P.lightFeats = (sec) => {
    const s = P.street(), C = P.lightCalc(), L = st().light, lamps = P._lamps && P._lampsKey === L.n + s.name ? P._lamps : (P._lamps = P.lampsOnStreet(), P._lampsKey = L.n + s.name, P._lamps);
    // agents: count ~ traffic, moving along the street segments (deterministic)
    const nA = Math.max(1, Math.min(12, Math.round(C.act / 60))), tot = s.segs.length, agents = [], out = [];
    for (let k = 0; k < nA; k++) { const fr = ((sec * 11 / Math.max(200, s.len)) + k / nA) % 1, si = Math.min(tot - 1, Math.floor(fr * tot)), q = s.segs[si], t = fr * tot - si; agents.push([q[0][0] + (q[1][0] - q[0][0]) * t, q[0][1] + (q[1][1] - q[0][1]) * t]); }
    for (const l of lamps) { const near = agents.some((a) => Math.hypot(a[0] - l.p[0], a[1] - l.p[1]) < 40), b = near ? 1 : L.dim / 100; out.push(K.pt(l.p, { color: '#fde68a', r: 3 + b * 9, stroke: 'rgba(253,230,138,' + (0.15 + b * 0.35).toFixed(2) + ')', sw: 4 + b * 8, opacity: 0.35 + b * 0.65, z: 6 })); }
    for (const a of agents) out.push(K.pt(a, { color: '#f8fafc', r: 3.2, stroke: '#38bdf8', sw: 1.4, z: 0.5 }));
    return out;
  };
  P.svgLight = () => {   // animated street in the panel; brightness follows passing cars
    const C = P.lightCalc(), L = st().light, rd = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches, n = 9;
    let lamps = ''; for (let i = 0; i < n; i++) { const x = 20 + i * 40; lamps += `<g class="sl-l" data-x="${x}"><rect x="${x - 1}" y="40" width="2" height="62" fill="#64748b"/><path d="M${x} 40 h10" stroke="#64748b" stroke-width="2"/><circle cx="${x + 10}" cy="42" r="4" fill="#fde68a" class="sl-b" opacity="${(L.dim / 100).toFixed(2)}"/><path class="sl-cone" d="M${x + 4} 44 L${x - 14} 118 L${x + 34} 118 L${x + 16} 44Z" fill="url(#slCone)" opacity="${(L.dim / 100 * 0.8).toFixed(2)}"/></g>`; }
    const cars = Math.max(1, Math.min(4, Math.round(C.act / 120)));
    let cs = ''; for (let k = 0; k < cars; k++) cs += `<g class="sl-car" data-k="${k}"><rect x="-9" y="110" width="18" height="6" rx="2" fill="#e2e8f0"/><circle cx="8" cy="113" r="1.5" fill="#fef08a"/></g>`;
    return `<svg class="xt-bsvg sl" viewBox="0 0 360 130" role="img" aria-label="${esc(tr('smart'))}"><defs><linearGradient id="slCone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fde68a" stop-opacity=".7"/><stop offset="1" stop-color="#fde68a" stop-opacity="0"/></linearGradient></defs>
      <rect width="360" height="130" fill="#050b16"/><rect y="104" width="360" height="26" fill="#111827"/><path d="M0 118 H360" stroke="#475569" stroke-dasharray="10 8"/>${lamps}${cs}${rd ? '' : ''}</svg>`;
  };
  let slRaf = 0;
  P.animSvg = () => {
    cancelAnimationFrame(slRaf); const svg = $('#enLight svg'); if (!svg) return;
    const L = st().light, C = P.lightCalc(), cars = $$('.sl-car', svg), lamps = $$('.sl-l', svg), t0 = performance.now(), rd = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const lvl = lamps.map(() => L.dim / 100);
    const tick = (now) => {
      if (!document.body.contains(svg)) return; const t = (now - t0) / 1000;
      const xs = cars.map((c, k) => ((t * 70 + k * 360 / cars.length) % 420) - 30);
      cars.forEach((c, k) => c.setAttribute('transform', `translate(${xs[k].toFixed(1)} 0)`));
      lamps.forEach((l, i) => { const x = +l.dataset.x + 10, near = xs.some((cx) => Math.abs(cx - x) < 45), tgt = near ? 1 : L.dim / 100; lvl[i] += (tgt - lvl[i]) * 0.12; $('.sl-b', l).setAttribute('opacity', lvl[i].toFixed(2)); $('.sl-cone', l).setAttribute('opacity', (lvl[i] * 0.8).toFixed(2)); });
      if (!rd) slRaf = requestAnimationFrame(tick);
    };
    slRaf = requestAnimationFrame(tick);
  };

  /* ---------- water–energy link (shared by both modules) ---------- */
  U.linkHtml = (from) => {
    if (!U.d) return ''; const WS = U.waterState(), s = st(), S = P.stats(), cutPump = s.failOn && S.PS.dead.has(U.d.pumpTf);
    const pumpState = cutPump ? (s.backup ? 'pumpBackup' : 'pumpOff') : 'pumpOn', rd = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const towerLeft = WS.pumpOff ? Math.max(0, WS.towerH - WS.outH) : WS.towerH, fl = (on, c) => `stroke="${on ? c : '#334155'}" ${on && !rd ? 'stroke-dasharray="6 6" class="wd-flow"' : ''}`;
    const powerOk = !cutPump, genOn = cutPump && s.backup, pumpRun = !WS.pumpOff, dry = WS.affB.length && WS.cause === 'power';
    return `<section class="xt-card"><h4>${esc(tr('link'))} ${K.tag('demo', tr('demoNet'))}</h4><p class="xt-sm">${esc(tr('linkSub'))}</p>
      <svg class="wd" viewBox="0 0 360 150" role="img" aria-label="${esc(tr('link'))}"><rect width="360" height="150" rx="12" fill="#06101f"/>
        <g class="wd-n" data-lk="sub" tabindex="0" role="button" aria-label="${esc(tr('subst'))}"><rect x="10" y="20" width="56" height="34" rx="6" fill="#0e7490" stroke="#67e8f9"/><text x="38" y="41" text-anchor="middle" class="wd-t">⚡ ${esc(tr('subst').split(' ')[0])}</text></g>
        <path d="M66 37 H120" fill="none" stroke-width="3" ${fl(powerOk, '#facc15')}/>
        <g class="wd-n" data-lk="tf" tabindex="0" role="button" aria-label="${esc(U.d.pumpTf)}"><rect x="120" y="22" width="40" height="30" rx="6" fill="${powerOk ? '#155e75' : '#7f1d1d'}" stroke="${powerOk ? '#22d3ee' : '#ef4444'}"/><text x="140" y="41" text-anchor="middle" class="wd-t">${U.d.pumpTf}</text></g>
        <g class="wd-n" data-lk="gen" tabindex="0" role="button" aria-label="${esc(tr('backup'))}"><rect x="120" y="96" width="40" height="30" rx="6" fill="${genOn ? '#166534' : '#1f2937'}" stroke="${genOn ? '#22c55e' : '#475569'}"/><text x="140" y="115" text-anchor="middle" class="wd-t">⛽ ${genOn ? 'ON' : 'OFF'}</text></g>
        <path d="M160 37 C 180 37, 185 70, 200 70" fill="none" stroke-width="3" ${fl(powerOk, '#facc15')}/><path d="M160 111 C 180 111, 185 80, 200 80" fill="none" stroke-width="3" ${fl(genOn, '#22c55e')}/>
        <g><rect x="200" y="58" width="40" height="34" rx="6" fill="${pumpRun ? '#0284c7' : '#334155'}" stroke="#7dd3fc"/><circle cx="220" cy="75" r="8" fill="none" stroke="#e0f2fe" stroke-width="1.5">${pumpRun && !rd ? '<animateTransform attributeName="transform" type="rotate" from="0 220 75" to="360 220 75" dur="2s" repeatCount="indefinite"/>' : ''}</circle></g>
        <path d="M240 75 H270" fill="none" stroke-width="3" ${fl(pumpRun, '#22d3ee')}/>
        <g><rect x="276" y="40" width="10" height="50" fill="#64748b"/><rect x="266" y="20" width="30" height="24" rx="8" fill="#0c4a6e" stroke="#7dd3fc"/><rect x="268" y="${22 + 20 * (1 - Math.min(1, towerLeft / Math.max(1, WS.towerH)))}" width="26" height="${20 * Math.min(1, towerLeft / Math.max(1, WS.towerH))}" rx="5" fill="#38bdf8" opacity=".8"/></g>
        <path d="M296 32 C 320 32, 320 75, 330 75" fill="none" stroke-width="3" ${fl(!dry, '#22d3ee')}/>
        <g><rect x="318" y="88" width="32" height="40" rx="4" fill="${dry ? '#7f1d1d' : '#1e3a8a'}" stroke="${dry ? '#ef4444' : '#60a5fa'}"/>${[0, 1, 2].map((i) => `<rect x="${323 + (i % 3) * 8}" y="95" width="5" height="5" fill="${dry ? '#450a0a' : '#fde68a'}"/>`).join('')}</g>
        <text x="200" y="110" class="wd-s">${esc(tr(pumpState))}</text></svg>
      <div class="xt-stats">
        ${K.stat(tr('outage'), Q.n(WS.outH, 1) + ' <em>' + esc(tr('h')) + '</em>', '', WS.outH ? 'warm' : 'good')}
        ${K.stat(tr('towerLeft'), Number.isFinite(towerLeft) ? Q.n(towerLeft, 1) + ' <em>' + esc(tr('h')) + '</em>' : '∞', Q.n(U.TOWER_M3) + ' м³', towerLeft < 2 ? 'bad' : 'cool')}
        ${K.stat(tr('dry'), Q.n(WS.cause === 'power' ? WS.affB.length : 0), esc(tr(pumpState)), dry ? 'bad' : 'good')}
        ${K.stat(tr('affR'), Q.n(WS.cause === 'power' ? WS.affB.reduce((t, b) => t + b.pop, 0) : 0), esc(tr('est')), dry ? 'warm' : '')}
      </div>
      <div class="xt-acts"><button class="xt-btn pri dngp" data-lka="cut">${esc(tr('cut'))}</button>${K.toggle('lkBackup' + from, tr('backup'), s.backup)}<button class="xt-btn" data-lka="restore">${esc(tr('restoreAll'))}</button></div>
      ${K.slider('lkRepair' + from, tr('repair'), s.repair, 1, 24, 1, s.repair + ' ' + tr('h'))}
      <p class="xt-sm">${esc(tr('linkDemo'))}</p></section>`;
  };
  U.linkForm = (host) => { if (host) host.innerHTML = ''; };
  U.linkBind = (el, from) => {
    const s = st(), redo = () => { Q.save(); Q.refreshView(); };
    $$('[data-lka="cut"]', el).forEach((b) => b.onclick = () => { s.fail = { kind: 'tf', id: U.d.pumpTf }; s.failOn = true; restoreT = 0; redo(); Q.notify(tr('nFail', { n: P.stats().darkB.length }), 'warn'); });
    $$('[data-lka="restore"]', el).forEach((b) => b.onclick = () => { s.failOn = false; s.backup = false; restoreT = performance.now(); redo(); Q.notify(tr('nRestore'), 'ok'); });
    const bk = $('#lkBackup' + from, el); if (bk) bk.onchange = (e) => { s.backup = e.target.checked; redo(); };
    const rp = $('#lkRepair' + from, el); if (rp) { rp.oninput = () => { K.sliderFill(rp); $('#lkRepair' + from + 'O', el).textContent = rp.value + ' ' + tr('h'); }; rp.onchange = () => { s.repair = +rp.value; redo(); }; }
    $$('[data-lk]', el).forEach((n) => n.onclick = () => { const k = n.dataset.lk; if (k === 'gen') { s.backup = !s.backup; redo(); } else if (k === 'tf') { s.fail = { kind: 'tf', id: U.d.pumpTf }; s.failOn = !s.failOn; if (!s.failOn) restoreT = performance.now(); redo(); } else Q.open('energy'); });
  };

  /* ---------- panel ---------- */
  const diagram = (S) => {   // city: ring of substations; district/building: ring of its transformers around their substation
    const d = U.d, s = st(), sc = U.scope(), rd = G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dist = sc.level === 'district' ? sc.district : sc.level === 'building' ? (d.byKey.get(sc.bkey) || {}).dist : null;
    const nodes = dist ? d.tf.filter((t) => t.dist === dist).sort((a, b) => b.kw - a.kw).slice(0, 16).map((t) => ({ id: t.id, kind: 'tf', kw: t.kw, off: S.PS.dead.has(t.id), sel: s.fail && s.fail.kind === 'tf' && s.fail.id === t.id, pump: t.id === d.pumpTf }))
      : d.subs.map((x, i) => { const tfs = d.tf.filter((t) => t.sub === i); return { id: x.id, kind: 'sub', kw: tfs.reduce((a, t) => a + t.kw, 0), off: tfs.length && tfs.every((t) => S.PS.dead.has(t.id)), part: tfs.some((t) => S.PS.dead.has(t.id)), sel: s.fail && s.fail.kind === 'sub' && s.fail.id === x.id }; });
    const n = nodes.length || 1, mx = Math.max(1, ...nodes.map((x) => x.kw));
    let g = '';
    nodes.forEach((t, i) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2, x = 220 + Math.cos(a) * 105, y = 85 + Math.sin(a) * 62, col = t.off ? '#ef4444' : t.part ? '#f97316' : '#facc15';
      g += `<path d="M120 85 Q ${(120 + x) / 2} ${(85 + y) / 2 - 18} ${x} ${y}" fill="none" stroke="${col}" stroke-width="${1 + 3 * t.kw / mx}" ${t.off || rd ? '' : 'stroke-dasharray="4 7" class="wd-flow"'} opacity=".85"/>
        <g class="wd-n" data-tf="${t.id}" data-kind="${t.kind}" tabindex="0" role="button" aria-label="${t.id}"><circle cx="${x}" cy="${y}" r="13" fill="${t.off ? '#450a0a' : t.sel ? '#155e75' : '#0b2a3a'}" stroke="${t.off ? '#ef4444' : t.sel ? '#22d3ee' : '#38bdf8'}" stroke-width="${t.sel ? 2.4 : 1.4}"/><text x="${x}" y="${y + 3}" text-anchor="middle" class="wd-t">${t.id}</text>${t.pump ? `<text x="${x}" y="${y + 24}" text-anchor="middle" class="wd-s">⛲</text>` : ''}</g>`;
    });
    return `<svg class="wd" viewBox="0 0 360 170" role="img" aria-label="${esc(tr('diag'))}"><rect width="360" height="170" rx="12" fill="#06101f"/>
      <g class="wd-n" data-tf="sub" tabindex="0" role="button" aria-label="${esc(tr('subst'))}"><rect x="76" y="66" width="44" height="38" rx="7" fill="#0e7490" stroke="#67e8f9"/><path d="M98 72 l-6 12 h8 l-6 12" stroke="#fef08a" stroke-width="2.2" fill="none"/></g>
      <text x="98" y="118" text-anchor="middle" class="wd-s">${esc(dist ? U.dName(d.distById.get(dist)).slice(0, 16) : tr('subst') + ' ×' + d.subs.length)}</text>${g}
      <text x="12" y="160" class="wd-s">${S.darkB.length ? '⚠ ' + Q.n(S.darkB.length) + ' / ' + Q.n(d.all.length) : '✓ ' + Q.n(d.all.length)}</text></svg>`;
  };
  const tabs = () => `<div class="xt-tabs" role="tablist">${['grid', 'sun', 'light', 'link'].map((k) => `<button role="tab" data-et="${k}" class="${P.tab === k ? 'on' : ''}" aria-selected="${P.tab === k}">${esc(tr('t_' + k))}</button>`).join('')}</div>`;
  const selTxt = () => { const s = st(); if (!s.fail) return tr('noSel'); if (s.fail.kind === 'tf' || s.fail.kind === 'sub') return tr('selT', { id: s.fail.id }); const l = U.d.power.links.get(s.fail.node); return tr('selL', { n: (l && l.name) || '—' }); };

  Q.views.energy = {
    sub: null,
    form: () => {
      const s = st(), d = U.d;
      const head = `<section class="xt-hero"><div class="xt-hero-t"><span class="xt-eye xt-eye-e">${esc(tr('hero'))}</span><p>${esc(tr('sub'))}</p></div><div class="xt-tags">${K.tag('demo', tr('demoNet'))}${d ? K.tag(d.kind === 'osm' ? 'ver' : 'demo', d.kind === 'osm' ? tr('osmB') : tr('demoB')) : ''}</div></section>${tabs()}${U.d && P.tab !== 'link' ? U.scopeBar() : ''}`;
      if (!d) return `<div class="xt xt-e">${head}<p class="xt-sm">${esc(U.tr('loadingC'))}… <b id="uProg">${U.prog ? U.prog[0] + ' / ' + U.prog[1] : ''}</b></p></div>`;
      if (P.tab === 'grid') return `<div class="xt xt-e">${head}<div class="xt-diag" id="eDiag"></div>
        <section class="xt-card">
          ${K.slider('eRep', tr('repair'), s.repair, 1, 24, 1, s.repair + ' ' + tr('h'))}
          ${K.slider('eCrew', tr('crew'), s.crew, 10, 60, 5, s.crew + ' ' + tr('kmh'))}
          <p class="xt-sm" id="eSel">${esc(selTxt())}</p>
          <div class="xt-row"><button class="xt-btn ghost${P.picking ? ' pri' : ''}" id="ePick">${esc(P.picking ? tr('picking') : tr('pick'))}</button></div>
          <div class="xt-acts"><button class="xt-btn pri dngp" id="eFail">${esc(tr('fail'))}</button><button class="xt-btn" id="eRestore">${esc(tr('restore'))}</button></div></section></div>`;
      if (P.tab === 'sun') {
        const x = draftOf(), b = x.bid && P.bld(x.bid), R = b ? P.roof(b) : null;
        return `<div class="xt xt-e">${head}<div class="xt-diag" id="eRoof">${b ? P.svgRoof(b, x) : `<div class="xt-empty">${esc(tr('noBld'))}</div>`}</div>
          <section class="xt-card"><p class="xt-sm">${b ? esc(tr('bldInfo', { a: Q.n(b.area), l: b.levels, m: R.max })) : esc(tr('noBld'))}</p>
            <div class="xt-row"><button class="xt-btn ghost${P.sunPick ? ' pri' : ''}" id="sPick">${esc(P.sunPick ? tr('sunPicking') : tr('sunPick'))}</button></div>
            ${K.slider('sN', tr('panels'), x.n, 5, 100, 1, Math.min(x.n, R ? R.max : 100) + (R && x.n > R.max ? ' / ' + R.max : ''), R && x.n > R.max ? tr('roofFull', { m: R.max }) : '')}
            ${K.slider('sPw', tr('pw'), x.pw, 250, 700, 10, x.pw + ' W')}
            ${K.slider('sPsh', tr('psh'), x.psh, 1, 8, 0.1, Q.n(x.psh, 1) + ' ' + tr('h'))}
            ${K.slider('sTar', tr('tariff'), x.tariff, 10, 60, 0.5, Q.n(x.tariff, 1) + ' ₸/кВт·сағ')}
            ${K.slider('sEff', tr('eff'), x.eff, 50, 95, 1, x.eff + '%')}
            ${K.slider('sCost', tr('cost'), x.cost, 150, 800, 10, x.cost + ' ₸/W')}
            ${K.slider('sSc', tr('selfc'), x.sc, 10, 100, 5, x.sc + '%')}
            ${K.slider('sExp', tr('exp'), x.exp, 0, 40, 0.5, Q.n(x.exp, 1) + ' ₸/кВт·сағ')}
            <div class="xt-acts">
              <button class="xt-btn pri" id="sInst"${x.edit ? ' hidden' : ''}>${esc(tr('install'))}</button>
              <button class="xt-btn${x.edit ? ' pri' : ''}" id="sSave">${esc(tr('save'))}</button>
              ${x.edit ? `<button class="xt-btn dng" id="sDelE">${esc(tr('del'))}</button>` : ''}
              <button class="xt-btn ghost" id="sReset">${esc(tr('reset'))}</button></div>
            <p class="xt-sm">${esc(tr('sunFormula'))}</p></section>
          <section class="xt-card"><h4>${esc(tr('installed'))}</h4><div id="sList"></div></section></div>`;
      }
      if (P.tab === 'light') {
        const L = s.light, T = P.trafficNight();
        return `<div class="xt xt-e">${head}<div class="xt-diag" id="enLight">${P.svgLight()}</div>
          <section class="xt-card">
            ${K.slider('lN', tr('ln'), L.n, 10, 300, 5, Q.n(L.n))}
            ${K.slider('lW', tr('lw'), L.w, 30, 250, 5, L.w + ' W')}
            ${K.slider('lH', tr('lh'), L.hours, 6, 14, 0.5, Q.n(L.hours, 1) + ' ' + tr('h'))}
            ${K.slider('lDim', tr('ldim'), L.dim, 10, 80, 5, L.dim + '%')}
            ${K.toggle('lFromT', tr('fromT'), L.fromT)}
            ${L.fromT && T ? `<p class="xt-sm">${esc(tr('fromTNote', { s: T.name || P.street().name, v: Q.n(T.v) }))}</p>` : K.slider('lAct', tr('lact'), L.act, 0, 1000, 10, L.act + ' ' + tr('perH'))}
            ${K.slider('lTar', tr('tariff'), L.tariff, 10, 60, 0.5, Q.n(L.tariff, 1) + ' ₸/кВт·сағ')}
            <p class="xt-sm">${esc(tr('lNote'))}</p></section></div>`;
      }
      return `<div class="xt xt-e">${head}</div>`;
    },
    bind: (el) => {
      const s = st();
      if (Q.map && Q.map.setTheme && s.night) Q.map.setTheme('night');   // cinematic night while the module is open
      $$('[data-et]', el).forEach((b) => b.onclick = () => { P.tab = b.dataset.et; P.picking = false; P.sunPick = false; Q.refreshView(true); });
      if (!U.d) { Promise.resolve(U.ensure()).then((d) => { if (!d) return; if (Q.S.view === 'energy') { Q.refreshView(true); U.fitScope(); } }); return; }
      U.hideBuildings(true);
      if (!s.fail) s.fail = P.autoFail();
      U.bindScope(el, () => { if (!s.failOn) s.fail = P.autoFail(); Q.save(); });
      U.onMove(() => { if (Q.S.view === 'energy') P.draw(); });
      const sl = (id, obj, key, fmt, live) => { const i = $('#' + id, el); if (!i) return; i.oninput = () => { obj[key] = +i.value; K.sliderFill(i); $('#' + id + 'O', el).innerHTML = fmt(+i.value); if (live) P.live(); }; i.onchange = () => { Q.save(); Q.refreshView(P.tab === 'sun'); }; };
      sl('eRep', s, 'repair', (v) => v + ' ' + tr('h'), true); sl('eCrew', s, 'crew', (v) => v + ' ' + tr('kmh'), true);
      const x = draftOf(), b = x.bid && P.bld(x.bid), R = b ? P.roof(b) : null;
      sl('sN', x, 'n', (v) => Math.min(v, R ? R.max : 100) + (R && v > R.max ? ' / ' + R.max : ''), true); sl('sPw', x, 'pw', (v) => v + ' W', true); sl('sPsh', x, 'psh', (v) => Q.n(v, 1) + ' ' + tr('h'), true);
      sl('sTar', x, 'tariff', (v) => Q.n(v, 1) + ' ₸/кВт·сағ', true); sl('sEff', x, 'eff', (v) => v + '%', true); sl('sCost', x, 'cost', (v) => v + ' ₸/W', true); sl('sSc', x, 'sc', (v) => v + '%', true); sl('sExp', x, 'exp', (v) => Q.n(v, 1) + ' ₸/кВт·сағ', true);
      const L = s.light; sl('lN', L, 'n', (v) => Q.n(v), true); sl('lW', L, 'w', (v) => v + ' W', true); sl('lH', L, 'hours', (v) => Q.n(v, 1) + ' ' + tr('h'), true); sl('lDim', L, 'dim', (v) => v + '%', true); sl('lAct', L, 'act', (v) => v + ' ' + tr('perH'), true); sl('lTar', L, 'tariff', (v) => Q.n(v, 1) + ' ₸/кВт·сағ', true);
      const ft = $('#lFromT', el); if (ft) ft.onchange = (e) => { L.fromT = e.target.checked; Q.save(); Q.refreshView(true); };
      const pk = $('#ePick', el); if (pk) pk.onclick = () => { P.picking = !P.picking; if (P.picking) Q.notify(tr('nPick'), 'info'); Q.refreshView(true); };
      const fl = $('#eFail', el); if (fl) fl.onclick = P.fail;
      const rs = $('#eRestore', el); if (rs) rs.onclick = P.restore;
      const sp = $('#sPick', el); if (sp) sp.onclick = () => { P.sunPick = !P.sunPick; if (P.sunPick) Q.notify(tr('nPickB'), 'info'); Q.refreshView(true); };
      const si = $('#sInst', el); if (si) si.onclick = P.install;
      const sv = $('#sSave', el); if (sv) sv.onclick = P.saveSun;
      const sd = $('#sDelE', el); if (sd) sd.onclick = () => P.delSun(x.edit);
      const sr = $('#sReset', el); if (sr) sr.onclick = () => { const keep = { bid: x.bid, edit: x.edit }; s.draft = Object.assign({}, SUN, keep); Q.save(); Q.refreshView(true); };
      if (P.tab === 'light') setTimeout(P.animSvg, 0);
    },
    results: () => {
      if (!U.d) return '';
      const s = st(), S = P.stats(), AN = P.tab === 'link' ? '' : P.analysis(S);
      setTimeout(() => { P.draw(); const dg = $('#eDiag'); if (dg) { dg.innerHTML = diagram(S); P.bindDiag(); } const sl = $('#eSel'); if (sl) sl.textContent = selTxt(); P.list(); }, 0);
      if (P.tab === 'grid') return `<div class="xt xt-e">${AN}<section class="xt-card xt-res"><h4>${esc(s.failOn ? tr('failed') : tr('ok'))} ${K.tag('sim', tr('sim'))}</h4>
        <div class="xt-stats">
          ${K.stat(tr('noPow'), Q.n(S.darkB.length), '/ ' + Q.n(U.d.all.length), S.darkB.length ? 'bad' : 'good')}
          ${K.stat(tr('served'), Q.pct(S.served, 1), '', S.served < 0.999 ? 'bad' : 'good')}
          ${K.stat(tr('affR'), Q.n(S.pop), esc(tr('est')), S.pop ? 'warm' : 'good')}
          ${K.stat(tr('ens'), Q.n(S.ens) + ' <em>' + esc(tr('kwh')) + '</em>', Q.n(S.kwCut) + ' ' + esc(tr('kw')), S.ens ? 'warm' : '')}
          ${K.stat(tr('rec'), s.failOn ? Q.n(S.hrs, 1) + ' <em>' + esc(tr('h')) + '</em>' : '—', '', s.failOn ? 'cool' : '')}
          ${K.stat(tr('peak'), Q.n(S.peak) + ' <em>' + esc(tr('kw')) + '</em>', esc(tr('est')), 'cool')}
        </div><div class="xt-gauge e"><i style="width:${(S.served * 100).toFixed(1)}%"></i></div><p class="xt-sm">${esc(tr('recNote'))}</p></section>
        <section class="xt-card"><h4>${esc(tr('gridStats'))} ${K.tag('demo', tr('demoNet'))}</h4>
          <div class="xt-kv"><span>${esc(tr('tfs'))}</span><b>${U.d.tf.length}</b></div><div class="xt-kv"><span>${esc(tr('feeders'))}</span><b>${Q.n(S.km, 1)} км</b></div></section></div>`;
      if (P.tab === 'sun') {
        const x = draftOf(), b = x.bid && P.bld(x.bid); if (!b) return `<div class="xt xt-e">${AN}</div>`;
        const R = P.roof(b), C = P.calc(Object.assign({}, x, { n: Math.min(x.n, R.max) }));
        return `<div class="xt xt-e">${AN}<section class="xt-card xt-res"><h4>${esc(tr('kWp'))} ${K.tag('est', tr('est'))}</h4><div class="xt-stats">
          ${K.stat(tr('kWp'), Q.n(C.kW, 1) + ' <em>kWp</em>', Math.min(x.n, R.max) + ' × ' + x.pw + ' W', 'cool')}
          ${K.stat(tr('day'), Q.n(C.day, 1) + ' <em>' + esc(tr('kwh')) + '</em>', '', 'warm')}
          ${K.stat(tr('month'), Q.n(C.month) + ' <em>' + esc(tr('kwh')) + '</em>', Q.n(C.year) + ' ' + esc(tr('kwh')) + ' / ' + esc(tr('year').toLowerCase()))}
          ${K.stat(tr('savM'), Q.kzt(C.sav), esc(tr('est')), 'good')}
          ${K.stat(tr('capex'), Q.kzt(C.capex), esc(tr('est')))}
          ${K.stat(tr('payback'), Number.isFinite(C.payback) ? Q.n(C.payback, 1) + ' <em>' + esc(tr('yrs')) + '</em>' : '—', '', C.payback < 8 ? 'good' : 'warm')}
        </div>${K.bars([0.25, 0.35, 0.55, 0.75, 0.95, 1.05, 1.08, 1.0, 0.85, 0.6, 0.35, 0.22].map((m, i) => ({ a: C.month * m, t: (i + 1) + ': ' + Q.n(C.month * m) + ' kWh', hi: i === 6 })), { label: tr('month'), ticks: [[0, '1'], [3, '4'], [6, '7'], [9, '10'], [11, '12']] })}</section></div>`;
      }
      if (P.tab === 'light') {
        const C = P.lightCalc(), mx = Math.max(C.conv, 0.001);
        setTimeout(P.animSvg, 0);
        const CL = P.cityLights();
        return `<div class="xt xt-e">${AN}<section class="xt-card xt-res"><h4>${esc(tr('smart'))} ${K.tag('sim', tr('sim'))}</h4><p class="xt-sm">${esc(tr('streetL', { s: P.street().name || '—' }))}</p><div class="xt-stats">
          ${K.stat(tr('conv'), Q.n(C.conv, 1) + ' <em>' + esc(tr('perNight')) + '</em>', '', 'warm')}
          ${K.stat(tr('smart'), Q.n(C.smart, 1) + ' <em>' + esc(tr('perNight')) + '</em>', esc(tr('occ', { p: Q.pct(C.occ, 0) })), 'cool')}
          ${K.stat(tr('saved'), Q.n(C.saved * 30.4) + ' <em>' + esc(tr('kwh')) + '</em>', '/ ай', 'good')}
          ${K.stat(tr('savM2'), Q.kzt(C.money), esc(tr('est')), 'good')}
          ${K.stat(tr('red'), Q.pct(C.red, 0), Q.n(C.act) + ' ' + esc(tr('perH')), 'good')}
        </div><div class="xt-hb"><div><span>${esc(tr('conv'))}</span><i><b style="width:100%;background:linear-gradient(90deg,#f59e0b,#f97316)"></b></i><em>${Q.n(C.conv, 0)}</em></div><div class="on"><span>${esc(tr('smart'))}</span><i><b style="width:${(C.smart / mx * 100).toFixed(1)}%"></b></i><em>${Q.n(C.smart, 0)}</em></div></div></section>
          <section class="xt-card"><h4>${esc(tr('cityL'))} ${K.tag('est', tr('est'))}</h4><div class="xt-stats">
            ${K.stat(tr('ln'), Q.n(CL.n), Q.n(CL.night) + ' ' + esc(tr('perH')), 'cool')}${K.stat(tr('conv'), Q.n(CL.conv) + ' <em>' + esc(tr('perNight')) + '</em>', '', 'warm')}
            ${K.stat(tr('smart'), Q.n(CL.smart) + ' <em>' + esc(tr('perNight')) + '</em>', Q.pct(CL.red, 0), 'good')}${K.stat(tr('savM2'), Q.kzt(CL.money), esc(tr('est')), 'good')}</div></section></div>`;
      }
      return `<div class="xt xt-e">${U.linkHtml('energy')}</div>`;
    },
    bindResults: (el) => { if (P.tab === 'link') U.linkBind(el, 'energy'); U.bindTop(el); },
    onMapClick: (e) => {
      if (!U.d) return false; const s = st(), xy = K.xy(e.lngLat), g = U.d.g;
      if (P.tab === 'sun' && !P.picking) {
        const b = U.bldAt(xy); if (!b) return P.sunPick;
        if (P.roof(b).max < 5) { Q.notify(tr('unsuitable'), 'warn'); return true; }
        const x = draftOf(); if (x.edit) { const inst = s.solar.find((q) => q.id === x.edit); if (!inst || inst.bid !== b.key) x.edit = null; }
        x.bid = b.key; U.setScope('building', b.key); P.sunPick = false; Q.save(); Q.refreshView(true); return true;
      }
      if (P.picking) {
        const t = U.near(xy, U.d.tfi.near(xy, 600), (q) => q.xy, 16); if (t) { s.fail = { kind: 'tf', id: t.id }; s.failOn = false; P.picking = false; Q.save(); Q.refreshView(true); return true; }
        const mpp = Q.map && Q.map.mpp ? Q.map.mpp() : 2; let best = null, bd = 30 * mpp;
        for (const l of U.d.power.li.near(xy, Math.max(300, bd))) { const dd = U.distSeg(xy, g.nodes[l.parent].xy, g.nodes[l.child].xy); if (dd < bd) { bd = dd; best = l; } }
        if (best) { s.fail = { kind: 'link', node: best.child }; s.failOn = false; P.picking = false; Q.save(); Q.refreshView(true); }
        return true;
      }
      if (U.pickScope(xy)) { if (!s.failOn) s.fail = P.autoFail(); Q.save(); Q.refreshView(true); return true; }
      return false;
    },
    leave: () => { P.picking = false; P.sunPick = false; cancelAnimationFrame(slRaf); K.stop('energy'); K.set('tool', []); K.set('uheatE', []); U.hideBuildings(false); if (Q.map && Q.map.setTheme) Q.map.setTheme(Q.S.theme); }
  };
  P.analysis = (S) => {   // building · district · city: demand, solar and savings from the same per-building values
    const s = st(), sc = U.scope(), list = U.scoped(sc), d = U.d, set = new Set(list.map((b) => b.key));
    const kw = list.reduce((t, b) => t + b.kw, 0), kwh = list.reduce((t, b) => t + U.kwhOf(b), 0), dark = list.filter((b) => S.PS.dead.has(b.tf)).length, newN = list.filter((b) => b.src === 'new').length;
    const sol = (s.solar || []).filter((x) => set.has(x.bid)).reduce((t, x) => { const b = P.bld(x.bid), n = b ? Math.min(x.n, P.roof(b).max) : x.n, C = P.calc(Object.assign({}, x, { n })); return { day: t.day + C.day, sav: t.sav + C.sav }; }, { day: 0, sav: 0 });
    const CL = P.cityLights(), lightSave = sc.level === 'city' ? CL.saved : 0;
    let body;
    if (sc.level === 'building') {
      const b = list[0]; if (!b) return `<section class="xt-card"><p class="xt-sm">${esc(U.tr('noBld'))}</p></section>`;
      body = U.bldCard(b, `<div class="xt-kv"><span>${esc(tr('anKw'))}</span><b>${Q.n(b.kw, 1)} ${esc(tr('kw'))} · ${Q.n(U.kwhOf(b))} ${esc(tr('kwh'))}/тәу</b></div><div class="xt-kv"><span>${esc(tr('tfs'))}</span><b>${esc(b.tf)} · ${esc((d.subs[(d.tfById.get(b.tf) || {}).sub] || {}).id || '')}</b></div>${sol.day ? `<div class="xt-kv"><span>${esc(tr('anSolar'))}</span><b>${Q.n(sol.day, 1)} ${esc(tr('kwh'))}/тәу</b></div>` : `<p class="xt-sm">${esc(tr('anHint'))}</p>`}${S.PS.dead.has(b.tf) ? `<div class="xt-msg bad">${esc(tr('failed'))}</div>` : ''}`);
    } else {
      body = `<div class="xt-stats">${K.stat(tr('anKw'), kw > 5000 ? Q.n(kw / 1000, 1) + ' <em>' + esc(tr('mw')) + '</em>' : Q.n(kw) + ' <em>' + esc(tr('kw')) + '</em>', esc(U.tr('est')), 'warm')}${K.stat(tr('anKwh'), Q.n(kwh / 1000, 1) + ' <em>МВт·сағ</em>', Q.n(kwh * 30.4 / 1e6, 2) + ' ГВт·сағ / ай', 'cool')}
        ${K.stat(tr('anSolar'), Q.n(sol.day, 1) + ' <em>' + esc(tr('kwh')) + '</em>', (s.solar || []).filter((x) => set.has(x.bid)).length + ' / тәу', sol.day ? 'good' : '')}${K.stat(tr('anNet'), Q.n(Math.max(0, kwh - sol.day) / 1000, 1) + ' <em>МВт·сағ</em>', '')}
        ${K.stat(tr('anSave'), Q.kzt(sol.sav + (sc.level === 'city' ? CL.money : 0)), sc.level === 'city' ? esc(tr('cityL')) : '', 'good')}${K.stat(tr('anB'), Q.n(list.length), (dark ? '⚠ ' + Q.n(dark) + ' · ' : '') + (newN ? esc(U.tr('newB', { n: newN })) : ''), dark ? 'bad' : newN ? 'good' : '')}</div>
        <div class="xt-sub"><h5>${esc(U.tr('byCat'))}</h5>${U.catBars(list, (b) => b.kw, (v) => Q.n(v) + ' ' + tr('kw'))}</div>
        ${sc.level === 'city' ? `<div class="xt-sub"><h5>${esc(U.tr('byBank'))}</h5>${U.bankRows(list, (b) => b.kw, (v) => Q.n(v / 1000, 1) + ' ' + tr('mw'))}</div><div class="xt-sub"><h5>${esc(U.tr('topD'))}</h5>${U.topDistricts((b) => b.kw, (v) => Q.n(v / 1000, 1) + ' ' + tr('mw'))}</div><p class="xt-sm">${esc(tr('anLightsN', { n: Q.n(CL.n), p: Q.pct(CL.red, 0) }))} · ${esc(U.tr('checkSum'))}</p>` : ''}`;
    }
    const title = sc.level === 'building' ? U.tr('lv_building') : sc.level === 'district' ? U.dName(d.distById.get(sc.district)) : U.tr('lv_city');
    return `<section class="xt-card xt-res"><h4>${esc(tr('an'))}: ${esc(title)} ${K.tag('est', U.tr('est'))}</h4>${body}</section>`;
  };
  P.live = () => { const r = $('#vres'); if (r) { r.innerHTML = Q.views.energy.results(); Q.views.energy.bindResults(r); } if (P.tab === 'sun') { const x = draftOf(), b = x.bid && P.bld(x.bid), rf = $('#eRoof'); if (b && rf) rf.innerHTML = P.svgRoof(b, x); } if (P.tab === 'light') { const h = $('#enLight'); if (h) { h.innerHTML = P.svgLight(); P.animSvg(); } } };
  P.fail = () => { const s = st(); if (!s.fail) s.fail = P.autoFail(); s.failOn = true; restoreT = 0; Q.save(); Q.notify(tr('nFail', { n: P.stats().darkB.length }), 'warn'); Q.refreshView(true); };
  P.restore = () => { const s = st(); s.failOn = false; restoreT = performance.now(); Q.save(); Q.notify(tr('nRestore'), 'ok'); Q.refreshView(true); };
  P.bindDiag = () => { const dg = $('#eDiag'); if (!dg) return; $$('[data-tf]', dg).forEach((n) => n.onclick = () => { const s = st(); if (n.dataset.tf === 'sub' && !n.dataset.kind) { const x = U.d.subs[0].xy; Q.map.flyTo({ center: Q.pad(K.ll(x), 16), zoom: 16, duration: 900 }); return; } s.fail = { kind: n.dataset.kind === 'sub' ? 'sub' : 'tf', id: n.dataset.tf }; s.failOn = false; Q.save(); Q.refreshView(true); }); };
  P.list = () => {
    const h = $('#sList'); if (!h) return; const s = st();
    h.innerHTML = s.solar.length ? s.solar.map((q) => { const b = P.bld(q.bid), n = b ? Math.min(q.n, P.roof(b).max) : q.n, C = P.calc(Object.assign({}, q, { n })); return `<div class="xt-item${draftOf().edit === q.id ? ' on' : ''}"><span class="xt-dot" style="background:#3b82f6;color:#3b82f6"></span><span class="xt-item-t"><b>${esc((b && b.name) || q.bid)}</b><small>${n} × ${q.pw} W · ${Q.n(C.kW, 1)} kWp · ${Q.n(C.month)} kWh/ай · ${Q.kzt(C.sav)}/ай</small></span><button class="xt-btn sm" data-se="${esc(q.id)}">${esc(tr('edit'))}</button><button class="xt-btn sm dng" data-sd="${esc(q.id)}">${esc(tr('del'))}</button></div>`; }).join('') : `<p class="xt-sm">${esc(tr('none'))}</p>`;
    $$('[data-se]', h).forEach((b) => b.onclick = () => P.editSun(b.dataset.se)); $$('[data-sd]', h).forEach((b) => b.onclick = () => P.delSun(b.dataset.sd));
  };
  P.install = () => {
    const s = st(), x = draftOf(), b = x.bid && P.bld(x.bid); if (!b) { P.sunPick = true; Q.notify(tr('nPickB'), 'info'); Q.refreshView(true); return; }
    const n = Math.min(x.n, P.roof(b).max), id = 'S' + Date.now().toString(36);
    s.solar = s.solar.filter((q) => q.bid !== b.key).concat([{ id, bid: b.key, n, pw: x.pw, psh: x.psh, tariff: x.tariff, eff: x.eff, cost: x.cost, sc: x.sc, exp: x.exp }]);
    x.bid = null; Q.save(); Q.notify(tr('nInst', { n }), 'ok'); Q.refreshView(true);
  };
  P.editSun = (id) => { const s = st(), q = s.solar.find((v) => v.id === id); if (!q) return; s.draft = Object.assign({}, q, { edit: id }); P.tab = 'sun'; Q.save(); Q.refreshView(true); const b = P.bld(q.bid); if (b && Q.map) Q.map.flyTo({ center: Q.pad(E.toLL(b.xy[0], b.xy[1]), 17.3), zoom: 17.3, pitch: 55, duration: 1000 }); };
  P.saveSun = () => {
    const s = st(), x = draftOf();
    if (!x.edit) { Q.save(); Q.notify(tr('nSaved'), 'ok'); return; }
    const b = P.bld(x.bid), n = b ? Math.min(x.n, P.roof(b).max) : x.n;
    s.solar = s.solar.map((q) => (q.id === x.edit ? { id: q.id, bid: x.bid, n, pw: x.pw, psh: x.psh, tariff: x.tariff, eff: x.eff, cost: x.cost, sc: x.sc, exp: x.exp } : q));
    s.draft = Object.assign({}, SUN, { bid: null }); Q.save(); Q.notify(tr('nSaved'), 'ok'); Q.refreshView(true);
  };
  P.delSun = (id) => Q.confirm(tr('confirmDel'), () => { const s = st(); s.solar = s.solar.filter((q) => q.id !== id); if (draftOf().edit === id) s.draft = Object.assign({}, SUN, { bid: null }); Q.save(); Q.notify(tr('nDel'), 'ok'); Q.refreshView(true); });
})(window);
