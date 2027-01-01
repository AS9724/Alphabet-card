// ミッション。勝って終わる代わりに、5つの道の節目が達成されていく。どの道も同時に進められ、順番も決めない
// 計算は s を読むだけ。達成すると、党の一体感と話題が少し上がる（check）
const MISSION = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js');
  const up = s => s.upper?.me || 0, laws = s => new Set((s.deeds || []).filter(d => ['law', 'joint', 'give'].includes(d.kind) && d.id && s.nation?.laws[d.id]).map(d => d.id)), proj = s => (s.nation?.proj || []).filter(p => p.st === 'win' && s.won).length;
  // 約束した法律のうち、いま動いている物。自分の党がかかわって通した物だけ数える
  const kept = s => { const l = laws(s); return (R.pledges(s) || []).filter(p => p.state === 'kept' || p.law.some(id => l.has(id))).length; };
  const M = (id, name, now, goal, unit = '', way = '') => ({ id, name, now, goal, unit, way });
  // way は「何をすれば進むか」。押す前に読む1行
  const ROADS = [
    { id: 'gov', name: '政権', title: '政権を担う党', steps: [
      M('g1', '国会議員が5人', s => s.seats + up(s), 5, '人', '総選挙と参院選。国会で入党を働きかける'), M('g2', '衆議院で50議席', s => s.seats, 50, '議席', '支部と候補者をふやし、総選挙へ'), M('g3', '政権を取る', s => (s.gov ? 1 : s.won ? 1 : 0), 1, '', '衆議院で過半数、または第1党で連立'), M('g4', '総選挙のあとも政権を続ける', s => (s.gov && s.miss?.kept ? 1 : 0), 1, '', '内閣支持率を保って、次の総選挙へ'), M('g5', '政権を8年続ける', s => (s.gov ? (s.m - s.gov.since) / 12 : 0), 8, '年', '実績を重ね、支持を保つ')] },
    { id: 'land', name: '地方', title: '地方から国を変える党', steps: [
      M('l1', '15の都道府県に支部', s => s.p.filter(p => p.me.off > 0).length, 15, '県', '地図で県を選び、支部を置く'), M('l2', '地方議員が50人', s => Math.floor(R.locals(s)), 50, '人', '4年に1度の統一地方選と、地方議員に入れる力'), M('l3', '推した人が知事に', s => s.miss?.head || 0, 1, '人', '知事選で、候補を立てるか推薦する'), M('l4', '県の取り組みを3つ成功させる', s => Object.values(s.pilots?.done || {}).flat().filter(x => x[1]).length, 3, '', '県を押して「地方議会」から始める'), M('l5', '1つの取り組みが10県に広がる', s => Math.max(0, ...Object.values(s.pilots?.done || {}).map(l => l.length)), 10, '県', '成功した取り組みは、近くの県にも広がる')] },
    { id: 'law', name: '政策', title: '約束を法律にする党', steps: [
      M('p1', '公約をかかげて、総選挙を戦う', s => (s.planks && s.lastVote >= 0 ? 1 : 0), 1, '', '総選挙まで進める'), M('p2', 'かかわった法律が1本', s => laws(s).size, 1, '本', '野党なら法案の提案、議員連盟、予算の修正'), M('p3', '政策への信頼が60%', s => Math.floor(s.trust * 100), 60, '%', '政策に力を入れ、約束と行動をそろえる'), M('p4', '約束した法律を2本', kept, 2, '本', '公約と同じ法律を国会に出す'), M('p5', 'かかわった法律が8本', s => laws(s).size, 8, '本', '野党のままでも、共同提出で増やせる')] },
    { id: 'ally', name: '連立', title: '連立の要', steps: [
      M('a1', '団体と政策協定を結ぶ', s => (s.pacts || []).length, 1, '', '団体の会館で話をする'), M('a2', '連立に加わる', s => (s.miss?.co || (s.gov?.ally.length ? 1 : 0) ? 1 : 0), 1, '', '与党が過半数に足りない時、誘いが来る'), M('a3', '連立で担当大臣を出す', s => (s.seat || (s.deeds || []).some(d => d.kind === 'seat') || s.gov?.ally.some(a => a.term === 'seat') ? 1 : 0), 1, '', '連立に入り、担当の分野を選ぶ'), M('a4', '連立の中で法律を2本', s => new Set((s.deeds || []).filter(d => d.id && (d.as === 'cab' || (d.as === 'gov' && d.mix))).map(d => d.id)).size, 2, '本', '担当の分野の法案から出す'), M('a5', '連立を通算4年', s => (s.miss?.co || 0) / 12, 4, '年', '小さな党のままでも、大きな党としてでも')] },
    { id: 'land2', name: '国づくり', title: '経済を育てた党', steps: [
      M('n1', '県の産業を1つ成功させる', proj, 1, '', '政権を取り、県を選んで産業の計画を始める'), M('n2', '経済規模を1割大きくする', s => (s.gov ? Math.max(0, (s.nation.gdp / s.gov.from.gdp - 1) * 100) : 0), 10, '%', '教育・土木・産業の予算と法律'), M('n3', '国の借金の割合を5下げる', s => (s.gov ? Math.max(0, s.gov.from.debt / s.gov.from.gdp * 100 - s.nation.debt / s.nation.gdp * 100) : 0), 5, 'ポイント', '経済の成長を保ち、国債を抑える'), M('n4', '県の産業を4つ成功させる', proj, 4, '', '県に合う産業を選び、足りない条件をそろえる'), M('n5', '経済規模を3割大きくする', s => (s.gov ? Math.max(0, (s.nation.gdp / s.gov.from.gdp - 1) * 100) : 0), 30, '%', '長く続けて、経済を成長させる')] },
  ];
  const ALL = ROADS.flatMap(r => r.steps.map(x => ({ ...x, road: r })));
  const box = s => s.miss = s.miss || { done: {}, head: 0, co: 0, m: s.m, kept: 0 };
  // 新しく達成した物を返す。初めて見る党では、いま届いている物を「達成ずみ」として覚えるだけ
  function check(s) {
    const first = !s.miss, b = box(s), out = []; if (b.m !== s.m) { b.m = s.m; if ((s.ally && !s.gov) || s.gov?.ally.length) b.co++; } if (s.gov && b.last !== undefined && s.lastVote > b.last && s.gov.since < s.lastVote) b.kept = 1; b.last = s.lastVote;
    for (const x of ALL) if (!b.done[x.id] && x.now(s) >= x.goal) { b.done[x.id] = s.m + 1; if (first) continue; const end = x.road.steps.every(y => b.done[y.id]); s.unity = Math.min(100, s.unity + (end ? 6 : 2)); s.hype = Math.min(0.8, s.hype + (end ? 0.1 : 0.03)); out.push({ ...x, end }); } return out;
  }
  const event = (s, e) => { if (e.type === 'spotEnd' && e.kind === 'gov' && e.win) box(s).head++; }; // 知事選で推した人が当選
  const view = s => ROADS.map(r => { const steps = r.steps.map(x => { const v = x.now(s); return { ...x, v, done: !!s.miss?.done[x.id], at: s.miss?.done[x.id], rate: Math.max(0, Math.min(1, v / x.goal)) }; }); return { ...r, steps, n: steps.filter(x => x.done).length, next: steps.find(x => !x.done) || null }; });
  return { ROADS, ALL, check, event, view, laws, kept };
})();
if (typeof module !== 'undefined') module.exports = MISSION;
