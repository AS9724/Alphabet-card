// 世界の動き。架空の4つの国との関係と、燃料・景気・緊張。物価と景気を通じて国内に効く。与党は対応を決め、野党は考えを示す。
// 実在の国や人を思わせる名前は使わない。効き目の大きさは仮の数。使い方は API.md の「世界」
const ABROAD = (() => {
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), rnd = w => { let t = (w.seed = (w.seed + 0x6d2b79f5) | 0); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  // deal=首脳会談（GOV.VISITS）の分野。x,y=世界の図に置く場所 0〜1
  const LANDS = [
    { id: 'fuel', name: 'ロウェン', who: '資源の豊かな国', deal: 'energy', good: '燃料が安く届く', x: 0.06, y: 0.5 },
    { id: 'market', name: 'カルダ', who: '大きな市場を持つ国', deal: 'trade', good: '日本の品物がよく売れる', x: 0.94, y: 0.2 },
    { id: 'study', name: 'ノルヴェン', who: '研究の進んだ国', deal: 'tech', good: '研究者と技術が行き来する', x: 0.3, y: 0.06 },
    { id: 'near', name: 'メリダス', who: '海をはさんだ隣の国', deal: null, good: '海が落ち着き、行き来が増える', x: 0.34, y: 0.94 },
  ], LAND = Object.fromEntries(LANDS.map((l, i) => [l.id, i]));
  // 出来事。pick=[名前, 国の費用(兆円), 効き, 良い所, 困る所, [争点,向き]]。効き: fuel 燃料, eco 景気, tense 緊張, rel 関係, pop すぐの支持, pot 長い伸び, dem すぐの需要
  // どの答えが「支持」「伸び」「借金」のどれに強いかは件ごとに変え、3つ目がいつも節約にならないようにする
  const EVENTS = [
    { id: 'fuel', land: 'fuel', name: '燃料の値段が上がる', text: '産地の生産が減り、電気代とガソリンが上がり始めた', hit: { fuel: 0.9 }, pick: [
      ['家計と会社の燃料代を補助する', 1.4, { fuel: -0.35, pop: 3, dem: 0.04 }, '暮らしの負担がすぐ軽くなる', '費用が重く、使う量は減らない', ['tax', 1]],
      ['長い契約と、省エネの設備に出す', 0.8, { fuel: -0.55, rel: 6, dem: 0.22, pot: 0.04 }, '次の値上がりに強くなる', '実を結ぶまで時間がかかる', ['nuke', -1]],
      ['市場の動きを見守る', 0, { pop: 0 }, '国の支出を増やさずに済む', '家計と運送の負担が続く', ['bond', -1]],
    ] },
    { id: 'slump', land: 'market', name: '大きな市場の景気が冷える', text: '輸出が減り、工場の注文が減っている', hit: { eco: -0.8 }, pick: [
      ['雇用と工場を国が支える', 1.2, { eco: 0.35, pop: 2, dem: 0.06 }, '働く場所を守れる', '将来の負担が増える', ['bond', 1]],
      ['ほかの国への売り先を広げる', 0.5, { eco: 0.50, rel: -2, dem: 0.20, pot: 0.04 }, '1つの国に頼りすぎない', '新しい競争にさらされる', ['farm', -1]],
      ['いまの備えで乗り切る', 0, { pop: 0 }, '国の支出を増やさずに済む', '注文の減った会社が苦しい', ['bond', -1]],
    ] },
    { id: 'tariff', land: 'market', name: '関税の引き上げの話', text: 'カルダが、輸入品への税を上げると言い出した', hit: { eco: -0.3, rel: -8 }, pick: [
      ['農産物の受け入れを増やし、合意する', 0.3, { eco: 0.45, rel: 12, pop: -1, dem: 0.08, pot: 0.03 }, '輸出する会社が助かる', '国内の農家が厳しくなる', ['farm', -1]],
      ['国際機関に訴え、時間をかけて解決する', 0.1, { eco: 0.10, rel: -2, pop: 3 }, '国際的なルールに沿って解決できる', '結論まで輸出が減る', ['farm', 1]],
      ['相手の出方を待つ', 0, { eco: -0.05, pop: 1 }, '急いでゆずらずに済む', '会社が見通しを立てられない', ['farm', 1]],
    ] },
    { id: 'sea', land: 'near', name: '海の上の緊張', text: '漁場の境界をめぐり、メリダスと主張が対立した', hit: { tense: 22, rel: -8 }, pick: [
      ['警備の船と人を増やす', 1.0, { tense: 4, rel: -4, pop: 2, pot: 0.02 }, '備えが強まる', '相手も備えを増やす', ['def', 1]],
      ['共同で管理する話し合いを始める', 0.1, { tense: -16, rel: 9, pop: 0 }, '緊張がやわらぐ', 'まとまるまで漁に出にくい', ['def', -1]],
      ['いまの取り決めを続ける', 0, { tense: -3, pop: 0, dem: 0.11 }, '急な変化を避けられる', '主張の対立が残る', ['def', -1]],
    ] },
    { id: 'aid', land: 'near', name: 'メリダスで大きな水害', text: '橋と病院が流され、助けを求めている', hit: { eco: -0.1 }, pick: [
      ['救助隊と医療の船を送る', 0.3, { tense: -8, rel: 14, pop: 2 }, '命を助け、関係が良くなる', '国内の備えが一時手薄になる', ['def', -1]],
      ['お金と物資で支える', 1.1, { tense: -4, rel: 8, pop: 0, eco: 0.30, dem: 0.08, pot: 0.03 }, '早く広く届き、仕事も回る', '使い道を確かめにくい', ['def', 1]],
      ['国際的な団体にまかせる', 0.05, { rel: -3, pop: 0 }, '国内の仕事に集中できる', '関係は良くならない', ['bond', -1]],
    ] },
    { id: 'lab', land: 'study', name: '共同研究の誘い', text: 'ノルヴェンが、薬と電池の研究を一緒にしたいと言っている', hit: {}, pick: [
      ['国の研究所を開き、大規模に協力する', 1.1, { eco: 0.45, rel: 12, pop: -1, dem: 0.13, pot: 0.04 }, '新しい産業の種になる', '技術が外へ出る心配がある', ['open', 1]],
      ['分野をしぼって始める', 0.3, { eco: 0.15, rel: 6, pop: 3 }, '外に出さない技術を選べる', '成果は小さい', ['open', -1]],
      ['国内の研究を先にする', 0, { rel: -4, pop: 0, dem: 0.05 }, '国内の研究者にお金が回る', '世界の流れに遅れる', ['open', -1]],
    ] },
    { id: 'boom', land: 'market', name: '日本の品物が人気になる', text: '食品と部品の注文が増え、人手が足りない', hit: { eco: 0.6 }, pick: [
      ['働き手の受け入れを広げる', 0.2, { eco: 0.50, rel: 4, pop: 0, dem: 0.18, pot: 0.04 }, '注文に応えられる', '受け入れの準備が追いつかない', ['open', 1]],
      ['機械化と賃上げを支える', 1.1, { eco: 0.25, pop: 3, dem: 0.04, pot: 0.02 }, '働く人の給料が上がる', '国の費用がかさむ', ['wage', 1]],
      ['会社の工夫にまかせる', 0, { pop: 0 }, '国のお金を使わない', '注文を取り逃す会社が出る', ['wage', -1]],
    ] },
    // 経済的威圧。関係が冷え、こちらの備えが相手の警戒を呼んだ時だけ起きる（when）
    { id: 'squeeze', land: 'near', when: 'near', name: '部品と資源の輸出がしぼられる', text: 'メリダスが、工場で使う部品と資源の輸出に許可を求め始めた', hit: { eco: -0.5, fuel: 0.45, rel: -4 }, pick: [
      ['仕入れ先を広げ、国内でも作る', 1.2, { eco: 0.30, fuel: -0.25, pop: 0, dem: 0.12, pot: 0.04 }, '1つの国に頼りすぎなくなる', '費用と時間がかかる', ['def', 1]],
      ['話し合いで制限を解いてもらう', 0.1, { eco: 0.40, fuel: -0.25, tense: -6, rel: 10, pop: 2 }, '早く元の取引に戻りやすい', 'ゆずったと見られる', ['def', -1]],
      ['いまの在庫でしのぐ', 0, { eco: -0.10, pop: 0 }, '急いで動かずに済む', '工場の生産が減る', ['bond', -1]],
    ] },
    { id: 'curb', land: 'market', when: 'market', name: '日本の品物の買い控え', text: 'カルダが検査をきびしくし、日本の品物が港で止まっている', hit: { eco: -0.6, rel: -4 }, pick: [
      ['止まった会社を国が支える', 1.1, { eco: 0.25, pop: -1, dem: 0.16, pot: 0.03 }, '仕事と取引先を守れる', '国の負担が増える', ['bond', 1]],
      ['政府どうしで話し合う', 0.1, { eco: 0.45, rel: 9, pop: 2 }, '取引が戻りやすい', '相手の求めも聞くことになる', ['farm', -1]],
      ['会社の判断にまかせる', 0, { pop: 0 }, '国のお金を使わない', '小さな会社ほど苦しい', ['bond', -1]],
    ] },
  ], EV = Object.fromEntries(EVENTS.map(e => [e.id, e]));
  function world(s) { return s.world || (s.world = { seed: Math.imul((s.salt | 0) ^ 0x51ab3, 2654435761) | 0, fuel: 0, eco: 0, tense: 30, rel: [50, 55, 60, 45], ev: null, wait: null, next: s.m + 10, seen: [], past: [], hist: [] }); }
  const bump = (w, e, land) => { w.fuel = clamp(w.fuel + (e.fuel || 0), -1.5, 2); w.eco = clamp(w.eco + (e.eco || 0), -1.5, 1.5); w.tense = clamp(w.tense + (e.tense || 0), 0, 100); w.rel[LAND[land]] = clamp(w.rel[LAND[land]] + (e.rel || 0), 0, 100); };
  // 備えのつり合い。shield=守る力（防衛の積み重ね・部隊と拠点・装備）、push=相手が感じる警戒（急に増やした防衛費・装備・強い対応）、gap=緊張に対して備えが足りない分。どれも大きさは仮の数
  function guard(s) {
    const w = world(s), n = s.nation, on = id => (n?.laws[id] ? n.laws[id].share ?? 1 : 0), arms = n?.S.def || 1, shield = clamp((arms - 1) * 1.5 + clamp((n?.safe || 0) * 0.08, 0, 0.4) + 0.15 * on('guard') - 0.12 * on('talks'), -0.6, 1);
    const push = clamp(Math.max(0, arms - 1.15) * 1.6 + 0.35 * on('guard') + (w.push || 0) - 0.3 * on('talks'), 0, 1); return { shield, push, gap: clamp((w.tense - 40) / 35, 0, 1) * clamp(0.35 - shield, 0, 1), talks: on('talks'), power: 1 - 0.25 * Math.max(on('nuke'), on('renew')) };
  }
  const calm = (s, q) => [50, 55 - 24 * q.push + 5 * q.talks, 60, 45 - 24 * q.push + 10 * q.talks]; // 放っておいた時に落ち着く関係
  const angry = (w, q, land) => clamp((37 - w.rel[LAND[land]]) / 7, 0, 1) * (0.4 + q.push); // 経済的威圧の起きやすさ。画面で「冷えている」と出る関係（35未満）の前後から
  // 関係が国内に効く分。良い関係ほど、燃料の値上がりと景気の冷えが小さくなる
  const hold = (w, id) => 1.25 - w.rel[LAND[id]] / 200;
  // 出来事ごとの「向く時」と見込み。[言葉, s => z]。z が0以上なら合っていて、見込みは 0.5±0.4 の間で動く（gov.js の危機と同じ形）
  // 線と幅は、長く続いた政権（1〜14年目）で実際に出る数に合わせる。関係・緊張・燃料は、その出来事が起きた直後（hit の後）の値で見る
  const at = (v, c, w) => (v - c) / w, both2 = (a, b) => (a + b) / 1.4, relOf = (s, i) => world(s).rel[i];
  const Z = { price: s => at(s.nation?.price ?? 2, 2.3, 0.35), light: s => (s.nation ? at(152, s.nation.debt / s.nation.gdp * 100, 11) : 0), grow: s => at(s.nation?.g ?? 0.7, 1.65, 0.7), ind: s => at(s.nation?.S.ind ?? 1, 1.06, 0.13), edu: s => at(s.nation?.S.edu ?? 1, 1.13, 0.09), loc: s => (s.nation ? at(s.nation.b.loc / s.nation.need.loc, 0.93, 0.08) : 0), rest: s => at((relOf(s, 0) + relOf(s, 2) + relOf(s, 3)) / 3, 54.5, 2.5) };
  const READY = {
    fuel: [['物価がすでに高い', Z.price], ['ロウェンと関係が良い', s => at(relOf(s, 0), 52.5, 4)], ['電源の法律があるか、燃料が安い', s => (s.nation?.laws.nuke || s.nation?.laws.renew ? 0.5 : -0.4) + at(0.9, world(s).fuel, 0.4)]],
    slump: [['国の借金が少ない', Z.light], ['ほかの国との関係が良い', Z.rest], ['国内の景気が良い', Z.grow]],
    tariff: [['カルダとの関係が冷えかけている', s => at(42, relOf(s, 1), 4)], ['ほかの国との関係が良い', Z.rest], ['カルダとの関係がまだ良い', s => at(relOf(s, 1), 44, 4)]],
    sea: [['緊張が高く、備えが足りない', s => both2(at(world(s).tense, 51, 6), -guard(s).shield / 0.2)], ['メリダスと話し合える関係が残っている', s => at(relOf(s, 3), 41, 5)], ['緊張がまだ低い', s => at(49.5, world(s).tense, 6)]],
    aid: [['部隊と防衛の予算がある', s => ((s.nation?.S.def ?? 1) - 0.97) * 8 + (s.nation?.safe || 0) * 0.4 - 0.6], ['国の借金が少ない', Z.light], ['地方の予算が少ない', s => -Z.loc(s)]],
    lab: [['教育の予算が多い', Z.edu], ['ノルヴェンとの関係がまだ浅い', s => at(61.5, relOf(s, 2), 3)], ['産業の予算が多い', Z.ind]],
    boom: [['失業が少ない', s => at(2.2, s.nation?.jobless ?? 2.5, 0.25)], ['産業の予算が多い', Z.ind], ['物価が高い', Z.price]],
    squeeze: [['産業の予算が多い', Z.ind], ['関係をまだ立て直せる（29以上）', s => at(relOf(s, 3), 28.5, 4)], ['燃料が安く、景気が良い', s => both2(at(0.5, world(s).fuel, 0.3), Z.grow(s))]],
    curb: [['国内の景気が弱い', s => -Z.grow(s)], ['関係をまだ立て直せる（29以上）', s => at(relOf(s, 1), 28.5, 4)], ['ほかの国との関係が良い', Z.rest]],
  };
  function ready(s, id, k) { const [hint, f] = READY[id][k], z = f(s); return { p: 0.5 + 0.4 * Math.tanh(z), hint, fit: z >= 0 }; }
  const triadOf = (cost, x) => ({
    pop: (x.pop || 0) >= 2 ? 'up' : (x.pop || 0) < 0 ? 'dn' : 'mid',
    grow: (x.pot || 0) * 1.5 + (x.dem || 0) + (x.eco || 0) * 0.2 >= 0.12 ? 'up' : (x.eco || 0) <= -0.1 ? 'dn' : 'mid',
    debt: cost >= 0.9 ? 'dn' : cost <= 0.15 ? 'up' : 'mid',
  });
  function tick(s) {
    const w = world(s), out = [], n = s.nation, q = guard(s), home = calm(s, q); w.fuel = clamp(w.fuel * 0.94 + 0.05 * q.gap, -1.5, 2); w.eco *= 0.95; w.push = (w.push || 0) * 0.97; w.gap = q.gap; w.tense += (30 + 12 * q.push - 8 * q.talks - w.tense) * 0.04; w.rel = w.rel.map((r, i) => r + (home[i] - r) * 0.02);
    if (n) { n.shock += 0.055 * w.fuel * (w.fuel > 0 ? hold(w, 'fuel') * q.power : 1) + 0.02 * q.gap; n.dem += 0.02 * w.eco * (w.eco < 0 ? hold(w, 'market') : 1); }
    if (s.m % 3 === 0) { w.hist.push([s.m, +w.fuel.toFixed(2), +w.eco.toFixed(2), Math.round(w.tense)]); if (w.hist.length > 40) w.hist.shift(); }
    if (w.wait && s.m >= w.wait.at) {
      const z = w.wait, ok = rnd(w) < z.p, d = ok ? 4.5 : -4.5; w.wait = null;
      if (s.gov) { s.gov.approve = clamp(s.gov.approve + d * 0.6, 3, 92); s.gov.glow = (s.gov.glow || 0) + d * 0.7; if (ok && z.calm) s.trust = clamp(s.trust + 0.015, 0, 1); }
      out.push({ type: 'world', result: true, id: z.id, k: z.k, ok, d: Math.round(d), p: z.p, name: z.name, title: z.title, calm: !!z.calm });
    }
    if (w.ev && !s.gov) { const r = decide(s); out.push({ type: 'world', news: true, ...r }); } // 答えるのは政権。野党の時は、政府の対応が知らせで届く
    else if (w.ev && s.m >= w.ev.until) { const k = [0, 1, 2].map(k => [k, preview(s, k)]).sort((a, b) => b[1].p - a[1].p || a[1].cost - b[1].cost)[0][0], r = answer(s, k, true); /* 開かなければ、いちばん見込みのある道を政府が選ぶ */ out.push({ type: 'world', on: false, auto: true, ...r }); }
    else if (!w.ev && s.m >= w.next && s.vote - s.m > 2 && !s.turn) { const l = EVENTS.filter(e => !w.seen.includes(e.id)).flatMap(e => Array(e.when ? Math.round(5 * angry(w, q, e.when)) : e.id === 'sea' ? 1 + Math.round(3 * q.gap) : 1).fill(e)), e = l[Math.floor(rnd(w) * l.length)]; w.seen = [...w.seen, e.id].slice(-4); bump(w, e.hit, e.land); w.ev = { id: e.id, from: s.m, until: s.m + 3 }; out.push(s.gov ? { type: 'world', on: true, id: e.id, name: e.name } : { type: 'world', news: true, ...decide(s) }); }
    return out;
  }
  function decide(s) { const w = world(s), e = EV[w.ev.id], k = Math.floor(rnd(w) * 3), [name, , x, good, bad] = e.pick[k]; bump(w, x, e.land); w.past = [{ m: s.m, id: e.id, k, name, them: true }, ...w.past].slice(0, 12); w.ev = null; w.next = s.m + 11 + Math.floor(rnd(w) * 9); return { id: e.id, k, name, title: e.name, text: e.text, good, bad, land: e.land }; }
  const why = (s, k) => { const w = world(s); return !s.gov ? '決めるのは政府' : !w.ev ? 'いまは決めることがない' : !EV[w.ev.id].pick[k] ? '1つ選ぶ' : null; };
  function preview(s, k) { // 選んだ時に動く物。画面はこれだけを見せる
    const w = world(s); if (!w.ev) return null; const e = EV[w.ev.id], [name, cost, x, good, bad, side] = e.pick[k];
    if (s.gov) { const rd = ready(s, e.id, k); return { k, name, good, bad, cost, fuel: x.fuel || 0, eco: x.eco || 0, tense: x.tense || 0, rel: x.rel || 0, pop: x.pop || 0, p: rd.p, hint: rd.hint, fit: rd.fit, triad: triadOf(cost, x), wait: k === 2 }; }
    return { k, name, good, bad, cost: 0, wait: k === 2 };
  }
  function answer(s, k, auto = false) {
    const no = why(s, k); if (no) return no; const w = world(s), e = EV[w.ev.id], [name, cost, x, good, bad, side] = e.pick[k], p = preview(s, k), r = { kind: 'world', id: e.id, k, name, title: e.name, good, bad, auto, gov: !!s.gov };
    if (s.gov) {
      bump(w, x, e.land); s.gov.owe = (s.gov.owe || 0) + cost; if (s.nation) { s.nation.pot += x.pot || 0; s.nation.dem += x.dem || 0; }
      if (e.id === 'sea' && k === 0) w.push = Math.min(0.5, (w.push || 0) + 0.25);
      const up = Math.round((x.pop || 0) * 0.5); s.gov.approve = clamp(s.gov.approve + up * 0.6, 3, 92); s.gov.glow = (s.gov.glow || 0) + up * 0.7;
      w.wait = { id: e.id, k, at: s.m + 6, p: p.p, calm: cost <= 0.15 && p.fit, name, title: e.name }; r.p = p.p; r.d = up;
    }
    w.past = [{ m: s.m, id: e.id, k, name }, ...w.past].slice(0, 12); w.ev = null; w.next = s.m + 11 + Math.floor(rnd(w) * 9); return r;
  }
  const WORD = (v, l) => l[v < -0.4 ? 0 : v < 0.4 ? 1 : 2];
  const WORD2 = r => (r < 35 ? '冷えている' : r < 45 ? '冷えかけている' : '前より持ち直している');
  function view(s) { // 画面用。計算し直さず、これをそのまま描く
    const w = world(s), deals = s.nation?.deals || [], e = w.ev && EV[w.ev.id], q = guard(s);
    return { fuel: { v: w.fuel, word: WORD(w.fuel, ['安い', 'ふつう', '高い']), price: 0.055 / 0.07 * w.fuel * (w.fuel > 0 ? hold(w, 'fuel') * q.power : 1) }, eco: { v: w.eco, word: WORD(w.eco, ['冷えている', 'ふつう', '好調']) }, tense: { v: w.tense, word: w.tense < 25 ? 'おだやか' : w.tense < 45 ? 'ふつう' : '高い' },
      guard: { shield: q.shield, push: q.push, gap: q.gap, word: q.shield < -0.1 ? '足りない' : q.shield < 0.35 ? 'ふつう' : '十分', watch: q.push < 0.2 ? '小さい' : q.push < 0.5 ? 'ふつう' : '大きい', risk: q.gap > 0.12 ? '緊張の高さに備えが追いつかず、燃料と物価が上がりやすい' : Math.max(angry(w, q, 'near'), angry(w, q, 'market')) > 0.2 ? '関係が冷え、輸出入をしぼられやすい' : '大きな心配はない' },
      lands: LANDS.map((l, i) => { const d = deals.find(q => q.id === l.deal && s.m < q.at + 36); return { ...l, rel: Math.round(w.rel[i]), word: w.rel[i] < 35 ? '冷えている' : w.rel[i] < 60 ? 'ふつう' : '良い', dealt: d ? { from: d.at, until: d.at + 36, on: s.m >= d.at } : null, here: !!e && e.land === l.id }; }),
      event: e ? { id: e.id, land: e.land, name: e.name, text: e.text, left: w.ev.until - s.m, gov: !!s.gov, cause: e.when ? `関係が${WORD2(w.rel[LAND[e.land]])}（${Math.round(w.rel[LAND[e.land]])}）${q.push >= 0.2 ? '。日本の備えへの警戒も強まっている' : ''}` : '', opts: [0, 1, 2].map(k => preview(s, k)) } : null, past: w.past.map(p => ({ ...p, title: EV[p.id].name })), hist: w.hist };
  }
  return { LANDS, EVENTS, READY, ready, guard, world, tick, why, preview, answer, view };
})();
if (typeof module !== 'undefined') module.exports = ABROAD;
