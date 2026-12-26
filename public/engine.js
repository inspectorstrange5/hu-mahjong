/* Chinese Official (MCR / 国标) mahjong scorer.
   Tiles are 0..33: 0-8 characters, 9-17 bamboo, 18-26 dots, 27-30 E S W N, 31 red, 32 green, 33 white.
   score({melds, hand, win, ...}) - `hand` holds the concealed tiles INCLUDING the winning tile.
   meld = {type:'chow'|'pung'|'kong', tile, hidden}  (chow: tile = lowest; hidden: concealed kong) */
(function (root) {
  const FANS = {}, LIST = [];
  const add = (v, s) => s.split('|').forEach(x => {
    const [id, zh, en] = x.split(':'); FANS[id] = { id, zh, en, v }; LIST.push(id);
  });
  add(88, 'big4w:大四喜:Big four winds|big3d:大三元:Big three dragons|green:绿一色:All green|gates:九莲宝灯:Nine gates|kong4:四杠:Four kongs|shift7:连七对:Seven shifted pairs|orphans:十三幺:Thirteen orphans');
  add(64, 'allterm:清幺九:All terminals|little4w:小四喜:Little four winds|little3d:小三元:Little three dragons|allhon:字一色:All honours|conc4:四暗刻:Four concealed pungs|pureterm:一色双龙会:Pure terminal chows');
  add(48, 'quad:一色四同顺:Quadruple chow|pshp4:一色四节高:Four pure shifted pungs');
  add(32, 'pshc4:一色四步高:Four pure shifted chows|kong3:三杠:Three kongs|termhon:混幺九:All terminals and honours');
  add(24, 'pairs7:七对:Seven pairs|greater:七星不靠:Greater honours and knitted tiles|evenp:全双刻:All even pungs|flush:清一色:Full flush|ptc:一色三同顺:Pure triple chow|pshp3:一色三节高:Pure shifted pungs|upper:全大:Upper tiles|middle:全中:Middle tiles|lower:全小:Lower tiles');
  add(16, 'pstr:清龙:Pure straight|threeterm:三色双龙会:Three-suited terminal chows|pshc3:一色三步高:Pure shifted chows|all5:全带五:All fives|tpung:三同刻:Triple pung|conc3:三暗刻:Three concealed pungs');
  add(12, 'lesser:全不靠:Lesser honours and knitted tiles|knit:组合龙:Knitted straight|upper4:大于五:Upper four|lower4:小于五:Lower four|big3w:三风刻:Big three winds');
  add(8, 'mstr:花龙:Mixed straight|rev:推不倒:Reversible tiles|mtc:三色三同顺:Mixed triple chow|mshp:三色三节高:Mixed shifted pungs|chicken:无番和:Chicken hand|lastdraw:妙手回春:Last tile draw|lastclaim:海底捞月:Last tile claim|replace:杠上开花:Out with replacement tile|rob:抢杠和:Robbing the kong');
  add(6, 'allp:碰碰和:All pungs|half:混一色:Half flush|mshc:三色三步高:Mixed shifted chows|types:五门齐:All types|melded:全求人:Melded hand|ckong2:双暗杠:Two concealed kongs|drag2:双箭刻:Two dragon pungs');
  add(5, 'mixkong:明暗杠:Melded and concealed kong');
  add(4, 'outside:全带幺:Outside hand|fullconc:不求人:Fully concealed hand|mkong2:双明杠:Two melded kongs|last4:和绝张:Last tile of its kind');
  add(2, 'drag:箭刻:Dragon pung|prev:圈风刻:Prevalent wind|seat:门风刻:Seat wind|conc:门前清:Concealed hand|allc:平和:All chows|hog:四归一:Tile hog|dpung:双同刻:Double pung|conc2:双暗刻:Two concealed pungs|ckong:暗杠:Concealed kong|simple:断幺:All simples');
  add(1, 'pdc:一般高:Pure double chow|mdc:喜相逢:Mixed double chow|short:连六:Short straight|term2:老少副:Two terminal chows|termp:幺九刻:Pung of terminals or honours|mkong:明杠:Melded kong|void:缺一门:One voided suit|nohon:无字:No honours|edge:边张:Edge wait|closed:坎张:Closed wait|single:单钓将:Single wait|self:自摸:Self-drawn|flower:花牌:Flower tiles');

  const N = 34, suit = t => t < 27 ? Math.floor(t / 9) : 3, rank = t => t < 27 ? t % 9 + 1 : 0;
  const isWind = t => t >= 27 && t < 31, isDragon = t => t >= 31, isHonor = t => t >= 27;
  const isTerm = t => t < 27 && (rank(t) === 1 || rank(t) === 9), isTH = t => isHonor(t) || isTerm(t);
  const GREEN = new Set([10, 11, 12, 14, 16, 32]);
  const REV = new Set([10, 12, 13, 14, 16, 17, 18, 19, 20, 21, 22, 25, 26, 33]);
  const ORPHANS = [0, 8, 9, 17, 18, 26, 27, 28, 29, 30, 31, 32, 33];
  const KNITTED = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]].map(p =>
    p.flatMap((s, i) => [0, 3, 6].map(k => s * 9 + i + k)));
  const counts = a => { const c = Array(N).fill(0); a.forEach(t => c[t]++); return c; };

  // every way to split c into `need` sets, plus a pair
  function splits(c, need) {
    const out = [], cur = [];
    const rec = (i, left) => {
      while (i < N && !c[i]) i++;
      if (i === N) { if (!left) out.push(cur.slice()); return; }
      if (!left) return;
      if (c[i] >= 3) { c[i] -= 3; cur.push({ type: 'pung', tile: i }); rec(i, left - 1); cur.pop(); c[i] += 3; }
      if (i < 27 && i % 9 < 7 && c[i + 1] && c[i + 2]) {
        c[i]--; c[i + 1]--; c[i + 2]--; cur.push({ type: 'chow', tile: i });
        rec(i, left - 1);
        cur.pop(); c[i]++; c[i + 1]++; c[i + 2]++;
      }
    };
    const res = [];
    for (let p = 0; p < N; p++) if (c[p] >= 2) {
      c[p] -= 2; out.length = 0; rec(0, need); c[p] += 2;
      out.forEach(sets => res.push({ pair: p, sets }));
    }
    return res;
  }
  const isPairs = c => c.every(n => n % 2 === 0) && c.reduce((a, b) => a + b, 0) === 14;
  const waitsOf = (c, need) => {   // structural waits: standard shape and seven pairs
    const w = [], d = c.slice();
    for (let t = 0; t < N; t++) {
      d[t]++;
      if ((need === 4 && isPairs(d)) || splits(d, need).length) w.push(t);
      d[t]--;
    }
    return w;
  };

  /* ---- combinations of chows and pungs ---- */
  const twoChow = (a, b) => {
    if (suit(a) !== suit(b)) return rank(a) === rank(b) ? 'mdc' : null;
    const d = Math.abs(a - b);
    return d === 3 ? 'short' : d === 6 ? 'term2' : d === 0 ? 'pdc' : null;
  };
  const step = (a, d) => a.every((x, i) => !i || x - a[i - 1] === d);
  const threeChow = a => {
    a = a.slice().sort((x, y) => x - y);
    const s = new Set(a.map(suit)).size, r = a.map(rank).sort((x, y) => x - y);
    if (s === 3) return step(r, 1) ? 'mshc' : step(r, 0) ? 'mtc' : r.join() === '1,4,7' ? 'mstr' : null;
    if (s !== 1) return null;
    return step(a, 3) ? 'pstr' : step(a, 2) || step(a, 1) ? 'pshc3' : step(a, 0) ? 'ptc' : null;
  };
  const PAIRF = ['pdc', 'mdc', 'short', 'term2'];
  function chowFans(ch, f) {
    const n = ch.length; ch = ch.slice().sort((a, b) => a - b);
    if (n === 4 && new Set(ch.map(suit)).size === 1) {
      if (step(ch, 1) || step(ch, 2)) { f.pshc4 = 1; return; }
      if (step(ch, 0)) { f.quad = 1; return; }
    }
    if (n >= 3) for (const skip of n === 4 ? [3, 2, 1, 0] : [-1]) {
      const three = ch.filter((_, i) => i !== skip), k = threeChow(three);
      if (!k) continue;
      f[k] = 1;                      // the leftover chow may combine only once
      if (skip >= 0) {
        const got = three.map(x => twoChow(x, ch[skip]));
        const best = PAIRF.find(p => got.includes(p));
        if (best) f[best] = 1;
      }
      return;
    }
    const got = [], linked = new Set();
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const k = twoChow(ch[i], ch[j]);
      if (k) { got.push(k); linked.add(i).add(j); }
    }
    // n sets give at most n-1 pair fans; an unrelated set lowers that; drop repeats first
    let max = n - 1 - (n === 4 ? n - linked.size : 0), total = got.length;
    const tab = PAIRF.map(p => got.filter(g => g === p).length);
    if (max <= 0) return;
    for (let keep = 1; keep >= 0 && total > max; keep--)
      for (let i = 3; i >= 0; i--) while (tab[i] > keep && total > max) { tab[i]--; total--; }
    PAIRF.forEach((p, i) => { if (tab[i]) f[p] = tab[i]; });
  }
  const twoPung = (a, b) => isDragon(a) && isDragon(b) ? 'drag2' : a < 27 && b < 27 && rank(a) === rank(b) ? 'dpung' : null;
  const threePung = a => {
    if (a.every(isWind)) return 'big3w';
    if (a.every(isDragon)) return 'big3d';
    if (a.some(isHonor)) return null;
    const s = new Set(a.map(suit)).size, r = a.map(rank).sort((x, y) => x - y);
    if (s === 1) return step(r, 1) ? 'pshp3' : null;
    return s === 3 ? step(r, 1) ? 'mshp' : step(r, 0) ? 'tpung' : null : null;
  };
  function pungFans(p, f) {
    const n = p.length; p = p.slice().sort((a, b) => a - b);
    const inc = k => { if (k) f[k] = (f[k] || 0) + 1; return k; };
    if (n === 4) {
      if (p.every(isWind)) { f.big4w = 1; return; }
      if (p[3] < 27 && suit(p[0]) === suit(p[3]) && step(p, 1)) { f.pshp4 = 1; return; }
    }
    if (n >= 3) for (const skip of n === 4 ? [3, 2, 1, 0] : [-1]) {
      const three = p.filter((_, i) => i !== skip), k = threePung(three);
      if (!k) continue;
      f[k] = 1;
      if (skip >= 0) three.some(x => inc(twoPung(x, p[skip])));
      return;
    }
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) inc(twoPung(p[i], p[j]));
  }

  /* ---- shared pieces ---- */
  function winFlags(o, f) {
    if (o.lastTile) f.last4 = 1;
    if (o.selfDrawn) {
      f.self = 1;
      if (o.wallLast) { f.lastdraw = 1; f.self = 0; }
      if (o.kong) { f.replace = 1; f.self = 0; }
    } else {
      if (o.wallLast) f.lastclaim = 1;
      if (o.kong) { f.rob = 1; f.last4 = 0; }
    }
  }
  function suitFans(tiles, f) {
    const s = new Set(tiles.map(suit)), hon = s.has(3), num = s.size - (hon ? 1 : 0);
    if (!hon) f.nohon = 1;
    if (num === 2) f.void = 1;
    if (num === 1) { if (hon) f.half = 1; else { f.flush = 1; f.nohon = 0; } }
    if (num === 3 && tiles.some(isWind) && tiles.some(isDragon)) f.types = 1;
  }
  function traitFans(tiles, f) {
    if (!tiles.some(isTH)) f.simple = 1;
    if (tiles.every(t => REV.has(t))) f.rev = 1;
    if (tiles.every(t => GREEN.has(t))) f.green = 1;
    if (!f.simple) {
      if (tiles.every(isHonor)) f.allhon = 1;
      else if (tiles.every(isTerm)) f.allterm = 1;
      else if (tiles.every(isTH)) f.termhon = 1;
    }
    if (tiles.some(isHonor)) return;
    const r = tiles.map(rank), lo = Math.min(...r), hi = Math.max(...r);
    if (hi <= 4) f[hi === 4 ? 'lower4' : 'lower'] = 1;
    else if (lo >= 6) f[lo === 6 ? 'upper4' : 'upper'] = 1;
    else if (lo >= 4 && hi <= 6) f.middle = 1;
  }
  function exclude(f) {   // fans implied by a bigger one are not counted again
    const no = (k, ...x) => { if (f[k]) x.forEach(i => { f[i] = 0; }); };
    no('big4w', 'allp', 'termp'); no('big3d', 'drag'); no('green', 'half', 'void'); no('kong4', 'single');
    no('allterm', 'allp', 'outside', 'termp', 'nohon', 'dpung');
    no('little4w', 'termp'); no('little3d', 'drag');
    no('allhon', 'allp', 'outside', 'termp', 'void');
    if (f.conc4) { f.allp = f.conc = 0; if (f.fullconc) { f.fullconc = 0; f.self = 1; } }
    no('pureterm', 'flush', 'allc', 'nohon'); no('pshp4', 'allp');
    no('termhon', 'allp', 'outside', 'termp'); no('evenp', 'allp', 'simple', 'nohon');
    no('upper', 'nohon'); no('middle', 'simple', 'nohon'); no('lower', 'nohon');
    no('threeterm', 'allc', 'nohon'); no('all5', 'simple', 'nohon'); no('upper4', 'nohon'); no('lower4', 'nohon');
    if (f.big3w && !f.allhon && !f.termhon) f.termp -= 3;
    no('rev', 'void'); no('lastdraw', 'self'); no('replace', 'self'); no('melded', 'single');
    no('drag2', 'drag'); no('fullconc', 'self'); no('allc', 'nohon'); no('simple', 'nohon');
  }
  function windFans(t, o, f) {
    const done = f.big3w || f.termhon || f.allhon || f.little4w, a = t === 27 + o.prevalent, b = t === 27 + o.seat;
    if (a) f.prev = 1;
    if (b) f.seat = 1;
    if ((a || b) && !done) f.termp--;
  }
  const waitFan = (sets, pair, win) => {
    let k = pair === win ? 'single' : null;
    for (const s of sets) if (s.type === 'chow') {
      if (win === s.tile || win === s.tile + 2) return 'edge';
      if (win === s.tile + 1) k = 'closed';
    }
    return k;
  };

  function regular(o, sp, uniq) {
    const f = {}, all = [...o.melds, ...sp.sets], win = o.win;
    const ch = all.filter(s => s.type === 'chow'), pu = all.filter(s => s.type !== 'chow');
    winFlags(o, f);
    const mk = o.melds.filter(m => m.type === 'kong' && !m.hidden).length, ck = o.melds.filter(m => m.type === 'kong' && m.hidden).length;
    let cp = sp.sets.filter(s => s.type === 'pung').length + ck;
    // a pung finished by a discard counts as melded unless the tile can sit in a concealed chow
    if (!o.selfDrawn && !sp.sets.some(s => s.type === 'chow' && win >= s.tile && win <= s.tile + 2)
      && sp.sets.some(s => s.type === 'pung' && s.tile === win)) cp--;
    const k = mk + ck;
    if (cp >= 2 && !(cp === 2 && ck === 2 && k === 2)) f['conc' + cp] = 1;   // two concealed kongs already say so
    if (k === 1) f[mk ? 'mkong' : 'ckong'] = 1;
    if (k === 2) f[['mkong2', 'mixkong', 'ckong2'][ck]] = 1;
    if (k > 2) f['kong' + k] = 1;
    if (pu.length === 4 && !f.kong4 && !f.conc4) f.allp = 1;
    pu.forEach(p => { const i = isDragon(p.tile) ? 'drag' : isTH(p.tile) ? 'termp' : null; if (i) f[i] = (f[i] || 0) + 1; });

    const low = ch.map(c => c.tile), pr = sp.pair;
    let special = false;
    if (ch.length === 4 && rank(pr) === 5) {
      const key = low.map(t => suit(t) + ':' + rank(t)).sort().join(), ps = suit(pr);
      const o2 = [0, 1, 2].filter(s => s !== ps);
      if (key === o2.flatMap(s => [s + ':1', s + ':7']).join()) { f.threeterm = 1; special = true; }
      if (key === [1, 1, 7, 7].map(r => ps + ':' + r).join()) { f.pureterm = 1; special = true; }
    }
    if (!special && ch.length > 1) chowFans(low, f);
    if (pu.length > 1) pungFans(pu.map(p => p.tile), f);

    const open = o.melds.filter(m => !m.hidden).length;
    if (!open) f[o.selfDrawn ? 'fullconc' : 'conc'] = 1;
    else if (open === 4 && !o.selfDrawn) f.melded = 1;
    else if (o.selfDrawn) f.self = 1;

    if (ch.length === 4) { if (pr < 27) f.allc = 1; }
    else if (f.drag2) { if (isDragon(pr)) { f.little3d = 1; f.drag2 = 0; } }
    else if (f.big3w && isWind(pr)) { f.little4w = 1; f.big3w = 0; }

    const parts = [...all, { type: 'pair', tile: pr }];
    if (parts.every(s => s.type === 'chow' ? [1, 7].includes(rank(s.tile)) : isTH(s.tile))) f.outside = 1;
    else if (parts.every(s => s.type === 'chow' ? rank(s.tile) >= 3 && rank(s.tile) <= 5 : rank(s.tile) === 5)) f.all5 = 1;
    else if (parts.every(s => s.type !== 'chow' && s.tile < 27 && rank(s.tile) % 2 === 0)) f.evenp = 1;

    suitFans(o.uniq, f); traitFans(o.uniq, f);
    if (!f.quad) f.hog = o.all.filter(n => n === 4).length - k;
    if (uniq && !f.melded && !f.kong4) { const w = waitFan(sp.sets, pr, win); if (w) f[w] = 1; }
    exclude(f);
    if (!f.big4w) pu.forEach(p => { if (isWind(p.tile)) windFans(p.tile, o, f); });
    if (!Object.values(f).some(n => n > 0)) f.chicken = 1;
    return { f, parts, open: o.melds.length };
  }

  function knitted(o) {
    if (o.melds.length > 1) return null;
    const seq = KNITTED.find(s => s.every(t => o.c[t]));
    if (!seq) return null;
    const c = o.c.slice(); seq.forEach(t => c[t]--);
    const sp = splits(c, 1 - o.melds.length)[0];
    if (!sp) return null;
    const f = { knit: 1 }, s = o.melds[0] || sp.sets[0], pr = sp.pair, win = o.win;
    if (s.type === 'chow') { if (pr < 27) f.allc = 1; if (o.all[pr] === 4) f.hog = 1; }
    else if (isHonor(s.tile)) {
      if (isWind(s.tile)) { f.termp = 1; windFans(s.tile, o, f); if (isDragon(pr)) f.types = 1; }
      else { f.drag = 1; if (isWind(pr)) f.types = 1; }
    } else {
      if (isTerm(s.tile)) f.termp = 1;
      if (pr < 27) f.nohon = 1;
      if (s.type !== 'kong' && o.all[s.tile] === 4) f.hog = 1;
    }
    winFlags(o, f);
    if (s.type === 'kong') f[s.hidden ? 'ckong' : 'mkong'] = 1;
    if (!o.melds.length || s.hidden) { if (o.selfDrawn) { f.fullconc = 1; f.self = 0; } else f.conc = 1; }
    if (o.melds.length) { if (pr === win) f.single = 1; }
    else if (c[win]) {
      c[win]--;
      if (waitsOf(c, 1).length === 1) { const w = waitFan(sp.sets, pr, win); if (w) f[w] = 1; }
    }
    exclude(f);
    return { f, parts: [...o.melds, { type: 'knitted', tiles: seq }, ...sp.sets, { type: 'pair', tile: pr }], open: o.melds.length };
  }

  function special(o) {
    if (o.melds.length) return null;
    const c = o.c, f = {}, win = o.win, u = o.uniq, flat = { type: 'flat', tiles: o.hand.slice().sort((a, b) => a - b) };
    if (isPairs(c)) {
      const parts = []; c.forEach((n, t) => { for (let i = 0; i < n; i += 2) parts.push({ type: 'pair', tile: t }); });
      if (u.length === 7 && u[6] < 27 && suit(u[0]) === suit(u[6]) && step(u, 1)) {
        f.shift7 = 1; if (rank(u[0]) === 2) f.simple = 1; winFlags(o, f);
      } else {
        f.pairs7 = 1; suitFans(u, f); traitFans(u, f); f.hog = c.filter(n => n === 4).length; winFlags(o, f); exclude(f);
      }
      return { f, parts, open: 0 };
    }
    if (u.length === 14) {
      const num = u.filter(t => t < 27);
      if (KNITTED.some(s => num.every(t => s.includes(t)))) {
        if (num.length === 7) f.greater = 1; else { f.lesser = 1; if (num.length === 9) f.knit = 1; }
        winFlags(o, f); return { f, parts: [flat], open: 0 };
      }
    }
    if (u.length === 13 && u.every((t, i) => t === ORPHANS[i])) { f.orphans = 1; winFlags(o, f); return { f, parts: [flat], open: 0 }; }
    const kn = knitted(o); if (kn) return kn;
    if (win < 27 && suit(u[0]) === suit(u[u.length - 1])) {
      const base = c.slice(suit(win) * 9, suit(win) * 9 + 9); base[win % 9]--;
      if (base.join('') === '311111113') {
        const r = rank(win); f.gates = 1;
        if (r === 1 || r === 9) f.pstr = f.hog = 1;
        else if (r === 5 || r === 2 || r === 8) { f.conc2 = f.termp = 1; if (r !== 5) f.short = 1; }
        else f.short = 1;
        winFlags(o, f); return { f, parts: [flat], open: 0 };
      }
    }
    return null;
  }

  const totalOf = f => LIST.reduce((s, k) => s + Math.max(0, f[k] || 0) * FANS[k].v, 0);

  function check(q) {
    const melds = q.melds || [], hand = q.hand, all = counts(hand);
    melds.forEach(m => { if (m.type === 'chow') { all[m.tile]++; all[m.tile + 1]++; all[m.tile + 2]++; } else all[m.tile] += m.type === 'kong' ? 4 : 3; });
    return { all, size: hand.length + melds.length * 3, over: all.findIndex(n => n > 4) };
  }

  function score(q) {
    const melds = (q.melds || []).map(m => ({ ...m, hidden: m.type === 'kong' && !!m.hidden, claimed: true }));
    const { all, size, over } = check(q);
    if (size !== 14) return { error: 'count', size };
    if (over >= 0) return { error: 'over', tile: over };
    if (!q.hand.includes(q.win)) return { error: 'win' };
    const c = counts(q.hand), win = q.win, fixed = all[win] - c[win];
    const o = { ...q, melds, all, c, seat: q.seat || 0, prevalent: q.prevalent || 0, flowers: q.flowers || 0,
      uniq: all.map((n, t) => n ? t : -1).filter(t => t >= 0) };
    // situational flags that the tiles themselves rule out (or force)
    if (c[win] !== 1) o.lastTile = false;
    if (fixed === 3) o.lastTile = true;
    if (o.kong) o.kong = o.selfDrawn ? melds.some(m => m.type === 'kong') : fixed === 0 && c[win] === 1;

    let best = melds.length ? knitted(o) : special(o);
    if (!best || best.f.pairs7) {
      const need = 4 - melds.length, sp = splits(c, need);
      if (sp.length) {
        const d = c.slice(); d[win]--;
        const uniq = waitsOf(d, need).length === 1;
        for (const s of sp) {
          const r = regular(o, s, uniq);
          const a = totalOf(r.f), b = best ? totalOf(best.f) : -1;
          if (a > b || (a === b && (r.f.ptc || r.f.tpung || best.f.pairs7))) best = r;
        }
      }
    }
    if (!best) return { error: 'notwin' };
    const base = totalOf(best.f), f = best.f;
    if (o.flowers) f.flower = o.flowers;
    const fans = LIST.filter(k => f[k] > 0).map(k => ({ ...FANS[k], n: f[k] }));
    return { total: base + o.flowers, base, fans, parts: best.parts, canWin: base >= 8 };
  }

  // 13 tiles: every winning tile with its score
  function waits(q) {
    const out = [], { all } = check(q);
    for (let t = 0; t < N; t++) if (all[t] < 4) {
      const r = score({ ...q, hand: [...q.hand, t], win: t });
      if (!r.error) out.push({ tile: t, left: 4 - all[t], ...r });
    }
    return out;
  }
  const api = { score, waits, check, FANS, LIST };
  if (typeof module !== 'undefined') module.exports = api; else root.Mahjong = api;
})(typeof self !== 'undefined' ? self : this);
