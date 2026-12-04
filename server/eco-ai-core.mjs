// QALA 2050 — Eco AI server core (runtime-agnostic: Node server and Cloudflare Worker).
// The API key stays on the server. The browser sends only the structured facts the map computed;
// the prompt is assembled here from a fixed template, so the endpoint cannot be used as a general chatbot.

export const DEFAULT_MODEL = 'claude-sonnet-5-5';

export async function ecoAnswer(P, facts, env, fetchImpl = fetch) {
  const bad = P.validateFacts(facts);
  if (bad) return { status: 400, body: { ok: false, error: 'Жарамсыз сұраныс: ' + bad } };
  const key = env.ANTHROPIC_API_KEY;
  if (!key) return { status: 503, body: { ok: false, error: 'Серверде ANTHROPIC_API_KEY орнатылмаған' } };
  const model = env.ECO_AI_MODEL || DEFAULT_MODEL;
  const base = String(env.ECO_AI_BASE_URL || 'https://api.anthropic.com').replace(/\/+$/, '');
  let r, j;
  try {
    r = await fetchImpl(base + '/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': key, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model, max_tokens: 800, system: P.SYSTEM, messages: [{ role: 'user', content: P.userMessage(facts) }] }),
      signal: AbortSignal.timeout(28000)
    });
    j = await r.json().catch(() => null);
  } catch (e) {
    return { status: 504, body: { ok: false, error: 'AI провайдері жауап бермеді' } };
  }
  if (!r.ok) {
    const type = j && j.error && j.error.type ? ' (' + j.error.type + ')' : '';
    return { status: 502, body: { ok: false, error: 'AI провайдері қатесі: HTTP ' + r.status + type } };
  }
  const text = (j && Array.isArray(j.content) ? j.content : []).filter((c) => c.type === 'text').map((c) => c.text).join('');
  const answer = P.parseAnswer(text);
  if (!answer) return { status: 502, body: { ok: false, error: 'AI жауабының пішімі дұрыс емес' } };
  const chk = P.checkNumbers(answer, facts);
  return { status: 200, body: { ok: true, answer, model: (j && j.model) || model, numbers_ok: chk.ok, unmatched: chk.bad } };
}

// tiny fixed-window rate limiter (per client key)
export function rateLimiter(limit = 20, windowMs = 60000) {
  const hits = new Map();
  return (k) => {
    const now = Date.now(); const h = hits.get(k);
    if (!h || now - h.t > windowMs) { hits.set(k, { t: now, n: 1 }); return true; }
    h.n++; return h.n <= limit;
  };
}
