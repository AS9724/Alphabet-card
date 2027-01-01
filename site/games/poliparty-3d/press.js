// 新聞。世論の数字と、記事の見出しをためる。党が国会で示した態度や、公約への反響もここに載る。画面は trendui.js
const PRESS = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PL = Object.fromEntries(R.PLANKS.map(p => [p.id, p])), KEEP = 14;
  const box = s => s.press = s.press || { hist: [], list: [], next: s.m + 4, n: 0 };
  // いま投票するならどの党か。[自分, 他党1, 2, 3]（0〜1）
  function poll(s) { const c = R.count(s), v = [0, 1, 2, 3].map(k => c.prefVotes.reduce((t, x) => t + (x[k] || 0), 0)), all = v.reduce((a, b) => a + b, 0) || 1; return v.map(x => x / all); }
  const put = (s, x) => { const b = box(s); b.list.unshift({ id: ++b.n, m: s.m, ...x }); b.list.length = Math.min(KEEP, b.list.length); return b.list[0]; };
  // 賛否の割合。[前の案, 後の案]（%）
  const split = (s, id) => { const a = Math.round(50 + 40 * clamp(R.pubOf(s)[id], -1, 1)); return [a, 100 - a]; };
  // 世論の欄に出す話。自分の公約と、いま話題のもの
  function topics(s) { const mine = (s.planks || []).map(p => PL[p].issue), hot = Object.keys(R.topics(s)); return [...new Set([...mine, ...hot])].map(id => { const own = (s.planks || []).find(p => PL[p].issue === id); return { id, topic: PL[id + '+'].topic, a: PL[id + '+'].name, b: PL[id + '-'].name, v: split(s, id), own: own ? own.slice(-1) : null, hot: hot.includes(id) }; }); }
  // 公約への反響。数か月に1つ。世論に合えば追い風、離れていれば向かい風。どちらも小さい
  function echo(s) {
    const b = box(s); if (!s.planks?.length || s.called || s.m < b.next) return null; const used = b.used || [], L = s.planks.filter(p => !used.includes(p)), p = PL[(L.length ? L : s.planks)[Math.floor(Math.abs(Math.sin((s.salt | 0) % 9973 + s.m * 5.31)) * 9973) % (L.length || s.planks.length)]], op = clamp(R.pubOf(s)[p.issue], -1, 1) * p.side, v = split(s, p.issue)[p.side > 0 ? 0 : 1];
    b.used = [...used, p.id].slice(-Math.max(1, s.planks.length - 1)); b.next = s.m + 3 + s.m % 2; s.hype = clamp(s.hype + 0.02 * op, -0.5, 0.8); if (s.gov) s.gov.approve = clamp(s.gov.approve + op * 0.6, 3, 92); else s.aware = clamp(s.aware + 0.002, 0, 1);
    return put(s, { k: 'echo', bad: op < -0.2, t: op > 0.2 ? `「${p.name}」に、賛成の声が広がる` : op < -0.2 ? `「${p.name}」に、反対の声が強まる` : `「${p.name}」で、意見が分かれる`, x: `本紙の調査では、賛成${v}%、反対${100 - v}%。${s.party}の公約をめぐり、各地で話し合いが開かれた。` });
  }
  const WAY = { agree: '予算案に賛成', talk: '予算案の修正を求める', against: '予算案に反対', tell: 'この1年の仕事を報告', bill: '他党と共同で法案を出す', fight: '政府の責任を追及' };
  // 党が国会で示した態度を、記事にする
  function diet(s, e) {
    const d = s.diet?.[0]; if (!d || d.m !== s.m) return null; const way = d.key === 'issue' ? (d.k === 'free' ? null : d.name) : WAY[d.k]; if (!way) return null;
    const like = d.key === 'issue' ? R.rivalPlanks(s).map((l, k) => (l.includes(d.topic + d.k) ? R.RIVALS[k].name : null)).filter(Boolean) : [], foe = d.key === 'issue' ? R.rivalPlanks(s).map((l, k) => (l.includes(d.topic + (d.k === '+' ? '-' : '+')) ? R.RIVALS[k].name : null)).filter(Boolean) : [];
    const x = d.key === 'issue' ? `${like.length ? `${like.join('と')}も近い考えを示した。` : foe.length ? `${foe.join('と')}は反対の考えを示した。` : 'ほかの党は、まだ態度を示していない。'}世論調査では賛成が${split(s, d.topic)[d.k === '+' ? 0 : 1]}%。` : d.ok === false ? 'ただ、話はまとまらなかった。' : { agree: '協力して進めるべきだと説明した。', talk: '予算の一部が直ることになった。', against: '採決で反対の票を投じた。', tell: '地元の支部を回って話した。', bill: '法案がまとまり、国会に出された。', fight: '審議は夜まで続いた。' }[d.k];
    return put(s, { k: 'diet', bad: d.ok === false, t: d.key === 'issue' ? `${s.party}、「${way}」と訴える` : `${s.party}、${way}`, x });
  }
  // 月に1回。e=その月の出来事
  function tick(s, ev = []) {
    const b = box(s); b.hist.push([s.m, ...poll(s).map(v => +v.toFixed(4)), s.gov ? Math.round(s.gov.approve) : null]); if (b.hist.length > 13) b.hist.shift(); if (ev.some(e => e.type === 'turn' && e.wait === false)) diet(s);
    for (const e of ev) { if (e.type === 'world' && e.news) put(s, { k: 'world', t: e.title, x: `${e.text ? e.text.replace(/。?$/, '。') : ''}政府は「${e.name}」と決めた。` }); if (e.type === 'spotEnd') put(s, { k: 'spot', t: `${R.PREFS[e.area].name}の${e.kind === 'gov' ? '知事選' : '補欠選挙'}が終わる`, x: e.win ? `${s.party}の推す候補が当選した。` : e.winner > 0 ? `${R.RIVALS[e.winner - 1].name}の候補が当選した。` : '新しい顔ぶれが決まった。' }); }
    echo(s); return [];
  }
  const view = s => { const b = box(s), p = poll(s), old = b.hist.length > 3 ? b.hist[b.hist.length - 4] : b.hist[0]; return { poll: p.map((v, k) => ({ v, d: old ? v - old[k + 1] : 0 })), approve: s.gov ? { v: Math.round(s.gov.approve), d: old?.[5] != null ? Math.round(s.gov.approve - old[5]) : 0 } : null, topics: topics(s) }; };
  return { box, poll, put, split, topics, echo, diet, tick, view };
})();
if (typeof module !== 'undefined') module.exports = PRESS;
