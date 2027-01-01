// はじめの案内。画面や機能は、始めから全部使える。ここは「いま何があるか」を秘書が言うだけで、何もしばらない
// s.open がある間：野党は統一地方選が終わるまで、与党は公約を決めるまで。無い時は、何もしない
const OPENING = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js');
  const VOW = { id: 'vow', go: 'vow', must: 1, t: '政権の約束を、国民に示しましょう', cta: '公約を決める' };
  const on = s => !!s?.open, first = s => on(s) && !s.gov; // first 野党から始めて、統一地方選が終わるまで
  const can = (s, key) => key !== 'cabinet' || !!s.gov; // 官邸だけは、政権にいる時の場所
  // 与党から始めた時は、翌月に公約を聞く
  const cur = s => (on(s) && s.gov && !s.planks && s.m >= 1 ? VOW : null);
  function rule(s) { if (!s?.gov?.first || s.ruled || s.m - s.gov.since > 1) return; s.ruled = 1; if (!s.planks) s.open = { met: {} }; else delete s.open; }
  function begin(s) { s.open = { off: null, met: {} }; return s; }
  const end = s => { delete s.open; s.coached = s.m; }; // 「次の手」の画面は勝手に開かない
  // 秘書が言うこと。branch 最初の支部をすすめる / go 時間を進める / see 公約を決める / null 進んでいる
  function step(s, moving) {
    if (!on(s) || s.called || s.turn || s.over) return null; if (cur(s)) return 'see'; if (moving) return null;
    return first(s) && s.lastVote < 0 && !s.open.met.branch && R.PREFS.some(q => !R.openWhy(s, q.id)) ? 'branch' : 'go';
  }
  const met = (s, key) => { if (on(s)) (s.open.met = s.open.met || {})[key] = 1; };
  const rooted = s => met(s, 'branch'); // 支部を置いた
  const hold = s => (cur(s) ? 'まず、公約を決めましょう' : null);
  // はじめの総選挙と統一地方選の間は、補欠選挙と国の危機をかさねない
  const before = s => { if (!on(s)) return; s.spot = null; if (!s.gov) s.side = null; };
  const tidy = (s, ev) => { if (!on(s)) return ev; before(s); if (s.gov?.crisis && ev.some(e => e.type === 'gov:crisis')) { s.gov.crisis = null; ev = ev.filter(e => e.type !== 'gov:crisis'); } return ev.filter(e => e.type !== 'spot' && (s.gov || e.type !== 'gov:side')); };
  // 月が進んだ後。公約を聞く時は true（時間を止める）
  function after(s) { if (!on(s)) return false; if (cur(s)) return true; if (s.gov ? s.planks : s.m >= 3) end(s); return false; }
  // 前の版の保存。1つずつ教えていた途中なら、しばりを外す
  const free = s => { if (on(s) && (s.gov ? s.planks : s.m >= 3)) end(s); else if (on(s)) s.open = { off: s.open.off ?? null, met: s.open.met || {} }; };
  const voted = s => { if (on(s)) s.open.off = R.offices(s); };
  return { on, first, can, cur, rule, tidy, begin, end, step, met, rooted, hold, before, after, voted, free };
})();
if (typeof module !== 'undefined') module.exports = OPENING;
