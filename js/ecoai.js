/* QALA 2050 — Eco AI client.
 * Builds a facts object from the app's own calculations, asks a server-side AI (no key in the browser),
 * discards stale answers, rejects answers whose numbers do not match the facts, and falls back to the
 * computed results with a clear status when AI is unavailable. */
(function (G) {
  'use strict';
  const C = G.QConfig, P = G.QEcoPrompt, OSM = G.QOSM;
  const CORE = ['bus', 'park', 'school', 'clinic', 'grocery'];
  const BENCH = { bus: 5, park: 10, grocery: 10, school: 15, clinic: 20, kindergarten: 10, pharmacy: 10 };

  const fmtDist = (m) => m >= 1000 ? (Math.round(m / 100) / 10).toFixed(1).replace('.', ',') + ' км' : Math.round(m) + ' м';
  const fmtMin = (n) => n + ' мин';
  const methodText = (r) => r.method === 'network' ? 'OSM жол желісі бойынша жаяу маршрут (модель есебі)' : 'түзу сызық бойынша (нақты маршрут емес)';

  function buildFacts(sel, acc) {
    const loc = {
      type: sel.kind === 'plot' ? 'vacant_plot' : sel.kind === 'proposal' ? 'proposed_home' : 'existing_home',
      title: sel.title, address: sel.address || null,
      area_text: sel.area ? Math.round(sel.area) + ' м²' : null,
      floors_text: sel.floors ? sel.floors + ' қабат' : null,
      units_text: sel.units ? sel.units + ' пәтер (модель бағасы)' : null,
      data_status: sel.dataStatus
    };
    const amenities = [];
    for (const cat of sel.cats) {
      const r = acc.items[cat]; const lab = OSM.CAT[cat].label;
      if (!r || r.missing) { amenities.push({ category: cat, label: lab, value: 'Дерек жоқ' }); continue; }
      amenities.push({ category: cat, label: lab, name: r.name || null, distance_text: fmtDist(r.metres), walk_time_text: r.inside ? 'орын саябақ ішінде' : fmtMin(r.minutes), method: r.method, method_text: methodText(r), source: 'OpenStreetMap' });
    }
    const f = { location: loc, amenities, benchmarks_text: {}, data_sources: { osm_snapshot: sel.osmBase || 'белгісіз', walk_speed: '4,8 км/сағ (80 м/мин) — модель болжамы' } };
    sel.cats.forEach((c) => { if (BENCH[c]) f.benchmarks_text[c] = fmtMin(BENCH[c]) + ' — QALA 2050 жоспарлау бағдары'; });
    if (acc.green && acc.green.share !== null) f.green_space = { share_text: Math.round(acc.green.share * 100) + '%', radius_text: acc.green.radius + ' м', area_text: String(acc.green.areaHa).replace('.', ',') + ' га', source: 'OSM жасыл аймақ полигондары бойынша есептелді (модель есебі; OSM толық болмауы мүмкін)' };
    if (acc.shed && acc.shed.network) f.walk_15min = { description: '15 мин жаяу (OSM желісі бойынша) жетуге болатын нысандар саны', counts: sel.cats.filter((c) => acc.shed.counts[c] !== undefined).map((c) => OSM.CAT[c].label + ' — ' + acc.shed.counts[c]).join(', ') };
    if (typeof sel.score === 'number') f.access_score = { value_text: sel.score + '/100', method: 'бес қызметке жаяу уақыт QALA 2050 бағдарларымен салыстырылды (модель есебі)' };
    if (!acc.network) f.network_note = 'Жаяу жол желісі қолжетімсіз: ' + (acc.reason || '') + '. Барлық қашықтық түзу сызық бойынша.';
    return f;
  }

  /* ---------- computed summary (no AI) ---------- */
  function computedSummary(f) {
    const get = (c) => f.amenities.find((a) => a.category === c);
    const part = (c, word) => { const a = get(c); if (!a) return null; if (!a.distance_text) return word + ' — дерек жоқ'; return word + ' ' + a.distance_text + (a.walk_time_text && a.walk_time_text.endsWith('мин') ? ' (' + a.walk_time_text + ')' : ''); };
    const s1 = [part('bus', 'аялдамаға'), part('park', 'саябаққа')].filter(Boolean).join(', ');
    const s2 = [part('school', 'мектепке'), part('clinic', 'емханаға'), part('grocery', 'азық-түлік дүкеніне')].filter(Boolean).join(', ');
    let worst = null, wr = 0;
    for (const a of f.amenities) { const b = BENCH[a.category]; if (!b || !a.walk_time_text || !a.walk_time_text.endsWith('мин')) continue; const r = parseInt(a.walk_time_text, 10) / b; if (r > wr) { wr = r; worst = a; } }
    const missing = f.amenities.filter((a) => a.value === 'Дерек жоқ').map((a) => a.label.toLowerCase());
    const level = wr <= 1 ? 'жақсы' : wr <= 2 ? 'орташа' : 'әлсіз';
    const conclusion = 'Ең жақын ' + s1 + '. Күнделікті қызметтер: ' + s2 + '. Жаяу қолжетімділік бағасы: ' + level + (missing.length ? ' (' + missing.join(', ') + ' бойынша дерек жоқ)' : '') + '.';
    const IMP = {
      park: (a) => 'Ең жақын саябаққа дейін ' + a.walk_time_text + '. Осы орынның маңына шағын сквер немесе жасыл аула қосу жасыл аймаққа жаяу жетуді едәуір қысқартады.',
      bus: (a) => 'Аялдамаға дейін ' + a.walk_time_text + '. Жақын көшеде жаңа аялдама ашу немесе маршрутты осы көше арқылы өткізу қоғамдық көлікті жақындатады.',
      grocery: (a) => 'Азық-түлік дүкеніне дейін ' + a.walk_time_text + '. Жаңа үйдің немесе көршілес ғимараттың бірінші қабатына дүкен орналастыру күнделікті сапарды қысқартады.',
      school: (a) => 'Мектепке дейін ' + a.walk_time_text + '. Аудандағы мектеп орнын жоспарлауда осы аймақты басым ету керек.',
      clinic: (a) => 'Емханаға дейін ' + a.walk_time_text + '. Осы маңда отбасылық дәрігер пунктін ашу медициналық қызметті жақындатады.'
    };
    const improvement = worst && wr > 1 && IMP[worst.category] ? IMP[worst.category](worst) : 'Негізгі қызметтер бағдарлы уақыт ішінде. Келесі қадам — аялдамаға апаратын жаяу жолдардың сапасын (тротуар, көлеңке, жарық) тексеру.';
    const note = (f.amenities.some((a) => a.method === 'straight') ? 'Кейбір қашықтықтар түзу сызық бойынша ғана бағаланған. ' : 'Қашықтықтар OSM жол желісі бойынша есептелген (модель есебі). ') + (f.green_space ? 'Жасыл аймақ үлесі (' + f.green_space.share_text + ', ' + f.green_space.radius_text + ' радиус) OSM полигондары бойынша. ' : '') + (f.location.type === 'vacant_plot' ? 'Телім мәртебесі — модельдік.' : '');
    return { conclusion, improvement, data_note: note.trim() };
  }

  /* ---------- backend discovery ---------- */
  let backendP = null;
  function backend() {
    if (backendP) return backendP;
    backendP = (async () => {
      if (C.aiEndpoint) return { kind: 'server', url: C.aiEndpoint, label: 'Claude · QALA сервері' };
      const http = typeof location !== 'undefined' && /^https?:$/.test(location.protocol);
      if (http && !/\.github\.io$/i.test(location.hostname)) {
        try {
          const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 3000);
          const r = await fetch('/api/health', { cache: 'no-store', signal: ctl.signal }); clearTimeout(to);
          if (r.ok) { const j = await r.json(); if (j && j.ai) return { kind: 'server', url: '/api/eco-ai', label: 'Claude · QALA сервері' }; if (j && j.ok) return { kind: 'none', reason: 'QALA сервері іске қосылған, бірақ серверде ANTHROPIC_API_KEY орнатылмаған.' }; }
        } catch (e) { /* no server */ }
      }
      if (G.claude && typeof G.claude.use === 'function') {
        try { const s = await Promise.race([G.claude.use('sample'), new Promise((r) => setTimeout(() => r(null), 10500))]); if (s) return { kind: 'artifact', sample: s, label: 'Claude · claude.ai' }; } catch (e) { /* not granted */ }
      }
      return { kind: 'none', reason: 'AI сервері қосылмаған (статикалық хостинг). Төменде картадан есептелген нәтижелер көрсетілді.' };
    })();
    return backendP;
  }

  /* ---------- request with stale-answer guard ---------- */
  let seq = 0, ctl = null;
  async function analyse(facts, onState) {
    const my = ++seq;
    if (ctl) ctl.abort();
    ctl = new AbortController(); const signal = ctl.signal;
    const computed = computedSummary(facts);
    const live = () => my === seq;
    onState({ status: 'loading', computed, seq: my });
    const be = await backend();
    if (!live()) return;
    if (be.kind === 'none') { onState({ status: 'unavailable', computed, message: be.reason, seq: my }); return; }
    try {
      let ans;
      if (be.kind === 'server') {
        const myCtl = ctl, to = setTimeout(() => myCtl.abort(), 30000);
        const r = await fetch(be.url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ facts }), signal });
        clearTimeout(to);
        const j = await r.json().catch(() => ({}));
        if (!r.ok || !j.ok) throw new Error(j.error || ('HTTP ' + r.status));
        ans = P.parseAnswer(j.answer); be.model = j.model || be.model;
      } else {
        const v = await be.sample.json([{ role: 'user', content: P.SYSTEM + '\n\n' + P.userMessage(facts) }], { signal, modelTier: 'default', cache: false });
        ans = P.parseAnswer(v);
      }
      if (!live()) return;                                   // user already selected another place
      if (!ans) throw new Error('AI жауабының пішімі дұрыс емес');
      const chk = P.checkNumbers(ans, facts);
      if (!chk.ok) { onState({ status: 'rejected', computed, message: 'AI жауабындағы сандар есептелген мәндермен сәйкес келмеді (' + chk.bad.join(', ') + '), сондықтан ол көрсетілмеді.', seq: my }); return; }
      onState({ status: 'ok', answer: ans, computed, source: be.label + (be.model ? ' (' + be.model + ')' : ''), seq: my });
    } catch (e) {
      if (!live()) return;
      if (e && e.name === 'AbortError') { onState({ status: 'error', computed, message: 'AI уақытында жауап бермеді.', seq: my }); return; }
      onState({ status: 'error', computed, message: 'AI қолжетімсіз: ' + (e && e.message ? e.message : 'белгісіз қате') + '. Төменде картадан есептелген нәтижелер.', seq: my });
    }
  }
  function cancel() { seq++; if (ctl) ctl.abort(); }

  const QEcoAI = { buildFacts, computedSummary, analyse, cancel, backend, fmtDist, fmtMin, methodText, CORE, BENCH, _reset: () => { backendP = null; } };
  G.QEcoAI = QEcoAI;
  if (typeof module !== 'undefined' && module.exports) module.exports = QEcoAI;
})(typeof window !== 'undefined' ? window : globalThis);
