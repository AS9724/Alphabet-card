// ゲームのルール全部。画面のことは知らない。state を1日ずつ進める。
// 流れ: 政策の刺さり → 入りたい人 → 党員 → 寄付と票
const RULES = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);
  const PREFS = D.BLOCKS.flatMap(b => b.prefs), BLOCK = Object.fromEntries(D.BLOCKS.flatMap(b => b.prefs.map(p => [p, b])));
  const PIECES = Object.values(D.PARTS).flat(), piece = id => PIECES.find(p => p.id === id);
  const land = p => D.LAND[p] || 1;

  function rnd(s) { // 種を state に持つ乱数
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const noise = s => (rnd(s) + rnd(s) + rnd(s) - 1.5) * 2;
  const pick = (s, a) => a[Math.floor(rnd(s) * a.length)];

  function newGame({ party = '新政党', home = '東京', seed = Date.now() | 0 } = {}) {
    const s = {
      v: 1, party, home, seed, day: 0, money: D.START,
      offices: {},                 // 県名 → { lv, members, staff, sign, open, now, last }
      stock: [], menu: [null, null, null, null], nextId: 1,
      dev: null,                   // 開発中の政策 { parts, name, left, replace }
      people: [],                  // 応募してきた人
      recipes: [], taste: {}, trend: null,
      seats: { player: 1, grand: 255, union: 118, logic: 57, edge: 34 },
      ruling: false, best: 0, peak: 0, first: false, elections: 0,
      vote: D.FIRST_ELECTION, called: false, // 投票日と、解散が発表されたか
      month: {}, lastMonth: null, sold: {}, soldLast: {}, hist: [], broke: 0, over: false, goal: 0,
    };
    for (const p of PREFS) {
      s.taste[p] = {};
      for (const t in D.TOPICS) s.taste[p][t] = Math.max(2, D.TASTE[BLOCK[p].id][t] + Math.round(noise(s) * 4));
    }
    recruit(s);
    s.offices[home] = blank(s);
    return s;
  }
  const blank = s => ({ lv: 0, members: 60, staff: [], sign: null, open: s.day, now: {}, last: null });

  // ---- 人 ----
  function recruit(s) { // 毎月、応募者が入れかわる
    s.people = Array.from({ length: 4 }, () => {
      const job = pick(s, Object.keys(D.JOBS)), r = rnd(s), star = r < 0.4 ? 1 : r < 0.75 ? 2 : r < 0.94 ? 3 : 4;
      return { id: s.nextId++, name: pick(s, D.NAMES), job, star, look: Math.floor(rnd(s) * 1000), days: 0 };
    });
  }
  const skill = (o, job) => o.staff.filter(x => x.job === job).reduce((n, x) => n + x.star, 0) * D.JOBS[job].per;

  // ---- 政策 ----
  const recipesIn = parts => D.RECIPES.filter(c => c.pair.every(id => parts.includes(id)));
  const autoName = ([who, what, how]) => piece(how).short + piece(who).short + piece(what).short;
  const price = parts => 100 + parts.reduce((n, id) => n + (piece(id).cost || 0), 0);
  const partPoints = parts => Object.fromEntries(Object.keys(D.TOPICS).map(t => [t, parts.reduce((n, id) => n + (piece(id).points[t] || 0), 0)]));
  const item = (s, id) => s.stock.find(m => m.id === id) || null;
  const total = s => sum(Object.values(s.offices).map(o => o.members));
  const slots = s => D.SLOTS.filter(x => s.peak >= x[0]).pop()[1];
  const menu = s => s.menu.slice(0, slots(s)).map(id => (id ? item(s, id) : null));
  // 人気は並べている日数で決まる
  const buzz = m => (m.days < D.FRESH_UP ? 0.6 + 0.55 * m.days / D.FRESH_UP : Math.max(D.FRESH_MIN, 1.15 - Math.max(0, m.days - D.FRESH_KEEP) * D.FRESH_DOWN));
  function setsIn(list) { // 前から2つずつが1セット
    const out = [];
    for (let i = 0; i + 1 < list.length; i += 2) {
      const [a, b] = [list[i], list[i + 1]];
      if (!a || !b) continue;
      const same = k => a.parts[k] === b.parts[k];
      let name = 'ふつうのセット', bonus = 0;
      if (same(0) && same(1)) { name = '中身が同じセット'; bonus = -3; }
      else if (same(0)) { name = `${piece(a.parts[0]).name}まるごとセット`; bonus = 3; }
      else if (same(1)) { name = `${piece(a.parts[1]).name}づくしセット`; bonus = 2; }
      if (same(2)) { name = '財源かぶりセット'; bonus -= 3; }
      out.push({ at: i, name, bonus });
    }
    return out;
  }
  function taste(s, p) {
    const w = { ...s.taste[p] };
    if (s.trend) w[s.trend.topic] += D.TREND;
    const all = sum(w);
    for (const t in w) w[t] = w[t] / all * 100;
    return w;
  }
  const extra = m => sum(recipesIn(m.parts).map(c => c.bonus)) / 6;
  // 政策1つが、その県でどれだけ刺さるか
  function fitOne(s, p, m, w = taste(s, p)) {
    const q = partPoints(m.parts);
    let v = extra(m);
    for (const t in q) v += w[t] / 100 * q[t];
    return v * buzz(m);
  }
  // 棚の全部 + その支部の看板政策（もう1回ぶん効く）+ セット。同じ関心は積むほど効きが鈍る
  function fit(s, p, list = menu(s), sign = s.offices[p] && s.offices[p].sign) {
    const w = taste(s, p), pts = {}, all = [...list];
    if (sign) all.push(item(s, sign));
    let v = sum(setsIn(list).map(x => x.bonus)) / 6;
    for (const m of all) if (m) { v += extra(m) * buzz(m); const q = partPoints(m.parts); for (const t in q) pts[t] = (pts[t] || 0) + q[t] * buzz(m); }
    for (const t in pts) v += w[t] / 100 * (pts[t] > 4 ? 4 + (pts[t] - 4) * 0.5 : pts[t]);
    return v;
  }
  const bestSign = (s, p) => { const l = s.stock.map(m => [m.id, fitOne(s, p, m)]).sort((a, b) => b[1] - a[1])[0]; return l ? l[0] : null; };

  // ---- 支部 ----
  const crowd = p => D.SMD[p] * D.VOTERS;
  // 支持の割合（%）がどこまで伸びるか
  function demand(s, p, o = s.offices[p]) {
    const f = Math.max(0, fit(s, p)), v = 0.5 + f * D.DEMAND + (o ? skill(o, 'talk') : 0) * Math.min(1, f); // 売る政策がないと、演説しても集まらない
    return clamp(v * (o && !o.staff.length ? D.EMPTY : 1), 0, 65);
  }
  const goalMembers = (s, p, o = s.offices[p]) => Math.min(D.LEVELS[o.lv].cap, demand(s, p, o) / 100 * crowd(p));
  function money(s, p, o = s.offices[p]) { // 1か月あたりの収支
    return {
      '寄付': o.members * D.GIVE * (1 + skill(o, 'fund') / 100),
      '家賃': -D.LEVELS[o.lv].rent * land(p),
      '給料': -o.staff.reduce((n, x) => n + D.SALARY[x.star], 0),
    };
  }
  // 出す前の見込み。人を1人置いて、党員が育ちきった時の月の収支
  function estimate(s, p) {
    const o = { ...blank(s), staff: [{ job: 'talk', star: 1 }], sign: bestSign(s, p) };
    const f = fit(s, p, menu(s), o.sign), d = clamp(0.5 + Math.max(0, f) * D.DEMAND + D.JOBS.talk.per * clamp(f, 0, 1), 0, 65);
    o.members = Math.min(D.LEVELS[0].cap, d / 100 * crowd(p));
    return { members: Math.round(o.members), want: d / 100 * crowd(p), full: d / 100 * crowd(p) > D.LEVELS[0].cap, profit: sum(money(s, p, o)) };
  }
  const support = (s, p) => (s.offices[p] ? s.offices[p].members / crowd(p) * 100 : 0);

  // ---- できること。戻り値は「できない理由」、できたら null ----
  const cost = {
    open: p => D.LEVELS[0].cost * land(p),
    grow: (s, p) => { const l = D.LEVELS[s.offices[p].lv + 1]; return l ? l.cost * land(p) : 0; },
  };
  const pay = (s, n) => { if (s.money < n) return '資金が足りない'; s.money -= n; note(s, '投資', -n); return null; };
  const note = (s, k, v) => { s.month[k] = (s.month[k] || 0) + v; };
  function open(s, p) {
    if (s.offices[p]) return 'もう支部がある';
    const why = pay(s, cost.open(p)); if (why) return why;
    s.offices[p] = { ...blank(s), sign: bestSign(s, p) };
    return null;
  }
  function grow(s, p) {
    const o = s.offices[p];
    if (!o || !D.LEVELS[o.lv + 1]) return 'これ以上大きくできない';
    const why = pay(s, cost.grow(s, p)); if (why) return why;
    o.lv++; return null;
  }
  function close(s, p) { if (Object.keys(s.offices).length < 2) return '最後の支部は閉められない'; delete s.offices[p]; return null; }
  function hire(s, p, id) {
    const o = s.offices[p], x = s.people.find(q => q.id === id);
    if (!o || !x) return 'その人はもういない';
    if (o.staff.length >= D.LEVELS[o.lv].desks) return '席が足りない';
    s.people = s.people.filter(q => q !== x); o.staff.push(x); return null;
  }
  function fire(s, p, id) { const o = s.offices[p]; if (o) o.staff = o.staff.filter(x => x.id !== id); }
  function make(s, { parts, name, replace }, dry) {
    if (s.dev) return '開発中の政策がある';
    if (parts.length !== 3 || !['who', 'what', 'how'].every((k, i) => D.PARTS[k].some(p => p.id === parts[i]))) return '材料を3つ選ぶ';
    if (!replace && s.stock.length >= D.STOCK) return `政策は${D.STOCK}個まで`;
    if (s.stock.some(m => m.id !== replace && m.parts.join() === parts.join())) return '同じ政策がもうある';
    if (dry) return s.money < price(parts) ? '資金が足りない' : null;
    const why = pay(s, price(parts)); if (why) return why;
    s.dev = { parts: [...parts], name: (name || '').trim().slice(0, 20) || autoName(parts), left: D.DEV_DAYS, replace: replace || null };
    return null;
  }
  function release(s) { // 開発が終わった
    const v = s.dev, m = { id: s.nextId++, parts: v.parts, name: v.name, days: 0 }, old = v.replace && item(s, v.replace) ? v.replace : null;
    s.dev = null;
    const at = old ? s.menu.indexOf(old) : s.menu.slice(0, slots(s)).findIndex(id => !id);
    s.stock.push(m);
    if (old) s.stock = s.stock.filter(x => x.id !== old);
    if (at >= 0) s.menu[at] = m.id;
    for (const p in s.offices) { const o = s.offices[p]; if (!o.sign || o.sign === old) o.sign = old ? m.id : bestSign(s, p); }
    const found = recipesIn(m.parts).filter(c => !s.recipes.includes(c.name));
    for (const c of found) s.recipes.push(c.name);
    return { type: 'made', item: m, found, on: at >= 0 };
  }
  function place(s, at, id) {
    if (at < 0 || at >= slots(s) || (id && !item(s, id))) return;
    const from = id ? s.menu.indexOf(id) : -1;
    if (from >= 0) s.menu[from] = s.menu[at];
    s.menu[at] = id;
  }
  function discard(s, id) {
    s.stock = s.stock.filter(m => m.id !== id); s.menu = s.menu.map(x => (x === id ? null : x));
    for (const p in s.offices) if (s.offices[p].sign === id) s.offices[p].sign = bestSign(s, p);
  }

  // ---- 選挙 ----
  function shares(s, p, wind = 0) {
    const b = BLOCK[p], near = b.prefs.reduce((n, q) => n + support(s, q) * D.SMD[q], 0) / b.smd;
    const player = clamp(1 + (s.offices[p] ? support(s, p) : near * 0.4) + wind, 0.5, 75); // 支部のない県には、近くの評判が少し届くだけ
    const w = D.RIVALS.map(r => r.power * b.lean[r.id]), all = sum(w), out = { player };
    D.RIVALS.forEach((r, i) => { out[r.id] = (100 - player) * w[i] / all; });
    return out;
  }
  function dhondt(votes, seats) {
    const won = Object.fromEntries(Object.keys(votes).map(k => [k, 0]));
    for (let i = 0; i < seats; i++) won[Object.keys(votes).sort((a, b) => votes[b] / (won[b] + 1) - votes[a] / (won[a] + 1))[0]]++;
    return won;
  }
  function runElection(s, wind = noise(s) * 0.7) {
    const zero = () => ({ player: 0, grand: 0, union: 0, logic: 0, edge: 0 }), seats = zero();
    const blocks = D.BLOCKS.map(b => {
      const smd = zero(), votes = zero();
      for (const p of b.prefs) {
        const sh = shares(s, p, wind);
        for (const k in sh) votes[k] += sh[k] * D.SMD[p];
        for (let i = 0; i < D.SMD[p]; i++) smd[Object.entries(sh).map(([k, v]) => [k, v + noise(s) * 3]).sort((x, y) => y[1] - x[1])[0][0]]++;
      }
      const pr = dhondt(votes, b.pr);
      for (const k in seats) seats[k] += smd[k] + pr[k];
      return { id: b.id, smd, pr };
    });
    return { blocks, seats, wind };
  }
  function forecast(s, runs = 4) {
    const c = { ...s, seed: 4242 }; let n = 0;
    for (let i = 0; i < runs; i++) n += runElection(c, 0).seats.player;
    return Math.round(n / runs);
  }
  function hold(s) {
    const before = s.seats.player, r = runElection(s), n = r.seats.player, was = s.ruling;
    s.seats = r.seats; s.elections++; s.called = false;
    s.best = Math.max(s.best, n); s.ruling = n >= D.MAJORITY;
    if (D.RIVALS.every(x => r.seats[x.id] < n)) s.first = true;
    s.vote = s.day + D.ELECTION_GAP[0] + Math.floor(rnd(s) * (D.ELECTION_GAP[1] - D.ELECTION_GAP[0]));
    return { type: 'election', ...r, before, was };
  }

  // ---- 1日進める。画面に知らせる出来事を返す ----
  function tick(s) {
    if (s.over) return [];
    const out = [];
    s.day++;
    for (const p in s.offices) {
      const o = s.offices[p], goal = goalMembers(s, p, o), up = goal > o.members;
      o.members += (goal - o.members) * D.SPEED * (up ? 1 + skill(o, 'walk') / 100 : 1);
      const m = money(s, p, o);
      for (const k in m) { s.money += m[k] / 30; o.now[k] = (o.now[k] || 0) + m[k] / 30; note(s, k, m[k] / 30); }
      // 寄付がどの政策のおかげかを、刺さり具合で分ける
      const w = taste(s, p), parts = [...menu(s), item(s, o.sign)].filter(Boolean).map(x => [x.id, Math.max(0.01, fitOne(s, p, x, w))]), all = sum(parts.map(x => x[1]));
      for (const [id, v] of parts) s.sold[id] = (s.sold[id] || 0) + m['寄付'] / 30 * v / all;
      for (const x of o.staff) if (++x.days % D.GROW_DAYS === 0 && x.star < 5) { x.star++; out.push({ type: 'star', who: x, at: p }); }
    }
    const pay2 = s.seats.player * D.SEAT_PAY / 30 + sum(menu(s).filter(Boolean).flatMap(m => m.parts.map(id => piece(id).monthly || 0))) / 30;
    s.money += pay2; note(s, '交付金など', pay2);
    for (const m of menu(s)) if (m) m.days++;
    const before = slots(s); s.peak = Math.max(s.peak, total(s));
    if (slots(s) > before) out.push({ type: 'slot', n: slots(s) });

    if (s.dev && --s.dev.left <= 0) out.push(release(s));
    if (s.trend && --s.trend.left <= 0) s.trend = null;
    if (!s.trend && s.day > 60 && rnd(s) < 0.006) { s.trend = { topic: pick(s, Object.keys(D.TOPICS)), left: D.TREND_DAYS }; out.push({ type: 'trend', topic: s.trend.topic }); }
    if (s.day > 45 && rnd(s) < 0.014) {
      const e = pick(s, D.NEWS), income = Math.max(100, total(s) * D.GIVE), n = e.money ? Math.round(income * e.money) : 0;
      s.money += n; if (n) note(s, 'できごと', n);
      if (e.members) for (const o of Object.values(s.offices)) o.members *= 1 + e.members;
      out.push({ type: 'news', text: e.text, money: n, members: e.members || 0 });
    }

    if (!s.called && s.day >= s.vote - D.NOTICE) { s.called = true; out.push({ type: 'called' }); }
    if (s.day >= s.vote) out.push(hold(s));

    if (s.day % 30 === 0) {
      const last = s.lastMonth;
      s.lastMonth = s.month; s.month = {}; s.soldLast = s.sold; s.sold = {};
      for (const o of Object.values(s.offices)) { o.last = o.now; o.now = {}; }
      s.hist.push([Math.round(s.money), Math.round(total(s)), forecast(s)]);
      if (s.hist.length > 240) s.hist.shift();
      recruit(s);
      out.push({ type: 'month', profit: sum(s.lastMonth) - (s.lastMonth['投資'] || 0), last });
    }
    s.broke = s.money < 0 ? s.broke + 1 : 0;
    if (s.broke === 1) out.push({ type: 'red' });
    if (s.broke >= D.BROKE_DAYS) { s.over = true; out.push({ type: 'over' }); }
    while (D.GOALS[s.goal] && D.GOALS[s.goal].done(s)) { out.push({ type: 'goal', text: D.GOALS[s.goal].text }); s.goal++; }
    return out;
  }

  return { newGame, tick, open, grow, close, hire, fire, make, place, discard, cost, estimate, demand, goalMembers, money, support, crowd, fit, fitOne, bestSign,
    taste, buzz, setsIn, recipesIn, partPoints, price, autoName, piece, item, menu, slots, total, forecast, shares, dhondt, runElection, skill, PREFS, BLOCK, land, sum };
})();
if (typeof module !== 'undefined') module.exports = RULES;
