// 選挙と党の計算（第3版：47都道府県）。画面のことは知らない。お金は万円、1回進むと1か月。使い方は API.md
const CORE = (() => {
  const VERSION = 12; // 保存の形を変えたら上げる
  const C = {
    MAJ: 233, TOTAL: 465, SMD: 289, PR: 176, UP: 248, TERM: 48, YEAR: 2027,
    GRANT: 3150000,                                  // 政党交付金の総額（年315億円）。半分は議員の数、半分は得票の割合
    START: 12000, PEOPLE: 8, OPEN: 300, KEEP: 26, FULL: 1200, RAMP: 0.085,
    CAND: 250, LOC: 14, PAY: 2,                      // 地方選の候補1人の費用、1区あたりの地方議員の上限、当選後の月の負担
    RUN: 600, OWN: 600, BACK: 300, LIST: 3600,       // 小選挙区の候補1人の費用（うち供託金300）、比例の名簿の費用
    DUES: 0.17, ACT: 145, FOCUS: 15, TAU: 5, VIA: 1.3, DEAL: 0.65, INC: 1.4, GROW: 60, JOIN: 0.71,
  };
  const VOTE1 = 1; // 野党から始めた時の、最初の総選挙の月（1年目の2月）。その後の4月に統一地方選。1つずつ順に来る
  // 11の比例ブロック。名前, 比例の定数, 都市の度合い, 公約の好み
  const BLOCKS = [
    ['北海道', 8, 0.45, { tax: 1.1, edu: 1, def: 1, new: 0.9, old: 1, cut: 0.85 }], ['東北', 12, 0.25, { tax: 1.15, edu: 1, def: 1, new: 0.8, old: 1.15, cut: 0.85 }],
    ['北関東', 19, 0.5, { tax: 1.1, edu: 1.05, def: 1, new: 0.9, old: 1.05, cut: 1 }], ['南関東', 23, 0.8, { tax: 1, edu: 1.15, def: 1, new: 1.1, old: 0.85, cut: 1.05 }],
    ['東京', 19, 1, { tax: 0.95, edu: 1.15, def: 0.9, new: 1.25, old: 0.75, cut: 1.1 }], ['北陸信越', 10, 0.25, { tax: 1.1, edu: 1, def: 1.05, new: 0.85, old: 1.15, cut: 0.9 }],
    ['東海', 21, 0.55, { tax: 1.1, edu: 1.05, def: 1, new: 0.95, old: 1, cut: 1.05 }], ['近畿', 28, 0.75, { tax: 1, edu: 1.05, def: 0.95, new: 1.05, old: 0.85, cut: 1.25 }],
    ['中国', 10, 0.35, { tax: 1.05, edu: 1, def: 1.1, new: 0.85, old: 1.15, cut: 0.95 }], ['四国', 6, 0.25, { tax: 1.15, edu: 1, def: 1, new: 0.85, old: 1.1, cut: 0.9 }],
    ['九州', 20, 0.4, { tax: 1.05, edu: 1, def: 1.2, new: 0.85, old: 1.1, cut: 0.9 }],
  ].map(([name, pr, city, fit], id) => ({ id, name, pr, city, fit }));
  // 47都道府県（map.js と同じ順）。名前, ブロック, 小選挙区, 参院の改選数, 物価。鳥取・島根と徳島・高知は2県で1人（合区。0の県は with の県と票を合わせる）
  const PREFS = [['愛知', 6, 16, 4, 1.2], ['秋田', 1, 3, 1, 0.85], ['青森', 1, 3, 1, 0.85], ['千葉', 3, 14, 3, 1.25], ['愛媛', 9, 3, 1, 0.9], ['福井', 5, 2, 1, 0.9], ['福岡', 10, 11, 3, 1.1], ['福島', 1, 4, 1, 0.9], ['岐阜', 6, 5, 1, 0.95], ['群馬', 2, 5, 1, 0.95],
    ['兵庫', 7, 12, 3, 1.15], ['北海道', 0, 12, 3, 1], ['広島', 8, 6, 2, 1], ['茨城', 2, 7, 2, 0.95], ['石川', 5, 3, 1, 0.95], ['岩手', 1, 3, 1, 0.85], ['高知', 9, 2, 0, 0.85], ['香川', 9, 3, 1, 0.9], ['熊本', 10, 4, 1, 0.9], ['神奈川', 3, 20, 4, 1.35],
    ['鹿児島', 10, 4, 1, 0.85], ['京都', 7, 6, 2, 1.2], ['三重', 6, 4, 1, 0.95], ['宮城', 1, 5, 1, 1], ['宮崎', 10, 3, 1, 0.85], ['新潟', 5, 5, 1, 0.9], ['長野', 5, 5, 1, 0.9], ['奈良', 7, 3, 1, 1], ['長崎', 10, 3, 1, 0.85], ['沖縄', 10, 4, 1, 0.95],
    ['大阪', 7, 19, 4, 1.35], ['岡山', 8, 4, 1, 0.95], ['大分', 10, 3, 1, 0.85], ['佐賀', 10, 2, 1, 0.85], ['滋賀', 7, 3, 1, 1], ['島根', 8, 2, 0, 0.85], ['埼玉', 2, 16, 4, 1.2], ['静岡', 6, 8, 2, 1], ['栃木', 2, 5, 1, 0.95], ['東京', 4, 30, 6, 1.7],
    ['徳島', 9, 2, 1, 0.85], ['鳥取', 8, 2, 1, 0.85], ['富山', 5, 3, 1, 0.9], ['和歌山', 7, 2, 1, 0.9], ['山口', 8, 3, 1, 0.9], ['山梨', 3, 2, 1, 0.95], ['山形', 1, 3, 1, 0.85]]
    .map(([name, block, n, up, land], id) => ({ id, name, block, n, up, land, city: 0, fit: null }));
  PREFS[16].with = 40; PREFS[35].with = 41;
  for (const p of ['tax', 'edu', 'def', 'new', 'old', 'cut']) { const mean = PREFS.reduce((x, q) => x + BLOCKS[q.block].fit[p] * q.n, 0) / C.SMD; for (const b of BLOCKS) b.fit[p] = 1 + (b.fit[p] / mean - 1) * 0.8; } // どの公約も全国で見れば同じ強さ
  for (const q of PREFS) { q.city = Math.max(0, Math.min(1, BLOCKS[q.block].city * 0.5 + (q.land - 0.85) * 0.75)); q.fit = BLOCKS[q.block].fit; } BLOCKS.forEach(b => { b.prefs = PREFS.filter(q => q.block === b.id).map(q => q.id); b.n = b.prefs.reduce((x, i) => x + PREFS[i].n, 0); });
  const POLICY = { grow: '経済を成長させる', edu: '教育を無償にする', tax: '消費税を下げる', care: '社会保障を厚くする', def: '防衛力を強める', peace: '防衛費を抑え、外交へ' }; // 始めの旗。new・old・cut は前の保存のために計算だけ残す
  // 有権者の4つの層。share=[地方での割合, 都市での割合]、turn=投票に行く割合
  const LAYERS = [{ id: 'local', name: '地元のつながり', share: [0.4, 0.2], turn: 0.68 }, { id: 'group', name: '団体', share: [0.18, 0.13], turn: 0.76 }, { id: 'float', name: '無党派・ネット', share: [0.25, 0.42], turn: 0.43 }, { id: 'issue', name: '政策重視', share: [0.17, 0.25], turn: 0.6 }];
  // 力の入れ方。0〜4の段階と、毎月の費用（党の大きさで増える）
  const EFFORT = { local: { name: '地方議員', cost: [0, 40, 120, 350, 1000] }, media: { name: '発信', cost: [0, 100, 350, 1000, 2600] }, group: { name: '団体', cost: [0, 80, 250, 600, 1500] }, policy: { name: '政策', cost: [0, 80, 300, 800, 2000] } };
  const RUNRATE = [0, 0.03, 0.065, 0.1, 0.14];       // ふだんの地方選に、支部1つが1か月に出す候補の数
  // 団体。w=票の大きさ, city=都市寄りか, pay=毎月の寄付, law=望む法律, not=反対する法律（gov.js の番号）, vs=ぶつかる団体
  const GROUPS = {
    biz: { name: '経済団体', w: 0.9, city: 0.6, pay: 1200, law: 'plant', not: 'wage', vs: ['labor', 'civic'] }, labor: { name: '労働団体', w: 1, city: 0.6, pay: 700, law: 'rest', not: 'hours', vs: ['biz'] },
    farm: { name: '農業団体', w: 0.9, city: 0, pay: 400, law: 'move', not: 'loose', vs: ['civic'] }, med: { name: '医療・福祉団体', w: 0.9, city: 0.4, pay: 700, law: 'child', not: 'old70', vs: [] }, civic: { name: '市民団体', w: 0.6, city: 0.9, pay: 150, law: 'money', not: 'spy', vs: ['biz', 'farm'] },
  };
  // 他党3つ。m=1区あたりの党員, loc=1区あたりの地方議員, media/issue/group=層への届き方, stand=候補者の強さ, city=都市に強いか
  const RIVALS = [
    { name: '大樹党', color: '#e0573e', style: 'local', desc: '地方議員と団体', off: 1, m: 800, loc: 5, media: 0.62, issue: 0.58, group: 0.9, stand: 1.02, city: -0.25 },
    { name: '青空党', color: '#3f7fd6', style: 'labor', desc: '商工団体と地方の首長', off: 0.8, m: 300, loc: 2.4, media: 0.5, issue: 0.52, group: 0.8, stand: 0.91, city: 0 },
    { name: '革進党', color: '#e2a61f', style: 'media', desc: '発信と世論', off: 0.45, m: 200, loc: 0.6, media: 0.62, issue: 0.42, group: 0.12, stand: 0.62, city: 0.3 },
  ];
  // 他党の地盤。大樹党は農業の多い西と日本海側、青空党は工場の多い県と北、革進党は若い人の多い大都市。数字は届き方の倍率（始める時に少し揺れ、全国の平均は1に保つ）
  const ROOT = [];
  const LAND = { west: ['愛媛', '福井', '石川', '高知', '香川', '熊本', '鹿児島', '宮崎', '長崎', '佐賀', '島根', '徳島', '鳥取', '富山', '和歌山', '山口', '山形', '岐阜', '奈良'], work: ['北海道', '青森', '秋田', '宮城', '茨城', '栃木', '静岡', '三重', '広島', '岡山', '大分', '滋賀'], town: ['東京', '神奈川', '京都', '福岡'] };
  PREFS.forEach((q, a) => { const on = k => LAND[k].includes(q.name); ROOT[a] = [on('west') ? 1.12 : on('work') ? 0.82 : on('town') ? 0.8 : 1, on('work') ? 1.45 : on('west') ? 0.85 : on('town') ? 0.9 : 1, on('town') ? 2.15 : on('west') ? 0.8 : on('work') ? 0.85 : 1]; });
  const OTHER = [0.3, 0.35, 0.42, 0.38], OSTAND = 0.55;  // その他（無所属や小さな党）。票は取るが議席には数えない
  const MINIS = [['地域の声', 1, 11, 6], ['くらし連合', 3, 36, 8], ['あすの会', 5, 39, 8], ['西風の会', 9, 30, 14], ['広場の会', 16, 19, 18], ['結びの党', 28, 0, 26]].map(([name, seats, pref, offices], id) => ({ id, name, seats, pref, offices }));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sum = a => { let t = 0; for (const v of a) t += v; return t; }, KEYS = ['local', 'media', 'group', 'policy'];
  function rnd(s) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  const noise = s => (rnd(s) + rnd(s) + rnd(s) - 1.5) / 1.5;
  const pick = (s, w) => { let r = rnd(s) * sum(w); for (let i = 0; i < w.length; i++) if ((r -= w[i]) < 0) return i; return w.length - 1; };
  const lack = '資金が足りない', spend = (s, c) => { s.cash -= c; s.pub = clamp(s.pub - c, 0, Math.max(0, s.cash)); }; // 費用は交付金から先に使う。返済に使えるのは残りの自前のお金だけ

  // ---- 県。p[県] = { me: {off 支部, m 党員, loc 地方議員, focus}, riv: [{off, m, loc}×3] } ----
  const offices = s => { let n = 0; for (const x of s.p) n += x.me.off; return n; }, members = s => { let n = 0; for (const x of s.p) n += x.me.m; return n; }, locals = s => { let n = 0; for (const x of s.p) n += x.me.loc; return n; };
  const holds = (s, a) => [s.p[a].me.off, ...s.p[a].riv.map(r => r.off)], focused = s => s.p.filter(x => x.me.focus).length;
  const target = (s, a, cr = careOf(s), dn = dense(s, a)) => C.FULL * fitOf(s, PREFS[a]) * (s.alone ? 1 : 0.8 + 0.35 * dn) * (a === s.home ? 1.3 : 1) * (0.4 + 0.6 * s.aware) * (1 + 0.4 * s.hype) * (0.7 + 0.3 * s.eff.local) * (s.alone ? 1 : carePow(cr)); // 支部1つに集まる党員
  const rivAt = (k, q) => ({ m: RIVALS[k].m * (1 + RIVALS[k].city * (q.city - 0.5) * 1.6), loc: RIVALS[k].loc * (1.45 - q.city * 0.9) });
  // 区ごとの色合い。局の番号 salt で決まり、変わらない
  let salted = null, spread = null; const SP = s => { if (salted !== s.salt) { const t = { seed: s.salt }; spread = PREFS.map(q => Array.from({ length: q.n }, () => [0, 1, 2, 3].map(() => Math.exp(noise(t) * 0.55)))); salted = s.salt; } return spread; };

  function newGame({ party = '新政党', home = 39, policy = 'tax', seed = Date.now() | 0 } = {}) {
    const s = { v: VERSION, seed, salt: seed, party, policy, home, m: 0, cash: C.START, pub: 0, people: C.PEOPLE, eff: { local: 1, media: 1, group: 0, policy: 1 }, pacts: [], aware: 0.03, trust: 0.08, hype: 0.1, hope: 12, poll: 0.5, polls: [], tired: 0, unity: 80, backing: 72, depend: 0, chief: 32, heat: 0,
      gov: null, mood: 0, areaMood: PREFS.map(() => 0), built: PREFS.map(() => []), industry: PREFS.map(() => null), hands: 12, acted: 0, upper: { me: 0, riv: [0, 0, 0], cls: null }, riv: RIVALS.map(() => ({ seats: 0, wind: 0 })), ruler: 0, ruling: [], partner: [], loose: -99, deal: null,
      p: PREFS.map(q => ({ me: { off: 0, m: 0, loc: 0, focus: false }, riv: RIVALS.map((r, k) => { const z = rivAt(k, q); return { off: Math.round(q.n * r.off), m: 0, loc: z.loc * q.n }; }) })),
      seats: 0, share: 0, votes: { smd: 0, pr: 0, up: [[0, 0], [0, 0]] }, grant: 0, debt: 0, lend: [], credit: 1, late: 0, base: 3, vote: VOTE1, lists: [], /* はじめての総選挙は、小選挙区だけで戦う */ lastVote: -11, joined: 0, merged: [], kin: 0, gone: 0, win: '', spot: null, stand: null, pool: 4, ally: 0, short: 0, income: 0, last: {}, hist: [], books: null, over: null, won: false, news: [] };
    s.p.forEach((x, a) => x.riv.forEach((r, k) => { const z = rivAt(k, PREFS[a]), e = 0.8 + rnd(s) * 0.4; r.m = Math.round(z.m * PREFS[a].n * e); r.loc = Math.round(r.loc * (0.8 + rnd(s) * 0.4)); r.root = ROOT[a][k] * (0.92 + rnd(s) * 0.16); }));
    for (const k of [0, 1, 2]) { const mean = sum(s.p.map((x, a) => x.riv[k].root * PREFS[a].n)) / C.SMD; for (const x of s.p) x.riv[k].root /= mean; }
    s.riv.forEach((x, k) => { x.tide = noise(s) * [20, 14, 14][k] - [12, 0, 0][k]; }); const r = count(s, 0, 0, s); s.win = r.win; s.riv.forEach((x, k) => { x.seats = r.riv[k]; }); balance(s); formRuling(s); for (const c of [0, 1]) upperVote(s, c, true);
    s.p[home].me = { off: 2, m: 300, loc: 1, age: 0, focus: false }; s.poll = count(s).pr * 100; return s;
  }

  // 与党から始める時の値をまとめて入れる。衆議院は過半数を少しこえ、参議院は足りない。政府のこと（s.gov など）は GOV が入れる
  function rulingStart(s) {
    PREFS.forEach((q, a) => { const off = Math.round(q.n * (a === s.home ? 0.9 : 0.66)); s.p[a].me = { off, m: off * 1150, loc: off * 6, age: 90, focus: false }; s.p[a].riv[0].m *= 0.3; s.p[a].riv[0].loc *= 0.3; });
    Object.assign(s, { cash: 300000, pub: 100000, people: 40, eff: { local: 2, media: 3, group: 2, policy: 2 }, aware: 0.9, trust: 0.65, hype: 0.1, hope: 55, unity: 75, backing: 68, mood: 0, lastVote: s.m - 11, vote: s.m + 37, chief: s.m + 24, won: true, ally: 0, pacts: ['biz', 'farm', 'med'].map(id => ({ id, name: GROUPS[id].name, rel: 0.55, law: GROUPS[id].law, not: GROUPS[id].not, since: s.m - 30 })) });
    s.hands = handGoal(s); s.hands = Math.max(s.hands, offices(s)); s.seats = 244; [104, 70, 47].forEach((n, k) => { s.riv[k].seats = n; s.riv[k].wind = 0; s.riv[k].tide = (s.riv[k].tide || 0) * 0.5 + (k ? 0 : 5); }); s.upper = { me: 114, riv: [62, 42, 30], cls: null }; balance(s); s.ruler = topRival(s); s.ruling = []; { const t = { ...s, seed: s.salt }; s.win = t.win = ''; s.win = count(t, 0, 0, t).win; }
    const e = count(s); s.votes = { smd: e.smdShare, pr: e.pr, up: [[e.smdShare, e.pr], [e.smdShare, e.pr]] }; setGrant(s); s.poll = e.pr * 100; s.polls = [s.poll]; return s;
  }

  // ---- 議席。4党の合計をいつも465にする ----
  const topRival = s => s.riv.reduce((t, r, k) => (r.seats > s.riv[t].seats ? k : t), 0);
  function balance(s) { let d = C.TOTAL - s.seats - sum(s.riv.map(r => r.seats)); while (d) { const r = s.riv[topRival(s)], n = d > 0 ? d : Math.max(d, -Math.max(1, Math.ceil(r.seats / 30))); if (r.seats + n < 0) break; r.seats += n; d -= n; } }
  const side = s => sum(s.ruling.map(k => s.riv[k].seats)) + (s.ally > 0 && !s.gov ? s.seats : 0); // 野党の時の与党側の議席。自分が連立に入っていれば自分も数える
  function formRuling(s) { const was = s.ruler; s.ruler = topRival(s); if (was !== s.ruler || s.gov) s.since = s.m; // 同じ党が続くほど、政権への飽きが強くなる
    s.ruling = [s.ruler]; s.loose = -99; const rest = [0, 1, 2].filter(k => k !== s.ruler).sort((a, b) => s.riv[a].seats - s.riv[b].seats), one = rest.find(k => side(s) + s.riv[k].seats >= C.MAJ); if (side(s) < C.MAJ) s.ruling.push(...(one === undefined ? rest : [one])); }

  // ---- 票。有権者を4つの層に分け、各党の届き方の比で分ける。小選挙区ではさらに候補者の強さがかかり、勝ち目のうすい候補からは票が離れる ----
  const org = (m, loc) => 1 - Math.exp(-(m / 900 + loc / 6));   // 1区あたりの党員と地方議員 → 地元への届き方
  const pull = (s, q) => { let g = 0; for (const p of s.pacts) { const t = GROUPS[p.id]; g += p.rel * t.w * (1 - Math.abs(t.city - q.city) * 0.6); } return g; };
  const ripe = me => 0.62 + 0.38 * Math.min(1, (me.age ?? 90) / C.GROW); // 支部を置いてからの年数。候補者が地元に知られるまで約5年
  const standOf = (o, me, branch) => (branch ? 0.62 + 0.35 * o + (me.focus ? 0.06 : 0) : 0.72);
  // 県の票の割合。返す: { pr:[5], own:[5] 支部のある区, none:[5] 候補だけの区, blank:[5] 候補なしの区, ways:[4] 自分の比例票の層ごとの内訳 }
  function mix(s, a, my, rw, runs, cache) {
    const q = PREFS[a], x = s.p[a], me = x.me, f = me.off / q.n, o = me.off ? org(me.m / me.off, me.loc / me.off) : 0, g = cache.g[a], air = my * Math.exp((s.areaMood?.[a] || 0) * 0.03) * (1 + (s.drive?.lift?.[a] || 0)) * fitOf(s, q) * (a === s.home ? 1.25 : 1); // drive=代表の活動と、政策への共感（drive.js）
    const pr = [0, 0, 0, 0, 0], own = [0, 0, 0, 0, 0], none = [0, 0, 0, 0, 0], blank = [0, 0, 0, 0, 0], ways = [0, 0, 0, 0], know = 0.4 + 0.6 * Math.min(1, s.aware * 3), so = standOf(o, me, true) * ripe(me), sn = standOf(0, me, false); let all = 0;
    for (let L = 0; L < 4; L++) {
      const y = LAYERS[L], ai = air * cache.v.tilt[L], sz = (y.share[0] + (y.share[1] - y.share[0]) * q.city) * y.turn, h = cache.h; all += sz;
      const base = L === 0 ? 0.01 + 0.05 * s.aware : L === 1 ? 0.012 + g * 0.95 : L === 2 ? 0.006 + 1.3 * s.aware * cache.open : 0.006 + s.trust * (0.15 + 0.95 * s.aware) + 0.08 * s.aware, field = 0.1 * (0.5 + 0.9 * cache.d[a]) / (1 + 1.4 * s.aware * s.aware) * runs * know * cache.w; // field=候補者が街を歩くと比例の票も増える
      const oo = L === 0 ? 1.4 * o * know : 0, m1 = (base + field + oo * f) * ai, mo1 = (base * (L === 1 ? 0.7 + 0.3 * o : 1) + field + oo) * ai, mn1 = (base * (L === 1 ? 0.7 : 1) + field) * ai;
      for (let k = 0; k < 3; k++) { const R = RIVALS[k], r = x.riv[k]; h[k] = (L === 0 ? 1.4 * org(r.m / q.n, r.loc / q.n) : (L === 1 ? R.group * (k < 2 ? 1 - 0.15 * g : 1) : L === 2 ? R.media : R.issue) * (1 + R.city * (q.city - 0.5))) * rw[k] * (r.root ?? 1); }
      const ot = OTHER[L] * (1 - (s.gone || 0)), tp = h[0] + h[1] + h[2] + ot, c0 = h[0] * RIVALS[0].stand, c1 = h[1] * RIVALS[1].stand, c2 = h[2] * RIVALS[2].stand, c3 = ot * OSTAND, tc = c0 + c1 + c2 + c3; const kin = my > 0 ? (s.kin || 0) * tp : 0, m0 = m1 + kin, mo = mo1 + kin, mn = mn1 + kin; // kin=合流した党についてきた票
      const add = (out, mine, t, r0, r1, r2, r3) => { const u = sz / (t + mine); out[0] += mine * u; out[1] += r0 * u; out[2] += r1 * u; out[3] += r2 * u; out[4] += r3 * u; };
      add(pr, m0, tp, h[0], h[1], h[2], ot); ways[L] = sz * m0 / (tp + m0); add(own, mo * so * cache.k, tc, c0, c1, c2, c3); add(none, mn * sn * cache.k * cache.n, tc, c0, c1, c2, c3); add(blank, 0, tc, c0, c1, c2, c3);
    }
    for (const v of [pr, own, none, blank, ways]) for (let i = 0; i < v.length; i++) v[i] /= all; return { pr, own, none, blank, ways, f };
  }
  const cacheOf = s => ({ k: skilled(s), n: 1 + 0.3 * betLv(s, 'ready'), w: 1 + 3.5 * ((s.surge ? s.surge.v : 0) + (s.wave ? 0.5 * s.wave.v : 0)) * betLv(s, 'ready'), d: PREFS.map(q => dense(s, q.id)), v: voteOf(s), g: PREFS.map(q => pull(s, q)), h: [0, 0, 0], open: Math.max(0.2, 1 + s.hype * 0.6) * (1 - 0.08 * s.pacts.length) });
  const airOf = (s, wind = 0) => voteOf(s).boost * Math.exp(wind / 100 + (s.mood || 0) * 0.03) * (s.torn && s.torn.until > s.m ? 1 - s.torn.k : 1); // torn=分かれた党と票を分け合う分
  // 注目の候補者（star.js）。県ごとに、支部のある区の先頭から当てる。v=その人についてくる票（区の票に対する割合）
  const starMap = s => { const m = {}; for (const x of s.star.list) (m[x.a] = m[x.a] || []).push(x); return m; };
  // extra=支部のない区に立てる人数, wind=自分への風（%）, dice=乱数を使う時の s（使わなければ予想）
  function count(s, extra = 0, wind = 0, dice = null) {
    const nOff = offices(s), free = C.SMD - nOff, list = Array.isArray(extra) ? extra : null, run = free && !list ? Math.round(clamp(extra, 0, free)) : 0, sp = SP(s), cache = cacheOf(s), tot = [0, 0, 0, 0], by = [], bv = BLOCKS.map(() => [0, 0, 0, 0, 0]), ways = [0, 0, 0, 0], prefVotes = []; const S = s.star?.list.length && wind > SKIP / 2 ? starMap(s) : null, star = {}, near = []; let eye = null, win = '', at = 0, seen = 0, did = 0, lost = 0, smdV = 0, prV = 0;
    const Q = s.pal && s.pal.until > s.m ? s.pal.k + 1 : 0, O = s.only || null, my = airOf(s, wind) * (dice ? Math.exp(noise(dice) * (0.06 + 0.8 * s.aware * s.eff.media / 4)) : 1), rw = s.riv.map(r => Math.exp((r.wind + (r.tide || 0)) / 100 + (dice ? noise(dice) * 0.05 : 0))), D = s.deal, sm = [0, 0, 0, 0, 0], e = [0, 0, 0, 0];
    for (const q of PREFS) {
      const a = q.id, x = s.p[a], me = x.me, fr = q.n - me.off; let run0 = 0; const s0 = seen; seen += fr; if (list) run0 = Math.round(clamp(list[a] || 0, 0, fr)); else if (run) run0 = Math.floor(seen * run / free) - Math.floor(s0 * run / free);
      const sw = O ? O.sw[a] : 0, off = O && !O.on[q.block], M = mix(s, a, my * (O && !off ? O.k : 1) * (dice ? 1 + noise(dice) * 0.05 : 1), rw, (me.off + run0) / q.n, cache), smd = [0, 0, 0, 0];
      for (let i = 0; i < q.n; i++) {
        const own = i < me.off - sw, stand = own || (i >= me.off && i < me.off + run0), src = own ? M.own : stand ? M.none : M.blank, v = sp[a][i]; let t = 0, tie = false; const held = +(s.win?.[at++] ?? 9); if (D && own) { tie = Math.floor((did + 1) * D.n / nOff) > Math.floor(did * D.n / nOff); did++; } // 調整した区では、相手が候補を立てず、その票の一部が来る
        for (let p = 0; p < 5; p++) sm[p] = src[p] * (p < 4 ? v[p] * (dice ? 1 + noise(dice) * 0.08 : 1) : 1); if (held < 4) sm[held] *= C.INC; if (Q && own && !tie) sm[0] += sm[Q] * (large(s) ? 0.016 : 0.02); if (tie) { sm[0] += sm[D.k + 1] * (Q === D.k + 1 ? 0.8 : C.DEAL); sm[D.k + 1] = 0; }
        const Z = own && S && S[a]?.[i]; if (Z) { const all = sum(sm); sm[0] += Z.v * (all - sm[0]); }
        let raw = 0; for (let p = 0; p < 5; p++) raw += sm[p]; for (let p = 0; p < 5; p++) { sm[p] = Math.pow(sm[p] / raw, C.VIA); t += sm[p]; } for (let p = 0; p < 5; p++) sm[p] *= 100 / t; smdV += sm[0]; if (!own && stand && sm[0] < 10) lost++; if (own && sm[0] < 10) lost++;
        if (dice) { let w = 0, best = -1e9, next = -1e9, foe = 1, z0 = null; for (let p = stand && sm[0] ? 0 : 1; p < 4; p++) { const z = sm[p] - C.TAU * Math.log(-Math.log(rnd(dice) * 0.999998 + 1e-6)); if (!p) z0 = z; if (z > best) { next = best; foe = w; best = z; w = p; } else if (z > next) { next = z; foe = p; } } smd[w]++; win += w; const gap = z0 === null ? null : w ? best - z0 : best - next; if (gap !== null) near.push({ a, i, won: !w, gap, foe: (w || foe) - 1, star: Z ? Z.i : null }); if (Z) { star[Z.i] = starSeat(sm, w); if (gap !== null) star[Z.i].them = sm[0] + (w ? gap : -gap); } } // near=勝敗を決めた数字での差（ポイント）
        else { let z = 0; for (let p = 0; p < 4; p++) z += e[p] = p || (stand && sm[0]) ? Math.exp((sm[p] - 50) / C.TAU) : 0; for (let p = 0; p < 4; p++) smd[p] += e[p] / z; if (stand && s.aim && s.aim.a === a && s.aim.i === i) eye = starSeat(sm); if (Z) star[Z.i] = { p: e[0] / z, ...starSeat(sm) }; }
      }
      let w = 0; for (let p = 1; p < 4; p++) if (smd[p] > smd[w] || (smd[p] === smd[w] && M.pr[p] > M.pr[w])) w = p; by.push({ id: a, name: q.name, seats: smd[0], riv: smd.slice(1), winner: w ? w - 1 : 'me' }); for (let p = 0; p < 4; p++) tot[p] += smd[p];
      for (let p = off ? 1 : 0; p < 5; p++) bv[q.block][p] += M.pr[p] * q.n; for (let L = 0; L < 4; L++) ways[L] += M.ways[L] * q.n / C.SMD; if (!off) prV += M.pr[0] * q.n; prefVotes.push(M.pr);
    }
    const smdSeats = tot[0], blocks = BLOCKS.map(b => { const w = dhondt(bv[b.id].slice(0, 4), b.pr); for (let p = 0; p < 4; p++) tot[p] += w[p]; let t = 0; for (let p = 1; p < 4; p++) if (w[p] > w[t]) t = p; return { id: b.id, name: b.name, seats: w[0], riv: w.slice(1), winner: t ? t - 1 : 'me', v: bv[b.id].slice(0, 4) }; });
    return { seats: tot[0], riv: tot.slice(1), smd: smdSeats, prSeats: tot[0] - smdSeats, pr: prV / C.SMD, smdShare: smdV / 100 / C.SMD, by, blocks, ways, prefVotes, lost, win, star, near, eye };
  }
  const starSeat = (sm, w = null) => { let f = 1; for (let p = 2; p < 4; p++) if (sm[p] > sm[f]) f = p; if (w) f = w; return { me: sm[0], foe: f - 1, them: sm[f], ...(w === null ? {} : { won: w === 0 }) }; };
  function dhondt(v, n) { const w = v.map(() => 0); for (let j = 0; j < n; j++) { let t = 0; for (let k = 1; k < v.length; k++) if (v[k] / (w[k] + 1) > v[t] / (w[t] + 1)) t = k; w[t]++; } return w; }
  // 県の得票の見込み（%）[自分, 他党0, 1, 2, その他]。kind='smd' なら、支部のある区での小選挙区（支部がなければ自分は0）
  function shares(s, a, kind = 'pr') { const M = mix(s, a, airOf(s), s.riv.map(r => Math.exp((r.wind + (r.tide || 0)) / 100)), s.p[a].me.off / PREFS[a].n, cacheOf(s)); if (kind === 'pr') return M.pr.map(v => v * 100); const w = (s.p[a].me.off ? M.own : M.blank).map(v => Math.pow(v, C.VIA)), t = sum(w); return w.map(v => v / t * 100); }
  const leader = (s, a) => { const h = shares(s, a); let t = 0; for (let k = 1; k < 4; k++) if (h[k] > h[t]) t = k; return t ? t - 1 : 'me'; };
  // この県の地盤。他党の強弱が、各党の比例の得票率を何ポイント動かしているか。[自分, 他党0, 1, 2, その他]、足すと0。自分がプラスなら入りやすい県
  const plain = (s, a) => ({ ...s, p: s.p.map((x, i) => (i === a ? { ...x, riv: x.riv.map(r => ({ ...r, root: 1 })) } : x)) });
  function ground(s, a) { const v = shares(s, a), w = shares(plain(s, a), a); return v.map((x, i) => x - w[i]); }
  // 自分の比例票がどこから来ているか。[{key, label, v:%}]、足すと100
  const WAY = [['local', '地方議員と支部'], ['group', '団体'], ['media', '発信'], ['policy', '政策']];
  function sources(s) { const w = count(s).ways, t = sum(w); return WAY.map(([key, label], i) => ({ key, label, v: w[i] / t * 100 })); }

  // ---- 参議院。3年ごとの7月に半分の124（選挙区74、比例50）を選び直す ----
  const UTONES = ['1人しか当選しない県で、接戦が多い', '投票に行く人が少なく、地方の組織の力が出やすい', '全国に通じる話題が多く、比例の票が動きやすい'], upTone = (s, i) => (s.upTone === i ? 1 : 0);
  const large = s => !!s.gov || s.seats >= 60; // 選挙区の候補を全国に立てる大きな党
  function upperCalc(s, way = null, dice = false, ran = true) { const big = large(s); // way: own 選挙区にも, deal 1人区をゆずり合う, pr 比例に絞る, null 決めていない
    const z = () => (dice ? noise(s) : 0), t = way === 'own' ? { ...s, aware: s.aware } : s, r = count(t, 0, z() * 6), k0 = way === 'deal' ? upperFriend(s) + 1 : 0, f = way === 'own' ? (big ? 1.12 : 1.25) * (1 + 0.1 * upTone(s, 1)) : way === 'pr' ? (big ? 1 : 0.3) : 1; let one = 0;
    const V = r.prefVotes.map((v, a) => { const o = s.p[a].me.off / PREFS[a].n; return v.slice(0, 4).map((x, k) => x * PREFS[a].n * (k ? RIVALS[k - 1].stand : ran ? (0.35 + 0.65 * o) * f : 0)); });
    PREFS.forEach((q, a) => { if (q.with !== undefined) V[a].forEach((x, k) => { V[q.with][k] += x; }); }); if (big && way === 'pr' && ran) V.forEach(v => { if (v[0] < Math.max(v[1], v[2], v[3]) * 0.9) v[0] *= 0.4; }); if (k0 && ran) PREFS.map((q, a) => [a, V[a][0] / (V[a][k0] + 1e-9)]).filter(x => PREFS[x[0]].up === 1).sort((x, y) => y[1] - x[1]).forEach(([a], i, L) => { if (i < L.length * (big ? 0.72 : 0.4)) { V[a][0] += V[a][k0] * (big ? 0.4 : 0.65) * (1 + 0.6 * upTone(s, 0)); V[a][k0] = 0; } else { V[a][k0] += V[a][0] * 0.65; V[a][0] = 0; } });
    const nat = [0, 1, 2, 3].map(k => (k || ran ? sum(r.prefVotes.map((v, a) => v[k] * PREFS[a].n)) * (k ? 1 : way === 'pr' ? (big ? 1.02 : 1.08) + 0.06 * upTone(s, 2) : way === 'own' ? 1.03 : 1) : 0)), w = dhondt(nat, 50); let mine = 0, all = 0;
    PREFS.forEach((q, a) => { if (!q.up) return; const v = V[a].map(x => Math.pow(x, q.up === 1 ? 1.5 : 1.15) * (1 + z() * 0.25)); if (dice || q.up > 1) dhondt(v, q.up).forEach((x, k) => { w[k] += x; }); else { const e = v.map(x => Math.pow(x, 5)), T = sum(e); e.forEach((x, k) => { w[k] += x / T; }); } mine += V[a][0]; all += sum(V[a]) / 0.85; }); return { w, mine, all, r }; // 選挙区は、その県の支部の広さがものを言う
  }
  function upperVote(s, c, first) {
    const u = s.upper, now = [u.me, ...u.riv]; if (!u.cls || now.some((n, k) => n !== u.cls[0][k] + u.cls[1][k])) { let odd = C.UP / 2 - sum(now.map(n => n >> 1)); const half = now.map(n => (n >> 1) + (n % 2 && odd-- > 0 ? 1 : 0)); u.cls = [half, now.map((n, k) => n - half[k])]; } // 他から書きかえられた時は半分ずつに分け直す
    const way = first ? null : s.upperWay || null, cost = way ? upperCost(s, way) : C.LIST + over(s) * BIG.up, ran = !first && s.cash >= C.LIST; if (ran) spend(s, Math.min(s.cash, cost)); s.upperWay = null; const { w, mine, all, r } = upperCalc(s, way, true, ran, first); s.upTone = null;
    if (!first) s.votes.up = [s.votes.up[1], [ran ? mine / all : 0, ran ? r.pr : 0]]; u.cls[c] = w; u.me = u.cls[0][0] + u.cls[1][0]; u.riv = [1, 2, 3].map(k => u.cls[0][k] + u.cls[1][k]); const V = [0, 1, 2, 3].map(k => sum(r.prefVotes.map((x, a) => x[k] * PREFS[a].n))); return { won: w, ran, pr: ran ? r.pr : 0, prs: V.map((x, k) => (k ? r.pr * x / (V[0] || 1) : ran ? r.pr : 0)) }; // prs=各党の比例の得票率
  }
  const nextUpper = s => s.m + 36 - (s.m + 18) % 36, nextLocal = s => s.m + 48 - (s.m + 45) % 48; // 次の参院選、次の統一地方選の月
  // ---- 交付金。要件は、国会議員5人、または1人と得票2%。得票の割合は4つの選挙（衆院の小選挙区と比例、参院の選挙区と比例）の平均 ----
  const isParty = (seats, share) => seats >= 5 || (seats >= 1 && share >= 0.02);
  const grantOf = (seats, share, up = 0) => (isParty(seats + up, share) ? C.GRANT / 2 * ((seats + up) / (C.TOTAL + C.UP) + share) : 0);
  const share4 = v => (v.smd + v.pr + (v.up[0][0] + v.up[1][0]) / 2 + (v.up[0][1] + v.up[1][1]) / 2) / 4, bestV = v => Math.max(v.smd, v.pr, ...v.up.flat()), upMe = s => (s.upper ? s.upper.me : 0);
  const grantBy = (s, seats, v) => (isParty(seats + upMe(s), bestV(v)) ? C.GRANT / 2 * ((seats + upMe(s)) / (C.TOTAL + C.UP) + share4(v)) : 0), qualified = s => isParty(s.seats + upMe(s), bestV(s.votes));
  function setGrant(s) { s.share = share4(s.votes); s.grant = grantBy(s, s.seats, s.votes); }

  // ---- 毎月の収支 ----
  const size = s => 1 + offices(s) / 60 + (s.seats + upMe(s)) / 10;
  const effortCost = (s, k, n = s.eff[k]) => EFFORT[k].cost[n] * size(s);
  const power = s => 5 + Math.min(5, Math.floor(Math.sqrt(s.seats) / 2));          // 同時に入れられる力の合計。議席が増えると手が増える
  // 大きな党だけにかかる経費。議員が80人をこえた分に、政策の部局・秘書・各地の事務所の費用と、全国の選挙運動の費用がかかる
  const BIG = { act: 27, run: 1850, up: 450 }, over = s => Math.max(0, s.seats + upMe(s) - 80);
  const hq = n => 40 + 3 * Math.pow(n, 1.5), near = s => s.vote - s.m <= 2 && s.vote > s.m;
  const rateOf = (s, d = s.debt) => s.base + 6 * Math.pow(clamp(d / Math.max(1, limit(s)), 0, 1.6), 2);
  const localWin = (s, a) => clamp(0.3 + 0.5 * org(s.p[a].me.off ? s.p[a].me.m / s.p[a].me.off : 0, s.p[a].me.off ? s.p[a].me.loc / s.p[a].me.off : 0) + 0.25 * s.aware + skill(s, 'win') + 0.04 * betLv(s, 'spread') + 0.02 * dense(s, a), 0, 0.85) * (1 - s.p[a].me.loc / (PREFS[a].n * C.LOC)); // 地方選で当選する見込み
  const small = s => (80 + 6000 * Math.sqrt(s.aware) * Math.pow(s.hope / 50, 1.2)) * (0.6 + 0.2 * s.eff.media) * (1 - 0.6 * s.tired) * (near(s) ? 2.5 : 1); // 小口の寄付。選挙の前に集中する
  const dues = s => { const m = members(s); return m * C.DUES * (1 - 0.5 * m / (m + 150000)); }; // 党が大きくなるほど、会費の安い党員が増える
  const groupPay = s => sum(s.pacts.map(p => p.rel * GROUPS[p.id].pay)) * (0.4 + Math.min(3, s.seats / 60)) * (qualified(s) ? 1 : 0.15); // 会社や団体の寄付を受けられるのは政党だけ
  function flow(s) {
    const o = offices(s); let keep = 0, foc = 0; for (let a = 0; a < 47; a++) { const x = s.p[a].me; keep += x.off * C.KEEP * PREFS[a].land; if (x.focus) foc += x.off * C.FOCUS; }
    const f = { 党費と会費: dues(s), 小口の寄付: small(s) * (1 + skill(s, 'gift')), 団体の寄付: groupPay(s), 政党交付金: s.grant / 12, 与党で増えた寄付: s.ally, 支部の維持費: -keep * (1 - craft(s, 'fin')) - foc, 本部の費用: -hq(o) * (1 - skill(s, 'save') - craft(s, 'fin')), 議員の活動費: -(s.seats + upMe(s)) * C.ACT - over(s) * BIG.act, 地方選の候補: -RUNRATE[s.eff.local] * o * C.CAND, 地方議員の支援: -locals(s) * C.PAY }; if (s.betKeep) f['大きな計画の維持費'] = -s.betKeep; if (s.aid) f.支部長の活動費 = -aidCost(s); { const n = s.star ? s.star.list.filter(x => x.aid).length : 0; if (n) f.注目の候補者の活動費 = -n * 40; } // star.js の COST.aid
    for (const k of KEYS) f[EFFORT[k].name + 'への力'] = -effortCost(s, k); f.利息 = -(s.debt * rateOf(s) + sum(s.lend.map(x => x.n * x.r))) / 1200; return f;
  }
  const profit = s => sum(Object.values(flow(s))), fixed = s => -sum(Object.values(flow(s)).filter(v => v < 0)), must = s => fixed(s) - aidCost(s), selfMoney = f => f.党費と会費 + f.小口の寄付 + f.団体の寄付 + f.与党で増えた寄付;

  // ---- 党への期待（0〜100）。支持率 poll とその伸びで決まり、融資・寄付・人の集まり方に効く ----
  const rise = s => s.poll - (s.polls.length > 11 ? s.polls[s.polls.length - 12] : s.polls[0] ?? s.poll);
  const hopeParts = s => [['もとの期待', 8], ['支持率', s.poll * 1.4], ['この1年の伸び', clamp(rise(s) * 8, -25, 40)], ['いまの勢い', s.hype * 18]], hopeGoal = s => clamp(sum(hopeParts(s).map(x => x[1])), 0, 100);
  // ---- お金を集める ----
  // 銀行は国会の議席ができてから。上限は年の収入のおよそ1.5倍（自前の収入＋交付金の見込み）。返済に使えるのは交付金以外のお金
  const limitParts = s => { const k = 1.5 * s.credit * (0.6 + 0.4 * Math.min(1, s.hope / 40)); return [['党費と寄付', (dues(s) + groupPay(s) + Math.min(small(s), 20000)) * 12 * k], ['いまの交付金', s.grant * k * 0.8], ['選挙後に増える見込み', Math.max(0, (s.want || 0) - s.grant) * 0.4 * Math.min(1, s.hope / 45) * k]]; };
  const limit = s => (s.seats + upMe(s) ? Math.round(sum(limitParts(s).map(x => x[1])) / 100) * 100 : 0), debts = s => s.debt + sum(s.lend.map(x => x.n)), cap = s => Math.max(0, limit(s) - s.debt), ownCash = s => Math.max(0, s.cash - s.pub);
  const recallOf = s => Math.max(0, s.debt - limit(s) * 1.15); // 議席や期待が落ち、借入が上限を大きくこえた分。銀行は毎月その12%を早く返すよう求める
  function borrow(s, n) { if (!(s.seats + upMe(s))) return '国会に議席ができると借りられる'; if (n > cap(s)) return '借りられる上限をこえる'; s.debt += n; s.cash += n; return null; }
  function repay(s, n) { n = Math.min(n, s.debt); if (n > ownCash(s)) return `返済に使えるのは交付金以外の${yen(ownCash(s))}まで`; s.debt -= n; s.cash -= n; s.credit = Math.min(1.4, s.credit + 0.05 * n / Math.max(3000, limit(s) / 4)); return null; }
  const lendMax = s => Math.round((2000 + s.hope * 60) / 100) * 100, lendWhy = s => (s.lend.length >= 3 ? '借りている人が3人いる' : s.m - (s.last.lend ?? -99) < 4 ? `次に頼めるのは${4 - s.m + s.last.lend}か月後` : null);
  function lend(s) { const w = lendWhy(s); if (w) return w; const n = lendMax(s); s.lend.push({ n, r: 2, due: s.m + 36 }); s.cash += n; s.depend += 6; s.last.lend = s.m; return null; } // 支援者からの借入。3年で返す。頼るほど代表の自由が減る
  const appealGot = s => Math.round((150 + members(s) * 0.15 + 24000 * Math.sqrt(s.aware) * Math.pow(s.hope / 50, 1.6) * (near(s) ? 1.6 : 1)) * (1 - s.tired) / 10) * 10; // 寄付の呼びかけの見込み。期待が高い時と選挙前ほど多く、続けると疲れる
  function appeal(s) { if (s.tired > 0.75) return '続けての呼びかけで、応じる人が減っている'; const n = appealGot(s); s.cash += n; s.tired = Math.min(1, s.tired + 0.4); s.last.appeal = { m: s.m, n }; return null; }
  const partyGot = s => Math.round((300 + (s.seats + upMe(s)) * 150 + sum(s.pacts.map(p => p.rel * GROUPS[p.id].pay)) * 3) * (1 + s.hope / 100) / 10) * 10, partyWhy = s => (s.seats + upMe(s) < 1 ? '国会議員がいると開ける' : s.m - (s.last.party ?? -99) < 6 ? `次に開けるのは${6 - s.m + s.last.party}か月後` : null);
  function party(s) { const w = partyWhy(s); if (w) return w; s.cash += partyGot(s); s.last.party = s.m; s.depend += 3; s.trust = Math.max(0, s.trust - 0.01); return null; } // 政治資金パーティー

  // ---- 力の入れ方・支部・人・団体・合流 ----
  function setEffort(s, k, n) { if (!EFFORT[k] || n < 0 || n > 4) return '0から4で選ぶ'; if (sum(KEYS.map(q => (q === k ? n : s.eff[q]))) > power(s) && n > s.eff[k]) return `手がまわらない（合わせて${power(s)}まで）`; if (n > s.eff[k] && n > 1 && trimmed(s)) return trimSay(s); s.eff[k] = n; return null; }
  const trimmed = s => s.trim > s.m, trimSay = s => `資金の立て直しが終わるまで、あと${s.trim - s.m}か月`; // 立て直しの間は、毎月の費用を増やせない
  const openCost = a => Math.round(C.OPEN * PREFS[a].land / 10) * 10, openWhy = (s, a) => (s.p[a].me.off >= PREFS[a].n ? 'すべての区に支部がある' : s.people < 1 ? '支部長になる人がいない' : trimmed(s) ? trimSay(s) : s.cash < openCost(a) ? lack : null);
  const addOff = x => { x.age = (x.age ?? 0) * x.off / (x.off + 1); x.off++; x.m += 30; };
  function openAt(s, a, n = 1) { for (let k = 0; k < n; k++) { const w = openWhy(s, a); if (w) return k ? null : w; spend(s, openCost(a)); s.people--; addOff(s.p[a].me); } return null; }
  function closeAt(s, a) { const x = s.p[a].me; if (offices(s) < 2 || !x.off) return '閉められない'; x.m *= (x.off - 1) / x.off; x.loc *= x.off > 1 ? 1 : 0.5; x.off--; s.people += 0.5; return null; }
  const focusMax = s => 2 + Math.floor(s.seats / 25);
  function setFocus(s, a, on = true) { const x = s.p[a].me; if (!x.off) return '支部がない'; if (on && !x.focus && focused(s) >= focusMax(s)) return `力を入れる県は${focusMax(s)}まで`; x.focus = !!on; return null; }
  const hireCost = s => Math.round(250 * (1 + s.heat * 0.2) / 10) * 10;                // 候補者の公募1人分。続けると高くなる
  function hire(s, n = 1) { for (let k = 0; k < n; k++) { if (s.heat > 6) return k ? null : '応募が落ち着くのを待つ'; if (s.cash < hireCost(s)) return k ? null : lack; spend(s, hireCost(s)); s.heat++; s.people++; s.unity = Math.max(0, s.unity - 0.2); } return null; }
  function pactWhy(s, id) { const g = GROUPS[id], bad = s.pacts.find(p => g.vs.includes(p.id)), need = 4 + s.pacts.length * 8; return s.pacts.some(p => p.id === id) ? 'もう協定がある' : bad ? `${GROUPS[bad.id].name}との約束とぶつかる` : s.m - ((s.broke || {})[id] ?? -99) < 36 ? '前の約束が守られず、話が進まない' : s.eff.group < 1 ? '団体に力を入れると話ができる' : offices(s) < need ? `支部が${need}か所になると話ができる` : null; }
  function pact(s, id) { const w = pactWhy(s, id); if (w) return w; const g = GROUPS[id]; s.pacts.push({ id, name: g.name, rel: 0.08, law: g.law, not: g.not, since: s.m }); return null; }
  function unpact(s, id) { const n = s.pacts.length; s.pacts = s.pacts.filter(p => p.id !== id); if (n === s.pacts.length) return '協定がない'; (s.broke = s.broke || {})[id] = s.m; s.flips = (s.flips || 0) + 0.7; s.trust = Math.max(0, s.trust - 0.04); return null; }
  function pactDone(s, p, ok) { p.kept = ok; if (ok) { p.rel = Math.min(1, p.rel + 0.2); s.backing = clamp(s.backing + 2, 0, 100); } else { p.rel *= 0.6; s.backing = clamp(s.backing - 5, 0, 100); s.trust = Math.max(0, s.trust - 0.05); } } // GOV が法律の成立の時に呼ぶ。約束を破ると支援が一度に4割減る
  // 他党の議員の入党。お金では動かない。党への期待・政策への信頼・まとまりを見て、本人が決める。3か月に1度、1人とだけ話せる
  const TALK = 3, poachParts = s => [['もとの見込み', 0.02], ['党への期待', s.hope * 0.006], ['政策への信頼', s.trust * 0.45], ['党の一体感', (s.unity - 60) * 0.004], ['すでに移ってきた人の多さ', -Math.min(0.25, 0.4 * s.joined / Math.max(8, s.seats))]];
  const poachWhy = s => (s.pool < 1 ? 'いま、移籍を考えている議員がいない' : s.hope < 15 ? '党への期待が15になると、会ってもらえる' : !s.gov && s.seats + 1 >= C.MAJ ? '過半数は総選挙で得る' : s.m - (s.last.poach ?? -9) < TALK ? `次に会えるのは${TALK - s.m + s.last.poach}か月後` : null);
  const poachView = s => ({ p: clamp(sum(poachParts(s).map(x => x[1])), 0.05, 0.85), parts: poachParts(s).map(([label, v]) => ({ label, v })), why: poachWhy(s), pool: s.pool, unity: 2.5 });
  function poach(s) { const w = poachWhy(s); if (w) return w; const { p } = poachView(s), ok = rnd(s) < p; s.last.poach = s.m; if (ok) { s.pool--; s.joined++; s.seats++; balance(s); s.unity -= 2.5; s.depend += 1.5; } return { kind: 'poach', ok, p }; } // 小選挙区で選ばれた議員だけが、任期の途中で党を移れる（比例で選ばれた議員は、選挙に出ていた別の党へ移ると失職する）
  // 合流。votes=相手の党の得票率（%）。次の選挙でついてくるのは、その7〜8割。相手が大きいほど、党のまとまりと代表への支持が下がる
  function mini(s, id) { const p = MINIS[id], w = p.seats / (p.seats + s.seats + 10), votes = 0.4 + p.seats * 0.22; return { ...p, cost: p.seats * 900 + p.offices * 200, votes, come: votes * C.JOIN, unity: Math.round(10 + 45 * w), backing: Math.round(3 + 20 * w), depend: Math.round(4 + 30 * w) }; }
  function mergeWhy(s, id) { const p = mini(s, id), h = Math.ceil(13 + p.seats * 0.7); return s.merged.includes(id) ? '合流ずみ' : s.m - (s.last.merge ?? -99) < 9 ? `次の合流は${9 - s.m + s.last.merge}か月後` : s.hope < h ? `党への期待が${h}になると話ができる` : p.seats > 3 + s.seats * 1.2 ? `議席が${Math.ceil((p.seats - 3) / 1.2)}になると話ができる` : !s.gov && s.seats + p.seats >= C.MAJ ? '過半数は総選挙で得る' : s.unity < 45 ? '党内がまとまるのを待つ' : s.cash < p.cost ? lack : null; }
  function merge(s, id) { const w = mergeWhy(s, id); if (w) return w; const p = mini(s, id); spend(s, p.cost); s.merged.push(id); s.last.merge = s.m; s.seats += p.seats; s.joined += p.seats; balance(s); let left = p.offices; for (const a of [p.pref, ...BLOCKS[PREFS[p.pref].block].prefs]) { const n = Math.min(left, Math.ceil(PREFS[a].n * 0.6), PREFS[a].n - s.p[a].me.off), x = s.p[a].me; if (n) x.age = ((x.age ?? 0) * x.off + 36 * n) / (x.off + n); x.off += n; x.m += n * 200; x.loc += n * 0.6; left -= n; } s.unity = clamp(s.unity - p.unity, 0, 100); s.backing = clamp(s.backing - p.backing, 0, 100); s.kin += p.come / 100 * 0.89; s.gone = Math.min(0.95, s.gone + p.votes / 16.5); s.depend += p.depend; s.people += 2; return null; } // 小さな党との合流。票は次の選挙で足し算の7〜8割にとどまる
  // 候補者の調整。相手の党と n 区ずつ譲り合う。次の総選挙まで
  const dealMax = s => Math.min(Math.floor(offices(s) * 0.3), 60), dealWhy = (s, k) => (s.gov || s.ally ? '調整できるのは、野党の時だけ' : s.ruling.includes(k) ? '与党とは調整できない' : s.deal ? 'もう調整した党がある' : s.seats + upMe(s) < 3 ? '国会議員が3人いると話ができる' : dealMax(s) < 1 ? '支部が増えると話ができる' : null);
  function deal(s, k, n) { const w = dealWhy(s, k); if (w) return w; n = clamp(Math.round(n), 1, dealMax(s)); s.deal = { k, n }; s.unity = Math.max(0, s.unity - 4 - n * 0.15); s.trust = Math.max(0, s.trust - 0.02); return null; }
  function setPolicy(s, p) { if (p === s.policy && !s.planks) return; s.policy = p; s.flips = (s.flips || 0) + 1; s.planks = null; s.owe = 0; s.mark = null; s.hype -= 0.1; s.trust = Math.max(0, s.trust - 0.05); }

  // ---- 党内の亀裂（0〜100）。信頼の落ち込み・まとまり・お金の不安で広がり、55をこえると分かれる話になる ----
  const dropOf = s => clamp((s.top ?? s.trust) - s.trust, 0, 1); // いちばん信頼された頃からの落ち込み。頂点は少しずつ忘れられる
  const riftParts = s => [['政策への信頼の落ち込み', Math.min(45, dropOf(s) * 200)], ['約束を変えたこと', Math.min(60, 19 * (s.flips || 0))], ['合流や移籍による考えの違い', s.seats > 9 ? Math.min(25, 40 * (s.joined || 0) / s.seats) : 0], ['一体感の低さ', clamp(62 - s.unity, 0, 40) * 1.2], ['代表への不満', clamp(50 - s.backing, 0, 40) * 0.9], ['内閣の支持率の低さ', s.gov ? clamp(38 - s.gov.approve, 0, 20) * 2.2 : 0], ['お金の不安', (s.cash < 0 || s.late > 2 ? 20 : 0) + (s.mends && s.m - s.mends.m < 24 ? 8 * Math.min(3, s.mends.n) : 0)], ['議席の減少', s.seatTop > 9 ? clamp((1 - s.seats / s.seatTop) * 60, 0, 25) : 0], ['執行部の働き', -clamp(skill(s, 'unity') * 1.2, 0, 10)]];
  const riftGoal = s => clamp(sum(riftParts(s).map(x => x[1])), 0, 100), riftView = s => ({ v: s.rift || 0, goal: riftGoal(s), parts: riftParts(s).filter(x => Math.abs(x[1]) >= 0.5).map(([label, v]) => ({ label, v })), word: (s.rift || 0) < 20 ? '小さい' : (s.rift || 0) < 40 ? '広がっている' : (s.rift || 0) < 55 ? '大きい' : '分かれる寸前', near: canSplit(s) });
  const canSplit = s => s.seats >= 10 || offices(s) >= 8;
  // だれが、どこで抜けるか。本拠地のある地方は残る。f=大きさ
  function splitPlan(s, f = 1) {
    const share = clamp(0.12 + ((s.rift || 0) - 60) / 40 * 0.24, 0.12, 0.36) * f, n = s.seats >= 10 ? Math.max(share > 0.1 ? 5 : 1, Math.round(s.seats * share)) : 0, up = Math.round(upMe(s) * share), areas = []; let k = 0;
    const L = BLOCKS.filter(b => b.id !== PREFS[s.home].block).map(b => b.prefs.filter(a => s.p[a].me.off)).filter(l => l.length).sort((x, y) => sum(y.map(a => s.p[a].me.off)) - sum(x.map(a => s.p[a].me.off))).flat(); for (const a of L) { if (k >= offices(s) * share) break; areas.push(a); k += s.p[a].me.off; } return { share, n, up, areas, off: k };
  }
  function giveUp(s, n) { if (!n) return; const t = topRival(s), riv = [...s.upper.riv], cls = s.upper.cls && s.upper.cls.map(c => [...c]); riv[t] += n; if (cls) { let a = Math.min(cls[0][0], n >> 1), b = n - a; if (b > cls[1][0]) { b = cls[1][0]; a = n - b; } [a, b].forEach((x, i) => { cls[i][0] -= x; cls[i][t + 1] += x; }); } s.upper = { ...s.upper, me: s.upper.me - n, riv, cls }; } // 参議院の議席を、改選の組ごとに移す
  // calm=話し合って分かれる（交付金とお金を分け、票の奪い合いは小さい）。そうでなければ、お金は残るが次の総選挙まで票を分け合う
  function splitOff(s, f, calm) {
    const q = splitPlan(s, f), left = []; for (const a of q.areas) { const x = s.p[a].me; left.push([a, x.off, x.m * 0.7, x.loc * 0.6]); s.p[a].me = { ...x, off: 0, m: x.m * 0.3, loc: x.loc * 0.4, focus: false }; }
    s.seats -= q.n; s.riv = s.riv.map(r => ({ ...r })); balance(s); giveUp(s, q.up); // 分かれた党の議席は、画面では他党の数に入れる
    s.people *= 1 - 0.4 * q.share; if (calm) { s.grant *= 1 - q.share; if (s.cash > 0) s.cash *= 1 - q.share * 0.3; }
    s.unity = clamp(s.unity + (calm ? 20 : 14), 0, 100); s.backing = clamp(s.backing - (calm ? 2 : 5), 0, 100); s.hype = clamp(s.hype - (calm ? 0.05 : 0.14), -0.6, 0.8); if (!calm) s.trust = Math.max(0, s.trust - 0.03);
    s.torn = { k: q.share * (calm ? 0.15 : 0.55), until: s.vote + 1 }; s.splits = [...(s.splits || []), { m: s.m, n: q.n, up: q.up, left, calm, trust: s.trust }].slice(-3); s.rift = 15; s.flips = 0; s.kept1 = 0; s.top = s.trust; s.seatTop = s.seats; s.parted = s.m; return q;
  }
  function riftDo(s, k, r) { if (k === 'keep' && r) { s.rift = (s.rift || 0) * 0.5; s.trust = Math.max(0, s.trust - 0.03); s.top = s.trust; s.backing = clamp(s.backing - 6, 0, 100); s.depend += 8; s.kept1 = (s.kept1 || 0) + 1; s.parted = s.m; } else splitOff(s, k === 'firm' && r ? 0.5 : k === 'part' ? 0.8 : k === 'keep' ? 1.4 : 1.2, k === 'part'); }
  const riftDue = s => (s.rift || 0) >= 55 && s.m - (s.parted ?? -99) >= 14 && canSplit(s) && s.vote - s.m > 1;
  function riftTurn(s) { // 毎月。広がるのは速く、ふさがるのは遅い
    s.flips = (s.flips || 0) * 0.96;    s.top = Math.max(s.trust, (s.top ?? s.trust) - 0.003); s.seatTop = Math.max(s.seats, (s.seatTop ?? s.seats) * 0.985); const g = riftGoal(s), v = s.rift || 0; s.rift = v + (g - v) * (g > v ? 0.12 : 0.07);
    if (s.rift < 28) s.riftSaid = 0; if (s.rift >= 40 && !s.riftSaid && canSplit(s)) { s.riftSaid = 1; return { type: 'rift', v: s.rift, by: riftParts(s).sort((x, y) => y[1] - x[1])[0][0] }; } return null;
  }
  function recallTurn(s) { const n = recallOf(s), was = s.recall; s.recall = n > s.debt * 0.05; return s.recall && !was ? { type: 'recall', n: Math.round(n) } : null; }
  const sootheCost = s => 150 + offices(s) * 10, sootheWhy = s => ((s.rift || 0) < 15 && !(s.flux?.out || []).some(m => s.m - m < 6) ? 'いまは大きな不満がない' : s.m - (s.last.soothe ?? -99) < 6 ? `次は${6 - s.m + s.last.soothe}か月後` : s.cash < sootheCost(s) ? lack : null);
  function soothe(s) { const w = sootheWhy(s); if (w) return w; spend(s, sootheCost(s)); s.last = { ...s.last, soothe: s.m }; s.rift = Math.max(0, s.rift - 11); s.unity = clamp(s.unity + 4, 0, 100); s.backing = clamp(s.backing + 1, 0, 100); return null; } // 地方を回り、不満を聞く
  // 分かれた党と、もう一度合流する
  function rejoinView(s, i) { const x = s.splits?.[i]; if (!x) return null; const keep = (x.calm ? 0.75 : 0.5) * (s.lastVote > x.m ? 0.7 : 1), n = Math.round(x.n * keep), off = Math.round(sum(x.left.map(q => q[1])) * keep), wait = (x.calm ? 18 : 30) - s.m + x.m, cost = n * 500 + off * 60 + 200; return { n, off, cost, calm: x.calm, m: x.m, why: wait > 0 ? `話ができるのは${wait}か月後` : s.trust < x.trust + 0.05 ? '政策への信頼を、別れた時より上げる' : s.unity < 58 ? '党内がまとまるのを待つ' : !s.gov && s.seats + n >= C.MAJ ? '過半数は総選挙で得る' : s.cash < cost ? lack : null }; }
  function rejoin(s, i) { const v = rejoinView(s, i); if (!v) return '分かれた党がない'; if (v.why) return v.why; const x = s.splits[i], keep = v.n / Math.max(1, x.n) || 0.5; spend(s, v.cost); s.seats += v.n; balance(s); for (const [a, off, m, loc] of x.left) { const me = s.p[a].me, k = Math.min(PREFS[a].n - me.off, Math.round(off * keep)); me.off += k; me.m += m * keep; me.loc += loc * keep; } s.unity = clamp(s.unity - 6, 0, 100); s.backing = clamp(s.backing + 3, 0, 100); s.torn = null; s.splits = s.splits.filter((_, k) => k !== i); return null; }
  // ---- 出直し。破産や代表選の負けの後、残った仲間で小さな党から始める。国や他党の動きはそのまま続く ----
  const AFRESH = { own: [0.6, 0.6, 0.75, 0.3], broke: [0.4, 0.4, 0.55, 0.15], chief: [0.5, 0.85, 1, 0.25] }; // [始めのお金, 信頼, 銀行の信用, 残る仲間]
  function afresh(s, how) { const k = AFRESH[how][3], off = Math.min(Math.max(1, s.p[s.home].me.off), 2); return { cash: Math.round(C.START * AFRESH[how][0] / 100) * 100, seats: s.seats ? clamp(Math.round(s.seats * k * 0.15), 1, 4) : 0, up: Math.min(2, Math.round(upMe(s) * k * 0.15)), off }; }
  function restart(s, how = s.over) {
    if (!AFRESH[how]) return 'いまは出直せない'; const [, tr, cr, k] = AFRESH[how], v = afresh(s, how), was = { m: s.m, how, seats: s.seats, off: offices(s) };
    giveUp(s, upMe(s) - v.up); s.riv = s.riv.map(r => ({ ...r })); s.seats = v.seats; balance(s);
    s.p = s.p.map((x, a) => ({ ...x, me: a === s.home ? { ...x.me, off: v.off, m: x.me.m * Math.min(1, v.off / Math.max(1, x.me.off)) * 0.6, loc: x.me.loc * 0.6, focus: false } : { off: 0, m: x.me.m * k * 0.4, loc: x.me.loc * k, focus: false } }));
    Object.assign(s, { cash: v.cash, pub: 0, debt: 0, lend: [], credit: cr, late: 0, short: 0, mends: null, trim: null, people: C.PEOPLE, eff: { local: 1, media: 1, group: 0, policy: 1 }, pacts: [], aware: s.aware * 0.75, trust: s.trust * tr, hype: 0.05, hope: Math.min(s.hope, 15), tired: 0, unity: 82, backing: 72, depend: 0, chief: s.m + 36, votes: { smd: 0, pr: 0, up: [[0, 0], [0, 0]] }, share: 0, grant: 0, kin: 0, joined: 0, deal: null, pal: null, ally: 0, planks: null, mark: null, owe: 0, staff: null, duty: null, deleg: null, reply: null, aid: 0, fed: 0, bets: [], surge: null, wave: null, omen: null, work: 0, lists: null, localWay: null, upperWay: null, spot: null, turn: null, torn: null, splits: [], flips: 0, kept1: 0, rift: 0, riftSaid: 0, parted: s.m, seatTop: v.seats, gov: null, partner: [], talk: null, offer: null, over: null, called: false, snaps: [], falls: [...(s.falls || []), was] });
    s.top = s.trust; s.hands = Math.max(12, v.off); if (s.vote - s.m < 2) s.vote = s.m + 2; s.poll = count(s).pr * 100; s.polls = [s.poll]; setGrant(s); if (!s.ruling.length) formRuling(s); return null;
  }

  // ---- 党内の支持（0〜100）と代表選 ----
  const backParts = s => [['もとの支持', 60], ['党への期待', (s.hope - 25) * 0.35], ['党の一体感', (s.unity - 60) * 0.3], ['地方議員と党員', Math.min(10, locals(s) / 12 + members(s) / 30000)], ['支援や合流に頼った分', -s.depend * 0.3], ['与党の実績', s.gov ? 8 : 0], ['信頼の低下', -Math.min(12, dropOf(s) * 60)], ['執行部', skill(s, 'backing')]], backGoal = s => clamp(sum(backParts(s).map(x => x[1])), 0, 100);
  const chiefOdds = s => Math.max(s.lastVote <= VOTE1 && !s.gov && s.backing > 25 ? 0.99 : 0, 1 / (1 + Math.exp(-(s.backing - 36) / 5))); /* 党をつくった代表は、2回目の総選挙まではまず続けられる */                         // いま代表選をした時に続けられる見込み

  // ---- 比例の名簿を出すブロック。国会議員5人か、直近の国政選挙で得票2%があれば11ブロックすべてに出せる。
  // どちらもない党は、定数の2割以上の候補者をそろえたブロックだけ。支部長が名簿に回り、足りない分は候補者になる人が入る（1人600万円）。しぼるほど、代表が何度も回れて票が伸びる ----
  const listFree = s => s.seats + upMe(s) >= 5 || bestV(s.votes) >= 0.02, listNeed = b => Math.ceil(BLOCKS[b].pr * 0.2 - 1e-9);
  const listSay = (s, ids) => { const t = sum(ids.map(b => BLOCKS[b].pr)); return 1 + 0.8 * Math.pow(1 - t / C.PR, 2); };
  function listFit(s, ids) { // 選んだ順に候補者をそろえる。そろわないブロックには出せない
    let left = Math.floor(s.people), used = 0; const on = BLOCKS.map(() => false), sw = PREFS.map(() => 0), ok = []; for (const b of ids) { const L = BLOCKS[b].prefs, need = listNeed(b), have = sum(L.map(a => s.p[a].me.off)), add = Math.max(0, need - have); if (add > left) continue; left -= add; used += add; on[b] = true; ok.push(b); let n = need - add; while (n > 0) { let top = -1; for (const a of L) if (s.p[a].me.off > sw[a] && (top < 0 || s.p[a].me.off - sw[a] > s.p[top].me.off - sw[top])) top = a; sw[top]++; n--; } }
    return { ids: ok, on, sw, used, k: listSay(s, ok), cost: used * C.RUN };
  }
  function listOdds(s) { // ブロックごとの、いまの支持（%）と、1議席に届く得票（%）
    return BLOCKS.map(b => { const v = [0, 0, 0, 0]; for (const a of b.prefs) shares(s, a).forEach((x, p) => { if (p < 4) v[p] += x * PREFS[a].n / b.n; }); const w = dhondt([0, v[1], v[2], v[3]], b.pr); let last = 1e9; for (let p = 1; p < 4; p++) if (w[p]) last = Math.min(last, v[p] / w[p]); return { share: v[0], reach: last }; });
  }
  const listWorth = (o, k) => { let t = 0; for (let j = 1; j < 5; j++) t += bell((o.share * k - j * o.reach) / 0.9); return t; };
  function listBest(s) { // おすすめ。議席に届く見込みと、全国の得票2%（次から自由に出せて、交付金の要件にもなる）をくらべる
    const O = listOdds(s), rank = BLOCKS.map(b => b.id).sort((x, y) => listWorth(O[y], 1.3) - listWorth(O[x], 1.3)); let top = { v: -1, ids: [] }; const ids = []; for (const b of rank) { const f = listFit(s, [...ids, b]); if (f.ids.length === ids.length) continue; ids.push(b); const nat = sum(ids.map(i => O[i].share * f.k * BLOCKS[i].n)) / C.SMD, v = sum(ids.map(i => listWorth(O[i], f.k))) + 0.5 * bell((nat - 2) / 0.3) - f.used * 0.03; if (v > top.v) top = { v, ids: [...ids] }; } return top.ids;
  }
  const listOf = s => (listFree(s) ? null : listFit(s, s.lists || listBest(s))), listCost = s => (listFree(s) ? C.LIST : listOf(s).cost);
  function listWhy(s, ids) { if (listFree(s)) return 'すべてのブロックに名簿を出せる'; if (!Array.isArray(ids) || new Set(ids).size !== ids.length || ids.some(b => !BLOCKS[b])) return 'ブロックを選ぶ'; const f = listFit(s, ids), miss = ids.find(b => !f.on[b]); return miss === undefined ? null : `${BLOCKS[miss].name}は、候補者が${listNeed(miss)}人そろわない`; }
  function setLists(s, ids) { if (ids === null) { s.lists = null; return null; } const w = listWhy(s, ids); if (w) return w; s.lists = [...ids]; return null; }
  function listView(s, ids = null) { // 画面用。s は変えない
    const free = listFree(s), best = free ? BLOCKS.map(b => b.id) : listBest(s), now = free ? best : listFit(s, ids || s.lists || best).ids, f = free ? { on: BLOCKS.map(() => true), sw: PREFS.map(() => 0), used: 0, k: 1, cost: C.LIST } : listFit(s, now), O = listOdds(s);
    return { free, ids: now, best, cost: f.cost, people: f.used, left: Math.floor(s.people) - f.used, boost: f.k, blocks: BLOCKS.map(b => { const have = sum(b.prefs.map(a => s.p[a].me.off)), k = free ? 1 : listSay(s, f.on[b.id] ? now : [...now, b.id]), share = O[b.id].share * k; return { id: b.id, name: b.name, pr: b.pr, need: free ? 0 : listNeed(b.id), have, add: free ? 0 : Math.max(0, listNeed(b.id) - have), on: f.on[b.id], best: best.includes(b.id), share, reach: O[b.id].reach, p: bell((share - O[b.id].reach) / 0.9), why: free || f.on[b.id] ? null : listWhy(s, [...now, b.id]) }; }) };
  }

  // ---- 総選挙 ----
  const BLITZ = [0, 1, 2, 3], blitzCost = (s, k) => Math.round(k * k * (600 + 60 * offices(s)) / 100) * 100;                          // 選挙前の集中した活動
  const runMax = s => Math.min(C.SMD - offices(s), Math.floor(s.people) * 4 + s.seats + betLv(s, 'ready') * 170);                                        // 支部のない区に立てられる人数
  const SKIP = -1e6;
  // 県ごとに立てる人数の表（47）。空いている区と、立てられる人数の中に収める
  function lineup(s, list) { let left = runMax(s); return PREFS.map((q, a) => { const n = Math.min(left, Math.round(clamp(+list[a] || 0, 0, q.n - s.p[a].me.off))); left -= n; return n; }); }
  const bell = z => 1 / (1 + Math.exp(-1.7 * z)); // 予想のぶれ（およそ0.9ポイント）を入れた、とどく見込み
  // 支部のない区に候補者を立てる損得。県ごと、いまの表から n 人増やした時（3年分）
  function candView(s, a, list = null, n = null) {
    const q = PREFS[a], b = BLOCKS[q.block], free = q.n - s.p[a].me.off, run = lineup(s, list || [])[a], add = n ?? Math.max(1, free - run), base = { area: a, name: q.name, off: s.p[a].me.off, free, run }; if (free <= run) return { ...base, add: 0, full: true };
    const only = listOf(s), open = !only || only.on[q.block], c = cacheOf(s), rw = s.riv.map(r => Math.exp((r.wind + (r.tide || 0)) / 100)), my = airOf(s) * (only && open ? only.k : 1), at = k => mix(s, a, my, rw, (s.p[a].me.off + k) / q.n, c), x = at(run), y = at(run + add), v = y.none.map((z, p) => Math.pow(z, C.VIA)), smd = v[0] / sum(v) * 100, win = Math.exp((smd - 50) / C.TAU) / sum(v.slice(0, 4).map(z => Math.exp((z / sum(v) * 100 - 50) / C.TAU))), dPr = open ? (y.pr[0] - x.pr[0]) * 100 : 0;
    const votes = BLOCKS[q.block].prefs.map(i => shares(s, i).map((z, p) => z * (p || !only ? 1 : only.k) * PREFS[i].n)), tot = [0, 1, 2, 3].map(p => sum(votes.map(z => z[p]))), w = dhondt(tot, b.pr); let last = 0; for (let p = 1; p < 4; p++) if (w[p]) last = last ? Math.min(last, tot[p] / w[p]) : tot[p] / w[p]; const need = Math.max(0, last * (w[0] + 1) - tot[0]) / b.n, up = dPr * q.n / b.n;
    const keep = clamp((smd - 7) / 6, 0, 1), step1 = 100 / b.pr * 0.9, seats = add * win + (!open ? 0 : bell((up - need) / 0.9) - bell(-need / 0.9) + bell((up - need - step1) / 0.9) - bell((-need - step1) / 0.9)), pay = add * C.RUN, back = add * keep * C.BACK, share = dPr / 100 * q.n / C.SMD, grant = qualified(s) || count(s).seats >= 5 ? C.GRANT / 2 * (seats / (C.TOTAL + C.UP) + share / 4 + (smd / 100 * add / C.SMD) / 4) * 3 : 0, net = grant + back - pay;
    return { ...base, add, list: open, full: false, cost: pay, back, smd, win, pr: dPr, block: { id: b.id, name: b.name, seats: w[0], need, up }, seats, grant, net, say: net > pay * 0.15 ? 'good' : net < -pay * 0.35 ? 'bad' : 'even', why: Math.floor(s.people) * 4 + s.seats < 1 ? '候補者になる人がいない' : null }; // need=比例であと1議席に足りない得票（ブロックの%）, up=この県で立てると増える分
  }
  // おすすめの表。3年で見合う県から順に、使えるお金と人の中で
  function candBest(s, money = s.cash - listCost(s) - offices(s) * C.RUN) {
    const out = PREFS.map(() => 0), only = listOf(s), got = l => { const e = count({ ...s, only }, l); return { e, g: grantBy(s, e.seats, { ...s.votes, smd: e.smdShare, pr: e.pr }) }; }; let left = runMax(s), now = got(out); const plans = [];
    for (const b of BLOCKS) { const L = b.prefs.map(a => candView(s, a, out)).filter(x => !x.full).sort((x, y) => y.pr - x.pr), t = [...out]; let n = 0, top = null; for (const x of L) { t[x.area] = x.add; n += x.add; const r = got(t), v = (r.g - now.g) * 3 + (r.e.seats - now.e.seats) * 1500 - n * C.RUN + Math.max(0, n - r.e.lost + now.e.lost) * C.BACK; if (v > 0 && (!top || v > top.v)) top = { v, n, set: L.slice(0, L.indexOf(x) + 1).map(y => [y.area, y.add]) }; } if (top) plans.push(top); }
    for (const x of plans.sort((p, q) => q.v / q.n - p.v / p.n)) if (x.n <= left && x.n * C.RUN <= money) { for (const [a, n] of x.set) out[a] = n; left -= x.n; money -= x.n * C.RUN; } return out;
  }
  function plan(s, extra, blitz) { // 予想。cost=先に出る費用, back=戻る供託金, grant=選挙後の年の交付金。extra=-1 なら候補を出さずに見送る
    if (extra < 0) return { ...count(s, 0, SKIP), extra: -1, cost: 0, back: 0, grant: grantBy(s, 0, { ...s.votes, smd: 0, pr: 0 }) };
    const list = Array.isArray(extra) ? lineup(s, extra) : null; extra = list ? sum(list) : clamp(Math.round(extra), 0, runMax(s)); const t = { ...s, aware: clamp(s.aware + blitz * 0.012, 0, 1), hype: s.hype + blitz * 0.06, only: listOf(s) }, e = count(t, list || extra), n = extra + offices(s), list0 = t.only ? t.only.cost : C.LIST, cost = list0 + n * C.RUN + over(s) * BIG.run + blitzCost(s, blitz);
    return { ...e, extra, lineup: list, cost, back: Math.max(0, n - e.lost) * C.BACK + Math.min(list0 + (t.only ? sum(t.only.sw) * C.RUN : 0), 1200 * e.prSeats), lists: t.only ? t.only.ids : null, grant: grantBy(s, e.seats, { ...s.votes, smd: e.smdShare, pr: e.pr }) };
  }
  function election(s, extra, blitz) {
    const skip0 = extra < 0; let p = plan(s, extra, blitz), only = 1; if (p.cost > Math.max(0, s.cash)) { if (p.extra > 0 || (blitz && p.extra === 0)) return { why: lack }; only = clamp(s.cash / p.cost, 0.15, 1); /* 足りる割合 */ p.cost = Math.max(0, s.cash); } // お金がなければ、できる範囲で戦う
    const debut = s.lastVote < 0 && !s.gov && !skip0 ? 0.03 : 0; const names = skip0 ? null : listOf(s), list0 = names ? names.cost + sum(names.sw) * C.RUN : C.LIST; spend(s, p.cost); const skip = p.extra < 0; if (skip) blitz = 0; s.aware = clamp(s.aware + blitz * 0.012, 0, 1); s.hype += blitz * 0.06; const before = s.seats, exp = p.seats, r = count({ ...s, only: names }, p.lineup || p.extra, skip ? SKIP : noise(s) * 10 + Math.log(only) * 40, s), back = skip ? 0 : Math.max(0, p.extra + offices(s) - r.lost) * C.BACK * only + Math.min(list0 * only, 1200 * r.prSeats); s.cash += back; if (names) s.people = Math.max(0, s.people - names.used * 0.1); s.lists = null;
    s.seats = r.seats; s.win = r.win; s.spot = null; s.riv.forEach((x, k) => { x.seats = r.riv[k]; x.wind *= 0.5; }); s.votes.smd = r.smdShare; s.votes.pr = r.pr; setGrant(s); const up = clamp((r.seats - before) / Math.max(10, before), -1, 1.5); s.hype = clamp(s.hype + up * 0.2, -0.5, 0.7); s.backing = clamp(s.backing + up * 14, 0, 100); s.people = Math.max(0, s.people - Math.max(0, p.extra) * 0.1);
    s.ally = 0; s.inCab = null; s.deal = null; s.mends = null; if (betLv(s, 'ready') || betLv(s, 'draft')) s.got = { ...s.got, ready: 0, draft: 0 }; formRuling(s); if (s.ruling.length > 1 && s.riv[s.ruler].seats >= 185 && rnd(s) < 0.5) { s.ruling.length = 1; s.loose = s.m + 14; } // 連立がまとまらず、少数与党で始まることがある（20か月ほど）
    const key = side(s) < C.MAJ && side(s) + s.seats >= C.MAJ, keyUp = upRule(s) <= C.UP / 2 && upRule(s) + s.upper.me > C.UP / 2, pair = s.riv[s.ruler].seats < C.MAJ && s.seats + s.riv[s.ruler].seats >= C.MAJ; if (debut) { s.aware = Math.min(1, s.aware + debut); s.debut = 1; } /* はじめて総選挙を戦うと、負けても党の名前が残る */ s.vote0 = s.lastVote; s.lastVote = s.m; s.vote = s.m + C.TERM; s.called = false; s.pool = 4; if (s.seats >= C.MAJ) s.won = true;
    return { ...r, before, exp, back, debut, lists: names ? names.ids : null, cost: p.cost, only: skip ? 1 : only, share: s.share, offer: s.seats >= 7 && s.seats < C.MAJ && (pair || key || keyUp) && rnd(s) < 0.42 + 0.5 * s.trust };
  }
  function joinRuling(s) { s.inCab = s.m; s.ally = Math.max(1, s.seats * 12); s.hype -= 0.1; s.credit = Math.min(1.4, s.credit + 0.1); s.deal = null; }
  function leaveRuling(s) { if (!s.ally) return '連立を組んでいない'; s.ally = 0; s.hype += 0.05; if (side(s) < C.MAJ) s.loose = s.m; return null; } // 連立を抜ける。過半数を割れば、半年は組み直せない
  // 内閣不信任案。出すには衆議院の50人が要り、与党側が過半数を割っている時だけ通る。通れば解散で2か月後に選挙
  const wait10 = s => (s.vote - s.m <= 2 ? 'もうすぐ選挙' : s.m - s.lastVote < 10 ? `まだ早い（あと${10 - s.m + s.lastVote}か月）` : null);
  const censureWhy = s => (s.gov ? '与党は自分で解散できる' : s.ally ? '連立を抜けると出せる' : s.seats < 50 ? `議員が50人いると出せる（いま${s.seats}人）` : wait10(s) || (s.noconf === sitting(s) ? '同じ国会では出し直せない' : null) || (side(s) >= C.MAJ ? `与党が過半数なので否決される（${side(s)}人）` : null));
  const sitting = s => Math.floor(s.m / 6); // 国会。1〜6月の通常国会と、秋の国会
  function censureView(s) { // ほかの野党が賛成する見込み。与党の勢いが弱いほど、自分の党に勢いがあるほど、選挙協力の相手ほど高い
    const list = s.gov ? [] : [0, 1, 2].filter(k => !s.ruling.includes(k)).map(k => ({ k, name: RIVALS[k].name, seats: s.riv[k].seats, p: clamp(0.62 - (s.riv[s.ruler]?.wind || 0) / 45 + (s.riv[k].wind || 0) / 90 + (s.deal?.k === k ? 0.2 : 0) + (s.pal?.k === k && s.pal.until > s.m ? 0.2 : 0), 0.1, 0.95) })); let p = 0; for (let b = 0; b < 1 << list.length; b++) { let q = 1, n = s.seats; list.forEach((x, i) => { const y = b >> i & 1; q *= y ? x.p : 1 - x.p; if (y) n += x.seats; }); if (n >= C.MAJ) p += q; } return { need: C.MAJ, mine: s.seats, list, p };
  }
  function censure(s) { const w = censureWhy(s); if (w) return w; const v = censureView(s), yes = v.list.filter(x => rnd(s) < x.p), n = s.seats + sum(yes.map(x => x.seats)); if (n >= C.MAJ) { s.vote = s.m + 2; s.hype += 0.05; return null; } s.noconf = sitting(s); s.hype -= 0.04; const no = v.list.filter(x => !yes.includes(x)).map(x => x.name); return `不信任案は否決。賛成は${n}人で、過半数に${C.MAJ - n}人足りない${no.length ? `（${no.join('と')}は賛成しなかった）` : ''}`; }
  const splitCost = s => Math.round((8000 + (s.ruling.length > 1 ? s.riv[s.ruling[1]].seats : 0) * 150) * clamp(1 + s.riv[s.ruler].wind * 0.04, 0.5, 1.7) / 100) * 100;   // 与党の連立相手に選挙協力を持ちかけ、政権から離れてもらう
  const splitWhy = s => (s.gov ? '自分が与党' : s.ally ? '連立を抜けると動ける' : s.seats < 50 ? `議員が50人いると話ができる（いま${s.seats}人）` : side(s) < C.MAJ ? 'もう過半数を割っている' : s.ruling.length < 2 ? '第1党だけで過半数' : wait10(s));
  function split(s) { const w = splitWhy(s), c = splitCost(s); if (w) return w; if (s.cash < c) return lack; spend(s, c); s.ruling.length = 1; s.loose = s.m; return null; }
  function dissolve(s) { if (s.vote - s.m <= 2) return 'もうすぐ選挙'; s.vote = s.m + 2; return null; } // 与党になった自分が解散する

  // ---- 1年の暦。注目の選挙（補欠選挙と知事選）と、予算審議での立ち位置 ----
  // s.spot = { kind:'by'|'gov', house:'low'|'up', m 投票の月, area 県, seat 区の通し番号, holder 空いた席の党（0=自分, 1-3=他党）, inc 現職が出るか, way, k }
  const by47 = PREFS.map((q, a) => PREFS.slice(0, a).reduce((n, x) => n + x.n, 0)), UP3 = PREFS.filter(q => q.up && q.up < 4);
  function spotNew(s) { // 空席は議員1人につき月0.05%ほどで起きる。3月までの空席は4月、9月までの空席は10月に投票。空席がなければ補欠選挙はない
    const k = s.m % 12, m = s.m + (k <= 1 ? 3 - k : k <= 7 ? 9 - k : 15 - k), r = rnd(s), low = C.SMD * 0.0005, up = sum(UP3.map(q => q.up * 2)) * 0.0005;
    if (r < low) { const seat = Math.floor(rnd(s) * C.SMD), a = PREFS.findIndex((q, i) => seat < by47[i] + q.n); if (s.vote - m >= 6) s.spot = { kind: 'by', house: 'low', m, area: a, seat, holder: +(s.win[seat] ?? 1), inc: false, way: null, k: null }; }
    else if (r < low + up) { const q = UP3[pick(s, UP3.map(x => x.up))], holder = pick(s, [s.upper.me * 0.5, ...s.upper.riv]); if (m % 36 !== 15) s.spot = { kind: 'by', house: 'up', m, area: q.id, seat: null, holder, inc: false, way: null, k: null }; }
    else if (r > 0.92 && s.vote - s.m > 5) s.spot = { kind: 'gov', house: null, m: s.m + 4, area: pick(s, PREFS.map((q, a) => q.n * 0.3 + s.p[a].me.off + 1)), seat: null, holder: null, inc: rnd(s) < 0.7, way: null, k: null };
    return s.spot ? { type: 'spot', ...s.spot } : null;
  }
  const spotCost = s => { const q = PREFS[s.spot.area]; return s.spot.kind === 'gov' ? 5000 + 1100 * q.n : s.spot.house === 'up' ? 5500 + 900 * q.n : 5500; };
  // 1つの県に人とお金を集めるので、ふだんの選挙より差が縮まる。県の地方議員・党員が多いほど強い
  function spotShares(s) { const o = s.spot, a = o.area, x = s.p[a].me, M = mix(s, a, airOf(s), s.riv.map(r => Math.exp((r.wind + (r.tide || 0)) / 100)), 1, cacheOf(s)), v = (x.off ? M.own : M.none).slice(0, 4), sp = o.seat === null ? null : SP(s)[a][o.seat - by47[a]]; v[0] *= 1.6 + 1.2 * Math.min(1, offices(s) / 40) + 0.8 * s.trust + 0.8 * s.aware; if (sp) for (let p = 0; p < 4; p++) v[p] *= sp[p]; return v; }
  const spotFriend = s => { const c = [0, 1, 2].filter(k => !s.ruling.includes(k)); return (c.length ? c : [0, 1, 2]).reduce((t, k) => (s.riv[k].seats > s.riv[t].seats ? k : t)); };
  function spotPlan(s, way, k = null) { // 見込み。win=当選の見込み, cost=費用, person=人が1人必要か
    const o = s.spot; if (!o) return null; if (way === 'pass') return { way, cost: 0, win: 0, person: false, good: 'お金と人を残せる', bad: '名前は広まらない' }; const v = spotShares(s);
    if (way === 'own') { const e = v.map(x => Math.pow(x, 3)); return { way, cost: spotCost(s), person: true, win: clamp(e[0] / sum(e) * (o.kind === 'gov' && o.inc ? 0.45 : 1), 0.01, 0.9), good: o.kind === 'gov' ? '当選すると党の名前が広まり、その県で党の政策を試せる' : '当選すると議席が1つ増え、党の名前が広まる', bad: '落選すると費用と候補者が残らず、勢いも落ちる' }; }
    if (o.kind === 'gov') return { way, cost: 500, person: false, win: o.mine !== undefined ? 0.88 : o.inc ? 0.85 : 0.5, good: o.mine !== undefined ? 'いま協力している知事が、もう4年続ける' : '推薦した候補が当選すると、その県で党の政策を試せる', bad: '無党派の人が少し離れる。落選することもある' };
    const j = k ?? spotFriend(s), e = v.slice(1).map((x, i) => Math.pow(x * (i === j ? 1.15 : 1), 3)); return { way, k: j, cost: 500, person: false, win: e[j] / sum(e), good: '当選すると、党内がまとまる', bad: '自分の党の名前は広まらない' };
  }
  function spotWhy(s, way) { const o = s.spot; if (!o) return 'いまは注目の選挙がない'; if (o.way) return 'もう決めた'; if (way === 'own' && o.mine !== undefined) return 'いまの知事を推している'; if (!['own', 'back', 'pass'].includes(way)) return '3つから選ぶ'; const p = spotPlan(s, way); return s.cash < p.cost ? lack : p.person && s.people < 1 ? '候補者になる人がいない' : null; }
  function spotGo(s, way, k = null) { const w = spotWhy(s, way); if (w) return w; const p = spotPlan(s, way, k); spend(s, p.cost); if (p.person) s.people--; s.spot.way = way; s.spot.k = p.k ?? null; return null; }
  function seatMove(s, o, to) { // 補欠選挙で席が動く。合計は変わらない
    const from = o.holder; if (from === to) return; if (o.house === 'low') { if (from ? !s.riv[from - 1].seats : !s.seats) return; if (from) s.riv[from - 1].seats--; else s.seats--; if (to) s.riv[to - 1].seats++; else s.seats++; s.win = s.win.slice(0, o.seat) + to + s.win.slice(o.seat + 1); return; }
    const u = s.upper, c = u.cls ? u.cls.findIndex(x => x[from] > 0) : -1; if (c < 0) return; u.cls[c][from]--; u.cls[c][to]++; u.me = u.cls[0][0] + u.cls[1][0]; u.riv = [1, 2, 3].map(i => u.cls[0][i] + u.cls[1][i]);
  }
  const spotState = s => ({ aware: s.aware * 100, hype: s.hype * 100, trust: s.trust * 100, unity: s.unity, backing: s.backing, people: s.people });
  function spotEnd(s) {
    const o = s.spot, way = o.way || 'pass', p = spotPlan(s, way, o.k), v = o.kind === 'by' ? spotShares(s) : null, win = way === 'pass' ? null : rnd(s) < p.win, out = { type: 'spotEnd', ...o, way, win, p: p.win, winner: null }, g = v ? 1 : 1.4, W0 = spotState(s); s.spot = null;
    if (v) { out.winner = win ? (way === 'own' ? 0 : o.k + 1) : 1 + pick(s, v.slice(1).map((x, i) => (way === 'back' && i === o.k ? 0 : Math.pow(x, 3)))); seatMove(s, o, out.winner); }
    if (way === 'own' && win) { s.aware = Math.min(1, s.aware + 0.02 * g); s.hype = Math.min(0.8, s.hype + 0.1 * g); s.people += 2 * g; s.backing = Math.min(100, s.backing + 3); } else if (way === 'own') { s.aware = Math.min(1, s.aware + 0.006); s.hype -= 0.06; s.backing = Math.max(0, s.backing - 2); }
    else if (way === 'back') { s.hype -= v ? 0.01 : 0.03; if (!win) s.trust = Math.max(0, s.trust - 0.01); else if (v) { s.unity = Math.min(100, s.unity + 4); s.trust = Math.min(1, s.trust + 0.03); } else { s.backing = Math.min(100, s.backing + 2); for (const q of s.pacts) q.rel = Math.min(1, q.rel + 0.06); } } const W1 = spotState(s); out.fx = Object.keys(W0).map(k => [k, W1[k] - W0[k]]).filter(x => Math.abs(x[1]) > 0.004); return out; // fx=結果で動いた物
  }
  // 予算審議（1〜3月）。与党に自分の票が必要な年だけ、立ち位置を1回選べる。'low'=衆議院で足りない（政策を1つ通せる）, 'up'=参議院だけ足りない（30日で成立するので、一部の修正まで）
  const upRule = s => sum(s.ruling.map(k => s.upper.riv[k])), standOpen = s => { if (s.gov || s.ally || !s.ruling.length) return null; const a = side(s), b = upRule(s); return a < C.MAJ ? (a + s.seats >= C.MAJ ? 'low' : null) : b <= C.UP / 2 && b + upMe(s) > C.UP / 2 ? 'up' : null; };
  const standWhy = s => (s.m % 12 > 2 ? '予算の審議は1月から3月' : s.stand && s.stand.y === Math.floor(s.m / 12) ? '今年はもう決めた' : !standOpen(s) ? '予算の成立に、自分の党の票はかかわらない' : null);
  function standPlan(s, way) { // 見込み。p=うまくいく見込み, others=与党がほかに選べる党の数（多いほど断られやすい）
    const open = standOpen(s); if (!open) return null; const others = [0, 1, 2].filter(k => !s.ruling.includes(k) && (open === 'low' ? side(s) + s.riv[k].seats >= C.MAJ : upRule(s) + s.upper.riv[k] > C.UP / 2)).length;
    return way === 'talk' ? { way, open, others, p: clamp(0.5 + 0.5 * s.trust - 0.12 * others, 0.1, 0.9), trust: open === 'low' ? 0.1 : 0.04, hype: -0.08, good: open === 'low' ? '政策を1つ通せて、信頼が増す' : '予算の一部を直せて、信頼が少し増す', bad: '政府を批判する人の票が離れる。与党がほかの党を選ぶこともある' }
      : { way, open, others, p: 0.5, trust: 0, hype: 0.06, good: '与党の支持を下げやすい', bad: '実績は増えない。自分の支持が上がるとは限らない' };
  }
  function standGo(s, way) {
    const w = standWhy(s); if (w) return w; if (way !== 'talk' && way !== 'against') return 'どちらかを選ぶ'; const p = standPlan(s, way), ok = rnd(s) < p.p, r = s.riv[s.ruler]; s.stand = { y: Math.floor(s.m / 12), way, ok, open: p.open };
    if (way === 'talk') { s.hype += ok ? p.hype : p.hype / 2; if (ok) { s.trust = Math.min(1, s.trust + p.trust); r.wind += 1; } } else { r.wind = Math.max(-35, r.wind - 3 - rnd(s) * 3); s.hype += ok ? p.hype : -p.hype; } return { kind: 'stand', way, ok, open: p.open };
  }
  // これから12か月の締切と山場。多くて6つ、早い順
  function calendar(s) {
    const L = [], next = k => s.m + (k - s.m % 12 + 11) % 12 + 1, add = (w, m, key, name, note) => { if (m > s.m && m - s.m <= 12) L.push({ w, m, key, name, note }); }, o = s.spot, q = o && PREFS[o.area].name;
    add(9, s.vote, 'vote', '総選挙', s.vote - s.m <= 2 ? '投票が近い' : s.lastVote < 0 && s.vote === VOTE1 ? '与党が解散した' : '任期満了。解散で早まることもある'); add(8, nextUpper(s), 'upper', '参議院選挙', '半分の124議席を選び直す'); add(8, nextLocal(s), 'local', '統一地方選挙', `いまの力の入れ方で${unifiedRun(s)}人を立てる`); if (o) add(7, o.m, 'spot', o.kind === 'gov' ? `${q}の知事選` : `${q}の補欠選挙`, o.way ? '対応は決めた' : '立てるか、推薦するか、見送るか'); add(7, s.chief, 'chief', '代表選', `いま行うと、続けられる見込みは${Math.round(chiefOdds(s) * 100)}%`);
    add(6, next(0), 'jan', '交付金の基準日', qualified(s) ? 'この日の議員の数で、1年の交付金が決まる' : '議員5人、または1人と得票2%で受け取れる'); if (s.gov || s.ally || standOpen(s)) add(5, next(2), 'budget', '予算の審議', s.gov ? '3月までに通す。間に合わなければ暫定予算' : s.ally ? '連立の一員として予算に賛成する' : '与党に自分の党の票が必要。4月にずれることもある'); if (s.gov || s.seats) { add(4, next(5), 'june', '国会の会期末', s.gov ? '残った法案と不信任案の山場' : s.ally ? '法案の採決が集まる' : 'この1年の締めくくり。予算案への態度と食いちがうと、信頼が下がる'); add(3, next(11), 'dec', '税制と予算の案', '来年度の税と予算の形が決まる'); } if (s.gov?.review) add(6, s.gov.review.until, 'review', '法律の見直し', '決めないと、そのまま続く'); else if (s.gov?.revNext) add(4, next(9), 'review', '5年目の見直し', `「${s.gov.revNext}」を続けるか、直すか、やめるか`); if (s.gov?.workNext) add(5, s.gov.workNext, 'work', '大きな事業を決める', '3年に1度。3つの県から1つを選ぶ');
    return L.sort((a, b) => b.w - a.w).slice(0, 6).sort((a, b) => a.m - b.m).map(({ m, key, name, note }) => ({ m, key, name, note }));
  }

  // ---- 政権公約の組み合わせ。争点14の両側。cost=年の出（兆円、マイナスは入り）, e=大きな国+/小さな国-, s=変える+/守る-, lay=4つの層への届き方（どちらの側も足して1）, city=都市向き+/地方向き- ----
  // law=この法律が通ると約束を守ったことになる, not=通ると破ったことになる（gov.js の番号）。law がない公約は、not を通さなければ守ったことになる
  const PLANKS = [
    ['tax', '消費税', '消費税を下げる', 0.6, 0.5, 0, [0.2, 0.1, 0.5, 0.2], ['life'], 0, ['zero'], []], ['tax', '消費税', '消費税は下げず、社会保障に充てる', 0, 0.2, -0.1, [0.2, 0.4, 0.05, 0.35], ['care', 'fund'], 0, [], ['zero']],
    ['bond', '経済と借金', '経済の成長へ、先に投資する', 2, 0.5, 0, [0.3, 0.3, 0.2, 0.2], ['grow', 'life'], -0.2, ['plant'], ['slim']], ['bond', '経済と借金', '投資より先に、国債を減らす', -1.5, -0.5, 0, [0.1, 0.2, 0.25, 0.45], ['fund', 'young'], 0.2, ['slim'], []],
    ['edu', '教育', '教育を無償にする', 1.6, 0.8, 0.1, [0.2, 0.1, 0.4, 0.3], ['young', 'life'], 0.3, ['free'], []], ['edu', '教育', '無償より先に、先生と学校の質を上げる', 0.5, -0.1, -0.3, [0.3, 0.3, 0.1, 0.3], ['young', 'home'], -0.3, [], ['free']],
    ['def', '防衛', '防衛力を強める', 1.1, 0.1, -0.8, [0.35, 0.2, 0.2, 0.25], ['order'], -0.2, ['guard'], ['talks']], ['def', '防衛', '防衛費を抑え、外交と救助へ', -0.9, 0.1, 0.7, [0.15, 0.15, 0.35, 0.35], ['peace'], 0.2, ['talks'], ['guard']],
    ['ken', '憲法', '改憲に取り組む', 0, 0, -0.7, [0.3, 0.25, 0.2, 0.25], ['order'], -0.2, ['kenA', 'kenE', 'kenF'], []], ['ken', '憲法', '憲法は今のまま守る', 0, 0, 0.7, [0.2, 0.35, 0.15, 0.3], ['peace'], 0.2, [], ['kenA', 'kenE', 'kenF']],
    ['same', '結婚', '同性婚を認める', 0, 0, 0.9, [0.05, 0.1, 0.5, 0.35], ['free'], 0.6, ['same'], []], ['same', '結婚', '今の結婚の制度を守る', 0, 0, -0.8, [0.45, 0.3, 0.1, 0.15], ['home'], -0.6, [], ['same', 'kenF']],
    ['name', '夫婦の姓', '選択的夫婦別姓を認める', 0, 0, 0.7, [0.05, 0.2, 0.4, 0.35], ['free', 'work'], 0.5, ['name'], ['alias']], ['name', '夫婦の姓', '同じ姓を保ち、旧姓を使える場面を広げる', 0, 0, -0.5, [0.4, 0.25, 0.15, 0.2], ['home', 'work'], -0.5, ['alias'], ['name']],
    ['nuke', '原発', '原発を使う', 0.4, -0.1, -0.6, [0.15, 0.4, 0.15, 0.3], ['grow', 'order'], 0, ['nuke'], ['renew']], ['nuke', '原発', '原発をやめ、新エネルギーへ', 1.3, 0.3, 0.6, [0.4, 0.1, 0.25, 0.25], ['peace', 'local'], 0, ['renew'], ['nuke']],
    ['open', '外国人の働き手', '外国人の働き手を増やす', 0.2, -0.4, 0.6, [0.1, 0.45, 0.1, 0.35], ['grow', 'free'], 0.2, ['open'], ['limit']], ['open', '外国人の働き手', '外国人の受け入れに上限を設ける', 0.1, 0.1, -0.7, [0.35, 0.15, 0.35, 0.15], ['order', 'home'], -0.2, ['limit'], ['open']],
    ['old', '社会保障', '年金の受給開始を遅らせ、現役の負担を軽くする', -3, -0.7, 0.1, [0.05, 0.15, 0.4, 0.4], ['young', 'fund'], 0.5, ['old70'], []], ['old', '社会保障', '年金と医療の給付を守る', 1, 0.6, 0, [0.4, 0.25, 0.15, 0.2], ['care', 'local', 'life'], -0.5, [], ['old70']],
    ['seats', '議員の数', '議員の数を減らす', 0, -0.5, 0, [0.15, 0.05, 0.5, 0.3], ['fund'], 0.4, ['seats'], []], ['seats', '議員の数', '地方と少数の声の議席を守る', 0, 0.2, 0, [0.5, 0.2, 0.05, 0.25], ['local'], -0.4, [], ['seats']],
    ['money', '政治のお金', '企業・団体の献金を禁じる', 0, 0.2, 0.4, [0.1, 0.1, 0.4, 0.4], ['free', 'care'], 0.3, ['money'], []], ['money', '政治のお金', '献金は禁じず、公開を進める', 0, -0.3, -0.2, [0.2, 0.5, 0.1, 0.2], ['grow'], -0.3, [], ['money']],
    ['wage', '最低賃金', '最低賃金を大きく上げる', 0.3, 0.7, 0.2, [0.15, 0.35, 0.4, 0.1], ['work', 'life'], 0.4, ['wage'], []], ['wage', '最低賃金', '賃上げは会社の体力に合わせる', 0, -0.6, -0.1, [0.45, 0.35, 0.05, 0.15], ['grow', 'local'], -0.4, [], ['wage']],
    ['farm', '農業', '農家と米作りへの支援を増やす', 0.8, 0.4, -0.4, [0.5, 0.35, 0.05, 0.1], ['local', 'home'], -0.7, [], ['loose']], ['farm', '農業', '農業や運送の規制をゆるめる', -0.5, -0.8, 0.2, [0.05, 0.2, 0.35, 0.4], ['grow', 'fund'], 0.7, ['loose'], []],
  ].map(([issue, topic, name, cost, e, s, lay, tag, city, law, not], i) => ({ id: issue + (i % 2 ? '-' : '+'), issue, side: i % 2 ? -1 : 1, topic, name, cost, e, s, lay, tag, city, law, not }));
  const PLANK = Object.fromEntries(PLANKS.map(p => [p.id, p])), ISSUES = [...new Set(PLANKS.map(p => p.issue))], RPLANK = [['def+', 'ken+', 'farm+', 'name-'], ['bond-', 'old+', 'farm-', 'seats+'], ['same+', 'wage+', 'edu+', 'def-']];
  const FIRST = { grow: ['bond+', 'farm-', 'open+'], care: ['old-', 'tax-', 'wage+'], peace: ['def-', 'ken-', 'edu+'], tax: ['tax+', 'wage+', 'seats+'], edu: ['edu+', 'old+', 'name+'], def: ['def+', 'nuke+', 'tax-'], new: ['same+', 'name+', 'edu+'], old: ['same-', 'name-', 'farm+'], cut: ['seats+', 'bond-', 'farm-'] }; // 公約を発表する前の、旗印から決まる組み合わせ
  const LIKE = { 'tax+': 'tax', 'edu+': 'edu', 'def+': 'def', 'same+': 'new', 'name+': 'new', 'same-': 'old', 'name-': 'old', 'seats+': 'cut', 'bond-': 'cut' }, RANKS = [['A', 74, 1.3], ['B', 67, 1.14], ['C', 58, 1], ['D', 51, 0.95], ['E', -1, 0.87]];
  const cityMean = PREFS.reduce((x, q) => x + q.city * q.n, 0) / C.SMD;
  const planksOf = s => s.planks || FIRST[s.policy], slots = s => 3 + (s.trust >= 0.3 && s.eff.policy >= 2 ? 1 : 0) + (s.trust >= 0.45 && s.eff.policy >= 2 ? 1 : 0);
  // いま関心の高い争点。年ごとに2つ変わり、物価や金利が高い時は暮らしとお金の争点も。どちらの側の公約にも同じだけ効く。世論調査をするまで、はっきり見えない
  function topics(s) { const y = Math.floor(s.m / 12), t = { seed: (s.salt | 0) + y * 7919 }, h = {}; for (let i = 0; i < 2; i++) h[ISSUES[Math.floor(rnd(t) * ISSUES.length)]] = 2; const n = s.nation; if (n && n.price > 2.6) { h.tax = Math.max(h.tax || 1, 1.3); h.wage = Math.max(h.wage || 1, 1.3); } if (n && n.rate > 3) h.bond = Math.max(h.bond || 1, 1.3); return h; }
  const surveyed = s => !!s.survey && s.m - s.survey.m < 6 && Math.floor(s.survey.m / 12) === Math.floor(s.m / 12);
  const turf = s => { let n = 0, c = 0; s.p.forEach((x, a) => { n += x.me.off; c += x.me.off * PREFS[a].city; }); return n ? c / n - cityMean : 0; }; // 支部が都市に多いか（+）、地方に多いか（-）
  // 組み合わせの点。暮らし=どの層に支持されるか、財源=出と入り、まとまり=支え合うか、違い=ほかの党と重ならないか
  // いまの世論。争点ごとに2年ほどで向きが動き、景気や物価でも動く。+1=進める側、-1=慎重な側
  function pubOf(s) {
    const y = s.m / 24, i0 = Math.floor(y), f = y - i0, at = (k, i) => { const t = { seed: Math.imul((s.salt | 0) + i * 6151, 31) + k * 977 | 0 }; rnd(t); return clamp((rnd(t) + rnd(t) - 1) * 1.7, -1, 1); }, n = s.nation, o = {}; ISSUES.forEach((id, k) => { o[id] = at(k, i0) * (1 - f) + at(k, i0 + 1) * f; });
    if (n) { const add = (id, v) => { o[id] += v; }; if (n.price > 2.6) { add('tax', 0.5); add('wage', 0.5); } if (n.price < 1.5) add('wage', -0.3); if (n.rate > 3) add('bond', -0.6); if (n.g < 0.4) { add('bond', 0.35); add('farm', -0.3); } if (n.jobless > 3) add('open', -0.4); if (n.jobless < 2.4) add('open', 0.3); } for (const id of ISSUES) o[id] = clamp(o[id], -1, 1); return o;
  }
  // ほかの党の公約。総選挙のたびに、党ごとに1つか2つ入れかわる。入れかわる先は、その党の考え方（gov.js の STANCE と同じ向き）に合う物だけ
  const RPOOL = [[0.3, -0.9], [-0.8, 0.2], [0.8, 0.8]].map(([e, d]) => PLANKS.filter(p => p.e * e + p.s * d > 0.1));
  const rivalNew = s => (s.vote0 === undefined ? [[], [], []] : (was => rivalPlanks(s).map((l, k) => l.filter(id => !was[k].includes(id))))(rivalPlanks({ ...s, lastVote: s.vote0 }))); // 前の総選挙から新しく掲げた物
  function rivalPlanks(s) { const e = Math.floor((s.lastVote + 11) / 12), c = RPLANK.map(l => [...l]); if (!e) return c; c.forEach((l, k) => { for (let j = 0; j < 2; j++) { const t = { seed: Math.imul((s.salt | 0) + e * 4241 + k * 83 + j, 17) | 0 }; rnd(t); const i = Math.floor(rnd(t) * l.length), p = RPOOL[k][Math.floor(rnd(t) * RPOOL[k].length)]; if (!l.some(x => PLANK[x].issue === p.issue)) l[i] = p.id; } }); return c; }
  const FOND = { biz: ['grow', 'fund'], labor: ['work', 'life'], farm: ['local', 'home'], med: ['care'], civic: ['free', 'peace'] };
  // 党らしさ。公約1つごとに、協定団体・力の入れ方・支部のある土地・これまでの態度と実績との合い方
  function suits(s, p) {
    const w = wayOf(s), out = []; for (const x of s.pacts) { const g = GROUPS[x.id], r = 0.6 + 0.4 * x.rel, v = (p.law.includes(g.law) || p.not.includes(g.not) ? 34 : 0) - (p.law.includes(g.not) || p.not.includes(g.law) ? 48 : 0) + 11 * p.tag.filter(q => FOND[x.id].includes(q)).length; if (v) out.push({ key: 'pact', id: x.id, name: g.name, v: v * r }); }
    out.push({ key: 'way', v: 130 * (sum(w.map((x, L) => x * p.lay[L])) - 0.25) }); const land = 85 * turf(s) * p.city; if (Math.abs(land) > 1) out.push({ key: 'land', v: land });
    const said = (s.said || {})[p.issue], k = s.kept?.[p.id], z = p.side > 0 ? '+' : '-'; if (said) out.push({ key: 'said', v: said === z ? 14 : -24 }); if (k === 'kept') out.push({ key: 'kept', v: 18 }); if (k === 'broken') out.push({ key: 'kept', v: -30 }); if (s.work > 0.2 && p.law.length) out.push({ key: 'work', v: 14 * s.work }); return out;
  }
  function score(s, ids, hot, pub = null) {
    const P = ids.map(id => PLANK[id]), n = P.length || 1, reach = [0, 1, 2, 3].map(L => 1 - Math.exp(-1.75 * sum(P.map(p => p.lay[L] * (hot[p.issue] || 1))))), mine = [s.eff.local, s.eff.group, s.eff.media, s.eff.policy], T = sum(mine) + 4;
    const w = LAYERS.map((y, L) => (y.share[0] + y.share[1]) / 2 * y.turn / 0.6 * 0.35 + (mine[L] + 1) / T * 0.65), life = clamp(100 * sum(reach.map((r, L) => r * w[L])) / sum(w), 0, 100), net = sum(P.map(p => p.cost)), debt = ids.includes('bond+') ? Math.max(0, net) : 0, money = clamp(92 - 14 * Math.max(0, net - 0.6) - 9 * Math.max(0, -net - 1.8) - debt * 5, 0, 100);
    let pair = 0, c = 0, worst = null, best = null; for (let i = 0; i < P.length; i++) for (let j = i + 1; j < P.length; j++) { const a = P[i], b = P[j], v = Math.max(0, a.e * b.e + a.s * b.s) * 1.1 + 0.42 * a.tag.filter(x => b.tag.includes(x)).length; pair += v; c++; if (!worst || v < worst.v) worst = { v, a: a.id, b: b.id }; if (!best || v > best.v) best = { v, a: a.id, b: b.id }; }
    const unity = clamp(38 + 55 * (c ? pair / c : 0), 0, 100), rp = rivalPlanks(s), D = P.map(p => sum(rp.map((r, k) => (r.includes(p.id) ? -[34, 30, 26][k] : r.includes(p.issue + (p.side > 0 ? '-' : '+')) ? 10 : 0)))), diff = clamp(76 + sum(D) / n, 0, 100);
    const why = P.map(p => ({ id: p.id, rows: suits(s, p) })), fit = clamp(48 + sum(why.map(x => sum(x.rows.map(r => r.v)))) / n, 0, 100), W = pub ? P.map(p => (pub[p.issue] || 0) * p.side) : P.map(() => 0), now = clamp(50 + 58 * sum(W) / n, 0, 100), old = 2.4 * sum(P.map(p => clamp((s.m - ((s.vowAt || {})[p.id] ?? s.m)) / 12 - 1, 0, 3))) / n; // 同じ公約を1年より長く掲げると、少しずつ聞き慣れた物になる
    return { life, money, unity, diff, fit, now, total: life * 0.2 + money * 0.14 + unity * 0.1 + diff * 0.1 + fit * 0.26 + now * 0.2 - old, old, net, debt, reach, worst, best, why, W, crowd: P.filter((p, i) => D[i] < -15).map(p => p.id) };
  }
  const rankOf = v => RANKS.find(r => v >= r[1]);
  // 国債でまかなう分。信頼が上がりにくくなり、大きいほど金利の見込みも上がる（経済規模704兆円に対する発行の増え方から）
  const debtTrust = d => Math.min(0.12, 0.022 * d), debtView = d => ({ n: Math.round(d * 10) / 10, rate: Math.round(d / 7.04 * 0.45 * 100) / 100, trust: -Math.round(debtTrust(d) * 100) });
  const FIVE = ['life', 'money', 'unity', 'diff', 'fit', 'now'];
  function markPlanks(s) { if (!s.planks) { s.mark = null; return null; } const x = score(s, s.planks, topics(s), pubOf(s)), r = rankOf(x.total)[0], was = s.mark?.rank; s.mark = { m: s.m, ids: [...s.planks], total: Math.round(x.total), rank: r, part: Object.fromEntries(FIVE.map(k => [k, Math.round(x[k])])) }; return { was, now: r }; }
  function wasOf(s, ids, x) { // 発表した時（または今年1月）の評価と、いまの評価のちがい。大きく動いた物から
    const k = s.mark; if (!k || !s.planks || ids.length !== k.ids.length || ids.some(i => !k.ids.includes(i))) return null; const d = Object.fromEntries(FIVE.map(q => [q, Math.round(x[q]) - k.part[q]])); return { m: k.m, rank: k.rank, total: k.total, now: rankOf(x.total)[0], d, top: FIVE.filter(q => Math.abs(d[q]) >= 3).sort((a, b) => Math.abs(d[b]) - Math.abs(d[a])).slice(0, 2) };
  }
  // 組み合わせの見通し。世論調査をしていなければ、関心の高い争点を知らないままの大まかな数字（sure=false）。boost=発表中の公約が得票に掛かる倍率
  function manifesto(s, ids = planksOf(s)) {
    const sure = surveyed(s), x = score(s, ids, sure ? topics(s) : {}, sure ? pubOf(s) : null), r = rankOf(x.total), notes = [], step = v => (sure ? Math.round(v) : Math.round(v / 10) * 10), hi = RANKS[RANKS.indexOf(r) - 1];
    if (x.debt > 0) notes.push({ key: 'debt', v: Math.round(x.debt * 10) / 10 }); if (x.old >= 1.5) notes.push({ key: 'old', v: Math.round(x.old) }); if (x.money < 60) notes.push({ key: 'money', v: x.net }); if (x.best && x.best.v > 0.45) notes.push({ key: 'match', a: x.best.a, b: x.best.b }); if (x.crowd.length) notes.push({ key: 'same', ids: x.crowd }); { let L = 0; x.reach.forEach((v, i) => { if (v < x.reach[L]) L = i; }); notes.push({ key: 'layer', layer: LAYERS[L].id }); }
    return { ids: [...ids], life: step(x.life), money: step(x.money), unity: step(x.unity), diff: step(x.diff), fit: step(x.fit), old: Math.round(x.old), now: sure ? step(x.now) : null, debt: debtView(x.debt), why: x.why.map((y, i) => ({ id: y.id, fit: y.rows.map(q => ({ ...q, v: Math.round(q.v) })), now: sure ? Math.round(x.W[i] * 100) : null })), was: wasOf(s, ids, x), total: step(x.total), rank: r[0], next: hi ? { rank: hi[0], need: Math.max(1, Math.ceil(hi[1] - x.total)) } : null, net: Math.round(x.net * 10) / 10, layers: LAYERS.map((y, L) => ({ id: y.id, name: y.name, v: step(x.reach[L] * 100) })), hot: sure ? Object.keys(topics(s)) : null, sure, set: !!s.planks, boost: s.planks ? r[2] : 1, notes, slots: slots(s) };
  }
  const NEUTRAL = { boost: 1, tilt: [1, 1, 1, 1] };
  // 票への効き。段階で全体が、層への届き方で中身が動く。発表するまでは、これまでどおり旗印だけが効く
  // 発信への追い風（s.surge {v 強さ, from, until}）と、閣内での実績（s.work 0〜1）。層ごとの票の倍率
  const lift = s => { const a = s.surge ? s.surge.v : 0, w = s.work || 0, d = betLv(s, 'draft'), q = s.wave ? WAVES[s.wave.kind].lay.map(x => x * s.wave.v) : [0, 0, 0, 0]; return [1 + 0.25 * a + 0.5 * w + q[0], 1 + 0.4 * w + q[1], 1 + 0.12 * d + a + 0.9 * w + q[2], 1 + 0.3 * d + 0.8 * a + 1.0 * w + q[3]]; };
  function voteOf(s) { const v = voteBase(s); if (!s.surge && !s.wave && !s.work && !betLv(s, 'draft')) return v; const l = lift(s); return { boost: v.boost, tilt: v.tilt.map((x, L) => x * l[L]) }; }
  function voteBase(s) { if (!s.planks) return s.lean ? { boost: 1, tilt: s.lean.map(x => 1 + x) } : NEUTRAL; const x = score(s, s.planks, topics(s), pubOf(s)), m = sum(x.reach) / 4; return { boost: rankOf(x.total)[2], tilt: x.reach.map((r, L) => (1 + 0.3 * (r - m)) * (1 + (s.lean?.[L] || 0))) }; }
  const fitOf = (s, q) => (s.planks || !q.fit[s.policy] ? 1 + 0.35 * sum(planksOf(s).map(id => PLANK[id].city)) / planksOf(s).length * (q.city - cityMean) * 2 : q.fit[s.policy]);
  function manifestoWhy(s, ids) { if (!Array.isArray(ids) || ids.length < 3) return '公約は3つから'; if (ids.length > slots(s)) return `いま重ねられるのは${slots(s)}つまで`; if (ids.some(id => !PLANK[id])) return '公約を選ぶ'; if (new Set(ids.map(id => PLANK[id].issue)).size < ids.length) return '1つの争点で選べるのは片方だけ'; if (s.vote - s.m <= 1 && s.planks) return '選挙の直前は変えられない'; return null; }
  function setManifesto(s, ids) { // はじめの発表は無料。後から変えるほど、言ったことが変わったと見られる
    const w = manifestoWhy(s, ids); if (w) return w; const was = s.planks || [], gone = was.filter(id => !ids.includes(id)).length; if (gone) { s.trust = Math.max(0, s.trust - 0.025 * gone); s.hype -= 0.03 * gone; } s.vowAt = Object.fromEntries(ids.map(id => [id, was.includes(id) ? (s.vowAt || {})[id] ?? s.m : s.m])); s.planks = [...ids]; { const o = s.owe || 0; s.owe = score(s, ids, {}).debt; s.trust = Math.max(0, s.trust - 0.008 * Math.max(0, s.owe - o)); } s.kept = Object.fromEntries(Object.entries(s.kept || {}).filter(([id]) => ids.includes(id))); s.seen = doneList(s.nation); const f = ids.map(id => LIKE[id]).find(Boolean); if (f) s.policy = f; markPlanks(s); return null;
  }
  const surveyCost = s => Math.round(400 * size(s) / 100) * 100;
  function survey(s) { if (surveyed(s)) return '今年の結果はもう出ている'; const c = surveyCost(s); if (s.cash < c) return lack; spend(s, c); s.survey = { m: s.m }; return null; }
  // 公約を守ったか。与党の間に通った法律で決まる
  const DONE = { '+tax': n => n.tax?.cons < 10, '+edu': n => n.b?.edu > n.need?.edu * 1.3, '+inv': n => ['edu', 'infra', 'ind'].reduce((a, k) => a + (n.b?.[k] || 0), 0) > ['edu', 'infra', 'ind'].reduce((a, k) => a + (n.need?.[k] || 1), 0) * 1.2, '+plan': n => (n.proj || []).filter(p => p.st === 'run').reduce((a, p) => a + p.cost, 0) >= 1.5, '+def': n => n.b?.def > n.need?.def * 1.2 }, MORE = { 'bond+': ['+inv', '+plan'], 'tax+': '+tax', 'edu+': '+edu', 'def+': '+def' }; // 法律でなく税率や予算で果たした時
  const doneList = n => (n ? [...Object.keys(n.laws || {}).filter(k => n.laws[k]), ...Object.keys(DONE).filter(k => DONE[k](n))] : []);
  const pledges = s => (s.planks || []).map(id => ({ id, name: PLANK[id].name, state: s.kept?.[id] || 'open', law: PLANK[id].law, not: PLANK[id].not }));
  function checkPledges(s) {
    const now = doneList(s.nation), out = []; if (!s.planks) return out; const fresh = s.seen ? now.filter(k => !s.seen.includes(k)) : []; s.seen = now; if (!s.gov || !fresh.length) return out;
    s.kept = s.kept || {}; for (const id of s.planks) { const p = PLANK[id], ok = p.law.some(k => fresh.includes(k)) || [].concat(MORE[id] || []).some(k => fresh.includes(k)), no = p.not.some(k => fresh.includes(k)) || (id === 'tax-' && fresh.includes('+tax')); if ((!ok && !no) || s.kept[id]) continue; s.kept[id] = ok ? 'kept' : 'broken'; s.trust = clamp(s.trust + (ok ? 0.05 : -0.09), 0, 1); s.backing = clamp(s.backing + (ok ? 1.5 : -3), 0, 100); if (!ok) s.flips = (s.flips || 0) + 1; out.push({ type: 'pledge', id, ok }); } return out;
  }

  // ---- 地域を固める効果。県の中と隣の県に支部が集まると、活動家が助け合う。広く置けば、名前が全国に広まりやすい ----
  const NEAR = Object.fromEntries('北海道:青森 青森:岩手,秋田 岩手:宮城,秋田 宮城:秋田,山形,福島 秋田:山形 山形:福島,新潟 福島:茨城,栃木,群馬,新潟 茨城:栃木,埼玉,千葉 栃木:群馬,埼玉 群馬:埼玉,新潟,長野 埼玉:千葉,東京,山梨,長野 千葉:東京 東京:神奈川,山梨 神奈川:山梨,静岡 新潟:富山,長野 富山:石川,岐阜,長野 石川:福井,岐阜 福井:岐阜,滋賀,京都 山梨:長野,静岡 長野:岐阜,静岡,愛知 岐阜:愛知,三重,滋賀 静岡:愛知 愛知:三重 三重:滋賀,京都,奈良,和歌山 滋賀:京都 京都:大阪,兵庫,奈良 大阪:兵庫,奈良,和歌山 兵庫:鳥取,岡山,徳島 奈良:和歌山 鳥取:島根,岡山,広島 島根:広島,山口 岡山:広島,香川 広島:山口,愛媛 山口:福岡 徳島:香川,愛媛,高知 香川:愛媛 愛媛:高知,大分 福岡:佐賀,熊本,大分 佐賀:長崎 熊本:大分,宮崎,鹿児島 大分:宮崎 宮崎:鹿児島 鹿児島:沖縄'.split(' ').map(x => x.split(':')).map(([a, b]) => [a, b.split(',')]));
  { const id = Object.fromEntries(PREFS.map(q => [q.name, q.id])); PREFS.forEach(q => { q.near = []; }); for (const a in NEAR) for (const b of NEAR[a]) { PREFS[id[a]].near.push(id[b]); PREFS[id[b]].near.push(id[a]); } }
  const dense = (s, a) => { const q = PREFS[a]; let t = 0; for (const b of q.near) t += s.p[b].me.off / PREFS[b].n; return 0.65 * s.p[a].me.off / q.n + 0.35 * t / q.near.length; }, wide = s => { let n = 0; for (const x of s.p) if (x.me.off) n++; return n / 47; }; // どちらも0〜1

  // ---- 党の執行部。人ごとに5つの力があり、4人の力を合わせた物が、裏で党を動かす ----
  const STAFF = { sec: { name: '幹事長', job: '党をまとめ、支部を増やす' }, ele: { name: '選挙対策', job: '候補者を育て、地方選を戦う' }, pol: { name: '政策', job: '公約と国会での提案' }, fin: { name: '会計', job: '寄付と経費' } };
  // 力。home=その力がいちばん生きる役。fx=党の力が100の時の動き（unity 一体感, backing 党内の支持, people 月の候補者, win 地方選の当選, aware 広まり, trust 信頼, gift 小口の寄付の割合, save 本部の費用の割合, speed 任せた時に置く支部の数）。数は仮
  const POWERS = { charm: { name: '求心力', home: 'sec', fx: { unity: 9, backing: 4, speed: 0.3 } }, vote: { name: '選挙力', home: 'ele', fx: { win: 0.04, people: 0.3 } }, policy: { name: '政策力', home: 'pol', fx: { trust: 0.045 } }, voice: { name: '発信力', home: null, fx: { aware: 0.02 } }, money: { name: '資金力', home: 'fin', fx: { gift: 0.2, save: 0.2 } } }, PW = Object.keys(POWERS), mainOf = r => PW.find(k => POWERS[k].home === r);
  // 人の力は40〜81から始まる。人の番号で決まり、いつ見ても同じ。役をつとめて伸びた分は s.grown に残る
  const able = (s, id) => s.grown?.[id] || Object.fromEntries(PW.map((k, i) => { let h = Math.imul(id + 17, 2654435761) ^ Math.imul((s.salt | 0) + i * 7919 + 5, 1597334677); h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; h = Math.imul(h, 3266489917); return [k, 40 + ((h ^ (h >>> 16)) >>> 0) % 42]; }));
  const firstAb = (s, r) => { const p = s.staff[r]; return p.ab || { ...able(s, p.id ?? s.folk?.post?.[r] ?? 900000 + (p.kind | 0)), [mainOf(r)]: 47 + 14 * ((p.lv || 2) - 1) }; }; // 前の保存の人は、力 1〜5 から数字に直す
  // いまの力。役の力は2年で14、ほかの力は2年で6伸びる
  const abOf = (s, r) => { if (!s.staff?.[r]) return null; const a = firstAb(s, r), d = Math.max(0, s.m - s.staff[r].m); return Object.fromEntries(PW.map(k => [k, Math.min(99, a[k] + Math.floor(d * (k === mainOf(r) ? 14 : 6) / 24))])); };
  // 党の力 0〜99。その力が生きる役の人は、倍に数える。空いている役は0
  const teamOf = s => Object.fromEntries(PW.map(k => { let v = 0, w = 0; for (const r in STAFF) { const c = POWERS[k].home === r ? 2 : 1; w += c; if (s.staff?.[r]) v += abOf(s, r)[k] * c; } return [k, Math.round(v / w)]; }));
  const STAFF_NEED = [[8, 1], [25, 10], [50, 26], [85, 51]]; // 枠が1つ増える線。[支部の数, 国会議員の数] のどちらか
  const staffMax = s => { const o = offices(s), n = s.seats + upMe(s); return STAFF_NEED.filter(([a, b]) => o >= a || n >= b).length; };
  const staffNext = s => { const max = staffMax(s), q = STAFF_NEED[max]; return { max, need: q ? { off: q[0], mps: q[1] } : null, off: offices(s), mps: s.seats + upMe(s) }; };
  // 候補は3人。名簿があれば党の人（folk.js の who）、なければ番号だけの人。2年ごとに変わる。fit=就いた時の党内の支持の動き。求心力で決まる
  function staffPicks(s, role) { if (!STAFF[role]) return []; const t = Math.floor(s.m / 24) * 40 + Object.keys(STAFF).indexOf(role) * 10 + 1000000, ids = (s.folk && ui.who?.(s, role)) || []; return (ids.length ? ids : [t, t + 1, t + 2]).map((id, i) => { const ab = able(s, id); return { i, role, id, ab, main: ab[mainOf(role)], fit: Math.round((ab.charm - 58) / 4) }; }); }
  const gradeOf = (s, r) => (s.staff?.[r] ? clamp(1 + Math.floor((abOf(s, r)[mainOf(r)] - 40) / 14), 1, 5) : 0); // 役の仕事の力 1〜5。その役の力の数字から決まる
  function appointWhy(s, role) { return !STAFF[role] ? '役を選ぶ' : !staffMax(s) ? '執行部の1人目の枠は、支部8か所か国会議員1人から' : !s.staff?.[role] && Object.keys(s.staff || {}).length >= staffMax(s) ? `執行部の${staffMax(s) + 1}人目の枠は、支部${STAFF_NEED[staffMax(s)][0]}か所か国会議員${STAFF_NEED[staffMax(s)][1]}人から` : s.staff?.[role] && s.m - s.staff[role].m < 6 ? '就いてから半年は交代できない' : null; }
  function appoint(s, role, i) { const w = appointWhy(s, role), p = staffPicks(s, role)[i]; if (w) return w; if (!p) return '人を選ぶ'; const old = s.staff?.[role]; if (old?.id) s.grown = { ...(s.grown || {}), [old.id]: abOf(s, role) }; s.staff = { ...(s.staff || {}), [role]: { id: p.id, ab: p.ab, m: s.m } }; s.backing = clamp(s.backing + p.fit - (old ? 3 : 0), 0, 100); return null; }
  const inherit = (s, role, id) => { s.staff = { ...s.staff, [role]: { id, ab: able(s, id), m: s.m - 6 } }; }; // 役の人が党を去り、ほかの人が引き継ぐ
  // 置くだけで効く、役ごとの仕事。力 1〜5 に比例する（数は仮）。野党でも与党でも同じ
  const CRAFT = { sec: 3, ele: 0.025, pol: 0.02, fin: 0.03 }, craft = (s, r) => CRAFT[r] * gradeOf(s, r);
  const spared = s => { const x = sum(s.p.map((q, a) => q.me.off * C.KEEP * PREFS[a].land)); return (hq(offices(s)) + x) * craft(s, 'fin'); }; // 会計がむだを見直して浮く、毎月の額
  function craftView(s, r) { const g = gradeOf(s, r); return { r, g, v: r === 'ele' ? s.drill || 0 : r === 'fin' ? spared(s) : craft(s, r), goal: craft(s, r) }; }
  const skill = (s, k) => { if (!s.staff) return 0; const q = PW.find(x => k in POWERS[x].fx), v = POWERS[q].fx[k]; let n = 0, w = 0; for (const r in STAFF) { const c = POWERS[q].home === r ? 2 : 1; w += c; if (s.staff[r]) n += abOf(s, r)[q] * c; } return v * n / w / 100 / (1 + 0.12 * (s.meddle || 0)); }; // 任せた仕事に手を出し続けると、執行部の力が出ない
  const WAYS = { dense: '力を入れる県とその隣に集中する', wide: '多くの県に少しずつ置く', hold: 'いまの支部を守る' };
  const delegateWhy = s => (s.staff?.sec || s.staff?.ele ? null : '幹事長か選挙対策を置くと任せられる');
  function delegate(s, way) { if (way === null || way === 'none') { s.deleg = null; return null; } const w = delegateWhy(s); if (w) return w; if (!WAYS[way]) return '方針を選ぶ'; s.deleg = way; return null; }
  // 任せた時に、次に支部を置く県。固める: 重点の県と隣が埋まっているほど / 広く: 支部の少ない県から
  function staffPref(s) { let top = -1, best = -1; for (const q of PREFS) { const x = s.p[q.id].me; if (x.off >= q.n) continue; const f = x.off / q.n, v = fitOf(s, q) / Math.sqrt(q.land) / (0.7 + 0.3 * sum(s.p[q.id].riv.map((r, k) => (r.root ?? 1) * [0.46, 0.34, 0.2][k]))) * (s.deleg === 'wide' ? 1.6 - f : 0.5 + 1.8 * dense(s, q.id) + (x.focus ? 0.5 : 0) + (q.id === s.home ? 0.3 : 0)); if (v > best) { best = v; top = q.id; } } return top; }
  function staffTurn(s) { // 執行部の1か月。蓄えと選挙の費用を残し、赤字の間は急がない
    if (!s.deleg || delegateWhy(s)) return null; const out = { type: 'staff', way: s.deleg, opened: [], hired: 0 }, f = must(s), pr = profit(s), keep = Math.max(f * 3, -pr * Math.min(10, s.vote - s.m)) + (s.vote - s.m < 6 ? C.LIST + offices(s) * C.RUN : 0), n = Math.max(1, Math.round((2 + offices(s) / 30) * (1 + skill(s, 'speed')) / (1 + 0.12 * (s.meddle || 0)) * 1.5));
    if (s.deleg !== 'hold') for (let k = 0; k < n && s.cash > keep + 900 && offices(s) < Math.max(5, hands(s)) && (offices(s) < 5 || pr > -s.cash / 24); k++) { if (s.people < 1) { if (s.heat > 5 || hire(s)) break; out.hired++; } const a = staffPref(s); if (a < 0 || openAt(s, a)) break; out.opened.push(a); }
    if (s.deleg === 'dense' && focused(s) < focusMax(s)) { let top = -1, v = 0; s.p.forEach((x, a) => { if (!x.me.focus && x.me.off && dense(s, a) * PREFS[a].n > v) { v = dense(s, a) * PREFS[a].n; top = a; } }); if (top >= 0) setFocus(s, top, true); } if (out.opened.length || out.hired) s.acted = s.m; return out.opened.length || out.hired ? out : null;
  }
  // ---- 分業。役ごとに担当の分野を任せると、3か月に1度、自分で判断して1つ進める。力の配分・公約・合流・総選挙は代表が決める ----
  const DUTY = { sec: '支部を増やし、運営する人手を保つ', ele: '候補者の公募、波への備え', pol: '大きな計画。協定の相手は代表に聞く', fin: '寄付、借入、返済、支部長の活動費' };
  const dutyWhy = (s, r) => (!STAFF[r] ? '役を選ぶ' : !s.staff?.[r] ? 'この役に人を置くと任せられる' : null);
  function setDuty(s, r, on) { const w = on ? dutyWhy(s, r) : null; if (w) return w; s.duty = { ...(s.duty || {}), [r]: !!on }; if (r === 'sec') { if (on && !s.deleg) s.deleg = 'dense'; if (!on) s.deleg = null; } return null; }
  const dutySpare = s => s.cash - Math.max(must(s) * 6, -profit(s) * 12) - (s.vote - s.m < 8 ? listCost(s) + offices(s) * C.RUN : 0); // 執行部が使ってよいお金。残りは代表のために取っておく
  function dutyTurn(s) {
    if (!s.duty || !s.staff || s.gov) return []; const out = [], did = (role, what, n = 0) => out.push({ type: 'duty', role, what, n }), on = r => s.duty[r] && s.staff[r];
    if (on('ele')) { if (!waveWhy(s) && dutySpare(s) > waveCost(s) * 0.5) { waveDrive(s); did('ele', 'wave'); } else if (s.m % 3 === 1 && s.people < 3 && s.heat < 4 && dutySpare(s) > hireCost(s) * 3) { let n = 0; while (n < Math.max(1, gradeOf(s, 'ele') - 1) && !hire(s)) n++; if (n) did('ele', 'hire', n); } }
    if (on('fin') && s.m % 6 === 4) { const n = s.aid || 0, up = aidCost(s, Math.min(3, n + 1)) - aidCost(s); if (n && s.cash < fixed(s) * 2 && profit(s) < 0) { if (!setAid(s, n - 1)) did('fin', 'aid', n - 1); } else if (n < 3 && profit(s) > up * 1.3 && dutySpare(s) > Math.max(up * 24, fixed(s) * 6) && !setAid(s, n + 1)) did('fin', 'aid', n + 1); }
    if (on('fin') && s.m % 3 === 2) { const c = s.cash; if (appealGot(s) > 400 && s.tired < 0.3 && !appeal(s)) did('fin', 'appeal', s.cash - c); else if (!partyWhy(s) && !party(s)) did('fin', 'party', s.cash - c); else if (s.debt > 0 && dutySpare(s) > fixed(s) * 6) { const n = Math.round(Math.min(s.debt, ownCash(s) * 0.25)); if (n > 100 && !repay(s, n)) did('fin', 'repay', n); } else if (s.cash < fixed(s) * 3 && !lendWhy(s) && !s.lend.length && !lend(s)) did('fin', 'lend', s.cash - c); }
    if (on('pol') && s.m % 3 === 0) { /* 協定には法律の約束が付くので、執行部は結ばない。話ができる相手がいる時に、1年に1度だけ代表へ聞く。相手の名前は挙げない */ if (s.m - (s.askPact ?? -99) >= 12 && s.pacts.length < 2 && Object.keys(GROUPS).some(k => !pactWhy(s, k))) { s.askPact = s.m; did('pol', 'ask'); } { const b = Object.keys(BETS).map(k => [k, betWhy(s, k) ? 0 : betPlan(s, k).p]).filter(x => x[1] >= 0.62 - 0.04 * gradeOf(s, 'pol') && dutySpare(s) > betCost(s, x[0])).sort((x, y) => y[1] - x[1])[0]; if (b && typeof bet(s, b[0]) !== 'string') did('pol', 'bet', b[0]); } }
    if (out.length) s.acted = s.m; return out;
  }
  const byHand = f => (s, ...a) => { const w = f(s, ...a); if (!w && s.deleg) s.meddle = Math.min(10, (s.meddle || 0) + 1); return w; };

  // ---- 党の支持（内閣支持率とは別の数字）が、この3か月で動いた理由。大きい物から2つまで ----
  const snap = s => ({ m: s.m, poll: count(s).pr * 100, aware: s.aware, trust: s.trust, hype: s.hype, kin: s.kin, gone: s.gone, lean: s.lean || null, surge: s.surge || null, wave: s.wave || null, work: s.work || 0, planks: s.planks || null, policy: s.policy, rel: s.pacts.map(x => [x.id, x.rel]), wind: s.riv.map(x => x.wind), me: s.p.flatMap((x, a) => (x.me.off || x.me.loc ? [[a, x.me.off, Math.round(x.me.m), Math.round(x.me.loc * 10) / 10]] : [])) });
  function moved(s) {
    const o = (s.snaps || [])[0]; if (!o || o.m >= s.m) return null; const t = { ...s, aware: o.aware, trust: o.trust, hype: o.hype, kin: o.kin, gone: o.gone, lean: o.lean, surge: o.surge || null, wave: o.wave || null, work: o.work || 0, planks: o.planks, policy: o.policy, pacts: o.rel.map(([id, rel]) => ({ id, rel })), riv: s.riv.map((r, k) => ({ ...r, wind: o.wind[k] })), p: s.p.map(x => ({ ...x, me: { ...x.me, off: 0, m: 0, loc: 0 } })) }; for (const [a, off, m, loc] of o.me) t.p[a].me = { ...t.p[a].me, off, m, loc };
    const f = () => count(t).pr * 100, L = []; let was = f(); for (const [key, label, go] of [['party', '支部・党員・地方議員', () => { t.p = s.p; }], ['aware', '知名度', () => { t.aware = s.aware; }], ['trust', '政策への信頼', () => { t.trust = s.trust; }], ['hype', 'いまの勢い', () => { t.hype = s.hype; }], ['surge', '発信への追い風', () => { t.surge = s.surge; }], ['wave', '広がった応援', () => { t.wave = s.wave; }], ['work', '閣内での実績', () => { t.work = s.work; }], ['group', '団体との関係', () => { t.pacts = s.pacts; }], ['pledge', '公約と国会での態度', () => { t.planks = s.planks; t.lean = s.lean; t.policy = s.policy; }], ['merge', '合流した党の票', () => { t.kin = s.kin; t.gone = s.gone; }], ['rival', '他党の勢い', () => { t.riv = s.riv; }]]) { go(); const v = f(); L.push({ key, label, v: v - was }); was = v; }
    const now = count(s).pr * 100, d = now - o.poll; L.push({ key: 'nation', label: '国と地域の動き', v: d - sum(L.map(x => x.v)) }); return { was: o.poll, now, d, months: s.m - o.m, rows: L.filter(x => x.v * d > 0 && Math.abs(x.v) >= 0.05).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).slice(0, 2), all: L };
  }
  // ---- 法案の賛成を集める。どの党の賛成で、衆参あと何票か。odds=GOV.moveOdds の party（各党が賛成する見込み p） ----
  function billVotes(s, odds = null) { const need = [C.MAJ, C.UP / 2 + 1], have = [s.seats, upMe(s)], by = [0, 1, 2].map(k => ({ k, name: RIVALS[k].name, ruling: s.ruling.includes(k), low: s.riv[k].seats, up: s.upper.riv[k], p: odds?.[k]?.p ?? null })), short = need.map((n, i) => Math.max(0, n - have[i])), set = [1, 2, 3, 4, 5, 6, 7].filter(c => [0, 1].every(i => have[i] + sum(by.map((x, k) => (c >> k & 1 ? (i ? x.up : x.low) : 0))) >= need[i])).filter((c, i, L) => !L.some(d => d !== c && (d & c) === d)).map(c => [0, 1, 2].filter(k => c >> k & 1)); return { low: { have: have[0], need: need[0], short: short[0] }, up: { have: have[1], need: need[1], short: short[1] }, by, sets: set.sort((x, y) => x.length - y.length) }; } // sets=この党（の組）が賛成すれば通る
  const lobbied = (s, id, k) => ((s.lobby || {})[id] || [0, 0, 0])[k], lobbyCost = s => 1500, lobbyGain = (s, id, k) => (0.1 + 0.14 * s.trust + 0.02 * s.eff.policy) * (1 - lobbied(s, id, k) / 0.5);
  const lobbyWhy = (s, id, k) => (s.gov ? '野党の時に使える' : s.seats + upMe(s) < 1 ? '国会議員がいると話ができる' : ![0, 1, 2].includes(k) ? '党を選ぶ' : s.m - (s.last.lobby ?? -9) < 1 ? '今月はもう話し合った' : lobbied(s, id, k) > 0.42 ? 'もう十分に話し合った' : s.cash < lobbyCost(s) ? lack : null);
  function lobby(s, id, k) { const w = lobbyWhy(s, id, k); if (w) return w; const g = lobbyGain(s, id, k), v = [...((s.lobby || {})[id] || [0, 0, 0])]; v[k] += g; s.lobby = { ...(s.lobby || {}), [id]: v }; s.last.lobby = s.m; spend(s, lobbyCost(s)); return { kind: 'lobby', id, k, gain: g, now: v[k] }; } // 案の説明と修正の相談。月に1回、少しずつ薄れる

  // ---- 有権者の声。低い数字からだけ出す。v=0〜100（低いほど困っている）。文は画面側 ----
  function voices(s, a = null) {
    const x = score(s, planksOf(s), topics(s), pubOf(s)), L = [{ who: 'float', key: 'money', v: x.money }, { who: 'issue', key: 'unity', v: x.unity }, { who: 'float', key: 'diff', v: x.diff }, ...LAYERS.map((y, i) => ({ who: y.id, key: 'life', v: x.reach[i] * 100 })), { who: 'issue', key: 'trust', v: s.trust * 160 }, { who: 'member', key: 'party', v: Math.min(s.unity, s.backing) }, { who: 'member', key: 'cash', v: profit(s) >= 0 ? 100 : clamp(s.cash / -profit(s) * 5, 0, 100) }]; if (careOf(s) < 0.9) L.push({ who: 'member', key: 'care', v: (careOf(s) - 0.35) * 90 }); if (drive(s) < 1) L.push({ who: 'member', key: 'idle', v: (drive(s) - 0.45) * 100 }); if (s.tired > 0.3) L.push({ who: 'member', key: 'tired', v: 100 - s.tired * 100 }); if (Object.values(s.kept || {}).includes('broken')) L.push({ who: 'issue', key: 'pledge', v: 20 });
    if (a === null) L.push({ who: 'float', key: 'name', v: s.aware * 130 }); else { const q = PREFS[a], me = s.p[a].me; L.push({ who: 'local', key: 'face', v: me.off / q.n * 60 + Math.min(40, me.loc / q.n * 12) }, { who: 'float', key: 'name', v: (s.aware + 0.15 * me.off / q.n) * 130 }); if (me.off) L.push({ who: 'member', key: 'alone', v: dense(s, a) * 160 }); }
    return L.filter(y => y.v < 55).sort((p, q) => p.v - q.v).slice(0, 4).map(y => ({ ...y, v: Math.round(clamp(y.v, 0, 100)) }));
  }
  // 年に一度の党勢の比べ。[自分, 他党3つ]。他党の資金は、交付金と党費からの目安（est）。was=去年の1月
  function yearly(s) {
    const e = count(s), n = PREFS.reduce((x, q) => x + q.n, 0), now = [{ name: s.party, me: true, poll: e.pr * 100, members: Math.round(members(s)), cash: Math.round(s.cash), locals: Math.round(locals(s)), seats: s.seats + upMe(s), est: false }, ...RIVALS.map((r, k) => { const pr = sum(e.prefVotes.map((v, a) => v[k + 1] * PREFS[a].n)) / n, m = sum(s.p.map(x => x.riv[k].m)), seats = s.riv[k].seats + s.upper.riv[k]; return { name: r.name, me: false, poll: pr * 100, members: Math.round(m), cash: Math.round((C.GRANT / 2 * (seats / (C.TOTAL + C.UP) + pr) + m * C.DUES * 6) * 0.6), locals: Math.round(sum(s.p.map(x => x.riv[k].loc))), seats, est: true }; })];
    return now.map((x, i) => ({ ...x, was: (s.m % 12 ? s.yrNow : s.yr)?.[i] || null }));
  }

  const drive = s => (s.gov || s.acted === undefined ? 1 : 1 - 0.55 * clamp((s.m - s.acted - 8) / 16, 0, 1)); // 代表が動かない月が続くと、発信も政策づくりも細る
  // ---- 支部を運営する人手。党員・地方議員・執行部から生まれ、ゆっくり増える。人手を超えて支部を置くと、1か所ごとの育ちが落ち、地方議員が離れる ----
  const betLv = (s, id) => (s.got || {})[id] || 0;
  const handParts = s => [['本部の職員', 12], ['党員', members(s) / 1200], ['地方議員', locals(s) * 0.37], ['地方議員に入れる力', 9 * Math.max(0, s.eff.local - 1)], ['執行部', 4 * Object.keys(s.staff || {}).length + craft(s, 'sec')], ['地方組織の全国展開', betLv(s, 'spread') * 35], ['本部の情報網', betLv(s, 'net') * 8]], handGoal = s => sum(handParts(s).map(x => x[1]));
  const hands = s => s.hands ?? Math.max(12, offices(s), handGoal(s)); // 古い保存は、いまの支部の数から始まる
  const careOf = s => { const o = offices(s); return o ? Math.min(1, hands(s) / o) : 1; }; // 1=行きとどいている
  function care(s) { const o = offices(s), h = hands(s), c = careOf(s); return { hands: h, goal: handGoal(s), offices: o, care: c, spare: h - o, grow: 1 - carePow(c), lose: 1 - Math.pow(1 - (1 - c) * 0.03, 12) }; }
  const carePow = c => 0.2 + 0.8 * Math.pow(c, 1.6);
  // ---- 追い風。発信に力を注ぐ党に、数年に一度、支持が大きくふくらむ時が来る。1年ほどで終わる。その間に総選挙があり、全国に候補者がいれば大勝になる。候補者がいなければ比例だけの伸びで終わる ----
  const surgeOdds = s => { if (s.gov || s.surge || s.eff.media < 3 || s.m - (s.surged ?? -99) < 24) return 0; const only = s.eff.media / Math.max(1, sum(KEYS.map(k => s.eff[k]))); return 0.045 * clamp((s.aware - 0.2) * 2, 0, 1) * clamp(only * 2.2 - 0.9, 0, 1) * (1 + clamp(-(s.riv[s.ruler]?.wind || 0) / 30, -0.4, 0.8)); }; // 今月始まる見込み
  const readyRun = s => Math.min(C.SMD - offices(s), runMax(s)) / Math.max(1, C.SMD - offices(s)); // 支部のない区のうち、いま候補者を立てられる割合
  function surgeTurn(s) { if (s.surge) { if (s.m < s.surge.until) return []; const v = s.surge.v; s.surge = null; s.surged = s.m; s.hype = Math.max(-0.5, s.hype - 0.1 * v); return [{ type: 'surge', on: false }]; } const p = surgeOdds(s); if (!p || rnd(s) >= p) return []; s.surge = { v: (1.8 + rnd(s) * 0.7) * (0.4 + 0.6 * s.aware), from: s.m, until: s.m + 10 + Math.floor(rnd(s) * 6) }; return [{ type: 'surge', on: true, until: s.surge.until, ready: readyRun(s) }]; }
  // ---- 躍進の波。発信に絞らない、まだ小さな党にも、5年に1度ほど大きく伸びる時が来る。半年前に前ぶれが見え、備え（知名度・人・その育て方の土台・資金）が足りないと不発に終わる。大きな党ほど小さい ----
  const WAVES = {
    local: { name: '地方からの期待', omen: '地方議員の仕事ぶりが、県の新聞で続けて取り上げられている', lay: [1.6, 0.7, 0.5, 0.5], base: s => sum(s.p.map(x => x.me.loc)) / 40 },
    group: { name: '働く人たちの後押し', omen: '働く人や事業者の集まりで、党の名前が出るようになった', lay: [0.8, 1.6, 0.4, 0.5], base: s => sum(s.pacts.map(x => 0.35 + 0.4 * x.rel)) },
    policy: { name: '政策への注目', omen: '党の政策案を、専門家や新聞が比べて取り上げ始めた', lay: [0.4, 0.5, 0.9, 1.6], base: s => s.trust / 0.3 },
    media: { name: '新しい党への関心', omen: '党の動画や街頭演説に、初めて見る人が増えている', lay: [0.4, 0.3, 1.6, 0.9], base: s => 0.3 + s.eff.media / 4 },
  };
  const young = s => clamp(1.15 - s.seats / 110, 0, 1) * clamp(1.3 - count(s).pr * 100 / 12, 0, 1) * clamp(s.m / 96, 0.25, 1), /* 長く続けてきた、まだ小さな党ほど大きい */ waveOpen = s => !s.gov && !s.surge && !s.wave && !s.omen && s.m >= 12 && KEYS.filter(k => s.eff[k]).length >= 3 && s.eff.media < 3 + (sum(KEYS.map(k => s.eff[k])) - s.eff.media > s.eff.media ? 2 : 0) && s.m - (s.waved ?? -20) >= 24 && young(s) > 0;
  const waveOdds = s => { if (!waveOpen(s)) return 0; const left = s.vote - s.m; return 0.1 * clamp(s.aware / 0.3, 0.3, 1) * (left >= 7 && left <= 20 ? 2 : left < 7 ? 0 : 0.5); }; // 選挙が近づくと、政治への関心が高まる
  function waveReady(s, kind = s.omen?.kind) { if (!kind) return null; const part = { known: clamp(s.aware / 0.5, 0, 1), people: clamp((offices(s) + s.people) / 60, 0, 1), base: clamp(WAVES[kind].base(s), 0, 1), drive: s.omen?.drive ? 1 : 0 }; const v = 0.25 * part.known + 0.25 * part.people + 0.25 * part.base + 0.25 * part.drive; return { v, part, ok: v >= WAVE_NEED }; }
  const WAVE_NEED = 0.4, waveCost = s => Math.round((3000 + 90 * offices(s) + 250 * s.seats) / 100) * 100;
  const waveWhy = s => (!s.omen ? '前ぶれが見えた時にできる' : s.omen.drive ? 'もう備えた' : s.cash < waveCost(s) ? lack : null);
  function waveDrive(s) { const w = waveWhy(s); if (w) return w; spend(s, waveCost(s)); s.omen.drive = true; s.people += 3; return null; } // 全国での候補者の公募と集会。波の備え
  function waveTurn(s) {
    if (s.wave) { if (s.m < s.wave.until) return []; const kind = s.wave.kind; s.hype = Math.max(-0.5, s.hype - 0.06 * s.wave.v); s.wave = null; s.waved = s.m; return [{ type: 'wave', on: false, kind }]; }
    if (s.omen) { if (s.gov) { s.omen = null; return []; } if (s.m < s.omen.at) return []; const { kind } = s.omen, x = waveReady(s); s.omen = null; s.waved = s.m; if (!x.ok) return [{ type: 'wave', on: false, miss: true, kind, ready: x }]; s.wave = { kind, v: WAVE_V * x.v * young(s), from: s.m, until: s.m + 15 }; return [{ type: 'wave', on: true, kind, until: s.wave.until, ready: x }]; }
    const p = waveOdds(s); if (!p) return []; const t = { seed: Math.imul(s.seed ^ 0x9e3779b9, 31) + s.m * 7919 | 0 }; rnd(t); if (rnd(t) >= p) return []; let u = rnd(t) * sum(KEYS.map(k => s.eff[k] + 0.2)), kind = 'media'; for (const k of KEYS) { u -= s.eff[k] + 0.2; if (u <= 0) { kind = k; break; } }
    s.omen = { kind, from: s.m, at: s.m + 6 }; return [{ type: 'omen', kind, at: s.omen.at, need: WAVE_NEED, ready: waveReady(s) }];
  }
  const WAVE_V = 2.6;
  // ---- 閣内の実績。連立の一員として大臣を出している間、半年ごとに担当の仕事が実るかが決まる。政策の力と信頼がものを言う。実績は次の総選挙で票になり、閣外に出ると少しずつ薄れる ----
  const workParts = s => [['もとの見込み', 0.12], ['政策の力', 0.11 * s.eff.policy], ['政策への信頼', 0.35 * s.trust]], workOdds = s => clamp(sum(workParts(s).map(x => x[1])), 0.1, 0.9);
  function workTurn(s) { if (s.gov) { s.work = 0; return []; } if (!s.ally) { if (s.work) { s.work *= 0.985; if (s.work < 0.01) s.work = 0; } return []; } if (s.inCab === undefined || s.inCab === null) s.inCab = s.m; if ((s.m - s.inCab) % 6 || s.m === s.inCab) return []; const p = workOdds(s), ok = rnd(s) < p; s.work = clamp((s.work || 0) + (ok ? 0.17 : -0.05), 0, 1); s.trust = clamp(s.trust + (ok ? 0.03 : -0.02), 0, 1); if (!ok) s.hype -= 0.04; return [{ type: 'work', ok, p, now: s.work }]; }

  // ---- 大きな賭け。数年かけて実る。外れることもある（外れても一部は残る）。実った後は維持費がかかる ----
  const BETS = {
    scout: { name: '候補者を全国で募る', base: 15000, months: 18, good: '候補者になる人が集まり、どの区の候補も強くなる', bad: '集まらなければ、費用の多くは戻らない' },
    net: { name: '党の名前を広める', base: 25000, months: 24, good: '名前と政策が広まり、支部の運営も楽になる', bad: '使われなければ、維持費だけが残る' },
    ready: { name: '次の選挙の候補者をそろえる', base: 18000, months: 9, good: '次の総選挙で、支部のない区にも強い候補者を広く立てられる', bad: '総選挙が終わると、名簿は作り直しになる' },
    draft: { name: '政権を取った後の計画を示す', base: 45000, months: 18, good: '次の総選挙で、政策を重く見る人と無党派の票が増える', bad: '総選挙が終わると、作り直しになる' },
    spread: { name: '支部を支える人を増やす', base: 40000, months: 36, good: '支部を運営する人手が増え、地方選で勝ちやすくなる', bad: '3年かかり、党内がまとまらないと進まない' },
  };
  const betSize = s => 0.5 + Math.pow(offices(s) / 70, 1.25), onceBet = id => id === 'ready' || id === 'draft', betCost = (s, id) => Math.round(BETS[id].base * betSize(s) * (onceBet(id) ? 1 : (1 + betLv(s, id)) * (betLv(s, id) > 2 ? 1.5 : 1)) / 1000) * 1000;
  const betMax = id => (onceBet(id) ? 1 : 5), betDone = s => betLv(s, 'scout') + betLv(s, 'net') + betLv(s, 'spread'), betParts = (s, id) => [...betBase(s, id), ['前の計画の成果', Math.min(0.16, 0.04 * (betDone(s) - betLv(s, id) * (onceBet(id) ? 0 : 1)))]];
  const betBase = (s, id) => (id === 'draft' ? [['もとの見込み', 0.25], ['政策への信頼', s.trust * 0.5], ['政策の力', s.eff.policy * 0.06]] : id === 'ready' ? [['もとの見込み', 0.45], ['知名度', s.aware * 0.3], ['党への期待', s.hope * 0.003]] : id === 'scout' ? [['もとの見込み', 0.25], ['党への期待', s.hope * 0.004], ['政策への信頼', s.trust * 0.3]] : id === 'net' ? [['もとの見込み', 0.3], ['発信の力', s.eff.media * 0.08], ['政策の力', s.eff.policy * 0.07]] : [['もとの見込み', 0.25], ['地方議員に入れる力', s.eff.local * 0.08], ['党の一体感', (s.unity - 55) * 0.006], ['人手のゆとり', (careOf(s) - 0.7) * 0.4]]);
  function betPlan(s, id) { const b = BETS[id]; return b ? { id, name: b.name, cost: betCost(s, id), months: b.months, p: clamp(sum(betParts(s, id).map(x => x[1])), 0.15, 0.9), parts: betParts(s, id).map(([label, v]) => ({ label, v })), keep: onceBet(id) ? 0 : Math.round(betCost(s, id) / 100), level: betLv(s, id), good: b.good, bad: b.bad, why: betWhy(s, id) } : null; }
  function betWhy(s, id) { return !BETS[id] ? 'この中から選ぶ' : trimmed(s) ? trimSay(s) : (s.bets || []).some(b => b.id === id) ? '進めているところ' : betLv(s, id) >= betMax(id) ? (id === 'ready' ? '次の総選挙の名簿はできている' : id === 'draft' ? '次の総選挙の設計図はできている' : 'もう十分に育っている') : id === 'draft' && (betDone(s) < 2 || s.seats < 30) ? '大きな計画が2つ成功し、議席が30になると始められる' : (s.bets || []).length >= (offices(s) >= 100 ? 3 : 2) ? `同時に進められるのは${offices(s) >= 100 ? 3 : 2}つまで` : offices(s) < 10 ? '支部が10か所になると始められる' : s.cash < betCost(s, id) ? lack : null; }
  function bet(s, id) { const w = betWhy(s, id); if (w) return w; const c = betCost(s, id); spend(s, c); s.bets = [...(s.bets || []), { id, from: s.m, end: s.m + BETS[id].months, cost: c }]; return null; }
  function betTurn(s) { // 終わる月に、その時の党の形で実るかが決まる
    const out = []; for (const b of (s.bets || []).filter(x => x.end <= s.m)) { const p = betPlan(s, b.id).p, ok = rnd(s) < p; s.bets = s.bets.filter(x => x !== b); if (ok) { s.got = { ...(s.got || {}), [b.id]: betLv(s, b.id) + 1 }; if (!onceBet(b.id)) s.betKeep = (s.betKeep || 0) + b.cost / 100; } if (b.id === 'scout') s.people += ok ? 12 + offices(s) * 0.1 : 4; else if (!ok && !onceBet(b.id)) s.betKeep = (s.betKeep || 0) + b.cost / 300; if (ok) s.hype = Math.min(0.8, s.hype + 0.05); out.push({ type: 'bet', id: b.id, name: BETS[b.id].name, ok, p }); } return out;
  }
  // ---- 支部長の活動費。毎月、支部ごとに渡す。1年半ほどかけて候補者が地元に根づく。減らすと党内が不満を持つ（額と効き目は仮の数） ----
  const AID = [{ name: 'なし', pay: 0, v: 0 }, { name: '月20万円', pay: 20, v: 0.12 }, { name: '月50万円', pay: 50, v: 0.22 }, { name: '月100万円', pay: 100, v: 0.3 }], aidCost = (s, n = s.aid || 0) => AID[n].pay * offices(s);
  const aidWhy = (s, n) => (!AID[n] ? 'この中から選ぶ' : n === (s.aid || 0) ? 'いまの額' : n < (s.aid || 0) ? null : offices(s) < 10 ? '支部が10か所になると渡せる' : trimmed(s) ? trimSay(s) : s.cash < aidCost(s, n) * 6 ? '半年分の蓄えが足りない' : null);
  const aidView = s => AID.map((x, n) => ({ n, name: x.name, month: aidCost(s, n), v: x.v, now: n === (s.aid || 0), why: aidWhy(s, n), hurt: Math.max(0, (s.aid || 0) - n) * 4 }));
  function setAid(s, n) { const w = aidWhy(s, n); if (w) return w; const cut = Math.max(0, (s.aid || 0) - n); if (cut) { s.backing = clamp(s.backing - cut * 4, 0, 100); s.unity = clamp(s.unity - cut * 3, 0, 100); } s.aid = n; return null; }
  const skilled = s => (1 + 0.05 * betLv(s, 'scout')) * (1 + (s.fed || 0) + (s.drill || 0)); // 公募で集まった候補者の強さ

  // ---- 節目。時間が止まり、2〜3の道から1つを選ぶ。s.turn = {key, m, issue?}。待っている間、tick は進まない ----
  // ui.turn=true にした画面だけが止まる（画面がない時や、執行部に任せた時は staffAnswer が答える）
  // ui.flow=true の画面では、国会での態度を公約に沿って党が決める。時間は止めない。s.reply='self' の時だけ、毎回聞く
  const ui = { turn: false, flow: false }, flows = s => ui.flow && s.reply !== 'self';
  // 争点ごとの両側の言い分。[進める側, 慎重な側]。長さと強さをそろえる
  const SAYS = { tax: ['物価が上がる中、毎日の負担を軽くできる', '医療や年金を支えるお金を、確かに保てる'], bond: ['いま投資すれば、将来の税収で返せる', '金利が上がる前に、次の世代の負担を減らせる'], edu: ['家のお金に関係なく、学べるようになる', '限られたお金は、先生と授業の質に使える'], def: ['周りの国の動きに、備えを厚くできる', '対話と災害の救助に、力を回せる'], ken: ['災害や安全保障など、いまの課題を条文に書ける', 'いまの条文と法律でも、役目は果たせている'], same: ['法律を改めれば、だれもが同じように家族になれる', '憲法24条の議論を先にし、続いてきた結婚の形を守れる'], name: ['仕事や暮らしで、名前を変えずにすむ', '家族が同じ姓で、一つにまとまれる'], nuke: ['燃料の輸入に頼りすぎず、安定して作れる', '事故の心配と、廃棄物をこれ以上増やさない'], open: ['人手の足りない仕事を、支えてもらえる', '地域の受け入れの準備に、合わせられる'], old: ['働く世代の保険料を、軽くできる', '長く働けない人も、安心して暮らせる'], seats: ['国会の費用が減り、話し合いが早くまとまる', '地方と少数の声が、国会に届き続ける'], money: ['お金の力で政策が動く疑いを、減らせる', '公開を条件に、応援する自由を守れる'], wage: ['働く人の暮らしを、すぐに支えられる', '小さな会社が、雇用を守っていける'], farm: ['国内の食べ物と、村の暮らしを守れる', '新しい作り手が入り、値段が下がる'] };
  const FX = { hype: ['いまの勢い', 100], trust: ['政策への信頼', 100], aware: ['知名度', 100], rel: ['団体との関係', 100], unity: ['党の一体感', 1], backing: ['党内の支持', 1], people: ['候補者になる人', 1], wind: ['与党の勢い', 1], loc: ['地方議員', 1], up: ['参議院の議席', 1], seat: ['議席', 1] };
  const add4 = (x, y) => [0, 1, 2, 3].map(i => clamp((x?.[i] || 0) + y[i], -0.6, 0.6));
  function gain(s, f) { // 効き目を党の値に足す。neg なども同じ形
    if (f.fund === 'bust') { restart(s, 'own'); return; } if (f.fund) { fundDo(s, f.fund, f.r); return; } if (f.rift) { riftDo(s, f.rift, f.r); return; }
    if (f.pal) s.pal = { ...f.pal };
    if (f.hype) s.hype = clamp(s.hype + f.hype, -0.6, 0.8); if (f.trust) s.trust = clamp(s.trust + f.trust, 0, 1); if (f.aware) s.aware = clamp(s.aware + f.aware, 0, 1); if (f.unity) s.unity = clamp(s.unity + f.unity, 0, 100); if (f.backing) s.backing = clamp(s.backing + f.backing, 0, 100); if (f.people) s.people = Math.max(0, s.people + f.people);
    if (f.rel) for (const p of s.pacts) p.rel = clamp(p.rel + (typeof f.rel === 'number' ? f.rel : f.rel[p.id] || 0), 0, 1); if (f.wind && !s.gov) { const r = s.riv[s.ruler]; r.wind = clamp(r.wind + f.wind, -35, 35); } if (f.lean) s.lean = add4(s.lean, f.lean);
  }
  // --- それぞれの道。{k, name, p うまくいく見込み, cost, ok, ng, good, bad}。ok/ng=うまくいった時・いかなかった時の効き目 ---
  const wayOf = s => { const w = [s.eff.local, s.eff.group + s.pacts.length * 0.5, s.eff.media, s.eff.policy], n = sum(w) || 1; return w.map(x => x / n); }; // 党の形 [地方議員, 団体, 発信, 政策]
  const TONES = [['地方への配分が厚い案', 1.6, 0.7, 0], ['負担が増える案', 0.35, 1.7, 0], ['景気対策が中心の案', 1.2, 0.7, 0.12], ['去年とあまり変わらない案', 0.7, 0.8, 0.22]];
  const attitude = s => { const o = { agree: 0, talk: 0, against: 0 }, L = (s.turns || []).filter(x => x.key === 'budget').slice(-3); for (const x of L) o[x.k]++; return o; }; // この3回の予算案への答え
  function budgetOpts(s) {
    const T = TONES[s.turn.tone ?? 3], up = s.turn.up, cut = s.turn.cut, soon = clamp((8 - (nextUpper(s) - s.m)) / 5, 0, 1), past = attitude(s), glad = s.pacts.some(x => x.id === up), hurt = s.pacts.some(x => x.id === cut);
    const w = wayOf(s), open = standOpen(s), in_ = s.seats + upMe(s) > 0, big = in_ ? 1 : 0.5, weak = clamp(-(s.riv[s.ruler]?.wind || 0) / 25, -0.6, 1), p = clamp((open ? standPlan(s, 'talk').p : 0.2 + 0.55 * s.trust + 0.05 * s.eff.policy) + T[3] - 0.12 * past.talk, 0.1, 0.9), r = Object.fromEntries(s.pacts.map(x => [x.id, 0.03 * T[1] + (x.id === up ? 0.07 : 0) - (x.id === cut ? 0.12 : 0)])), rn = Object.fromEntries(s.pacts.map(x => [x.id, x.id === cut ? 0.07 : x.id === up ? -0.07 : -0.01])), same = 1 / (1 + 0.45 * past.agree);
    return [{ k: 'agree', name: '賛成する', p: 1, cost: 0, ok: { rel: r, backing: 1 + 4 * w[0] * big * T[1] * same - (hurt ? 3 : 0), people: (1 + 2 * w[0]) * T[1] * same, hype: -((0.03 + 0.18 * w[2]) * (T[2] > 1 ? 1.6 : 1) * (1 + 0.8 * soon) + 0.035 * past.agree) * big, trust: (s.pacts.length || w[0] > 0.3 ? 0.01 : -0.01) - 0.012 * past.agree }, good: '地元と団体の求める予算が付く', bad: hurt ? `${GROUPS[cut].name}の望みに反する` : past.agree > 1 ? '賛成が続き、与党との違いが見えにくい' : soon > 0.4 ? '参院選の前で、批判的な人の票が離れやすい' : '政府に批判的な人の票が離れる' },
      { k: 'talk', name: '修正を求める', p, cost: 0, ok: { trust: (open === 'low' ? 0.1 : 0.05 + 0.04 * w[3]) / (1 + 0.3 * past.talk), hype: open ? -0.05 : 0.02, rel: hurt ? { [cut]: 0.09 } : null }, ng: { trust: -0.015, hype: -0.05 }, good: open === 'low' ? '政策を1つ通せて、信頼が増す' : '予算の一部が直り、信頼が増す', bad: past.talk > 1 ? '修正の求めが続き、与党は応じにくい' : '与党が応じず、時間だけがたつこともある' },
      { k: 'against', name: '反対を貫く', p: clamp(0.5 + 0.3 * weak + 0.15 * w[2] + (T[2] - 1) * 0.2 + 0.12 * soon, 0.15, 0.9), cost: 0, ok: { hype: (0.05 + 0.13 * w[2]) * big * T[2] * (1 + 0.5 * soon) / (1 + 0.35 * past.against), wind: -4 * big * T[2], trust: -0.015 * past.against, backing: hurt ? 3 : 0, rel: rn }, ng: { hype: -0.03, trust: -0.03 - 0.015 * past.against, rel: rn }, good: '政府に批判的な人の支持を得やすい', bad: glad ? `${GROUPS[up].name}の望みに反する` : past.against > 1 ? '反対が続き、政策への信頼が下がる' : '実績は残らない' }];
  }
  function issueOpts(s) {
    const L = (s.turns || []).filter(x => x.key === 'issue'), mute = L.slice(-3).filter(x => x.k === 'free').length; // 続けて任せるほど、党の考えが見えなくなる
    const id = s.turn.issue, hot = topics(s)[id] ? 1.4 : 1, w = wayOf(s), pub = pubOf(s)[id], mine = s.planks || planksOf(s), own = !!s.planks, said = (s.said || {})[id], rp = rivalPlanks(s), split = clamp(s.joined / (s.seats + 12), 0, 1), in_ = s.seats + upMe(s) > 0 ? 1 : 0.6;
    const side = z => { const p = PLANK[id + z], q = PLANK[id + (z === '+' ? '-' : '+')], op = pub * p.side, yes = mine.includes(p.id), no = mine.includes(q.id), rel = {}, land = turf(s) * p.city * 2; let warm = 0;
      for (const g of s.pacts) { const G = GROUPS[g.id], v = (p.law.includes(G.law) || p.not.includes(G.not) ? 0.08 : 0) - (p.law.includes(G.not) || p.not.includes(G.law) ? 0.09 : 0) - (q.law.includes(G.law) ? 0.04 : 0) + 0.02 * p.tag.filter(x => FOND[g.id].includes(x)).length - 0.02 * q.tag.filter(x => FOND[g.id].includes(x)).length; if (v) { rel[g.id] = v; warm += v; } }
      const trust = (yes ? (own ? 0.03 : 0.008) : no ? (own ? -0.08 : -0.02) : 0.004) + (said ? (said === z ? 0.01 : -0.05) : 0) + (0.002 + 0.012 * w[3]) * (1 - 0.6 * Math.max(0, op)), same = !s.gov && rp[s.ruler]?.includes(p.id), odd = rp.some((r, k) => k !== s.ruler && r.includes(p.id)); // 世論と同じ事を言うだけでは、政策の信頼は伸びにくい
      const hype = in_ * hot * (0.02 + 0.07 * w[2]) * (op - 0.2 - (same ? 0.35 : 0) - (odd ? 0.15 : 0)), unity = -(1.2 + 5 * split) * (1 + 0.6 * w[0]) + (yes ? 1.5 : no ? -2.5 : 0) + 2.5 * land * (0.5 + w[0]), backing = 5 * land * (0.4 + w[0]) + (no ? -2 : 0) + 6 * warm;
      const good = SAYS[id][z === '+' ? 0 : 1], foe = s.pacts.find(g => rel[g.id] < -0.03), bad = no && own ? '発表した公約と食いちがう' : said && said !== z ? '前に示した態度と食いちがう' : foe ? `${GROUPS[foe.id].name}の望みに反する` : op < -0.35 ? 'いまの世論は、反対の考えに傾いている' : same ? '与党と考えが近く、違いが見えにくい' : land < -0.12 ? '支部のある県では、反対の声が多い' : '反対の考えの支持者が離れる';
      return { k: z, name: p.name, p: 1, cost: 0, ok: { trust, hype, lean: p.lay.map(v => 0.45 * hot * (v - 0.25) + 0.03 * op), unity, backing, rel }, good, bad, op }; };
    const calm = 1 - Math.abs(pub); return [side('+'), side('-'), { k: 'free', name: '議員それぞれに任せる', p: 1, cost: 0, ok: { unity: 2 + 5 * split, backing: 1.5 + 2 * split, trust: -0.006 - 0.014 * mute - 0.02 * w[3] - (own && (mine.includes(id + '+') || mine.includes(id + '-')) ? 0.03 : 0), hype: (0.012 * calm - 0.02 * Math.abs(pub) - 0.015 * mute) * in_ }, good: calm > 0.6 ? '世論も割れていて、党の中の違いを大切にできる' : '党の中の違いを、大切にできる', bad: mute > 1 ? '任せることが続き、党の考えが見えない' : own && (mine.includes(id + '+') || mine.includes(id + '-')) ? '公約に書いたのに、態度を決めないと見られる' : '党の考えが、有権者に見えにくい' }];
  }
  // 6月、国会の会期末。1年のしめくくり。3月の予算案への答えと筋が通っているほど信頼される
  // 言葉, 対決の効き, 話し合いの見込み, 実績の届き方
  const JTONES = [['採決を待つ法案が多く、日程がつまっている', 1.3, -0.1, 0.9], ['与野党の話し合いが進んでいる', 0.75, 0.16, 1], ['大きな法案が成立し、国会への関心が高い', 1, 0, 1.35], ['大きな対立はなく、静かに終わりそう', 0.7, 0.04, 1]];
  function juneOpts(s) {
    const T = JTONES[s.turn.tone ?? 3], w = wayOf(s), in_ = s.seats + upMe(s) > 0, big = in_ ? 1 : 0.55, L = (s.turns || []).filter(x => x.key === 'june').slice(-3), n = k => L.filter(x => x.k === k).length, y = Math.floor(s.m / 12), b = s.stand?.y === y ? s.stand : null, soon = clamp((8 - (nextUpper(s) - s.m)) / 6, 0, 1), weak = clamp(-(s.riv[s.ruler]?.wind || 0) / 25, -0.6, 1);
    const won = b?.way === 'talk' && b.ok, fight = b?.way === 'against', yes = b?.way === 'agree';
    return [{ k: 'tell', name: 'この1年の仕事を報告する', p: 1, cost: 0, ok: { aware: (0.01 + 0.03 * w[2] + 0.01 * w[0]) * T[3] / (1 + 0.6 * n('tell')), trust: (won ? 0.03 : yes ? 0 : -0.015) * T[3] - 0.012 * n('tell'), hype: (won ? 0.07 : 0) * big * T[3] * (1 + 0.5 * soon) - 0.02 * n('tell'), backing: (1 + 1.5 * w[0] + (won ? 2 : 0)) / (1 + 0.6 * n('tell')), people: (0.3 + 0.8 * w[0]) / (1 + 0.6 * n('tell')) }, good: won ? '予算を直した実績を、広く伝えられる' : '地元の支部と、支える人がまとまる', bad: n('tell') > 1 ? '同じ報告が続き、新しさが薄れている' : won ? '次の国会で、もっと大きな成果を求められる' : '示せる成果が少なく、信頼は伸びにくい' },
      { k: 'bill', name: '他党と共同で法案を出す', p: clamp(0.3 + 0.4 * s.trust + 0.3 * w[3] + 0.2 * w[1] + T[2] + (won ? 0.12 : yes ? 0.06 : fight ? -0.12 : 0) - 0.08 * n('bill') - (in_ ? 0 : 0.12), 0.1, 0.9), cost: 0, ok: { trust: (0.045 + 0.03 * w[3]) * (in_ ? 1 : 0.7), hype: 0.03 * big, backing: 2 + 2 * w[1] + 2 * w[0], rel: 0.02 + 0.03 * w[1] }, ng: { trust: -0.02, hype: -0.06 * big, backing: -2.5 }, good: in_ ? '法律を1つ形にでき、政策への信頼が増す' : '議席のある党に案を託し、信頼が増す', bad: fight ? '予算で対立したため、与党は応じにくい' : 'まとまらなければ、時間だけが過ぎる' },
      { k: 'fight', name: '政府の責任を追及する', p: clamp(0.45 + 0.3 * weak + 0.25 * w[2] + (T[1] - 1) * 0.35 + (fight ? 0.14 : yes ? -0.16 : 0) + 0.1 * soon - 0.05 * n('fight'), 0.12, 0.9), cost: 0, ok: { hype: (0.06 + 0.12 * w[2]) * big * T[1] * (1 + 0.5 * soon) / (1 + 0.25 * n('fight')), wind: -3 * big * T[1], trust: (yes ? -0.045 : fight ? 0.006 : -0.005) - 0.015 * n('fight') }, ng: { hype: -0.08 * big, trust: -0.035 - (yes ? 0.03 : 0) - 0.012 * n('fight') }, good: '政府に批判的な人の支持を得やすい', bad: yes ? '予算に賛成した態度と食いちがう' : n('fight') > 1 ? '追及が続き、政策が見えにくい' : '説明に力がないと、信頼を失う' }];
  }
  // 統一地方選の備え。go=3県に集める, even=全国に同じように, hold=抑える
  const LTONES = [ // 言葉, 当選の見込み [選んだ3県, ほかの県], 知名度, 抑えた時に残る人
    ['立候補する人が少ない春で、どの県でも新しい人が入りやすい', [0, 0.2], 0, 0, { go: -0.055, even: 0.065, hold: -0.01 }], ['大きな党が候補を増やし、多くの県で候補を立てると競争が厳しい', [0.02, -0.16], 0, 0.5, { go: 0.06, even: -0.065, hold: 0 }], ['新しい顔を求める声が強く、当選した人が話題になる', [0, 0.05], 1, 0, { go: 0.055, even: 0.045, hold: -0.04 }], ['大きな争点のない静かな春で、投票に行く人が少ない', [-0.24, -0.2], 0, 6, { go: -0.07, even: -0.06, hold: 0.09 }]];
  const LWAY = { go: [2, 0.45, 0.05], even: [1, 1, 0], hold: [0.35, 0.35, 0] };
  function localRun(s, way = 'even', areas = []) { // 県ごとの見込み。お金が足りなければ全体を同じ割合で減らす
    const [hi, lo, up] = LWAY[way], L = []; for (let a = 0; a < 47; a++) { const x = s.p[a].me; if (!x.off) continue; const on = way !== 'go' || areas.includes(a), run = Math.min(x.off * Math.max(0.35, s.eff.local) * 0.9 * (on ? hi : lo) + (on && way === 'go' ? 1 : 0) + (s.open && s.m < 5 && !s.gov && a === s.home ? (way === 'hold' ? 1 : 3) : 0) /* はじめての総選挙を手伝った人たちが、本拠地で立つ */, Math.max(0, PREFS[a].n * C.LOC - x.loc)); L.push({ area: a, name: PREFS[a].name, off: x.off, run, win: clamp(localWin(s, a) + (on ? up : 0) + (s.localTone == null ? 0 : LTONES[s.localTone][1][way === 'go' && on ? 0 : 1]), 0.02, 0.92) }); }
    const can = Math.max(0, s.cash - fixed(s) * 2) / C.CAND, all = sum(L.map(x => x.run)), f = all > can ? can / all : 1; for (const x of L) { x.run *= f; x.won = x.run * x.win; } return L;
  }
  const localBest = (s, n = 3) => { const a = localRun(s, 'even').map(x => ({ area: x.area, v: (x.run * 1.4 + 1) * (x.win + 0.12) * (1 + 0.4 * dense(s, x.area)) })); return a.sort((x, y) => y.v - x.v).slice(0, n).map(x => x.area); };
  function localOpts(s, areas) {
    const a = areas || localBest(s), T = LTONES[s.localTone ?? 0], o = (k, name, good, bad) => { const L = localRun(s, k, a), run = sum(L.map(x => x.run)); return { k, name, p: 1, cost: Math.round(run * C.CAND), later: true, ok: { locs: L.map(x => [x.area, x.won]), unity: k === 'go' ? -2 : k === 'even' ? 1 : 0, backing: k === 'go' ? -1 : k === 'even' ? 1 : 0, aware: (k === 'even' ? 0.008 : k === 'go' ? 0.003 : 0) + Math.min(0.008, 0.004 * sum(L.map(x => x.won)) / (1 + 0.5 * offices(s))) * (1 + 1.2 * T[2]) + Math.min(0.005, 0.003 * sum(L.map(x => x.won))) * Math.max(0, 1 - locals(s) / 15), people: k === 'hold' ? (0.3 + T[3]) * (1 + offices(s) / 50) : k === 'go' ? -0.5 : 0, hype: T[4][k] }, good, bad }; };
    const calm = T[3] > 1; return [o('go', '県をしぼって戦う', '選んだ県では、当選しやすくなる', calm ? '投票に行く人が少なく、力を入れても話題になりにくい' : 'ほかの県の候補は半分になり、不満が残る'), o('even', '支部のある県すべてで戦う', 'どの県の党員も動き、党がまとまる', T[1][1] < -0.1 && !calm ? '落選が増え、党の勢いが落ちやすい' : '当選しにくい県にもお金がかかる'), o('hold', '今回は控える', calm ? '静かな春に無理をせず、次に備えられる' : 'お金と人を、次の選挙に残せる', '4年間、地方議員が増えにくい')];
  }
  // 参院選の戦い方。own=選挙区にも独自候補, deal=1人区を他党とゆずり合う, pr=比例に絞る
  const upperFriend = s => { const c = [0, 1, 2].filter(k => !s.ruling.includes(k) && (!s.gov || k !== topRival(s))); return (c.length ? c : [0, 1, 2]).reduce((t, k) => (s.riv[k].seats > s.riv[t].seats ? k : t)); };
  const upperCost = (s, way) => C.LIST + (way === 'pr' ? over(s) * BIG.up * 0.68 : Math.max(over(s) * BIG.up * (way === 'own' ? 1.12 : 1), sum(PREFS.map((q, a) => (s.p[a].me.off ? 900 * q.up : 0)))) * (way === 'deal' ? 0.8 : 1)); // 大きな党は全国の運動費に含む
  function upperOpts(s) {
    const e = w => upperCalc(s, w).w[0], k = upperFriend(s), big = large(s), w = wayOf(s), o = (w, name, ok, good, bad) => ({ k: w, name, p: 1, cost: Math.round(upperCost(s, w)), later: true, ok: { ...ok, up: e(w) }, good, bad });
    // 後に残る物。独自候補は地方の組織、ゆずり合いは次の総選挙と国会での協力、しぼる時は人とお金
    return [o('own', '選挙区にも独自候補を立てる', { aware: 0.008 + 0.01 * w[2], people: big ? -2 : -1, unity: big ? 3 : 1.5, locs: s.p.map((x, a) => [a, x.me.off * (0.02 + 0.035 * w[0]) * (1 + upTone(s, 1))]).filter(x => x[1] > 0) }, '候補が全国を歩き、地方の組織が後に残る', big ? '費用がいちばん重い' : '支部の少ない県では、供託金が戻らない'), o('deal', `1人区を${RIVALS[k].name}とゆずり合う`, { unity: -3.5 - 2 * w[0], trust: -0.012, pal: { k, until: s.m + 32 } }, '次の総選挙と国会でも、協力しやすくなる', 'ゆずった県の党員に、不満が残る'), o('pr', big ? '勝てる選挙区と比例にしぼる' : '比例に絞る', { hype: 0.012, people: big ? 3 : 2 }, 'お金と候補者を、次の総選挙に残せる', big ? '候補のいない県で、組織が弱る' : '選挙区の議席は、ほとんど望めない')];
  }
  function spotOpts(s) {
    return ['own', 'back', 'pass'].map(k => { const p = spotPlan(s, k), g = s.spot.kind === 'by', w = g ? 1 : 1.4, wy = wayOf(s), name = { own: '独自の候補を立てる', back: g ? `${RIVALS[p.k]?.name || '他党'}の候補を推薦する` : '幅広い推薦に加わる', pass: '見送る' }[k];
      return { k, name, p: k === 'pass' ? 1 : p.win, cost: p.cost, ok: k === 'own' ? { aware: 0.02 * w * (0.8 + 0.9 * wy[2]), hype: 0.1 * w, people: 2 * w - 1, backing: 3, seat: g ? 1 : 0 } : k === 'back' ? (g ? { unity: 4, trust: 0.03, hype: -0.01 } : { rel: 0.06, backing: 2, hype: -0.03 }) : { hype: -0.05 * wy[2], people: 1 * wy[0] }, ng: k === 'own' ? { aware: 0.006, hype: -0.06, people: -1, backing: -2 } : { trust: -0.01, hype: -0.02 }, good: p.good, bad: p.bad }; });
  }
  // 資金の立て直し。手元のお金が尽きる前に来る。借りる・支部をたたむ・代表が歩く、どれにも痛みがある。選挙から次の選挙までに4回まで、続くほど条件が悪くなる
  const lean1 = (t, top) => { for (const k of KEYS) t.eff[k] = Math.min(t.eff[k], top[k] ?? top.all); };
  const pollPoor = s => s.vote - s.m <= 3 && s.vote - s.m > 0 && s.cash + Math.min(0, profit(s)) * 2 < 2400; // 総選挙が近いのに、候補者を立てるお金がない
  const fundBad = s => s.cash < 0 || (profit(s) < 0 && s.cash + profit(s) * 2 < 0) || s.late >= 7 || pollPoor(s);
  function fundDo(s, k, r = 1) { // 選んだ道を党に行う。r=集まったお金の割合
    const n = s.mends?.n || 0, hard = 1 + 0.4 * n, o0 = offices(s), less = Math.pow(0.7, n), soon = pollPoor(s); let got = 0;
    if (k === 'loan') { lean1(s, { all: 2 }); got = Math.round(Math.max(clamp(-profit(s) * 12, 3000, 4000 + o0 * 400), soon ? 2000 + o0 * 300 : 0) * less / 100) * 100; s.lend.push({ n: got, r: 4, due: s.m + 30 }); s.depend += (6 + got / 700) * hard; s.backing = Math.max(0, s.backing - 3 * hard); }
    else if (k === 'walk') { lean1(s, { all: 0, local: 1 }); got = Math.round((1400 + o0 * 200 + members(s) * 0.12 + 16000 * Math.sqrt(s.aware) * s.hope / 50) * less * r / 100) * 100; s.tired = 1; s.hype = clamp(s.hype - 0.08 * hard, -0.6, 0.8); s.trust = Math.max(0, s.trust - 0.05 * hard); s.aware = Math.min(1, s.aware + 0.005); s.backing = Math.min(100, s.backing + (r < 1 ? -3 : 2)); }
    else { lean1(s, { all: 1 }); const ok = () => (profit(s) >= 0 || s.cash + got > -profit(s) * 18) && (!soon || s.cash + got > 1200 + offices(s) * 250); got = 400; while (!ok() && offices(s) > 3) { let top = -1, v = 1e9; s.p.forEach((x, a) => { if (!x.me.off || (a === s.home && x.me.off < 2)) return; const w = x.me.m / x.me.off * C.DUES - C.KEEP * PREFS[a].land + (a === s.home ? 40 : 0) + (x.me.focus ? 20 : 0); if (w < v) { v = w; top = a; } }); if (top < 0) break; const x = s.p[top].me; x.m *= (x.off - 1) / x.off; x.loc *= x.off > 1 ? 1 : 0.5; x.off--; if (!x.off) x.focus = false; s.people += 0.5; got += 150; } for (const q of ['policy', 'group', 'media', 'local']) if (!ok()) s.eff[q] = 0; const shut = o0 - offices(s); s.unity = Math.max(0, s.unity - (4 + 14 * shut / Math.max(1, o0)) * hard); s.backing = Math.max(0, s.backing - (3 + 10 * shut / Math.max(1, o0)) * hard); s.hype = clamp(s.hype - 0.05 * hard, -0.6, 0.8); }
    s.cash += got; s.short = 0; s.late = 0; s.trim = s.m + 10; return got;
  }
  function fundOpts(s) {
    const o = (k, name, p, good, bad) => { const f = r => { const t = copy(s), a = [profit(s), offices(s), s.backing, s.unity, s.trust, s.depend], got = fundDo(t, k, r), row = (key, label, v) => ({ key, label, v: Math.round(v * 10) / 10 }), L = [row('cash', '手元の資金（万円）', got), row('month', '毎月の収支（万円）', Math.round(profit(t) - a[0]))]; if (k === 'fold') L.push(offices(t) < a[1] ? row('off', '支部', offices(t) - a[1]) : row('unity', '党の一体感', t.unity - a[3])); else L.push(k === 'walk' ? row('trust', '政策への信頼', (t.trust - a[4]) * 100) : row('backing', '党内の支持', (t.backing - a[2]) - (t.depend - a[5]) * 0.3)); return { fund: k, r, show: L.filter(x => x.v) }; }; return { k, name, p, cost: 0, ok: f(1), ng: f(0.5), good, bad }; };
    const v = afresh(s, 'own'), bust = { k: 'bust', name: '破産を申し立て、出直す', p: 1, cost: 0, good: '借入がなくなり、残った仲間と小さな党から始められる', bad: '議席と支部のほとんどを失い、しばらく銀行に頼れない' }; bust.ok = bust.ng = { fund: 'bust', r: 1, show: [{ key: 'cash', label: '手元の資金（万円）', v: v.cash - Math.round(s.cash) }, { key: 'off', label: '支部', v: v.off - offices(s) }, { key: 'seat', label: '議席', v: v.seats - s.seats }].filter(x => x.v) };
    return [(s.mends?.n || 0) >= 2 && !s.gov ? bust : o('loan', '支援者から借りる', 1, '支部を残したまま、時間をつくれる', '2年半後に返す。頼るほど、党内で代表の立場が弱くなる'), o('fold', '支部をたたむ', 1, '毎月の費用が下がり、長く続けられる', '党員と、支えてきた人が離れる'), o('walk', '代表が全国を歩いて寄付を募る', clamp((0.55 + s.hope / 150 + s.aware * 0.3) * Math.pow(0.82, s.mends?.n || 0), 0.25, 0.9), '借りずに済み、党員と顔を合わせられる', '本部を離れる間、発信と政策が止まる')];
  }
  // 分かれる話が出た時の3つの道
  function riftOpts(s) {
    const pk = clamp(0.6 - ((s.rift || 0) - 55) / 60 + (s.unity - 55) / 90 + skill(s, 'unity') / 60 - 0.18 * (s.kept1 || 0), 0.1, 0.8), pf = clamp(0.38 + (s.backing - 50) / 50 + (s.trust - 0.3) * 0.6, 0.1, 0.85), big = s.seats >= 10;
    const o = (k, name, p, good, bad) => { const f = r => { const t = copy(s), a = [s.seats, offices(s), s.unity, s.grant, s.backing]; t.riv = s.riv.map(x => ({ ...x })); riftDo(t, k, r); const L = [['seat', '議席', t.seats - a[0]], ['off', '支部', offices(t) - a[1]], ['unity', '党の一体感', t.unity - a[2]], ['backing', '党内の支持', t.backing - a[4]]].map(([key, label, v]) => ({ key, label, v: Math.round(v * 10) / 10 })).filter(x => x.v); return { rift: k, r, show: L.slice(0, 3) }; }; return { k, name, p, cost: 0, ok: f(1), ng: f(0), good, bad }; };
    return [o('keep', '役と方針をゆずり、引き止める', pk, 'だれも失わず、選挙に向かえる', s.kept1 ? '前にもゆずったので、応じる人は減っている' : '代表の立場が弱くなる。まとまらなければ、大きく割れる'), o('part', '話し合って分かれる', 1, '争いが小さく、いつかまた手を組める', big ? '議席・支部のほか、交付金と資金も分ける' : '支部のほか、資金も分ける'), o('firm', '方針を変えず、残る人と進む', pf, '去る人が少なければ、党はまとまる。交付金と資金も残る', '次の総選挙で、分かれた党と票を分け合う')];
  }
  const study = f => (s, a) => f(s, a).map(o => (o.p < 1 ? { ...o, p: Math.min(0.97, o.p + craft(s, 'pol')) } : o)); // 政策の役が下調べをした分、国会での答えがうまくいく
  const OPTS = { rift: riftOpts, fund: fundOpts, budget: study(budgetOpts), june: study(juneOpts), issue: study(issueOpts), local: localOpts, upper: upperOpts, spot: spotOpts };
  const DECLINE = { rift: 'part', fund: 'fold', budget: 'agree', june: 'tell', issue: 'free', local: 'hold', upper: 'pr', spot: 'pass' }, declineOf = (s, key) => (key === 'upper' && (s.gov || s.seats >= 60) ? 'own' : DECLINE[key]); // いちばん控えめな道。大きな党は、参院選でこれまでどおり候補を立てる
  // 節目のあとの党の値打ち。1年先の予想の議席に、お金・信頼・まとまりを足した目安（執行部の答えと試験に使う）
  function worth(t) { for (let i = 0; i < 12; i++) step(t); return count(t).seats + (t.cash - sum(t.lend.map(x => x.n))) / 10000 - t.depend * 0.06 + t.trust * 12 + t.people * 0.12 + upMe(t) * 0.8 + locals(t) * 0.05 - Math.max(0, 66 - t.unity) * 0.25 - Math.max(0, 50 - t.backing) * 0.3; }
  function after(s, o, f) { const t = copy(s); t.riv = s.riv.map(r => ({ ...r })); t.turn = null; if (o.cost) spend(t, o.cost); gain(t, f || {}); for (const [a, n] of f?.locs || []) t.p[a].me.loc += n; if (f?.up) t.upper = { ...t.upper, me: t.upper.me + f.up }; if (f?.seat) t.seats++; return t; }
  function turnRank(s, areas) { return OPTS[s.turn.key](s, areas).map(o => ({ k: o.k, v: o.p * worth(after(s, o, o.ok)) + (o.p < 1 ? (1 - o.p) * worth(after(s, o, o.ng)) : 0), can: !turnWhy(s, o.k, o) })).sort((a, b) => b.v - a.v); }
  const staffAnswer = s => { const r = turnRank(s).filter(x => x.can && x.k !== 'bust'); return r.length ? r[0].k : declineOf(s, s.turn.key); };
  function turnWhy(s, k, o) { if (!s.turn) return 'いまは決めることがない'; o = o || OPTS[s.turn.key](s).find(x => x.k === k); return !o ? 'この中から選ぶ' : k === declineOf(s, s.turn.key) ? null : s.turn.key === 'spot' ? spotWhy(s, k) : s.turn.key === 'upper' && s.cash < o.cost * 0.8 ? lack : s.turn.key === 'upper' && k === 'deal' && s.seats + upMe(s) < 1 ? '国会議員がいると話ができる' : null; }
  const yen = n => { n = Math.round(n); if (n < 0) return '−' + yen(-n); return Math.abs(n) >= 10000 ? `${(n / 10000).toFixed(1).replace(/\.0$/, '')}億円` : `${n}万円`; };
  function turnLine(s) {
    if (s.turn.key === 'rift') { const q = splitPlan(s), by = riftParts(s).sort((x, y) => y[1] - x[1]).slice(0, 2).filter(x => x[1] > 0).map(x => x[0]); return `${by.join('と')}から、${q.n ? `議員${q.n}人と、` : ''}支部${q.off}か所が党を離れようとしている`; }
    if (s.turn.key === 'fund') { const n = s.mends?.n || 0, p = -profit(s); return `${pollPoor(s) && s.cash >= 0 ? `総選挙まで${s.vote - s.m}か月。手元の資金は${yen(s.cash)}で、候補者を立てる費用に足りない` : s.late >= 7 ? '銀行への返済がとどこおっている' : `手元の資金は${yen(s.cash)}。${p > 0 ? `毎月${yen(p)}ずつ減っている` : '費用の支払いに足りない'}`}。${n > 2 ? 'これが、次の選挙までの最後の立て直しになる' : n ? '前より、助けてくれる人は減っている' : 'このままでは党を続けられない'}`; }
    const t = s.turn, q = s.spot && PREFS[s.spot.area].name, lackN = C.MAJ - side(s); if (t.key === 'budget') return `今年は${TONES[t.tone ?? 3][0]}${t.up ? `。${GROUPS[t.up].name}向けが増え、${GROUPS[t.cut].name}向けが減る` : ''}。` + (!(s.seats + upMe(s)) ? '国会に議席はまだないが、政府の予算案への考えを聞かれている' : s.ally ? '連立の一員として、政府の予算案に向き合う' : lackN > 0 ? `与党の議席は、過半数に${lackN}足りない` : upRule(s) <= C.UP / 2 ? '与党は、参議院で過半数に足りない' : `与党の議席は、過半数より${-lackN}多い`);
    if (t.key === 'june') { const b = s.stand?.y === Math.floor(s.m / 12) ? s.stand : null; return `${JTONES[t.tone ?? 3][0]}。${b ? `今年の予算案には${{ agree: '賛成した', talk: b.ok ? '修正を求め、一部が直った' : '修正を求めたが、直らなかった', against: '反対した' }[b.way]}` : '今年の予算案には、態度を示していない'}`; }
    if (t.key === 'local') return `4月に多くの県と市で選挙。${s.localTone == null ? '' : LTONES[s.localTone][0] + '。'}いま地方議員は${Math.round(locals(s))}人`; if (t.key === 'upper') return `7月に、半分の124議席を選び直す。${s.upTone == null ? '' : `今年は${UTONES[s.upTone]}。`}いま参議院の議席は${upMe(s)}`; if (t.key === 'issue') return `「${PLANK[t.issue + '+'].name}」か、「${PLANK[t.issue + '-'].name}」か。${(v => (v > 0.35 ? `いまの世論は、前の案に${v > 0.7 ? '大きく' : 'やや'}傾いている` : v < -0.35 ? `いまの世論は、後の案に${v < -0.7 ? '大きく' : 'やや'}傾いている` : '国会でも世論でも意見が割れている'))(pubOf(s)[t.issue])}`; return s.spot.kind === 'gov' ? `${s.spot.m - s.m}か月後に投票。${s.spot.inc ? 'いまの知事が立候補する' : '新人どうしの選挙になる'}` : `${s.spot.m - s.m}か月後に投票。空いたのは${s.spot.holder ? RIVALS[s.spot.holder - 1].name : '自分の党'}の議席`;
  }
  const TITLE = { rift: s => (s.seats >= 10 ? '分党の動き' : '支部が離れる動き'), fund: () => '資金の立て直し', budget: s => (s.seats + upMe(s) ? '予算の審議' : '予算案への考え'), june: () => '国会の会期末', local: () => '統一地方選挙', upper: () => '参議院選挙の戦い方', issue: s => `国会の争点：${PLANK[s.turn.issue + '+'].topic}`, spot: s => `${PREFS[s.spot.area].name}の${s.spot.kind === 'gov' ? '知事選' : '補欠選挙'}` };
  function fxRows(s, o, f) { // 画面に出す効き目。支持の動きと、大きい物から。多くて3つ
    if (!f) return []; if (f.show) return f.show; const L = [], d = (count(after(s, { cost: 0 }, f)).pr - count(s).pr) * 100, put = (key, v) => { const [label, k] = FX[key], n = Math.round(v * k * 10) / 10; if (n) L.push({ key, label, v: n, w: Math.abs(n) * ({ backing: 0.6, wind: 0.8, unity: 0.8, loc: 2, up: 9, seat: 9, people: 1.5 }[key] || 1) }); };
    for (const key of ['hype', 'trust', 'aware', 'unity', 'backing', 'people', 'wind', 'up', 'seat']) if (f[key]) put(key, f[key]); if (f.locs) put('loc', sum(f.locs.map(x => x[1]))); if (f.rel && s.pacts.length) put('rel', typeof f.rel === 'number' ? f.rel : sum(Object.values(f.rel)) / s.pacts.length); L.sort((a, b) => b.w - a.w); if (Math.abs(d) >= 0.05) L.unshift({ key: 'poll', label: '党の支持', v: Math.round(d * 10) / 10, w: 99 });
    return L.slice(0, 3).map(({ w, ...x }) => x);
  }
  function turnView(s, areas) {
    const t = s.turn; if (!t) return null; const v = { key: t.key, title: TITLE[t.key](s), line: turnLine(s), area: t.key === 'spot' ? s.spot.area : null, decline: declineOf(s, t.key), pick: null, opts: OPTS[t.key](s, areas).map(o => ({ k: o.k, name: o.name, cost: o.cost, later: !!o.later, p: o.p < 1 ? o.p : null, good: o.good, bad: o.bad, fx: fxRows(s, o, o.ok), miss: o.p < 1 ? fxRows(s, o, o.ng) : [], why: turnWhy(s, o.k, o) })) };
    if (t.key === 'local') { const L = localRun(s, 'go', s.p.map((x, a) => a)), n = Math.min(3, L.length); v.pick = { for: 'go', n, best: localBest(s, n), list: L.map(({ area, name, off, run, win }) => ({ area, name, off, run: Math.round(run * 10) / 10, win })).sort((a, b) => b.run * b.win - a.run * a.win) }; } return v;
  }
  function decide(s, k, areas) { // 答える。返り値 {kind:'turn', key, k, ok, p, fx, title, name}。できない時は理由の文
    const t = s.turn, o = t && OPTS[t.key](s, areas).find(x => x.k === k), w = turnWhy(s, k, o); if (w) return w; if (t.key === 'local' && k === 'go') { const n = Math.min(3, s.p.filter(x => x.me.off).length); areas = areas || localBest(s, n); if (!Array.isArray(areas) || new Set(areas).size !== n || areas.some(a => !s.p[a]?.me.off)) return `支部のある県から${n}つ選ぶ`; }
    const out = { kind: 'turn', key: t.key, k, title: TITLE[t.key](s), name: o.name, ok: null, p: o.p < 1 ? o.p : null, fx: [] };
    if (t.key === 'spot') spotGo(s, k); else if (t.key === 'local') { s.localWay = { way: k, areas: k === 'go' ? [...areas] : [] }; gain(s, { ...o.ok, locs: null }); out.fx = fxRows(s, o, o.ok); } else if (t.key === 'upper') { s.upperWay = k; out.fx = fxRows(s, o, o.ok); gain(s, o.ok); for (const [a, n] of o.ok.locs || []) s.p[a].me.loc += n; }
    else if (t.key === 'rift') { out.ok = o.p >= 1 || rnd(s) < o.p; const f = out.ok ? o.ok : o.ng; out.fx = f.show; gain(s, f); }
    else if (t.key === 'fund') { out.ok = o.p >= 1 || rnd(s) < o.p; const f = out.ok ? o.ok : o.ng; out.fx = f.show; gain(s, f); if (k !== 'bust') s.mends = { n: (s.mends?.n || 0) + 1, m: s.m }; }
    else { const open = t.key === 'budget' ? standOpen(s) : null; out.ok = o.p >= 1 || rnd(s) < o.p; const f = out.ok ? o.ok : o.ng; out.fx = fxRows(s, o, f); gain(s, f); if (t.key === 'budget') s.stand = { y: Math.floor(s.m / 12), way: k, ok: out.ok, open: open || (k === 'talk' ? 'none' : null), up: t.up, cut: t.cut }; else if (t.key === 'issue' && k !== 'free') s.said = { ...(s.said || {}), [t.issue]: k }; }
    if (DIET.includes(t.key)) s.diet = [{ m: s.m, key: t.key, k, ok: out.ok, name: o.name, title: out.title, topic: t.issue || null, op: o.op ?? null, good: o.good, bad: o.bad, fx: out.fx }, ...(s.diet || [])].slice(0, 10); // 国会での動きの記録
    s.turned = { ...(s.turned || {}), [t.key]: t.id }; s.turns = [...(s.turns || []), { m: s.m, key: t.key, k, ok: out.ok, issue: t.issue }].slice(-30); s.turn = null; return out;
  }
  // 来月に進む前に、決めることがあるか。1つずつ。投票の月は後に回す
  function turnDue(s) {
    const late = s.open && (s.m >= 3 || s.gov), skip = key => late && !['upper', 'fund', 'rift'].includes(key) || (s.open && s.m < 5 && key !== 'local'); // 考えることを1つずつ教えている間は、参議院選挙、お金、党の亀裂のほかに答えることを出さない（opening.js）
    const y = Math.floor(s.m / 12), k = s.m % 12, did = s.turned || {}, on = (key, id, ok, x) => (ok && !skip(key) && did[key] !== id ? { key, id, m: s.m, ...x } : null), free = !s.gov && s.ruling.length > 0;
    if (!skip('fund') && fundBad(s) && (s.mends?.n || 0) < 4 && s.m - (s.mends?.m ?? -99) >= 5) return { key: 'fund', id: s.m, m: s.m };
    if (!skip('rift') && riftDue(s)) return { key: 'rift', id: s.m, m: s.m };
    return on('local', Math.floor((s.m + 45) / 48), s.m % 48 === 1 || s.m % 48 === 2, null) || on('upper', Math.floor((s.m + 18) / 36), s.m % 36 >= 14 && s.m % 36 <= 17, null) || on('june', y, free && !s.ally && (k === 4 || k === 5) && (y > 0 || s.seats > 0), null) || on('budget', y, free && (k === 1 || k === 2) && (y > 0 || s.seats > 0) && !(s.stand && s.stand.y === y), null) || (!skip('spot') && !(flows(s) && s.reply !== 'staff') && s.spot && !s.spot.way && s.spot.m > s.m && s.p[s.spot.area].me.off ? { key: 'spot', id: s.spot.m + ':' + s.spot.area, m: s.m } : null)
      || on('issue', y, free && k >= 8 && k <= 10, { issue: null });
  }
  // ---- 公約に沿った態度。返り値 {k, why} ----
  const TILT = [{ 'farm+': 1, 'seats-': 1, 'bond+': 1, 'bond-': -1, 'farm-': -1, 'seats+': -1 }, { 'tax-': 1, 'bond-': 1, 'old+': 1, 'tax+': -1, 'wage+': -1, 'old-': -1 }, { 'bond+': 1, 'wage+': 1, 'tax+': 1, 'bond-': -1, 'tax-': -1, 'farm-': -1 }, {}]; // 予算案の中身と、公約の近さ。TONES の順
  const POSE = { plank: '公約に沿って決める', talk: '話し合いを大切にする', fight: 'はっきり対決する', self: '毎回、自分で決める' }, poseOf = s => (s.reply === 'self' ? 'self' : s.pose || 'plank');
  function setPose(s, k) { if (!POSE[k]) return '4つから選ぶ'; if (k === 'self') s.reply = 'self'; else { if (s.reply === 'self') s.reply = null; s.pose = k === 'plank' ? null : k; } return null; }
  function stance(s) {
    const t = s.turn, mine = s.planks || [], name = p => `「${PLANK[p].name}」`, pose = s.pose;
    if (t.key === 'issue') { const p = mine.find(x => PLANK[x].issue === t.issue); if (p) return { k: p.slice(-1), why: '公約のとおり' }; const z = (s.said || {})[t.issue]; return z ? { k: z, why: '前に示した考えのまま' } : { k: 'free', why: mine.length ? '公約にない話なので、議員それぞれが判断' : '公約がまだなので、議員それぞれが判断' }; }
    if (t.key === 'budget') {
      const W = TILT[t.tone ?? 3], hit = mine.filter(p => W[p]), up = s.pacts.some(x => x.id === t.up) ? 1 : 0, cut = s.pacts.some(x => x.id === t.cut) ? 1 : 0, v = sum(hit.map(p => W[p])) + up - cut, k = v >= 1 ? (pose === 'fight' ? 'talk' : 'agree') : v <= -1 ? (pose === 'talk' ? 'talk' : 'against') : pose === 'fight' && !(s.turns || []).slice(-6).some(x => x.key === 'budget' && x.k === 'against' && x.m > s.m - 15) ? 'against' : 'talk', lead = hit.find(p => W[p] * v > 0);
      return { k, why: lead ? `${name(lead)}に${v > 0 ? '近い' : '合わない'}案` : v > 0 && up ? `${GROUPS[t.up].name}への予算が増える案` : v < 0 && cut ? `${GROUPS[t.cut].name}への予算が減る案` : mine.length ? '公約の予算が、まだ足りない案' : '中身を直せるか、話し合う' };
    }
    const b = s.stand?.y === Math.floor(s.m / 12) ? s.stand : null; if (t.key === 'june') { const k = pose === 'talk' ? 'bill' : pose === 'fight' ? (b?.way === 'against' && b.ok ? 'tell' : 'fight') : b?.way === 'against' ? 'fight' : b?.way === 'agree' ? 'tell' : 'bill'; return { k, why: pose === 'talk' || (pose && k === 'fight') ? POSE[pose] : b ? `予算案に${{ agree: '賛成した', talk: '修正を求めた', against: '反対した' }[b.way]}年なので` : '公約を法律に近づけるため' }; }
    return null;
  }
  // 補欠選挙や知事選。出るかどうかは、遊ぶ人が開いた時だけ聞く。答えなければ見送り
  const spotOpen = s => !!(s.spot && !s.spot.way && s.spot.m > s.m && s.p[s.spot.area].me.off && !s.turn && !s.called && !s.over), askSpot = s => { if (!spotOpen(s)) return 'いまは出られる選挙がありません'; s.turn = { key: 'spot', id: s.spot.m + ':' + s.spot.area, m: s.m, mine: 1 }; return null; }, dropSpot = s => { if (s.turn?.key === 'spot' && s.turn.mine) s.turn = null; return null; };
  const DIET = ['budget', 'june', 'issue'];
  function turnNew(s) { const t = turnDue(s); if (!t || s.over || s.called) return null; if (t.key === 'local') s.localTone = Math.floor(rnd(s) * 4); if (t.key === 'upper') s.upTone = Math.floor(rnd(s) * 3); if (t.key === 'june') t.tone = pick(s, [1, 1, 0.9, 1]); if (t.key === 'budget') { t.tone = pick(s, [1, 0.9, 0.9, 1]); const g = Object.keys(GROUPS); t.up = g.splice(Math.floor(rnd(s) * g.length), 1)[0]; t.cut = g[Math.floor(rnd(s) * g.length)]; } if (t.key === 'issue') { const L = s.nation?.laws || {}, hot = topics(s), open = ISSUES.filter(i => ![...PLANK[i + '+'].law, ...PLANK[i + '-'].law].some(x => L[x])), own = flows(s) && s.planks ? open.filter(i => s.planks.some(p => PLANK[p].issue === i)) : [], rest = own.filter(i => !(s.turns || []).filter(x => x.key === 'issue').slice(1 - own.length || 99).some(x => x.issue === i)), c = rest.length ? rest : own.length ? own : open.length ? open : ISSUES; t.issue = c[pick(s, c.map(i => hot[i] || 0.6))]; } s.turn = t;
    if (flows(s) && DIET.includes(t.key)) { const z = stance(s); let r = decide(s, z.k); if (typeof r === 'string') r = decide(s, declineOf(s, t.key)); if (typeof r === 'string') { s.turn = null; return null; } s.diet[0].why = z.why; return { type: 'turn', wait: false, flow: true, why: z.why, ...r }; }
    if (ui.turn && s.reply !== 'staff') return { type: 'turn', key: t.key, wait: true }; const k = s.gov && s.reply !== 'staff' ? declineOf(s, t.key) : staffAnswer(s), r = decide(s, k); if (typeof r === 'string') { const q = decide(s, declineOf(s, t.key)); if (typeof q === 'string') s.turn = null; return typeof q === 'string' ? null : { type: 'turn', wait: false, ...q }; } return { type: 'turn', wait: false, ...r }; }
  const replyWhy = s => (s.staff?.sec || s.staff?.ele || s.staff?.pol ? null : '幹事長・選挙対策・政策のどれかを置くと任せられる');
  function setReply(s, who) { if (who !== 'staff') { if (s.reply === 'staff') s.reply = null; return null; } const w = replyWhy(s); if (w) return w; s.reply = 'staff'; return null; } // 節目の答えを執行部に任せる

  // ---- 1か月進める ----
  const awareGoal = s => clamp([0, 0.1, 0.23, 0.34, 0.56][s.eff.media] * drive(s) * (0.7 + 0.3 * Math.min(1, s.hope / 30)) + Math.min(0.2, members(s) / 140000) + Math.min(0.3, (s.seats + upMe(s)) / 700) + s.trust * 0.08 + 0.05 * (wide(s) - 0.5) + skill(s, 'aware') + [0, 0.05, 0.1, 0.15, 0.18, 0.2][betLv(s, 'net')], 0, 1);
  const trustGoal = s => clamp((s.planks && s.owe ? -debtTrust(s.owe) : 0) + [0.03, 0.2, 0.34, 0.48, 0.62][s.eff.policy] * drive(s) + Math.min(0.1, s.seats / 800) + skill(s, 'trust') + 0.04 * betLv(s, 'net'), 0, 1);
  const relGoal = (s, p) => clamp(0.02 + 0.13 * s.eff.group + Math.min(0.3, offices(s) / 600 + s.seats / 700) + (p.kept ? 0.12 : 0) - 0.04 * (s.pacts.length - 1), 0, 1);
  const peopleParts = s => [['もとの応募', .45], ['党への期待', s.hope / 100 * 0.8], ['地方議員から', Math.min(0.7, locals(s) * 0.015)], ['政策にひかれて', s.trust * 0.3], ['国会の議席', Math.min(0.5, (s.seats + upMe(s)) * 0.03)], ['執行部', skill(s, 'people')]], peopleGain = s => sum(peopleParts(s).map(x => x[1]));
  const toward = (v, goal, up, down) => v + (goal - v) * (goal > v ? up : down);
  function step(s) { // 運によらない部分。forecast も同じ計算を使う
    s.fed = toward(s.fed || 0, AID[s.aid || 0].v, 0.1, 0.2); s.drill = toward(s.drill || 0, craft(s, 'ele'), 0.08, 0.1); if (s.staff?.fin) s.saved = (s.saved || 0) + spared(s); s.m++; const f = flow(s), cost = -sum(Object.values(f).filter(v => v < 0)), mine = selfMoney(f), o = s.eff.local; s.pub += s.grant / 12; s.cash += mine + s.grant / 12; spend(s, cost); s.books = f; s.income = toward(s.income || mine, mine, 0.15, 0.15);
    if (s.debt > 0) { const past = recallOf(s); if (past) s.credit = Math.max(0.5, s.credit - 0.015); const due = Math.min(s.debt, s.debt * 0.02 + 20 + past * 0.12), pay = Math.min(due, ownCash(s)); s.debt -= pay; s.cash -= pay; if (pay < due * 0.99) { s.late++; s.credit = Math.max(0.5, s.credit - 0.04); } else s.late = 0; if (s.debt < 1) s.debt = 0; } // 毎月2%ずつ返す。自前のお金が足りないと信用が下がる
    s.hands = toward(hands(s), handGoal(s), 0.04, 0.05); const cr = careOf(s), tb = C.FULL * (0.4 + 0.6 * s.aware) * (1 + 0.4 * s.hype) * (0.7 + 0.3 * s.eff.local) * carePow(cr); for (let a = 0; a < 47; a++) { const x = s.p[a].me; if (!x.off && x.loc < 0.01) continue; if (x.off) x.age = (x.age ?? 0) + 1; x.m += (tb * fitOf(s, PREFS[a]) * (a === s.home ? 1.3 : 1) * (0.8 + 0.35 * (x.off ? dense(s, a) : 0)) * x.off + x.loc * 80 - x.m) * C.RAMP * (x.focus ? 1.5 : 1); if (x.off) x.loc += RUNRATE[o] * x.off * localWin(s, a) * (x.focus ? 1.3 : 1); x.loc *= 0.9975 - (1 - cr) * 0.03; } // 任期で少しずつ入れかわる
    s.aware = Math.min(s.aware + 0.022, toward(s.aware, awareGoal(s), 0.035, 0.055)); s.trust = toward(s.trust, trustGoal(s), 0.035, 0.02); for (const q of s.pacts) q.rel = toward(q.rel, relGoal(s, q), 0.06, 0.02);
    s.hype *= 0.93; if (s.lean) s.lean = s.lean.map(x => x * 0.95); s.kin *= 0.988 - Math.max(0, 55 - s.unity) * 0.0008; s.tired *= 0.93; if (s.meddle) s.meddle *= 0.85; s.credit += (1 - s.credit) * 0.006; s.heat *= 0.86; s.depend *= 0.985; s.unity += (78 + skill(s, 'unity') - 3 * s.pacts.length - s.unity) * 0.025; s.people = Math.min(s.people + peopleGain(s), 25 + s.seats / 2); s.hope += (hopeGoal(s) - s.hope) * 0.22; s.backing += (backGoal(s) - s.backing) * 0.06;
  }
  // 統一地方選（4年に1度の4月）。県ごとに、支部の数と力の段階に応じて候補者を出す
  const unifiedRun = s => Math.round(offices(s) * s.eff.local * 0.9);
  function unified(s) { const o = s.localWay || { way: 'even', areas: [] }, L = localRun(s, o.way, o.areas), by = []; let run = 0, won = 0; for (const x of L) { const n = Math.floor(x.run + rnd(s)); let w = 0, r = 0; for (let k = 0; k < n && s.cash > C.CAND; k++) { spend(s, C.CAND); r++; if (rnd(s) < x.win) { s.p[x.area].me.loc++; w++; } } run += r; won += w; if (r) by.push({ area: x.area, name: x.name, run: r, won: w, focus: o.areas.includes(x.area) }); } s.localWay = null; s.localTone = null; return { type: 'local', run, won, total: Math.round(locals(s)), way: o.way, by: by.sort((x, y) => y.focus - x.focus || y.won - x.won) }; }
  // 他党の動き。それぞれのやり方で支持を広げる。自分が伸びた県では活動を増やす
  function rivalTurn(s) {
    s.riv.forEach((r, k) => { r.wind = clamp(r.wind * 0.96 + noise(s) * (RIVALS[k].style === 'media' ? 8 : 5) + (k === s.ruler && !s.gov ? -Math.min(1.3, 0.2 + (s.m - (s.since ?? 0)) * 0.012) : s.gov ? 0.15 : 0), -35, 35); });
    s.p.forEach((x, a) => x.riv.forEach((r, k) => { const z = rivAt(k, PREFS[a]), n = PREFS[a].n; r.m += (z.m * n - r.m) * 0.006; r.loc += (z.loc * n - r.loc) * 0.004; }));
    if (rnd(s) > 0.4) return []; const k = pick(s, [0.45, 0.3, 0.25]), R = RIVALS[k], a = pick(s, PREFS.map((q, i) => q.n * (1 + 5 * s.p[i].me.off / q.n) * (1 + R.city * (q.city - 0.5)))), r = s.p[a].riv[k], n = PREFS[a].n;
    if (R.style === 'media') { s.riv[k].wind = Math.min(35, s.riv[k].wind + 5); return [{ type: 'rival', k, area: a, how: 'voice' }]; } if (R.style === 'local') { r.loc += n * 0.6; r.m += n * 60; } else { r.off = Math.min(n, r.off + 1); r.m += n * 80; r.loc += n * 0.3; } return [{ type: 'rival', k, area: a, how: R.style === 'local' ? 'local' : 'branch' }];
  }
  const leaveOdds = s => (s.seats > 2 ? Math.max(0, 62 - s.unity) * 0.004 : 0); // 今月、離党が出る見込み
  function tick(s) {
    if (s.over || s.called || s.turn) return []; const out = []; balance(s); const could = qualified(s); step(s); { const e = staffTurn(s); if (e) out.push(e); out.push(...dutyTurn(s), ...checkPledges(s), ...[riftTurn(s), recallTurn(s)].filter(Boolean), ...betTurn(s), ...surgeTurn(s), ...waveTurn(s), ...workTurn(s)); } out.push(...rivalTurn(s)); const k12 = s.m % 12;
    if (s.m % 48 === 3) out.push(unified(s)); if (s.spot) { if (s.m >= s.spot.m) out.push(spotEnd(s)); } else { const e = spotNew(s); if (e) out.push(e); }
    if (s.m % 36 === 18) { const was = upMe(s), r = upperVote(s, Math.floor(s.m / 36) % 2); setGrant(s); out.push({ type: 'upper', won: r.won[0], riv: r.won.slice(1), ran: r.ran, pr: r.pr, prs: r.prs, was, now: upMe(s), total: { me: s.upper.me, riv: [...s.upper.riv] } }); if (r.won[0]) s.hype = Math.min(0.8, s.hype + 0.1); }
    if (k12 === 0) { s.yr = s.yrNow || null; s.yrNow = yearly(s).map(({ was, ...x }) => x); { const r = markPlanks(s); if (r && r.was && r.was !== r.now) out.push({ type: 'pledgeRank', was: r.was, now: r.now }); }  const was = s.grant; setGrant(s); out.push({ type: 'jan', was, now: s.grant }); if (s.saved > 1) out.push({ type: 'thrift', n: Math.round(s.saved) }); s.saved = 0; } if (!could && qualified(s)) out.push({ type: 'party' }); // 国政政党の要件を満たした
    if (s.gov) { s.won = true; s.ruling = []; s.deal = null; } else if (!s.ruling.length || (s.ruling.length < 2 && side(s) < C.MAJ && s.loose < 0) || (side(s) < C.MAJ && s.m - s.loose > 6 && s.loose > 0)) formRuling(s); // 離れて半年たつと組み直す
    else if (s.ruling.length > 1 && s.riv[s.ruler].wind < -8 && s.m - s.lastVote >= 8 && rnd(s) < 0.05) { const k = s.ruling[1]; s.ruling.length = 1; s.loose = s.m; out.push({ type: 'split', k }); }
    else if (side(s) < C.MAJ && s.loose < 0) s.loose = s.m;
    if (!s.gov && s.m >= 12 && s.m - s.lastVote >= 16 && s.vote - s.m > 2 && rnd(s) < 0.035 + Math.max(0, s.riv[s.ruler].wind) * 0.004) { s.vote = s.m + 2; out.push({ type: 'dissolve', k: s.ruler }); } // 相手の与党は、風がよい時に解散する
    for (const b of s.lend.filter(x => x.due <= s.m)) { if (ownCash(s) >= b.n) s.cash -= b.n; else { b.due = s.m + 6; b.r = 5; s.depend += 4; out.push({ type: 'late', n: b.n }); continue; } s.lend = s.lend.filter(x => x !== b); out.push({ type: 'due', n: b.n }); }
    const e = count(s); s.poll = e.pr * 100; s.polls.push(Math.round(s.poll * 100) / 100); if (s.polls.length > 13) s.polls.shift(); s.want = grantBy(s, e.seats * 0.9, { ...s.votes, smd: e.smdShare, pr: e.pr });
    if (s.late === 3) out.push({ type: 'call', n: s.debt }); if (s.late >= 10) { s.over = 'broke'; out.push({ type: 'broke' }); } // 返済が10か月とどこおると、党を続けられない
    if (rnd(s) < 0.05) { const up = rnd(s) < (s.base > 4 ? 0.35 : 0.6); s.base = clamp(s.base + (up ? 0.5 : -0.5), 1.5, 6); out.push({ type: 'rate', up, now: s.base }); }
    const lv = s.eff.media; if (s.m > 3 && rnd(s) < 0.015 + 0.022 * lv) { const again = s.m - (s.last.buzz ?? -99) < 6; if (!again) s.last.buzz = s.m; const good = rnd(s) < 0.56, d = (0.06 + 0.05 * lv) * (0.6 + rnd(s) * 0.8); s.hype = clamp(s.hype + (good ? d : -d), -0.6, 0.8); if (good) s.aware = Math.min(1, s.aware + d * 0.12); out.push({ type: good ? 'good' : 'bad', d, again }); } // 発信は、良い話題も悪い話題も広がる
    if (rnd(s) < 0.003 + s.seats / 465 * 0.03 + Math.max(0, s.heat - 6) * 0.002) { const a = pick(s, s.p.map(x => x.me.off + 0.01)); s.p[a].me.m *= 0.75; s.hype -= 0.1; s.trust = Math.max(0, s.trust - 0.03); out.push({ type: 'scandal', area: a }); }
    { const p = leaveOdds(s); if (p && rnd(s) < p) { const n = Math.max(1, Math.round(s.seats * 0.06)); s.seats -= n; s.kin *= 0.8; s.unity += 4; s.backing = Math.max(0, s.backing - 3); balance(s); out.push({ type: 'leave', n }); } } // 一体感が下がると離党が出て、票も一緒に離れる
    if (k12 % 4 === 0) s.pool = Math.min(4, s.pool + 1);
    if (s.lobby) for (const id in s.lobby) { s.lobby[id] = s.lobby[id].map(x => x * 0.96); if (Math.max(...s.lobby[id]) < 0.02) delete s.lobby[id]; } s.hist.push([Math.round(s.cash), Math.round(debts(s)), s.seats, Math.round(s.poll * 10) / 10, Math.round(s.hope), offices(s), Math.round(locals(s))]); if (s.hist.length > 360) s.hist.shift();
    if (s.m >= s.chief && s.vote - s.m > 2) { const p = chiefOdds(s), ok = rnd(s) < p; s.chief = s.m + 36; if (!ok) s.over = 'chief'; else s.backing = Math.min(100, s.backing + 4); out.push({ type: 'chief', ok, p }); } // 代表選。3年に1度
    s.short = s.cash < 0 ? s.short + 1 : 0; if (s.short === 1) out.push({ type: 'red' }); if (s.short >= 4 && !s.over) { s.over = 'broke'; out.push({ type: 'broke' }); }
    if (!s.over && s.m >= s.vote) { s.called = true; out.push({ type: 'called' }); } s.snaps = [...(s.snaps || []), snap(s)].slice(-4); { const e = turnNew(s); if (e) out.push(e); } return out;
  }

  // ---- 見通しと理由（形は API.md） ----
  const copy = s => ({ ...s, eff: { ...s.eff }, p: s.p.map(x => ({ me: { ...x.me }, riv: x.riv })), lend: s.lend.map(x => ({ ...x })), pacts: s.pacts.map(x => ({ ...x })), polls: [...s.polls], last: { ...s.last }, votes: { ...s.votes }, called: false });
  const lowOf = a => a.reduce((x, c, i) => (c < x.cash ? { month: i, cash: c } : x), { month: 0, cash: a[0] });
  function forecast(s, { loan = 0, opens = 0, hires = 0, area = null, eff = null, extra = 0, months = 12 } = {}) {
    const t = copy(s), over = loan > cap(s); if (eff) Object.assign(t.eff, eff); t.cash += loan; t.debt += loan; let cost = 0, n = 0; const pay = c => { cost += c; spend(t, c); };
    for (let k = 0; k < hires; k++) { pay(hireCost(t)); t.heat++; t.people++; } while (n < opens && t.people >= 1) { const a = area ?? bestPref(t); if (a < 0 || t.p[a].me.off >= PREFS[a].n) break; pay(openCost(a)); t.people--; addOff(t.p[a].me); n++; }
    const cash = [t.cash], pr = [profit(t)], flat = [t.cash], debt = [t.debt]; let gap = 0, lostG = 0, vote = null, seats = null;
    for (let k = 1; k <= months; k++) {
      step(t); for (const b of t.lend) if (b.due <= t.m) t.cash -= b.n; t.lend = t.lend.filter(b => b.due > t.m); if (vote !== null) lostG += gap;
      if (vote === null && t.m >= s.vote) { vote = k; const e = plan(t, extra, 0); spend(t, e.cost); t.cash += e.back; seats = e.seats; gap = Math.max(0, (e.grant - s.grant) / 12); t.grant = e.grant; t.seats = Math.round(e.seats); }
      cash.push(t.cash); pr.push(profit(t)); flat.push(t.cash - lostG); debt.push(t.debt);
    }
    let last = -1; pr.forEach((x, i) => { if (x < 0) last = i; }); return { opens: n, cost, ok: s.cash + loan >= cost, over, rate: rateOf(s, s.debt + loan), cash, debt, profit: pr, low: lowOf(cash), black: last < 0 ? 0 : last === months ? null : last + 1, vote, seats: seats ?? count(t).seats, aware: t.aware, people: t.people, flat: { cash: flat, low: lowOf(flat), end: flat[months] } };
  }
  // 次に支部を置く県。公約に合い、費用が軽く、近くに支部がある県を選ぶ。なければ -1
  function bestPref(s) { let top = -1, best = -1; for (const q of PREFS) { const x = s.p[q.id].me; if (x.off >= q.n) continue; const v = fitOf(s, q) / Math.sqrt(q.land) / (0.7 + 0.3 * sum(s.p[q.id].riv.map((r, k) => (r.root ?? 1) * [0.46, 0.34, 0.2][k]))) * (1 + 0.4 * x.off / q.n + (x.focus ? 0.5 : 0) + (q.id === s.home ? 0.5 : q.block === PREFS[s.home].block ? 0.2 : 0)); if (v > best) { best = v; top = q.id; } } return top; }
  const withMe = (s, a, me) => ({ ...s, p: s.p.map((x, i) => (i === a ? { ...x, me: { ...x.me, ...me } } : x)) });
  // 支部をもう1つ置いた時の見込み。month=育った時の毎月の収支, votes=県の比例票の増え（%）, smd=支部のある区の小選挙区の得票（%）, year=増えた票が続く間の、年の交付金の増え
  function unit(s, a) { const q = PREFS[a], x = s.p[a].me, full = x.off >= q.n, m = target(s, a), n = offices(s); if (full) return { full, cost: 0, month: 0, votes: 0, smd: shares(s, a, 'smd')[0], members: 0, year: 0 }; const t = withMe(s, a, { off: x.off + 1, m: x.m + m }), votes = shares(t, a)[0] - shares(s, a)[0]; return { full, cost: openCost(a), month: m * C.DUES - C.KEEP * q.land - (hq(n + 1) - hq(n)), votes, smd: shares(t, a, 'smd')[0], members: m, year: votes / 100 * q.n / C.SMD * C.GRANT / 2 }; }
  // 地方選に1人出した時の見込み。win=当選の見込み, votes=当選で増える県の比例票（%）, year=その票が続く間の、年の交付金の増え（要件を満たした党だけ）
  function localUnit(s, a) { const x = s.p[a].me, votes = shares(withMe(s, a, { loc: x.loc + 1, m: x.m + 80, off: x.off }), a)[0] - shares(s, a)[0]; return { cost: C.CAND, win: x.off ? localWin(s, a) : 0, pay: C.PAY, votes, year: votes / 100 * PREFS[a].n / C.SMD * C.GRANT / 2, people: 0.015 * 12, dues: 80 * C.DUES }; }
  // なぜこの数字か。[{label, v}]。v を全部足すと元の数字になる
  const rows = (parts, total) => { const r = parts.map(([label, v]) => ({ label, v })); if (total !== undefined) r.push({ label: 'これから反映される分', v: total - sum(r.map(q => q.v)) }); return r.filter(q => Math.abs(q.v) > 1e-9); };
  function why(s, key, x = {}) {
    const ladder = (steps, f) => { let was = 0; return rows(steps.map(([label, go]) => { go(); const v = f(), d = v - was; was = v; return [label, d]; })); };
    if (key === 'profit') return rows(Object.entries(flow(s))); if (key === 'hope') return rows(hopeParts(s), s.hope); if (key === 'backing') return rows(backParts(s), s.backing); if (key === 'people') return rows(peopleParts(s));
    if (key === 'limit') { const l = limitParts(s); return s.seats + upMe(s) ? rows([...l, ['端数', limit(s) - sum(l.map(q => q[1]))]]) : []; }
    if (key === 'hands') return rows([...handParts(s), ['これから増える・減る分', hands(s) - handGoal(s)]]); if (key === 'grant') { const v = s.votes, k = C.GRANT / 8; return s.grant ? rows([['議員の数', C.GRANT / 2 * (s.seats + upMe(s)) / (C.TOTAL + C.UP)], ['衆院・小選挙区の票', v.smd * k], ['衆院・比例の票', v.pr * k], ['参院・選挙区の票', (v.up[0][0] + v.up[1][0]) / 2 * k], ['参院・比例の票', (v.up[0][1] + v.up[1][1]) / 2 * k]], s.grant) : []; }
    if (key === 'share') { const e = count(s); return rows(WAY.map(([, label], i) => [label, e.ways[i] * 100])); } // 比例の得票率（%）
    if (key === 'pref') { const a = x.area, t = plain(s, a), w = mix(t, a, airOf(s), s.riv.map(r => Math.exp((r.wind + (r.tide || 0)) / 100)), s.p[a].me.off / PREFS[a].n, cacheOf(s)).ways; return rows([...WAY.map(([, label], i) => [label, w[i] * 100]), ['この地域の地盤', ground(s, a)[0]]]); } // その県の比例の得票率（%）
    if (key === 'seats') { // x = {extra, blitz}。plan の議席と合う
      const { extra = 0, blitz = 0 } = x, t = copy(s); t.only = listOf(s); let run = 0; Object.assign(t, { p: s.p.map(y => ({ ...y, me: { off: 0, m: 0, loc: 0, focus: false } })), aware: 0.02, trust: 0.03, hype: 0, pacts: [], mood: 0, areaMood: PREFS.map(() => 0), riv: s.riv.map(r => ({ ...r, wind: 0 })), deal: null, pal: null, planks: null, lean: null, surge: null, wave: null, work: 0, kin: 0, gone: 0, win: (s.win || '').replaceAll('0', '9') });
      return ladder([['新しい党の基礎票', () => {}], ['発信と知名度', () => { t.aware = s.aware; }], ['政策への信頼', () => { t.trust = s.trust; }], ['支部と党員', () => { t.p = s.p.map(y => ({ ...y, me: { ...y.me, loc: 0 } })); }], ['地方議員', () => { t.p = s.p; }], ['現職の議員', () => { t.win = s.win; }], ['団体', () => { t.pacts = s.pacts; }], ['合流した党の票', () => { t.kin = s.kin; t.gone = s.gone; }], ['いまの勢い', () => { t.hype = s.hype; }], ['政権公約', () => { t.planks = s.planks; }], ['国会で示した態度', () => { t.lean = s.lean; }], ['発信への追い風', () => { t.surge = s.surge; }], ['広がった応援', () => { t.wave = s.wave; }], ['閣内での実績', () => { t.work = s.work; }], ['全国の政治の流れ', () => { t.mood = s.mood; }], ['地方の政治の流れ', () => { t.areaMood = s.areaMood; }], ['他党の勢い', () => { t.riv = s.riv; }], ['候補者の調整', () => { t.deal = s.deal; t.pal = s.pal; }], ['候補者を増やす', () => { run = Array.isArray(extra) ? lineup(s, extra) : clamp(extra, 0, runMax(s)); }], ['選挙前の活動', () => { t.aware = clamp(s.aware + blitz * 0.012, 0, 1); t.hype = s.hype + blitz * 0.06; }]], () => count(t, run).seats);
    }
    if (key === 'unit') { const a = x.area, q = PREFS[a], u = unit(s, a), t = { ...s, aware: 0, hype: 0, home: -1 }; if (u.full) return []; let fit = 1 / fitOf(s, q); t.alone = true; const r = ladder([['もとの党費', () => {}], ['公約との相性', () => { fit = 1; }], ['知名度', () => { t.aware = s.aware; }], ['いまの勢い', () => { t.hype = s.hype; }], ['本拠地', () => { t.home = s.home; }], ['支部どうしの助け合いと人手', () => { t.alone = false; }]], () => target(t, a) * C.DUES * fit); r.push({ label: '家賃と職員', v: -C.KEEP * q.land }); r.push({ label: '本部の運営費', v: u.month - sum(r.map(z => z.v)) }); return r; }
    return [];
  }

  const act = f => (s, ...a) => { const w = f(s, ...a); if (typeof w !== 'string') s.acted = s.m; return w; }; // 代表が動いた月
  return { POSE, poseOf, setPose: act(setPose), stance, spotOpen, askSpot: act(askSpot), dropSpot: act(dropSpot), craft, craftView, STAFF_NEED, staffNext, fitOf, recallOf, turnRank, riftView, riftGoal, splitPlan, sootheWhy, sootheCost, soothe: act(soothe), rejoinView, rejoin: act(rejoin), restart, afresh, pubOf, rivalPlanks, rivalNew, wayOf, listFree, listNeed, listBest, listView, listWhy, setLists: act(setLists), listCost, censureView, fundBad, trimmed, WAVES, WAVE_NEED, waveOdds, waveReady, waveCost, waveWhy, waveDrive: act(waveDrive), AID, must, aidView, aidWhy, aidCost, setAid: act(setAid), DUTY, gradeOf, dutyWhy, setDuty, dutySpare, surgeOdds, readyRun, workOdds, workParts, lift, attitude, betMax, TONES, moved, billVotes, lobbied, lobbyWhy, lobbyCost, lobbyGain, lobby, candView, candBest, lineup, drive, hands, care, handGoal, BETS, betPlan, betWhy, betCost, bet: act(bet), ui, turnView, decide, turnWhy, turnRank, turnDue, staffAnswer, setReply, replyWhy, localRun, localBest, upperCalc, SAYS, PLANKS, manifesto, manifestoWhy, setManifesto: act(setManifesto), topics, survey: act(survey), surveyCost, surveyed, slots, pledges, planksOf, STAFF, staffPicks, POWERS, able, abOf, teamOf, inherit, mainOf, staffMax, appoint: act(appoint), appointWhy, delegate, delegateWhy, WAYS, staffPref, skill, dense, wide, voices, yearly, ground, calendar, spotPlan, spotWhy, spotGo: act(spotGo), standWhy, standPlan, standGo: act(standGo), standOpen, leaveOdds, rulingStart, VERSION, C, BLOCKS, PREFS, POLICY, LAYERS, EFFORT, GROUPS, RIVALS, MINIS, BLITZ, newGame, tick, flow, profit, fixed, size, power, effortCost, setEffort: act(setEffort), offices, members, locals, holds, leader, shares, sources, openCost, openWhy, openAt: act(byHand(openAt)), closeAt: byHand(closeAt), bestPref, unit, localUnit, unifiedRun, focused, focusMax, setFocus: byHand(setFocus), hire: act(hire), hireCost, peopleGain, runMax, pact: act(pact), unpact, pactWhy, pactDone, poach: act(poach), poachWhy, poachView, mini, merge: act(merge), mergeWhy, deal: act(deal), dealMax, dealWhy, setPolicy: act(setPolicy), qualified, limit, cap, debts, ownCash, rate: rateOf, borrow: act(borrow), repay, lend: act(lend), lendMax, lendWhy, appeal: act(appeal), appealGot, party: act(party), partyGot, partyWhy, chiefOdds, count, plan, election, blitzCost, joinRuling, leaveRuling, censure: act(censure), censureWhy, split, splitWhy, splitCost, dissolve, formRuling, side, balance, dhondt, isParty, grantOf, setGrant, nextUpper, nextLocal, forecast, why, sum, clamp };
})();
if (typeof module !== 'undefined') module.exports = CORE;
