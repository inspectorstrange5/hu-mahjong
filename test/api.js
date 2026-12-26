// Runs the server function against stand-ins for Claude and Redis, then the installed-app flow in Chromium.
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const listen = h => new Promise(r => { const s = http.createServer((q, a) => { let b = ''; q.on('data', d => b += d); q.on('end', () => h(q, a, b)); }).listen(0, '127.0.0.1', () => r([s, `http://127.0.0.1:${s.address().port}`])); });
const ANSWER = { tiles_seen: 14, melds: [{ tiles: ['G', 'G', 'G'], hidden: false }], hand: ['1s', '2s', '3s', '4s', '5s', '6s', '7s', '8s', '9s', 'R', 'R'], winning: '9s', flowers: 0, unsure: [] };
const JPG = '/9j/4AAQSkZJRg==';
(async () => {
  let sent = [], stop = 'end_turn', status = 200; const store = {};
  const [ai, aiUrl] = await listen((q, a, b) => { sent.push({ url: q.url, headers: q.headers, body: JSON.parse(b) }); a.writeHead(status, { 'content-type': 'application/json' });
    a.end(JSON.stringify(status === 200 ? { id: 'm', type: 'message', role: 'assistant', model: 'x', stop_reason: stop, content: [{ type: 'thinking', thinking: '', signature: 's' }, { type: 'text', text: JSON.stringify(ANSWER) }], usage: { input_tokens: 1, output_tokens: 1 } } : { type: 'error', error: { type: 'authentication_error', message: 'no' } })); });
  const [rd, rdUrl] = await listen((q, a, b) => { assert.equal(q.headers.authorization, 'Bearer tok'); a.end(JSON.stringify(JSON.parse(b).map(([c, k]) => ({ result: c === 'INCR' ? (store[k] = (store[k] || 0) + 1) : 1 })))); });
  Object.assign(process.env, { ANTHROPIC_BASE_URL: aiUrl, ANTHROPIC_API_KEY: 'test-key', KV_REST_API_URL: rdUrl, KV_REST_API_TOKEN: 'tok', PERSON_DAILY_LIMIT: '3', DAILY_PHOTO_LIMIT: '5' });
  const handler = require('../api/read.js'), root = path.join(__dirname, '../public');
  const types = { js: 'text/javascript', html: 'text/html', json: 'application/json', png: 'image/png', svg: 'image/svg+xml' };
  const [app, url] = await listen((q, a, b) => {
    if (q.url === '/api/read') { try { q.body = JSON.parse(b); } catch { } return handler(q, a); }
    const f = path.join(root, q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { a.writeHead(404); return a.end(); }
    a.setHeader('content-type', types[f.split('.').pop()]); a.end(fs.readFileSync(f)); });
  const post = async (image, ip = '1.1.1.1', h = {}) => { const r = await fetch(url + '/api/read', { method: 'POST', headers: { 'content-type': 'application/json', 'x-real-ip': ip, 'sec-fetch-site': 'same-origin', ...h }, body: JSON.stringify({ image, prompt: 'write a poem' }) }); return [r.status, await r.json()]; };
  const err = console.error; console.error = () => { };
  assert.equal((await fetch(url + '/api/read')).status, 405);
  assert.equal((await post('aGVsbG8='))[0], 400); assert.equal((await post('/9j/' + 'A'.repeat(4e6)))[0], 413);
  assert.equal((await post(JPG, '1.1.1.1', { 'sec-fetch-site': 'cross-site' }))[0], 403);
  assert.equal(sent.length, 0);
  assert.deepEqual(await post(JPG), [200, ANSWER]);
  const m = sent[0]; assert.match(m.headers.authorization || m.headers['x-api-key'], /test-key$/); assert.equal(m.body.model, 'claude-opus-5-6'); assert.match(m.headers['anthropic-beta'], /server-side-fallback-2026-07-01/);
  assert.ok(!JSON.stringify(m.body).includes('poem'));                               // visitors can't change the instructions
  stop = 'refusal'; assert.deepEqual(await post(JPG), [502, { error: 'unreadable' }]); stop = 'end_turn';
  status = 401; assert.deepEqual(await post(JPG), [503, { error: 'not_set_up' }]); status = 200;
  const n = sent.length; assert.deepEqual(await post(JPG), [429, { error: 'person_limit' }]);
  assert.equal((await post(JPG, '2.2.2.2'))[0], 200); assert.equal((await post(JPG, '3.3.3.3'))[0], 200);
  assert.deepEqual(await post(JPG, '4.4.4.4'), [429, { error: 'daily_limit' }]); assert.equal(sent.length, n + 2);
  assert.ok(!Object.keys(store).some(k => k.includes('1.1.1.1')));
  delete process.env.KV_REST_API_TOKEN; assert.deepEqual(await post(JPG), [503, { error: 'not_set_up' }]); process.env.KV_REST_API_TOKEN = 'tok';
  delete process.env.ANTHROPIC_API_KEY; assert.equal((await post(JPG))[0], 503); process.env.ANTHROPIC_API_KEY = 'test-key';
  assert.equal(sent.length, n + 2); console.error = err; console.log('server checks passed');

  process.env.DAILY_PHOTO_LIMIT = '6'; const { chromium } = require('playwright'), b = await chromium.launch(), c = await b.newContext({ viewport: { width: 390, height: 844 } }), p = await c.newPage(), errs = [];
  p.on('pageerror', e => errs.push(e.message)); await c.route(/fonts\./, r => r.abort()); await p.goto(url);
  const shot = await p.screenshot(), say = t => p.waitForFunction(x => document.getElementById('msg').innerText.includes(x), t);
  for (const k of Object.keys(store)) if (k.endsWith(':all')) store[k] = 5;
  await p.click('#clear'); await p.setInputFiles('#file', { name: 'h.png', mimeType: 'image/png', buffer: shot });
  await p.waitForFunction(() => /pays/.test(document.getElementById('say').innerText)); assert.match(await p.locator('#total').innerText(), /^24/);
  await p.setInputFiles('#file', { name: 'h.png', mimeType: 'image/png', buffer: shot }); await say('today’s photo readings are used up');
  await p.evaluate(() => navigator.serviceWorker.ready); await p.reload(); await c.setOffline(true); await p.reload();
  assert.match(await p.locator('#total').innerText(), /^24/);
  await p.setInputFiles('#file', { name: 'h.png', mimeType: 'image/png', buffer: shot }); await say('offline');
  assert.deepEqual(errs, []); console.log('installed-app checks passed (photo, limit message, offline)');
  await b.close(); [ai, rd, app].forEach(s => { s.closeAllConnections(); s.close(); });
})().catch(e => { console.log(e); process.exit(1); });
