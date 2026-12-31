// 県の取り組み。推した知事か、県議会の議員がいる県で、国より先に政策を試す。実ると近くの県がまねて、国の世論も変わる
// 数は仮。地方から国の制度が動いた実際の例（子どもの医療費の助成、同性パートナーの証明、森林の県税など）の流れをもとにした
const PILOT = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), V = typeof GOV !== 'undefined' ? GOV : require('./gov.js'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = s => { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // 国の法律と同じ番号で、県にできる形にした物
  const LIST = {
    free: ['給食費をなくす', '家計は軽くなるが、市町村の負担が増える'], family: ['家で介護する人の休みを支える', '預かる場所を探すのに手間がかかる'], same: ['同性パートナーの証明を出す', '法律上の結婚とは別で、反対の声もある'], alias: ['旧姓で済む窓口を増やす', '確認の手間が増える'],
    wage: ['賃上げした会社を助ける', '県の予算だけで続けるのは難しい'], plant: ['工場と研究所を呼ぶ', '来るとは限らず、土地の用意が必要'], renew: ['地元の太陽光と風力を増やす', '景色と音をめぐり、近所と話し合いが必要'], open: ['外国から来た人の日本語教室を開く', '先生が足りない'], carbon: ['森を守る県の税を作る', '県民の負担が少し増える'], slim: ['県の窓口をまとめる', '遠くなる町が出る'],
  };
  const TERM = 48, TIME = 12, MAX = 3, seat12 = a => Math.ceil(R.PREFS[a].n * R.C.LOC / 12), box = s => s.pilots = s.pilots || { run: [], done: {}, miss: {}, wide: [] };
  const head = (s, a) => (s.heads || []).find(h => h.a === a) || null, doneAt = (s, a) => Object.keys(s.pilots?.done || {}).filter(id => s.pilots.done[id].some(x => x[0] === a)), count = (s, id) => s.pilots?.done[id]?.length || 0;
  const canAsk = (s, a) => !!head(s, a) || s.p[a].me.loc >= seat12(a), cost = a => 600 + 150 * R.PREFS[a].n; // 議員だけで条例案を出すには、議会の12分の1が必要（地方自治法112条）
  function why(s, a, id) { const b = s.pilots || { run: [], miss: {} }; return !LIST[id] ? '選べない' : !canAsk(s, a) ? `推した知事か、地方議員${seat12(a)}人が必要（いま${Math.floor(s.p[a].me.loc)}人）` : b.run.some(x => x.a === a) ? 'この県では、もう1つ進めている' : b.run.length >= MAX ? `同時に進められるのは${MAX}県まで` : doneAt(s, a).includes(id) ? 'この県では、もう始まっている' : (b.miss[a + id] ?? -99) > s.m - TIME ? '断られたばかり。1年待つ' : s.cash < cost(a) ? '党の資金が足りない' : null; }
  const like = (id, a) => { const v = V.LAW[id].fx.area?.[R.PREFS[a].block] || 0; return v > 0 ? 1 : v < 0 ? -1 : 0; }, power = (s, a) => s.p[a].me.loc / (R.PREFS[a].n * R.C.LOC);
  const odds = (s, a, id) => clamp(0.2 + (head(s, a) ? 0.3 : 0) + power(s, a) * 0.9 + s.trust * 0.2 + like(id, a) * 0.1 + (V.LAW[id].pub - 52) / 100, 0.1, 0.92);
  function view(s, a) {
    const own = new Set((s.planks || []).flatMap(p => R.PLANKS.find(x => x.id === p)?.law || [])), not = new Set((s.planks || []).flatMap(p => R.PLANKS.find(x => x.id === p)?.not || [])), run = s.pilots?.run.find(x => x.a === a) || null;
    const L = Object.keys(LIST).filter(id => !doneAt(s, a).includes(id) && !not.has(id)).map(id => ({ id, name: LIST[id][0], con: LIST[id][1], law: V.LAW[id].name, p: odds(s, a, id), why: why(s, a, id), vow: own.has(id), like: like(id, a), n: count(s, id) })).sort((x, y) => (y.vow - x.vow) * 3 + (y.like - x.like) + (y.p - x.p));
    return { head: head(s, a), can: canAsk(s, a), need: seat12(a), run: run && { ...run, name: LIST[run.id][0], left: run.end - s.m }, list: L.slice(0, 4), done: doneAt(s, a).map(id => LIST[id][0]), cost: cost(a), left: MAX - (s.pilots?.run.length || 0) };
  }
  function start(s, a, id) { const w = why(s, a, id); if (w) return w; const p = odds(s, a, id); s.cash -= cost(a); box(s).run.push({ a, id, end: s.m + TIME, p }); return { kind: 'pilot', a, id }; }
  const lift = (s, a, v) => { if (s.areaMood) s.areaMood[a] = clamp(s.areaMood[a] + v, -12, 12); };
  // 毎月。ev は同じ月に起きた出来事（知事選の結果を受け取る）
  function tick(s, ev = []) {
    const out = [], b = box(s); for (const e of ev) if (e.type === 'spotEnd' && e.kind === 'gov') { s.heads = (s.heads || []).filter(h => h.a !== e.area); if (e.win) s.heads.push({ a: e.area, until: s.m + TERM, own: e.way === 'own', who: e.who || null }); }
    for (const h of [...(s.heads || [])]) { if (s.m >= h.until) { if (s.spot?.mine === h.a) continue; h.until += TERM; } else if (s.m === h.until - 4 && !s.spot && s.vote - s.m > 5 && !s.called) { s.spot = { kind: 'gov', house: null, m: h.until, area: h.a, seat: null, holder: null, inc: true, mine: h.a, way: null, k: null }; out.push({ type: 'spot', ...s.spot }); } }
    for (const r of [...b.run]) if (s.m >= r.end) { b.run = b.run.filter(x => x !== r); const ok = rnd(s) < r.p; if (ok) { (b.done[r.id] = b.done[r.id] || []).push([r.a, 1]); lift(s, r.a, 4 + like(r.id, r.a)); s.trust = clamp(s.trust + 0.012, 0, 1); s.backing = clamp(s.backing + 1, 0, 100); s.p[r.a].me.m = s.p[r.a].me.m * 1.05 + 10; } else { b.miss[r.a + r.id] = s.m; lift(s, r.a, -1.5); s.trust = clamp(s.trust - 0.004, 0, 1); } out.push({ type: 'pilot', ok, a: r.a, id: r.id, name: LIST[r.id][0] }); }
    for (const id in b.done) { const L = b.done[id]; if (!L.length || L.length >= 30 || rnd(s) >= 0.05 * Math.sqrt(L.length)) continue; const has = new Set(L.map(x => x[0])), near = [...new Set(L.flatMap(x => R.PREFS[x[0]].near))].filter(a => !has.has(a)); if (!near.length) continue; const a = near[Math.floor(rnd(s) * near.length)]; L.push([a, 0]); lift(s, a, 1); out.push({ type: 'pilotSpread', a, id, n: L.length, name: LIST[id][0] }); if (L.length === 10 && !b.wide.includes(id)) { b.wide.push(id); s.aware = clamp(s.aware + 0.02, 0, 1); s.trust = clamp(s.trust + 0.03, 0, 1); out.push({ type: 'pilotWide', id, n: 10, name: LIST[id][0], law: V.LAW[id].name }); } }
    return out;
  }
  return { LIST, MAX, head, view, why, odds, start, tick, count, seat12, cost };
})();
if (typeof module !== 'undefined') module.exports = PILOT;
