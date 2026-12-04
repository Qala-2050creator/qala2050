/* QALA 2050 — Eco AI prompt and output checks. Shared by the browser and the server (single source of truth). */
(function (G) {
  'use strict';
  const SYSTEM = [
    'Сен — «QALA 2050» Қызылорда цифрлық егізіндегі Eco AI талдаушысысың.',
    'Міндетің: картада таңдалған орыннан қоғамдық көлікке, жасыл аймаққа және күнделікті қызметтерге (мектеп, емхана, азық-түлік дүкені) қаншалықты оңай жетуге болатынын қазақ тілінде қысқа әрі табиғи түсіндіру.',
    'Қатаң ережелер:',
    '1. Тек берілген JSON деректерін пайдалан. Жаңа сан, қашықтық, уақыт, пайыз немесе атау ойлап таппа. Қашықтық пен уақытты JSON-дағы жазылуымен дәл көшір (мысалы, «420 м», «6 мин»).',
    '2. method = "network" болса — бұл OSM жол және жаяу жүргінші желісі бойынша есептелген маршрут (модель есебі). method = "straight" болса — бұл тек түзу сызық бойынша бағалау: оны нақты жаяу маршрут деп атама, «түзу сызық бойынша» деп нақты айт.',
    '3. Деректің түрін ажырат: OSM ашық деректері, модель есебі, модельдік телім немесе модельдік дерек. Модельдік деректі нақты дерек ретінде көрсетпе.',
    '4. JSON-да шығарынды, ауа сапасы, шу немесе экологиялық тәуекел туралы дерек жоқ болса, олар туралы ештеңе жазба.',
    '5. Тек бір нақты жақсарту ұсын. Ол ең әлсіз көрсеткішке және берілген деректерге тікелей байланысты болсын (мысалы, саябақ алыс болса — жақын жерге жасыл аймақ қосудың пайдасын түсіндір).',
    '6. Жауапты ТЕК мына JSON түрінде қайтар, басқа мәтінсіз: {"conclusion": "2–3 сөйлем", "improvement": "1–2 сөйлем", "data_note": "1 сөйлем"}'
  ].join('\n');

  function userMessage(facts) {
    return 'Таңдалған орынның деректері (JSON):\n' + JSON.stringify(facts, null, 1) + '\n\nОсы деректер бойынша Eco AI қорытындысын жаса.';
  }

  /* numbers with units in a text: "420 м", "1,2 км", "6 мин", "12%", "9,4 га", "9 қабат" */
  const NUM_RE = /(\d+(?:[   ]\d{3})*(?:[.,]\d+)?)\s*(км|м|минут|мин|%|га|қабат|пәтер)(?![a-zа-яәіңғүұқөһё])/gi;
  function numbersIn(text) {
    const out = []; let m; NUM_RE.lastIndex = 0;
    while ((m = NUM_RE.exec(String(text)))) {
      const v = m[1].replace(/[   ]/g, '').replace(',', '.');
      let u = m[2].toLowerCase(); if (u === 'минут') u = 'мин';
      out.push(+v + ' ' + u);
    }
    return out;
  }
  function allStrings(o, acc = []) {
    if (o === null || o === undefined) return acc;
    if (typeof o === 'string') acc.push(o);
    else if (typeof o === 'number') acc.push(String(o));
    else if (Array.isArray(o)) o.forEach((x) => allStrings(x, acc));
    else if (typeof o === 'object') Object.values(o).forEach((x) => allStrings(x, acc));
    return acc;
  }
  /* every number+unit the AI writes must exist in the facts it was given */
  function checkNumbers(answer, facts) {
    const allowed = new Set(numbersIn(allStrings(facts).join(' \n ')));
    const used = numbersIn([answer.conclusion, answer.improvement, answer.data_note].join(' \n '));
    const bad = used.filter((x) => !allowed.has(x));
    return { ok: bad.length === 0, bad, used };
  }
  function parseAnswer(text) {
    if (!text) return null;
    if (typeof text === 'object') return normalise(text);
    const s = String(text), a = s.indexOf('{'), b = s.lastIndexOf('}');
    if (a < 0 || b <= a) return null;
    try { return normalise(JSON.parse(s.slice(a, b + 1))); } catch (e) { return null; }
  }
  function normalise(o) {
    if (!o || typeof o !== 'object') return null;
    const clip = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
    const r = { conclusion: clip(o.conclusion, 900), improvement: clip(o.improvement, 600), data_note: clip(o.data_note, 400) };
    return r.conclusion ? r : null;
  }

  /* server-side validation of the facts object (structure and size only) */
  function validateFacts(f) {
    if (!f || typeof f !== 'object' || Array.isArray(f)) return 'facts must be an object';
    const s = JSON.stringify(f);
    if (s.length > 12000) return 'facts too large';
    if (!f.location || typeof f.location !== 'object') return 'location missing';
    if (!Array.isArray(f.amenities) || f.amenities.length > 12) return 'amenities invalid';
    return null;
  }

  const QEcoPrompt = { SYSTEM, userMessage, numbersIn, checkNumbers, parseAnswer, validateFacts };
  G.QEcoPrompt = QEcoPrompt;
  if (typeof module !== 'undefined' && module.exports) module.exports = QEcoPrompt;
})(typeof window !== 'undefined' ? window : globalThis);
