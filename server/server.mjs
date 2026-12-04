// QALA 2050 — zero-dependency Node server: serves the app and the Eco AI endpoint.
//   ANTHROPIC_API_KEY=sk-ant-... node server/server.mjs        → http://localhost:8080
// Optional env: PORT, ECO_AI_MODEL, ECO_AI_BASE_URL, ECO_AI_ALLOWED_ORIGINS (comma-separated, for CORS).
import http from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { ecoAnswer, rateLimiter, DEFAULT_MODEL } from './eco-ai-core.mjs';

const require = createRequire(import.meta.url);
const P = require('../js/ecoai-prompt.js');
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const PORT = +process.env.PORT || 8080;
const ORIGINS = (process.env.ECO_AI_ALLOWED_ORIGINS || '').split(',').map((s) => s.trim()).filter(Boolean);
const allow = rateLimiter(20, 60000);
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.ico': 'image/x-icon', '.md': 'text/plain; charset=utf-8', '.pdf': 'application/pdf', '.pbf': 'application/x-protobuf' };
const PRIVATE = /(^|\/)(\.|server\/|worker\/|tests\/|node_modules\/|.*\.env)/;

function cors(req, res) {
  const o = req.headers.origin;
  if (o && ORIGINS.includes(o)) { res.setHeader('Access-Control-Allow-Origin', o); res.setHeader('Vary', 'Origin'); res.setHeader('Access-Control-Allow-Methods', 'POST, GET, OPTIONS'); res.setHeader('Access-Control-Allow-Headers', 'Content-Type'); }
}
function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
async function readBody(req, max = 20000) {
  return new Promise((resolve, reject) => {
    let n = 0; const chunks = [];
    req.on('data', (c) => { n += c.length; if (n > max) { reject(new Error('too large')); req.destroy(); } else chunks.push(c); });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    req.on('error', reject);
  });
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  cors(req, res);
  if (req.method === 'OPTIONS') return send(res, 204, '');
  if (url.pathname === '/api/health') return send(res, 200, { ok: true, ai: !!process.env.ANTHROPIC_API_KEY, model: process.env.ECO_AI_MODEL || DEFAULT_MODEL });
  if (url.pathname === '/api/eco-ai') {
    if (req.method !== 'POST') return send(res, 405, { ok: false, error: 'POST only' });
    const ip = req.headers['x-forwarded-for'] ? String(req.headers['x-forwarded-for']).split(',')[0].trim() : req.socket.remoteAddress;
    if (!allow(ip)) return send(res, 429, { ok: false, error: 'Сұраныс тым жиі — бір минуттан кейін қайталаңыз' });
    let payload;
    try { payload = JSON.parse(await readBody(req)); } catch (e) { return send(res, 400, { ok: false, error: 'JSON қатесі' }); }
    const out = await ecoAnswer(P, payload && payload.facts, process.env);
    return send(res, out.status, out.body);
  }
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { ok: false });
  // static files
  let rel = decodeURIComponent(url.pathname).replace(/^\/+/, '') || 'index.html';
  if (PRIVATE.test(rel)) return send(res, 404, 'Not found', 'text/plain');
  const file = path.resolve(ROOT, rel);
  if (!file.startsWith(ROOT + path.sep)) return send(res, 403, 'Forbidden', 'text/plain');
  try {
    const s = await stat(file);
    const f = s.isDirectory() ? path.join(file, 'index.html') : file;
    const data = await readFile(f);
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'X-Content-Type-Options': 'nosniff' });
    res.end(req.method === 'HEAD' ? undefined : data);
  } catch (e) { send(res, 404, 'Not found', 'text/plain'); }
});
server.listen(PORT, () => console.log(`QALA 2050: http://localhost:${PORT}  (Eco AI: ${process.env.ANTHROPIC_API_KEY ? 'on, model ' + (process.env.ECO_AI_MODEL || DEFAULT_MODEL) : 'off — set ANTHROPIC_API_KEY'})`));
