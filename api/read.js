// POST {image: base64 JPEG} -> the tiles Claude sees. The API key and the instructions stay here.
const crypto = require('crypto');
const Anthropic = require('@anthropic-ai/sdk').default;
const PROMPT = require('../public/prompt.js');

const TILES = [...['m', 's', 'p'].flatMap(s => [1, 2, 3, 4, 5, 6, 7, 8, 9].map(n => n + s)), 'E', 'S', 'W', 'N', 'R', 'G', 'B'];
const tiles = { type: 'array', items: { type: 'string', enum: TILES } };
const obj = p => ({ type: 'object', properties: p, required: Object.keys(p), additionalProperties: false });
const SCHEMA = obj({
  tiles_seen: { type: 'integer' }, melds: { type: 'array', items: obj({ tiles, hidden: { type: 'boolean' } }) }, hand: tiles,
  winning: { anyOf: [{ type: 'string', enum: TILES }, { type: 'null' }] }, flowers: { type: 'integer' }, unsure: tiles,
});
const MAX_BASE64 = 4_000_000;   // Vercel refuses bodies over 4.5 MB
const num = (v, d) => { const n = parseInt(v, 10); return Number.isFinite(n) && n >= 0 ? n : d; };

// Counts are kept in Redis because each server copy has its own memory. Every attempt counts.
async function overLimit(ip) {
  const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
  const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!url || !token) throw new Error('No Redis store connected');
  const day = new Date().toISOString().slice(0, 10);
  const who = crypto.createHmac('sha256', token).update(day + ip).digest('hex').slice(0, 24);   // never store the address itself
  const run = async cmds => {
    const r = await fetch(url.replace(/\/$/, '') + '/pipeline', { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(cmds) });
    if (!r.ok) throw new Error(`Redis answered ${r.status}`);
    return (await r.json()).map(x => { if (x.error) throw new Error(x.error); return x.result; });
  };
  const count = async k => (await run([['INCR', k], ['EXPIRE', k, 172800]]))[0];
  // person first, so one person over their limit can't use up everyone's
  if (await count(`hu:${day}:${who}`) > num(process.env.PERSON_DAILY_LIMIT, 20)) return 'person_limit';
  if (await count(`hu:${day}:all`) > num(process.env.DAILY_PHOTO_LIMIT, 100)) return 'daily_limit';
  return null;
}

module.exports = async (req, res) => {
  const send = (status, body) => { res.statusCode = status; res.setHeader('content-type', 'application/json'); res.setHeader('cache-control', 'no-store'); res.end(JSON.stringify(body)); };
  if (req.method !== 'POST') return send(405, { error: 'method' });
  const site = req.headers['sec-fetch-site'];
  if (site && site !== 'same-origin') return send(403, { error: 'origin' });
  let image;
  try { image = req.body && req.body.image; } catch { return send(400, { error: 'bad_image' }); }
  if (typeof image !== 'string' || !image.startsWith('/9j/') || !/^[A-Za-z0-9+/]+={0,2}$/.test(image)) return send(400, { error: 'bad_image' });
  if (image.length > MAX_BASE64) return send(413, { error: 'too_big' });
  if (!process.env.ANTHROPIC_API_KEY) { console.error('ANTHROPIC_API_KEY is not set'); return send(503, { error: 'not_set_up' }); }
  try {
    const over = await overLimit(String(req.headers['x-real-ip'] || (req.socket && req.socket.remoteAddress) || ''));
    if (over) return send(429, { error: over });
  } catch (e) { console.error('Photo limit unavailable:', e.message); return send(503, { error: 'not_set_up' }); }   // no limit, no spending

  try {
    const client = new Anthropic({ timeout: 100_000, maxRetries: 1 });
    const msg = await client.beta.messages.create({
      model: 'claude-opus-5-6', max_tokens: 16000,
      betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      output_config: { effort: 'medium', format: { type: 'json_schema', schema: SCHEMA } },
      messages: [{ role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: image } }, { type: 'text', text: PROMPT }] }],
    });
    if (msg.stop_reason !== 'end_turn') { console.error('Claude stopped early:', msg.stop_reason); return send(502, { error: 'unreadable' }); }
    return send(200, JSON.parse(msg.content.filter(b => b.type === 'text').map(b => b.text).join('')));
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError || e instanceof Anthropic.PermissionDeniedError) { console.error('The API key was refused'); return send(503, { error: 'not_set_up' }); }
    console.error('Reading failed:', e.status || '', e.message);
    return send(502, { error: 'unreadable' });
  }
};
