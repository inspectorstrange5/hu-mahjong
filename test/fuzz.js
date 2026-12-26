// node test/fuzz.js <reference binary> [hands] [seed]  - compares engine.js with the reference on random winning hands
const { score } = require('../public/engine.js'), { spawnSync } = require('child_process');
const [, , bin, total = 200000, sd = 12345] = process.argv;
let seed = +sd; const rnd = n => { seed = (Math.imul(seed, 1103515245) + 12345) & 0x7fffffff; return Math.floor(seed / 0x80000000 * n); };
const pick = a => a[rnd(a.length)];
const KN = [[0,1,2],[0,2,1],[1,0,2],[1,2,0],[2,0,1],[2,1,0]].map(p => p.flatMap((s, i) => [0, 3, 6].map(k => s * 9 + i + k)));
const R = (a, b) => Array.from({ length: b - a }, (_, i) => a + i);
const pools = [R(0, 34), R(0, 34), R(0, 9), R(9, 18), R(18, 27), R(0, 18), R(9, 27), [...R(18, 27), ...R(27, 34)], [...R(0, 9), ...R(27, 31)], R(27, 34),
  [0, 8, 9, 17, 18, 26, ...R(27, 34)], [0, 8, 9, 17, 18, 26], [10, 11, 12, 14, 16, 32], [10,12,13,14,16,17,18,19,20,21,22,25,26,33],
  ...[[0, 3], [0, 4], [3, 6], [5, 9], [6, 9], [2, 7], [1, 8]].map(([a, b]) => [0, 9, 18].flatMap(s => R(s + a, s + b))),
  [1, 3, 5, 7, 10, 12, 14, 16, 19, 21, 23, 25], [0,1,2,6,7,8,9,10,11,15,16,17,18,19,20,24,25,26,4,13,22], [0,1,2,6,7,8,4], R(31, 34).concat(R(0, 5))];
function make() {
  const c = Array(34).fill(0), sets = [], pool = pick(pools), inP = new Set(pool), k = rnd(15);
  const take = (ts) => { ts.forEach(t => c[t]++); const ok = ts.every(t => c[t] <= 4); if (!ok) ts.forEach(t => c[t]--); return ok; };
  let hand = [];
  if (k === 0) { while (hand.length < 14) { const t = pick(pool); if (take([t, t])) hand.push(t, t); else if (rnd(60) === 0) return null; } }
  else if (k === 1) { const s = pick(KN).slice(), h = R(27, 34), n = 7 + rnd(3); while (s.length > n) s.splice(rnd(s.length), 1); while (h.length > 14 - n) h.splice(rnd(h.length), 1); hand = [...s, ...h]; }
  else if (k === 2 && rnd(4) === 0) hand = [0, 8, 9, 17, 18, 26, ...R(27, 34), pick([0, 8, 9, 17, 18, 26, ...R(27, 34)])];
  else if (k === 2 && rnd(3) === 0) { const s = 9 * rnd(3); hand = [0, 0, 0, 1, 2, 3, 4, 5, 6, 7, 8, 8, 8, rnd(9)].map(x => s + x); }
  else if (k === 2) { const s = 9 * rnd(3) + rnd(3); hand = R(s, s + 7).flatMap(t => [t, t]); }
  else if (k === 14 && rnd(3) === 0) { const p = rnd(3), o = [0, 1, 2].filter(x => x !== p); hand = [...o.flatMap(x => [0, 1, 2, 6, 7, 8].map(y => x * 9 + y)), p * 9 + 4, p * 9 + 4]; }
  else {
    let need = 4, open = rnd(5); const bias = rnd(3);
    if (k === 3 || k === 4) { const s = pick(KN); take(s); hand.push(...s); need = 1; open = rnd(2); }
    let tries = 0;
    while (need) {
      if (++tries > 200) return null;
      const t = pick(pool), chow = t < 27 && t % 9 < 7 && inP.has(t + 1) && inP.has(t + 2) && (bias === 0 ? true : bias === 1 ? rnd(2) : false);
      const kong = !chow && rnd(4) === 0, ts = chow ? [t, t + 1, t + 2] : Array(kong ? 4 : 3).fill(t);
      if (!take(ts)) continue;
      if (kong || open > 0) { sets.push({ type: chow ? 'chow' : kong ? 'kong' : 'pung', tile: t, hidden: kong && rnd(2) === 1 }); open--; }
      else hand.push(...ts);
      need--;
    }
    for (tries = 0; ; tries++) { if (tries > 200) return null; const t = pick(pool); if (take([t, t])) { hand.push(t, t); break; } }
  }
  const b = n => rnd(n) === 0;
  if (b(25)) hand[rnd(hand.length)] = rnd(34);            // some non-winning hands
  const q = { melds: sets, hand, win: pick(hand), selfDrawn: b(2), lastTile: b(8), kong: b(6), wallLast: b(8), prevalent: rnd(4), seat: rnd(4), flowers: b(5) ? rnd(9) : 0 };
  const cc = Array(34).fill(0); hand.forEach(t => cc[t]++); sets.forEach(m => m.type === 'chow' ? [0, 1, 2].forEach(i => cc[m.tile + i]++) : cc[m.tile] += m.type === 'kong' ? 4 : 3);
  return cc.some(n => n > 4) ? null : q;
}
const qs = []; while (qs.length < +total) { const q = make(); if (q) qs.push(q); }
const T = { chow: 1, pung: 2, kong: 3 }, B = x => x ? 1 : 0;
const line = q => { const h = q.hand.slice(); h.splice(h.indexOf(q.win), 1);
  return [q.melds.length, ...q.melds.flatMap(m => [T[m.type], m.tile, B(m.hidden)]), h.length, ...h, q.win, B(q.selfDrawn), B(q.lastTile), B(q.kong), B(q.wallLast), q.prevalent, q.seat, q.flowers].join(' '); };
const out = spawnSync(bin, { input: qs.map(line).join('\n'), maxBuffer: 1 << 30 }).stdout.toString().trim().split('\n');
let badTotal = 0, badFans = 0, wins = 0; const seen = {};
const ALIAS = { '独听・边张': '边张', '独听・嵌张': '坎张', '独听・单钓': '单钓将' };
qs.forEach((q, i) => {
  const [t, ...fs] = out[i].split(' '), r = score(q), mine = r.error ? -3 : r.total;
  if (+t > 0) wins++;
  const a = fs.map(x => { const [n, c] = x.split('*'); return (ALIAS[n] || n) + '*' + c; }).sort().join(' '), b = r.error ? '' : r.fans.map(x => x.zh + '*' + x.n).sort().join(' ');
  if (!r.error) r.fans.forEach(x => { seen[x.zh] = (seen[x.zh] || 0) + 1; });
  if (+t !== mine) { if (badTotal++ < 6) console.log('TOTAL', JSON.stringify(q), '\n ref', out[i], '\n me ', mine, b); }
  else if (a !== b && badFans++ < 0) console.log('FANS', JSON.stringify(q), '\n ref', a, '\n me ', b);
});
const { LIST, FANS } = require('../public/engine.js');
console.log({ hands: qs.length, wins, badTotal, badFans, fansSeen: Object.keys(seen).length, never: LIST.filter(k => !seen[FANS[k].zh]).map(k => FANS[k].zh) });
process.exit(badTotal ? 1 : 0);   // badFans = equal-score hands grouped another way
