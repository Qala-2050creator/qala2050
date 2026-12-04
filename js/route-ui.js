/* Digi Qala — «Тиімді бағыт» inside Көлік AI: pick A and B on the map, get the fastest route for the current
 * traffic condition, compared with the shortest-distance route under the same condition. Logic: js/route.js. */
(function (G) {
  'use strict';
  const Q = G.Q, E = G.QEngine, R = G.QRoute, esc = Q.esc;
  const DICT = {
    kk: {
      title: 'Тиімді бағыт', intro: 'Картадан бастау (A) мен баратын (B) нүктені таңдаңыз. Көлік AI кептелісті ескеріп, көшелер бойымен ең жылдам жолды есептейді.',
      a: 'Бастау нүктесі', b: 'Баратын жер', pickHint: 'Картадан таңдау үшін басыңыз', picking: 'Картаны басыңыз…', near: 'маңы', toStreet: 'көшеге', unnamed: 'Атаусыз көше',
      go: 'Тиімді бағытты табу', demo: 'Демо маршрут', clear: 'Тазалау', cond: 'Көлік жағдайы', closures: 'жабық учаске',
      rec: 'Ұсынылған бағыт', via: 'Негізгі көшелер', min: 'мин', km: 'км', m: 'м',
      shortT: 'Ең қысқа жол (сол жағдайда)', saves: 'Ұсынылған бағыт {x} мин үнемдейді', sameT: 'Ең қысқа жол ұсынылған бағытпен бірдей.',
      rAvoid: 'Ең қысқа жолдағы {c} кептелген учаскені (V/C ≥ 0,8) айналып өтеді, сондықтан {x} мин жылдам.',
      rLoad: 'Жүктемесі төмен көшелермен жүреді (орташа V/C {f}, ең қысқа жолда {s}), сондықтан {x} мин жылдам.',
      rFaster: '{d} ұзын, бірақ жылдамырақ көшелермен жүреді, сондықтан {x} мин жылдам.',
      rTie: 'Ең қысқа жол мен ұсынылған бағыттың уақыты іс жүзінде бірдей (айырма {x} мин). Ұсынылған бағыт сәл жылдамырақ.',
      tieT: 'Уақыт айырмасы жарты минуттан аз — екі жол да жарайды.',
      rEqual: 'Ұзындығы шамамен бірдей, бірақ орташа жылдамдығы жоғары көшелермен жүреді ({f} км/сағ, ең қысқа жолда {s} км/сағ), сондықтан {x} мин жылдам.',
      rSameCong: 'Ең қысқа жол — ең жылдам да: оның {c} бөлігі кептелген (V/C ≥ 0,8), бірақ айналма жол бұдан баяу.',
      rSameFree: 'Ең қысқа жол — ең жылдам да: жолда кептелген учаске жоқ (орташа V/C {v}).',
      eOutside: '{p} нүктесі қамтылған көшелерден {d} қашықта (шек {lim}). Негізгі көшеге жақынырақ нүкте таңдаңыз.',
      eUnreach: 'Бұл нүктелер арасында маршрут табылмады: бір бағытты көшелер немесе жабық учаскелер ({n}) жолды бөледі.',
      eSame: 'A мен B бір көше түйініне түсті — алысырақ нүкте таңдаңыз.',
      eDemoData: 'Нақты көше деректері (OpenStreetMap) жүктелмеді. Демо желі нақты картаға сәйкес келмейді, сондықтан маршрут есептелмейді.',
      eNoDemo: 'Бұл желіде кептеліс бағытты өзгертетін демо сапар табылмады.', retry: 'Қайталау',
      demoNote: 'Демо: таңғы шыңда кептеліс ұсынылған бағытқа әсер ететін сапар. «Шыңнан тыс» басып, айырмашылықты көріңіз. Нүктелерді өзгертуге болады.',
      covOsm: 'Қамту: Қызылорданың OSM негізгі көшелері (trunk–tertiary) — {k} км байланысқан желі ({p} %), бір бағытты учаскелер: {o}. Аула мен тұрғын көшелер кірмейді.',
      covDemo: 'Қамту: офлайн демо желісі — сызбалық, нақты Қызылорда көшелері емес.',
      method: 'Уақыт — модель болжамы: учаске ұзындығы ÷ еркін жылдамдық (trunk 55, primary 45, secondary 38, tertiary 32 км/сағ) × (1 + (V/C)⁴). V/C — ағымдағы сценарийдің көлік моделінен. Нақты уақыттағы кептеліс емес.'
    },
    ru: {
      title: 'Оптимальный маршрут', intro: 'Выберите на карте начало (A) и пункт назначения (B). Көлік AI рассчитает самый быстрый путь по улицам с учётом заторов.',
      a: 'Откуда', b: 'Куда', pickHint: 'Нажмите, чтобы выбрать на карте', picking: 'Нажмите на карту…', near: 'рядом', toStreet: 'до улицы', unnamed: 'Улица без названия',
      go: 'Тиімді бағытты табу', demo: 'Демо маршрут', clear: 'Сбросить', cond: 'Условия движения', closures: 'перекрытых участков',
      rec: 'Рекомендуемый маршрут', via: 'Основные улицы', min: 'мин', km: 'км', m: 'м',
      shortT: 'Кратчайший путь (те же условия)', saves: 'Рекомендуемый маршрут экономит {x} мин', sameT: 'Кратчайший путь совпадает с рекомендуемым.',
      rAvoid: 'Объезжает {c} загруженных участков (V/C ≥ 0,8) кратчайшего пути, поэтому быстрее на {x} мин.',
      rLoad: 'Идёт по менее загруженным улицам (средний V/C {f} против {s}), поэтому быстрее на {x} мин.',
      rFaster: 'На {d} длиннее, но по более быстрым улицам, поэтому быстрее на {x} мин.',
      rTie: 'Кратчайший и рекомендуемый маршруты почти равны по времени (разница {x} мин). Рекомендуемый чуть быстрее.',
      tieT: 'Разница меньше полминуты — подходят оба пути.',
      rEqual: 'Длина почти та же, но по улицам с более высокой средней скоростью ({f} км/ч против {s} км/ч), поэтому быстрее на {x} мин.',
      rSameCong: 'Кратчайший путь — и самый быстрый: {c} на нём загружены (V/C ≥ 0,8), но объезд медленнее.',
      rSameFree: 'Кратчайший путь — и самый быстрый: загруженных участков нет (средний V/C {v}).',
      eOutside: 'Точка {p} в {d} от охваченных улиц (лимит {lim}). Выберите точку ближе к основной улице.',
      eUnreach: 'Маршрут между точками не найден: путь разрывают улицы с односторонним движением или перекрытия ({n}).',
      eSame: 'A и B попали в один узел — выберите точки дальше друг от друга.',
      eDemoData: 'Реальные данные улиц (OpenStreetMap) не загрузились. Демо-сеть не совпадает с реальной картой, поэтому маршрут не рассчитывается.',
      eNoDemo: 'В этой сети не найдена поездка, где затор меняет маршрут.', retry: 'Повторить',
      demoNote: 'Демо: поездка, где в утренний пик затор влияет на маршрут. Нажмите «Шыңнан тыс», чтобы увидеть разницу. Точки можно менять.',
      covOsm: 'Охват: основные улицы Кызылорды из OSM (trunk–tertiary) — {k} км связной сети ({p} %), участков с односторонним движением: {o}. Дворовые и жилые улицы не входят.',
      covDemo: 'Охват: офлайн демо-сеть — схематичная, не реальные улицы Кызылорды.',
      method: 'Время — модельная оценка: длина участка ÷ свободная скорость (trunk 55, primary 45, secondary 38, tertiary 32 км/ч) × (1 + (V/C)⁴). V/C — из транспортной модели текущего сценария. Не данные о пробках в реальном времени.'
    },
    en: {
      title: 'Best route', intro: 'Pick a start (A) and destination (B) on the map. Көлік AI calculates the fastest route along the streets, taking congestion into account.',
      a: 'Start', b: 'Destination', pickHint: 'Click to pick on the map', picking: 'Click the map…', near: 'near', toStreet: 'to the street', unnamed: 'Unnamed street',
      go: 'Тиімді бағытты табу', demo: 'Демо маршрут', clear: 'Clear', cond: 'Traffic condition', closures: 'closed segments',
      rec: 'Recommended route', via: 'Main streets', min: 'min', km: 'km', m: 'm',
      shortT: 'Shortest route (same conditions)', saves: 'The recommended route saves {x} min', sameT: 'The shortest route is the recommended route.',
      rAvoid: 'It avoids {c} of congested road (V/C ≥ 0.8) on the shortest route, so it is {x} min faster.',
      rLoad: 'It uses less loaded streets (average V/C {f} vs {s}), so it is {x} min faster.',
      rFaster: 'It is {d} longer but uses faster streets, so it is {x} min faster.',
      rTie: 'The shortest and the recommended routes take almost the same time ({x} min difference). The recommended one is slightly faster.',
      tieT: 'Less than half a minute apart — either route works.',
      rEqual: 'About the same length, but on streets with a higher average speed ({f} km/h vs {s} km/h), so it is {x} min faster.',
      rSameCong: 'The shortest route is also the fastest: {c} of it is congested (V/C ≥ 0.8), but every detour is slower.',
      rSameFree: 'The shortest route is also the fastest: no congested segments (average V/C {v}).',
      eOutside: 'Point {p} is {d} from the covered streets (limit {lim}). Pick a point closer to a main street.',
      eUnreach: 'No route between these points: one-way streets or closed segments ({n}) cut the way.',
      eSame: 'A and B snapped to the same junction — pick points further apart.',
      eDemoData: 'Real street data (OpenStreetMap) did not load. The demo network does not match the real map, so no route is calculated.',
      eNoDemo: 'No demo trip where congestion changes the route was found on this network.', retry: 'Retry',
      demoNote: 'Demo: a trip where morning-peak congestion affects the route. Press «Шыңнан тыс» to see the difference. You can change both points.',
      covOsm: 'Coverage: Kyzylorda main streets from OSM (trunk–tertiary) — {k} km connected network ({p} %), one-way segments: {o}. Residential and service streets are not included.',
      covDemo: 'Coverage: offline demo network — schematic, not the real streets of Kyzylorda.',
      method: 'Times are model estimates: segment length ÷ free-flow speed (trunk 55, primary 45, secondary 38, tertiary 32 km/h) × (1 + (V/C)⁴). V/C comes from the current scenario’s traffic model. Not live traffic.'
    }
  };
  const tr = (k, v) => { let s = (DICT[Q.S.lang] || DICT.kk)[k]; if (s === undefined) s = DICT.kk[k]; if (v) for (const x in v) s = s.split('{' + x + '}').join(v[x]); return s; };
  const RT = Q.R = { a: null, b: null, pick: null, on: false, net: null, netD: null, res: null, key: '', demo: false, msg: null };

  const dist = (m) => m >= 1000 ? Q.n(m / 1000, 1) + ' ' + tr('km') : Q.n(Math.round(m / 10) * 10) + ' ' + tr('m');
  const mins = (s) => { const v = s / 60; return Q.n(v, v < 60 ? 1 : 0) + ' ' + tr('min'); };
  const minsN = (s) => { const v = s / 60; return Q.n(v, v < 60 ? 1 : 0); };
  const demoOnReal = () => Q.D && Q.D.mode === 'demo' && Q.mode === 'live';

  // proposed bridges and roads of the current scenario join the street network (same ids as the traffic model)
  Q.roadExtras = (proposals) => (proposals || Q.S.proposals || []).filter((p) => E.CATALOG[p.type] && E.CATALOG[p.type].road).map((p) => {
    const d = E.derive(p, E.mergeA(Q.S.assumptions)), r = (p.rot || 0) * Math.PI / 180, L = d.l / 2;
    return { id: 'new-' + p.id, name: p.name || Q.typeName(p.type), cls: 'primary', bridge: !!d.c.bridge, pid: p.id,
      coords: [E.toLL(d.xy[0] - L * Math.sin(r), d.xy[1] - L * Math.cos(r)), E.toLL(d.xy[0] + L * Math.sin(r), d.xy[1] + L * Math.cos(r))] };
  });
  RT.network = () => {
    if (!Q.D) return null;
    const ex = Q.roadExtras(), k = JSON.stringify(ex.map((x) => [x.id, x.coords]));
    if (RT.netD !== Q.D || RT.netK !== k) { RT.net = R.build(Q.D, ex); RT.netD = Q.D; RT.netK = k; RT.key = ''; RT.res = null; }
    return RT.net;
  };
  RT.result = () => {
    if (!RT.on || !RT.a || !RT.b || !Q.M) return null;
    if (demoOnReal()) return { ok: false, reason: 'demoData' };
    const net = RT.network(); if (!net) return null;
    const key = [RT.a, RT.b].join('|');
    if (RT.res && RT.resM === Q.M && RT.key === key) return RT.res;
    RT.res = R.trip(net, E.toXY(RT.a[0], RT.a[1]), E.toXY(RT.b[0], RT.b[1]), Q.M.traffic.segs);
    RT.resM = Q.M; RT.key = key;
    return RT.res;
  };
  function pointLabel(ll) {
    if (!ll) return tr('pickHint');
    const net = RT.network(); if (!net || demoOnReal()) return Q.n(ll[1], 5) + ', ' + Q.n(ll[0], 5);
    const s = R.snap(net, E.toXY(ll[0], ll[1]));
    if (s.node < 0) return Q.n(ll[1], 5) + ', ' + Q.n(ll[0], 5);
    const n = net.nodes[s.node], arc = n.out.map((i) => net.arcs[i]).find((e) => e.name) || net.arcs[n.out[0]];
    const nm = (arc && arc.name) || tr('unnamed');
    return nm + ' ' + tr('near') + (s.dist > 40 ? ' · ' + tr('toStreet') + ' ' + dist(s.dist) : '');
  }

  /* ---------- map features ---------- */
  RT.features = () => {
    const f = [];
    const res = RT.result();
    if (res && res.ok) {
      if (res.differs) f.push(Q.ln(res.short.ll, { kind: 'short' }));
      f.push(Q.ln(res.fast.ll, { kind: 'best' }));
      if (res.snapA.dist > 15) f.push(Q.ln([RT.a, res.from], { kind: 'access' }));
      if (res.snapB.dist > 15) f.push(Q.ln([RT.b, res.to], { kind: 'access' }));
    }
    if (RT.a) f.push(Q.pt(RT.a, { kind: 'a', label: 'A', color: '#2b8a3e' }));
    if (RT.b) f.push(Q.pt(RT.b, { kind: 'b', label: 'B', color: '#b02a37' }));
    return Q.FC(f);
  };
  RT.draw = (map) => { map = map || Q.map; if (!map) return; map.setData('route', RT.features()); map.setVisible('route', Q.S.view === 'traffic'); };
  const sync0 = Q.syncMap;
  Q.syncMap = function (mapRef) { const r = sync0.apply(this, arguments); if (!mapRef || mapRef === Q.map) RT.draw(); return r; };

  function fit() {
    const res = RT.result(); if (!res || !res.ok) return;
    const pts = res.fast.ll.concat(res.differs ? res.short.ll : [], [RT.a, RT.b]);
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    const b = [[Math.min(...xs), Math.min(...ys)], [Math.max(...xs), Math.max(...ys)]];
    const mob = G.innerWidth <= 760;
    if (Q.map.kind === 'live') { Q.map.map.fitBounds(b, { padding: mob ? { top: 120, bottom: Math.round(G.innerHeight * 0.5), left: 30, right: 60 } : { top: 80, bottom: 90, left: document.body.classList.contains('panel-min') ? 60 : 430, right: 80 }, pitch: 35, bearing: 0, duration: G.matchMedia && G.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1200, maxZoom: 15.5 }); return; }
    const a = E.toXY(b[0][0], b[0][1]), c = E.toXY(b[1][0], b[1][1]), span = Math.max(c[0] - a[0], c[1] - a[1], 500);
    const el = document.getElementById('map'), w = (el ? el.clientWidth : G.innerWidth) - (mob ? 40 : 460), h = (el ? el.clientHeight : G.innerHeight) * (mob ? 0.45 : 0.8);
    const v = Q.map.getView(), z = v.zoom + Math.log2(Q.map.mpp() * Math.min(w, h) / span), zz = Math.max(11, Math.min(16, z)), mid = [(b[0][0] + b[1][0]) / 2, (b[0][1] + b[1][1]) / 2];
    Q.map.flyTo({ center: Q.pad(mid, zz), zoom: zz, duration: 900 });
  }

  /* ---------- actions ---------- */
  RT.setPoint = (which, ll) => {
    RT[which] = [+ll[0].toFixed(6), +ll[1].toFixed(6)]; RT.demo = false; RT.msg = null;
    RT.pick = which === 'a' && !RT.b ? 'b' : null;
    Q.tool = RT.pick ? 'route' : null; if (Q.map) Q.map.cursor(RT.pick ? 'crosshair' : '');
    if (!RT.pick && RT.a && RT.b && G.innerWidth <= 760) document.body.classList.add('panel-open');   // phones: show the result once both points are set
    Q.refreshView(); RT.draw();
  };
  RT.startPick = (which) => {
    if (Q.H && Q.H.mode && Q.H.setMode) Q.H.setMode(null);
    RT.pick = RT.pick === which ? null : which; Q.tool = RT.pick ? 'route' : null; if (Q.map) Q.map.cursor(RT.pick ? 'crosshair' : '');
    if (RT.pick && G.innerWidth <= 760) document.body.classList.remove('panel-open');
    Q.refreshView();
  };
  RT.go = () => { if (!RT.a || !RT.b) { RT.startPick(RT.a ? 'b' : 'a'); return; } RT.on = true; RT.pick = null; Q.tool = null; if (Q.map) Q.map.cursor(''); RT.key = ''; Q.refreshView(); RT.draw(); fit(); };
  RT.clear = () => { Object.assign(RT, { a: null, b: null, pick: null, on: false, res: null, key: '', demo: false, msg: null }); Q.tool = null; if (Q.map) Q.map.cursor(''); Q.refreshView(); RT.draw(); };
  RT.runDemo = () => {
    RT.msg = null;
    if (demoOnReal()) { RT.on = true; RT.a = RT.a || [65.5, 44.84]; RT.b = RT.b || [65.52, 44.85]; Q.refreshView(); return; }
    const net = RT.network(); if (!net) return;
    const segsFor = (m) => E.compute(Q.scenarioState({ trafficMode: m }), Q.D).traffic.segs;
    const d = R.demoTrip(net, segsFor('morning'), segsFor('offpeak'));
    if (!d) { RT.msg = tr('eNoDemo'); Q.refreshView(); return; }
    RT.a = d.aLL.slice(); RT.b = d.bLL.slice(); RT.demo = true; RT.on = true; RT.pick = null; Q.tool = null; if (Q.map) Q.map.cursor('');
    if (Q.S.trafficMode !== 'morning') { Q.S.trafficMode = 'morning'; Q._m0k = null; Q.changed(true); }
    RT.key = ''; Q.refreshView(); RT.draw(); fit();
  };
  RT.setMode = (m) => { if (Q.S.trafficMode === m) return; Q.S.trafficMode = m; Q._m0k = null; Q.changed(true); };
  RT.onMapClick = (e) => { if (!RT.pick || Q.tool !== 'route') return false; RT.setPoint(RT.pick, e.lngLat); return true; };

  /* ---------- panel card ---------- */
  function resultHtml(res) {
    if (!res) return RT.msg ? `<p class="warn w-warn">${esc(RT.msg)}</p>` : '';
    if (!res.ok) {
      const lim = dist(R.SNAP_M);
      const m = res.reason === 'outside' ? tr('eOutside', { p: res.which === 'b' ? 'B' : 'A', d: Number.isFinite(res.dist) ? dist(res.dist) : '> ' + lim, lim })
        : res.reason === 'unreachable' ? tr('eUnreach', { n: res.closed }) : res.reason === 'same' ? tr('eSame') : tr('eDemoData');
      return `<p class="warn w-warn rt-err" role="status">${esc(m)}</p>${res.reason === 'demoData' ? `<button class="btn sm" id="rtRetry">${esc(tr('retry'))}</button>` : ''}`;
    }
    const f = res.fast, s = res.short, x = minsN(res.saved);
    let reason;
    const tie = res.differs && res.saved < 30;    // under half a minute: within the model's precision
    if (tie) reason = tr('rTie', { x });
    else if (res.differs) {
      if (s.congestedLen - f.congestedLen > 150) reason = tr('rAvoid', { c: dist(s.congestedLen - f.congestedLen), x });
      else if (s.vcAvg - f.vcAvg > 0.04) reason = tr('rLoad', { f: Q.n(f.vcAvg, 2), s: Q.n(s.vcAvg, 2), x });
      else if (f.len - s.len > 50) reason = tr('rFaster', { d: dist(f.len - s.len), x });
      else reason = tr('rEqual', { x, f: Q.n(f.len / f.time * 3.6, 0), s: Q.n(s.len / s.time * 3.6, 0) });
    } else reason = f.congestedLen > 100 ? tr('rSameCong', { c: dist(f.congestedLen) }) : tr('rSameFree', { v: Q.n(f.vcAvg, 2) });
    return `<div class="rt-res" role="status">
        <div class="rt-head"><span class="rt-sw best"></span><b>${esc(tr('rec'))}</b>${Q.badge('MODEL')}</div>
        <div class="rt-big"><b>${mins(f.time)}</b><span>${dist(f.len)}</span></div>
        ${f.streets.length ? `<p class="sm"><span class="muted">${esc(tr('via'))}:</span> ${f.streets.map(esc).join(' → ')}</p>` : ''}
        <p class="rt-why">${esc(reason)}</p>
        <div class="rt-alt"><span class="rt-sw ${res.differs ? 'short' : 'same'}"></span><div><b>${esc(tr('shortT'))}</b>
          ${res.differs ? `<span>${mins(s.time)} · ${dist(s.len)}</span>${tie ? `<span class="muted">${esc(tr('tieT'))}</span>` : `<em class="rt-save">${esc(tr('saves', { x }))}</em>`}` : `<span>${esc(tr('sameT'))}</span>`}</div></div>
      </div>`;
  }
  RT.card = () => {
    const res = RT.result(), net = !demoOnReal() && Q.D ? RT.network() : null;
    const pt = (w) => `<button class="rt-pt ${w}${RT.pick === w ? ' on' : ''}" data-rpick="${w}" aria-pressed="${RT.pick === w}"><i>${w.toUpperCase()}</i><span><small>${esc(tr(w))}</small><b>${esc(RT.pick === w ? tr('picking') : pointLabel(RT[w]))}</b></span></button>`;
    const cov = !net ? '' : net.demo ? tr('covDemo') : tr('covOsm', { k: Q.n(net.coverage.mainKm, 0), p: Q.n(net.coverage.share * 100, 0), o: Q.n(net.oneway) });
    const modes = [['morning', 'tm_morning'], ['offpeak', 'tm_offpeak'], ['evening', 'tm_evening']];
    return `<section class="card rt" id="rtCard"><div class="row sb"><h4>${esc(tr('title'))}</h4>${Q.badge('MODEL')}</div>
      <p class="sm">${esc(tr('intro'))}</p>
      <div class="rt-pts">${pt('a')}${pt('b')}</div>
      <div class="rt-cond"><span class="blbl">${esc(tr('cond'))}</span><div class="seg" role="group" aria-label="${esc(tr('cond'))}">${modes.map(([m, k]) => `<button class="${Q.S.trafficMode === m ? 'on' : ''}" data-rmode="${m}" aria-pressed="${Q.S.trafficMode === m}">${esc(Q.t(k))}</button>`).join('')}</div>${Q.S.closures.length ? `<span class="muted sm">⛔ ${Q.S.closures.length} ${esc(tr('closures'))}</span>` : ''}</div>
      <div class="row wrap"><button class="btn pri" id="rtGo">${esc(tr('go'))}</button><button class="btn" id="rtDemo">▶ ${esc(tr('demo'))}</button>${RT.a || RT.b ? `<button class="lnk" id="rtClear">${esc(tr('clear'))}</button>` : ''}</div>
      ${RT.demo && res && res.ok ? `<p class="hn">${esc(tr('demoNote'))}</p>` : ''}
      <div id="rtRes">${resultHtml(res)}</div>
      ${cov ? `<p class="hn rt-cov">${esc(cov)}</p>` : ''}
      <details class="rt-m"><summary>${esc(Q.t('method'))}</summary><p class="sm">${esc(tr('method'))}</p></details></section>`;
  };
  RT.bind = (el) => {
    el.querySelectorAll('[data-rpick]').forEach((b) => { b.onclick = () => RT.startPick(b.dataset.rpick); });
    el.querySelectorAll('[data-rmode]').forEach((b) => { b.onclick = () => RT.setMode(b.dataset.rmode); });
    const q = (s) => el.querySelector(s);
    q('#rtGo').onclick = RT.go; q('#rtDemo').onclick = RT.runDemo;
    if (q('#rtClear')) q('#rtClear').onclick = RT.clear;
    if (q('#rtRetry')) q('#rtRetry').onclick = () => Q.retryData();
  };

  /* ---------- hook into the existing Көлік AI view ---------- */
  const V = Q.views.traffic;
  const f0 = V.form, b0 = V.bindResults, c0 = V.onMapClick;
  // the route card sits at the top of the panel and is re-rendered with every results refresh
  V.form = () => '<div id="rtHost"></div>' + f0();
  RT.render = () => { const host = document.getElementById('rtHost'); if (!host) return; host.innerHTML = RT.card(); RT.bind(host.firstElementChild); };
  V.bindResults = (r) => { RT.render(); if (b0) b0(r); };
  V.onMapClick = (e) => RT.onMapClick(e) || (c0 ? c0(e) : false);
  const open0 = Q.open;
  Q.open = function (k) { if (k !== 'traffic' && RT.pick) { RT.pick = null; if (Q.tool === 'route') Q.tool = null; } return open0.apply(this, arguments); };
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && RT.pick) { RT.pick = null; Q.refreshView(); } });
})(window);
