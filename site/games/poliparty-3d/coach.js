// 選挙対策委員長。いまできる手を写しの上で1つずつ試し、次の総選挙の議席で比べて、効く順に返す（CONTRACT の I-1）。s は変えない
// 候補者の割り振りは最初に1度だけ考え、どの手でも同じ物を使う（1手ずつ考えると遅い）
(function (root) {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), C = R.C, copy = s => JSON.parse(JSON.stringify(s)), KEYS = ['local', 'media', 'group', 'policy'];
  const LABEL = { local: '地方議員', media: '発信', group: '団体', policy: '政策' }, STEP = ['なし', '少し', '中くらい', '多め', '最大'];
  const JOB = { sec: '支部を増やしてもらう', ele: '候補者を集めてもらう', pol: '大きな計画を進めてもらう', fin: '寄付を集めてもらう' };
  const spare = s => s.cash - Math.max(R.must(s) * 4, -R.profit(s) * 10) - (s.vote - s.m < 8 ? R.listCost(s) + R.offices(s) * C.RUN : 0); // 使っても困らないお金
  // 支部を n か所。人が足りなければ募る。置けた数を返す
  function open(s, n) { let k = 0; while (k < n) { if (s.people < 1 && R.hire(s)) break; const a = R.bestPref(s); if (a < 0 || R.openAt(s, a)) break; k++; } return k; }
  // 公約の見込みを出すための、ほどほどに良い組（最善は教えない。組むのは遊ぶ人）
  function pledge(s) { const P = R.PLANKS, n = R.slots(s), L = []; for (let k = 0; k < 24; k++) { const ids = []; for (let j = 0; ids.length < n && j < 60; j++) { const p = P[(k * 7 + j * (5 + k % 3) + s.m) % P.length]; if (!ids.some(i => i.slice(0, -1) === p.id.slice(0, -1))) ids.push(p.id); } L.push([R.manifesto(s, ids).total, ids]); } return L.sort((a, b) => b[0] - a[0])[5][1]; }
  // いまできる手。go(写し) は成功なら真。does は画面から同じ事をする時の G.act の並び（open だけは COACH.run を使う）
  function choices(s) {
    const L = [], money = spare(s), room = Math.floor(R.hands(s) * 1.05 - R.offices(s));
    const effort = goal => t => { const was = { ...t.eff }; for (const k of KEYS) if (goal[k] < t.eff[k]) R.setEffort(t, k, goal[k]); for (const k of KEYS) if (goal[k] > t.eff[k]) R.setEffort(t, k, goal[k]); return KEYS.some(k => t.eff[k] !== was[k]); };
    const used = KEYS.reduce((a, k) => a + s.eff[k], 0), left = R.power(s) - used;
    for (const k of KEYS) { const top = Math.min(4, s.eff[k] + Math.max(left, 0)); if (top > s.eff[k]) L.push({ id: 'eff:' + k, to: 'hq', name: `${LABEL[k]}の活動を「${STEP[top]}」にする`, go: effort({ ...s.eff, [k]: top }) }); else for (const j of KEYS) if (j !== k && s.eff[j] > 1 && s.eff[k] < 4) L.push({ id: `eff:${k}<${j}`, to: 'hq', name: `「${LABEL[j]}」の力を「${LABEL[k]}」へ移す`, go: effort({ ...s.eff, [j]: s.eff[j] - 1, [k]: s.eff[k] + 1 }) }); }
    if (room > 0 && !s.deleg) for (const n of [...new Set([Math.min(3, room), Math.min(10, room), Math.min(30, room)])]) L.push({ id: 'open:' + n, to: 'map', name: `支部を${n}か所ふやす`, go: t => open(t, n) > 0 });
    for (const id in R.GROUPS) if (!R.pactWhy(s, id)) L.push({ id: 'pact:' + id, to: 'guild', name: '団体と政策協定を結ぶ（相手は自分で選ぶ）', go: t => !R.pact(t, id) });
    for (const id in R.BETS) if (!R.betWhy(s, id)) L.push({ id: 'bet:' + id, to: 'hq', p: R.betPlan(s, id).p, name: `大きな計画「${R.BETS[id].name}」を始める`, go: t => typeof R.bet(t, id) !== 'string' });
    for (const p of R.MINIS) if (!R.mergeWhy(s, p.id) && s.backing - R.mini(s, p.id).backing > 50 && s.unity - R.mini(s, p.id).unity > 40) L.push({ id: 'merge:' + p.id, to: 'diet', name: `${p.name}と合流する`, go: t => !R.merge(t, p.id) });
    // 執行部。人を置いて、担当を任せるまでを1つの手にする。人は党内との相性がいちばん良い候補
    if (!s.gov) for (const r of ['sec', 'ele', 'pol', 'fin']) if (!s.staff?.[r] ? !R.appointWhy(s, r) : r === 'sec' ? !s.deleg : !s.duty?.[r]) L.push({ id: 'staff:' + r, to: 'hq', name: `「${R.STAFF[r].name}」${s.staff?.[r] ? 'に、' : 'を置き、'}${JOB[r]}`, go: t => { if (!t.staff?.[r] && R.appoint(t, r, R.staffPicks(t, r).reduce((x, p) => (p.main > x.main ? p : x)).i)) return false; return !R.setDuty(t, r, true); } });
    if (!s.planks && s.m > 5) { const ids = pledge(s); L.push({ id: 'pledge', to: 'institute', name: '公約をまとめて発表する', go: t => !R.setManifesto(t, ids) }); }
    { const n = (s.aid || 0) + 1; if (n < 4 && !R.aidWhy(s, n) && R.dutySpare(s) > R.must(s) * 6) L.push({ id: 'aid:' + n, to: 'hq', name: `支部長の活動費を${R.AID[n].name}にする`, go: t => !R.setAid(t, n) }); }
    if ((s.rift || 0) > 30 && !R.sootheWhy(s)) L.push({ id: 'soothe', to: 'hq', name: '地方を回り、党内の不満を聞く', go: t => !R.soothe(t) });
    if (!R.waveWhy(s)) L.push({ id: 'drive', to: 'hq', name: '各地で集まりを開き、応援してくれる人に会う', go: t => !R.waveDrive(t) });
    if (!R.lendWhy?.(s) && s.cash < R.fixed(s) * 4) L.push({ id: 'lend', to: 'bank', name: '支援者から資金を借りる', go: t => !R.lend(t) });
    if (R.appealGot(s) > 400 && s.tired < 0.35) L.push({ id: 'appeal', to: 'studio', name: '小口の寄付を呼びかける', go: t => !R.appeal(t) });
    return L.map(x => { const t = copy(s); let ok = false; try { ok = x.go(t); } catch { ok = false; } return ok && { ...x, t, cost: Math.round(s.cash - t.cash), month: Math.round(R.profit(t) - R.profit(s)) }; }).filter(x => x && (x.cost <= Math.max(money, 0) || x.cost <= 0));
  }
  // 次の総選挙の直前まで進めた時の見込み。近すぎる時は、少なくとも1年先を見る
  const until = s => Math.max(Math.min(s.vote - 1, s.m + 40), s.m + 12);
  // 本当の運は知らないまま占う。種を変えた3通りの平均（どの手も同じ3通りで比べる）
  const TRY = 3; function* ahead(t0, line) { const L = []; for (let i = 0; i < TRY; i++) { const t = copy(t0); t.seed = Math.imul((t0.salt | 0) ^ 0x5bd1e995, 31 + i * 7919 + t0.m * 13) | 0; L.push(yield* one(t, line)); yield; if (!line) line = L[0].line; } const av = k => L.reduce((a, x) => a + x[k], 0) / TRY; return { seats: av('seats'), pr: av('pr'), cash: av('cash'), good: av('good'), over: L.some(x => x.over), m: L[0].m, line }; }
  function* one(t, line) { const end = until(t); let k = 0; t.vote = Math.max(t.vote, end + 2); t.reply = 'staff'; while (t.m < end && !t.over && !t.called) { const was = R.ui.turn; R.ui.turn = false; try { R.tick(t); } finally { R.ui.turn = was; } if (++k % 6 === 0) yield; } yield; if (!line) line = R.candBest(t); yield; const c = t.over ? { seats: 0, pr: 0 } : R.count(t, line); return { line, seats: c.seats, pr: c.pr * 100, cash: t.cash, good: t.trust * 100 + (t.unity + t.backing) * 0.5, over: !!t.over, m: t.m }; }
  // 躍進の3条件 0〜1。知られている・候補者がいる・話題がある
  const ready = s => { const o = R.offices(s); return { known: Math.min(1, s.aware / 0.6), people: Math.min(1, (o + s.people) / 120), talk: Math.max(0, Math.min(1, 0.35 + s.hype + (s.surge || s.wave ? 0.5 : s.omen ? 0.2 : 0))) }; };
  const WHY = { known: '党の名前が、まだ知られていない', people: '候補者を立てられる県が少ない', talk: 'いま、話題になっていない', cash: '使えるお金が余っている', broke: 'お金が足りず、手が打てない' };
  function stuck(s) { const r = ready(s), k = Object.keys(r).sort((a, b) => r[a] - r[b])[0]; return spare(s) < 0 ? 'broke' : s.cash > Math.max(20000, R.fixed(s) * 12) ? 'cash' : k; }
  // 1手ずつ進める形（画面は1コマに1回ずつ next() を呼ぶ）。最後の value が助言
  function* think(s) {
    const base = yield* ahead(copy(s)); const out = [];
    for (const x of choices(s)) { const a = yield* ahead(x.t, base.line); out.push({ id: x.id, to: x.to, name: x.name, cost: x.cost, month: x.month, p: x.p ?? null, seats: [base.seats, a.seats], pr: [base.pr, a.pr], broke: a.over || a.cash < 0, money: a.cash - base.cash, good: a.good - base.good, gain: a.seats - base.seats + (a.pr - base.pr) * 2.5 + (a.cash - base.cash) / 40000 - (a.over ? 99 : 0) }); }
    out.sort((a, b) => b.gain - a.gain); const top = [], kinds = new Set(), add = (x, way) => { const k = x?.id.split(':')[0]; if (!x || kinds.has(k)) return; kinds.add(k); top.push({ ...x, way }); };
    // 順位は付けず、伸びる物のちがう手を並べる。議席、お金、信頼とまとまり。残りの枠は議席の順で埋める
    const ok = out.filter(x => !x.broke), left = f => ok.filter(x => !kinds.has(x.id.split(':')[0])).sort((a, b) => f(b) - f(a))[0], fine = x => x.gain > -1.5;
    add(ok.find(x => x.gain > 0.05), 'seat'); { const x = left(x => (fine(x) ? x.money : -1e9)); if (x && fine(x) && x.money > Math.max(1500, base.cash * 0.05)) add(x, 'cash'); } { const x = left(x => (fine(x) ? x.good : -99)); if (x && fine(x) && x.good > 1.5) add(x, 'good'); } for (const x of ok) { if (top.length > 2) break; if (x.gain > 0.05) add(x, 'seat'); }
    const why = stuck(s); return { m: s.m, vote: until(s) + 1, why, line: WHY[why], ready: ready(s), base: { seats: base.seats, pr: base.pr, cash: base.cash, over: base.over }, moves: top, all: out };
  }
  const advise = s => { const g = think(s); let r; do r = g.next(); while (!r.done); return r.value; };
  function run(s, id) { const x = choices(s).find(x => x.id === id); return !x ? 'いまはできない' : x.go(s) ? null : 'いまはできない'; } // すすめられた手をそのまま行う
  // 投票の前のすすめ：手元のお金のうち使ってよい分（選挙の後に固定費の6か月分を残す）で、議席が最も増える立て方。[候補者, 活動の段階]
  function field(s) { let top = [0, 0], n = -1; for (const e of [0, R.candBest(s), 40, 80, 150, C.SMD]) for (const b of [0, 1, 2, 3]) { const p = R.plan(s, e, b); if (s.cash - p.cost + p.back < R.fixed(s) * 6 && (e || b)) continue; if (p.cost > s.cash) continue; if (p.seats > n + 0.3) { n = p.seats; top = [e, b]; } } return top; }
  const api = { field, advise, think, run, choices, ready, stuck, spare, LABEL, WHY }; if (typeof module !== 'undefined') module.exports = api; root.COACH = api;
})(typeof window !== 'undefined' ? window : globalThis);
