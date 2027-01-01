// 政局。他党の党首の立場・ゆずれない政策・組める相手を持ち、出来事が次の出来事を呼ぶ。どの場面も道が分かれ、同じ敗北でも続き方は毎回ちがう
// s.flux = { seed, p:[{ hold 党首の足元 0〜100, rel 自分の党への気持ち −1〜1, e, s 考え方のずれ, since }], q:[これから起きること { at, t, k }], ask 与党からの話, help 結んだ約束, met 会った月, out 離党した月の記録, lv, seat, up }
const FLUX = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), P = () => (typeof PRESS !== 'undefined' ? PRESS : require('./press.js')), V = () => (typeof GOV !== 'undefined' ? GOV : require('./gov.js')), F = () => (typeof FOLK !== 'undefined' ? FOLK : require('./folk.js'));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), BASE = [[0.3, -0.9], [-0.8, 0.2], [0.8, 0.8]], PL = Object.fromEntries(R.PLANKS.map(p => [p.id, p])), name = k => R.RIVALS[k].name;
  const seats = s => [s.seats, ...s.riv.map(r => r.seats)], ups = s => [s.upper?.me || 0, ...(s.upper?.riv || [0, 0, 0])];
  const box = s => s.flux = s.flux || { seed: (Math.imul((s.salt | 0) ^ 0x51f15e, 2654435761) + s.m) >>> 0, p: [0, 1, 2].map(k => ({ hold: 62, rel: [-0.1, 0.05, 0.1][k], e: 0, s: 0, since: s.m })), q: [], ask: null, help: null, met: -99, out: [], lv: s.lastVote, seat: seats(s), up: ups(s) };
  const rnd = f => { f.seed = (f.seed + 0x6d2b79f5) >>> 0; let t = Math.imul(f.seed ^ (f.seed >>> 15), 1 | f.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, span = (f, a, b) => a + (b - a) * rnd(f);
  // 分かれ道。[[名前, 起きやすさ], …] から1つ
  const fork = (f, l) => { const all = l.reduce((t, x) => t + Math.max(0, x[1]), 0); let r = rnd(f) * all; for (const [n, w] of l) if ((r -= Math.max(0, w)) < 0) return n; return l[l.length - 1][0]; };
  const say = (f, l) => l[Math.floor(rnd(f) * l.length)], later = (s, t, wait, x = {}) => box(s).q.push({ at: s.m + wait, t, ...x }), due = (s, t) => box(s).q.some(x => x.t === t);
  const put = (s, k, t, x, bad = false) => P().put(s, { k: 'flux', p: k, t, x, bad });
  const boss = (s, k) => (s.folk?.lead?.[k] ? F().leaders(s)[k].name : `${name(k)}の党首`), sur = (s, k) => (s.folk?.lead?.[k] ? `${boss(s, k).split(' ')[0]}党首` : '党首');
  const pos = (s, k) => [BASE[k][0] + box(s).p[k].e, BASE[k][1] + box(s).p[k].s], gap = (s, a, b) => Math.min(1, Math.hypot(...pos(s, a).map((v, i) => v - pos(s, b)[i])) / 2.2);
  // 公約の重なり。同じ公約が多いほど近く、反対の公約が多いほど遠い（−1〜1）
  const same = (s, k) => { const L = R.rivalPlanks(s)[k], me = s.planks || []; let n = 0; for (const id of me) n += L.includes(id) ? 1 : L.includes(id.slice(0, -1) + (id.endsWith('+') ? '-' : '+')) ? -1 : 0; return clamp(n / 2, -1, 1); };
  const red = (s, k) => { const L = R.rivalPlanks(s)[k]; return PL[L[(Math.abs(s.salt | 0) + k * 7 + box(s).p[k].since) % L.length]]; }; // ゆずれない政策。党首が代わると変わることがある
  const warm = (s, k) => clamp(box(s).p[k].rel + same(s, k) * 0.35, -1, 1), feel = (s, k) => { const v = warm(s, k); return v > 0.3 ? 'あなたの党との協力に、前向き' : v > -0.15 ? 'あなたの党の出方を、見ている' : 'あなたの党とは、距離を置いている'; };
  const firm = (s, k) => { const h = box(s).p[k].hold; return h > 58 ? '党内はまとまっている' : h > 36 ? '党内に不満が出ている' : '党首の交代を求める声がある'; };
  const MAJ = R.C.MAJ, calm = s => s.vote - s.m > 2, minor = s => !s.gov && s.ruling.length > 0 && R.side(s) < MAJ;

  // ---- 党首 ----
  function newLead(s, k, out) {
    const f = box(s), p = f.p[k], r = s.riv[k], old = boss(s, k); if (s.folk?.lead) s.folk.lead[k] = F().chief(s); Object.assign(p, { hold: span(f, 52, 74), rel: clamp(p.rel * 0.5 + span(f, -0.35, 0.35), -1, 1), e: clamp(p.e * 0.3 + span(f, -0.45, 0.45), -0.7, 0.7), s: clamp(p.s * 0.3 + span(f, -0.45, 0.45), -0.7, 0.7), since: s.m });
    const how = fork(f, [['surge', 0.32], ['even', 0.44], ['flop', 0.24]]), d = how === 'surge' ? span(f, 15, 27) : how === 'even' ? span(f, -2, 6) : span(f, -10, -3); r.wind = clamp(r.wind + d, -35, 35);
    put(s, k, `${name(k)}の新しい党首に、${boss(s, k)}氏`, how === 'surge' ? '就任した日から、街頭に人が集まっている。党の支持も上がり始めた。' : how === 'even' ? '党員の投票は接戦だった。党の支持は、まだ大きく動いていない。' : '顔が替わっても中身は同じだという声が、党の外から出ている。', how === 'flop');
    out.push({ type: 'flux', what: 'lead', k, how, old, big: k === s.ruler && !s.gov });
    if (s.gov?.ally?.some(a => a.k === k)) { const a = s.gov.ally.find(x => x.k === k), v = span(f, -32, 16); a.happy = clamp(a.happy + v, 0, 100); if (v < -12) put(s, k, `${name(k)}、連立の見直しを口にする`, `新しい${sur(s, k)}は「${red(s, k).name}」をゆずれないと話している。`, true); }
    if (!s.gov && s.ruling.includes(k)) later(s, 'bond', 1); if (!s.gov && k === s.ruler && how === 'surge') later(s, 'snap', Math.max(2, s.lastVote + 11 - s.m) + Math.floor(rnd(f) * 5));
  }
  // 敗北の責任。続けるか、退くか、もめるか
  function blame(s, k, out) {
    const f = box(s), p = f.p[k], h = p.hold, go = fork(f, [['quit', h < 30 ? 1.1 : h < 45 ? 0.6 : 0.25], ['stay', h / 70], ['fight', 0.55]]);
    if (go === 'quit') { put(s, k, `${name(k)}の${boss(s, k)}氏、党首を退く`, say(f, ['会見は5分で終わった。次の党首を選ぶ選挙は、来月行われる。', '「責任は自分にある」と述べた。後任の名前は、まだ出ていない。']), true); later(s, 'lead', 1, { k }); }
    if (go === 'stay') { p.hold = clamp(h + span(f, -4, 12), 0, 100); put(s, k, `${name(k)}の${boss(s, k)}氏、続ける考え`, say(f, ['敗北の責任を問われ、「立て直すことが責任だ」と答えた。', '党の会議は長引いたが、交代を求める議員は少数にとどまった。'])); if (rnd(f) < 0.4) later(s, 'revolt', 2 + Math.floor(rnd(f) * 4), { k }); } // おさまったように見えて、後でもめることもある
    if (go === 'fight') { put(s, k, `${name(k)}で、党首の交代を求める声`, `${boss(s, k)}氏は続ける考えだが、若手の議員が署名を集めている。`, true); later(s, 'revolt', 1 + Math.floor(rnd(f) * 3), { k }); }
  }
  function revolt(s, k, out) {
    const f = box(s), p = f.p[k], go = fork(f, [['out', p.hold < 40 ? 0.9 : 0.45], ['hold', 0.5], ['part', s.riv[k].seats > 30 ? 0.22 : 0]]);
    if (go === 'out') { put(s, k, `${name(k)}の${boss(s, k)}氏、退く意向`, '交代を求める議員が半数に近づき、続けることをあきらめた。', true); return later(s, 'lead', 1, { k }); }
    if (go === 'hold') { p.hold = clamp(p.hold + span(f, 6, 20), 0, 100); return put(s, k, `${name(k)}の${boss(s, k)}氏、党内の反対を抑える`, '署名は半数に届かなかった。集めた議員は、役職を外れた。'); }
    const n = Math.max(3, Math.round(s.riv[k].seats * span(f, 0.05, 0.16))), to = [0, 1, 2].filter(j => j !== k).sort((a, b) => gap(s, k, a) - gap(s, k, b))[0], mine = s.seats > 4 && warm(s, k) > 0.1 && rnd(f) < 0.35 ? Math.min(3, n) : 0; s.riv[k].seats -= n; s.riv[to].seats += n - mine; if (mine) { s.seats += mine; s.joined = (s.joined || 0) + mine; } p.hold = clamp(p.hold + 8, 0, 100); s.riv[k].wind = clamp(s.riv[k].wind - span(f, 3, 9), -35, 35);
    put(s, k, `${name(k)}から、議員${n}人が離党`, `多くは${name(to)}に移った。${mine ? `${mine}人は${s.party}に加わった。` : '「話し合いは尽くした」と話している。'}`, true); out.push({ type: 'flux', what: 'quit', k, n, mine, big: mine > 0 }); if (minor(s) && !due(s, 'hunt')) later(s, 'hunt', 1);
  }
  // ---- 連立（自分が野党の時） ----
  function bond(s, out) {
    const f = box(s); if (s.gov || s.ruling.length < 1) return; const r = s.ruler;
    for (const k of s.ruling.filter(k => k !== r)) { const p = clamp(0.06 + 0.42 * gap(s, r, k) + (s.riv[r].wind < -6 ? 0.14 : 0) - (s.riv[r].wind > 12 ? 0.1 : 0), 0.05, 0.6); if (rnd(f) < p) { leave(s, k, out); return; } }
    if (s.ruling.length > 1) put(s, r, '連立与党、協力を続けることで合意', `${sur(s, r)}と${name(s.ruling.find(k => k !== r))}の話し合いは、夜までかかった。`);
    if (s.ally && warm(s, r) < -0.1 && rnd(f) < 0.3) { R.leaveRuling(s); put(s, r, `${name(r)}、${s.party}との連立を解消`, `新しい${sur(s, r)}が「考え方がちがいすぎる」と伝えた。話し合いは10分だった。`, true); out.push({ type: 'flux', what: 'cut', k: r, big: true, bad: true }); if (minor(s) && !due(s, 'hunt')) later(s, 'hunt', 1); }
  }
  function leave(s, k, out) {
    const r = s.ruler, q = red(s, k); s.ruling = s.ruling.filter(x => x !== k); const low = R.side(s) < MAJ; if (low) s.loose = s.m + 99; put(s, k, `${name(k)}、連立を離れる`, `「${q.name}」をめぐり、${name(r)}と折り合えなかった。${low ? '与党は過半数を割った。' : '与党は、残った党だけで過半数を保っている。'}`, true); out.push({ type: 'flux', what: 'part', k, low, big: true }); box(s).cold = k; if (low && !due(s, 'hunt')) later(s, 'hunt', 1);
  }
  const fits = s => s.seats >= 3 && (R.side(s) + s.seats >= MAJ || s.seats >= 20);
  function hunt(s, out) { // 過半数を割った与党が、次の相手をさがす
    const f = box(s); if (!minor(s) || !calm(s) || f.ask || f.help) return; const r = s.ruler, L = [0, 1, 2].filter(k => !s.ruling.includes(k));
    const go = fork(f, [...L.map(k => [k, R.side(s) + s.riv[k].seats < MAJ ? 0.05 : (k === f.cold ? 0.1 : 0.75) * (1 - 0.8 * gap(s, r, k))]), ['me', !s.ally && fits(s) && s.m - (f.shy ?? -99) > 9 ? 0.55 + 0.5 * warm(s, r) + (R.side(s) + s.seats >= MAJ ? 0.25 : 0) : 0], ['alone', 0.5], ['snap', s.riv[r].wind > 4 && s.m - s.lastVote >= 10 ? 0.3 : 0]]); f.cold = null;
    if (go === 'me') { f.ask = { k: r, m: s.m, until: s.m + 3, full: R.side(s) + s.seats >= MAJ }; put(s, r, `${name(r)}、${s.party}に協力を打診か`, '与党は過半数に足りず、予算を通すための相手をさがしている。'); return out.push({ type: 'flux', what: 'ask', k: r, big: true }); }
    if (go === 'snap') return snap(s, out, 1); if (go === 'alone') { s.loose = s.m + 99; put(s, r, `${name(r)}、少数の与党のまま続ける`, '法案ごとに、賛成してくれる党をさがすことになる。'); return later(s, 'hunt', 4 + Math.floor(rnd(f) * 5)); }
    s.ruling.push(go); s.loose = -99; put(s, go, `${name(go)}、連立に加わる`, `${name(r)}は「${red(s, go).name}」について話し合うと約束した。与党は過半数を取り戻した。`); out.push({ type: 'flux', what: 'join', k: go, big: true });
  }
  function snap(s, out, sure) { // 勢いのある党首が、解散に踏み切るか
    const f = box(s), r = s.ruler; if (s.gov || s.called || !calm(s) || s.m - s.lastVote < 10) return; if (!sure && rnd(f) < 0.45) { put(s, r, `${sur(s, r)}、解散を見送る`, '「いまは仕事をする時だ」と話した。党内には、時期を逃したという声もある。'); return; }
    s.vote = s.m + 2; out.push({ type: 'dissolve', k: r }); const L = [0, 1, 2].filter(k => !s.ruling.includes(k)); if (L.length > 1 && rnd(f) < 0.45) { const d = fork(f, [['up', 0.35], ['down', 0.65]]) === 'up' ? span(f, 4, 13) : span(f, -16, -5); for (const k of L) s.riv[k].wind = clamp(s.riv[k].wind + d, -35, 35); put(s, L[0], `${L.map(name).join('と')}、選挙で手を組む`, d > 0 ? '2つの党の支持者が、同じ集会に並んだ。' : '急に決まった協力に、どちらの支持者からも戸惑う声が出ている。', d < 0); }
  }
  // ---- 与党からの話への返事 ----
  const WAYS = { help: '政策を1つ約束させて協力する', join: '連立に加わる', no: '断る' };
  const goods = s => (s.planks || []).map(id => PL[id]).filter(p => !s.kept?.[p.id]), vowOf = s => { const k = box(s).ask?.k ?? s.ruler, L = R.rivalPlanks(s)[k], l = goods(s); return l.find(p => !L.includes(p.issue + (p.side > 0 ? '-' : '+'))) || l[0] || null; };
  const askWhy = (s, how) => (!s.flux?.ask ? 'いまは話が来ていない' : how === 'help' && !vowOf(s) ? '先に公約を決めると選べる' : null);
  function reply(s, how) {
    const f = box(s), a = f.ask, w = askWhy(s, how); if (w) return w; if (!WAYS[how]) return '1つ選ぶ'; const r = a.k, p = f.p[r]; f.ask = null;
    if (how === 'help') { const q = vowOf(s); f.help = { k: r, id: q.id, at: s.m + 5 + Math.floor(rnd(f) * 5) }; s.hype = clamp(s.hype - 0.04, -0.6, 0.8); s.trust = clamp(s.trust + 0.01, 0, 1); p.rel = clamp(p.rel + 0.15, -1, 1); s.riv[r].wind = clamp(s.riv[r].wind + 2, -35, 35); s.loose = s.m + 99; put(s, r, `${s.party}、与党に協力へ`, `「${q.name}」を進めることが条件だ。`); return { kind: 'help', id: q.id }; }
    if (how === 'join') { R.joinRuling(s); if (R.side(s) >= MAJ) s.loose = -99; p.rel = clamp(p.rel + 0.25, -1, 1); s.unity = clamp(s.unity - span(f, 2, 9), 0, 100); put(s, r, `${s.party}、連立に加わる`, `${sur(s, r)}と並んで会見した。党内からは、期待と心配の両方の声が出ている。`); return { kind: 'join' }; }
    p.rel = clamp(p.rel - 0.12, -1, 1); s.hype = clamp(s.hype + span(f, 0.01, 0.07), -0.6, 0.8); put(s, r, `${s.party}、与党への協力を断る`, `${name(r)}は、別の相手をさがすことになる。`); f.cold = null; f.shy = s.m; later(s, 'after', 1); return { kind: 'no' };
  }
  function kept(s, out) { // 約束は、守られるとは限らない
    const f = box(s), h = f.help, r = h.k, q = PL[h.id]; f.help = null; if (s.gov) return; const go = s.ruler !== r ? 'gone' : fork(f, [['yes', 0.5 + 0.3 * warm(s, r)], ['half', 0.28], ['no', 0.27]]), p = f.p[r];
    if (go === 'yes') { const V0 = V(), id = q.law.find(x => V0.LAW[x] && !V0.LAW[x].ken && !s.nation?.laws?.[x] && !(V0.LAW[x].no && s.nation?.laws?.[V0.LAW[x].no])); if (id && s.nation) { V0.enact(s, V0.LAW[id], 'talk'); V0.deed(s, 'law', `${V0.LAW[id].name}（与党との約束）`, id); } s.trust = clamp(s.trust + 0.05, 0, 1); s.hype = clamp(s.hype + 0.05, -0.6, 0.8); p.rel = clamp(p.rel + 0.1, -1, 1); put(s, r, `「${q.name}」、前へ進む`, `${s.party}が協力の条件にしていた。与党が約束を守った形だ。`); }
    if (go === 'half') { s.trust = clamp(s.trust + 0.015, 0, 1); put(s, r, `「${q.name}」は一部だけ`, `与党は、残りを来年に話し合うとしている。${s.party}の支持者の受け止めは分かれた。`); }
    if (go === 'no') { const good = rnd(f) < 0.4; s.trust = clamp(s.trust - 0.02, 0, 1); s.hype = clamp(s.hype + (good ? 0.05 : -0.05), -0.6, 0.8); p.rel = clamp(p.rel - 0.35, -1, 1); put(s, r, `与党、「${q.name}」を先送り`, good ? `約束を破られた${s.party}に、同情する声が集まっている。` : `「だまされたほうも甘い」と、${s.party}にも厳しい声が向いている。`, true); }
    if (go === 'gone') put(s, r, `「${q.name}」の約束、白紙に`, '約束をした党が、政権から離れた。', true); out.push({ type: 'flux', what: 'kept', go, id: q.id, big: true, bad: go === 'no' || go === 'gone' }); if (minor(s) && !due(s, 'hunt')) later(s, 'hunt', 2);
  }
  // ---- 党首と会う。3か月に1度。うまくいくとは限らない ----
  const MEET = 200, meetWhy = s => (s.over || s.called ? 'いまは会えない' : s.m - box(s).met < 3 ? '党首と会えるのは、3か月に1度' : s.cash < MEET ? '資金が足りない' : null);
  function meet(s, k) {
    const w = meetWhy(s); if (w) return w; const f = box(s), p = f.p[k], n = warm(s, k); f.met = s.m; s.cash -= MEET; const go = fork(f, [['good', 0.45 + 0.3 * n], ['flat', 0.34], ['seen', 0.21]]), q = red(s, k);
    p.rel = clamp(p.rel + { good: span(f, 0.16, 0.34), flat: 0.03, seen: 0.14 }[go], -1, 1); if (go === 'seen') { s.hype = clamp(s.hype - 0.05, -0.6, 0.8); s.backing = clamp(s.backing - 2, 0, 100); put(s, k, `${s.party}の代表、${name(k)}の党首と会食`, '店を出る所を撮られた。支持者から「何を話したのか」と問い合わせが続いている。', true); }
    return { kind: 'meet', k, go, text: { good: say(f, [`話がはずみ、予定を1時間すぎた。「${q.name}」だけはゆずれないそうだ。`, `子どものころの話から、政策の話になった。「${q.name}」への思いが強い。`]), flat: say(f, ['お互いの考えを話して、予定の時間どおりに終わった。', '話はかみ合わなかったが、次も会うことになった。']), seen: '話はできたが、店を出る所を記者に撮られた。' }[go] };
  }
  // ---- 自分の党。離党は続くことがある ----
  function mine(s, n, out) {
    const f = box(s); f.out = f.out.filter(m => s.m - m < 10); f.out.push(s.m); const c = f.out.length; if (c < 2) return put(s, null, `${s.party}の議員${n}人が離党`, '「方針がちがう」と話した。党は、話し合いを続けるとしている。', true);
    s.hype = clamp(s.hype - Math.min(0.16, 0.045 * c), -0.6, 0.8); s.trust = clamp(s.trust - 0.012 * c, 0, 1); put(s, null, `${s.party}、離党がとまらず`, `10か月で${c}度目。「次は誰か」と、記者が事務所の前に集まっている。`, true); if (!due(s, 'chain')) later(s, 'chain', 1);
  }
  const heard = s => s.m - (s.last?.soothe ?? -99) <= 3; // 最近、党内の声を聞いた
  function chain(s, out) {
    const f = box(s), c = f.out.length, p = clamp(0.2 + 0.11 * c + (50 - s.unity) / 110 - (heard(s) ? 0.28 : 0), 0.05, 0.78); if (s.seats < 3) return;
    if (rnd(f) > p) { s.unity = clamp(s.unity + 4, 0, 100); return put(s, null, `${s.party}、離党の動きがおさまる`, heard(s) ? '代表が議員を1人ずつ訪ねた。残った議員は「もう一度やってみる」と話す。' : '残った議員だけで集まり、次の選挙を一緒に戦うことを確かめた。'); }
    const n = Math.min(s.seats - 1, Math.max(1, Math.round(s.seats * span(f, 0.03, 0.08)))), to = [0, 1, 2].sort((a, b) => warm(s, b) - warm(s, a))[0]; s.seats -= n; s.riv[to].seats += n; s.unity = clamp(s.unity - 3, 0, 100); s.backing = clamp(s.backing - 3, 0, 100); out.push({ type: 'leave', n, to, chain: 1 }); mine(s, n, out);
  }
  function own(s, out) { // 大きく負けた後の、自分の党
    const f = box(s), go = fork(f, [['bond', 0.25], ['quiet', 0.35], ['blame', 0.4]]); if (go === 'bond') { s.unity = clamp(s.unity + span(f, 4, 9), 0, 100); put(s, null, `${s.party}、負けてまとまる`, '「ここでやめたら、応援してくれた人に申し訳ない」。議員たちは翌朝から街頭に立った。'); }
    if (go === 'blame') { s.unity = clamp(s.unity - span(f, 6, 15), 0, 100); s.backing = clamp(s.backing - span(f, 3, 10), 0, 100); put(s, null, `${s.party}、敗北の責任を問う声`, '代表の進め方に、議員から不満が出ている。', true); if (s.gov && !s.gov.revolt && s.backing < 62 && calm(s) && rnd(f) < 0.5) { s.gov.revolt = s.m + 1; out.push({ type: 'gov:revolt' }); } }
  }
  const DO = { lead: (s, x, o) => newLead(s, x.k, o), blame: (s, x, o) => blame(s, x.k, o), revolt: (s, x, o) => revolt(s, x.k, o), bond: (s, x, o) => bond(s, o), hunt: (s, x, o) => hunt(s, o), snap: (s, x, o) => s.riv[s.ruler].wind > 2 && snap(s, o), chain: (s, x, o) => chain(s, o), own: (s, x, o) => own(s, o), after: (s, x, o) => hunt(s, o) };
  // 選挙の後。前より減った党では責任が問われ、勝った党首の足元は固まる
  function settle(s, was, now, upper) {
    const f = box(s), total = was.reduce((a, b) => a + b, 0) || 1; [0, 1, 2].forEach(k => { const a = was[k + 1], d = (now[k + 1] - a) / Math.max(total * 0.06, a), p = f.p[k]; p.hold = clamp(p.hold + (d < 0 ? d * (upper ? 110 : 85) : Math.min(20, d * 40)) + span(f, -6, 6), 0, 100); if (d < (upper ? -0.07 : -0.13) && !f.q.some(x => x.k === k && ['blame', 'revolt', 'lead'].includes(x.t))) later(s, 'blame', 1, { k }); else if (!s.gov && k === s.ruler && rnd(f) < 0.3) later(s, 'bond', 2); });
    if (was[0] > 4 && (now[0] - was[0]) / was[0] < (upper ? -0.08 : -0.15) && !due(s, 'own')) later(s, 'own', 1);
  }
  // 月に1回。ev=その月の出来事
  function tick(s, ev = []) {
    const f = box(s), out = []; if (s.over) return out; const now = seats(s), up = ups(s);
    if (f.lv !== s.lastVote) { f.lv = s.lastVote; f.ask = null; f.q = f.q.filter(x => !['hunt', 'snap', 'bond', 'after'].includes(x.t)); if (f.help) { f.help.at = Math.min(f.help.at, s.m); } settle(s, f.seat, now, false); } if (ev.some(e => e.type === 'upper')) settle(s, f.up, up, true); f.seat = now; f.up = up;
    for (const e of ev) { if (e.type === 'leave' && !e.chain) mine(s, e.n, out); if (e.type === 'split') { s.loose = s.m + 99; f.cold = e.k; put(s, e.k, `${name(e.k)}、連立を離れる`, '与党の支持が下がり、次の選挙を一緒には戦えないと伝えた。', true); if (!due(s, 'hunt')) later(s, 'hunt', 1); } if (e.type === 'gov:part') put(s, e.k, `${name(e.k)}、連立を離れる`, `「${red(s, e.k).name}」をめぐる話し合いは、まとまらなかった。`, true); if (e.type === 'dissolve') { f.ask = null; f.q = f.q.filter(x => !['hunt', 'snap', 'after'].includes(x.t)); } }
    if (f.ask && (s.gov || s.ally || s.called || !calm(s) || !s.ruling.includes(f.ask.k))) f.ask = null; if (f.ask && s.m >= f.ask.until) { put(s, f.ask.k, `${name(f.ask.k)}と${s.party}の話、立ち消えに`, '返事がないまま、話し合いの時期が過ぎた。'); f.ask = null; f.shy = s.m; later(s, 'hunt', 1); } if (f.help && s.m >= f.help.at) kept(s, out);
    f.p.forEach((p, k) => { p.hold = clamp(p.hold + (58 + s.riv[k].wind * 0.7 - p.hold) * 0.04 + span(f, -1.5, 1.5), 0, 100); p.rel *= 0.985; });
    if (!s.called) { // 前ぶれのない出来事。理由がなくても起きる
      const busy = k => f.q.some(x => x.k === k); f.p.forEach((p, k) => { if (busy(k)) return; const r = rnd(f); if (r < 0.0035) { put(s, k, `${name(k)}の${boss(s, k)}氏、突然の辞任`, say(f, ['体調を理由に挙げた。党の幹部も、当日の朝に知らされたという。', '過去の発言が問題になり、3日で退くことを決めた。']), true); later(s, 'lead', 1, { k }); } else if (p.hold < 27 && r < 0.09) { later(s, 'blame', 1, { k }); } });
      const a = s.gov?.ally?.[Math.floor(rnd(f) * (s.gov.ally.length || 1))]; if (a && rnd(f) < 0.03 + (s.planks?.includes(red(s, a.k).issue + (red(s, a.k).side > 0 ? '-' : '+')) ? 0.05 : 0)) { a.happy = clamp(a.happy - span(f, 8, 26), 0, 100); put(s, a.k, `連立の${name(a.k)}、政府に不満`, `「${red(s, a.k).name}」が進んでいないと、${sur(s, a.k)}が会見で話した。`, true); }
      if (s.m > 8 && rnd(f) < 0.006) { const ok = rnd(f) < 0.5; s.hype = clamp(s.hype + (ok ? 0.04 : -0.06), -0.6, 0.8); put(s, null, ok ? `${s.party}の古い動画が、急に広まる` : `${s.party}に、事実とちがううわさ`, ok ? '3年前の演説だという。なぜ今なのかは、誰にも分からない。' : '党は否定しているが、訂正の記事はあまり読まれていない。', !ok); }
      if (minor(s) && !s.ally && !f.ask && !f.help && !due(s, 'hunt') && !due(s, 'after')) { s.loose = s.m + 99; later(s, 'hunt', 1 + Math.floor(rnd(f) * 4)); }
    }
    if (!s.gov && s.ruling.length > 1 && !s.called && calm(s) && !due(s, 'bond') && rnd(f) < 0.016) later(s, 'bond', 1); // 与党どうしの行きちがい
    const L = f.q.filter(x => x.at <= s.m); f.q = f.q.filter(x => x.at > s.m); for (const x of L) if (!s.called || ['lead', 'blame', 'revolt'].includes(x.t)) DO[x.t]?.(s, x, out); R.balance(s); f.seat = seats(s); return out;
  }
  const view = s => [0, 1, 2].map(k => ({ k, name: name(k), color: R.RIVALS[k].color, boss: boss(s, k), seats: s.riv[k].seats, up: s.upper?.riv?.[k] || 0, side: s.gov ? (s.gov.ally.some(a => a.k === k) ? '与党' : '野党') : s.ruling.includes(k) ? '与党' : '野党', firm: firm(s, k), feel: feel(s, k), red: red(s, k).name }));
  return { box, tick, view, reply, askWhy, WAYS, vowOf, meet, meetWhy, MEET, warm, red, boss, settle, later };
})();
if (typeof module !== 'undefined') module.exports = FLUX;
