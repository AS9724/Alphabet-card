// 注目の候補者。自分で探して選び、区に立て、つなぎとめる数人。名前と経歴は folk.js、票の数え方は core.js の count（その人についてくる票 v）
// s.star = { seed, list:[人], pool:[応募者], hunt 応募がそろう月, n 選んだ数 }。人 = { i 名簿の番号, a 立つ県, born 地元, kind, want 実現したい公約, v, will 気持ち0〜100, snag 問題, aid 活動費, ask 答え待ち, at 答えを待ち始めた月, met 話した月, lost 落選の数 }
// 乱数は s.star.seed だけを使う。だれも選んでいなければ、ゲームの結果は何も変わらない
const STAR = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), F = typeof FOLK !== 'undefined' ? FOLK : require('./folk.js'), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  // hold=地元でない県に立つ時に残る票, v=ついてくる票の幅
  const KIND = { home: { name: '地元で信頼されている', gain: '地元の区でいちばん強い', v: [0.27, 0.41], hold: 0.4 }, face: { name: '顔が知られている', gain: '党の知名度も少しずつ上がる', v: [0.24, 0.36], hold: 0.9 }, mind: { name: '政策にくわしい', gain: '政策への信頼も少しずつ上がる', v: [0.23, 0.35], hold: 0.75 } };
  const FACE = ['新聞記者', '医師', '弁護士', '高校の先生', '運転士'], MIND = ['税理士', '研究者', '議員秘書', '役所の職員', '技術者', '銀行員', '薬剤師', '会社員', '団体の職員', '自衛官'];
  const SNAG = { said: { name: '過去の発言', now: '過去の発言が報じられました', fix: '本人が会見で説明する', p: 0.65 }, money: { name: 'お金の記録のもれ', now: '以前の活動で、お金の記録にもれが見つかりました', fix: '記録を直し、会見で説明する', p: 0.5 }, life: { name: '家族の事情', now: '家族の事情で、活動を続けるのが難しくなっています', fix: '事務を手伝う人を付ける', p: 0.75 } };
  const COST = { hunt: 200, talk: 100, aid: 40, meet: 50, fix: 150 }, WAIT = 4;
  const box = s => s.star = s.star || { seed: (Math.imul((s.salt ?? 1) | 0, 48271) ^ 0x51a7) | 0, list: [], pool: [], hunt: null, n: 0 };
  const rnd = s => { const b = box(s); b.seed = (b.seed + 0x6d2b79f5) | 0; let t = Math.imul(b.seed ^ (b.seed >>> 15), 1 | b.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const max = s => Math.min(5, 3 + Math.floor(R.offices(s) / 20)), flip = id => id.slice(0, -1) + (id.endsWith('+') ? '-' : '+'), short = '資金が足りない';
  const person = (s, i) => { const p = s.folk?.list.find(x => x.i === i); return p ? F.card(p) : null; }, find = (s, i) => box(s).list.find(x => x.i === i), seated = (s, x) => person(s, x.i)?.h === 'L';
  // ---- 探す ----
  const huntWhy = s => (box(s).hunt !== null ? '応募を待っている' : box(s).pool.length ? '応募した人への返事が先' : box(s).list.length >= max(s) ? `自分で選べるのは${max(s)}人まで` : s.called ? '選挙の後に探せる' : s.cash < COST.hunt ? short : null);
  function hunt(s) { const w = huntWhy(s); if (w) return w; s.cash -= COST.hunt; s.star.hunt = s.m + 1; return null; }
  const crowd = s => Math.min(4, 2 + (s.aware > 0.1) + (s.aware > 0.35)); // 知られている党ほど、多くの人が応募する
  const open3 = s => { let top = null; for (let k = 0; k < 4; k++) { const a = Math.floor(rnd(s) * 47), v = Math.max(...R.shares(s, a, 'smd').slice(1, 4)); if (!top || v < top[1]) top = [a, v]; } return top[0]; }; // 4つの県のうち、票がいちばん割れている県
  function arrive(s, n = crowd(s)) {
    const b = box(s), P = R.PREFS, off = P.filter(q => s.p[q.id].me.off).map(q => q.id), used = new Set();
    for (let k = 0; k < n; k++) { let a = s.home; for (let t = 0; t < 12; t++) { a = k === 0 && !b.n ? s.home : k === 1 ? open3(s) : k < 2 && off.length ? off[Math.floor(rnd(s) * off.length)] : Math.floor(rnd(s) * 47); if (!used.has(a)) break; } used.add(a);
      const p = F.draft(s, a), job = F.JOB[p.j], kind = FACE.includes(job) ? 'face' : MIND.includes(job) ? 'mind' : 'home', K = KIND[kind], want = R.PLANKS[Math.floor(rnd(s) * R.PLANKS.length)].id, keys = Object.keys(SNAG);
      b.pool.push({ p, kind, want, v: +(K.v[0] + (K.v[1] - K.v[0]) * rnd(s) + s.aware * 0.05).toFixed(3), snag: rnd(s) < 0.4 ? keys[Math.floor(rnd(s) * 3)] : null, known: false, talk: null, end: s.m + 4 }); }
    b.hunt = null;
  }
  // 党ができた時から立候補を望んでいる人たち。はじめての総選挙に立つ人を、この中から選ぶ。話はもう聞いてある
  function debut(s, n) { arrive(s, n); for (const x of box(s).pool) { x.known = true; x.end = 1; x.want = null; /* 党の公約で戦う人。ゲームの最初に、特定の政策を出さない */ } }
  const at = (s, id) => box(s).pool.find(x => x.p.i === id), voteAt = (x, a) => x.v * (a === x.p.a ? 1 : KIND[x.kind].hold);
  // 立てる先。地元と、見込みの高い県を2つ。支部のない県には、支部を置いて立つ
  function seatAt(s, x, a, v) { const t = JSON.parse(JSON.stringify(s)); t.star.list = [...t.star.list.filter(q => q.i !== x.i), { i: x.i, a, v }]; if (t.p[a].me.off < t.star.list.filter(q => q.a === a).length) { t.people++; t.cash += 1e6; if (R.openAt(t, a)) t.p[a].me.off++; } /* 置いたばかりの支部の党員も数に入れ、実際と同じ見込みにする */ return R.count(t).star[x.i] || { p: 0, me: 0, foe: 0, them: 0 }; }
  const placeWhy = (s, a) => { const n = box(s).list.filter(x => x.a === a).length, off = s.p[a].me.off; if (off > n) return null; if (off && R.PREFS[a].n <= off) return 'すべての区に、もう候補者がいる'; const w = R.openWhy({ ...s, people: s.people + 1 }, a); return w; };
  const placeCost = (s, a) => (s.p[a].me.off > box(s).list.filter(x => x.a === a).length ? 0 : R.openCost(a));
  function places(s, id) {
    const x = at(s, id); if (!x) return []; const one = a => ({ a, name: R.PREFS[a].name, home: a === x.p.a, cost: placeCost(s, a), why: placeWhy(s, a), ...seatAt(s, { i: id }, a, voteAt(x, a) - (x.known && x.snag ? 0.03 : 0)) });
    const rest = R.PREFS.map(q => q.id).filter(a => a !== x.p.a && !placeWhy(s, a)).map(one).sort((p, q) => q.p - p.p).slice(0, 2); return [one(x.p.a), ...rest];
  }
  const talkWhy = (s, id) => { const x = at(s, id); return !x ? 'もういない' : x.known ? 'もう話を聞いた' : x.talk !== null ? '来月、くわしい話がわかる' : s.cash < COST.talk ? short : null; };
  function talk(s, id) { const w = talkWhy(s, id); if (w) return w; s.cash -= COST.talk; at(s, id).talk = s.m + 1; return null; }
  function choose(s, id, a) {
    const x = at(s, id), b = box(s); if (!x) return 'もういない'; if (b.list.length >= max(s)) return `自分で選べるのは${max(s)}人まで`; if (x.talk !== null) return '来月の話し合いを待っている'; const w = placeWhy(s, a); if (w) return w;
    if (placeCost(s, a)) { s.people++; const e = R.openAt(s, a); if (e) { s.people--; return e; } }
    const v0 = voteAt(x, a); /* enlist が立つ県を書きかえる前に数える */ F.enlist(s, x.p, a, x.p.a); const open = x.known && x.snag; // 話を聞いてから決めた時は、立候補の前に自分から説明する。票は少し減るが、後で問題にならない
    b.list.push({ i: x.p.i, a, kind: x.kind, want: x.want, v: +(v0 - (open ? 0.03 : 0)).toFixed(3), will: 70, snag: open ? null : x.snag, aid: false, ask: null, at: 0, met: -9, lost: 0, up: 0 }); b.pool = b.pool.filter(q => q !== x); b.n++; return null;
  }
  function pass(s, id) { const b = box(s); if (id === undefined) b.pool = []; else b.pool = b.pool.filter(x => x.p.i !== id); return null; }
  // ---- 支える ----
  function setAid(s, i, on) { const x = find(s, i); if (!x) return 'もういない'; x.aid = !!on; return null; }
  const meetWhy = (s, i) => { const x = find(s, i); return !x ? 'もういない' : s.m - x.met < WAIT ? `あと${WAIT - s.m + x.met}か月で、また話せる` : s.cash < COST.meet ? short : null; };
  function meet(s, i) { const w = meetWhy(s, i); if (w) return w; const x = find(s, i); s.cash -= COST.meet; x.met = s.m; x.will = clamp(x.will + 18, 0, 100); if (x.ask === 'waver') x.ask = null; return null; }
  function drop(s, x, why) { const b = box(s), p = person(s, x.i), was = p?.h === 'L'; b.list = b.list.filter(y => y !== x); F.part(s, x.i, why); if (was && s.seats) { s.seats--; R.balance(s); } return { name: p?.name, was }; }
  // 答え。問題が起きた時は fix=説明して続ける／cut=公認を取り消す。迷っている時は meet か、let=引き止めない
  function answer(s, i, k) {
    const x = find(s, i); if (!x || !x.ask) return '答えるものがない'; const name = person(s, i)?.name;
    if (x.ask === 'snag') { const S = SNAG[x.snag]; if (k === 'cut') { if (x.snag !== 'life') s.trust = clamp(s.trust + 0.006, 0, 1); drop(s, x, x.snag === 'life' ? '家族の事情で退いた' : '公認を取り消された'); return { ok: true, out: true, text: x.snag === 'life' ? `${name}さんは、政治の仕事を離れました` : `${name}さんの公認を取り消しました` }; }
      if (s.cash < COST.fix) return short; s.cash -= COST.fix; const ok = rnd(s) < S.p, life = x.snag === 'life'; x.ask = null; x.snag = null; if (ok) { x.will = clamp(x.will + 8, 0, 100); return { ok, text: life ? `${name}さんは、活動を続けられることになりました` : `${name}さんの説明が受け入れられました` }; }
      if (life) { drop(s, x, '家族の事情で退いた'); return { ok, out: true, text: `${name}さんは、家族のそばにいることを選びました` }; } hurt(s, x); return { ok, text: `${name}さんの説明では、疑問が残りました` }; }
    if (k === 'let') { drop(s, x, '党を離れた'); return { ok: true, out: true, text: `${name}さんは、党を離れました` }; } return meet(s, i) || { ok: true, text: `${name}さんは、もう一度やってみると話しました` };
  }
  function hurt(s, x) { x.v = +(x.v * 0.6).toFixed(3); s.hype -= 0.05; s.trust = clamp(s.trust - 0.012, 0, 1); }
  const vow = (s, x) => (!s.planks || !x.want ? 0 : s.planks.includes(x.want) ? 1 : s.planks.includes(flip(x.want)) ? -1 : 0);
  // 気持ちが毎月どれだけ動くか。画面の内訳と同じ物を使う
  function drift(s, x) { const p = person(s, x.i), L = [], add = (label, v) => { if (v) L.push({ label, v }); }, w = vow(s, x); add(w > 0 ? '実現したいことが公約にある' : '公約が、実現したいことと反対', w > 0 ? 1.2 : w < 0 ? -2.5 : 0); if (p?.h) add('党の一体感', clamp((s.unity - 60) / 25, -2, 1)); else add(x.aid ? '活動費の支えがある' : '自分のお金で活動している', x.aid ? 0.6 : -1.3); if (p?.post) add('党の役に就いている', 1); if (s.m < s.vote && s.vote - s.m > 24 && !p?.h && x.lost) add('次の選挙が遠い', -0.5); return L; }
  // ---- 毎月。FOLK.month の後に呼ぶ ----
  function tick(s) {
    const b = s.star; if (!b) return []; const out = []; if (s.over) return out;
    if (b.hunt !== null && s.m >= b.hunt) { arrive(s); out.push({ type: 'star:pool', n: b.pool.length }); }
    for (const x of [...b.pool]) { if (x.talk !== null && s.m >= x.talk) { x.talk = null; if (rnd(s) < 0.2 * (1 - s.trust)) { b.pool = b.pool.filter(y => y !== x); out.push({ type: 'star:away', name: F.name(x.p) }); continue; } x.known = true; out.push({ type: 'star:known', name: F.name(x.p), snag: x.snag }); } else if (s.m >= x.end) { b.pool = b.pool.filter(y => y !== x); out.push({ type: 'star:late', name: F.name(x.p) }); } }
    for (const x of [...b.list]) {
      const p = person(s, x.i); if (!p) { b.list = b.list.filter(y => y !== x); continue; }
      x.will = clamp(x.will + drift(s, x).reduce((t, q) => t + q.v, 0), 0, 100); if (!p.h && x.up < 0.2) { const g = x.aid ? 0.007 : 0.001; x.up += g; x.v = +(x.v + g).toFixed(4); }
      if (x.kind === 'face') s.aware = clamp(s.aware + 0.0005, 0, 1); if (x.kind === 'mind') s.trust = clamp(s.trust + 0.0005, 0, 1);
      if (x.ask === 'snag' && s.m - x.at >= 2) { x.ask = null; const life = x.snag === 'life'; x.snag = null; if (life) drop(s, x, '家族の事情で退いた'); else hurt(s, x); out.push({ type: 'star:silent', i: x.i, name: p.name, gone: life }); continue; }
      if (x.will < 4) { const r = drop(s, x, '党を離れた'); out.push({ type: 'star:gone', name: p.name, was: r.was }); continue; }
      if (!x.ask && x.snag && !s.called && rnd(s) < (s.vote - s.m <= 3 ? 0.16 : 0.06)) { x.ask = 'snag'; x.at = s.m; out.push({ type: 'star:snag', i: x.i, name: p.name, snag: x.snag }); }
      else if (!x.ask && x.will < 30) { x.ask = 'waver'; x.at = s.m; out.push({ type: 'star:waver', i: x.i, name: p.name }); } else if (x.ask === 'waver' && x.will >= 30) x.ask = null;
    } return out;
  }
  // 総選挙の後（FOLK.election の後）。r=CORE.election の返り値
  function after(s, r) {
    const b = s.star; if (!b) return []; const out = []; b.list = b.list.filter(x => person(s, x.i));
    for (const x of b.list) { const p = person(s, x.i), z = r.star?.[x.i], win = p.h === 'L'; if (win) { x.lost = 0; x.will = clamp(x.will + 15, 0, 100); x.v = +Math.min(0.6, x.v + 0.03).toFixed(3); } else { x.lost++; const near = z && z.them - z.me < 8; x.will = clamp(x.will - (near ? 14 : 24) - (x.aid ? 0 : 8), 5, 100); if (near) x.v = +(x.v + 0.03).toFixed(3); } if (x.ask === 'waver') x.ask = null; out.push({ i: x.i, name: p.name, a: x.a, win, by: p.by, gap: z ? Math.max(0.1, z.them - z.me) : null, foe: z?.foe ?? null, lost: x.lost, first: p.w === 1 }); }
    return out;
  }
  const odds = s => R.count(s).star, load = s => (s.star?.list || []).reduce((t, x) => t + (x.aid ? COST.aid : 0), 0);
  const mood = x => (x.will >= 65 ? 'やる気がある' : x.will >= 30 ? '落ち着いている' : '迷っている'), waits = s => (s.star?.list || []).filter(x => x.ask).length + (s.star?.pool.length ? 1 : 0);
  return { KIND, SNAG, COST, box, max, debut, person, find, seated, huntWhy, hunt, at, places, talkWhy, talk, choose, pass, setAid, meetWhy, meet, answer, drift, vow, tick, after, odds, load, mood, waits, crowd };
})();
if (typeof module !== 'undefined') module.exports = STAR;
