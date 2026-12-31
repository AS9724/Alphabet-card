// 序盤の一本道。候補者を決める → 総選挙 → 統一地方選 → 党の仕事が1か月に1つずつ増える。同時に2つのことは動かさない
// s.open = { k: 段階, … }。無い時（終わった後、与党から始めた時、前の版の保存）は、何もしばらない。計算には触れない
const OPENING = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), MAX = 3;
  // 使える画面が増える月。ここに無い物は全部そろってから
  const AT = { star: 0, pref: 0, drive: 3, hq: 4, studio: 5, bank: 5, institute: 6, guild: 6 }, ALL = 7;
  const on = s => !!s?.open, can = (s, key) => !on(s) || (AT[key] !== undefined && s.m >= AT[key] && (key !== 'pref' || s.m >= 3 || step(s) === 'branch'));
  function begin(s) { s.open = { off: null, met: {} }; return s; }
  const end = s => { delete s.open; s.coached = s.m; }; // 「次の手」の画面は勝手に開かない
  const picked = s => s.star?.list.length || 0;
  // いましていること。pick 候補者を決める / go 時間を進める / branch 支部を置く / drive 代表の予定 / see 増えた画面を見る / null 進んでいる
  function step(s, moving) {
    if (!on(s) || s.called || s.turn || s.over) return null;
    if (s.lastVote < 0 && !s.open.met.branch && !picked(s) && R.PREFS.some(q => !R.openWhy(s, q.id))) return 'branch';
    if (s.lastVote < 0) return picked(s) ? (moving ? null : 'go') : 'pick';
    if (s.m >= 3 && !s.open.met.drive && !s.drive?.plan && !s.drive?.auto) return 'drive';
    if (s.m >= 4 && s.m < ALL && !s.open.met[fresh(s)]) return 'see';
    return moving ? null : 'go';
  }
  const fresh = s => ({ 4: 'hq', 5: 'studio', 6: 'institute' }[Math.min(s.m, 6)]); // その月に増えた画面
  const met = (s, key) => { if (on(s)) s.open.met[key] = 1; };
  // 時間を止めておく時。候補者が決まるまでと、支部を置く前
  // 最初の支部を置いた。応募する人は、その県の人
  const rooted = (s, a) => { s.open.met.branch = 1; s.open.at = a; for (const x of s.star?.pool || []) x.p.a = a; };
  // 最初の候補者。1人を選ぶだけ。支部を置いた県から立ち、ほかの人は見送る。県、見込み、票の読みは、次の総選挙から
  const spot = (s, id) => { const P = STAR.places(s, id).filter(q => !q.why); return P.find(q => q.home) || P.sort((a, b) => b.p - a.p)[0] || null; };
  function choose(s, id) { const q = spot(s, id); if (!q) return '立てる県がない'; const w = STAR.choose(s, id, q.a); if (typeof w === 'string') return w; s.star.pool = []; return null; }
  const hold = s => { const k = step(s, true); return k === 'branch' ? 'まず、支部を置きましょう' : k === 'pick' ? 'まず、総選挙に立つ人を決めましょう' : null; };
  // 月を進める前。序盤は、ほかの選挙をかさねない
  const before = s => { if (on(s) && s.m < 5) s.spot = null; };
  // 月が進んだ後。止める時は true
  function after(s) { if (!on(s)) return false; before(s); if (s.m >= ALL) { end(s); return true; } return s.m >= 3; }
  const voted = s => { if (on(s)) s.open.off = R.offices(s); };
  // 知らせを控える間。統一地方選が終わるまでは、いまの選挙の話だけにする
  const calm = s => on(s) && s.m < 5;
  return { MAX, ALL, on, can, begin, end, picked, step, fresh, met, rooted, spot, choose, hold, before, after, voted, calm };
})();
if (typeof module !== 'undefined') module.exports = OPENING;
