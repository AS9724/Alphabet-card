// あと少しで届く物。いま動いている物の中から、いちばん早く届きそうな1つを選ぶ。s を読むだけで、結果には影響しない。乱数は使わない
// s.soon = { h:{物の名前:[直近4か月の値]}, cur:{key,goal,...}, was 直前に届いた物の種類, m }
const SOON = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), D = typeof DRIVE !== 'undefined' ? DRIVE : require('./drive.js'), N = typeof NEAR !== 'undefined' ? NEAR : require('./near.js'), M = typeof MISSION !== 'undefined' ? MISSION : require('./mission.js'), P = typeof PILOT !== 'undefined' ? PILOT : require('./pilot.js');
  const LADDER = [1, 1.5, 2, 3, 5, 7], sum = l => l.reduce((x, y) => x + y, 0), comma = v => Math.ceil(v).toLocaleString();
  function rung(v) { let lo = 0; for (let k = 0; k < 9; k++) for (const n of LADDER) { const x = n * 10 ** k; if (x > v) return [lo, x]; lo = x; } return [lo, lo * 2]; }
  const box = s => s.soon = s.soon || { h: {}, cur: null, was: '', m: -1 };
  const wan = v => (v >= 1 ? `${+(Math.ceil(v * 10) / 10).toFixed(1)}万` : comma(Math.ceil(v * 100) * 100));
  // 続けて数えている量
  const COUNT = [
    ['member', s => sum(s.p.map(p => p.me.m)), 10, v => `党員${v.toLocaleString()}人`, d => `${comma(d)}人`, 'hq'], ['helper', s => s.drive?.help || 0, 10, v => `手伝う人${v.toLocaleString()}人`, d => `${comma(d)}人`, 'drive'],
    ['aware', s => s.aware * 100, 0, v => `党の知名度${v}%`, d => `${(Math.ceil(d * 10) / 10).toFixed(1)}%`, 'studio', 5], ['trust', s => s.trust * 100, 0, v => `政策への信頼${v}%`, d => `${(Math.ceil(d * 10) / 10).toFixed(1)}%`, 'react', 5],
  ];
  const slope = l => (l && l.length > 1 ? (l[l.length - 1] - l[0]) / (l.length - 1) : 0);
  // いま追いかけられる物。eta=届くまでの月の見当, rate=進み具合 0〜1
  function list(s) {
    const b = box(s), out = [], add = (key, kind, name, left, rate, eta, go, fin, goal = null) => { if (eta === null || (eta > 0 && eta <= 16)) out.push({ key, kind, name, left, rate: Math.max(0.03, Math.min(0.99, rate)), eta, go, fin, goal }); };
    const month = (key, name, from, end, go, fin) => { const n = end - s.m; if (n > 0) add(`t:${key}:${end}`, 'time', name, `${n}か月`, (s.m - from) / Math.max(1, end - from), n, go, fin); };
    if (s.drive?.aide?.till) month('aide', '秘書の研修が終わる', s.drive.aide.till - 3, s.drive.aide.till, 'aide', '秘書の研修が終わりました'); if (s.star?.hunt) month('hunt', '候補者の応募がそろう', s.star.hunt - 1, s.star.hunt, 'star', '候補者の応募がそろいました');
    for (const x of s.bets || []) month(x.id, `${R.BETS[x.id].name}の結果`, x.from, x.end, 'plan', `${R.BETS[x.id].name}の結果が出ました`); for (const x of s.pilots?.run || []) month(`p${x.a}`, `${R.PREFS[x.a].name}の取り組みの結果`, x.end - P.TIME, x.end, `pref:${x.a}`, `${R.PREFS[x.a].name}の取り組みの結果が出ました`);
    if (s.vote - s.m <= 4 && s.lastVote >= -11) month('vote', '総選挙', s.vote - 6, s.vote, 'cal', '');
    for (const [key, get, min, name, left, go, stepBy] of COUNT) { const v = get(s), [lo, hi] = stepBy ? [Math.floor(v / stepBy + 1e-9) * stepBy, (Math.floor(v / stepBy + 1e-9) + 1) * stepBy] : rung(v), k = slope(b.h[key]); if (v < min || hi > 1e8 || (stepBy && hi > 100)) continue; add(key, key, name(hi), left(hi - v), (v - lo) / (hi - lo), k > 0 ? (hi - v) / k : null, go, `${name(hi)}になりました`, hi); }
    const d = s.drive; if (d) { for (const k in d.use) { const lv = D.lv(s, k), need = D.STEP[lv]; if (!need || !(d.plan?.type === k || (d.last?.name?.endsWith(D.TYPE[k].name) && s.m - d.last.m <= 2))) continue; const n = need - d.use[k]; add(`use:${k}`, 'use', `${D.TYPE[k].name}の成果が上がる`, `${n}回`, (d.use[k] - D.STEP[lv - 1]) / (need - D.STEP[lv - 1]), n * 1.3, 'drive', `${D.TYPE[k].name}に慣れ、成果が上がりました`, need); }
      let top = null; for (const id in d.hist) { const l = d.hist[id], v = l[l.length - 1] || 0, k = slope(l.slice(-4)); if (v > 0.5 && k > 0 && (!top || v > top.v)) top = { id, v, k }; } if (top) { const [lo, hi] = rung(top.v); add(`fan:${top.id}`, 'fan', `「${D.plank(top.id).name}」に共感${hi}万人`, `${wan(hi - top.v)}人`, (top.v - lo) / (hi - lo), (hi - top.v) / top.k, 'react', `共感した人が${hi}万人になりました`, hi); } }
    const g = s.aim; if (g?.h?.length) { const v = g.h[g.h.length - 1], k = -slope(g.h.slice(-4)); if (v > 0) add(`aim:${N.place(g)}`, 'aim', `${N.place(g)}で逆転`, `${v >= 10000 ? `${(v / 10000).toFixed(1)}万` : comma(Math.max(1, Math.ceil(v / 100)) * 100)}票`, 1 - v / Math.max(...g.h.map(Math.abs), g.gap, 1), k > 0 ? v / k : null, 'drive', `${N.place(g)}で見込みが逆転しました`, 0); }
    for (const r of M.view(s)) { const x = r.next; if (!x || x.goal <= 1 || ['g1', 'g2', 'p3'].includes(x.id)) continue; const n = x.goal - x.v; if (x.rate < 0.6 && n > 2) continue; const k = slope(b.h[x.id]); add(`m:${x.id}`, 'mission', x.name, `${n < 1 || x.id === 'n2' || x.id === 'n5' ? n.toFixed(1) : Math.ceil(n)}${x.unit || 'つ'}`, x.rate, k > 0 ? n / k : n * 3, 'mission', `「${x.name}」を達成しました`, x.goal); }
    return out;
  }
  // 選ぶ。いちばん早く届く物。追いかけている物は、よほど早い物が出るまで替えない。続けて同じ種類にはしない
  function pick(s, L = list(s)) { const b = box(s), score = x => (x.eta === null ? 30 - x.rate * 6 : x.eta) + (x.kind === b.was ? 2.5 : 0) - (x.kind === 'aim' ? 1.5 : 0), L2 = [...L].sort((x, y) => score(x) - score(y)), cur = L.find(x => x.key === b.cur?.key), top = L2[0] || null; return cur && top && score(cur) - score(top) < 3 && cur.eta !== null ? cur : top; }
  const value = (s, c) => { const [k, id] = c.key.split(':'), q = COUNT.find(x => x[0] === k); return q ? q[1](s) : k === 'use' ? s.drive?.use[id] || 0 : k === 'fan' ? (l => (l ? l[l.length - 1] : 0))(s.drive?.hist[id]) : k === 'm' ? (M.ALL.find(x => x.id === id)?.now(s) ?? 0) : 0; };
  const reached = (s, c) => (c.kind === 'time' ? s.m >= +c.key.split(':')[2] : c.kind === 'aim' ? (g => !!g && `aim:${N.place(g)}` === c.key && g.h[g.h.length - 1] <= 0)(s.aim) : c.goal !== null && value(s, c) >= c.goal);
  // 毎月。届いていれば、その物を返す
  function tick(s) { const b = box(s), c = b.cur; let hit = null; if (c && reached(s, c)) { hit = c.fin ? { type: 'soon:hit', text: c.fin } : null; b.was = c.kind; b.cur = null; } for (const [k, get] of COUNT) { const l = b.h[k] = b.h[k] || []; l.push(+get(s).toFixed(3)); if (l.length > 4) l.shift(); } for (const x of M.ALL) if (x.goal > 1) { const l = b.h[x.id] = b.h[x.id] || []; l.push(+x.now(s).toFixed(3)); if (l.length > 4) l.shift(); } b.m = s.m; now(s); return hit ? [hit] : []; }
  function now(s) { const x = pick(s); box(s).cur = x && { key: x.key, kind: x.kind, goal: x.goal, fin: x.fin }; return x; }
  return { list, pick, tick, now, rung };
})();
if (typeof module !== 'undefined') module.exports = SOON;
