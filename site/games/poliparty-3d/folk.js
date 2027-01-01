// 党の人々。議員と候補者の全員に、名前・地元・前の仕事・経歴を付ける。人数は core.js が決め、ここは「誰か」だけを決める（強さは変えない）
// s.folk = { seed, m, list: [人], old: [去った人] }。人 = { i, n 名字, g 名前, a 県, j 前の仕事, f 得意な分野, w 当選回数, r 立候補の回数, h 'L'衆 'U'参 null, by 'smd'|'pr', c 参院の組, m 入った月, log: [[月, 出来事]] }
const FOLK = (() => {
  // 名字は、すべて九州7県に実在する地名（市町村・旧町村・大字）。住所データで確かめた（FACTS.md 17章）。有名な政治家と重なる地名は入れない
  const PLACE = {
    福岡: '門司もじ 若松わかまつ 戸畑とばた 小倉こくら 八幡やはた 博多はかた 早良さわら 久留米くるめ 直方のおがた 飯塚いいづか 田川たがわ 柳川やながわ 八女やめ 筑後ちくご 大川おおかわ 行橋ゆくはし 豊前ぶぜん 小郡おごおり 春日かすが 宗像むなかた 福津ふくつ 朝倉あさくら 糸島いとしま 宇美うみ 篠栗ささぐり 志免しめ 須恵すえ 久山ひさやま 粕屋かすや 芦屋あしや 水巻みずまき 岡垣おかがき 遠賀おんが 鞍手くらて 添田そえだ 香春かわら 糸田いとだ 苅田かんだ 香椎かしい 箱崎はこざき 今宿いまじゅく 黒木くろぎ 星野ほしの 矢部やべ 城島じょうじま 吉井よしい 浮羽うきは 秋月あきづき 甘木あまぎ 杷木はき 羽犬塚はいんづか',
    佐賀: '唐津からつ 鳥栖とす 多久たく 伊万里いまり 武雄たけお 鹿島かしま 小城おぎ 嬉野うれしの 神埼かんざき 基山きやま 上峰かみみね 太良たら 呼子よぶこ 相知おうち 厳木きゅうらぎ 鎮西ちんぜい 肥前ひぜん 牛津うしづ 塩田しおた 諸富もろどみ',
    長崎: '島原しまばら 諫早いさはや 平戸ひらど 対馬つしま 壱岐いき 五島ごとう 西海さいかい 長与ながよ 時津とぎつ 川棚かわたな 波佐見はさみ 佐々さざ 国見くにみ 瑞穂みずほ 吾妻あづま 千々石ちぢわ 小浜おばま 深江ふかえ 有家ありえ 飯盛いいもり 高来たかき 多良見たらみ 田平たびら 生月いきつき 勝本かつもと 芦辺あしべ 厳原いづはら 豊玉とよたま',
    熊本: '八代やつしろ 人吉ひとよし 荒尾あらお 玉名たまな 山鹿やまが 菊池きくち 宇土うと 宇城うき 阿蘇あそ 天草あまくさ 合志こうし 長洲ながす 大津おおづ 小国おぐに 御船みふね 益城ましき 甲佐こうさ 氷川ひかわ 芦北あしきた 球磨くま 相良さがら 多良木たらぎ 苓北れいほく 鹿本かもと 植木うえき 牛深うしぶか 本渡ほんど 有明ありあけ 倉岳くらたけ 栖本すもと 河浦かわうら',
    大分: '別府べっぷ 日田ひた 佐伯さいき 臼杵うすき 津久見つくみ 杵築きつき 宇佐うさ 由布ゆふ 国東くにさき 日出ひじ 玖珠くす 九重ここのえ 安心院あじむ 天瀬あまがせ 挾間はさま 直入なおいり 久住くじゅう 犬飼いぬかい 三重みえ 朝地あさじ 鶴崎つるさき 蒲江かまえ 弥生やよい 野津のつ 武蔵むさし 安岐あき',
    宮崎: '都城みやこのじょう 延岡のべおか 日南にちなん 日向ひゅうが 串間くしま 西都さいと 三股みまた 高原たかはる 国富くにとみ 綾あや 高鍋たかなべ 新富しんとみ 木城きじょう 川南かわみなみ 都農つの 門川かどがわ 諸塚もろつか 椎葉しいば 高千穂たかちほ 佐土原さどわら 清武きよたけ 油津あぶらつ 飫肥おび 北浦きたうら',
    鹿児島: '鹿屋かのや 枕崎まくらざき 阿久根あくね 出水いずみ 指宿いぶすき 垂水たるみず 日置ひおき 曽於そお 霧島きりしま 志布志しぶし 奄美あまみ 伊佐いさ 姶良あいら 湧水ゆうすい 大崎おおさき 錦江きんこう 肝付きもつき 天城あまぎ 知名ちな 和泊わどまり 龍郷たつごう 喜界きかい 加治木かじき 国分こくぶ 隼人はやと 牧園まきぞの 横川よこがわ 溝辺みぞべ 蒲生かもう 加世田かせだ 川辺かわなべ 頴娃えい 入来いりき 樋脇ひわき 吹上ふきあげ 菱刈ひしかり 末吉すえよし 財部たからべ 串良くしら'
  };
  const SUR = Object.entries(PLACE).flatMap(([p, l]) => l.split(' ').map(x => { const [, n, y] = x.match(/^([^ぁ-ん]+)([ぁ-ん]+)$/); return { n, y, p }; }));
  const GIVEN = '真帆 健介 千尋 大輔 結衣 直樹 美咲 拓也 彩香 翔太 恵子 誠 由美 浩一 沙織 亮 陽子 隆 麻衣 修平 京子 哲也 綾乃 康平 香織 剛 裕子 達也 明日香 洋平 久美子 慎吾 奈々 孝 理恵 和也 智子 啓太 春香 正樹 幸子 雄大 七海 茂 友美 圭 早紀 光 葵 学 典子 航 未来 豊 里奈 潤 佳代 悠 静香 淳 詩織 勇気 真理 聡 花 進 優子 篤志 瑠美 努 朋子 遼 桜 実 順子 薫 遥 徹 弥生 渉 文 蓮 芽衣 稔 直美 岳 紗希 満 晴美 海斗 楓 守 菜月 敬 志保 新 栞 昇 今日子 颯 美穂 功 凛 司 涼子 湊 瑞希 武 澄江 歩'.split(' ');
  const NOT = ['小倉優子', '朝倉未来', '黒木亮', '大川豊']; // 知られた人と同じ氏名になる組み合わせは出さない
  // 党の名前の案。実在の党でよく使う言葉（REAL）は入れない。旗の政策に合う言葉と、どの党でも合う言葉から選ぶ
  const STEM = { grow: ['ものづくり', '商い', 'なりわい', '工房', '歯車'], edu: ['まなび', '学び舎', '本棚', 'えんぴつ', '放課後'], tax: ['家計簿', 'おさいふ', '身軽な国', '食卓', '軒先'], care: ['ささえあい', 'おたがいさま', '陽だまり', 'ぬくもり', '寄り添い'], def: ['礎', '備え', '防波堤', '灯火', '守り手'], peace: ['対話', '架け橋', '円卓', '握手', '和み'], any: ['青葉', '灯台', '羅針盤', 'こもれび', 'あしたば', '四つ葉', '一番星', '種まき', '帆', '広場', 'まちかど', '早春', '二歩先', '水平線', '渡り鳥', '石橋', '北極星', '朝もや', '夜明け前', '三日月'] };
  const REAL = /維新|民主|自由|国民|公明|共産|社会|社民|保守|参政|立憲|改革|未来|みらい|希望|みんな|生活|大地|太陽|緑|日本|新生|新進|さきがけ|減税|ファースト|れいわ|令和|幸福|つばさ|再生|中道|大樹|青空|革進|風/;
  function partyName(policy, home = null, not = []) { // 乱数はゲームと別。not=最近出した名前。同じ言葉も続けて出さない
    const one = l => l[Math.floor(Math.random() * l.length)]; for (let k = 0; k < 30; k++) { const r = Math.random(), w = r < 0.5 ? one(STEM[policy] || STEM.any) : one(STEM.any), n = home !== null && r > 0.96 ? `${R().PREFS[home].name}から始める党` : Math.random() < 0.12 ? `新党${w}` : w + one(w.length <= 2 && !/[ぁ-ん]/.test(w) ? ['党', 'の党', 'の会'] : ['の党', 'の党', 'の会']); if (!REAL.test(n) && !not.includes(n) && !not.at(-1)?.includes(w) && !not.slice(-6).some(x => x.includes(w))) return n; } return '青葉の党';
  }
  const JOB = ['会社員', '高校の先生', '看護師', '農家', '弁護士', '町工場の経営', '市議会議員', '県議会議員', '役所の職員', '漁師', '保育士', '医師', '新聞記者', '介護士', '商店主', '研究者', '消防士', '技術者', '税理士', '議員秘書', '薬剤師', '自衛官', '銀行員', '大工', '運転士', '団体の職員'];
  const FIELD = ['暮らし', '子育て', '教育', '医療', '介護', '働き方', '財政', '産業', 'エネルギー', '農業', '防災', '交通', '外交', '安全保障'];
  let cur = null; const s0 = () => cur; // いまの名簿（役の印に使う）
  const R = () => CORE, rnd = f => { f.seed = (f.seed + 0x6d2b79f5) | 0; let t = Math.imul(f.seed ^ (f.seed >>> 15), 1 | f.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, at = (f, n) => Math.floor(rnd(f) * n); // ゲームの乱数は使わない（勝ち負けを変えないため）
  const name = p => `${SUR[p.n].n} ${GIVEN[p.g]}`, yomi = p => SUR[p.n].y, pref = p => R().PREFS[p.a].name, log = (p, m, t) => { p.log.push([m, t]); if (p.log.length > 12) p.log.splice(1, 1); };
  function make(s, a, o = {}) { // 同じ氏名は出さない。名字も、使っている人が少ない物から
    const f = s.folk, used = f.used = f.used || {}; let best = null; for (let k = 0; k < 6; k++) { const n = at(f, SUR.length), g = at(f, GIVEN.length); if (f.list.some(p => p.n === n && p.g === g) || GIVEN[g] === SUR[n].n || NOT.includes(SUR[n].n + GIVEN[g])) continue; const v = used[n] || 0; if (!best || v < best[0]) best = [v, n, g]; if (!v) break; }
    const [, n, g] = best || [0, at(f, SUR.length), at(f, GIVEN.length)]; used[n] = (used[n] || 0) + 1; const p = { i: f.next = (f.next || 0) + 1, n, g, a, j: at(f, JOB.length), f: at(f, FIELD.length), w: 0, r: 0, h: null, m: s.m, log: [], ...o }; f.list.push(p); return p;
  }
  const spread = (s, ok = () => 1) => { const P = R().PREFS, w = P.map((q, a) => (ok(a) ? q.n : 0)), t = w.reduce((x, y) => x + y, 0); let r = rnd(s.folk) * t; for (let a = 0; a < w.length; a++) if ((r -= w[a]) < 0) return a; return s.home; };
  const low = s => s.folk.list.filter(p => p.h === 'L'), up = (s, c) => s.folk.list.filter(p => p.h === 'U' && (c === undefined || p.c === c)), bench = s => s.folk.list.filter(p => !p.h), weight = p => p.w * 3 + p.r;
  function quit(s, p, why) { const f = s.folk; f.list.splice(f.list.indexOf(p), 1); if (p.w) { log(p, s.m, why); f.old.push({ ...p, h: null, was: p.h, end: s.m, why }); if (f.old.length > 40) f.old.shift(); } return p; }
  const start = s => { s.folk = { seed: (s.salt ?? s.seed ?? 1) | 0, m: s.m, list: [], old: [], fresh: true }; };
  const starOf = (s, p) => s.star?.list.find(x => x.i === p.i) || null; // 自分で選んだ注目の候補者（star.js）。引退や入れかえの対象にしない
  // 県ごとの候補者。支部1つに1人の支部長がいて、次の総選挙の候補者になる
  function heads(s) { const busy = new Set(Object.values(s.folk.post || {})); s.p.forEach((q, a) => { const L = s.folk.list.filter(p => p.a === a && p.h !== 'U'), n = q.me.off, free = L.filter(p => !p.h && !starOf(s, p)).sort((x, y) => busy.has(x.i) - busy.has(y.i) || weight(x) - weight(y)); let d = L.length - n; while (d > 0 && free.length) { quit(s, free.shift(), '党の候補を外れた'); d--; } while (d++ < 0) log(make(s, a), s.m, `${R().PREFS[a].name}の支部長になった`); }); }
  // 執行部。だれが候補になるか。力の数字は core.js の able が、人の番号から決める
  const mix = (a, b, c) => { let t = Math.imul(a ^ 0x9e3779b9, 2654435761) ^ Math.imul(b + 77, 1597334677) ^ Math.imul(c + 13, 3812015801); t ^= t >>> 15; t = Math.imul(t, 2246822519); return ((t ^ (t >>> 13)) >>> 0) / 4294967296; };
  const pool = s => { const busy = new Set(Object.values(s.folk.post || {})), L = s.folk.list.filter(p => !busy.has(p.i)), D = L.filter(p => p.h); return D.length >= 4 ? D : L; };
  // 役の候補の3人。役の力がいちばん高い人、力の合計が高い人、残りの1人。並びは番号の順で、すすめは付けない
  function who(s, role) { const C = R(), k = Object.keys(C.STAFF).indexOf(role), t = Math.floor(s.m / 24), key = C.mainOf(role), L = pool(s).map(p => [mix(p.i, k, t + (s.folk.salt || 0)) + Math.min(p.w, 8) * 0.07, p, C.able(s, p.i)]).sort((x, y) => y[0] - x[0]).slice(0, 9), sum = x => Object.values(x[2]).reduce((a, b) => a + b, 0), take = f => { if (L.length) out.push(L.splice(L.reduce((b, x, i) => (f(x) > f(L[b]) ? i : b), 0), 1)[0][1].i); }, out = []; take(x => x[2][key]); take(sum); take(x => x[0]); return out.sort((a, b) => a - b); }
  function picks(s, role) { if (!s.folk) sync(s); R().ui.who = who; return R().staffPicks(s, role).map(c => { const p = s.folk.list.find(x => x.i === c.id); return p ? card(p) : null; }); }
  function seat(s, role, i, how = 'になった') { const p = s.folk.list.find(x => x.i === i); if (!p) return null; s.folk.post = { ...(s.folk.post || {}), [role]: i }; log(p, s.m, `${R().STAFF[role].name}${how}`); return p; }
  const holder = (s, role) => { const p = s.folk?.list.find(x => x.i === s.folk.post?.[role]); return p ? card(p) : null; };
  function posts(s) { const f = s.folk, out = []; for (const r in f.post || {}) if (!s.staff?.[r]) delete f.post[r]; for (const r in s.staff || {}) { const old = f.post?.[r]; if (old && f.list.some(p => p.i === old)) continue; if (old) delete f.post[r]; const p = pool(s).sort((x, y) => weight(y) - weight(x) || x.i - y.i)[0]; if (!p) continue; seat(s, r, p.i, old ? 'を引き継いだ' : 'になった'); if (old) R().inherit(s, r, p.i); if (old) out.push({ t: 'heir', role: r, who: [p] }); } return out; }
  // 他党の代表。総選挙で大きく負けた党は代わる
  const guest = (s, key) => { const f = { seed: (s.folk.seed ^ Math.imul(key + 11, 2654435761)) >>> 0 }; let n, g; for (let k = 0; k < 40; k++) { n = at(f, SUR.length); g = at(f, GIVEN.length); if (GIVEN[g] !== SUR[n].n && !NOT.includes(SUR[n].n + GIVEN[g]) && !s.folk.list.some(p => p.n === n && p.g === g)) break; } return `${SUR[n].n} ${GIVEN[g]}`; }; // 名簿に入らない人（他党の当選者、知事）
  const chief = s => { const f = s.folk, no = [...f.list, ...(f.lead || [])]; let n, g; do { n = at(f, SUR.length); g = at(f, GIVEN.length); } while (no.some(p => p.n === n && p.g === g) || (f.lead || []).some(p => p?.n === n) || GIVEN[g] === SUR[n].n || NOT.includes(SUR[n].n + GIVEN[g])); return { n, g, m: s.m }; };
  const leaders = s => (s.folk.lead || []).map((p, k) => ({ k, party: R().RIVALS[k].name, color: R().RIVALS[k].color, name: name(p), yomi: yomi(p), m: p.m, seats: s.riv[k].seats }));
  // 人数を core.js の数に合わせる。返すのは、画面に出す出来事 [{ t: 'join'|'leave', who: [人] }]
  function sync(s, why = '') {
    R().ui.who = who;
    if (!s.folk) start(s); const f = cur = s.folk, first = f.fresh, out = [], came = [], gone = []; f.fresh = false; if (!f.lead) { f.lead = []; for (let k = 0; k < 3; k++) f.lead.push(chief(s)); } heads(s);
    const enter = (h, c, a) => { const vet = first && s.gov ? at(f, 6) + 1 : at(f, 3) + 1, p = make(s, a ?? spread(s), { h, by: h === 'L' ? 'smd' : 'pr', w: vet, r: vet, ...(c === undefined ? {} : { c }) }); log(p, s.m, first ? `${h === 'U' ? '参議院' : '衆議院'}議員、当選${vet}回` : why || '党に加わった'); return p; };
    let L = low(s); for (let k = L.length; k < s.seats; k++) came.push(enter('L')); if (L.length > s.seats) { L = L.map(p => [rnd(f) + Math.min(p.w, 6) * 0.08 + (starOf(s, p) ? 2 : 0), p]).sort((x, y) => x[0] - y[0]); for (const [, p] of L.slice(0, L.length - s.seats)) gone.push(quit(s, p, '党を離れた')); }
    const me = s.upper?.me || 0, cls = s.upper?.cls ? [s.upper.cls[0][0], s.upper.cls[1][0]] : [me >> 1, me - (me >> 1)]; for (const c of [0, 1]) { const U = up(s, c); for (let k = U.length; k < cls[c]; k++) { const swap = up(s, 1 - c); if (swap.length > cls[1 - c]) swap[0].c = c; else came.push(enter('U', c)); } const V = up(s, c).sort((x, y) => x.w - y.w); while (V.length > cls[c]) { const p = V.shift(); if (up(s, 1 - c).length < cls[1 - c]) p.c = 1 - c; else gone.push(quit(s, p, '党を離れた')); } }
    if (came.length || gone.length) heads(s); if (!first) { if (came.length) out.push({ t: 'join', who: came }); if (gone.length) out.push({ t: 'leave', who: gone }); } out.push(...posts(s)); return out;
  }
  const win = (s, p, h, by) => { const back = p.w > 0 && !p.h, kind = p.w === 0 ? (p.from ? 'heir' : p.r >= 2 ? 'long' : 'first') : back ? 'back' : p.w >= 5 ? 'vet' : 'again'; p.was = p.h; p.r++; p.w++; p.h = h; p.by = by; log(p, s.m, `${h === 'U' ? '参院選' : '総選挙'}で当選（${p.w}回目${by === 'pr' ? '、比例' : ''}）`); return kind; };
  const lose = (s, p) => { const was = p.h; p.r++; p.h = null; p.by = null; delete p.c; log(p, s.m, was ? '議席を失った' : '落選'); return was ? 'fall' : 'lose'; };
  const RANK = { heir: 6.5, back: 6, long: 5, first: 4, fall: 3.5, vet: 3, again: 1, lose: 0 }, TEXT = { heir: p => `${p.from}さんの後を継いで初当選`, first: () => '初当選', long: p => `${p.r}回目の挑戦で初当選`, back: () => '国会へ返り咲き', vet: p => `${p.w}回目の当選`, again: p => `${p.w}回目の当選`, fall: () => '議席を失う', lose: () => '落選' };
  const tale = (p, kind, by) => ({ i: p.i, kind, name: name(p), yomi: yomi(p), pref: pref(p), job: JOB[p.j], text: TEXT[kind](p) + (by === 'pr' && kind !== 'fall' && kind !== 'lose' ? '（比例）' : '') });
  // 総選挙。r は CORE.election の返り値。県ごと・ブロックごとの当選者の数に、人を当てはめる。返り値 { area: {県: 話}, block: {ブロック: 話}, sum }
  function election(s, r) {
    if (!s.folk) sync(s); const f = s.folk, P = R().PREFS, B = R().BLOCKS, out = { area: {}, block: {}, sum: { first: 0, back: 0, fall: 0, quit: 0, win: r.seats }, lead: [] }, won = new Set(), tales = {}, top = (box, k, t) => { if (!box[k] || big(t) > big(box[k])) box[k] = t; }, big = t => RANK[t.kind] + (t.star ? 10 : 0);
    // 長くつとめた議員は、総選挙を区切りに引退する。同じ県の新人が地盤を継ぐ
    for (const p of low(s)) if (p.w >= 6 && !starOf(s, p) && rnd(f) < (p.w - 5) * 0.1) { quit(s, p, `${p.w}回の当選で引退`); const q = make(s, p.a, { from: SUR[p.n].n }); log(q, s.m, `引退する${name(p)}さんの後を継いで立候補`); out.sum.quit++; }
    P.forEach((q, a) => { const n = r.by[a].seats, L = f.list.filter(p => p.a === a && p.h !== 'U' && r.star?.[p.i]?.won !== false).map(p => [(r.star?.[p.i]?.won ? 99 : 0) + (p.h ? 2.2 : p.w || (p.from && !p.r) ? 1.6 : 0) + (p.by === 'smd' ? 0.6 : 0) + Math.min(p.w, 6) * 0.18 + Math.min(p.r, 5) * 0.12 + rnd(f) * 2, p]).sort((x, y) => y[0] - x[0]).map(x => x[1]); while (L.length < n) L.push(make(s, a)); for (const p of L.slice(0, n)) { const k = win(s, p, 'L', 'smd'); won.add(p.i); tales[p.i] = k; top(out.area, a, { ...tale(p, k), ...(starOf(s, p) ? { star: 1 } : {}) }); } });
    r.blocks.forEach((b, i) => { const area = B[i].prefs, L = f.list.filter(p => area.includes(p.a) && p.h !== 'U' && !won.has(p.i) && !(r.star?.[p.i]?.me < 10)).map(p => [(r.star?.[p.i] ? 2.5 : 0) + (p.h ? 1.5 : p.w || (p.from && !p.r) ? 1.2 : 0) + Math.min(p.r, 5) * 0.15 + rnd(f) * 2, p]).sort((x, y) => y[0] - x[0]).map(x => x[1]); while (L.length < b.seats) L.push(make(s, area[at(f, area.length)])); for (const p of L.slice(0, b.seats)) { const k = win(s, p, 'L', 'pr'); won.add(p.i); tales[p.i] = k; top(out.block, i, { ...tale(p, k, 'pr'), ...(starOf(s, p) ? { star: 1 } : {}) }); } }); // 小選挙区で敗れた人の、比例での復活
    for (const p of [...f.list]) { if (p.h === 'U' || won.has(p.i)) continue; const k = lose(s, p); tales[p.i] = k; const z = r.star?.[p.i]; if (k === 'fall' || z) top(out.area, p.a, { ...tale(p, k), ...(z ? { star: 1, text: `あと${Math.max(0.1, z.them - z.me).toFixed(1)}ポイント届かず` } : {}) }); if (starOf(s, p)) continue; if (p.r - p.w >= 4 || (p.r - p.w >= 2 && rnd(f) < 0.35)) quit(s, p, '政治の仕事を退いた'); }
    for (const i in tales) { const k = tales[i]; if (k === 'first' || k === 'long' || k === 'heir') out.sum.first++; if (k === 'back') out.sum.back++; if (k === 'fall') out.sum.fall++; } f.lead?.forEach((p, k) => { const was = f.riv?.[k] ?? s.riv[k].seats, now = s.riv[k].seats; if (!s.flux && s.m - p.m >= 12 && now < was * 0.75 - 2) { f.lead[k] = chief(s); out.lead.push(k); } }); f.riv = s.riv.map(x => x.seats); out.post = sync(s).filter(x => x.t === 'heir'); f.last = { m: s.m, sum: out.sum }; return out;
  }
  // 参院選。c=改選の組。n=自分の党の当選者
  function upper(s, c, n) { if (!s.folk) return null; const f = s.folk, L = up(s, c).map(p => [Math.min(p.w, 5) * 0.2 + rnd(f), p]).sort((x, y) => y[0] - x[0]).map(x => x[1]), out = { win: n, first: 0, who: [] }; L.forEach((p, i) => { if (i < n) { p.r++; p.w++; log(p, s.m, `参院選で当選（${p.w}回目）`); out.who.push(tale(p, p.w >= 5 ? 'vet' : 'again')); } else { lose(s, p); quit(s, p, '参院選で敗れ、国会を去った'); } }); for (let k = L.length; k < n; k++) { const p = make(s, spread(s), { c }); const t = win(s, p, 'U', 'pr'); p.c = c; out.first++; out.who.push(tale(p, t)); } return out; }
  // 補欠選挙に自分の候補で勝った時
  function spot(s, a, house) { if (!s.folk) return null; const f = s.folk, p = bench(s).filter(x => x.a === a).sort((x, y) => weight(y) - weight(x))[0] || make(s, a), k = win(s, p, house === 'low' ? 'L' : 'U', house === 'low' ? 'smd' : 'pr'); if (house !== 'low') p.c = s.upper.cls && up(s, 0).length - 1 < s.upper.cls[0][0] ? 0 : 1; log(p, s.m, '補欠選挙で当選'); return tale(p, k); }
  // 1か月ぶん。core.js の知らせに人の名前を足し、人数を合わせる
  function month(s, events) {
    for (const e of events) { if (e.type === 'upper') { if (!s.folk) sync(s); e.folk = upper(s, Math.floor(s.m / 36) % 2, e.won); } if (e.type === 'spotEnd' && e.winner === 0 && e.holder !== 0) e.folk = spot(s, e.area, e.house); if (e.type === 'spotEnd') { if (!s.folk) sync(s); e.who = e.folk?.name || guest(s, e.m * 97 + e.area); } }
    const busy = new Set(Object.values(s.folk?.post || {})), e = events.find(x => x.type === 'leave'), gone = e ? low(s).map(p => [rnd(s.folk) + Math.min(p.w, 6) * 0.08 + (busy.has(p.i) ? 1 : 0) + (starOf(s, p) ? 2 : 0), p]).sort((x, y) => x[0] - y[0]).slice(0, e.n).map(x => quit(s, x[1], '党を離れた')) : []; const more = sync(s).filter(x => x.t === 'heir'); if (more.length) events.push({ type: 'folk:post', list: more.map(x => ({ role: x.role, name: name(x.who[0]) })) }); if (gone.length) { const top = [...gone].sort((x, y) => y.w - x.w)[0]; e.who = gone.map(card); e.n = `${name(top)}さん${gone.length > 1 ? `ほか${gone.length - 1}` : '1'}`; } return events; // 知らせの文「議員○○さんほか3人が離党しました」
  }
  // 注目の候補者。まだ党に入っていない応募者を作り（名簿には入れない）、選んだら名簿へ入れる
  function draft(s, a) { const p = make(s, a); s.folk.list.pop(); return p; }
  function enlist(s, p, a, born) { s.folk.list.push(p); p.a = a; p.born = born; log(p, s.m, `${R().PREFS[a].name}の支部長になった`); return p; }
  function part(s, i, why) { const p = s.folk.list.find(x => x.i === i); if (p) quit(s, p, why); return p || null; }
  const tell = (s, i, t) => { const p = s.folk.list.find(x => x.i === i); if (p) log(p, s.m, t); };
  const local = (s, a) => { if (!s.folk) sync(s); return s.folk.list.filter(p => p.a === a).sort((x, y) => (x.h ? 0 : 1) - (y.h ? 0 : 1) || weight(y) - weight(x) || x.i - y.i).map(card); };
  const card = p => ({ i: p.i, name: name(p), sur: SUR[p.n].n, yomi: yomi(p), pref: pref(p), home: R().PREFS[p.born ?? p.a].name, area: p.a, job: JOB[p.j], field: FIELD[p.f], w: p.w, r: p.r, h: p.h, by: p.by, log: p.log, from: p.from || null, post: Object.keys(s0()?.post || {}).find(r => s0().post[r] === p.i) || null });
  const view = s => { if (!s.folk) sync(s); cur = s.folk; const by = (x, y) => y.w - x.w || y.r - x.r || x.i - y.i; return { low: low(s).sort(by).map(card), up: up(s).sort(by).map(card), bench: bench(s).sort((x, y) => y.w - x.w || y.r - x.r || x.i - y.i).map(card), old: [...s.folk.old].reverse().map(card), last: s.folk.last || null }; };
  return { draft, enlist, part, tell, guest, partyName, STEM, REAL, sync, election, upper, spot, month, local, picks, seat, holder, leaders, chief, view, card, name, SUR, GIVEN, JOB, FIELD, PLACE };
})();
if (typeof module !== 'undefined') module.exports = FOLK;
