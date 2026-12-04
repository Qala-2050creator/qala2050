// QALA 2050 — Eco AI endpoint as a Cloudflare Worker (for the static GitHub Pages site).
// Deploy:  cd worker && npx wrangler deploy  ·  npx wrangler secret put ANTHROPIC_API_KEY
// Then set aiEndpoint in js/config.js to  https://<worker>.<account>.workers.dev/api/eco-ai
import '../js/ecoai-prompt.js';
import { ecoAnswer, rateLimiter, DEFAULT_MODEL } from '../server/eco-ai-core.mjs';

const P = globalThis.QEcoPrompt;
const allow = rateLimiter(20, 60000);

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const origins = String(env.ECO_AI_ALLOWED_ORIGINS || 'https://qala-2050creator.github.io').split(',').map((s) => s.trim());
    const origin = request.headers.get('Origin');
    const h = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' };
    if (origin && origins.includes(origin)) Object.assign(h, { 'Access-Control-Allow-Origin': origin, 'Vary': 'Origin', 'Access-Control-Allow-Methods': 'POST, GET, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' });
    const json = (status, body) => new Response(JSON.stringify(body), { status, headers: h });
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: h });
    if (url.pathname.endsWith('/api/health')) return json(200, { ok: true, ai: !!env.ANTHROPIC_API_KEY, model: env.ECO_AI_MODEL || DEFAULT_MODEL });
    if (!url.pathname.endsWith('/api/eco-ai')) return json(404, { ok: false });
    if (request.method !== 'POST') return json(405, { ok: false, error: 'POST only' });
    if (!allow(request.headers.get('CF-Connecting-IP') || 'x')) return json(429, { ok: false, error: 'Сұраныс тым жиі' });
    const text = await request.text();
    if (text.length > 20000) return json(413, { ok: false, error: 'too large' });
    let payload; try { payload = JSON.parse(text); } catch (e) { return json(400, { ok: false, error: 'JSON қатесі' }); }
    const out = await ecoAnswer(P, payload && payload.facts, env);
    return json(out.status, out.body);
  }
};
