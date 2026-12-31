// 序盤の案内。支部 → 候補者 → 総選挙 → 統一地方選のあと、考えることを1つずつ教える。教えた機能だけが使える
// s.open = { k: 段階, … }。無い時（終わった後、前の版の保存）は、何もしばらない。計算には触れない
//   got 教えた物、cur いま教えている物、t 前の1つが終わった月、was 始めた時の値、all 党の側は全部使える（野党で育ててから政権をとった時）
const OPENING = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), MAX = 3, GAP = 1, WAIT = 2;
  // 1つに1つの考えごと。open 使えるようになる画面と札、at 開く所、t 秘書の言葉、ask 画面の上に出す問い、val これが変わったら、やってみたとみなす
  const offs = s => R.offices(s);
  const PARTY = [
    { id: 'drive', open: ['drive'], t: '来月、代表は何をしますか', cta: '予定を決める', val: s => [!!s.drive?.plan, !!s.drive?.auto, s.drive?.last?.m].join() },
    { id: 'pref', open: ['pref', 'pref:off'], at: ['pref'], t: '支部を、もう1か所増やせます', cta: '県を選ぶ', ask: 'どの県で仲間を増やしますか。費用も、増える票も、県によってちがいます', val: offs },
    { id: 'give', open: ['studio', 'studio:give'], at: ['studio', 'give'], t: '資金を増やす方法があります', cta: '集め方を見る', ask: '寄付を呼びかけると、資金が増えます。続けると、集まりにくくなります', val: s => s.last.appeal?.m ?? 0 },
    { id: 'power', open: ['hq', 'hq:power'], at: ['hq', 'power'], t: '党の力を、何に使いますか', cta: '配分を決める', ask: '力には限りがあります。何を伸ばしますか', val: s => JSON.stringify(s.eff) },
    { id: 'plank', open: ['institute', 'institute:plan'], at: ['institute', 'plan'], t: '有権者に、何を約束しますか', cta: '公約をつくる', ask: '次の総選挙で、何を約束しますか', val: s => (s.planks ? 1 : 0) },
    { id: 'guild', open: ['guild'], at: ['guild'], t: '党に望みを持つ団体があります', cta: '話を聞く', ask: 'どの団体の望みを、党の約束にしますか。結ばなくてもかまいません', val: s => s.pacts.length },
    { id: 'hire', open: ['institute:hire'], at: ['institute', 'hire'], t: '候補者になる人を増やせます', cta: '人を募る', ask: '人がいないと、支部も候補者も増やせません。何人募りますか', look: 1 },
    { id: 'bank', open: ['bank'], at: ['bank'], t: 'お金を借りる手もあります', cta: '借りられる額を見る', ask: '借りると早く大きくできますが、返済が続きます。借りなくてもかまいません', look: 1 },
    { id: 'staff', open: ['hq:staff'], at: ['hq', 'staff'], t: '仕事を、人に任せられます', cta: '任せる人を選ぶ', ask: 'だれに、どの仕事を任せますか', look: 1 },
    { id: 'join', open: ['diet', 'diet:pull', 'diet:join'], at: ['diet', 'pull'], t: 'ほかの党の議員を誘えます', cta: '誘える人を見る', ask: '入党や合流で、議席を増やせます。だれと組みますか', look: 1, no: s => s.gov },
    { id: 'deal', open: ['diet:deal', 'diet:fall'], at: ['diet', 'deal'], t: 'ほかの党と、候補者を譲り合えます', cta: '相手を見る', ask: '同じ区で票を分け合わないよう、候補者を譲り合いますか', look: 1, no: s => s.gov },
  ];
  const RULE = [
    { id: 'law', open: ['diet', 'law'], go: 'diet', t: 'どの法律を変えますか', cta: '法案を選ぶ', ask: '何を変えますか。喜ぶ人と、困る人がいます', val: s => Object.keys(s.nation?.laws || {}).length + ':' + JSON.stringify(s.gov?.tried || {}) },
    { id: 'ind', open: ['ind'], go: 'ind', t: 'どこの産業を伸ばしますか', cta: '県を選ぶ', val: s => (s.industry || []).filter(Boolean).length },
    { id: 'visit', open: ['visit'], go: 'visit', t: 'どの国の首脳と会いますか', cta: '相手を選ぶ', val: s => s.gov?.visitAt ?? 0 },
  ];
  const ALL = [...PARTY, ...RULE], LES = Object.fromEntries(ALL.map(x => [x.id, x]));
  const on = s => !!s?.open, box = s => { const o = s.open; o.met = o.met || {}; o.got = o.got || []; o.t = o.t ?? 3; return o; };
  // 野党から始めて、最初の総選挙と統一地方選が終わるまで
  const first = s => on(s) && !s.gov && !s.open.all && s.m < 5, mine = x => !RULE.includes(x);
  // その画面を使えるか。key は建物の名前、tab は中の札
  function can(s, key, tab) {
    if (!on(s)) return true; if (key === 'cabinet') return !!s.gov; if (key === 'hq' && tab === 'book') return true; const o = box(s), k = tab ? `${key}:${tab}` : key, x = ALL.find(x => x.open.includes(k) && !(k === 'diet' && !!s.gov !== RULE.includes(x)));
    if (key === 'star') return true; if (key === 'pref' && step(s) === 'branch') return true; return !!x && (o.got.includes(x.id) || (!!o.all && mine(x)));
  }
  // まだ教えていない物。政権にいる間は、国の仕事を先にする
  const left = s => { const o = box(s); return [...(s.gov ? RULE : []), ...(o.all ? [] : PARTY)].filter(x => !o.got.includes(x.id) && !x.no?.(s)); };
  const cur = s => { const x = on(s) && LES[s.open.cur]; return x && (mine(x) || s.gov) ? x : null; };
  function teach(s, x) { const o = box(s); o.cur = x.id; o.got.push(x.id); o.t = s.m; o.was = x.val ? x.val(s) : 0; delete o.met[x.id]; }
  // やってみたか。見るだけの物は開いた時、そうでない物は値が変わった時。開いて2か月、開かなくても6か月たてば先へ進む
  const tried = (s, x) => { const o = box(s); return (x.look && o.met[x.id]) || (x.val && x.val(s) !== o.was) || s.m - o.t >= (o.met[x.id] ? WAIT : WAIT * 3); };
  const ask = (s, hall, tab) => { const x = cur(s); return x?.ask && !tried(s, x) && (x.at ? x.at[0] === hall : x.go === hall) ? x.ask : ''; };
  // 与党から始めた時と、政権をとった時。国の仕事を1つずつ教える
  function rule(s) { if (!s?.gov?.first || s.ruled || s.m - s.gov.since > 1) return; s.ruled = 1; if (on(s)) { box(s); return; } s.open = { met: {}, got: [], t: s.m, all: s.m > 0 }; }
  function begin(s) { s.open = { off: null, met: {}, got: [], t: 3 }; return s; }
  const end = s => { delete s.open; s.coached = s.m; }; // 「次の手」の画面は勝手に開かない
  const picked = s => s.star?.list.length || 0;
  // いましていること。branch 支部を置く / pick 候補者を決める / go 時間を進める / see 教えている物をやってみる / null 進んでいる
  function step(s, moving) {
    if (!on(s) || s.called || s.turn || s.over) return null;
    if (first(s)) {
      if (s.lastVote < 0 && !s.open.met.branch && !picked(s) && R.PREFS.some(q => !R.openWhy(s, q.id))) return 'branch';
      if (s.lastVote < 0) return picked(s) ? (moving ? null : 'go') : 'pick';
    }
    const x = cur(s); if (x && !tried(s, x)) return 'see'; return moving ? null : 'go';
  }
  // 画面を開いた。教えている物の画面なら、見たことにする
  const met = (s, key) => { if (!on(s)) return; s.open.met[key] = 1; const x = cur(s); if (x && (x.at?.[0] === key || x.go === key)) s.open.met[x.id] = 1; };
  // 最初の支部を置いた。応募する人は、その県の人
  const rooted = (s, a) => { s.open.met.branch = 1; s.open.at = a; for (const x of s.star?.pool || []) x.p.a = a; };
  // 最初の候補者。1人を選ぶだけ。支部を置いた県から立ち、ほかの人は見送る。県、見込み、票の読みは、次の総選挙から
  const spot = (s, id) => { const P = STAR.places(s, id).filter(q => !q.why); return P.find(q => q.home) || P.sort((a, b) => b.p - a.p)[0] || null; };
  function choose(s, id) { const q = spot(s, id); if (!q) return '立てる県がない'; const w = STAR.choose(s, id, q.a); if (typeof w === 'string') return w; s.star.pool = []; return null; }
  const hold = s => { const k = first(s) ? step(s, true) : null; return k === 'branch' ? 'まず、支部を置きましょう' : k === 'pick' ? 'まず、総選挙に立つ人を決めましょう' : null; };
  // 月を進める前と後。教えている間は、補欠選挙と国の危機をかさねない
  const before = s => { if (on(s)) s.spot = null; };
  const tidy = (s, ev) => { if (!on(s)) return ev; before(s); if (s.gov?.crisis && ev.some(e => e.type === 'gov:crisis')) { s.gov.crisis = null; ev = ev.filter(e => e.type !== 'gov:crisis'); } return ev.filter(e => e.type !== 'spot'); };
  // 月が進んだ後。次の1つを教える時は true（時間を止める）。予算など、答えを待つことがある月は、次へまわす
  function after(s) {
    if (!on(s)) return false; const o = box(s), x = cur(s); if (first(s) && s.m < 3) return false; if (x) { if (!tried(s, x)) return false; o.cur = null; o.t = s.m; }
    if (s.turn || s.called || s.gov?.revolt || (s.gov && (s.gov.due !== null || s.gov.big?.length))) return false; const n = left(s)[0]; if (!n) { if (s.m - o.t < GAP) return false; end(s); return true; }
    if (n.id !== 'drive' && s.m - o.t < GAP) return false; teach(s, n); return true;
  }
  const voted = s => { if (on(s)) s.open.off = R.offices(s); };
  // 知らせを控える間。統一地方選が終わるまでは、いまの選挙の話だけにする
  const calm = first;
  return { MAX, PARTY, RULE, on, first, can, cur, ask, left, tried, rule, tidy, begin, end, picked, step, met, rooted, spot, choose, hold, before, after, voted, calm };
})();
if (typeof module !== 'undefined') module.exports = OPENING;
