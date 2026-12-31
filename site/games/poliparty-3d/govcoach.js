// 与党の「次の手」。いまできる国の経営の手を、写しの上で1つずつ試して比べる。s は変えない
// 党の側（支部・資金）はどの手でも同じなので進めず、国と政権だけを4年先まで進める（1手 約0.1秒）
(function (root) {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), V = typeof GOV !== 'undefined' ? GOV : require('./gov.js'), copy = s => JSON.parse(JSON.stringify(s)), TRY = 3, FAR = 48;
  const ways = ['full', 'talk0', 'talk1', 'talk2'], share = (l, w) => 0.5 + 0.5 * V.shareOf(l, w);
  // 法律は、通しやすさと残る中身のつり合いで進め方を選ぶ。急ぐ採決はすすめない
  function route(s, id) { const l = V.bill(s, id); return ways.filter(w => !V.lawWhy(s, id, w)).map(w => ({ w, o: V.odds(s, id, w) })).filter(x => x.o.pass && x.o.pr > 0.5).sort((a, b) => b.o.pr * share(l, b.w) - a.o.pr * share(l, a.w))[0] || null; }
  // 可決した場合の先を見る。否決の見込みは p で別に示す
  const passed = (id, w) => t => { for (let i = 0; i < 24; i++) { const u = copy(t); u.seed = Math.imul(t.seed | 0 || 1, 48271 + i * 2) + i * 7919 | 0; const r = V.law(u, id, w); if (typeof r === 'string') return null; if (r.pass) return u; } return null; };
  const done = f => t => (typeof f(t) === 'string' ? null : t);
  function choices(s) {
    const v = s.gov, n = s.nation, L = []; if (!v) return L;
    const split = v.due !== null && v.spare && !v.spare.done && !v.first && v.spare.free >= 0.1;
    if (split) for (const k in V.USE) { if (!V.useWhy(s, k)) L.push({ id: 'spare:' + k, to: 'spare', arg: k, name: `税収の伸びを${V.USE[k][0].replace(/へ$|を減らす$/, '')}${k === 'debt' ? 'の返済' : ''}に回す`, go: done(t => V.use(t, { [k]: v.spare.free })) }); }
    else if (v.due !== null) for (const k of ['grow', 'give', 'save']) L.push({ id: 'budget:' + k, to: 'budget', arg: k, name: `予算を「${V.TYPES[k][0]}」で組む`, go: t => { const r = V.budget(t, V.preset(t, k)); return typeof r === 'string' ? null : t; }, sad: t => t.gov.last?.sad });
    const laws = V.LAWS.filter(l => !n.laws[l.id] && !l.ken && !V.vowOf(s, l.id).hurt).map(l => ({ l, r: route(s, l.id), vow: !!V.vowOf(s, l.id).keep })).filter(x => x.r);
    for (const { l, r, vow } of laws) L.push({ id: 'law:' + l.id, to: 'diet', arg: l.id, way: r.w, vow, p: r.o.pr, name: `「${l.name}」を国会に出す`, bad: `困る人　${l.sad}`, go: passed(l.id, r.w) });
    for (const [k, d, w] of [['cons', 1, '上げる'], ['cons', -1, '下げる'], ['corp', 2, '上げる'], ['corp', -2, '下げる']]) { const T = V.TAX[k], x = n.tax[k] + d; if (x < T.min || x > T.max) continue; const id = { tax: { ...n.tax, [k]: x } }, r = route(s, id); if (r) L.push({ id: `tax:${k}${d}`, to: 'diet', arg: id, way: r.w, p: r.o.pr, name: `${T.name}を${x}%に${w}`, bad: `困る人　${d > 0 ? T.down : T.up}`, go: passed(id, r.w) }); }
    { let top = null; V.LOCAL.forEach((q, a) => q.forEach(k => { if (V.planWhy(s, a, k)) return; const p = V.reason(s, a, k).p, w = p * V.KIND[k].gain / V.KIND[k].cost; if (!top || w > top.w) top = { a, k, p, w }; })); if (top) L.push({ id: `plan:${top.a}:${top.k}`, to: 'plan', arg: [top.k, top.a], p: top.p, name: `${V.PREF[top.a].name}で${V.KIND[top.k].name}の計画を始める`, bad: `完成まで約${V.KIND[top.k].years}年`, go: done(t => V.plan(t, top.a, top.k)) }); }
    { const l = Object.keys(V.VISITS).filter(k => !V.visitWhy(s, k)).map(k => V.visitPlan(s, k)).sort((a, b) => b.up - a.up)[0]; if (l) L.push({ id: 'visit:' + l.id, to: 'visit', name: `${l.who}と首脳会談を開く`, bad: `代わりに、${l.give}`, up: l.up, go: done(t => V.visit(t, l.id)) }); }
    return L;
  }
  // 種を変えた3通りの平均。本当の運は使わない
  function* ahead(s0, s) {
    const a = { app: 0, seats: 0, gdp: 0, debt: 0 }, near = Math.max(1, Math.min(12, s.vote - s.m)), when = Math.max(6, Math.min(FAR, s.vote - s.m - 1));
    for (let i = 0; i < TRY; i++) {
      const t = copy(s0); t.seed = Math.imul((s.salt | 0) ^ 0x5bd1e995, 31 + i * 7919 + s.m * 13) | 0; t.vote = t.m + FAR + 9; let sum = 0;
      for (let k = 1; k <= FAR && t.gov; k++) { t.m++; V.tick(t); if (t.side) V.side(t, 'fix'); if (t.gov?.crisis) { const p = [0, 1, 2].map(j => V.ready(t, j).p); V.crisis(t, p.indexOf(Math.max(...p))); } if (k <= near) sum += t.gov ? t.gov.approve : 0; if (k === when) a.seats += R.count(t).seats / TRY; if (k % 8 === 0) yield; }
      a.app += sum / near / TRY; a.gdp += t.nation.gdp / TRY; a.debt += t.nation.debt / TRY;
    }
    return a;
  }
  // 決まり：意見の分かれる法律と増税・減税は、自分の公約にある時だけ「次の手」に出す。ゲームの側から勧めない
  function* think(s) {
    const base = yield* ahead(copy(s), s), out = [];
    for (const { go, sad, ...x } of choices(s)) { let t = null; try { t = go(copy(s)); } catch { t = null; } if (!t) continue; const a = yield* ahead(t, s), d = {}; for (const k in a) d[k] = a[k] - base[k]; d.load = (a.debt / a.gdp - base.debt / base.gdp) * 100; out.push({ ...x, p: x.p ?? null, bad: sad?.(t) ? `困る人　${sad(t)}` : x.bad || '', d }); }
    // 順位は付けず、伸びる物のちがう手を並べる：支持、経済規模、借金。通る見込みの分だけ割り引いて比べる
    const top = [], sure = x => x.p ?? 1, laws = () => top.filter(x => x.to === 'diet').length, SEE = { vote: x => x.d.app * sure(x), grow: x => x.d.gdp * sure(x), sound: x => -x.d.debt * sure(x) }, MIN = { vote: 0.5, grow: 1, sound: 0.5 };
    const add = way => { const f = SEE[way], x = out.filter(x => !top.includes(x) && f(x) >= MIN[way] && (x.to !== 'diet' || x.vow || V.LAWS.find(l => l.id === x.arg)?.heat === 0) && x.d.app > -4 && !(x.to === 'diet' && laws() > 1) && !(x.to !== 'diet' && top.some(y => y.to === x.to))).sort((a, b) => f(b) - f(a))[0]; if (x) top.push(Object.assign(x, { lead: way })); };
    for (const w of ['vote', 'grow', 'sound']) add(w); for (const w of ['vote', 'grow']) if (top.length < 3) add(w);
    const part = Object.entries(V.aimParts(s)).sort((a, b) => a[1] - b[1])[0];
    return { m: s.m, base, worst: part && part[1] < -1 ? { name: part[0], v: part[1] } : null, moves: top, all: out };
  }
  const advise = s => { const g = think(s); let r; do r = g.next(); while (!r.done); return r.value; };
  const api = { choices, think, advise }; if (typeof module !== 'undefined') module.exports = api; root.GOVCOACH = api;
})(typeof window !== 'undefined' ? window : globalThis);
