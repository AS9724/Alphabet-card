// 代表の予定。自分から仕掛ける活動と、政策ごとの反応（共感した人の数）。画面は driveui.js、票への足し方は core.js の mix（lift）
// s.drive = { seed, know:{公約:[県ごとの知られ方 0〜1]}, hist:{公約:[直近12か月の共感した人（万人）]}, help 手伝う人, tire 疲れ, use:{活動:回数}, found:{組み合わせ:月}, plan 来月の予定, auto 秘書に任せる, same 続けた数, last 前回の結果, buzz:[県の話題], lift:[県の票の伸び], aide:{lv 秘書の力 1〜5, till 研修が終わる月} }
// 乱数は s.drive.seed だけ。何も仕掛けなければ、ゲームの結果は変わらない
const DRIVE = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), F = typeof FOLK !== 'undefined' ? FOLK : require('./folk.js'), TR = () => (typeof TREND !== 'undefined' ? TREND : require('./trend.js')), P = R.PREFS, clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sum = l => l.reduce((x, y) => x + y, 0);
  // 決まり：訴える政策は、かならずプレイヤーが選ぶ。公約がなければ、案にも、任せた活動にも、政策を入れない。片方の主張だけが得をする組み合わせも作らない
  const FREE = ['street', 'post']; // 政策を訴えず、あいさつだけでもできる活動
  const TYPE = {
    street: { name: '街頭演説', cost: 150, gain: '1つの県で政策を広める', need: ['topic', 'area'] }, ask: { name: '国会質問', cost: 80, gain: '政策への信頼が上がり、全国に少し広まる', need: ['topic', 'who'] },
    tv: { name: '討論番組', cost: 300, gain: '出られれば、全国に名前と政策が広まる', need: ['topic', 'foe'] }, post: { name: 'ポスターと電話', cost: 200, gain: '支部のある県で、選挙前の票を固める', need: ['topic'] }, meet: { name: '支援者の集い', cost: 100, gain: '手伝う人が増え、疲れが取れる', need: ['area'] }, tour: { name: '視察', cost: 120, gain: '人に会い、政策への信頼が上がる', need: ['area'] },
  }, STEP = [0, 3, 8, 16, 28], VOTERS = 35, STUDY = 3; // VOTERS=1区あたりの有権者（万人）
  // 秘書の力。研修に出すと上がり、活動すべてに続く。自分で決めても、任せても同じだけ得をする
  const AIDE = [{ name: '予定を組む', say: '代表と同じように、よい活動を選べる', cost: 0 }, { name: '段取り', say: '活動の費用が4分の1減る', cost: 600 }, { name: '人脈', say: '討論番組に出やすくなる（+15%）', cost: 1200 }, { name: '読み', say: '相性のよい組み合わせを見抜いて提案する', cost: 2500 }, { name: '右腕', say: '活動の成果が2割増える', cost: 5000 }], aide = s => s.drive?.aide?.lv || 1, fee = (s, k) => Math.round(TYPE[k].cost * (aide(s) >= 2 ? 0.75 : 1));
  const aideWhy = s => (aide(s) >= AIDE.length ? 'すべて身につけた' : box(s).aide?.till ? `研修中。${box(s).aide.till % 12 + 1}月に終わる` : s.cash < AIDE[aide(s)].cost ? '資金が足りない' : null);
  function study(s) { const w = aideWhy(s); if (w) return w; s.cash -= AIDE[aide(s)].cost; box(s).aide = { lv: aide(s), till: s.m + STUDY }; return null; }
  const FIT = { 暮らし: ['tax', 'wage'], 子育て: ['edu', 'name', 'same'], 教育: ['edu'], 医療: ['old'], 介護: ['old'], 働き方: ['wage', 'name', 'open'], 財政: ['bond', 'tax', 'money'], 産業: ['farm', 'wage', 'nuke'], エネルギー: ['nuke'], 農業: ['farm'], 防災: ['def'], 交通: ['seats'], 外交: ['def', 'ken', 'open'], 安全保障: ['def', 'ken'] };
  // 相性のよい組み合わせ。試すと見つかる
  const COMBO = [
    ['field', '畑のそばで農業の話', x => x.type === 'street' && x.p?.issue === 'farm' && x.city < 0.35, '街頭演説と農業。場所は地方'], ['station', '駅前で賃金の話', x => x.type === 'street' && x.p?.issue === 'wage' && x.city > 0.7, '街頭演説と最低賃金。場所は都市'], ['town', '町の集まりで年金の話', x => x.type === 'street' && x.p?.issue === 'old' && x.city < 0.35, '街頭演説と社会保障。場所は地方'], ['morning', '通勤の朝に教育の話', x => x.type === 'street' && x.p?.issue === 'edu' && x.city > 0.7, '街頭演説と教育。場所は都市'], ['voice', '地方で議員の数の話', x => x.type === 'street' && x.p?.issue === 'seats' && x.city < 0.35, '街頭演説と議員の数。場所は地方'],
    ['expert', '現場を知る人の質問', x => x.type === 'ask' && x.expert, '国会質問。だれが聞くかが大事'], ['clean', '国会でお金の流れを問う', x => x.type === 'ask' && x.p?.issue === 'money', '国会質問と政治のお金'], ['clash', '正面からの論戦', x => x.type === 'tv' && x.against, '討論番組。相手の党の公約を見て選ぶ'], ['near', '身近な話で伝える', x => x.type === 'tv' && x.p?.issue === 'name', '討論番組と、毎日の暮らしに近い話題'], ['glance', 'ひと目で伝わるポスター', x => x.type === 'post' && x.p?.issue === 'tax', 'ポスターと、家計に近い話題'],
  ].map(([id, name, ok, hint]) => ({ id, name, ok, hint })), BEST = 1.5;
  const zero = () => P.map(() => 0), box = s => s.drive = s.drive || { seed: (Math.imul((s.salt ?? 1) | 0, 69621) ^ 0x2f6b) | 0, know: {}, hist: {}, help: 20, tire: 0, use: {}, found: {}, plan: null, auto: false, same: 0, last: null, buzz: zero(), lift: zero() };
  const rnd = s => { const b = box(s); b.seed = (b.seed + 0x6d2b79f5) | 0; let t = Math.imul(b.seed ^ (b.seed >>> 15), 1 | b.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const plank = id => R.PLANKS.find(p => p.id === id), flip = id => id.slice(0, -1) + (id.endsWith('+') ? '-' : '+'), mean = sum(P.map(q => q.city * q.n)) / R.C.SMD, session = s => s.m % 12 <= 5 || s.m % 12 >= 9, lv = (s, k) => STEP.filter(n => (box(s).use[k] || 0) >= n).length;
  // その県の人が、聞いた時に共感する割合。世論の向き、土地柄、ほかの党と同じかどうか
  function appealAll(s, id) { const p = plank(id), pub = (R.pubOf(s)[p.issue] || 0) * p.side, same = R.rivalPlanks(s).filter(l => l.includes(id)).length; return P.map(q => clamp(0.42 + 0.26 * pub + 0.5 * p.city * (q.city - mean) * 2 - 0.05 * same, 0.08, 0.88)); }
  const fansAt = (s, id, ap = appealAll(s, id)) => { const k = box(s).know[id]; return P.map((q, a) => (k ? q.n * VOTERS * k[a] * ap[a] : 0)); }, own = s => s.planks || [], can = (s, id) => !own(s).includes(flip(id));
  // ---- 政策ごとの反応 ----
  function report(s) {
    const b = box(s), ids = [...new Set([...own(s), ...Object.keys(b.know)])].filter(id => can(s, id));
    return ids.map(id => { const p = plank(id), ap = appealAll(s, id), f = fansAt(s, id, ap), fans = sum(f), h = b.hist[id] || [], was = h.length > 1 ? h[h.length - 2] : 0, avg = sum(P.map((q, a) => q.n * ap[a])) / R.C.SMD, known = b.know[id] ? sum(P.map((q, a) => q.n * b.know[id][a])) / R.C.SMD : 0, lay = p.lay.indexOf(Math.max(...p.lay)), best = P.map(q => q.id).sort((x, y) => ap[y] - ap[x] || P[y].n - P[x].n).slice(0, 3);
      const d = fans - was, say = avg < 0.34 ? 'cold' : known < 0.012 ? 'new' : d > fans * 0.04 ? 'up' : d < 0 ? 'down' : 'flat'; return { id, name: p.name, mine: own(s).includes(id), fans, diff: d, hist: h, appeal: avg, known, lay: R.LAYERS ? R.LAYERS[lay].name : ['地元のつながり', '団体', '無党派・ネット', '政策重視'][lay], best, map: f, rate: ap, say }; }).sort((x, y) => y.mine - x.mine || y.fans - x.fans);
  }
  const SAY = { cold: '聞いても、共感する人が少ない', new: 'まだほとんど知られていない', up: '共感が広がっている', down: '話題に上らなくなってきた', flat: '横ばい' };
  // ---- 活動 ----
  const speakers = s => { if (!s.folk || !s.seats) return []; const L = s.folk.list.filter(p => p.h).map(F.card); return L.sort((x, y) => y.w - x.w || x.i - y.i).slice(0, 4); };
  const why = (s, k) => (s.called ? '選挙の後に決められる' : k === 'ask' && s.gov ? '与党の代表は、答える側になる' : k === 'ask' && !s.seats ? '衆議院の議席があるとできる' : k === 'ask' && !session({ m: s.m + 1 }) ? '国会が開いている時にできる（10〜6月）' : k === 'post' && s.vote - s.m > 6 ? '総選挙の半年前からできる' : s.cash < fee(s, k) ? '資金が足りない' : null);
  const tvOdds = s => clamp(0.12 + s.aware * 1.1 + (lv(s, 'tv') - 1) * 0.07 + (s.seats ? 0.12 : 0) + (R.qualified(s) ? 0.2 : 0) + (aide(s) >= 3 ? 0.15 : 0), 0.1, 0.95);
  function full(s, x) { const T = TYPE[x.type], y = { ...x, area: x.area ?? undefined, p: x.topic ? plank(x.topic) : null }; if (y.area !== undefined && y.area !== null) y.city = P[y.area].city; if (x.type === 'ask') { const c = s.folk?.list.find(q => q.i === x.i); y.expert = !!(c && y.p && FIT[F.FIELD[c.f]]?.includes(y.p.issue)); } if (x.type === 'tv' && y.p) y.against = R.rivalPlanks(s)[x.foe]?.includes(flip(x.topic)); return y; }
  function bad(s, x) { const w = why(s, x.type); if (w) return w; const T = TYPE[x.type], y = full(s, x); return T.need.includes('topic') && (x.topic ? !can(s, x.topic) : !FREE.includes(x.type)) ? '訴える政策を選ぶ' : T.need.includes('area') && (y.area ?? -1) < 0 ? '場所を選ぶ' : x.type === 'ask' && !s.folk?.list.some(q => q.i === x.i && q.h) ? '質問する人を選ぶ' : x.type === 'tv' && !R.RIVALS[x.foe] ? '相手の党を選ぶ' : null; }
  const key = x => [x.type, x.topic, x.area, x.i, x.foe].join('/'), helpK = s => 1 + 0.12 * Math.log2(1 + box(s).help / 10) * (1 - box(s).tire / 130);
  // 出来の強さ。1がふつう。combo は、もう見つけた物だけ見込みに入れる
  function force(s, x, sure = false) {
    const b = box(s), y = full(s, x), ap = y.p ? appealAll(s, x.topic) : null, at = !ap ? 0.5 : y.area >= 0 ? ap[y.area] : sum(P.map((q, a) => q.n * ap[a])) / R.C.SMD, hit = COMBO.find(c => c.ok(y)) || null, stale = Math.pow(0.8, b.last && b.last.key === key(x) ? b.same + 1 : 0);
    return { y, ap, hit, q: (0.35 + 1.3 * at) * (1 + 0.12 * (lv(s, x.type) - 1)) * (x.help ? helpK(s) : 1) * (y.expert && !(hit && (sure || b.found[hit.id])) ? 1.2 : 1) * (hit && (sure || b.found[hit.id]) ? BEST : 1) * Math.max(0.4, stale) * (aide(s) >= 5 ? 1.2 : 1) };
  }
  const wide = a => Math.min(1.2, Math.pow(4 / P[a].n, 0.7)); // 大きな県では、1回の演説が届く人の割合は小さい
  // 出来 q で何が起こるか。見込みと本番で同じ物を使う
  function effect(s, x, f) {
    const q = f.q, a = f.y.area, e = { know: zero(), buzz: zero(), aware: 0, trust: 0, v: 0, will: 0, help: 0, tire: x.help ? 12 : 0, cash: 0, unity: 0 }, near = r => P.forEach((p, i) => { if (i !== a && p.block === P[a].block) e.know[i] += r * q; });
    if (x.type === 'street') { e.know[a] += 0.032 * q * wide(a); near(0.004); e.buzz[a] += 0.02 * q; e.aware = 0.0035 * q; } if (x.type === 'ask') { e.know = e.know.map(() => 0.005 * q); e.trust = 0.011 * q; e.aware = 0.003 * q; }
    if (x.type === 'tv') { e.know = e.know.map(() => 0.012 * q); e.aware = 0.012 * q; } if (x.type === 'post') { P.map(p => p.id).filter(i => s.p[i].me.off).sort((i, j) => s.p[j].me.off - s.p[i].me.off).slice(0, 8).forEach(i => { e.buzz[i] += 0.045 * q; e.know[i] += 0.012 * q; }); e.tire += 8; } if (!x.topic && x.type === 'street') e.aware *= 1.35; /* 名前だけを覚えてもらう */ if (x.type === 'tour') { const l = TR().live(s, a), ask = TR().asked(s, a), seen = !l && !ask && s.trend?.book[a], k = q * (seen ? 0.7 : 1); e.trust = 0.011 * k * (ask || (l && TR().KIND[l.k].bad) ? 1.8 : 1); e.aware = 0.0022 * k * (l && !TR().KIND[l.k].bad ? 2.4 : 1); e.buzz[a] += 0.016 * k * (l ? 1.5 : 1); } if (x.type === 'meet') { e.help = 5 + box(s).help * 0.15 * q; e.tire = -35; e.cash = 90 * q; e.unity = 1.2; }
    else e.help = q; e.aware *= 0.75 * Math.pow(1 - s.aware, 2); e.trust *= 0.6 * (1 - s.trust); /* 知られているほど、伸びは小さくなる */ e.fans = f.ap ? sum(P.map((p, i) => p.n * VOTERS * e.know[i] * f.ap[i])) : 0; return e;
  }
  const guess = (s, x) => { const f = force(s, x, aide(s) >= 4), e = effect(s, x, f); return { ...e, hit: f.hit && (aide(s) >= 4 || box(s).found[f.hit.id]) ? f.hit.name : null, p: x.type === 'tv' ? tvOdds(s) : 1, cost: fee(s, x.type), q: f.q }; };
  const worth = (s, x) => { const e = guess(s, x), b = box(s); return e.p * (e.aware * 420 + e.trust * 260 + e.fans * 0.16 + e.v * 130 * (s.vote - s.m < 14 ? 1.3 : 0.8) + e.will * 0.05 + sum(e.buzz) * (s.vote - s.m <= 4 ? 14 : 3) + e.help * 0.03 + (e.tire < 0 ? b.tire * 0.03 : -e.tire * 0.012)) - e.cost / 900; };
  // 選べる中身。訴える政策は、公約があれば公約から。なければ、いま反応のよい物から
  function topicsOf(s) { return [...own(s)]; } // 自分で決めた公約だけ
  function areasOf(s, id, n = 6) { const ap = id ? appealAll(s, id) : null, L = P.map(q => q.id).sort((x, y) => (s.p[y].me.off > 0) * 0.5 - (s.p[x].me.off > 0) * 0.5 + (ap ? ap[y] * Math.sqrt(P[y].n) - ap[x] * Math.sqrt(P[x].n) : s.p[y].me.m / 500 - s.p[x].me.m / 500)); return [...new Set([s.home, ...L])].slice(0, n); }
  // 秘書の提案。目的のちがう3つ
  function offers(s) {
    const T = topicsOf(s), out = [], goal = s.aim ? (s.aim.kind === 'pr' ? R.BLOCKS[s.aim.b].prefs : [s.aim.a]) : [], push = x => { if (!bad(s, x)) out.push({ ...x, v: worth(s, x) + (goal.includes(x.area) && x.type === 'street' ? 0.8 : 0) }); }, h = box(s).tire < 60 && box(s).help >= 10;
    if (!T.length) { for (const a of new Set([...areasOf(s, null, 5), ...goal])) push({ type: 'street', topic: null, area: a, help: h }); push({ type: 'post', topic: null, help: true }); }
    for (const t of T) { for (const a of new Set([...areasOf(s, t, 5), ...goal])) push({ type: 'street', topic: t, area: a, help: h }); for (const c of speakers(s)) push({ type: 'ask', topic: t, i: c.i, help: false }); for (const k of [0, 1, 2]) push({ type: 'tv', topic: t, foe: k, help: false }); push({ type: 'post', topic: t, help: true }); } for (const a of areasOf(s, null, 3)) push({ type: 'meet', area: a, help: false }); { const t = s.trend, l = [...(t?.list || []), ...(t?.asks || [])].filter(y => y.till > s.m).map(y => y.a), near = areasOf(s, null, 12).find(a => !t?.book[a]); for (const a of l.length ? l : near === undefined ? [] : [near]) push({ type: 'tour', area: a, help: false }); }
    out.sort((x, y) => y.v - x.v); const seen = new Set(), L = []; for (const x of out) { if (seen.has(x.type)) continue; seen.add(x.type); L.push(x); if (L.length === 3) break; } const go = out.find(x => x.type === 'tour'); if (go && !L.includes(go)) L.length < 3 ? L.push(go) : L.splice(2, 1, go); /* 視察は、いつも案の中に1つ */ return L.map(x => ({ ...x, because: reason(s, x) }));
  }
  function reason(s, x) { const y = full(s, x), l = x.type === 'tour' && TR().live(s, x.area); if (x.type === 'tour' && TR().asked(s, x.area)) return `陳情が届いている。${TR().petitions(s).find(q => q.a === x.area).title}`; return l ? TR().view(l).text : x.type === 'tour' ? (s.trend?.book[x.area] ? 'もう一度行き、別の人に会う' : 'はじめて訪ねる。地元の人の話を聞ける') : x.type === 'street' && s.aim?.kind === 'smd' && s.aim.a === x.area ? '取り返したい区がある。差を縮められる' : x.type === 'street' ? (s.p[x.area].me.off ? `${P[x.area].name}には支部があり、人を集めやすい` : `${P[x.area].name}には支部がなく、名前を知ってもらう機会になる`) : x.type === 'back' ? `${F.card(s.folk.list.find(q => q.i === x.i)).name}さんの票を伸ばせる` : x.type === 'ask' ? (y.expert ? '得意な分野の質問ができる' : '国会が開いているうちに、信頼を上げられる') : x.type === 'tv' ? (y.against ? `${R.RIVALS[x.foe].name}と考えが反対で、違いが伝わる` : '一度に全国へ名前を広められる') : x.type === 'post' ? '総選挙が近い。支部のある県の票を固める' : box(s).tire > 40 ? '手伝う人が疲れている' : '手伝う人を増やせる'; }
  function set(s, x) { const w = bad(s, x); if (w) return w; box(s).plan = { type: x.type, topic: x.topic ?? null, area: x.area ?? null, i: x.i ?? null, foe: x.foe ?? null, help: !!x.help }; return null; }
  function cancel(s) { box(s).plan = null; return null; } function setAuto(s, on) { box(s).auto = !!on; return null; }
  function where(s, x) { return x.type === 'back' ? `${P[full(s, x).area]?.name ?? ''}で` : x.area !== null && x.area !== undefined ? `${P[x.area].name}で` : ''; }
  const title = (s, x) => (x.type === 'tour' ? `${P[x.area].name}を視察` : `${where(s, x)}${TYPE[x.type].name}`);
  function lifts(s) { const b = box(s), ids = own(s).length ? own(s) : Object.keys(b.know), k = own(s).length ? 1.2 : 0.6, t = zero(); for (const id of ids) if (b.know[id]) { const ap = appealAll(s, id); for (let a = 0; a < 47; a++) t[a] += k * b.know[id][a] * ap[a]; } b.lift = t.map((v, a) => +Math.min(0.25, v * 0.7 + b.buzz[a]).toFixed(4)); }
  function tick(s) {
    const b = s.drive; if (!b || s.over) return []; const out = []; if (b.aide?.till && s.m >= b.aide.till) { b.aide = { lv: b.aide.lv + 1, till: null }; out.push({ type: 'drive:aide', lv: b.aide.lv }); }
    if (!s.called && !b.plan && b.auto && s.cash > 1500) { const o = offers(s)[0]; if (o) b.plan = { type: o.type, topic: o.topic ?? null, area: o.area ?? null, i: o.i ?? null, foe: o.foe ?? null, help: o.help, auto: true }; }
    for (const id in b.know) b.know[id] = b.know[id].map(v => (v < 0.0004 ? 0 : v * 0.985)); b.buzz = b.buzz.map(v => (v < 0.001 ? 0 : v * 0.88)); b.tire = Math.max(0, b.tire - 5); if (b.tire > 65) { const n = Math.max(1, Math.round(b.help * 0.08)); b.help = Math.max(0, b.help - n); out.push({ type: 'drive:tired', n }); }
    for (const id of own(s)) if (s.eff.media > 1 || b.know[id]) { const k = b.know[id] = b.know[id] || zero(); for (let a = 0; a < 47; a++) k[a] = Math.min(0.9, k[a] + 0.0012 * s.aware * s.eff.media); }
    if (b.plan && !s.called) { const x = b.plan; b.plan = null; const w = bad(s, x); if (w) out.push({ type: 'drive:off', name: title(s, x), why: w }); else out.push(run(s, x)); }
    for (const id of new Set([...own(s), ...Object.keys(b.know)])) { if (!can(s, id) || (!own(s).includes(id) && sum(b.know[id]) < 0.004)) { delete b.know[id]; delete b.hist[id]; continue; } const h = b.hist[id] = b.hist[id] || []; h.push(+sum(fansAt(s, id)).toFixed(2)); if (h.length > 12) h.shift(); }
    lifts(s); return out;
  }
  function run(s, x) {
    const b = box(s), T = TYPE[x.type], name = title(s, x), lv0 = lv(s, x.type); b.use[x.type] = (b.use[x.type] || 0) + 1; const up = lv(s, x.type) > lv0 ? lv(s, x.type) : 0;
    if (x.type === 'tv' && rnd(s) > tvOdds(s)) { s.cash -= 50; b.last = { key: null, m: s.m, name, no: true, up }; return { type: 'drive:done', auto: !!x.auto, ...b.last }; } // 出演が決まらなかった。準備の分だけかかる
    s.cash -= fee(s, x.type); const f = force(s, x, true), luck = 0.75 + rnd(s) * 0.5; f.q *= luck; const e = effect(s, x, f), hit = f.hit, first = hit && !b.found[hit.id]; if (first) b.found[hit.id] = s.m || 1; if (x.topic) { const k = b.know[x.topic] = b.know[x.topic] || zero(); for (let a = 0; a < 47; a++) k[a] = Math.min(0.9, k[a] + e.know[a]); } b.buzz = b.buzz.map((v, a) => Math.min(0.2, v + e.buzz[a]));
    s.aware = clamp(s.aware + e.aware, 0, 1); s.trust = clamp(s.trust + e.trust, 0, 1); s.cash += e.cash; s.unity = clamp(s.unity + e.unity, 0, 100); b.help = Math.round(clamp(b.help + e.help, 0, 5000)); b.tire = clamp(b.tire + e.tire, 0, 100);
    if (x.type === 'tour') TR().visit(s, x.area, !!x.auto); const k = key(x); b.same = b.last?.key === k ? b.same + 1 : 0; b.last = { key: k, m: s.m, name, topic: x.topic, fans: +e.fans.toFixed(2), aware: e.aware, trust: e.trust, help: Math.round(e.help), good: luck > 1.1 || first, hit: hit?.name || null, first: !!first, up, top: f.ap ? P.map((p, a) => [a, p.n * VOTERS * e.know[a] * f.ap[a]]).sort((p, q) => q[1] - p[1]).slice(0, 4).filter(p => p[1] > 0.005) : [] }; return { type: 'drive:done', auto: !!x.auto, ...b.last };
  }
  return { TYPE, AIDE, aide, aideWhy, study, fee, COMBO, STEP, SAY, box, lv, why, bad, set, cancel, setAuto, offers, guess, report, topicsOf, areasOf, speakers, title, tick, tvOdds, appealAll, can, plank, FIT, full };
})();
if (typeof module !== 'undefined') module.exports = DRIVE;
