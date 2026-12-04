/* QALA 2050 — application: modes «Үй салу» and «Үйлерді қарау», selection, placement, side panel, Eco AI. */
(function (G) {
  'use strict';
  const C = G.QConfig, Geo = G.QGeo, OSM = G.QOSM, A = G.QAccess, P = G.QPlots, L = G.QListings, E = G.QEcoAI, M = G.QMap;
  const $ = (s, r) => (r || document).querySelector(s);
  const esc = (v) => String(v === undefined || v === null ? '' : v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const PROP_KEY = 'qala.proposals.v2';
  const ICON = {
    bus: '<path d="M6 17V6a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v11zM6 12h12M8 20v-3M16 20v-3"/>',
    park: '<path d="M12 22v-5M7 17h10L12 3z"/>',
    school: '<path d="M2 9l10-5 10 5-10 5zM6 11v5c3 2 9 2 12 0v-5"/>',
    clinic: '<path d="M10 3h4v7h7v4h-7v7h-4v-7H3v-4h7z"/>',
    grocery: '<path d="M3 4h2l2.4 11h10.2L20 7H6.3M9 20h.01M17 20h.01"/>',
    kindergarten: '<path d="M4 20V10h6v10M10 20v-6h6v6M14 14V8h6v12M3 20h18"/>',
    pharmacy: '<path d="M8.5 15.5l7-7a3.5 3.5 0 0 0-5-5l-7 7a3.5 3.5 0 0 0 5 5zM7 7l5 5"/>',
    pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    home: '<path d="M3 11l9-7 9 7M5 10v10h14V10"/>'
  };
  const svg = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${ICON[k] || ICON.pin}</svg>`;
  const HOME_CATS = ['bus', 'park', 'school', 'clinic', 'grocery', 'kindergarten', 'pharmacy'];

  const S = { mode: 'build', filter: 'all', D: null, graph: null, plots: [], plotStats: null, proposals: [], sel: null, routeCat: 'bus', acc: null, data: 'loading', dataMsg: '', tab: 'place', eco: null };

  /* ---------- small UI helpers ---------- */
  function toast(msg, ms = 2600) { const t = document.createElement('div'); t.className = 'toast'; t.textContent = msg; $('#toasts').appendChild(t); setTimeout(() => t.classList.add('out'), ms); setTimeout(() => t.remove(), ms + 500); }
  let msgT = 0;
  function mapMsg(text, ms = 2200) { const m = $('#mapMsg'); m.textContent = text; m.hidden = false; clearTimeout(msgT); msgT = setTimeout(() => { m.hidden = true; }, ms); }
  const fmtM2 = (v) => String(Math.round(v)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ') + ' м²';
  const plotById = (id) => S.plots.find((p) => p.id === id);
  const builtIds = () => new Set(S.proposals.map((p) => p.plotId));
  const listing = (b) => L.listingFor(b);
  const CAT_COLORS = Object.fromEntries(Object.entries(OSM.CAT).map(([k, v]) => [k, v.color]));

  /* ---------- data status chip ---------- */
  function chip() {
    const d = $('#dataChip .dot'), t = $('#dataChipT');
    d.className = 'dot ' + (S.data === 'ok' ? 'ok' : S.data === 'loading' ? 'busy' : 'bad');
    if (S.data === 'ok') t.textContent = 'OSM · ' + osmDate() + ' · ' + (S.D ? S.D.buildings.size : 0) + ' ғимарат';
    else if (S.data === 'loading') t.textContent = S.dataMsg || 'OSM деректері жүктелуде…';
    else t.textContent = S.dataMsg || 'OSM деректері жүктелмеді';
  }
  const osmDate = () => S.D && S.D.meta.osmBase ? S.D.meta.osmBase.slice(0, 10) : 'күні белгісіз';

  /* ---------- legend ---------- */
  function legend() {
    const L1 = S.mode === 'build'
      ? `<div class="lg-t">Үй салу</div><div class="lg key"><i class="sw-vac"></i>Бос телім — таңдауға болады</div><div class="lg key"><i class="sw-bad"></i>Бос емес / қолжетімсіз</div><div class="lg"><i class="sw-prop"></i>Жобаланған үй</div><div class="lg"><i class="sw-bus"></i>Автобус аялдамасы (OSM)</div><div class="lg muted">Телімдер — модельдік (кадастр емес)</div>`
      : `<div class="lg-t">Үйлерді қарау</div><div class="lg key"><i class="sw-sale"></i>Сатылымда (модельдік дерек)</div><div class="lg key"><i class="sw-rent"></i>Жалға беріледі (модельдік дерек)</div><div class="lg"><i class="sw-res"></i>Тұрғын үй (OSM)</div><div class="lg"><i class="sw-oth"></i>Басқа ғимарат (OSM)</div><div class="lg"><i class="sw-prop"></i>Жобаланған үй</div>`;
    $('#legend').innerHTML = L1 + (S.acc ? `<div class="lg"><i class="sw-route"></i>Жаяу маршрут (OSM желісі)</div>${S.acc.shed && S.acc.shed.network ? '<div class="lg"><i class="sw-shed"></i>Жаяу 5 · 10 · 15 мин аймағы</div>' : ''}` : '');
  }

  /* ---------- data loading ---------- */
  async function loadData(force) {
    S.data = 'loading'; S.dataMsg = 'OSM деректері жүктелуде…'; chip(); renderPlace();
    try {
      if (force) await OSM.clearCache();
      const r = await OSM.loadDistrict((s) => { S.dataMsg = s.step === 'cache' ? 'Сақталған OSM көшірмесі ашылуда…' : 'Overpass API (' + s.host + ') сұралуда…'; chip(); }, force);
      const D = OSM.emptyDataset(); OSM.ingest(D, r.json, C.district.bbox); D.version = 1; D.meta.from = r.from; D.meta.cachedAt = r.cachedAt;
      S.D = D; S.graph = A.buildGraph(D.roads.values());
      const g = P.generate(D); S.plots = g.plots; S.plotStats = g;
      // rank vacant plots by walking access to daily services (model score)
      for (const p of S.plots) if (p.status === 'vacant') { const r = A.nearestAll(D, S.graph, p.c, E.CORE); p.score = A.score(r.items, E.BENCH); }
      const best = S.plots.filter((p) => p.status === 'vacant').sort((a, b) => b.score - a.score)[0]; S.bestPlot = best ? best.id : null;
      S.proposals = loadProposals().filter((p) => { const pl = plotById(p.plotId); return pl && pl.status === 'vacant'; });
      M.setBuildings(D, listing); M.setBus(D, CAT_COLORS); refreshPlots(); M.setProposals(S.proposals);
      S.data = 'ok'; S.dataMsg = '';
    } catch (e) {
      console.error(e); S.data = 'error'; S.dataMsg = 'OSM деректері жүктелмеді — қайталау үшін басыңыз';
    }
    chip(); renderPlace();
  }
  function refreshPlots() { M.setPlots(S.plots, builtIds()); setTimeout(() => M.reapplyStates(), 60); }
  function loadProposals() { try { return JSON.parse(localStorage.getItem(PROP_KEY) || '[]'); } catch (e) { return []; } }
  function saveProposals() { try { localStorage.setItem(PROP_KEY, JSON.stringify(S.proposals)); } catch (e) { /* storage blocked */ } }

  /* ---------- accessibility for the current selection ---------- */
  function computeAccess(originXY, cats) {
    const r = A.nearestAll(S.D, S.graph, originXY, cats);
    r.green = A.greenShare(S.D, originXY, 500); r.shed = A.walkshed(S.D, S.graph, originXY, cats, 15); r.origin = Geo.toLL(originXY);
    return r;
  }
  function showOnMap() {
    M.setShed(S.acc ? S.acc.shed : null);
    if (!S.acc) { M.setRoute(null); M.setNear([]); M.setOrigin(null); legend(); return; }
    const cats = S.sel.cats; let n = 0; const near = [];
    cats.forEach((c) => { const r = S.acc.items[c]; n++; if (r && !r.missing && r.target) near.push({ ll: r.target, color: OSM.CAT[c].color, n: String(n) }); });
    M.setNear(near); M.setOrigin(S.acc.origin);
    const r = S.acc.items[S.routeCat];
    M.setRoute(r && !r.missing ? (r.route ? r : { origin: S.acc.origin, target: r.target, method: 'straight' }) : null);
    legend();
  }

  /* ---------- selection ---------- */
  function clearSel(silent) {
    S.sel = null; S.acc = null; M.selectPlot(null); M.selectBld(null); M.selectProp(null); showOnMap(); E.cancel(); S.eco = null;
    if (!silent) { renderPlace(); renderEco(); }
  }
  function selectPlot(p, opts = {}) {
    if (!p || p.status !== 'vacant' || builtIds().has(p.id)) return;
    M.selectProp(null); M.selectBld(null); M.selectPlot(p.id);
    S.sel = { kind: 'plot', id: p.id, plot: p, cats: E.CORE, title: 'Телім ' + p.id, area: p.area, score: p.score, dataStatus: 'Модельдік телім (мәртебесі модельдік, жер кадастры емес)', floors: S.sel && S.sel.floors || 9 };
    S.routeCat = 'bus'; S.acc = computeAccess(p.c, E.CORE);
    showOnMap(); renderPlace(); runEco(); openSheet();
    if (!opts.noFly) M.map.easeTo({ center: p.cll, zoom: Math.max(M.map.getZoom(), 16.2), pitch: Math.max(M.map.getPitch(), 50), duration: 900 });
  }
  function selectHome(b, opts = {}) {
    if (!b || !b.res) return;
    M.selectPlot(null); M.selectProp(null); M.selectBld(b.id);
    const lst = listing(b);
    S.sel = { kind: 'home', id: b.id, b, lst, cats: HOME_CATS, title: b.addr || b.name || 'Мекенжайы көрсетілмеген тұрғын үй', address: b.addr || null, area: b.area, floors: b.levels || null, dataStatus: 'OSM ғимараты' + (b.res === 'landuse' ? ' (тұрғын аймақтағы building=yes)' : '') + (lst ? '; хабарландыру — модельдік дерек' : '; хабарландыру жоқ') };
    S.routeCat = 'bus'; S.acc = computeAccess(b.c, HOME_CATS);
    showOnMap(); renderPlace(); runEco(); openSheet();
    if (!opts.noFly) M.map.easeTo({ center: Geo.toLL(b.c), zoom: Math.max(M.map.getZoom(), 16.4), duration: 800 });
  }
  function selectProposal(pr) {
    const plot = plotById(pr.plotId); if (!plot) return;
    M.selectPlot(null); M.selectBld(null); M.selectProp(pr.id);
    S.sel = { kind: 'proposal', id: pr.id, prop: pr, plot, cats: E.CORE, score: plot.score, title: 'Жобаланған үй ' + pr.id + ' (телім ' + plot.id + ')', area: plot.area, floors: pr.floors, units: pr.units, dataStatus: 'Жобаланған үй — модель (QALA 2050), телім мәртебесі модельдік' };
    S.routeCat = 'bus'; S.acc = computeAccess(plot.c, E.CORE);
    showOnMap(); renderPlace(); runEco(); openSheet();
  }

  /* ---------- placement ---------- */
  function placeHome() {
    const s = S.sel; if (!s || s.kind !== 'plot') return;
    const plot = plotById(s.id);
    const v = P.validatePlacement(plot, s.floors, { proposals: S.proposals, D: S.D });
    if (!v.ok) { toast('Орналастыру мүмкін емес: ' + v.errs.join('; ')); return; }
    const pr = P.makeProposal(plot, s.floors, v.fp);
    S.proposals.push(pr); saveProposals();
    M.setProposals(S.proposals); refreshPlots();
    toast('Үй орналастырылды: ' + pr.floors + ' қабат, ' + pr.L + '×' + pr.W + ' м');
    selectProposal(pr);
    M.map.easeTo({ center: plot.cll, zoom: Math.max(M.map.getZoom(), 16.6), pitch: 60, bearing: M.map.getBearing() + 25, duration: 1400 });
  }
  function removeProposal(id) {
    const pr = S.proposals.find((p) => p.id === id); if (!pr) return;
    S.proposals = S.proposals.filter((p) => p.id !== id); saveProposals();
    M.setProposals(S.proposals); refreshPlots();
    toast('Жобаланған үй алынды — ' + pr.plotId + ' телімі қайта бос');
    if (S.sel && (S.sel.id === id || (S.sel.kind === 'plot' && S.sel.id === pr.plotId))) { const pl = plotById(pr.plotId); clearSel(true); if (S.mode === 'build') selectPlot(pl, { noFly: true }); else { renderPlace(); renderEco(); } }
    else renderPlace();
  }

  /* ---------- map clicks ---------- */
  function onMapClick(h, lngLat) {
    if (!S.D) return;
    if (h.prop) { const pr = S.proposals.find((p) => p.id === h.prop.properties.fid); if (pr) selectProposal(pr); return; }
    if (S.mode === 'build') {
      // only available green plots respond; red plots, buildings, roads and empty map leave everything unchanged
      if (h.ext || !h.plot) return;
      const p = plotById(h.plot.properties.fid);
      if (p && p.status === 'vacant' && !builtIds().has(p.id)) selectPlot(p, { noFly: true });
      return;
    }
    // view mode
    if (h.own) {
      const b = S.D.buildings.get(h.own.properties.fid);
      if (!b) return;
      if (!b.res) { mapMsg('Бұл тұрғын үй емес (OSM: building=' + b.kind + ')'); return; }
      const lst = listing(b);
      if (S.filter !== 'all' && (!lst || lst.type !== S.filter)) { mapMsg('Сүзгі: тек «' + (S.filter === 'sale' ? 'Сатылымда' : 'Жалға беріледі') + '» үйлері'); return; }
      selectHome(b, { noFly: true }); return;
    }
    if (h.tile) {
      const ll = [lngLat.lng, lngLat.lat];
      if (S.D.meta.areas.some((b) => ll[0] >= b[0] && ll[0] <= b[2] && ll[1] >= b[1] && ll[1] <= b[3])) { mapMsg('Бұл ғимарат туралы OSM атрибуттары жоқ'); return; }
      loadAreaAt(ll);
    }
  }
  /* a home outside the loaded area: fetch that neighbourhood from OSM, then open the home (selection unchanged meanwhile) */
  async function loadAreaAt(ll) {
    if (S.areaLoading) return;
    const dx = 0.0065, dy = 0.0045, bbox = [ll[0] - dx, ll[1] - dy, ll[0] + dx, ll[1] + dy];
    S.areaLoading = true; mapMsg('Осы маңайдың OSM деректері жүктелуде…', 60000);
    try {
      const json = await OSM.loadArea(bbox);
      OSM.ingest(S.D, json, bbox); S.D.version++; S.graph = A.buildGraph(S.D.roads.values());
      M.setBuildings(S.D, listing); M.setBus(S.D, CAT_COLORS); chip();
      const p = Geo.toXY(ll); const b = [...S.D.buildings.values()].find((x) => Geo.bboxHit(x.bb, [p[0], p[1], p[0], p[1]], 2) && Geo.pipPoly(p, x.xy));
      $('#mapMsg').hidden = true;
      if (b && b.res && S.mode === 'view') selectHome(b, { noFly: true });
      else { if (!S.sel) renderPlace(); mapMsg(b ? 'Бұл тұрғын үй емес (OSM: building=' + b.kind + ')' : 'Осы маң жүктелді — тұрғын үйді басыңыз', 3000); }
    } catch (e) { mapMsg('OSM деректерін жүктеу сәтсіз аяқталды. Кейінірек қайталаңыз.', 3500); }
    S.areaLoading = false;
  }

  /* ---------- side panel: place ---------- */
  function amenityRows(acc, cats) {
    return cats.map((c, i) => {
      const r = acc.items[c], cat = OSM.CAT[c];
      if (!r || r.missing) return `<div class="am miss"><span class="am-ic" aria-hidden="true">${svg(c)}</span><span class="am-l">${esc(cat.long)}</span><span class="am-n na">Дерек жоқ</span><span class="am-d"><b class="na">—</b></span></div>`;
      const name = r.name || cat.unnamed;
      const time = r.inside ? 'саябақ ішінде' : E.fmtMin(r.minutes) + ' жаяу';
      const meth = r.method === 'network' ? `<em class="m-net" title="OSM жол және жаяу жүргінші желісі бойынша есептелген маршрут">желі бойынша</em>` : `<em class="m-str" title="Жол желісі бойынша маршрут табылмады — тек түзу сызық бойынша бағалау">Түзу сызық бойынша</em>`;
      return `<button class="am${S.routeCat === c ? ' on' : ''}" data-route="${c}" title="Картада маршрутты көрсету" aria-pressed="${S.routeCat === c}">
        <span class="am-ic" style="background:${cat.color}" aria-hidden="true">${i + 1}</span><span class="am-l">${esc(cat.long)}</span><span class="am-n">${esc(name)}</span>
        <span class="am-d"><b>${esc(E.fmtDist(r.metres))}</b><span>${esc(time)}</span>${meth}</span></button>`;
    }).join('');
  }
  function accessFooter(acc, cats) {
    const g = acc.green, w = acc.shed;
    const shed = w && w.network ? `<div class="w15"><div class="w15-h"><b>15 минут жаяу жетуге болатыны</b><span>OSM желісі · картадағы көк аймақ</span></div><div class="w15-g">${cats.map((c) => `<span class="${w.counts[c] ? '' : 'zero'}"><i style="background:${OSM.CAT[c].color}"></i>${esc(OSM.CAT[c].label)} <b>${w.counts[c] || 0}</b></span>`).join('')}</div>${cats.some((c) => !w.counts[c]) ? `<p class="note">0 — 15 минуттық жаяу аймақта мұндай нысан жоқ: бұл қала үшін жоспарлау олқылығы.</p>` : ''}</div>` : '';
    return shed + `<div class="note">${acc.network ? 'Маршрут: OSM жол және жаяу жүргінші желісі, жылдамдық 4,8 км/сағ (модель есебі). Тротуардың бар-жоғы тексерілмеген.' : '<b>Жаяу желі қолжетімсіз:</b> ' + esc(acc.reason) + '. Қашықтықтар түзу сызық бойынша.'}</div>` +
      `<div class="kv"><span>Жасыл аймақ үлесі, 500 м радиус<em>OSM полигондары бойынша есептелді</em></span><b>${g && g.share !== null ? Math.round(g.share * 100) + '% · ' + String(g.areaHa).replace('.', ',') + ' га' : '<span class="na">Дерек жоқ</span>'}</b></div>`;
  }
  function renderPlace() {
    const el = $('#place'); if (!el) return;
    document.body.classList.toggle('has-sel', !!S.sel);
    if (S.data === 'loading' && !S.D) { el.innerHTML = `<div class="eco-wait"><i class="spin"></i>${esc(S.dataMsg || 'OSM деректері жүктелуде…')}</div><p class="note">Карта мен 3D ғимараттар OpenFreeMap тайлдарынан бірден ашылады; телімдер мен маршруттар үшін OSM көшірмесі жүктелуде (алғашқы рет 10–40 с).</p>`; return; }
    if (S.data === 'error' && !S.D) { el.innerHTML = `<div class="warnbox">OSM деректері (Overpass API) жүктелмеді. 3D карта жұмыс істейді, бірақ телімдер мен қашықтықтар есептелмейді.</div><button class="btn pri full" id="retry">Қайта жүктеу</button>`; $('#retry').onclick = () => loadData(true); return; }
    const s = S.sel;
    if (!s) { el.innerHTML = S.mode === 'build' ? buildIntro() : viewIntro(); bindIntro(); return; }
    if (s.kind === 'plot') el.innerHTML = plotCard(s);
    else if (s.kind === 'home') el.innerHTML = homeCard(s);
    else el.innerHTML = proposalCard(s);
    bindCard();
  }
  function headerHTML(title, tags) {
    return `<div class="ph"><div><h2>${esc(title)}</h2><div class="tags">${tags}</div></div><button class="x" id="selX" aria-label="Таңдауды жабу">×</button></div>`;
  }
  function buildIntro() {
    const built = builtIds();
    const vac = S.plots.filter((p) => p.status === 'vacant' && !built.has(p.id)).sort((a, b) => (b.score || 0) - (a.score || 0));
    const st = S.plotStats ? S.plotStats.stats : null;
    return `<div class="ph"><div><h2>Үй салу</h2><p class="lead">Картадан <b style="color:#15803d">жасыл</b> бос телімді таңдаңыз. Қызыл телімдер, бар ғимараттар және жолдар таңдалмайды.</p></div></div>
      <div class="tags"><span class="tag model"><i></i>Модельдік телім</span><span class="tag osm"><i></i>OSM ${esc(osmDate())}</span></div>
      <h4>Бос телімдер (${vac.length}) — тұруға ыңғайлылығы бойынша реттелген</h4>
      <div class="list" id="plotList">${vac.map((p, i) => `<button class="li vac" data-plot="${p.id}"><span>${p.id}${i === 0 ? ' <em class="best">★ Ең ыңғайлы</em>' : ''}</span><small><b class="sc ${scCls(p.score)}">${p.score}/100</b> · ${fmtM2(p.area)}</small></button>`).join('') || '<p class="note">Бұл аумақта модель бойынша бос телім табылмады.</p>'}</div>
      <p class="note"><b>Қолжетімділік ұпайы</b> — аялдама, саябақ, мектеп, емхана және азық-түлік дүкеніне OSM желісі бойынша жаяу уақыттың жоспарлау бағдарларына сәйкестігі (модель есебі). Ол үйді қызметтері бар жерге салуға көмектеседі.</p>
      ${proposalsList()}
      <p class="note">Телім мәртебесі — <b>модельдік</b>: ол OSM-дағы ғимарат, жол, су және жасыл аймақтар негізінде QALA 2050 ережелерімен белгіленді${st ? ` (талданған ұяшық: ${st.cells}, бос: ${st.vacant}, бос емес: ${st.occupied}, қолжетімсіз: ${st.unavailable})` : ''}. Нақты жер мәртебесі үшін мемлекеттік жер кадастры қажет.</p>
      <button class="btn ghost full" data-fly="district">${svg('pin')}Демо ауданына ұшу</button>`;
  }
  const scCls = (v) => v >= 80 ? 'hi' : v >= 55 ? 'mid' : 'lo';
  function proposalsList() {
    if (!S.proposals.length) return '';
    return `<h4>Жобаланған үйлер (${S.proposals.length})</h4><div class="list">${S.proposals.map((p) => `<div class="prop"><div><b>${esc(p.id)} · ${p.floors} қабат</b><span>телім ${esc(p.plotId)} · ≈ ${p.units} пәтер (модель)</span></div><div style="display:flex;gap:4px"><button class="btn sm" data-prop="${esc(p.id)}">Ашу</button><button class="btn sm dng" data-remove="${esc(p.id)}" title="Жобаланған үйді алып тастау">Алып тастау</button></div></div>`).join('')}</div>`;
  }
  function viewIntro() {
    const res = [...S.D.buildings.values()].filter((b) => b.res);
    const withL = res.map((b) => ({ b, l: listing(b) })).filter((x) => x.l);
    const n = (t) => withL.filter((x) => x.l.type === t).length;
    const shown = withL.filter((x) => S.filter === 'all' || x.l.type === S.filter);
    const focus = Geo.toXY(C.district.focus);
    shown.sort((a, b) => Geo.dist(a.b.c, focus) - Geo.dist(b.b.c, focus));
    return `<div class="ph"><div><h2>Үйлерді қарау</h2><p class="lead">Картадан тұрғын үйді басыңыз: мекенжайы, хабарландыру және ең жақын аялдама, саябақ, қызметтер көрсетіледі.</p></div></div>
      <div class="seg" role="group" aria-label="Сүзгі">
        <button data-filter="all" aria-pressed="${S.filter === 'all'}">Барлығы <small>${res.length}</small></button>
        <button data-filter="sale" aria-pressed="${S.filter === 'sale'}">Сатылымда <small>${n('sale')}</small></button>
        <button data-filter="rent" aria-pressed="${S.filter === 'rent'}">Жалға беріледі <small>${n('rent')}</small></button></div>
      <div class="tags" style="margin-top:8px"><span class="tag osm"><i></i>Ғимараттар: OSM</span><span class="tag model"><i></i>Хабарландырулар: модельдік дерек</span></div>
      <h4>${S.filter === 'all' ? 'Хабарландырулары бар үйлер' : S.filter === 'sale' ? 'Сатылымдағы үйлер' : 'Жалға берілетін үйлер'} (${shown.length})</h4>
      <div class="list">${shown.slice(0, 40).map((x) => `<button class="li ${x.l.type}" data-home="${esc(x.b.id)}"><span>${esc(x.b.addr || x.b.name || 'Мекенжайсыз үй · ' + x.b.osm)}</span><small>${x.l.type === 'sale' ? 'Сатылымда' : 'Жалға'} · ${x.l.area} м²</small></button>`).join('') || '<p class="note">Хабарландыру жоқ.</p>'}</div>
      <p class="note">Демо аудан сыртындағы үйді басқанда, сол маңайдың OSM деректері автоматты түрде жүктеліп, үй ашылады.</p>`;
  }
  function plotCard(s) {
    const p = s.plot, fl = s.floors;
    const fp = P.fitFootprint(p.xy, fl);
    return headerHTML('Телім ' + p.id, `<span class="tag vac"><i></i>Бос · таңдауға болады</span><span class="tag model"><i></i>Модельдік телім</span>`) +
      `<div class="kv"><span>Телім ауданы<em>модельдік телім контуры бойынша</em></span><b>${fmtM2(p.area)}</b></div>
      <div class="kv"><span>Қолжетімділік ұпайы<em>5 қызметке жаяу уақыт · модель есебі${p.id === S.bestPlot ? ' · ★ аудандағы ең ыңғайлы телім' : ''}</em></span><b><span class="sc ${scCls(p.score)}">${p.score}/100</span></b></div>
      <div class="kv"><span>Мәртебе негіздемесі</span><b style="font-weight:500;max-width:60%">${esc(p.reason)}</b></div>
      <h4>Ең жақын нысандар — басқанда маршрут көрінеді</h4>${amenityRows(S.acc, s.cats)}${accessFooter(S.acc, s.cats)}
      <div class="place-box"><h3>Тұрғын үй жобалау</h3>
        <label for="flRange" class="sm muted">Қабат саны</label>
        <div class="floors"><button id="flMinus" aria-label="Қабатты азайту">−</button><output id="flOut" for="flRange">${fl} <small>қабат</small></output><button id="flPlus" aria-label="Қабатты көбейту">+</button></div>
        <input type="range" id="flRange" min="2" max="16" step="1" value="${fl}" aria-label="Қабат саны">
        <p class="note" id="fpNote">${fpText(fp, fl)}</p>
        <button class="btn pri full" id="placeBtn" ${fp ? '' : 'disabled'}>${svg('home')}Үйді орналастыру</button></div>`;
  }
  function fpText(fp, fl) {
    if (!fp) return 'Бұл қабат санымен ғимарат іздері телімге сыймайды.';
    const units = Math.max(1, Math.floor(fp.area * fl * 0.72 / 62));
    return `Іздер: ${fp.L} × ${fp.W} м (${fmtM2(fp.area)}), шекарадан ${P.SETBACK} м шегініс · биіктігі ≈ ${Math.round(fl * 3 * 10) / 10} м · ≈ ${units} пәтер (модель бағасы)`;
  }
  function homeCard(s) {
    const b = s.b, l = s.lst;
    const hTxt = b.hSrc === 'height' ? `${Math.round(b.h)} м <em>OSM height тегі</em>` : b.hSrc === 'levels' ? `≈ ${Math.round(b.h)} м <em>бағалау: ${b.levels} қабат × 3,66 м</em>` : `<span class="na">Дерек жоқ</span><em>3D үшін 5 м әдепкі мән (болжам)</em>`;
    const lTxt = l ? `<div class="place-box"><div class="tags"><span class="tag ${l.type}"><i></i>${l.type === 'sale' ? 'Сатылымда' : 'Жалға беріледі'}</span><span class="tag model"><i></i>Модельдік дерек</span></div>
        <div class="kv"><span>Нысан</span><b>${l.rooms} бөлмелі ${esc(l.kind)}${l.floor ? ', ' + esc(l.floor) + ' қабат' : ''}</b></div>
        <div class="kv"><span>Аудан</span><b>${l.area} м²</b></div>
        <div class="kv"><span>${l.type === 'sale' ? 'Бағасы' : 'Айлық жалдау'}</span><b>${esc(L.money(l.price))}${l.perM2 ? '<em>≈ ' + esc(L.money(l.perM2)) + '/м²</em>' : ''}</b></div>
        <p class="note">Нақты хабарландыру емес: демо үшін OSM идентификаторынан детерминистік түрде жасалған үлгі.</p></div>`
      : `<div class="kv"><span>Хабарландыру</span><b class="na">Хабарландыру жоқ</b></div>`;
    return headerHTML(s.title, `<span class="tag osm"><i></i>OSM ${esc(b.osm)}</span>${b.res === 'landuse' ? '<span class="tag est"><i></i>Тұрғын үй — landuse бойынша</span>' : ''}`) +
      `<div class="kv"><span>Мекенжай</span><b>${b.addr ? esc(b.addr) : '<span class="na">Дерек жоқ</span>'}</b></div>
      ${b.name ? `<div class="kv"><span>Атауы</span><b>${esc(b.name)}</b></div>` : ''}
      <div class="kv"><span>Ғимарат түрі<em>OSM building тегі</em></span><b>${esc(b.kind)}</b></div>
      <div class="kv"><span>Қабат саны</span><b>${b.levels ? b.levels + ' <em>OSM</em>' : '<span class="na">Дерек жоқ</span>'}</b></div>
      <div class="kv"><span>Биіктігі</span><b>${hTxt}</b></div>
      <div class="kv"><span>Іздер ауданы<em>OSM контуры бойынша</em></span><b>${fmtM2(b.area)}</b></div>
      ${lTxt}
      <h4>Ең жақын нысандар — басқанда маршрут көрінеді</h4>${amenityRows(S.acc, s.cats)}${accessFooter(S.acc, s.cats)}`;
  }
  function proposalCard(s) {
    const pr = s.prop;
    return headerHTML('Жобаланған үй ' + pr.id, `<span class="tag" style="border-color:#2563eb;color:#1e3a8a"><i style="background:#2563eb"></i>Жоба · модель</span><span class="tag bad"><i></i>Телім ${esc(pr.plotId)} енді бос емес</span>`) +
      `<div class="ok-box"><h3>✓ Үй орналастырылды</h3>
        <div class="kv"><span>Қабат саны</span><b>${pr.floors} қабат · ≈ ${pr.height} м</b></div>
        <div class="kv"><span>Іздер</span><b>${pr.L} × ${pr.W} м · ${fmtM2(pr.area)}</b></div>
        <div class="kv"><span>Жалпы аудан<em>модель бағасы</em></span><b>${fmtM2(pr.gfa)}</b></div>
        <div class="kv"><span>Пәтер саны<em>модель бағасы (72% тұрғын аудан, 62 м² пәтер)</em></span><b>≈ ${pr.units}</b></div>
        <p class="note">Ғимарат іздері телім шекарасынан ${P.SETBACK} м ішке қарай орналастырылды және орналастыру алдында телім мәртебесі мен геометриясы қайта тексерілді.</p>
        <button class="btn dng full" data-remove="${esc(pr.id)}">Жобаланған үйді алып тастау</button></div>
      <h4>Ең жақын нысандар</h4>${amenityRows(S.acc, s.cats)}${accessFooter(S.acc, s.cats)}`;
  }
  function bindIntro() {
    const el = $('#place');
    el.querySelectorAll('[data-plot]').forEach((b) => {
      b.onclick = () => selectPlot(plotById(b.dataset.plot));
      b.onfocus = () => M.focusPlot(b.dataset.plot); b.onblur = () => M.focusPlot(null);
      b.onmouseenter = () => M.focusPlot(b.dataset.plot); b.onmouseleave = () => M.focusPlot(null);
    });
    el.querySelectorAll('[data-home]').forEach((b) => { b.onclick = () => selectHome(S.D.buildings.get(b.dataset.home)); });
    el.querySelectorAll('[data-filter]').forEach((b) => { b.onclick = () => setFilter(b.dataset.filter); });
    bindCommon(el);
  }
  function bindCard() {
    const el = $('#place');
    const x = $('#selX'); if (x) x.onclick = () => clearSel();
    el.querySelectorAll('[data-route]').forEach((b) => { b.onclick = () => { S.routeCat = b.dataset.route; showOnMap(); el.querySelectorAll('[data-route]').forEach((o) => { const on = o.dataset.route === S.routeCat; o.classList.toggle('on', on); o.setAttribute('aria-pressed', String(on)); }); const r = S.acc.items[S.routeCat]; if (r && r.route) M.fitTo(r.route); else if (r && r.target) M.fitTo([S.acc.origin, r.target]); }; });
    const rng = $('#flRange');
    if (rng) {
      const set = (v) => {
        const fl = S.sel.floors = Math.max(2, Math.min(16, v));
        const fp = P.fitFootprint(S.sel.plot.xy, fl);
        rng.value = fl; $('#flOut').innerHTML = fl + ' <small>қабат</small>'; $('#fpNote').textContent = fpText(fp, fl); $('#placeBtn').disabled = !fp;
      };
      rng.oninput = () => set(+rng.value);
      $('#flMinus').onclick = () => { set(S.sel.floors - 1); };
      $('#flPlus').onclick = () => { set(S.sel.floors + 1); };
      $('#placeBtn').onclick = placeHome;
    }
    bindCommon(el);
  }
  function bindCommon(el) {
    el.querySelectorAll('[data-remove]').forEach((b) => { b.onclick = () => removeProposal(b.dataset.remove); });
    el.querySelectorAll('[data-prop]').forEach((b) => { b.onclick = () => { const pr = S.proposals.find((p) => p.id === b.dataset.prop); if (pr) { selectProposal(pr); M.fitTo(pr.fpLL, { maxZoom: 17 }); } }; });
    el.querySelectorAll('[data-fly]').forEach((b) => { b.onclick = () => M.camera(b.dataset.fly); });
  }

  /* ---------- Eco AI ---------- */
  function runEco() {
    if (!S.sel || !S.acc) return;
    const facts = E.buildFacts(Object.assign({ osmBase: S.D.meta.osmBase }, S.sel), S.acc);
    const key = S.sel.kind + ':' + S.sel.id;
    E.analyse(facts, (state) => { S.eco = Object.assign({ key, title: S.sel ? S.sel.title : '' }, state); renderEco(); });
  }
  function renderEco() {
    const body = $('#ecoBody'), pill = $('#ecoStatus');
    const e = S.eco;
    if (!S.sel || !e) {
      pill.className = 'pill'; pill.textContent = 'Күтуде';
      body.innerHTML = `<div class="empty">${svg('pin')}<p>Картадан ${S.mode === 'build' ? 'бос телімді' : 'тұрғын үйді'} таңдаңыз — Eco AI сол орыннан көлікке, жасыл аймаққа және күнделікті қызметтерге қолжетімділікті талдайды.</p></div>`;
      return;
    }
    const comp = (c) => `<div class="eco-txt"><p>${esc(c.conclusion)}</p><p class="imp"><b>Ұсыныс:</b> ${esc(c.improvement)}</p></div><div class="eco-src">${esc(c.data_note)}</div>`;
    const where = `<div class="lbl">Талданған орын: ${esc(e.title)}</div>`;
    if (e.status === 'loading') { pill.className = 'pill busy'; pill.textContent = 'Талдап жатыр…'; body.innerHTML = where + `<div class="eco-wait"><i class="spin"></i>Eco AI таңдалған орынды талдап жатыр…</div>`; return; }
    if (e.status === 'ok') {
      pill.className = 'pill ai'; pill.textContent = 'AI жауабы';
      body.innerHTML = where + `<div class="eco-txt"><p>${esc(e.answer.conclusion)}</p><p class="imp"><b>Ұсыныс:</b> ${esc(e.answer.improvement)}</p></div><div class="eco-src">${esc(e.answer.data_note)}<br>AI: ${esc(e.source)}. Мәтіндегі барлық қашықтық пен уақыт картада есептелген мәндермен автоматты түрде тексерілді.</div>`;
      return;
    }
    pill.className = 'pill off'; pill.textContent = e.status === 'unavailable' ? 'AI қосылмаған' : e.status === 'rejected' ? 'AI жауабы қабылданбады' : 'AI қатесі';
    body.innerHTML = where + `<div class="warnbox">${esc(e.message)}</div><div class="lbl">Есептелген қорытынды (ереже бойынша, AI емес)</div>` + comp(e.computed);
    if (G.matchMedia && G.matchMedia('(max-width: 760px)').matches) markEcoTab();
  }
  function markEcoTab() { const t = document.querySelector('[data-tab=eco]'); if (t && S.tab !== 'eco') t.textContent = 'Eco AI •'; }

  /* ---------- modes, filters, sheet, modal ---------- */
  function setMode(m) {
    if (S.mode === m) return;
    S.mode = m; document.body.className = document.body.className.replace(/mode-\w+/, 'mode-' + m);
    document.querySelectorAll('.modes [data-mode]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.mode === m)));
    clearSel(true); M.setMode(m, S.filter); legend(); renderPlace(); renderEco();
  }
  function setFilter(f) {
    S.filter = f; M.setFilter(f);
    if (S.sel && S.sel.kind === 'home' && f !== 'all' && (!S.sel.lst || S.sel.lst.type !== f)) clearSel(true);
    renderPlace(); renderEco();
  }
  function openSheet() { document.body.classList.remove('sheet-min'); $('#sheetHandle').setAttribute('aria-expanded', 'true'); }
  function setTab(t) {
    S.tab = t; document.querySelectorAll('.tabs-m [data-tab]').forEach((b) => { b.setAttribute('aria-selected', String(b.dataset.tab === t)); if (b.dataset.tab === 'eco' && t === 'eco') b.textContent = 'Eco AI'; });
    $('#place').classList.toggle('on', t === 'place'); $('#eco').classList.toggle('on', t === 'eco');
  }
  function dataModal() {
    const D = S.D, ti = M.tileInfo;
    let hs = { height: 0, levels: 0, default: 0 }, res = 0;
    if (D) for (const b of D.buildings.values()) { hs[b.hSrc]++; if (b.res) res++; }
    const nb = D ? D.buildings.size : 0, pc = (v) => nb ? Math.round(v / nb * 100) + '%' : '—';
    const cnt = (c) => D ? [...D.pois.values()].filter((p) => p.cat === c).length : 0;
    const be = S.eco && S.eco.status === 'ok' ? 'қосылған (' + esc(S.eco.source) + ')' : (S.eco && S.eco.message ? esc(S.eco.message) : 'тексерілмеген — орын таңдағанда анықталады');
    $('#modalBody').innerHTML = `<h2 id="modalH">Деректер көздері</h2>
      <div class="src"><h3>3D базалық карта — OpenFreeMap векторлық тайлдары</h3><p>OpenStreetMap деректері, OpenMapTiles схемасы. Тайлдар нұсқасының күні: <b>${ti.date ? esc(ti.date) : 'белгісіз'}</b>${ti.version ? ' (' + esc(ti.version) + ')' : ''}.</p><p>Лицензия: деректер © OpenStreetMap contributors (ODbL 1.0); схема © OpenMapTiles; хостинг OpenFreeMap. <a href="https://openfreemap.org" target="_blank" rel="noopener">openfreemap.org</a></p></div>
      <div class="src"><h3>Талдау деректері — OpenStreetMap (Overpass API)</h3><p>OSM дерекқорының күйі: <b>${D && D.meta.osmBase ? esc(D.meta.osmBase) : 'белгісіз'}</b> · ${D ? (D.meta.from === 'cache' ? 'құрылғыда сақталған көшірме, ' + new Date(D.meta.cachedAt).toLocaleString('kk-KZ') : 'жаңа жүктелді') : '—'}.</p>
      <p>Жүктелгені: ${nb} ғимарат (оның ${res} тұрғын үй), ${D ? D.roads.size : 0} жол/жаяу жол, ${cnt('bus')} аялдама, ${cnt('school')} мектеп, ${cnt('clinic')} медициналық нысан, ${cnt('grocery')} азық-түлік дүкені, ${D ? D.parks.size : 0} саябақ.</p>
      <p>3D биіктік: OSM height тегі — ${pc(hs.height)} (OSM мәні); қабат санынан бағаланған (× 3,66 м) — ${pc(hs.levels)}; әдепкі 5 м (болжам) — ${pc(hs.default)}. Контуры жоқ жерлер картада бос қалады.</p>
      <p>Лицензия: ODbL 1.0, © OpenStreetMap contributors. <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">openstreetmap.org/copyright</a></p></div>
      <div class="src"><h3>Модельдік деректер (QALA 2050)</h3><p><b>Модельдік телімдер</b> — Сол жағалау демо ауданында OSM контексі бойынша жасалған; мәртебесі кадастрмен тексерілмеген. <b>Хабарландырулар</b> — үлгі (модельдік дерек). <b>Жаяу уақыт</b> — 4,8 км/сағ болжамы. <b>Пәтер саны</b> — модель бағасы.</p></div>
      <div class="src"><h3>Eco AI</h3><p>Күйі: ${be}. API кілті тек серверде сақталады; браузер тек есептелген деректерді жібереді.</p></div>
      <div class="src"><h3>Спутник қабаты (қосымша)</h3><p>EOX Sentinel-2 cloudless, 10 м/пиксель, жылдық мозаика (${M.sat.year ? esc(M.sat.year) + ' жыл — жүктелген' : 'ең жаңа жыл: ' + esc(C.satellite.years.join(' / ')) + ', ауыстырғанда тексеріледі'}). Лицензия: CC BY-NC-SA 4.0, тек коммерциялық емес пайдалану, атрибуция міндетті. <a href="https://s2maps.eu" target="_blank" rel="noopener">s2maps.eu</a>. Қала деңгейінде ғимараттар жеке көрінбейді. Қосу батырмасы карта құралдарында.</p></div>
      <button class="btn full" id="reloadData">OSM деректерін қайта жүктеу</button>`;
    $('#modal').hidden = false; $('#modalX').focus();
    $('#reloadData').onclick = () => { $('#modal').hidden = true; clearSel(true); loadData(true); };
  }

  /* ---------- boot ---------- */
  async function boot() {
    document.querySelectorAll('.modes [data-mode]').forEach((b) => { b.onclick = () => setMode(b.dataset.mode); });
    $('#btnDistrict').onclick = () => M.camera('district');
    $('#dataChip').onclick = () => (S.data === 'error' ? loadData(true) : dataModal());
    $('#modalX').onclick = () => { $('#modal').hidden = true; };
    $('#modal').onclick = (e) => { if (e.target.id === 'modal') $('#modal').hidden = true; };
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (!$('#modal').hidden) $('#modal').hidden = true; else if (S.sel) clearSel(); } });
    document.querySelectorAll('#camTools [data-cam]').forEach((b) => { b.onclick = () => (b.dataset.cam === 'full' ? toggleFull() : b.dataset.cam === 'sat' ? toggleSat() : M.camera(b.dataset.cam)); });
    document.querySelectorAll('.tabs-m [data-tab]').forEach((b) => { b.onclick = () => setTab(b.dataset.tab); });
    $('#sheetHandle').onclick = () => { const min = document.body.classList.toggle('sheet-min'); $('#sheetHandle').setAttribute('aria-expanded', String(!min)); };
    legend(); renderPlace(); renderEco(); chip();
    M.on('click', onMapClick);
    M.on('rotate', (b) => { const n = $('#northIc'); if (n) n.style.transform = `rotate(${-b}deg)`; });
    M.on('pitch', (p) => { $('#tiltBtn').textContent = p > 15 ? '2D' : '3D'; });
    M.on('tilesError', () => toast('OpenFreeMap тайлдары толық жүктелмеді — интернет байланысын тексеріңіз.', 4000));
    M.on('restyled', () => { if (S.D) { M.setBuildings(S.D, listing); M.setBus(S.D, CAT_COLORS); refreshPlots(); M.setProposals(S.proposals); } });
    try {
      await M.init('map');
      $('#tiltBtn').textContent = '2D';
    } catch (e) {
      console.error(e);
      $('#bootMsg').textContent = '3D карта ашылмады: MapLibre GL JS жүктелмеді немесе браузер WebGL-ді қолдамайды.';
      $('#boot .spin').hidden = true; return;
    }
    $('#boot').hidden = true;
    M.setMode(S.mode, S.filter);
    loadData(false);
  }
  async function toggleSat() {
    const btn = $('#satBtn'); if (M.sat.state === 'probing') return;
    btn.disabled = true;
    const r = await M.setSatellite(!M.sat.on);
    btn.disabled = false; btn.classList.toggle('on', r.on); btn.setAttribute('aria-pressed', String(r.on));
    if (r.state === 'failed') toast('Спутник қабаты жүктелмеді — векторлық 3D карта қалды.', 3500);
    else if (r.on) toast('Спутник: Sentinel-2 cloudless ' + r.year + ' (EOX, 10 м/пиксель) · коммерциялық емес пайдалану', 3500);
  }
  function toggleFull() { const d = document; if (!d.fullscreenElement) (d.documentElement.requestFullscreen || (() => {})).call(d.documentElement); else d.exitFullscreen(); }

  G.QApp = { S, selectPlot, selectHome, selectProposal, placeHome, removeProposal, setMode, setFilter, loadData, clearSel };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})(window);
