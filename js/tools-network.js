/* Digi Qala — «Network AI · Интернет және байланыс»: citywide mobile coverage simulator for Kyzylorda.
 * Buildings, residents, districts and banks come from the shared citywide model (js/tools-utility.js: every building in
 * the map's vector tiles, both banks; offline — all demo buildings). Tower SITES ARE DEMONSTRATION LOCATIONS: OpenStreetMap
 * has almost no mapped mobile masts in Kyzylorda (the few it has are shown separately, position only) and operators do not
 * publish site lists, so demo sites are placed where the model's demand is (k-means of residents and floor area per network).
 * Signal per 150 m cell: Okumura-Hata (< 1.5 GHz) / COST-231 Hata (≥ 1.5 GHz, extended beyond 2 GHz as an approximation)
 * with an environment class from the cell's building cover, never below free-space loss, plus a simplified obstruction term
 * (tall buildings above the tower → receiver ray, +3 dB each, ≤ 12 dB). Received power → RSRP/RSCP-like level, SINR from the
 * same network's other towers (50 % load) and thermal noise → spectral efficiency → modelled speed with cell load from
 * residents; indoor values add a penetration loss. All figures are MODEL ESTIMATES, not speed-test measurements. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, K = Q.TK, U = Q.U, esc = Q.esc, $ = Q.$, $$ = Q.$$;
  const DICT = {
    kk: {
      hero: 'Интернет және байланыс', sub: 'Мобильді интернеттің бүкіл қала бойынша қамтуы: мұнаралар, сигнал күші, жылдамдық және жаңа мұнара симуляторы',
      demoT: 'Демо мұнаралар', simT: 'Модель (симуляция)', estT: 'Модельдік бағалау', osmT: 'OSM ғимараттары', demoB: 'Демо ғимараттар',
      t_map: 'Қамту', t_build: 'Мұнара салу', t_ai: 'AI ұсыныс', t_stats: 'Талдау',
      gen: 'Желі буыны', op: 'Оператор', op_all: 'Барлық желілер', heat: 'Сигнал картасы', waves: 'Сигнал толқындары', where: 'Карта деңгейі', outside: 'Сыртта (көшеде)', inside: 'Үй ішінде',
      legend: 'Сигнал күші', c_strong: 'Күшті', c_mod: 'Орташа', c_weak: 'Әлсіз', c_vweak: 'Өте әлсіз', c_none: 'Жоқ / белгісіз',
      opNote: 'Оператор сүзгісі — ДЕМО сценарий: операторлардың ресми қамту карталары емес. activ — Kcell желісінің бренді, Altel мен Tele2 — бір желі (ТОО «Мобайл Телеком-Сервис»).',
      params: 'Модель параметрлері', freq: 'Жиілік', ptx: 'Тарату қуаты', rad: 'Қамту радиусы', paramsN: 'Барлық демо мұнараларға қолданылады. Есептеу: Hata / COST-231 Hata, ғимараттардың кедергісі ескерілген.',
      hint: 'Ғимаратты басыңыз — сигнал, жылдамдық және кідіріс. Мұнараны басыңыз — оның ақпараты.',
      loading: 'Қала ғимараттары жүктелуде',
      bld: 'Ғимарат', inSig: 'Ішкі сигнал (бағалау)', outSig: 'Сыртқы сигнал', quality: 'Байланыс сапасы', gens: 'Қолжетімді буындар (симуляция)',
      dl: 'Жүктеу жылдамдығы', ul: 'Жіберу жылдамдығы', lat: 'Кідіріс', srv: 'Қызмет көрсететін мұнара', mbps: 'Мбит/с', ms: 'мс', km: 'км', m: 'м',
      noSrv: 'Бұл жерде таңдалған желі сигналы жоқ', measN: 'Модельдік бағалау — нақты speedtest өлшемі емес.',
      tower: 'Мұнара', src_demo: 'Демо орын', src_user: 'Виртуалды (сіз орнаттыңыз)', src_draft: 'Жоба (орнатылмаған)', height: 'Биіктігі', served: 'Қызмет көрсетілетін тұрғындар', active: 'Белсенді қолданушылар (шың)', cap: 'Сыйымдылығы', avgDl: 'Орташа жылдамдық',
      osmMast: 'OSM-дағы байланыс діңгегі', osmMastN: 'Орны OpenStreetMap-тан алынған (тексерілген геодерек). Радио параметрлері белгісіз — симуляцияға кірмейді.',
      pick: 'Картадан орын таңдау', picking: 'Картаны басыңыз…', at: 'Орны', notSet: 'таңдалмаған',
      h: 'Мұнара биіктігі', g: 'Желі буыны', f: 'Жиілік', p: 'Тарату қуаты', r: 'Қамту радиусы', budget: 'Құрылыс бюджеті (лимит)', netw: 'Оператор желісі', cost: 'Бағалау құны',
      overB: 'Құны бюджеттен асады: {c} > {b}', install: 'Байланыс мұнарасын орнату', edit: 'Өңдеу', save: 'Сақтау', del: 'Өшіру', reset: 'Бастапқы күйге қайтару', cancel: 'Болдырмау',
      editing: 'Өңделуде: {n}', mine: 'Виртуалды мұнаралар', none: 'Әзірге виртуалды мұнара жоқ.', selFirst: 'Алдымен тізімнен немесе картадан виртуалды мұнараны таңдаңыз',
      bad_river: 'Орын өзенде немесе жағаға тым жақын', bad_bld: 'Орын ғимараттың ішінде', bad_far: 'Орын қаладан тым алыс', bad_near: 'Жақын жерде мұнара бар ({x})',
      before: 'Орнатқанға дейін', after: 'Орнатқаннан кейін', popCov: 'Халықтың қамтылуы', addPop: 'Қосымша қамтылатын тұрғындар', weakRed: 'Әлсіз сигнал аймағының азаюы', strongA: 'Күшті сигнал аймағы', weakA: 'Әлсіз сигнал аймағы',
      cmpT: 'Дейін / кейін салыстыру', noDraft: 'Картадан мұнара орнын таңдаңыз — қамтудың өзгерісі осында көрсетіледі.',
      recT: 'AI ұсыныстары', recSub: 'Ұсыныстар симуляция нәтижесінен есептеледі: әлсіз сигналы бар тұрғындар, бос орын және бар мұнаралардан қашықтық.',
      recItem: '{d}: {w} тұрғын әлсіз сигналда', recGain: '+{g} тұрғын қамтылады · {c}', preview: 'Қарап шығу', inst2: 'Орнату', noRec: 'Таңдалған желіде айтарлықтай олқылық табылмады.',
      recWhy: 'Неге осы жер', recDeficit: 'Әлсіз сигналдағы тұрғындар (800 м ішінде)', recCnt: 'Ұсынылған қосымша мұнаралар', invest: 'Инфрақұрылым инвестициясы (бағалау)',
      kTowers: 'Мұнаралар', kCov: 'Қала аумағын қамту', kStrong: 'Күшті сигнал аймағы', kWeak: 'Әлсіз сигнал аймағы', kDl: 'Орташа жылдамдық', kLat: 'Орташа кідіріс', kPop: 'Халықты қамту', kRec: 'Ұсынылған мұнаралар', kInv: 'Инвестиция',
      byClass: 'Тұрғындар сигнал күші бойынша (үй ішінде)', byGen: 'Буындарды салыстыру', byDist: 'Аудандар бойынша қамту (ең әлсізі жоғарыда)', base: 'Бастапқы (виртуалды мұнарасыз)', now: 'Қазір',
      classClick: 'Санатты басыңыз — картада тек сол аймақтар көрсетіледі', showAll: 'Барлығын көрсету', genClick: 'Буынды басыңыз — карта ауысады',
      covDef: 'Қамтылды = үй ішіндегі сигнал «әлсіз» деңгейден жоғары. Аумақ — 150 м ұяшықтар бойынша (сыртта).',
      method: 'Әдістеме', methodT: 'Жол шығыны: Okumura-Hata (< 1,5 ГГц) және COST-231 Hata (≥ 1,5 ГГц; 2 ГГц-тен жоғары — жуықтау), қабылдағыш 1,5 м; ұяшықтағы ғимарат тығыздығы бойынша орта түрі (тығыз қала / қала / қала маңы / ашық); бос кеңістік шығынынан кем емес. Кедергі: мұнара → қабылдағыш сәулесінен биік ғимараттар, әрқайсысы +3 дБ (≤ 12 дБ). Антенна күшейтуі 17 дБи, кабель шығыны 2 дБ. Деңгей: RSCP (3G) / RSRP (4G, 5G). SINR: сол желінің басқа мұнаралары 50 % жүктемеде + жылулық шу (NF 7 дБ). Жылдамдық = өткізу жолағы × min(шың, 0,75·log₂(1+SINR)) × MIMO × 0,8, мұнара сыйымдылығы белсенді қолданушыларға бөлінеді (тұрғындардың 0,8 %-ы, нарық үлесі бойынша). Үй іші: 3G 11, 4G 13, 5G 19 дБ қосымша шығын.',
      nInst: 'Мұнара орнатылды: {n}', nSaved: 'Мұнара жаңартылды', nDel: 'Мұнара өшірілді', nReset: 'Network AI бастапқы күйіне қайтарылды', nPick: 'Мұнара орнын картадан басыңыз', nPicked: 'Орын таңдалды',
      confirmDel: '«{n}» мұнарасын өшіру керек пе?', confirmReset: 'Барлық виртуалды мұнараларды өшіріп, параметрлерді бастапқы күйге қайтару керек пе?',
      name: 'Мұнара', share: 'Нарық үлесі (демо болжам)', resid: 'тұрғын', strongShort: 'күшті', km2: 'км²', yes: 'бар', no: 'жоқ', perUser: 'бір қолданушыға',
      lvl: 'Деңгей', sinr: 'SINR', cls_note: 'Түстер: жасыл — күшті, сары — орташа, қызғылт сары — әлсіз, қызыл — өте әлсіз, сұр — сигнал жоқ немесе белгісіз.'
    },
    ru: {
      hero: 'Интернет и связь', sub: 'Покрытие мобильного интернета по всему городу: вышки, сила сигнала, скорость и симулятор новой вышки',
      demoT: 'Демо-вышки', simT: 'Модель (симуляция)', estT: 'Модельная оценка', osmT: 'Здания OSM', demoB: 'Демо-здания',
      t_map: 'Покрытие', t_build: 'Новая вышка', t_ai: 'AI-советы', t_stats: 'Аналитика',
      gen: 'Поколение сети', op: 'Оператор', op_all: 'Все сети', heat: 'Карта сигнала', waves: 'Волны сигнала', where: 'Уровень карты', outside: 'На улице', inside: 'В помещении',
      legend: 'Сила сигнала', c_strong: 'Сильный', c_mod: 'Средний', c_weak: 'Слабый', c_vweak: 'Очень слабый', c_none: 'Нет / неизвестно',
      opNote: 'Фильтр операторов — ДЕМО-сценарий, а не официальные карты покрытия. activ — бренд сети Kcell, Altel и Tele2 — одна сеть (ТОО «Мобайл Телеком-Сервис»).',
      params: 'Параметры модели', freq: 'Частота', ptx: 'Мощность передачи', rad: 'Радиус покрытия', paramsN: 'Применяется ко всем демо-вышкам. Расчёт: Hata / COST-231 Hata с учётом препятствий от зданий.',
      hint: 'Нажмите на здание — сигнал, скорость и задержка. Нажмите на вышку — её данные.',
      loading: 'Загрузка зданий города',
      bld: 'Здание', inSig: 'Сигнал внутри (оценка)', outSig: 'Сигнал снаружи', quality: 'Качество связи', gens: 'Доступные поколения (симуляция)',
      dl: 'Скорость загрузки', ul: 'Скорость отдачи', lat: 'Задержка', srv: 'Обслуживающая вышка', mbps: 'Мбит/с', ms: 'мс', km: 'км', m: 'м',
      noSrv: 'Здесь нет сигнала выбранной сети', measN: 'Модельная оценка — не результат замера speedtest.',
      tower: 'Вышка', src_demo: 'Демо-локация', src_user: 'Виртуальная (ваша)', src_draft: 'Проект (не установлена)', height: 'Высота', served: 'Обслуживаемые жители', active: 'Активные пользователи (пик)', cap: 'Ёмкость', avgDl: 'Средняя скорость',
      osmMast: 'Мачта связи в OSM', osmMastN: 'Положение из OpenStreetMap (проверенные геоданные). Радиопараметры неизвестны — в симуляции не участвует.',
      pick: 'Выбрать место на карте', picking: 'Нажмите на карту…', at: 'Место', notSet: 'не выбрано',
      h: 'Высота вышки', g: 'Поколение сети', f: 'Частота', p: 'Мощность передачи', r: 'Радиус покрытия', budget: 'Бюджет строительства (лимит)', netw: 'Сеть оператора', cost: 'Оценочная стоимость',
      overB: 'Стоимость выше бюджета: {c} > {b}', install: 'Установить вышку связи', edit: 'Изменить', save: 'Сохранить', del: 'Удалить', reset: 'Вернуть исходное состояние', cancel: 'Отмена',
      editing: 'Редактируется: {n}', mine: 'Виртуальные вышки', none: 'Виртуальных вышек пока нет.', selFirst: 'Сначала выберите виртуальную вышку в списке или на карте',
      bad_river: 'Место в реке или слишком близко к берегу', bad_bld: 'Место внутри здания', bad_far: 'Место слишком далеко от города', bad_near: 'Рядом уже есть вышка ({x})',
      before: 'До установки', after: 'После установки', popCov: 'Охват населения', addPop: 'Дополнительно охваченные жители', weakRed: 'Сокращение зоны слабого сигнала', strongA: 'Зона сильного сигнала', weakA: 'Зона слабого сигнала',
      cmpT: 'Сравнение до / после', noDraft: 'Выберите место вышки на карте — здесь появится изменение покрытия.',
      recT: 'AI-рекомендации', recSub: 'Рекомендации считаются по результатам симуляции: жители со слабым сигналом, свободное место и расстояние до существующих вышек.',
      recItem: '{d}: {w} жителей со слабым сигналом', recGain: '+{g} жителей с покрытием · {c}', preview: 'Просмотр', inst2: 'Установить', noRec: 'В выбранной сети существенных пробелов не найдено.',
      recWhy: 'Почему здесь', recDeficit: 'Жители со слабым сигналом (в радиусе 800 м)', recCnt: 'Рекомендуемые дополнительные вышки', invest: 'Инвестиции в инфраструктуру (оценка)',
      kTowers: 'Вышки', kCov: 'Покрытие территории', kStrong: 'Зона сильного сигнала', kWeak: 'Зона слабого сигнала', kDl: 'Средняя скорость', kLat: 'Средняя задержка', kPop: 'Охват населения', kRec: 'Рекоменд. вышки', kInv: 'Инвестиции',
      byClass: 'Жители по силе сигнала (в помещении)', byGen: 'Сравнение поколений', byDist: 'Покрытие по районам (худшие сверху)', base: 'Исходно (без виртуальных вышек)', now: 'Сейчас',
      classClick: 'Нажмите на категорию — на карте останутся только эти зоны', showAll: 'Показать все', genClick: 'Нажмите на поколение — карта переключится',
      covDef: 'Покрыт = сигнал в помещении выше уровня «слабый». Площадь — по ячейкам 150 м (на улице).',
      method: 'Методика', methodT: 'Потери на трассе: Okumura-Hata (< 1,5 ГГц) и COST-231 Hata (≥ 1,5 ГГц; выше 2 ГГц — приближение), приёмник 1,5 м; тип среды по плотности застройки ячейки (плотный город / город / пригород / открытая местность); не меньше потерь в свободном пространстве. Препятствия: здания выше луча вышка → приёмник, +3 дБ каждое (≤ 12 дБ). Усиление антенны 17 дБи, потери в кабеле 2 дБ. Уровень: RSCP (3G) / RSRP (4G, 5G). SINR: другие вышки той же сети при нагрузке 50 % + тепловой шум (NF 7 дБ). Скорость = полоса × min(пик, 0,75·log₂(1+SINR)) × MIMO × 0,8, ёмкость вышки делится между активными пользователями (0,8 % жителей, по доле рынка). В помещении: 3G 11, 4G 13, 5G 19 дБ дополнительных потерь.',
      nInst: 'Вышка установлена: {n}', nSaved: 'Вышка обновлена', nDel: 'Вышка удалена', nReset: 'Network AI возвращён в исходное состояние', nPick: 'Нажмите на карте место вышки', nPicked: 'Место выбрано',
      confirmDel: 'Удалить вышку «{n}»?', confirmReset: 'Удалить все виртуальные вышки и вернуть параметры по умолчанию?',
      name: 'Вышка', share: 'Доля рынка (демо-допущение)', resid: 'жителей', strongShort: 'сильный', km2: 'км²', yes: 'есть', no: 'нет', perUser: 'на пользователя',
      lvl: 'Уровень', sinr: 'SINR', cls_note: 'Цвета: зелёный — сильный, жёлтый — средний, оранжевый — слабый, красный — очень слабый, серый — нет сигнала или неизвестно.'
    },
    en: {
      hero: 'Internet & connectivity', sub: 'Citywide mobile internet coverage: towers, signal strength, speed and a new-tower simulator',
      demoT: 'Demo towers', simT: 'Model (simulation)', estT: 'Model estimate', osmT: 'OSM buildings', demoB: 'Demo buildings',
      t_map: 'Coverage', t_build: 'New tower', t_ai: 'AI advice', t_stats: 'Analytics',
      gen: 'Network generation', op: 'Operator', op_all: 'All networks', heat: 'Signal map', waves: 'Signal waves', where: 'Map level', outside: 'Outdoor (street)', inside: 'Indoor',
      legend: 'Signal strength', c_strong: 'Strong', c_mod: 'Moderate', c_weak: 'Weak', c_vweak: 'Very weak', c_none: 'None / unknown',
      opNote: 'The operator filter is a DEMO scenario, not official operator coverage maps. activ is a brand of the Kcell network; Altel and Tele2 are one network (Mobile Telecom-Service).',
      params: 'Model parameters', freq: 'Frequency', ptx: 'Transmit power', rad: 'Coverage radius', paramsN: 'Applied to all demo towers. Calculation: Hata / COST-231 Hata with building obstruction.',
      hint: 'Click a building for signal, speed and latency. Click a tower for its details.',
      loading: 'Loading city buildings',
      bld: 'Building', inSig: 'Indoor signal (estimate)', outSig: 'Outdoor signal', quality: 'Connection quality', gens: 'Available generations (simulated)',
      dl: 'Download speed', ul: 'Upload speed', lat: 'Latency', srv: 'Serving tower', mbps: 'Mbit/s', ms: 'ms', km: 'km', m: 'm',
      noSrv: 'No signal from the selected network here', measN: 'Model estimate — not a speed-test measurement.',
      tower: 'Tower', src_demo: 'Demo site', src_user: 'Virtual (yours)', src_draft: 'Draft (not installed)', height: 'Height', served: 'Residents served', active: 'Active users (peak)', cap: 'Capacity', avgDl: 'Average speed',
      osmMast: 'Communication mast in OSM', osmMastN: 'Position from OpenStreetMap (verified geodata). Radio parameters unknown — not part of the simulation.',
      pick: 'Pick a site on the map', picking: 'Click the map…', at: 'Site', notSet: 'not set',
      h: 'Tower height', g: 'Network generation', f: 'Frequency', p: 'Transmit power', r: 'Coverage radius', budget: 'Construction budget (limit)', netw: 'Operator network', cost: 'Estimated cost',
      overB: 'Cost exceeds the budget: {c} > {b}', install: 'Install the tower', edit: 'Edit', save: 'Save', del: 'Delete', reset: 'Reset to initial state', cancel: 'Cancel',
      editing: 'Editing: {n}', mine: 'Virtual towers', none: 'No virtual towers yet.', selFirst: 'Select a virtual tower in the list or on the map first',
      bad_river: 'The site is in the river or too close to the bank', bad_bld: 'The site is inside a building', bad_far: 'The site is too far from the city', bad_near: 'There is a tower nearby ({x})',
      before: 'Before', after: 'After', popCov: 'Population coverage', addPop: 'Additional residents covered', weakRed: 'Weak-signal area reduced', strongA: 'Strong-signal area', weakA: 'Weak-signal area',
      cmpT: 'Before / after', noDraft: 'Pick a tower site on the map — the coverage change appears here.',
      recT: 'AI recommendations', recSub: 'Computed from the simulation: residents with weak signal, free space and distance from existing towers.',
      recItem: '{d}: {w} residents with weak signal', recGain: '+{g} residents covered · {c}', preview: 'Preview', inst2: 'Install', noRec: 'No significant gaps found for the selected network.',
      recWhy: 'Why here', recDeficit: 'Residents with weak signal (within 800 m)', recCnt: 'Recommended additional towers', invest: 'Infrastructure investment (estimate)',
      kTowers: 'Towers', kCov: 'Area coverage', kStrong: 'Strong-signal area', kWeak: 'Weak-signal area', kDl: 'Average speed', kLat: 'Average latency', kPop: 'Population coverage', kRec: 'Recommended towers', kInv: 'Investment',
      byClass: 'Residents by signal strength (indoor)', byGen: 'Generations compared', byDist: 'Coverage by district (worst first)', base: 'Baseline (no virtual towers)', now: 'Now',
      classClick: 'Click a class to show only those areas on the map', showAll: 'Show all', genClick: 'Click a generation to switch the map',
      covDef: 'Covered = indoor signal above the «weak» level. Area is counted on 150 m cells (outdoor).',
      method: 'Method', methodT: 'Path loss: Okumura-Hata (< 1.5 GHz) and COST-231 Hata (≥ 1.5 GHz; above 2 GHz an approximation), receiver 1.5 m; environment class from the cell\'s building cover (dense urban / urban / suburban / open); never below free-space loss. Obstruction: buildings taller than the tower → receiver ray, +3 dB each (≤ 12 dB). Antenna gain 17 dBi, cable loss 2 dB. Level: RSCP (3G) / RSRP (4G, 5G). SINR: other towers of the same network at 50 % load + thermal noise (NF 7 dB). Speed = bandwidth × min(peak, 0.75·log₂(1+SINR)) × MIMO × 0.8; tower capacity is shared by active users (0.8 % of residents, by market share). Indoor: 3G 11, 4G 13, 5G 19 dB extra loss.',
      nInst: 'Tower installed: {n}', nSaved: 'Tower updated', nDel: 'Tower deleted', nReset: 'Network AI reset to its initial state', nPick: 'Click the map where the tower goes', nPicked: 'Site selected',
      confirmDel: 'Delete tower «{n}»?', confirmReset: 'Delete all virtual towers and restore the default parameters?',
      name: 'Tower', share: 'Market share (demo assumption)', resid: 'residents', strongShort: 'strong', km2: 'km²', yes: 'yes', no: 'no', perUser: 'per user',
      lvl: 'Level', sinr: 'SINR', cls_note: 'Colours: green — strong, yellow — moderate, orange — weak, red — very weak, grey — no signal or unknown.'
    }
  };
  const tr = K.tr(DICT);
  const N = Q.NW = {};
  N.tab = 'map'; N.picking = false; N.only = null;

  /* ---------- generations, networks, classes ---------- */
  const GEN = {
    '3g': { lbl: '3G', tech: 'UMTS / HSPA+', freqs: [900, 2100], f: 2100, p: 43, r: 5000, bw: 5, layers: 1, carriers: 2, seMax: 2.8, sub: 10, thr: [-80, -92, -102, -110], lat: 65, ul: 0.35, pen: 11, ran: 18e6, metric: 'RSCP' },
    '4g': { lbl: '4G LTE', tech: 'LTE', freqs: [800, 1800, 2100, 2600], f: 1800, p: 46, r: 4000, bw: 20, layers: 2, carriers: 2, seMax: 5.5, sub: 30.8, thr: [-90, -100, -110, -118], lat: 32, ul: 0.3, pen: 13, ran: 28e6, metric: 'RSRP' },
    '5g': { lbl: '5G', tech: 'NR', freqs: [2100, 3500], f: 3500, p: 49, r: 1500, bw: 100, layers: 4, carriers: 1, seMax: 7.4, sub: 35.2, thr: [-88, -98, -108, -116], lat: 14, ul: 0.18, pen: 19, ran: 55e6, metric: 'SS-RSRP' }
  };
  N.GEN = GEN;
  const NETK = ['beeline', 'kcell', 'tele2'];
  const NETS = { beeline: { lbl: 'Beeline', col: '#facc15', share: 0.36, pre: 'BL' }, kcell: { lbl: 'Kcell · activ', col: '#c084fc', share: 0.38, pre: 'KC' }, tele2: { lbl: 'Tele2 · Altel', col: '#22d3ee', share: 0.26, pre: 'TA' } };
  N.NETS = NETS;
  const OPS = [['all', null], ['beeline', 'beeline'], ['kcell', 'kcell'], ['activ', 'kcell'], ['tele2', 'tele2'], ['altel', 'tele2']];
  const OPL = { beeline: 'Beeline', kcell: 'Kcell', activ: 'activ', tele2: 'Tele2', altel: 'Altel' };
  const CLS = ['strong', 'mod', 'weak', 'vweak', 'none'];
  const CCOL = { strong: '#22c55e', mod: '#facc15', weak: '#f97316', vweak: '#ef4444', none: '#64748b' };
  N.CCOL = CCOL;
  const ACTIVE = 0.008;   // share of residents downloading at the same time in the busy hour (assumption)
  const USERS = { '3g': 0.15, '4g': 0.85, '5g': 0.4 };   // share of subscribers whose devices use this generation (assumption)
  const lg = Math.log10, lin = (db) => Math.pow(10, db / 10), dbm = (mw) => 10 * lg(Math.max(mw, 1e-30));
  const clsOf = (gen, v) => { const t = GEN[gen].thr; return v >= t[0] ? 0 : v >= t[1] ? 1 : v >= t[2] ? 2 : v >= t[3] ? 3 : 4; };
  const noiseOf = (gen) => -174 + 10 * lg(GEN[gen].bw * 1e6) + 7;
  N.cost = (h, gen) => 12e6 + 0.55e6 * h + 8e6 + GEN[gen].ran;   // site + steel mast per metre + power/backhaul + radio equipment (estimates)

  /* ---------- state (Q.S.netw, saved with the scenario) ---------- */
  const cfgDef = () => ({ '3g': { f: 2100, p: 43, r: 5000 }, '4g': { f: 1800, p: 46, r: 4000 }, '5g': { f: 3500, p: 49, r: 1500 } });
  const draftDef = () => ({ at: null, h: 35, gen: '4g', f: 1800, p: 46, r: 3000, budget: 120, net: 'kcell', edit: null });
  const DEF = () => ({ gen: '4g', op: 'all', heat: true, waves: true, inside: false, cfg: cfgDef(), towers: [], draft: draftDef(), sel: null, bkey: null, seq: 0 });
  const st = () => {
    if (!Q.S.netw || typeof Q.S.netw !== 'object') Q.S.netw = DEF();
    const s = Q.S.netw, d = DEF(), fill = (o, def) => { for (const k in def) if (o[k] === undefined) o[k] = def[k]; return o; };   // fill in place: sliders keep references to these objects
    for (const k in d) if (s[k] === undefined) s[k] = d[k];
    for (const g in GEN) s.cfg[g] = fill(s.cfg[g] || {}, cfgDef()[g]);
    fill(s.draft, draftDef()); if (!GEN[s.gen]) s.gen = '4g'; if (!OPS.some((o) => o[0] === s.op)) s.op = 'all';
    return s;
  };
  N.st = st;
  const netOfOp = (op) => (OPS.find((o) => o[0] === op) || OPS[0])[1];

  /* ---------- analysis grid: 150 m cells around every building ---------- */
  const C = 150;
  N.dom = () => {
    const d = U.d; if (!d) return null; U.refreshNew();
    if (N._dom && N._dom.d === d && N._dom.all === d.all) return N._dom;
    const key = d.all.length + ':' + d.base.length + ':' + (d._pk || '');
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const b of d.all) { x0 = Math.min(x0, b.xy[0]); y0 = Math.min(y0, b.xy[1]); x1 = Math.max(x1, b.xy[0]); y1 = Math.max(y1, b.xy[1]); }
    x0 -= 2 * C; y0 -= 2 * C; x1 += 2 * C; y1 += 2 * C;
    const nx = Math.ceil((x1 - x0) / C), ny = Math.ceil((y1 - y0) / C), NN = nx * ny;
    const area = new Float64Array(NN), hs = new Float64Array(NN), pop = new Float64Array(NN), has = new Uint8Array(NN);
    const cellOf = (xy) => { const i = Math.floor((xy[0] - x0) / C), j = Math.floor((xy[1] - y0) / C); return i >= 0 && j >= 0 && i < nx && j < ny ? j * nx + i : -1; };
    for (const b of d.all) { const k = cellOf(b.xy); if (k < 0) continue; area[k] += b.area; hs[k] += b.h * b.area; pop[k] += b.pop || 0; has[k] = 1; }
    const idx = new Int32Array(NN).fill(-1), cells = [];
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      let on = false; for (let dj = -1; dj <= 1 && !on; dj++) for (let di = -1; di <= 1 && !on; di++) { const a = i + di, b = j + dj; if (a >= 0 && b >= 0 && a < nx && b < ny && has[b * nx + a]) on = true; }
      if (on) { idx[j * nx + i] = cells.length; cells.push(j * nx + i); }
    }
    const n = cells.length, cx = new Float64Array(n), cy = new Float64Array(n), cover = new Float32Array(n), hm = new Float32Array(n), cpop = new Float64Array(n), env = new Uint8Array(n);
    cells.forEach((k, a) => { const i = k % nx, j = (k - i) / nx; cx[a] = x0 + (i + 0.5) * C; cy[a] = y0 + (j + 0.5) * C; cover[a] = Math.min(1, area[k] / (C * C)); hm[a] = area[k] ? hs[k] / area[k] : 0; cpop[a] = pop[k]; env[a] = cover[a] >= 0.3 ? 3 : cover[a] >= 0.14 ? 2 : cover[a] >= 0.04 ? 1 : 0; });
    const bcell = new Int32Array(d.all.length); d.all.forEach((b, i) => { const k = cellOf(b.xy); bcell[i] = k >= 0 ? idx[k] : -1; b._ni = i; });
    const D = { d, all: d.all, key, x0, y0, nx, ny, idx, n, cx, cy, cover, hm, pop: cpop, env, bcell, cellOf, at: (xy) => { const k = cellOf(xy); return k >= 0 ? idx[k] : -1; }, totPop: d.all.reduce((t, b) => t + (b.pop || 0), 0) };
    N._dom = D; N._cache = new Map(); N._recs = null; if (N._demo && N._demo.d !== d) N._demo = null; return D;
  };

  /* ---------- tower sites ---------- */
  const riverDist = (xy) => { const d = U.d; if (d.riverSegs) { let m = Infinity; for (const q of d.riverSegs) m = Math.min(m, U.distSeg(xy, q[0], q[1])); return m; } return d.river ? E.distPtLine(xy, d.river) : Infinity; };
  N.riverDist = riverDist;
  const kmeansW = (pts, k, rnd, iters) => {   // weighted k-means, k-means++-like seeding from a seeded generator
    if (!pts.length) return [];
    const tot = pts.reduce((t, p) => t + p.w, 0), cs = [], md = new Float64Array(pts.length).fill(Infinity);
    for (let c = 0; c < k; c++) {
      let pick = pts[0];
      if (cs.length) { const q = cs[cs.length - 1]; let S = 0; for (let i = 0; i < pts.length; i++) { const p = pts[i]; md[i] = Math.min(md[i], (p.xy[0] - q[0]) ** 2 + (p.xy[1] - q[1]) ** 2); S += md[i] * p.w; } let r = rnd() * S; for (let i = 0; i < pts.length; i++) { r -= md[i] * pts[i].w; if (r <= 0) { pick = pts[i]; break; } } }
      else { let r = rnd() * tot; for (const p of pts) { r -= p.w; if (r <= 0) { pick = p; break; } } }
      cs.push(pick.xy.slice());
    }
    for (let it = 0; it < (iters || 8); it++) {
      const sx = new Float64Array(k), sy = new Float64Array(k), sw = new Float64Array(k);
      for (const p of pts) { let b = 0, bd = Infinity; for (let c = 0; c < k; c++) { const dd = (p.xy[0] - cs[c][0]) ** 2 + (p.xy[1] - cs[c][1]) ** 2; if (dd < bd) { bd = dd; b = c; } } sx[b] += p.xy[0] * p.w; sy[b] += p.xy[1] * p.w; sw[b] += p.w; }
      for (let c = 0; c < k; c++) if (sw[c]) cs[c] = [sx[c] / sw[c], sy[c] / sw[c]];
    }
    return cs;
  };
  const siteNode = (xy, avoid) => {   // a street node near xy, away from the river and other sites
    const g = U.d.g; let best = null, bd = Infinity;
    for (const i of g.gi.near(xy, 450)) { const p = g.nodes[i].xy, dd = Math.hypot(p[0] - xy[0], p[1] - xy[1]); if (dd >= bd || riverDist(p) < 110) continue; if (avoid && avoid.some((q) => Math.hypot(q[0] - p[0], q[1] - p[1]) < 250)) continue; bd = dd; best = p; }
    return best ? best.slice() : (riverDist(xy) > 110 ? xy.slice() : null);
  };
  N.demoSites = () => {
    const D = N.dom(); if (!D) return [];
    if (N._demo && N._demo.d === D.d) return N._demo.list;
    const d = D.d, km2 = D.n * C * C / 1e6, list = [];
    const pts = d.base.map((b) => ({ xy: b.xy, w: (b.pop || 0) + b.area / 120 }));
    NETK.forEach((net, ni) => {
      const k = Math.max(6, Math.min(48, Math.round(D.totPop / 12000 + km2 / 4.5) - ni * 3)), rnd = K.rng(1013 + ni * 7919), placed = [];
      kmeansW(pts, k, rnd, 8).forEach((c) => { const xy = siteNode(c, placed); if (!xy) return; placed.push(xy); list.push({ id: NETS[net].pre + String(placed.length).padStart(2, '0'), net, xy, ll: K.ll(xy), h: 30 + Math.floor(rnd() * 4) * 5, src: 'demo', gens: ['3g', '4g'] }); });
    });
    // 5G on the busiest sites (residents within 1 km in the top 35 % of each network) — demo assumption
    for (const net of NETK) { const L = list.filter((t) => t.net === net); L.forEach((t) => { t.dens = 0; for (const b of d.base) if (Math.abs(b.xy[0] - t.xy[0]) < 1000 && Math.abs(b.xy[1] - t.xy[1]) < 1000 && Math.hypot(b.xy[0] - t.xy[0], b.xy[1] - t.xy[1]) < 1000) t.dens += b.pop || 0; }); const cut = L.map((t) => t.dens).sort((a, b) => b - a)[Math.floor(L.length * 0.35)] || 0; L.forEach((t) => { if (t.dens >= cut && t.dens > 0) t.gens.push('5g'); }); }
    N._demo = { d: D.d, list }; return list;
  };
  // towers taking part in the simulation for one generation / operator filter
  N.towers = (gen, op, opts) => {
    const s = st(), net = netOfOp(op), o = opts || {}, out = [];
    for (const t of N.demoSites()) if (t.gens.includes(gen) && (!net || t.net === net)) { const c = s.cfg[gen]; out.push({ id: t.id, net: t.net, xy: t.xy, h: t.h, f: c.f, p: c.p, r: c.r, src: 'demo' }); }
    if (o.user !== false) for (const u of s.towers) if (u.gen === gen && (!net || u.net === net) && u.id !== o.skip) out.push({ id: u.id, net: u.net, xy: K.xy(u.ll), h: u.h, f: u.f, p: u.p, r: u.r, src: 'user', name: u.name });
    return out;
  };
  N.draftTower = () => { const x = st().draft; if (!x.at) return null; return { id: x.edit || 'DRAFT', net: x.net, xy: K.xy(x.at), h: x.h, f: x.f, p: x.p, r: x.r, src: 'draft', gen: x.gen }; };

  /* ---------- propagation ---------- */
  const hata = (f, hb, dkm, env) => {
    const hm = 1.5, a = (1.1 * lg(f) - 0.7) * hm - (1.56 * lg(f) - 0.8), d = Math.max(dkm, 0.02);
    let L = (f < 1500 ? 69.55 + 26.16 * lg(f) : 46.3 + 33.9 * lg(f)) - 13.82 * lg(hb) - a + (44.9 - 6.55 * lg(hb)) * lg(d) + (env === 3 ? 3 : 0);
    if (env === 1) L -= 2 * Math.pow(lg(f / 28), 2) + 5.4; else if (env === 0) L -= 4.78 * Math.pow(lg(f), 2) - 18.33 * lg(f) + 35.94;
    return Math.max(L, 32.45 + 20 * lg(f) + 20 * lg(d));
  };
  N.hata = hata;
  const obstr = (D, tx, ty, hb, x, y) => {   // tall buildings between the tower top and the receiver (1.5 m)
    const dx = x - tx, dy = y - ty, L = Math.hypot(dx, dy); if (L < 250) return 0;
    const n = Math.min(12, Math.floor(L / C)); let blk = 0;
    for (let k = 1; k < n; k++) { const fr = k / n; if (fr < 0.2) continue; const i = D.at([tx + dx * fr, ty + dy * fr]); if (i < 0) continue; if (D.cover[i] > 0.12 && D.hm[i] > hb + (1.5 - hb) * fr) blk++; }
    return Math.min(12, blk * 3);
  };
  N.prx = (D, t, x, y, env) => t.p + 15 - hata(t.f, t.h, Math.hypot(x - t.xy[0], y - t.xy[1]) / 1000, env) - obstr(D, t.xy[0], t.xy[1], t.h, x, y);   // dBm, gain 17 dBi − cable 2 dB
  const addTower = (D, R, t, ti, ni) => {   // accumulate one tower into the per-network best / sum arrays
    const r = t.r, i0 = Math.max(0, Math.floor((t.xy[0] - r - D.x0) / C)), i1 = Math.min(D.nx - 1, Math.floor((t.xy[0] + r - D.x0) / C)), j0 = Math.max(0, Math.floor((t.xy[1] - r - D.y0) / C)), j1 = Math.min(D.ny - 1, Math.floor((t.xy[1] + r - D.y0) / C));
    const touched = [];
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const a = D.idx[j * D.nx + i]; if (a < 0) continue; const x = D.cx[a], y = D.cy[a]; if (Math.hypot(x - t.xy[0], y - t.xy[1]) > r) continue;
      const P = N.prx(D, t, x, y, D.env[a]), k = a * 3 + ni; R.sum[k] += lin(P); if (P > R.best[k]) { R.best[k] = P; R.bt[k] = ti; } touched.push(a);
    }
    return touched;
  };
  const finish = (D, R, cells) => {   // per cell: chosen network, level, SINR, class
    const gen = R.gen, Gn = GEN[gen], Nw = lin(noiseOf(gen)), net = netOfOp(R.op), fix = net ? NETK.indexOf(net) : -1;
    const one = (a) => {
      let ni = fix; if (ni < 0) { let bb = -999; for (let q = 0; q < 3; q++) if (R.best[a * 3 + q] > bb) { bb = R.best[a * 3 + q]; ni = q; } }
      const k = a * 3 + ni, S = R.best[k];
      if (S <= -900) { R.lvl[a] = -999; R.sinr[a] = -99; R.cls[a] = 4; R.srv[a] = -1; R.net[a] = -1; return; }
      const I = Math.max(0, R.sum[k] - lin(S)) * 0.5; R.sinr[a] = 10 * lg(lin(S) / (I + Nw)); R.lvl[a] = S - Gn.sub; R.cls[a] = clsOf(gen, R.lvl[a]); R.srv[a] = R.bt[k]; R.net[a] = ni;
    };
    if (cells) for (const a of cells) one(a); else for (let a = 0; a < D.n; a++) one(a);
  };
  N.compute = (gen, op, opts) => {
    const D = N.dom(); if (!D) return null;
    const o = opts || {}, s = st(), key = [gen, op, JSON.stringify(s.cfg[gen]), JSON.stringify(s.towers.filter((u) => u.gen === gen)), o.user === false ? 'nu' : 'u', o.skip || ''].join('|');
    if (N._cache.has(key)) return N._cache.get(key);
    const T = N.towers(gen, op, o), R = { gen, op, T, best: new Float32Array(D.n * 3).fill(-999), bt: new Int32Array(D.n * 3).fill(-1), sum: new Float64Array(D.n * 3), lvl: new Float32Array(D.n), sinr: new Float32Array(D.n), cls: new Uint8Array(D.n), srv: new Int32Array(D.n), net: new Int8Array(D.n) };
    T.forEach((t, ti) => addTower(D, R, t, ti, NETK.indexOf(t.net)));
    finish(D, R);
    if (N._cache.size > 24) N._cache.clear(); N._cache.set(key, R); return R;
  };
  N.withTower = (R, t) => {   // a copy of R with one more tower (the draft): only cells within its radius change
    const D = N.dom(); if (!R || !t || (netOfOp(R.op) && netOfOp(R.op) !== t.net) || t.gen !== R.gen) return R;
    const X = Object.assign({}, R, { _ev: null, _st: null, T: R.T.concat([t]), best: R.best.slice(), bt: R.bt.slice(), sum: R.sum.slice(), lvl: R.lvl.slice(), sinr: R.sinr.slice(), cls: R.cls.slice(), srv: R.srv.slice(), net: R.net.slice() });
    finish(D, X, addTower(D, X, t, X.T.length - 1, NETK.indexOf(t.net))); return X;
  };
  // the result shown on the map: current generation / operator, virtual towers, and the draft (if any)
  N.current = () => { const s = st(), R = N.compute(s.gen, s.op); const dt = N.tab === 'build' || s.draft.edit ? N.draftTower() : null; if (!dt) return R; const base = s.draft.edit ? N.compute(s.gen, s.op, { skip: s.draft.edit }) : R; return N.withTower(base, dt); };
  N.before = () => { const s = st(); return s.draft.edit ? N.compute(s.gen, s.op, { skip: s.draft.edit }) : N.compute(s.gen, s.op); };

  /* ---------- buildings, towers and city statistics from a result ---------- */
  const se = (gen, sinrDb) => sinrDb < -6.5 ? 0 : Math.min(GEN[gen].seMax, 0.75 * Math.log2(1 + lin(sinrDb)));
  N.eval = (R) => {   // indoor level, speeds and latency per building; load per tower
    const D = N.dom(), d = D.d, gen = R.gen, Gn = GEN[gen], Nw = lin(noiseOf(gen)), nb = d.all.length;
    if (R._ev && R._ev.n === nb) return R._ev;
    const lvl = new Float32Array(nb), sinr = new Float32Array(nb), cls = new Uint8Array(nb), srv = new Int32Array(nb).fill(-1);
    const tPop = new Float64Array(R.T.length), tSe = new Float64Array(R.T.length);
    for (let i = 0; i < nb; i++) {
      const b = d.all[i], a = D.bcell[i]; if (a < 0 || R.srv[a] < 0) { lvl[i] = -999; sinr[i] = -99; cls[i] = 4; continue; }
      const pen = Gn.pen + (b.area > 1500 ? 3 : 0), k = a * 3 + R.net[a], S = R.best[k] - pen, I = Math.max(0, R.sum[k] - lin(R.best[k])) * 0.5 * lin(-pen);
      lvl[i] = S - Gn.sub; sinr[i] = 10 * lg(lin(S) / (I + Nw)); cls[i] = clsOf(gen, lvl[i]); srv[i] = R.srv[a];
      const p = b.pop || 0; if (p) for (let q = 0; q < 3; q++) { const kq = a * 3 + q, tq = R.bt[kq]; if (tq < 0) continue; const Sq = R.best[kq] - pen, Iq = Math.max(0, R.sum[kq] - lin(R.best[kq])) * 0.5 * lin(-pen), pp = p * NETS[NETK[q]].share; tPop[tq] += pp; tSe[tq] += pp * se(gen, 10 * lg(lin(Sq) / (Iq + Nw))); }
    }
    const tower = R.T.map((t, ti) => { const act = tPop[ti] * ACTIVE * USERS[gen], meanSe = tPop[ti] ? tSe[ti] / tPop[ti] : Gn.seMax * 0.5, cap = Gn.bw * meanSe * Gn.layers * 0.8 * 3 * Gn.carriers; return { pop: tPop[ti], act, cap, per: cap / Math.max(1, act), load: Math.min(1, act * 4 / Math.max(1, cap)) }; });
    const dl = new Float32Array(nb), ul = new Float32Array(nb), lat = new Float32Array(nb);
    for (let i = 0; i < nb; i++) {
      if (srv[i] < 0 || cls[i] === 4) { dl[i] = 0; ul[i] = 0; lat[i] = 0; continue; }
      const T = tower[srv[i]], peak = Gn.bw * se(gen, sinr[i]) * Gn.layers * 0.8, q = Math.max(0, Math.min(1, (lvl[i] - Gn.thr[3]) / (Gn.thr[0] - Gn.thr[3])));
      dl[i] = Math.min(peak, T.per * (0.6 + 0.4 * q)); ul[i] = dl[i] * Gn.ul * Math.max(0.15, q); lat[i] = Gn.lat + 30 * (1 - q) + 15 * T.load;
    }
    R._ev = { n: nb, lvl, sinr, cls, srv, dl, ul, lat, tower }; return R._ev;
  };
  N.stats = (R) => {
    if (!R) return null; if (R._st) return R._st;
    const D = N.dom(), d = D.d, V = N.eval(R), byCls = [0, 0, 0, 0, 0], area = [0, 0, 0, 0, 0]; let pop = 0, cov = 0, wdl = 0, wlat = 0, wp = 0;
    for (let i = 0; i < d.all.length; i++) { const p = d.all[i].pop || 0; if (!p) continue; pop += p; byCls[V.cls[i]] += p; if (V.cls[i] <= 2) { cov += p; wdl += p * V.dl[i]; wlat += p * V.lat[i]; wp += p; } }
    for (let a = 0; a < D.n; a++) area[R.cls[a]] += C * C / 1e6;
    const tot = area.reduce((x, y) => x + y, 0);
    R._st = { pop, cov, popCov: pop ? cov / pop : 0, byCls, area, areaKm2: tot, areaCov: tot ? (area[0] + area[1] + area[2]) / tot : 0, strongKm2: area[0], weakKm2: area[2] + area[3] + area[4], dl: wp ? wdl / wp : 0, lat: wp ? wlat / wp : 0, towers: R.T.length };
    return R._st;
  };
  N.bInfo = (b, R) => {   // one building: indoor/outdoor level, all generations, speeds
    const s = st(), D = N.dom(), i = b._ni, a = D.bcell[i]; const V = N.eval(R);
    const gens = Object.keys(GEN).map((g) => { const Rg = g === R.gen ? R : N.compute(g, s.op), Vg = N.eval(Rg); return { g, cls: Vg.cls[i], lvl: Vg.lvl[i], dl: Vg.dl[i] }; });
    const t = V.srv[i] >= 0 ? R.T[V.srv[i]] : null;
    return { lvl: V.lvl[i], out: a >= 0 ? R.lvl[a] : -999, sinr: V.sinr[i], cls: V.cls[i], dl: V.dl[i], ul: V.ul[i], lat: V.lat[i], t, dist: t ? Math.hypot(t.xy[0] - b.xy[0], t.xy[1] - b.xy[1]) : 0, gens };
  };

  /* ---------- placement check and AI recommendations ---------- */
  N.check = (xy, skipId) => {
    const D = N.dom(); if (!D) return { ok: false, k: 'bad_far' };
    if (riverDist(xy) < 80) return { ok: false, k: 'bad_river' };
    if (U.bldAt(xy)) return { ok: false, k: 'bad_bld' };
    if (D.at(xy) < 0) { const i = Math.floor((xy[0] - D.x0) / C), j = Math.floor((xy[1] - D.y0) / C); if (i < -20 || j < -20 || i > D.nx + 20 || j > D.ny + 20) return { ok: false, k: 'bad_far' }; }
    const s = st(); for (const u of s.towers) if (u.id !== skipId && Math.hypot(K.xy(u.ll)[0] - xy[0], K.xy(u.ll)[1] - xy[1]) < 60) return { ok: false, k: 'bad_near', x: u.name };
    return { ok: true };
  };
  N.recs = () => {
    const s = st(), R = N.compute(s.gen, s.op), D = N.dom(); if (!R) return [];
    const key = R; if (N._recs && N._recs.R === key) return N._recs.list;
    const V = N.eval(R), d = D.d, gen = s.gen, net = netOfOp(s.op) || 'kcell', cfg = s.cfg[gen];
    const def = (cell) => { const m = new Float64Array(D.n); d.all.forEach((b, i) => { if (V.cls[i] >= 3 && (b.pop || 0) > 0 && D.bcell[i] >= 0) m[D.bcell[i]] += b.pop; }); return m; };
    const deficit = def(), Rr = gen === '5g' ? 500 : 800, used = new Uint8Array(D.n), out = [];
    const allT = N.towers(gen, 'all').concat(s.towers.map((u) => ({ xy: K.xy(u.ll) })));
    for (let it = 0; it < 6; it++) {
      let best = -1, bs = 0;
      const cand = []; for (let a = 0; a < D.n; a++) if (deficit[a] > 0 && !used[a]) cand.push(a);
      cand.sort((x, y) => deficit[y] - deficit[x]); cand.length = Math.min(cand.length, 250);
      for (const a of cand) { let sc = 0; for (const b of cand) { if (Math.hypot(D.cx[a] - D.cx[b], D.cy[a] - D.cy[b]) < Rr) sc += deficit[b]; } if (sc > bs) { bs = sc; best = a; } }
      if (best < 0 || bs < 120) break;
      let sx = 0, sy = 0, sw = 0; for (const b of cand) if (Math.hypot(D.cx[best] - D.cx[b], D.cy[best] - D.cy[b]) < Rr) { sx += D.cx[b] * deficit[b]; sy += D.cy[b] * deficit[b]; sw += deficit[b]; }
      for (let a = 0; a < D.n; a++) if (Math.hypot(D.cx[a] - sx / sw, D.cy[a] - sy / sw) < Rr) used[a] = 1;
      const want = [sx / sw, sy / sw], spot = siteNode(want, allT.map((t) => t.xy).concat(out.map((o) => o.xy)));
      if (!spot || U.bldAt(spot)) continue;
      const t = { id: 'REC', net, xy: spot, h: 35, f: cfg.f, p: cfg.p, r: Math.min(cfg.r, gen === '5g' ? 1500 : 3000), src: 'draft', gen };
      const X = N.withTower(N.compute(gen, net), t), V0 = N.eval(N.compute(gen, net)), V1 = N.eval(X);
      let gain = 0, wk0 = 0, wk1 = 0; d.all.forEach((b, i) => { const p = b.pop || 0; if (V0.cls[i] > 2 && V1.cls[i] <= 2) gain += p; });
      const R0 = N.compute(gen, net); for (let a = 0; a < D.n; a++) { if (R0.cls[a] >= 2) wk0++; if (X.cls[a] >= 2) wk1++; }
      if (gain < 50) continue;
      const x = U.districtAt(spot);
      out.push({ xy: spot, ll: K.ll(spot), deficit: bs, gain, weakKm2: (wk0 - wk1) * C * C / 1e6, cost: N.cost(35, gen), net, gen, dist: x ? U.dName(x) : '', bank: x ? x.bank : '' });
      allT.push({ xy: spot });
    }
    out.sort((a, b) => b.gain - a.gain);
    N._recs = { R: key, list: out }; return out;
  };

  /* ---------- map ---------- */
  const ringPoly = (c, r0, r1, n) => { const o = [], inn = []; for (let i = 0; i <= n; i++) { const a = i / n * Math.PI * 2; o.push(K.ll([c[0] + r1 * Math.cos(a), c[1] + r1 * Math.sin(a)])); inn.push(K.ll([c[0] + r0 * Math.cos(-a), c[1] + r0 * Math.sin(-a)])); } return [o, inn]; };
  const extRing = (c, r0, r1, z0, z1, color) => ({ type: 'Feature', properties: { kind: 'ext', color, height: z1, base: z0 }, geometry: { type: 'Polygon', coordinates: ringPoly(c, r0, r1, 40) } });
  const bar = (a, b, w) => { const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, u = [dx / L, dy / L]; return K.box([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], u, L / 2, w / 2); };
  N.model = (t, col, detail) => {   // 3D lattice tower: tapered legs, bracing rings, mast, three antenna panels, beacon
    const f = [], c = t.xy, H = t.h, steel = '#cbd5e1', neon = col || '#22d3ee';
    f.push(K.ext(K.sq(c, 7.5), '#0e7490', 0.5), K.ext(K.sq(c, 5.2), neon, 0.8, 0.5));
    if (!detail) { f.push(K.ext(K.sq(c, 1.1), neon, H, 0.8), K.ext(K.sq(c, 1.8), '#f8fafc', H - 2, H - 4)); return f; }
    const lv = 9, off = (z) => 4.4 - 3.1 * (z / H);
    for (let i = 0; i < lv; i++) {
      const z0 = H * 0.92 * i / lv + 0.8, z1 = H * 0.92 * (i + 1) / lv + 0.8, o = off((z0 + z1) / 2);
      for (const [sx, sy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) f.push(K.ext(K.sq([c[0] + sx * o, c[1] + sy * o], 0.32), i % 2 ? steel : '#e2e8f0', z1, z0));
      const ob = off(z1), q = [[c[0] - ob, c[1] - ob], [c[0] + ob, c[1] - ob], [c[0] + ob, c[1] + ob], [c[0] - ob, c[1] + ob]];
      for (let e = 0; e < 4; e++) f.push(K.ext(bar(q[e], q[(e + 1) % 4], 0.22), i === lv - 1 ? neon : '#94a3b8', z1 + 0.25, z1 - 0.15));
    }
    const top = H * 0.92 + 0.8;
    f.push(K.ext(K.sq(c, 0.35), steel, H + 4, top));
    for (const a of [0, 2.094, 4.189]) { const p = [c[0] + 1.9 * Math.cos(a), c[1] + 1.9 * Math.sin(a)], u = [-Math.sin(a), Math.cos(a)]; f.push(K.ext(K.box(p, u, 0.55, 0.18), '#f8fafc', H + 1.2, H - 1.8)); }
    f.push(K.ext(K.sq(c, 0.45), '#a855f7', H + 4.8, H + 4));
    return f;
  };
  const cellPoly = (D, a) => { const x = D.cx[a], y = D.cy[a], h = C / 2; return [[x - h, y - h], [x + h, y - h], [x + h, y + h], [x - h, y + h]]; };
  N.draw = () => {
    if (Q.S.view !== 'network' || !U.d) return;
    const s = st(), D = N.dom(), R = N.current(); if (!R) return;
    const V = U.view(), zoom = V.zoom, f = [];
    // coverage grid
    const cov = [], pen = GEN[R.gen].pen; if (s.heat) for (let a = 0; a < D.n; a++) { const k = s.inside && R.cls[a] < 4 ? clsOf(R.gen, R.lvl[a] - pen) : R.cls[a]; if (N.only != null && k !== N.only) continue; cov.push(K.pg(cellPoly(D, a), { color: CCOL[CLS[k]], opacity: k === 4 ? 0.3 : 0.44 })); }
    K.set('ncov', cov);
    // towers (detailed models when close)
    const detail = zoom >= 14.6, all = N.allTowers(), vis = all.filter((t) => U.inBox(t.xy, V.box));
    for (const t of all) {
      const sel = s.sel === t.id, inV = U.inBox(t.xy, V.box), col = t.src === 'user' || t.src === 'draft' ? '#e879f9' : NETS[t.net].col;
      if (inV) f.push(...N.model(t, col, detail && vis.length < 140));
      f.push(K.pt(t.xy, { color: col, r: sel ? 7 : t.src === 'demo' ? 3.6 : 5.5, stroke: sel ? '#ffffff' : '#0b1222', sw: sel ? 2.4 : 1.2, label: zoom >= 13.6 || sel || t.src !== 'demo' ? t.id : undefined, ts: 10, dy: 1, lc: t.src === 'demo' ? '#e0f2fe' : '#f5d0fe', z: t.h + 5 }));
    }
    // selected tower radius, draft site, OSM masts, recommendations
    const selT = all.find((t) => t.id === s.sel); if (selT) f.push(K.ln(K.circle(selT.xy, selT.r, 72).concat([[selT.xy[0] + selT.r, selT.xy[1]]]), { color: '#e879f9', w: 1.6, dash: 1, opacity: 0.9 }));
    const dt = N.draftTower(); if (dt && (N.tab === 'build' || s.draft.edit)) f.push(K.ln(K.circle(dt.xy, dt.r, 72).concat([[dt.xy[0] + dt.r, dt.xy[1]]]), { color: '#f0abfc', w: 2, dash: 1 }));
    (N.osm || []).forEach((m) => f.push(K.pt(m.xy, { color: '#f8fafc', r: 5, stroke: '#0f172a', sw: 2, label: 'OSM', ts: 10, dy: 1 })));
    if (N.tab === 'ai') N.recs().forEach((r, i) => f.push(K.pt(r.xy, { color: '#a855f7', r: 9, stroke: '#f5d0fe', sw: 2.5, label: String(i + 1), ts: 12 }), K.ln(K.circle(r.xy, 800, 48).concat([[r.xy[0] + 800, r.xy[1]]]), { color: '#c084fc', w: 1.2, dash: 1, opacity: 0.8 })));
    // selected building: outline + link from the serving tower
    const b = s.bkey && U.d.byKey.get(s.bkey);
    if (b) { const I = N.bInfo(b, R); f.push(K.ln(b.ringXY.concat([b.ringXY[0]]), { color: '#ffffff', w: 2.4 })); if (I.t) f.push(K.ln([I.t.xy, b.xy], { color: CCOL[CLS[I.cls]], w: 2.2, blur: 0.6, opacity: 0.95 })); }
    K.set('tool', f);
    N.anim(vis.length ? vis : []);
  };
  N.allTowers = () => {
    const s = st(), out = [];
    for (const t of N.demoSites()) if (t.gens.includes(s.gen) && (!netOfOp(s.op) || t.net === netOfOp(s.op))) out.push(Object.assign({}, t, { r: s.cfg[s.gen].r }));
    for (const u of s.towers) if (u.gen === s.gen && (!netOfOp(s.op) || u.net === netOfOp(s.op)) && u.id !== s.draft.edit) out.push({ id: u.id, net: u.net, xy: K.xy(u.ll), h: u.h, r: u.r, src: 'user', name: u.name });
    const dt = (N.tab === 'build' || s.draft.edit) && N.draftTower(); if (dt) out.push(dt);
    return out;
  };
  N.anim = (vis) => {
    const s = st(); if (!s.waves || !vis.length) { K.stop('network'); return; }
    const c = U.view(), mid = [(c.box[0] + c.box[2]) / 2, (c.box[1] + c.box[3]) / 2], live = Q.map && Q.map.kind === 'live';
    const T = vis.slice().sort((a, b) => Math.hypot(a.xy[0] - mid[0], a.xy[1] - mid[1]) - Math.hypot(b.xy[0] - mid[0], b.xy[1] - mid[1])).slice(0, 36);
    K.animate('network', (sec) => {
      const o = [];
      T.forEach((t, ti) => {
        const Rv = Math.min(t.r, 420), col2 = t.src === 'demo' ? '#22d3ee' : '#e879f9';
        for (let k = 0; k < 3; k++) {
          const ph = (sec * 0.42 + k / 3 + ti * 0.137) % 1, rr = 8 + ph * Rv, colK = k % 2 ? '#a855f7' : col2;
          o.push(K.pg(K.circle(t.xy, rr, 48), { color: colK, opacity: (1 - ph) * 0.13 }));
          o.push(K.ln(K.circle(t.xy, rr, 48).concat([[t.xy[0] + rr, t.xy[1]]]), { color: colK, w: 1.4, opacity: (1 - ph) * 0.9, blur: 0.4 }));
          if (ph < 0.32) { const r2 = 3 + ph * 110; if (live) o.push(extRing(t.xy, r2, r2 + 0.9, t.h - 1.6, t.h - 0.9, colK)); else o.push(K.ln(K.circle(t.xy, r2, 32).concat([[t.xy[0] + r2, t.xy[1]]]), { color: colK, w: 2, opacity: 1 - ph * 3, z: t.h - 1 })); }
        }
        const pulse = 0.5 + 0.5 * Math.sin(sec * 4 + ti); o.push(K.pt(t.xy, { color: '#e0f2fe', r: 3 + pulse * 3, stroke: col2, sw: 3, blur: 0.5, opacity: 0.9, z: t.h + 5 }));
      });
      return o;
    });
  };

  /* ---------- panel ---------- */
  const tabs = () => `<div class="xt-tabs" role="tablist">${['map', 'build', 'ai', 'stats'].map((k) => `<button role="tab" data-nt="${k}" class="${N.tab === k ? 'on' : ''}" aria-selected="${N.tab === k}">${esc(tr('t_' + k))}</button>`).join('')}</div>`;
  const genSeg = (id, v) => `<div class="xt-seg nt-gen" id="${id}">${Object.keys(GEN).map((g) => `<button data-g="${g}" class="${v === g ? 'on' : ''}">${esc(GEN[g].lbl)}</button>`).join('')}</div>`;
  const pill = (k) => `<span class="nt-pill" style="--c:${CCOL[CLS[k]]}">${esc(tr('c_' + CLS[k]))}</span>`;
  const bars = (k) => `<span class="nt-bars" aria-hidden="true">${[0, 1, 2, 3].map((i) => `<i class="${4 - k > i ? 'on' : ''}" style="--c:${CCOL[CLS[k]]}"></i>`).join('')}</span>`;
  const dBm = (v) => v <= -900 ? '—' : Q.n(v, 0) + ' дБм';
  const mb = (v) => v >= 100 ? Q.n(v, 0) : v >= 10 ? Q.n(v, 1) : Q.n(v, 2);
  const legend = () => `<div class="nt-leg">${CLS.map((c, k) => `<button data-cls="${k}" class="${N.only === k ? 'on' : ''}" style="--c:${CCOL[c]}"><i></i>${esc(tr('c_' + c))}</button>`).join('')}</div>`;
  N.svgHero = () => {   // compact animated tower: lattice, antennas, pulsing arcs and expanding waves (CSS)
    const s = st(), g = GEN[s.gen], net = netOfOp(s.op), col = net ? NETS[net].col : '#22d3ee', X = 252;
    const P = []; for (let i = 0; i < 7; i++) { const y0 = 118 - i * 11.5, y1 = y0 - 11.5, w0 = 24 - i * 2.6, w1 = 24 - (i + 1) * 2.6; P.push(`M${X - w0} ${y0}L${X - w1} ${y1}M${X + w0} ${y0}L${X + w1} ${y1}M${X - w0} ${y0}L${X + w1} ${y1}M${X + w0} ${y0}L${X - w1} ${y1}M${X - w1} ${y1}H${X + w1}`); }
    const S = N._lastS;
    return `<svg viewBox="0 0 320 132" class="nt-hero" role="img" aria-label="${esc(tr('hero'))}"><defs><radialGradient id="ntG" cx="78%" cy="30%" r="55%"><stop offset="0" stop-color="${col}" stop-opacity=".35"/><stop offset="1" stop-color="#061224" stop-opacity="0"/></radialGradient><linearGradient id="ntS" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#e0f2fe"/><stop offset="1" stop-color="#38bdf8"/></linearGradient></defs>
      <rect width="320" height="132" fill="#061224"/><rect width="320" height="132" fill="url(#ntG)"/>
      ${[0, 1, 2].map((k) => `<circle cx="${X}" cy="30" r="14" fill="none" stroke="${k % 2 ? '#a855f7' : col}" stroke-width="1.6" class="nt-wv" style="animation-delay:${k * 0.8}s"/>`).join('')}
      ${[1, 2, 3].map((k) => `<path d="M${X - 8 - k * 7} ${26 - k * 5}A${10 + k * 7} ${10 + k * 7} 0 0 1 ${X + 8 + k * 7} ${26 - k * 5}" fill="none" stroke="${k % 2 ? col : '#c084fc'}" stroke-width="2.2" stroke-linecap="round" class="nt-arc" style="animation-delay:${k * 0.25}s"/>`).join('')}
      <path d="${P.join('')}" stroke="url(#ntS)" stroke-width="1.3" fill="none"/>
      <path d="M${X} 38V12" stroke="#e2e8f0" stroke-width="1.8"/><rect x="${X - 13}" y="30" width="4" height="10" rx="1" fill="#f8fafc"/><rect x="${X + 9}" y="30" width="4" height="10" rx="1" fill="#f8fafc"/><circle cx="${X}" cy="11" r="2.6" fill="#a855f7" class="nt-bk"/>
      <ellipse cx="${X}" cy="119" rx="46" ry="6" fill="none" stroke="${col}" stroke-opacity=".55"/><path d="M${X - 34} 119H${X + 34}" stroke="${col}" stroke-width="2.4" stroke-linecap="round" opacity=".8"/>
      <text x="16" y="34" class="nt-ht">${esc(g.lbl)}</text><text x="16" y="52" class="nt-hs">${esc(g.tech)} · ${Q.n(s.cfg[s.gen].f)} MHz · ${s.cfg[s.gen].p} дБм</text>
      <text x="16" y="70" class="nt-hs"><tspan fill="${col}">●</tspan> ${esc(net ? NETS[net].lbl : tr('op_all'))}</text>
      ${S ? `<text x="16" y="98" class="nt-hk">${Q.pct(S.popCov, 1)}</text><text x="16" y="113" class="nt-hs">${esc(tr('kPop'))}</text><text x="118" y="98" class="nt-hk">${mb(S.dl)}</text><text x="118" y="113" class="nt-hs">${esc(tr('mbps'))}</text>` : ''}</svg>`;
  };
  const head = () => {
    const d = U.d;
    return `<section class="xt-hero"><div class="xt-hero-t"><span class="xt-eye xt-eye-n">${esc(tr('hero'))}</span><p>${esc(tr('sub'))}</p></div><div class="xt-tags">${K.tag('demo', tr('demoT'))}${K.tag('sim', tr('simT'))}${d ? K.tag(d.kind === 'osm' ? 'ver' : 'demo', d.kind === 'osm' ? tr('osmT') : tr('demoB')) : ''}</div></section><div class="xt-diag nt-diag">${N.svgHero()}</div>${tabs()}`;
  };
  const opChips = (s) => `<div class="nt-ops" id="nOps">${OPS.map(([k]) => `<button data-op="${k}" class="${s.op === k ? 'on' : ''}"${k !== 'all' ? ` style="--c:${NETS[netOfOp(k)].col}"` : ''}>${esc(k === 'all' ? tr('op_all') : OPL[k])}</button>`).join('')}</div>`;
  const selF = (id, v, opts) => `<select id="${id}" class="xt-sel">${opts.map((o) => `<option value="${o}"${+v === o ? ' selected' : ''}>${Q.n(o)} MHz</option>`).join('')}</select>`;

  Q.views.network = {
    sub: null,
    form: () => {
      const s = st(), d = U.d;
      if (!d) return `<div class="xt xt-n">${head()}<p class="xt-sm">${esc(tr('loading'))}… <b id="uProg">${U.prog ? U.prog[0] + ' / ' + U.prog[1] : ''}</b></p></div>`;
      const c = s.cfg[s.gen];
      if (N.tab === 'map') return `<div class="xt xt-n">${head()}
        <section class="xt-card"><div class="xt-fld"><span>${esc(tr('gen'))}</span>${genSeg('nGen', s.gen)}</div>
          <div class="xt-fld"><span>${esc(tr('op'))}</span>${opChips(s)}</div><p class="xt-sm">${esc(tr('opNote'))}</p>
          <div class="xt-row">${K.toggle('nHeat', tr('heat'), s.heat)}${K.toggle('nWaves', tr('waves'), s.waves)}</div>
          <div class="xt-fld"><span>${esc(tr('where'))}</span><div class="xt-seg" id="nIn"><button data-in="0" class="${s.inside ? '' : 'on'}">${esc(tr('outside'))}</button><button data-in="1" class="${s.inside ? 'on' : ''}">${esc(tr('inside'))}</button></div></div>
          <div class="xt-fld"><span>${esc(tr('legend'))}</span>${legend()}</div><p class="xt-sm">${esc(tr('hint'))}</p></section>
        <details class="xt-card" id="nParams"><summary>${esc(tr('params'))} · ${esc(GEN[s.gen].lbl)}</summary>
          <div class="xt-fld"><span>${esc(tr('freq'))}</span>${selF('nF', c.f, GEN[s.gen].freqs)}</div>
          ${K.slider('nP', tr('ptx'), c.p, 37, 49, 1, c.p + ' дБм · ' + Q.n(lin(c.p) / 1000, 0) + ' Вт')}
          ${K.slider('nR', tr('rad'), c.r, 500, 8000, 100, Q.n(c.r / 1000, 1) + ' ' + tr('km'))}
          <p class="xt-sm">${esc(tr('paramsN'))}</p></details></div>`;
      if (N.tab === 'build') {
        const x = s.draft, cost = N.cost(x.h, x.gen), over = cost > x.budget * 1e6, at = x.at ? x.at[1].toFixed(5) + ', ' + x.at[0].toFixed(5) : tr('notSet');
        return `<div class="xt xt-n">${head()}
          <section class="xt-card">${x.edit ? `<div class="xt-msg">${esc(tr('editing', { n: (s.towers.find((u) => u.id === x.edit) || {}).name || x.edit }))}</div>` : ''}
            <div class="xt-kv"><span>${esc(tr('at'))}</span><b id="nAt">${esc(at)}</b></div>
            <div class="xt-row"><button class="xt-btn ghost${N.picking ? ' pri' : ''}" id="nPick">${esc(N.picking ? tr('picking') : tr('pick'))}</button></div>
            ${K.slider('dH', tr('h'), x.h, 15, 60, 1, x.h + ' ' + tr('m'))}
            <div class="xt-fld"><span>${esc(tr('g'))}</span>${genSeg('dGen', x.gen)}</div>
            <div class="xt-fld"><span>${esc(tr('f'))}</span>${selF('dF', x.f, GEN[x.gen].freqs)}</div>
            ${K.slider('dP', tr('p'), x.p, 37, 49, 1, x.p + ' дБм · ' + Q.n(lin(x.p) / 1000, 0) + ' Вт')}
            ${K.slider('dR', tr('r'), x.r, 300, 8000, 100, Q.n(x.r / 1000, 1) + ' ' + tr('km'))}
            ${K.slider('dB', tr('budget'), x.budget, 30, 300, 5, Q.n(x.budget) + ' ' + Q.t('mn'))}
            <div class="xt-fld"><span>${esc(tr('netw'))}</span><div class="nt-ops" id="dNet">${NETK.map((k) => `<button data-net="${k}" class="${x.net === k ? 'on' : ''}" style="--c:${NETS[k].col}">${esc(NETS[k].lbl)}</button>`).join('')}</div></div>
            <div class="xt-kv"><span>${esc(tr('cost'))} ${K.tag('est', tr('estT'))}</span><b id="nCost" class="${over ? 'nt-bad' : ''}">${Q.kzt(cost)}</b></div>
            <p class="xt-sm nt-bad" id="nOver"${over ? '' : ' hidden'}>${esc(tr('overB', { c: Q.kzt(cost), b: Q.kzt(x.budget * 1e6) }))}</p>
            <div class="xt-acts nt-acts">
              <button class="xt-btn pri" id="nInst"${x.edit ? ' hidden' : ''}>${esc(tr('install'))}</button>
              <button class="xt-btn" id="nEdit">${esc(tr('edit'))}</button>
              <button class="xt-btn${x.edit ? ' pri' : ''}" id="nSave">${esc(tr('save'))}</button>
              <button class="xt-btn dng" id="nDel">${esc(tr('del'))}</button>
              <button class="xt-btn ghost" id="nReset">${esc(tr('reset'))}</button></div></section>
          <section class="xt-card"><h4>${esc(tr('mine'))}</h4><div id="nList"></div></section></div>`;
      }
      if (N.tab === 'ai') return `<div class="xt xt-n">${head()}<section class="xt-card"><div class="xt-fld"><span>${esc(tr('gen'))}</span>${genSeg('nGen', s.gen)}</div><div class="xt-fld"><span>${esc(tr('op'))}</span>${opChips(s)}</div><p class="xt-sm">${esc(tr('recSub'))}</p></section></div>`;
      return `<div class="xt xt-n">${head()}<section class="xt-card"><div class="xt-fld"><span>${esc(tr('gen'))}</span>${genSeg('nGen', s.gen)}</div><div class="xt-fld"><span>${esc(tr('op'))}</span>${opChips(s)}</div></section>
        <details class="xt-card"><summary>${esc(tr('method'))}</summary><p class="xt-sm">${esc(tr('methodT'))}</p><p class="xt-sm">${esc(tr('opNote'))}</p></details></div>`;
    },
    bind: (el) => {
      const s = st();
      if (Q.map && Q.map.setTheme) Q.map.setTheme('night');
      $$('[data-nt]', el).forEach((b) => b.onclick = () => { N.tab = b.dataset.nt; N.picking = false; N.only = null; Q.refreshView(true); });
      if (!U.d) { Promise.resolve(U.ensure()).then((d) => { if (!d) return; if (Q.S.view === 'network') { Q.refreshView(true); N.overview(); } }); return; }
      if (!N._flown) { N._flown = true; setTimeout(N.overview, 50); }
      N.loadOsm();
      U.onMove(() => { if (Q.S.view === 'network') N.draw(); });
      $$('#nGen [data-g]', el).forEach((b) => b.onclick = () => { s.gen = b.dataset.g; s.sel = null; Q.save(); Q.refreshView(true); });
      $$('#nOps [data-op]', el).forEach((b) => b.onclick = () => { s.op = b.dataset.op; s.sel = null; Q.save(); Q.refreshView(true); });
      $$('#nIn [data-in]', el).forEach((b) => b.onclick = () => { s.inside = b.dataset.in === '1'; Q.save(); $$('#nIn [data-in]', el).forEach((x) => x.classList.toggle('on', x === b)); N.draw(); });
      const hb = $('#nHeat', el); if (hb) hb.onchange = (e) => { s.heat = e.target.checked; Q.save(); N.draw(); };
      const wv = $('#nWaves', el); if (wv) wv.onchange = (e) => { s.waves = e.target.checked; Q.save(); N.draw(); };
      $$('.nt-leg [data-cls]', el).forEach((b) => b.onclick = () => { const k = +b.dataset.cls; N.only = N.only === k ? null : k; $$('.nt-leg [data-cls]').forEach((x) => x.classList.toggle('on', +x.dataset.cls === N.only)); N.draw(); });
      const c = s.cfg[s.gen], sl = (id, obj, key, fmt, after) => { const i = $('#' + id, el); if (!i) return; i.oninput = () => { obj[key] = +i.value; K.sliderFill(i); $('#' + id + 'O', el).innerHTML = fmt(+i.value); if (after) after(true); }; i.onchange = () => { Q.save(); if (after) after(false); }; };
      const recalc = (live) => { if (live) return; N._recs = null; Q.refreshView(true); };
      sl('nP', c, 'p', (v) => v + ' дБм · ' + Q.n(lin(v) / 1000, 0) + ' Вт', recalc); sl('nR', c, 'r', (v) => Q.n(v / 1000, 1) + ' ' + tr('km'), recalc);
      const nf = $('#nF', el); if (nf) nf.onchange = () => { c.f = +nf.value; Q.save(); Q.refreshView(true); };
      // construction
      const x = s.draft, live = (fast) => { N.costLine(); if (fast) { clearTimeout(N._lt); N._lt = setTimeout(N.live, 120); } else N.live(); };
      sl('dH', x, 'h', (v) => v + ' ' + tr('m'), live); sl('dP', x, 'p', (v) => v + ' дБм · ' + Q.n(lin(v) / 1000, 0) + ' Вт', live); sl('dR', x, 'r', (v) => Q.n(v / 1000, 1) + ' ' + tr('km'), live); sl('dB', x, 'budget', (v) => Q.n(v) + ' ' + Q.t('mn'), () => N.costLine());
      $$('#dGen [data-g]', el).forEach((b) => b.onclick = () => { x.gen = b.dataset.g; x.f = GEN[x.gen].f; x.p = GEN[x.gen].p; if (x.gen === '5g') x.r = Math.min(x.r, 1500); s.gen = x.gen; Q.save(); Q.refreshView(true); });
      const df = $('#dF', el); if (df) df.onchange = () => { x.f = +df.value; Q.save(); N.live(); };
      $$('#dNet [data-net]', el).forEach((b) => b.onclick = () => { x.net = b.dataset.net; if (s.op !== 'all' && netOfOp(s.op) !== x.net) s.op = 'all'; Q.save(); Q.refreshView(true); });
      const on = (id, fn) => { const b = $('#' + id, el); if (b) b.onclick = fn; };
      on('nPick', () => { N.picking = !N.picking; if (N.picking) Q.notify(tr('nPick'), 'info'); Q.refreshView(true); });
      on('nInst', N.install); on('nEdit', () => N.edit(s.sel && s.towers.some((u) => u.id === s.sel) ? s.sel : null)); on('nSave', N.save); on('nDel', () => N.del(x.edit || (s.towers.some((u) => u.id === s.sel) ? s.sel : null))); on('nReset', N.reset);
      N.list();
    },
    results: () => {
      if (!U.d) return '';
      const s = st(), R = N.current(); if (!R) return '';
      setTimeout(N.draw, 0);
      const S = N.stats(R); if (N._lastS !== S) { N._lastS = S; setTimeout(() => { const h = $('.nt-diag'); if (h) h.innerHTML = N.svgHero(); }, 0); }
      if (N.tab === 'map') return `<div class="xt xt-n">${N.infoCard(R)}${N.kpis(S, R, true)}</div>`;
      if (N.tab === 'build') return `<div class="xt xt-n">${N.compare()}</div>`;
      if (N.tab === 'ai') return `<div class="xt xt-n">${N.recHtml()}</div>`;
      return `<div class="xt xt-n">${N.dashboard()}</div>`;
    },
    bindResults: (el) => {
      const s = st();
      $$('[data-rec]', el).forEach((b) => b.onclick = () => N.preview(+b.dataset.rec, b.dataset.act === 'inst'));
      $$('[data-gg]', el).forEach((b) => b.onclick = () => { s.gen = b.dataset.gg; Q.save(); Q.refreshView(true); });
      $$('[data-ccls]', el).forEach((b) => b.onclick = () => { const k = +b.dataset.ccls; N.only = N.only === k ? null : k; Q.refreshView(); N.draw(); });
      $$('[data-dz]', el).forEach((b) => b.onclick = () => { const x = U.d.distById.get(b.dataset.dz); if (x) Q.map.flyTo({ center: Q.pad(K.ll(x.c), 14.2), zoom: 14.2, pitch: 50, duration: 1200 }); });
      $$('[data-te]', el).forEach((b) => b.onclick = () => N.edit(b.dataset.te));
      $$('[data-td]', el).forEach((b) => b.onclick = () => N.del(b.dataset.td));
    },
    onMapClick: (e) => {
      if (!U.d) return false; const s = st(), xy = K.xy(e.lngLat);
      if (N.tab === 'build' && (N.picking || !s.draft.at || !N.towerAt(xy))) {
        const c = N.check(xy, s.draft.edit); if (!c.ok) { Q.notify(tr(c.k, { x: c.x || '' }), 'warn'); return true; }
        s.draft.at = e.lngLat.slice(); N.picking = false; s.sel = s.draft.edit || null; Q.save(); Q.notify(tr('nPicked'), 'ok'); Q.refreshView(true); return true;
      }
      const t = N.towerAt(xy); if (t) { s.sel = t.id; s.bkey = null; Q.save(); Q.refreshView(true); return true; }
      const m = (N.osm || []).length && U.near(xy, N.osm, (q) => q.xy, 14); if (m) { s.sel = 'osm:' + m.osm; s.bkey = null; Q.save(); Q.refreshView(true); return true; }
      const b = U.bldAt(xy); if (b) { s.bkey = b.key; s.sel = null; Q.save(); if (N.tab !== 'map') N.tab = 'map'; Q.refreshView(true); return true; }
      if (s.sel || s.bkey) { s.sel = null; s.bkey = null; Q.save(); Q.refreshView(true); return true; }
      return false;
    },
    leave: () => { N.picking = false; N.only = null; K.stop('network'); K.set('tool', []); K.set('ncov', []); if (Q.map && Q.map.setTheme) Q.map.setTheme(Q.S.theme); }
  };
  N.towerAt = (xy) => { const L = N.allTowers(); return U.near(xy, L, (t) => t.xy, 16); };
  N.overview = () => { const D = N.dom(); if (!D || !Q.map) return; const c = [(D.x0 + D.x0 + D.nx * C) / 2, (D.y0 + D.y0 + D.ny * C) / 2]; Q.map.flyTo({ center: Q.pad(K.ll(c), 12.6), zoom: 12.6, pitch: 48, bearing: -12, duration: 1600 }); };
  N.costLine = () => { const x = st().draft, cost = N.cost(x.h, x.gen), over = cost > x.budget * 1e6, el = $('#nCost'), w = $('#nOver'); if (el) { el.textContent = Q.kzt(cost); el.classList.toggle('nt-bad', over); } if (w) { w.hidden = !over; w.textContent = tr('overB', { c: Q.kzt(cost), b: Q.kzt(x.budget * 1e6) }); } };
  N.live = () => { const r = $('#vres'); if (r) { r.innerHTML = Q.views.network.results(); Q.views.network.bindResults(r); } };

  /* ---------- result cards ---------- */
  const kv = (l, v) => `<div class="xt-kv"><span>${esc(l)}</span><b>${v}</b></div>`;
  N.infoCard = (R) => {
    const s = st();
    if (s.bkey && U.d.byKey.get(s.bkey)) {
      const b = U.d.byKey.get(s.bkey), I = N.bInfo(b, R), g = GEN[R.gen];
      return `<section class="xt-card xt-res nt-info"><h4>${esc(tr('bld'))} ${K.tag('est', tr('estT'))}</h4>${U.bldCard(b, '')}
        <div class="nt-sig">${bars(I.cls)}<div><b>${esc(dBm(I.lvl))}</b><small>${esc(tr('inSig'))} · ${esc(g.metric)}</small></div>${pill(I.cls)}</div>
        ${I.t ? `<div class="xt-stats">${K.stat(tr('dl'), mb(I.dl) + ' <em>' + esc(tr('mbps')) + '</em>', esc(g.lbl), 'cool')}${K.stat(tr('ul'), mb(I.ul) + ' <em>' + esc(tr('mbps')) + '</em>', '', 'cool')}${K.stat(tr('lat'), Q.n(I.lat, 0) + ' <em>' + esc(tr('ms')) + '</em>', '', I.lat < 40 ? 'good' : 'warm')}${K.stat(tr('quality'), esc(tr('c_' + CLS[I.cls])), esc(tr('sinr')) + ' ' + Q.n(I.sinr, 1) + ' dB', I.cls <= 1 ? 'good' : I.cls === 2 ? 'warm' : 'bad')}</div>
          ${kv(tr('outSig'), esc(dBm(I.out)))}${kv(tr('srv'), esc(I.t.id + ' · ' + NETS[I.t.net].lbl + ' · ' + Q.n(I.dist / 1000, 2) + ' ' + tr('km')))}` : `<div class="xt-msg bad">${esc(tr('noSrv'))}</div>`}
        <div class="xt-sub"><h5>${esc(tr('gens'))}</h5><div class="nt-gens">${I.gens.map((x) => `<span style="--c:${CCOL[CLS[x.cls]]}"><b>${esc(GEN[x.g].lbl)}</b><small>${x.cls === 4 ? esc(tr('no')) : esc(tr('c_' + CLS[x.cls])) + ' · ' + mb(x.dl) + ' ' + esc(tr('mbps'))}</small></span>`).join('')}</div></div>
        <p class="xt-sm">${esc(tr('measN'))}</p></section>`;
    }
    const om = s.sel && String(s.sel).startsWith('osm:') && (N.osm || []).find((q) => 'osm:' + q.osm === s.sel);
    if (om) return `<section class="xt-card xt-res nt-info"><h4>${esc(tr('osmMast'))} ${K.tag('ver', 'OSM')}</h4>${kv('OSM', esc(om.osm))}${om.name ? kv(tr('tower'), esc(om.name)) : ''}${om.height ? kv(tr('height'), Q.n(om.height) + ' ' + tr('m')) : ''}${om.operator ? kv(tr('op'), esc(om.operator)) : ''}<p class="xt-sm">${esc(tr('osmMastN'))}</p></section>`;
    const t = s.sel && N.allTowers().find((q) => q.id === s.sel);
    if (t) {
      const ti = R.T.findIndex((q) => q.id === t.id), V = N.eval(R), L = ti >= 0 ? V.tower[ti] : null, u = s.towers.find((q) => q.id === t.id), demo = N.demoSites().find((q) => q.id === t.id);
      const gens = demo ? demo.gens : [u ? u.gen : s.draft.gen], cfg = u || (t.src === 'draft' ? s.draft : s.cfg[s.gen]);
      return `<section class="xt-card xt-res nt-info"><h4>${esc(tr('tower'))} ${esc(t.id)} ${K.tag(t.src === 'demo' ? 'demo' : 'sim', tr('src_' + t.src))}</h4>
        ${kv(tr('netw'), `<span class="nt-dotc" style="--c:${NETS[t.net].col}"></span>${esc(NETS[t.net].lbl)}`)}${kv(tr('height'), Q.n(t.h) + ' ' + tr('m'))}${kv(tr('gens'), esc(gens.map((g) => GEN[g].lbl).join(' · ')))}
        ${kv(tr('freq') + ' · ' + tr('ptx'), Q.n(cfg.f) + ' MHz · ' + cfg.p + ' дБм')}${kv(tr('rad'), Q.n(t.r / 1000, 1) + ' ' + tr('km'))}
        ${L ? `<div class="xt-stats">${K.stat(tr('served'), Q.n(L.pop), esc(NETS[t.net].lbl), 'cool')}${K.stat(tr('active'), Q.n(L.act), '', '')}${K.stat(tr('cap'), Q.n(L.cap) + ' <em>' + esc(tr('mbps')) + '</em>', esc(GEN[R.gen].lbl), 'cool')}${K.stat(tr('avgDl'), mb(L.per) + ' <em>' + esc(tr('mbps')) + '</em>', esc(tr('perUser')), 'good')}</div>` : ''}
        ${u ? `<div class="xt-acts"><button class="xt-btn" data-te="${esc(u.id)}">${esc(tr('edit'))}</button><button class="xt-btn dng" data-td="${esc(u.id)}">${esc(tr('del'))}</button></div>` : ''}
        <p class="xt-sm">${esc(t.src === 'demo' ? tr('opNote') : tr('measN'))}</p></section>`;
    }
    return '';
  };
  N.kpis = (S, R, short) => {
    const g = GEN[R.gen];
    return `<section class="xt-card xt-res"><h4>${esc(U.tr('lv_city'))} · ${esc(g.lbl)} · ${esc(netOfOp(st().op) ? NETS[netOfOp(st().op)].lbl : tr('op_all'))} ${K.tag('sim', tr('simT'))}</h4><div class="xt-stats">
      ${K.stat(tr('kPop'), Q.pct(S.popCov, 1), Q.n(S.cov) + ' / ' + Q.n(S.pop) + ' ' + esc(tr('resid')), S.popCov > 0.9 ? 'good' : 'warm')}
      ${K.stat(tr('kCov'), Q.pct(S.areaCov, 0), Q.n(S.areaKm2, 1) + ' ' + esc(tr('km2')), 'cool')}
      ${K.stat(tr('kDl'), mb(S.dl) + ' <em>' + esc(tr('mbps')) + '</em>', esc(tr('estT')), 'cool')}
      ${K.stat(tr('kLat'), Q.n(S.lat, 0) + ' <em>' + esc(tr('ms')) + '</em>', esc(tr('estT')), S.lat < 40 ? 'good' : 'warm')}
      ${K.stat(tr('kStrong'), Q.n(S.strongKm2, 1) + ' <em>' + esc(tr('km2')) + '</em>', '', 'good')}
      ${K.stat(tr('kWeak'), Q.n(S.weakKm2, 1) + ' <em>' + esc(tr('km2')) + '</em>', '', S.weakKm2 > 1 ? 'bad' : '')}
      </div>${short ? N.clsBar(S) : ''}<p class="xt-sm">${esc(tr('covDef'))} ${esc(tr('measN'))}</p></section>`;
  };
  N.clsBar = (S) => `<div class="xt-sub"><h5>${esc(tr('byClass'))}</h5><div class="nt-stack">${CLS.map((c, k) => S.byCls[k] > 0 ? `<button data-ccls="${k}" class="${N.only === k ? 'on' : ''}" style="width:${Math.max(1.5, S.byCls[k] / Math.max(1, S.pop) * 100).toFixed(1)}%;--c:${CCOL[c]}" title="${esc(tr('c_' + c))}: ${Q.n(S.byCls[k])}"></button>` : '').join('')}</div>
    <div class="nt-stk-l">${CLS.map((c, k) => `<span style="--c:${CCOL[c]}"><i></i>${esc(tr('c_' + c))} <b>${Q.pct(S.byCls[k] / Math.max(1, S.pop), 0)}</b></span>`).join('')}</div><p class="xt-sm">${esc(tr('classClick'))}</p></div>`;
  N.compare = () => {
    const s = st(), x = s.draft;
    if (!x.at) return `<section class="xt-card"><h4>${esc(tr('cmpT'))}</h4><p class="xt-sm">${esc(tr('noDraft'))}</p></section>`;
    const gen = x.gen, net = x.net, op = s.op !== 'all' && netOfOp(s.op) === net ? s.op : 'all';
    const R0 = x.edit ? N.compute(gen, op, { skip: x.edit }) : N.compute(gen, op), R1 = N.withTower(R0, N.draftTower()), A = N.stats(R0), B = N.stats(R1);
    const add = B.cov - A.cov, red = A.weakKm2 - B.weakKm2, cost = N.cost(x.h, gen), mx = Math.max(A.pop, 1);
    const row = (l, a, b, f, good) => `<div class="nt-ba"><span>${esc(l)}</span><b>${f(a)}</b><i>→</i><b class="${good(b, a) ? 'up' : b === a ? '' : 'dn'}">${f(b)}</b></div>`;
    return `<section class="xt-card xt-res"><h4>${esc(tr('cmpT'))} · ${esc(GEN[gen].lbl)} · ${esc(NETS[net].lbl)} ${K.tag('sim', tr('simT'))}</h4>
      <div class="xt-stats">${K.stat(tr('addPop'), (add >= 0 ? '+' : '') + Q.n(add), esc(tr('resid')), add > 0 ? 'good' : '')}${K.stat(tr('weakRed'), Q.n(red, 2) + ' <em>' + esc(tr('km2')) + '</em>', A.weakKm2 ? Q.pct(red / A.weakKm2, 1) : '—', red > 0 ? 'good' : '')}${K.stat(tr('cost'), Q.kzt(cost), esc(tr('estT')), cost > x.budget * 1e6 ? 'bad' : 'warm')}</div>
      <div class="nt-ba-h"><span></span><small>${esc(tr('before'))}</small><i></i><small>${esc(tr('after'))}</small></div>
      ${row(tr('popCov'), A.popCov, B.popCov, (v) => Q.pct(v, 2), (b, a) => b > a)}
      ${row(tr('strongA'), A.strongKm2, B.strongKm2, (v) => Q.n(v, 2) + ' ' + tr('km2'), (b, a) => b > a)}
      ${row(tr('weakA'), A.weakKm2, B.weakKm2, (v) => Q.n(v, 2) + ' ' + tr('km2'), (b, a) => b < a)}
      ${row(tr('kDl'), A.dl, B.dl, (v) => mb(v) + ' ' + tr('mbps'), (b, a) => b > a)}
      ${row(tr('kLat'), A.lat, B.lat, (v) => Q.n(v, 0) + ' ' + tr('ms'), (b, a) => b < a)}
      <div class="nt-twin">${CLS.map((c, k) => `<div><i style="--c:${CCOL[c]};height:${(A.byCls[k] / mx * 100).toFixed(1)}%" title="${esc(tr('before'))}: ${Q.n(A.byCls[k])}"></i><i class="b" style="--c:${CCOL[c]};height:${(B.byCls[k] / mx * 100).toFixed(1)}%" title="${esc(tr('after'))}: ${Q.n(B.byCls[k])}"></i><span>${esc(tr('c_' + c))}</span></div>`).join('')}</div>
      <p class="xt-sm">${esc(tr('covDef'))} ${esc(tr('measN'))}</p></section>`;
  };
  N.recHtml = () => {
    const s = st(), L = N.recs(), S = N.stats(N.compute(s.gen, s.op));
    const inv = L.reduce((t, r) => t + r.cost, 0), def = S.byCls[3] + S.byCls[4];
    return `<section class="xt-card xt-res"><h4>${esc(tr('recT'))} · ${esc(GEN[s.gen].lbl)} ${K.tag('sim', tr('simT'))}</h4><div class="xt-stats">
      ${K.stat(tr('recDeficit').split('(')[0], Q.n(def), esc(tr('c_vweak') + ' + ' + tr('c_none')), def ? 'bad' : 'good')}${K.stat(tr('recCnt'), L.length, '', 'cool')}${K.stat(tr('invest'), Q.kzt(inv), esc(tr('estT')), 'warm')}</div></section>
      <section class="xt-card">${L.length ? L.map((r, i) => `<div class="nt-rec"><span class="nt-num">${i + 1}</span><div><b>${esc(tr('recItem', { d: r.dist || '—', w: Q.n(r.deficit) }))}</b><small>${esc(tr('recGain', { g: Q.n(r.gain), c: Q.kzt(r.cost) }))} · −${Q.n(r.weakKm2, 2)} ${esc(tr('km2'))} · ${esc(NETS[r.net].lbl)}</small></div><div class="nt-rec-b"><button class="xt-btn sm" data-rec="${i}">${esc(tr('preview'))}</button><button class="xt-btn sm pri" data-rec="${i}" data-act="inst">${esc(tr('inst2'))}</button></div></div>`).join('') : `<p class="xt-sm">${esc(tr('noRec'))}</p>`}
      <p class="xt-sm">${esc(tr('recSub'))}</p></section>`;
  };
  N.dashboard = () => {
    const s = st(), R = N.compute(s.gen, s.op), S = N.stats(R), recs = N.recs(), inv = recs.reduce((t, r) => t + r.cost, 0);
    const G3 = Object.keys(GEN).map((g) => ({ g, S: N.stats(N.compute(g, s.op)) })), mxd = Math.max(1, ...G3.map((x) => x.S.dl));
    const B0 = N.stats(N.compute(s.gen, s.op, { user: false }));
    const V = N.eval(R), d = U.d, dist = new Map(); d.all.forEach((b, i) => { const p = b.pop || 0; if (!p) return; const o = dist.get(b.dist) || dist.set(b.dist, { p: 0, c: 0 }).get(b.dist); o.p += p; if (V.cls[i] <= 2) o.c += p; });
    const rows = [...dist.entries()].map(([id, o]) => ({ id, x: d.distById.get(id), v: o.p ? o.c / o.p : 0, p: o.p })).filter((r) => r.x).sort((a, b) => a.v - b.v);
    return `<section class="xt-card xt-res"><h4>${esc(GEN[s.gen].lbl)} · ${esc(netOfOp(s.op) ? NETS[netOfOp(s.op)].lbl : tr('op_all'))} ${K.tag('sim', tr('simT'))}</h4><div class="xt-stats">
        ${K.stat(tr('kTowers'), Q.n(S.towers), s.towers.filter((u) => u.gen === s.gen).length + ' ' + esc(tr('src_user').split(' ')[0].toLowerCase()), 'cool')}${K.stat(tr('kCov'), Q.pct(S.areaCov, 0), Q.n(S.areaKm2, 1) + ' ' + esc(tr('km2')), 'cool')}
        ${K.stat(tr('kStrong'), Q.n(S.strongKm2, 1) + ' <em>' + esc(tr('km2')) + '</em>', '', 'good')}${K.stat(tr('kWeak'), Q.n(S.weakKm2, 1) + ' <em>' + esc(tr('km2')) + '</em>', '', S.weakKm2 > 1 ? 'bad' : '')}
        ${K.stat(tr('kDl'), mb(S.dl) + ' <em>' + esc(tr('mbps')) + '</em>', esc(tr('estT')), 'cool')}${K.stat(tr('kLat'), Q.n(S.lat, 0) + ' <em>' + esc(tr('ms')) + '</em>', esc(tr('estT')), S.lat < 40 ? 'good' : 'warm')}
        ${K.stat(tr('kPop'), Q.pct(S.popCov, 1), Q.n(S.cov) + ' ' + esc(tr('resid')), S.popCov > 0.9 ? 'good' : 'warm')}${K.stat(tr('kRec'), recs.length, '', 'cool')}
        ${K.stat(tr('kInv'), Q.kzt(inv), esc(tr('estT')), 'warm')}</div>${N.clsBar(S)}</section>
      <section class="xt-card"><h4>${esc(tr('byGen'))}</h4><div class="nt-gbars">${G3.map((x) => `<button data-gg="${x.g}" class="${x.g === s.gen ? 'on' : ''}"><b>${esc(GEN[x.g].lbl)}</b><span class="nt-gb"><i style="width:${(x.S.popCov * 100).toFixed(1)}%"></i></span><em>${Q.pct(x.S.popCov, 1)}</em><span class="nt-gb s"><i style="width:${(x.S.dl / mxd * 100).toFixed(1)}%"></i></span><em>${mb(x.S.dl)} ${esc(tr('mbps'))}</em></button>`).join('')}</div><p class="xt-sm">${esc(tr('kPop'))} · ${esc(tr('kDl'))}. ${esc(tr('genClick'))}</p></section>
      <section class="xt-card"><h4>${esc(tr('base'))} → ${esc(tr('now'))}</h4>
        <div class="nt-ba"><span>${esc(tr('popCov'))}</span><b>${Q.pct(B0.popCov, 2)}</b><i>→</i><b class="${S.popCov > B0.popCov ? 'up' : ''}">${Q.pct(S.popCov, 2)}</b></div>
        <div class="nt-ba"><span>${esc(tr('weakA'))}</span><b>${Q.n(B0.weakKm2, 2)} ${esc(tr('km2'))}</b><i>→</i><b class="${S.weakKm2 < B0.weakKm2 ? 'up' : ''}">${Q.n(S.weakKm2, 2)} ${esc(tr('km2'))}</b></div>
        <div class="nt-ba"><span>${esc(tr('kDl'))}</span><b>${mb(B0.dl)} ${esc(tr('mbps'))}</b><i>→</i><b class="${S.dl > B0.dl ? 'up' : ''}">${mb(S.dl)} ${esc(tr('mbps'))}</b></div>
        <div class="nt-ba"><span>${esc(tr('kTowers'))}</span><b>${B0.towers}</b><i>→</i><b>${S.towers}</b></div></section>
      <section class="xt-card"><h4>${esc(tr('byDist'))}</h4><div class="xt-hb">${rows.slice(0, 10).map((r) => `<div class="xt-hb-a" data-dz="${esc(r.id)}"><span>${esc(U.dName(r.x))}</span><i><b style="width:${(r.v * 100).toFixed(1)}%;background:${r.v > 0.95 ? '#22c55e' : r.v > 0.8 ? '#facc15' : r.v > 0.6 ? '#f97316' : '#ef4444'}"></b></i><em>${Q.pct(r.v, 0)}</em></div>`).join('')}</div></section>
      <section class="xt-card"><h4>${esc(tr('share'))} ${K.tag('demo', tr('demoT'))}</h4>${NETK.map((k) => kv(NETS[k].lbl, Q.pct(NETS[k].share, 0) + ' · ' + N.demoSites().filter((t) => t.net === k).length + ' ' + tr('kTowers').toLowerCase())).join('')}<p class="xt-sm">${esc(tr('opNote'))}</p></section>`;
  };
  N.list = () => {
    const h = $('#nList'); if (!h) return; const s = st();
    h.innerHTML = s.towers.length ? s.towers.map((u) => `<div class="xt-item${s.draft.edit === u.id || s.sel === u.id ? ' on' : ''}"><span class="xt-dot" style="background:#e879f9;color:#e879f9"></span><span class="xt-item-t"><b>${esc(u.name)}</b><small>${esc(GEN[u.gen].lbl)} · ${u.h} ${esc(tr('m'))} · ${Q.n(u.f)} MHz · ${esc(NETS[u.net].lbl)} · ${Q.kzt(u.cost)}</small></span><button class="xt-btn sm" data-te="${esc(u.id)}">${esc(tr('edit'))}</button><button class="xt-btn sm dng" data-td="${esc(u.id)}">${esc(tr('del'))}</button></div>`).join('') : `<p class="xt-sm">${esc(tr('none'))}</p>`;
    $$('[data-te]', h).forEach((b) => b.onclick = () => N.edit(b.dataset.te)); $$('[data-td]', h).forEach((b) => b.onclick = () => N.del(b.dataset.td));
  };

  /* ---------- actions ---------- */
  N.install = () => {
    const s = st(), x = s.draft;
    if (!x.at) { N.picking = true; Q.notify(tr('nPick'), 'info'); Q.refreshView(true); return null; }
    const c = N.check(K.xy(x.at)); if (!c.ok) { Q.notify(tr(c.k, { x: c.x || '' }), 'warn'); return null; }
    const cost = N.cost(x.h, x.gen); if (cost > x.budget * 1e6) { Q.notify(tr('overB', { c: Q.kzt(cost), b: Q.kzt(x.budget * 1e6) }), 'warn'); return null; }
    s.seq = (s.seq || 0) + 1; const u = { id: 'V' + String(s.seq).padStart(2, '0'), name: tr('name') + ' ' + s.seq, ll: x.at.slice(), h: x.h, gen: x.gen, f: x.f, p: x.p, r: x.r, net: x.net, cost, budget: x.budget };
    s.towers.push(u); s.sel = u.id; s.gen = x.gen; x.at = null; x.edit = null; N._recs = null; Q.save(); Q.notify(tr('nInst', { n: u.name }), 'ok'); Q.refreshView(true); return u;
  };
  N.edit = (id) => {
    const s = st(), u = id && s.towers.find((q) => q.id === id); if (!u) { Q.notify(tr('selFirst'), 'info'); return; }
    Object.assign(s.draft, { at: u.ll.slice(), h: u.h, gen: u.gen, f: u.f, p: u.p, r: u.r, net: u.net, budget: u.budget || Math.max(120, Math.ceil(u.cost / 1e6 / 5) * 5), edit: u.id }); s.gen = u.gen; s.sel = u.id; N.tab = 'build'; Q.save(); Q.refreshView(true);
    Q.map.flyTo({ center: Q.pad(u.ll, 15.2), zoom: 15.2, pitch: 58, duration: 1100 });
  };
  N.save = () => {
    const s = st(), x = s.draft; if (!x.edit) { if (x.at) return N.install(); Q.save(); Q.notify(tr('selFirst'), 'info'); return null; }
    const u = s.towers.find((q) => q.id === x.edit); if (!u) { x.edit = null; Q.refreshView(true); return null; }
    const c = N.check(K.xy(x.at), u.id); if (!c.ok) { Q.notify(tr(c.k, { x: c.x || '' }), 'warn'); return null; }
    const cost = N.cost(x.h, x.gen); if (cost > x.budget * 1e6) { Q.notify(tr('overB', { c: Q.kzt(cost), b: Q.kzt(x.budget * 1e6) }), 'warn'); return null; }
    Object.assign(u, { ll: x.at.slice(), h: x.h, gen: x.gen, f: x.f, p: x.p, r: x.r, net: x.net, cost, budget: x.budget }); x.edit = null; x.at = null; s.sel = u.id; N._recs = null; Q.save(); Q.notify(tr('nSaved'), 'ok'); Q.refreshView(true); return u;
  };
  N.del = (id) => {
    const s = st(), u = id && s.towers.find((q) => q.id === id); if (!u) { Q.notify(tr('selFirst'), 'info'); return; }
    Q.confirm(tr('confirmDel', { n: u.name }), () => { s.towers = s.towers.filter((q) => q.id !== id); if (s.draft.edit === id) Object.assign(s.draft, { edit: null, at: null }); if (s.sel === id) s.sel = null; N._recs = null; Q.save(); Q.notify(tr('nDel'), 'ok'); Q.refreshView(true); });
  };
  N.reset = () => Q.confirm(tr('confirmReset'), () => { const s = st(); Object.assign(s, DEF()); N.picking = false; N.only = null; N._recs = null; Q.save(); Q.notify(tr('nReset'), 'ok'); Q.refreshView(true); });
  N.preview = (i, inst) => {
    const s = st(), r = N.recs()[i]; if (!r) return;
    Object.assign(s.draft, { at: r.ll.slice(), gen: r.gen, f: s.cfg[r.gen].f, p: s.cfg[r.gen].p, r: Math.min(s.cfg[r.gen].r, r.gen === '5g' ? 1500 : 3000), h: 35, net: r.net, edit: null, budget: Math.max(s.draft.budget, Math.ceil(r.cost / 5e6) * 5) });
    N.tab = 'build'; Q.save(); Q.refreshView(true); Q.map.flyTo({ center: Q.pad(r.ll, 14.6), zoom: 14.6, pitch: 55, duration: 1200 });
    if (inst) N.install();
  };
  // OpenStreetMap communication masts (position only), cached for a week
  N.loadOsm = async () => {
    if (N.osm || N._osmLoading || Q.S.forceOffline || !G.QOSM || !G.QOSM.loadMasts) return; N._osmLoading = true;
    try { N.osm = (await G.QOSM.loadMasts(G.QData.BBOX)).map((m) => Object.assign(m, { xy: K.xy(m.ll) })); if (Q.S.view === 'network') N.draw(); } catch (e) { N.osm = []; } finally { N._osmLoading = false; }
  };
})(window);
