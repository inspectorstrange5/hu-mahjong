// Drives the page in Chromium with a stand-in for Claude. node test/ui.js <screenshot dir>
const { chromium } = require('playwright'), http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert');
const root = path.join(__dirname, '../public'), out = process.argv[2];
(async () => {
  const srv = http.createServer((q, r) => { const f = path.join(root, q.url === '/' ? 'index.html' : path.basename(q.url)); if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); }
    r.setHeader('content-type', f.endsWith('.js') ? 'text/javascript' : f.endsWith('.svg') ? 'image/svg+xml' : 'text/html'); r.end(fs.readFileSync(f)); }).listen(0);
  const url = `http://localhost:${srv.address().port}/`, b = await chromium.launch(), errs = [];
  const page = async (o, reply) => { const c = await b.newContext(o), p = await c.newPage(); p.on('pageerror', e => errs.push(e.message));
    await p.route(/fonts\./, r => r.abort());
    await p.addInitScript(r => { const s = () => {}; s.limits = async () => ({ images: true }); s.json = async (t, o) => { self.sent = o.images[0].type; if (r.code) throw r; return r; }; self.claude = { use: async () => s }; }, reply);
    await p.goto(url); return p; };
  const text = (p, s) => p.locator(s).innerText();
  const p = await page({ viewport: { width: 390, height: 844 } }, { melds: [{ tiles: ['R', 'R', 'R', 'R'], hidden: true }], hand: ['2p', '3p', '4p', '5p', '6p', '7p', '6p', '7p', '8p', '9p', '9p'], winning: null, flowers: 2, unsure: ['9p'] });
  console.log('demo:', (await text(p, '#band')).replace(/\n/g, ' '));
  await p.waitForTimeout(1300);
  await p.screenshot({ path: out + '/phone.png', fullPage: true });
  const png = await p.screenshot();
  await p.setInputFiles('#file', { name: 'h.png', mimeType: 'image/png', buffer: png });
  await p.waitForFunction(() => /Which tile/.test(document.getElementById('say').innerText));
  assert.equal(await p.evaluate(() => self.sent), 'image/jpeg');
  assert.equal(await text(p, '#fc'), '2');
  console.log('photo:', (await text(p, '#band')).replace(/\n/g, ' '));
  await p.click('[data-hand="0"]'); await p.screenshot({ path: out + '/sheet.png' }); await p.click('[data-a=win]');
  console.log('win chosen:', (await text(p, '#band')).replace(/\n/g, ' '), '|', (await text(p, '#fans')).replace(/\n/g, ' '));
  await p.click('[data-win]'); await p.click('#pal [data-t="27"]'); assert.match(await text(p, '#say'), /Not a winning/);
  await p.click('#undo'); assert.match(await text(p, '#say'), /pays|collect/);
  await p.click('[data-win]'); await p.click('[data-a=drop]'); assert.match(await text(p, '#say'), /waiting on/); await p.screenshot({ path: out + '/waits.png', fullPage: true });
  await p.click('[data-wait] >> nth=0'); await p.reload(); assert.match(await text(p, '#say'), /pays|collect|minimum/);   // survives reload
  await p.click('#clear'); await p.click('#addt');
  for (const t of [0, 0, 8, 8, 9, 9, 17, 17, 18, 18, 26, 26, 27, 27]) await p.click(`#pal [data-t="${t}"]`);
  assert.equal(await p.locator('#dlg').evaluate(d => d.open), false); console.log('typed pairs:', (await text(p, '#band')).replace(/\n/g, ' '));
  for (const w of [320, 360, 768, 1280]) { await p.setViewportSize({ width: w, height: 800 }); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'overflow at ' + w); }
  const e = await page({ viewport: { width: 1200, height: 900 }, colorScheme: 'dark' }, { code: 'rate_limited' });
  await e.setInputFiles('#file', { name: 'h.png', mimeType: 'image/png', buffer: png }); await e.waitForFunction(() => /usage limit/.test(document.getElementById('msg').innerText));
  await e.setInputFiles('#file', { name: 'x.png', mimeType: 'image/png', buffer: Buffer.from('nope') }); await e.waitForFunction(() => /couldn’t be opened/.test(document.getElementById('msg').innerText));
  await e.click('#clear'); await e.click('#undo'); await e.waitForTimeout(900); await e.screenshot({ path: out + '/desk.png', fullPage: true });
  assert.deepEqual(errs, []); console.log('UI checks passed'); await b.close(); srv.close();
})().catch(e => { console.error(e); process.exit(1); });
