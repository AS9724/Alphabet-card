// 政権の計算。画面のことは知らない。国のお金は兆円、率は年率%、1回進むと1か月（m%12===0 が1月）
// 党のお金 s.cash（万円）と国のお金 s.nation（兆円）は別で、混ざらない。s.nation は野党に落ちても続き、s.gov は与党の間だけある
// 出典を確かめた数：2027年度の一般会計の案（151.7兆円。12月25日の閣議決定）と2026年度末の国債残高（FACTS.md 5章）／社会保障の自然増 年約0.4兆円（財務省 2026年度予算の説明）
//   ／名目成長が1%高いと税収は翌年約1.0兆円ふえる（財務省の試算 sy2026a）→ 弾力性1.1で約0.9兆円／金利1%で利払い1年目+0.9兆円
// ゲームのための仮の数：世論の割合、法律と建物の効き方、産業の成功率・費用・効果
//   経済規模704兆円は、政府の見通しから逆算した2026年度の約703兆円に合わせた
//   （目安：国の助成は熊本の2工場で最大約1.2兆円、南九州の波及は10年で約13.8兆円という地元銀行系の試算。産業の効果はこれより数倍大きい。ゲームの中で効果が見えるようにするため）
const GOV = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js');
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), sum = a => a.reduce((x, y) => x + y, 0), MAJ = R.C.MAJ, LOW = R.C.TOTAL, UP = 248;
  function rnd(s) { s.seed = (s.seed + 0x6d2b79f5) | 0; let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }

  // 都道府県。並びは map.js の MAP と同じ。[比例ブロック, 小選挙区の数, 地価の目安, 合う産業…]
  const TABLE = { 愛知: [6, 16, 1.2, 'auto', 'mach'], 秋田: [1, 3, 0.7, 'renew', 'food'], 青森: [1, 3, 0.7, 'renew', 'food'], 千葉: [3, 14, 1.2, 'ship', 'food'], 愛媛: [9, 3, 0.8, 'ship'], 福井: [5, 2, 0.8, 'mach'], 福岡: [10, 11, 1.1, 'auto', 'info'], 福島: [1, 4, 0.8, 'renew', 'pharma'], 岐阜: [6, 5, 0.9, 'mach'], 群馬: [2, 5, 0.9, 'auto'], 兵庫: [7, 12, 1.1, 'ship', 'pharma'], 北海道: [0, 12, 0.8, 'food', 'chip'], 広島: [8, 6, 1, 'auto', 'ship'], 茨城: [2, 7, 0.9, 'food', 'mach'], 石川: [5, 3, 0.9, 'mach'], 岩手: [1, 3, 0.7, 'chip', 'food'], 高知: [9, 2, 0.7, 'food'], 香川: [9, 3, 0.8, 'ship'], 熊本: [10, 4, 0.8, 'chip', 'food'], 神奈川: [3, 20, 1.5, 'info', 'pharma'], 鹿児島: [10, 4, 0.7, 'food'], 京都: [7, 6, 1.2, 'mach', 'info'], 三重: [6, 4, 0.9, 'chip', 'ship'], 宮城: [1, 5, 1, 'chip', 'food'], 宮崎: [10, 3, 0.7, 'food'], 新潟: [5, 5, 0.8, 'food', 'mach'], 長野: [5, 5, 0.9, 'mach'], 奈良: [7, 3, 0.9, 'pharma'], 長崎: [10, 3, 0.7, 'ship', 'renew'], 沖縄: [10, 4, 0.9, 'info'], 大阪: [7, 19, 1.4, 'pharma', 'info'], 岡山: [8, 4, 0.9, 'ship'], 大分: [10, 3, 0.8, 'ship', 'chip'], 佐賀: [10, 2, 0.7, 'food', 'chip'], 滋賀: [7, 3, 0.9, 'mach', 'pharma'], 島根: [8, 2, 0.7, 'food'], 埼玉: [2, 16, 1.2, 'mach', 'food'], 静岡: [6, 8, 0.9, 'auto', 'pharma', 'food'], 栃木: [2, 5, 0.9, 'auto', 'mach'], 東京: [4, 30, 2, 'info'], 徳島: [9, 2, 0.7, 'pharma'], 鳥取: [8, 2, 0.7, 'food'], 富山: [5, 3, 0.8, 'pharma', 'mach'], 和歌山: [7, 2, 0.8, 'food'], 山口: [8, 3, 0.8, 'ship'], 山梨: [3, 2, 0.8, 'mach'], 山形: [1, 3, 0.7, 'food', 'mach'] };
  const PREF = Object.entries(TABLE).map(([name, [block, n, land]], i) => ({ name, block, n, land, ...(R.PREFS?.[i] || {}) })), LAND = PREF.length, fitOf = (a, k) => PREF[a].fit?.[k] ?? R.BLOCKS?.[PREF[a].block]?.fit?.[k] ?? 1;
  const main = b => PREF.reduce((m, p, i) => (p.block === b && (m < 0 || p.n > PREF[m].n) ? i : m), -1), at = name => PREF.findIndex(p => p.name === name);
  // 自分の支部を順に。形は core.js（s.p=県ごと）
  const branches = s => s.p.map(x => x.me).filter(x => x && x.off);

  // ---- 2027年度の予算案 151.7兆円から始める（FACTS.md 5章。防衛は13.4、「その他」19.5は、産業・農業・環境など9.9と、司法・外交・予備費など9.6に分けた。分け方は仮の数）。dem=すぐの景気、w=先の伸び、tau=効くまでの月 ----
  const CATS = {
    life: { name: '暮らし', sub: '年金・医療・子育て', color: '#ff8f7a', b: 41.5, dem: 0.5, note: 'すぐに支持が上がるが、長くは続かない', glad: '高齢者と子育て世代', sad: '高齢者と子育て世代' },
    loc: { name: '地方', sub: '県と市町村へ', color: '#f2c14e', b: 25.8, dem: 0.6, note: '地方の景気が良くなる', glad: '県と市町村', sad: '県と市町村' },
    edu: { name: '教育', sub: '学校と科学', color: '#6fb7ff', b: 8.4, dem: 0.5, w: 1.3, tau: 54, note: '5年ほどで経済が大きく成長する', glad: '学生と研究者', sad: '学生と研究者' },
    infra: { name: '土木', sub: '道・鉄道・住宅', color: '#b08d6a', b: 8.4, dem: 1, w: 0.8, tau: 26, note: '2年ほどで経済が成長する', glad: '建設の会社と車を使う人', sad: '建設の会社と車を使う人' },
    ind: { name: '産業', sub: '電力・農業・環境ほか', color: '#8d7be0', b: 9.9, dem: 0.7, w: 1.0, tau: 32, note: '3年ほどで経済が成長する', glad: 'ものづくりの会社', sad: 'ものづくりの会社' },
    def: { name: '防衛', sub: '部隊と装備', color: '#6f8f7a', b: 13.4, dem: 0.5, w: 0.2, tau: 40, note: '危機に強くなる', glad: '備えを急ぎたい人', sad: '備えを急ぎたい人' },
  };
  const KEYS = Object.keys(CATS), OTHER = 12.4, MISC = 9.6;                          // 税のほかの収入
  // 税率は法律なので、予算とは別に国会で決める。yen=1目もりの税収
  const TAX = { cons: { name: '消費税', min: 0, max: 20, step: 1, up: '年金や医療を使う人', down: '毎日買い物をする人' }, inc: { name: '所得税', min: -30, max: 30, step: 5, up: '所得の低い人', down: '働く人' }, corp: { name: '法人税', min: 15, max: 35, step: 1, up: '社会保障を受ける人', down: '会社' } };
  const GDP0 = 704, DEBT0 = 1145, PAYBACK = 18.7 / 1145, AGE = 1.0;                      // 経済規模、国債の残り、毎年返す割合（2027年度の案は返済18.7兆円、利払い15.9兆円）

  // ---- 建てる物。want は、その地方でよく効く物 ----
  const BUILD = {
    road: { name: '道路', from: 'infra', g: 0.035, lag: 18, mood: 3 }, rail: { name: '鉄道', from: 'infra', g: 0.05, lag: 36, mood: 4 }, house: { name: '住宅', from: 'infra', g: 0.02, lag: 10, mood: 5 },
    school: { name: '学校', from: 'edu', g: 0.075, lag: 54, mood: 3 }, hospital: { name: '病院', from: 'life', g: 0.012, lag: 12, mood: 6 },
    factory: { name: '工場', from: 'ind', g: 0.06, lag: 24, mood: 4 }, power: { name: '発電所', from: 'ind', g: 0.03, lag: 30, mood: -1, price: -0.06 }, base: { name: '基地', from: 'def', g: 0, lag: 12, mood: -2, safe: 1 },
  };
  const NEEDS = { auto: ['road', 'power'], chip: ['power', 'school'], food: ['road'], renew: ['power', 'road'], pharma: ['school'], ship: ['road', 'power'], info: ['school', 'power'], mach: ['school', 'road'] };
  const WANT = Object.values(TABLE).map(([, , land, k]) => [...NEEDS[k], land < 0.8 ? 'hospital' : land > 1.1 ? 'house' : 'rail']); // その県でよく効く物

  // ---- 相手の党の考え方。e=国の役割を大きく(+)小さく(-)、s=変える(+)守る(-) ----
  const STANCE = [{ e: 0.3, s: -0.9, want: 'def', word: '防衛と伝統を重んじる' }, { e: -0.8, s: 0.2, want: 'ind', word: '小さな政府と民間の力' }, { e: 0.8, s: 0.8, want: 'life', word: '手厚い福祉と新しい権利' }];

  // ---- 法律。pub=世論の賛成(%)、heat=対立の強さ、cost=年に増える支出(兆円、マイナスは節約)、fx=効き方、no=両立しない法律。数はゲームの設定 ----
  const L = (id, name, e, s, pub, heat, cost, pro, con, glad, sad, fx = {}, x = {}) => ({ id, name, e, s, pub, heat, cost, pro, con, glad, sad, fx, ...x });
  const LAWS = [
    L('zero', '食料品の消費税を1%からゼロに', 0.5, 0, 62, 1, 0.6, '毎日の買い物が少し楽になる', '年金や医療の財源が減る', '買い物をする人', '将来、税を負担する人', { price: -0.05, dem: 0.04 }, { art: 'bag' }),
    L('free', '学費と給食を無償に', 0.8, 0.1, 60, 1, 1.6, '家の収入に左右されず学べる', '財源が必要で、質の向上が先との声もある', '子どものいる家', '税を負担する人', { pot: 0.13, lag: 48 }, { art: 'book' }),
    L('child', '子ども1人に月3万円', 0.6, 0, 56, 1, 4, '子育ての負担が軽くなる', '子どものいない人の負担が増える', '子育て中の家', '子どものいない人', { pot: 0.12, lag: 60, dem: 0.25 }, { art: 'home' }),
    L('same', '同性婚を認める', 0, 1, 57, 2, 0, '法律の改正で、同じ権利と保障を受けられる', '憲法24条の改正が先との意見や、伝統の形を大切にしたい声がある', '同性のカップル', '伝統的な結婚を守りたい人', { area: { 4: 4, 3: 2, 7: 2, 1: -3, 9: -2, 8: -2 } }, { art: 'ring' }),
    L('name', '選択的夫婦別姓', 0, 0.7, 57, 2, 0, '名前を変えずに結婚できる', '家族で同じ姓を保ちたい人が反対する', '名前を変えたくない人', '家族の姓を保ちたい人', { area: { 4: 3, 3: 2, 1: -2, 5: -2 } }, { no: 'alias', art: 'ring' }),
    L('alias', '旧姓を使える場面を法律で広げる', 0, -0.5, 56, 1, 0, '夫婦同姓のまま不便が減る', '戸籍の名前と使い分けが必要になる', '家族の姓を保ちたい人', '名前を変えたくない人', { area: { 1: 2, 5: 2, 4: -1 } }, { no: 'name', art: 'ring' }),
    L('family', '同居と介護をする家の減税', -0.2, -0.7, 57, 1, 0.8, '家族で支え合う家を助ける', '一人暮らしの人は対象にならない', '同居や介護をする家', '一人暮らしの人', { pot: 0.13, lag: 40, area: { 1: 3, 5: 3, 8: 2, 9: 2, 4: -2 } }, { art: 'home' }),
    L('nuke', '原発を建て替える', -0.1, -0.7, 49, 2, 0.4, '安定した電気を少ない二酸化炭素で', '事故の危険と、廃棄物の処分場の問題が残る', '電気を多く使う工場', '発電所の近くに住む人', { price: -0.25, pot: 0.13, lag: 44, area: { 5: 2, 9: 1, 0: -2, 1: -4 } }, { build: ['power', '福井'], no: 'renew', art: 'bolt' }),
    L('renew', '原発をやめ、新エネルギーへ', 0.4, 0.7, 49, 2, 1.3, '事故の心配が減り、いずれ燃料を買わずに済む', '送電網と蓄電の費用で、はじめの3年ほど電気代が上がる', '発電所の近くに住む人', '電気を多く使う工場', { price: -0.3, pot: 0.16, lag: 48, tide: [{ from: 6, to: 42, price: 0.22 }], area: { 1: 4, 0: 3, 5: -3 } }, { build: ['power', '秋田'], no: 'nuke', art: 'bolt' }),
    L('open', '外国人の働き手を増やす', -0.4, 0.7, 46, 2, 0.2, '人手不足の仕事や地域を支えられる', '賃金が下がる心配があり、受け入れの準備に費用がかかる', '人手の足りない会社', '賃金が下がる心配のある人', { pot: 0.2, lag: 14, tide: [{ from: 0, to: 24, home: -0.4 }], area: { 6: 2, 2: -2 } }, { no: 'limit', art: 'hand' }),
    L('limit', '外国人の受け入れに上限', 0.1, -0.8, 58, 2, 0.1, '国内の働き手に仕事が回り、省人化の投資が進む', '3年ほど後から、人手不足が重くなる', '急な変化が心配な地域', '人手の足りない会社', { pot: -0.06, lag: 36, tide: [{ from: 0, to: 36, dem: 0.1, home: 1, job: -0.1 }], area: { 2: 3, 8: 2, 1: 1, 5: 1 } }, { no: 'open', art: 'hand' }),
    L('old70', '年金の受給開始を70歳に', -0.8, 0.1, 27, 3, -3, '現役世代の負担を軽くする', '長く働けない人が困る', '現役の世代', '60代の人', { pot: 0.15, lag: 12, area: { 1: -4, 9: -4, 8: -3 } }, { art: 'coin' }),
    L('wage', '最低賃金を1500円に', 0.8, 0.2, 60, 2, 0.3, '働く人の暮らしと消費を支える', '小さな会社の経営が苦しくなる', '時給で働く人', '小さな会社', { price: 0.12, dem: 0.3, area: { 4: 2, 3: 2, 1: -3, 9: -3, 10: -2 } }, { art: 'coin' }),
    L('loose', '運送や農業の規制をゆるめる', -0.9, 0.2, 48, 2, 0, '新しい会社が入り、値段が下がる', '安全と地元の仕事が心配', '新しく始める会社', 'いまの運送業と農家', { pot: 0.18, lag: 14, price: -0.1, area: { 4: 2, 0: -3, 1: -3, 10: -2 } }, { art: 'gear' }),
    L('plant', '国内に工場を建てる会社の減税', -0.6, -0.1, 53, 1, 1.3, '仕事と技術が国内に残る', '大きな会社に恩恵がかたよる', '工場のある地方', '小さな店', { pot: 0.17, lag: 24 }, { build: ['factory', '福岡'], art: 'gear' }),
    L('hours', '残業の上限をゆるめる', -0.6, -0.2, 45, 2, 0, '人手の足りない現場が仕事を受けられる', '働きすぎと健康の心配が増す', '人手の足りない会社', '長く働く人と家族', { pot: 0.08, lag: 8 }, { no: 'rest', art: 'gear' }),
    L('rest', '仕事の間の休息を義務にする', 0.5, 0.3, 58, 1, 0.1, '体を守り、続けて働ける人が増える', '交代の人手が必要', '働く人と家族', '夜も動く会社', { pot: 0.05, lag: 24 }, { no: 'hours', art: 'gear' }),
    L('equal', '同じ仕事に同じ賃金', 0.6, 0.4, 58, 1, 0.2, '非正規で働く人の暮らしが安定する', '会社の人件費が増える', '非正規で働く人', '人件費の増える会社', { pot: 0.06, lag: 18, dem: 0.15 }, { art: 'coin' }),
    L('seats', '国会議員の数を1割減らす', -0.5, 0, 63, 2, 0, '国会にかかる費用が減り、政治への信頼が上がるとの声もある', '少数の意見の議席と、地方の議席が減る', '議員は多すぎると思う人', '人口の少ない地方', { area: { 7: 4, 1: -2, 9: -2, 8: -1 } }, { art: 'seat' }),
    L('slim', '国の役所をまとめて小さく', -0.8, 0, 57, 2, -1.5, '無駄が減り、借金を抑えられる', '窓口や災害の備えが手薄になる', '将来、税を負担する人', '窓口を使う人', { dem: -0.15, area: { 7: 2, 4: -1 } }, { art: 'seat' }),
    L('guard', '反撃できる装備をそろえる', 0.2, -0.8, 51, 2, 1.1, '周りの国の軍備拡大に備える', '緊張を高め、予算を圧迫する', '備えを急ぎたい人', '緊張を心配する人', { safe: 2, pot: 0.09, lag: 36, area: { 10: 1, 7: -1 } }, { build: ['base', '鹿児島'], no: 'talks', art: 'shield' }),
    L('talks', '防衛費を抑え外交と救助へ', 0.1, 0.7, 50, 2, -0.9, '緊張をやわらげ、災害に備える', '攻められた時の備えが遅れる', '緊張を心配する人', '備えを急ぎたい人', { area: { 10: 1, 4: 1 } }, { no: 'guard', art: 'shield' }),
    L('spy', 'スパイを取りしまる法律', 0, -0.8, 54, 2, 0.1, '国の秘密と技術を守る', '取材や発言がしにくくなるおそれ', '技術を守りたい会社', '記者と市民団体', { safe: 1, pot: 0.08, lag: 24, area: { 10: 1, 4: -1 } }, { art: 'shield' }),
    L('money', '企業・団体の献金を禁じる', 0.2, 0.5, 60, 2, 0, 'お金で政策がゆがむ疑いをなくす', '企業の政治活動の自由がせまくなる', '政治のお金を疑う人', '自分の党と、献金する会社', {}, { party: true, art: 'coin' }),
    L('move', '役所の一部を地方へ移す', 0.2, 0, 54, 1, 0.6, '東京への集中がゆるむ', '引っ越しの費用と、仕事の遅れ', '移る先の地方', '東京', { pot: 0.05, lag: 36, area: { 0: 3, 1: 3, 9: 3, 8: 2, 4: -4 } }, { art: 'seat' }),
    L('carbon', '二酸化炭素に税をかける', 0.4, 0.5, 40, 2, -2, '環境への投資が進む', '電気や輸送の値段が上がる', '環境の技術を持つ会社', '電気を多く使う工場', { price: 0.2, pot: 0.08, lag: 48, area: { 6: -3, 2: -2 } }, { art: 'bolt' }),
    // 改憲案は3本。wide=党派をこえて話し合いやすい度合い（仮の数）
    L('kenA', '憲法改正　安全保障の条文', 0, -0.9, 53, 3, 0, '自衛隊の位置づけと、国を守る仕組みをはっきりさせる', '今の条文でも活動でき、役割が広がる心配もある', '備えを急ぎたい人', '9条を変えたくない人', { safe: 1 }, { ken: true, art: 'ken' }),
    L('kenE', '憲法改正　緊急時の国会', 0.1, -0.3, 53, 3, 0, '大きな災害や有事でも、国会の働きを止めない', '選挙が延び、政府に権限が集まる心配', '災害に備えたい自治体', '権限の集中を心配する人', {}, { ken: true, wide: 0.3, art: 'ken' }),
    L('kenF', '憲法改正　24条・家族と結婚', 0.1, 0.2, 51, 3, 0, '結婚を「当事者の合意」とし、家族の支え合いも明記する', '法律で足りるとの声や、今の条文を守りたいとの声がある', '結婚の形を広げたい人', '伝統的な結婚を守りたい人', {}, { ken: true, wide: 0.42, art: 'ken' }),
  ];
  for (const l of LAWS) if (['zero', 'family', 'plant', 'carbon'].includes(l.id)) l.rev = true; // 支出でなく税収が動く法律（cost は減る額）
  // 党内の意見の対立ない小さな法案。超党派の議員立法で形になる物。国の数字はほとんど動かず、政策への信頼になる。題材は実際の議員立法に多い分野、数は仮
  const SMALL = [
    L('sick', '難しい病気の人の暮らしを支える', 0, 0, 72, 0, 0.05, '治療と仕事を続けやすくなる', 'ほかの病気の人との差が残る', '長く治療する人', '対象から外れる人', {}, { art: 'hand' }),
    L('victim', '犯罪の被害にあった人を支える', 0, 0, 72, 0, 0.02, '相談と見舞金が早く届く', '自治体の窓口の仕事が増える', '被害にあった人', '窓口の人が足りない町', {}, { art: 'team' }),
    L('read', '目の不自由な人が読める本を増やす', 0, 0, 70, 0, 0.01, '音や点字の本が増える', '出版社の手間が増える', '文字を読むのが難しい人', '小さな出版社', {}, { art: 'book' }),
    L('waste', '食べ残しと売れ残りを減らす', 0, 0, 70, 0, 0.01, '捨てる食べ物を必要な人へ回せる', '店の仕分けの手間が増える', '食べ物に困る家', '人手の足りない店', {}, { art: 'bag' }),
    L('care', '認知症の人と家族を支える', 0, 0, 72, 0, 0.04, '住みなれた町で暮らしやすくなる', '支える人をさらに集める必要がある', '本人と家族', '人手の足りない介護の現場', {}, { art: 'home' }),
    L('isle', '離島の暮らしを支える', 0, 0, 62, 0, 0.05, '船や診療所を続けやすくなる', '1人あたりの費用は高い', '離島の人', '税を負担する人', {}, { art: 'sea' }),
    L('learn', '学校の外の学びを支える', 0, 0, 62, 0, 0.03, '学校に通えない子の学ぶ場が増える', '学校を良くするのが先との声もある', '学校に通えない子と家族', '人手の足りない学校', {}, { art: 'book' }),
  ];
  const OLD = [L('kenB', '憲法改正　教育の無償化を明記', 0.6, 0.3, 53, 3, 0, 'どの政権でも学びが守られる', '法律でできることに改正はいらない', '学ぶ人', '憲法を変えたくない人', {}, { ken: true, art: 'ken' })]; // 前の版の保存に残る法律。新しくは出さない
  const LAW = Object.fromEntries([...LAWS, ...SMALL, ...OLD].map(l => [l.id, l]));
  // ---- 政権公約の約束。守ったか破ったかは core.js（s.planks・s.kept）が決め、ここは支持率・期限・いちばん近い手だけを受け持つ ----
  const VOW = { term: 36, kept: 5, hold: 1.5, broken: -6, late: -4 }, VBUD = { 'edu+': ['edu', 1.3], 'def+': ['def', 1.2], 'bond+': ['ind', 1.2, ['edu', 'infra', 'ind']] }; // 期限は3年、支持率の動きは仮の数。法律でなく予算でも守れる公約
  const newVow = s => ({ due: s.m + VOW.term, seen: { ...s.kept }, late: {} });
  function vows(s) { // 公約ごとの今。kept 守った・broken 破った・late 間に合わなかった・hold 続けて守る物・going 進行中・todo まだ。hand はいちばん近い手
    const v = s.gov, n = s.nation; if (!v || !R.pledges) return [];
    const all = R.pledges(s), harm = x => +all.some(q => q.state === 'open' && q.not.includes(x)), moving = x => +(v.re?.id === x || v.vote?.id === x || s.m - (v.tried[x] ?? -99) < 12); // 別の公約を破る法律は後回し。進んでいる物を先に
    return all.map(p => { const o = { id: p.id, name: p.name, law: p.law, not: p.not, state: p.state, hand: null }; if (p.state !== 'open') return o; const c = VBUD[p.id]; if (v.vow?.late[p.id]) o.state = 'late'; else if (!p.law.length) o.state = p.not.length ? 'hold' : 'todo';
      if (!p.law.length) return o; const id = p.law.filter(x => !n.laws[x] && !(LAW[x].no && n.laws[LAW[x].no])).sort((a, b) => moving(b) - moving(a) || harm(a) - harm(b) || odds(s, b, 'full').pr - odds(s, a, 'full').pr)[0], pr = id ? odds(s, id, 'full').pr : 0, far = c ? sum((c[2] || [c[0]]).map(k => n.b[k])) / sum((c[2] || [c[0]]).map(k => n.need[k])) / c[1] : 0;
      o.hand = c && (!id || pr < 0.35 || far > 0.93) ? { kind: 'budget', cat: c[0] } : id ? { kind: 'law', id, pr } : null; if (o.state === 'open') o.state = (id && moving(id)) || far > 0.86 ? 'going' : 'todo'; return o; });
  }
  const vowOf = (s, id) => { const l = (s.gov && R.pledges ? R.pledges(s) : []).filter(x => x.state === 'open'); return { keep: l.find(x => x.law.includes(id)), hurt: l.find(x => x.not.includes(id)) }; }; // この法律で守れる公約と、破ることになる公約
  function vowTick(s) {
    const v = s.gov, w = v.vow = v.vow || newVow(s), out = []; for (const id in s.kept || {}) if (!w.seen[id]) { w.seen[id] = s.kept[id]; pop(s, s.kept[id] === 'kept' ? VOW.kept : VOW.broken); }
    if (s.m === w.due) { const l = vows(s), late = l.filter(x => x.state === 'todo' || x.state === 'going'), held = l.filter(x => x.state === 'hold'); for (const x of late) w.late[x.id] = 1; pop(s, late.length * VOW.late + held.length * VOW.hold); if (l.length) out.push({ type: 'gov:pledge', late: late.map(x => x.name), held: held.length }); } return out;
  }

  // ---- 首脳会談。年に1回、1つの分野で合意し、産業の足かせを1つ軽くする。得るものと出すものが対になる。効き目の大きさは仮の数 ----
  const VISITS = {
    energy: { name: 'エネルギー', who: '資源の豊かな国', f: 'power', get: '燃料と電気が安定する', give: '採掘に0.6兆円を出資', cost: 0.6 },
    trade: { name: '貿易', who: '大きな市場を持つ国', f: 'money', get: '部品と材料が安く届く', give: '農産物の輸入が増える', cost: 0.1, food: -4 },
    tech: { name: '技術協力', who: '研究の進んだ国', f: 'people', get: '研究者と技術が行き来する', give: '共同研究に0.4兆円', cost: 0.4 },
  }, VLAG = 8, VLONG = 36;
  const deals = s => (s.nation?.deals || []).filter(d => s.m >= d.at && s.m < d.at + VLONG), easeOf = f => clamp(2 - f * 0.4, 2, 5);
  const visitCost = s => (session(s) ? SIT : 0), SIT = 15; // 国会の間は、首脳会談も産業の計画も会期を15日使い、法案と取り合う。閉会中（7〜9月）なら使わない（日数は仮の数）
  function visitWhy(s, id) { const v = s.gov; return !v ? '与党になると行ける' : !VISITS[id] ? '分野を選ぶ' : s.m - (v.visitAt ?? -99) < 12 ? `次は${12 - s.m + v.visitAt}か月後` : (s.nation.deals || []).some(d => d.id === id && s.m < d.at + VLONG) ? '前の合意が続いている' : days(s) < visitCost(s) ? `会期があと${days(s)}日。7月なら国会は休み` : null; }
  function visitPlan(s, id) { // 合意が効き始めた時の、産業の成功率の上がり方（いまの計画か、いちばん有望な計画の平均）
    const q = running(s), l = q.length ? q.map(p => [p.a, p.k]) : [LOCAL.flatMap((x, a) => x.map(k => [reason(s, a, k).p, a, k])).sort((a, b) => b[0] - a[0])[0].slice(1)], f = sum(l.map(([a, k]) => reason(s, a, k).f[VISITS[id].f])) / l.length; return { ...VISITS[id], id, now: f, up: sum(l.map(([a, k]) => easeOf(reason(s, a, k).f[VISITS[id].f]))) / l.length, days: visitCost(s) };
  }
  function visit(s, id) { const w = visitWhy(s, id); if (w) return w; const v = s.gov, n = s.nation, x = VISITS[id]; v.used = (v.used || 0) + visitCost(s); v.visitAt = s.m; v.owe = (v.owe || 0) + x.cost; if (x.food) PREF.forEach((p, a) => { if (p.land < 0.8) s.areaMood[a] = clamp(s.areaMood[a] - 2, -12, 12); }); n.deals = [...(n.deals || []).filter(d => s.m < d.at + VLONG), { id, at: s.m + VLAG }]; pop(s, 1.5); v.last = { kind: 'visit', id }; return v.last; }

  // ---- 危機と好機。pick=[答え, 国の費用(兆円), 支持(すぐ動く分), ほかの効き, 喜ぶ人, 困る人]。どれも選ばないと、必ず悪い結果になる ----
  const CRISES = [
    { id: 'quake', name: '大きな地震', area: true, text: '街が大きな被害を受けました。最初に何をしますか', pick: [['すぐ補正予算を組む', 2.0, 2, { local: 6, dem: 0.22 }, '被災した街', '将来の納税者'], ['自衛隊を大規模に派遣する', 0.4, 0, { local: 4, safe: 4, dem: 0.10, pot: 0.03 }, '救助を待つ人', '家を失った人'], ['現場は県と市に任せ、国は支援に回る', 0.2, 0, { local: 3 }, '国の財政と自治体', 'すぐの支援を待つ街']] },
    { id: 'yen', name: '急な円安', text: '輸入品の値段が上がっています', pick: [['市場で円を買い支える', 1.4, 1, { price: -0.3, dem: 0.08, pot: 0.02 }, '輸入品を買う人', '輸出する会社'], ['日本銀行の利上げを見守る', 0, 0, { price: -0.5, rate: 0.25 }, '預金のある人', '家のローンがある人'], ['家計に補助を配る', 2.0, 2, { price: 0.2, dem: 0.22 }, '買い物をする人', '将来の納税者']] },
    { id: 'scandal', name: '大臣のお金の問題', text: '野党と新聞が追っています', pick: [['すぐに大臣を交代させる', 0, 2, { pw: -1, uni: -4, tru: 0 }, 'けじめを求める人', '党の仲間'], ['すべて公開して説明する', 0.1, 0, { uni: -1, tru: 0.02 }, '記録を見たい人', '党の仲間'], ['調べが終わるまで続けてもらう', 0, 0, { pw: 1, uni: 2, tru: -0.02 }, '党の仲間', 'けじめを求める人']] },
    { id: 'virus', name: '新しい感染症', text: '患者が増え始めました', pick: [['外出をしばらく抑える', 1.5, 1, { dem: -0.22 }, '持病のある人', '店と旅館'], ['病院と薬に集中する', 1.8, 1, { pot: 0.03, dem: 0.12 }, '患者と家族', '将来の納税者'], ['ふだん通りの生活を続ける', 0.2, 0, { dem: 0.24 }, '店と旅館', '持病のある人']] },
    { id: 'sea', name: '近くの海で緊張', text: '外国の船がとどまり、海上保安庁が見張っています', pick: [['海の警備を厚くする', 1.4, 2, { safe: 5, dem: 0.08, pot: 0.03 }, '備えを急ぎたい人', '緊張を心配する人'], ['相手の国と直接話す', 0.1, 0, { dem: 0.14 }, '緊張を心配する人', '備えを急ぎたい人'], ['友好国と協力する', 0.4, 2, { dem: 0.04 }, '友好国', '自国だけで対応したい人']] },
    { id: 'bank', name: '大きな会社が倒れそう', text: '取引先は全国にあります', pick: [['国のお金で支える', 2.0, 1, { dem: 0.22 }, '社員と取引先', '競争する会社'], ['働く人の再就職を支える', 0.9, 0, { pot: 0.04, dem: 0.10 }, '職を失う人', '取引先'], ['国は支援しない', 0, 0, { dem: -0.15, pot: 0.04 }, '競争する会社', '社員と取引先']] },
    { id: 'chip', name: '世界の会社が工場を探している', area: true, text: '誘えば、この県に来るかもしれません', pick: [['補助を出して呼ぶ', 1.8, 0, { local: 6, pot: 0.04, dem: 0.13, build: 'factory' }, 'この地方の人', '将来の納税者'], ['土地と水だけ用意する', 0.4, 1, { local: 3, coin: 'factory' }, 'この地方の人', '近くの農家'], ['国内の会社を優先する', 0.3, 1, { dem: 0.06 }, '国内の会社', 'この地方の人']] },
    { id: 'power', name: '電気が足りない', text: 'この夏をどう乗り切りますか', pick: [['休止中の発電所を動かす', 0.3, 0, { price: -0.25, pot: 0.03, dem: 0.08 }, '工場と店', '発電所の近くの人'], ['電気代を補助する', 1.8, 2, { price: 0.10, dem: 0.20 }, '家計', '将来の納税者'], ['節電をお願いする', 0, 0, { dem: -0.10 }, '国の財政', '工場と店']] },
    { id: 'baby', name: '生まれる子どもが過去最少', text: 'ニュースが大きく報じています', pick: [['出産と保育にまとめて予算を付ける', 2.0, 1, { pot: 0.04, dem: 0.12 }, '若い夫婦', '将来の納税者'], ['会社に働き方を変えてもらう', 0.2, 0, { pot: 0.04, dem: 0.10 }, '働く親', '小さな会社'], ['今ある制度の成果を見る', 0, 1, {}, '国の財政', '若い夫婦']] },
  ];

  // ---- 産業の計画。地方に合う産業を選んで始め、数年後に結果が出る ----
  // cost=年の費用(兆円)、years=年数、gain=うまくいった時に増える経済規模(兆円/年)、w=電力・人材・道路の効きやすさ、law=後押しする法律と妨げる法律
  // steps=段。1つ実ると次の段が開き、need の備えが必要（school/power/road=その地方の建物、law=後押しする法律）
  const KIND = {
    auto: { name: '自動車', steps: ['電動車の工場', '電池の工場', '次世代車の研究拠点'], need: ['power', 'school'], cost: 0.5, years: 3, gain: 3.0, base: 38, w: [0.8, 0.8, 1], law: { plant: 5, hours: 3, carbon: -5, renew: -2, nuke: 3, talks: 3, child: 2 } },
    chip: { name: '半導体', steps: ['組立の工場', '最先端の工場', '設計と研究の拠点'], need: ['power', 'school'], cost: 1.0, years: 4, gain: 7.0, base: 33, w: [1.3, 1.2, 0.6], law: { plant: 6, spy: 4, open: 3, nuke: 4, limit: -1, renew: 2, guard: 2 } },
    food: { name: '農業と食', steps: ['大きな農地と加工場', '輸出の拠点', '食の研究拠点'], need: ['road', 'school'], cost: 0.3, years: 2.5, gain: 1.6, base: 42, w: [0.4, 0.7, 1.2], law: { loose: 5, open: 4, limit: -1, move: 3, family: 3, talks: 4, child: 2 } },
    renew: { name: '新エネルギー', steps: ['風力と太陽光', '送電網と蓄電', '海の風力と次世代の電源'], need: ['power', 'road'], cost: 0.5, years: 3.5, gain: 2.9, base: 37, w: [0.5, 0.7, 0.9], law: { renew: 8, carbon: 6, loose: 2, nuke: -4 } },
    pharma: { name: '医薬', steps: ['薬の工場', '新薬の研究所', '治験と医療の拠点'], need: ['school', 'law'], cost: 0.6, years: 4, gain: 4.2, base: 34, w: [0.5, 1.4, 0.5], law: { free: 4, spy: 3, loose: 3, rest: 2, family: 2 } },
    ship: { name: '造船と素材', steps: ['造船所の近代化', '低炭素の船と鋼', '海洋の研究拠点'], need: ['power', 'school'], cost: 0.45, years: 3, gain: 2.5, base: 38, w: [0.9, 0.7, 1.1], law: { guard: 5, plant: 4, open: 3, limit: -1, hours: 3, carbon: -3 } },
    info: { name: '情報と金融', steps: ['データの拠点', '起業の街', '国際金融の街'], need: ['school', 'law'], cost: 0.5, years: 3, gain: 3.2, base: 36, w: [1.2, 1.3, 0.3], law: { loose: 4, open: 4, limit: 2, equal: 3, spy: 3, name: 1, alias: 1, nuke: 3, child: 2, talks: 1 } },
    mach: { name: '機械と部品', steps: ['部品の工場', '工作機械とロボット', '航空の部品'], need: ['school', 'power'], cost: 0.45, years: 3, gain: 2.6, base: 38, w: [0.8, 0.9, 0.9], law: { plant: 5, hours: 3, open: 3, limit: 4, wage: -3, equal: 2, family: 2, guard: 3, talks: 3, child: 2 } },
  };
  const NEED = { power: 'この県に発電所', school: 'この県に学校', road: 'この県に道路', law: '後押しする法律' };
  const step = (s, a, k) => (nation(s).proj || []).filter(p => p.a === a && p.k === k && p.st === 'win').length; // いくつ実ったか
  function lack(s, a, k) { const z = step(s, a, k), K = KIND[k], q = z ? K.need[z - 1] : null; return !q ? null : (q === 'law' ? Object.keys(K.law).some(i => K.law[i] > 0 && nation(s).laws[i]) : s.built[a].some(b => b.type === q)) ? null : NEED[q]; }
  const LOCAL = Object.values(TABLE).map(x => x.slice(3));
  const FACTOR = { power: '電力', people: '人材', road: '道路と港', law: '法律', past: '前の段階の成功', aid: '産業の予算と基金', money: '金利と物価', stack: '産業や地方の重なり' };
  // 成功率と、その理由。x で「もし〜したら」を試せる（b=予算、law=通す法律、add=この県に建てる物）
  const MATES = {}; PREF.forEach((p, i) => { (MATES[p.block] = MATES[p.block] || []).push(i); });
  function reason(s, a, k, x = {}) {
    const n = nation(s), K = KIND[k], b = x.b || s.gov?.next?.b || n.b, q = (n.proj || []).find(p => p.st === 'run' && p.a === a && p.k === k), left = K.years * 12 - (q?.t || 0);
    const S = c => { const r = level(n, c, b); return Math.log(Math.max(0.3, r + (n.S[c] - r) * Math.exp(-left / CATS[c].tau))); }, has = t => { let m = 0; for (const i of MATES[PREF[a].block]) for (const z of s.built[i]) if (z.type === t) m += i === a ? 1 : 0.3; return m + (x.add === t ? x.n || 1 : 0); }, on = id => (x.law === id ? 1 : n.laws[id] ? n.laws[id].share ?? 1 : 0), city = PREF[a].land > 1.15 ? 0.25 : 0;
    const pt = (v, w) => clamp(v * w * 11, -13, 15), run = (n.proj || []).filter(p => p !== q && p.st === 'run');
    const f = { power: pt(0.65 * Math.min(2, has('power')) + 0.4 * (on('nuke') + on('renew')) - 0.45, K.w[0]), people: pt(0.55 * Math.min(2, has('school')) + 0.3 * Math.min(2, has('house')) + 0.25 * Math.min(2, has('hospital')) + 1.9 * S('edu') + 0.3 * on('free') + 0.15 * on('rest') - 0.4 + city, K.w[1]), road: pt(0.45 * Math.min(2, has('road')) + 0.5 * Math.min(1, has('rail')) + 1.2 * S('infra') - 0.4 + city, K.w[2]),
      past: 7 * step(s, a, k), law: clamp(sum(Object.keys(K.law).map(id => K.law[id] * on(id))), -10, 16), aid: clamp(17 * S('ind') + 10 * Math.log(1 + (n.fund || 0)) + 2 * Math.min(2, has('factory')), -9, 18), money: clamp(-(n.rate - 2.6) * 4 - Math.max(0, n.price - 2.2) * 3, -14, 6), stack: -7 * run.filter(p => p.k === k).length - 5 * run.filter(p => p.a === a).length };
    for (const d of deals(s)) { const y = VISITS[d.id]; f[y.f] += easeOf(f[y.f]); if (y.food && k === 'food') f[y.f] += y.food; }
    return { p: clamp(K.base - 7 + (s.gov?.pillar === 'ind' ? PIL.ind : 0) + sum(Object.values(f)), 8, 92) / 100, f };
  }
  const tax1 = n => taxes(n) / n.gdp * 1.1;                               // 国が1兆円大きくなった時に増える税収
  const slots = s => { const n = nation(s); return clamp(Math.floor(1.6 + 1.5 * (n.b.ind / n.need.ind - 0.67)) + (n.fund > 0.8 ? 1 : 0), 1, 5); }; // 基金がある間は、もう1つ多く進められる
  const mark = s => { s.industry = PREF.map((_, a) => { const l = (s.nation.proj || []).filter(p => p.a === a), q = l[l.length - 1]; return q ? { k: q.k, st: q.st, lv: l.filter(p => p.st === 'win').length } : null; }); }; // 地図に載せる産業のようす
  const running = s => (nation(s).proj || []).filter(p => p.st === 'run');
  function planWhy(s, a, k) { const n = nation(s), v = s.gov, old = (n.proj || []).filter(p => p.a === a && p.k === k), z = old[old.length - 1]; return !v ? '与党になると始められる' : !KIND[k] || !LOCAL[a].includes(k) ? 'この県には合わない' : z?.st === 'run' ? '進めている' : step(s, a, k) > 2 ? '3段階すべて成功した' : lack(s, a, k) ? `次の段階には、${lack(s, a, k)}が必要` : z && z.st !== 'win' && s.m - z.end < 24 ? '立て直しに2年かかる' : running(s).length >= slots(s) ? `同時に進められるのは${slots(s)}つ。産業の予算で増える` : days(s) < visitCost(s) ? `会期があと${days(s)}日。計画の審議に${SIT}日必要` : null; }
  function plan(s, a, k) { const w = planWhy(s, a, k); if (w) return w; const n = nation(s); s.gov.used = (s.gov.used || 0) + visitCost(s); (n.proj = n.proj || []).push({ a, k, t: 0, st: 'run', lv: step(s, a, k), cost: KIND[k].cost * (1 + 0.25 * step(s, a, k)), got: 0, goal: 0, from: s.m, p0: reason(s, a, k).p, f0: reason(s, a, k).f }); n.dem += 0.04; mark(s); s.gov.last = { kind: 'plan', a, k, p: reason(s, a, k).p }; return s.gov.last; }
  const deal = (s, a, k) => { const st = step(s, a, k), K = KIND[k], c = K.cost * (1 + 0.25 * st); return { cost: c * K.years, win: K.gain * tax1(s.nation) * (1 + 0.35 * st), years: K.years }; }; // 費用の合計、成功した時に増える1年の税収（失敗すると費用が戻らない）
  // 成功率を上げる手。手ごとに、打った後の成功率を返す
  function levers(s, a, k) {
    const n = nation(s), now = reason(s, a, k), K = KIND[k], b = { ...(s.gov?.next?.b || n.b) }, up = (c, m) => reason(s, a, k, { b: { ...b, [c]: b[c] * m } }).p, id = Object.keys(K.law).filter(i => K.law[i] > 0 && !n.laws[i] && !(LAW[i].no && n.laws[LAW[i].no])).sort((x, y) => K.law[y] - K.law[x])[0];
    return { p: now.p, list: [['power', 'この県に発電所を建てる', reason(s, a, k, { add: 'power' }).p, 'power'], ['people', 'この県に学校を建てる', reason(s, a, k, { add: 'school' }).p, 'school'], ['road', 'この県に道路を通す', reason(s, a, k, { add: 'road' }).p, 'road'], ['law', id ? `「${LAW[id].name}」を通す` : '使える法律は通した', id ? reason(s, a, k, { law: id }).p : now.p, id || null], ['aid', '産業の予算を2割ふやす', up('ind', 1.2), 'budget'], ['money', '国債を抑え、金利を下げる', now.p, 'budget'], ['stack', '同じ産業、同じ地方に重ねない', now.p, null]].map(([f, how, p, act]) => ({ f, name: FACTOR[f], pt: now.f[f], how, p, act })) };
  }
  // 進めている計画の成功率の平均。予算を動かした時の先行き
  function outlook(s, x) { let l = running(s); if (!l.length) { let best = null; LOCAL.forEach((q, a) => q.forEach(k => { const p = reason(s, a, k).p; if (!best || p > best.p) best = { a, k, p }; })); l = [best]; } return sum(l.map(p => reason(s, p.a, p.k, x).p)) / l.length; }
  function settle(s) { // 計画の年数がたった。結果は、その時の成功率で決まる
    const n = nation(s), out = []; for (const q of running(s)) if (q.t >= KIND[q.k].years * 12) { const { p, f } = reason(s, q.a, q.k), z = rnd(s), K = KIND[q.k], mv = Object.keys(f).map(x => [FACTOR[x], f[x] - (q.f0?.[x] || 0)]).sort((x, y) => Math.abs(y[1]) - Math.abs(x[1])).filter(x => Math.abs(x[1]) >= 1).slice(0, 2); q.st = z < p ? 'win' : z < p + (1 - p) * 0.55 ? 'half' : 'lose'; q.end = s.m; q.p = p; q.goal = K.gain * (1 + 0.35 * (q.lv || 0)) * n.gdp / GDP0 * { win: 1, half: 0.3, lose: 0 }[q.st]; delete q.f0; mood(s, q.a, { win: 5, half: 0, lose: -5 }[q.st]);
      if (q.st === 'win') s.built[q.a].push({ type: q.k === 'renew' ? 'power' : 'factory', since: s.m }); if (q.st === 'win' && s.gov) deed(s, 'plan', `${PREF[q.a].name}の${K.name}`); if (s.gov) pop(s, { win: 3, half: -4, lose: -11 }[q.st]); out.push({ type: 'gov:plan', a: q.a, k: q.k, lv: q.lv, st: q.st, p, p0: q.p0, moved: mv, tax: q.goal * tax1(n) }); }
    if (out.length) mark(s);
    return out;
  }

  // ---- 税収の伸びと、その使い道（毎年12月） ----
  const USE = { life: ['社会保障へ', '暮らしが安定する。来年以降も支出は続く'], tax: ['減税へ', '手取りと消費が増える'], debt: ['国債を減らす', '金利が上がった時の負担が軽くなる'], ind: ['次の産業へ', '計画を増やし、成功率を上げる'] };
  // 使い道の効きやすさ。1がふつう。景気が弱い時は減税、金利が高い時は国債を減らす、育つ前の産業が多い時は次の産業がよく効く
  // 年の途中で約束したお金（修正の合意、首脳会談）は、12月に使える税収の伸びから先に払う。足りない分だけ国債になる
  function payOwed(s) { const v = s.gov, h = harvest(s); h.owe = v.owe || 0; const pay = Math.min(h.owe, h.free); s.nation.once += h.owe - pay; h.free -= pay; h.paid = pay; v.owe = 0; return h; }
  function purse(s) { const v = s.gov, n = JSON.parse(JSON.stringify(nation(s))), k = s.m % 12; n.hist = n.hist || []; for (let i = k; i < 11; i++) month(s, n); const free = harvest({ ...s, nation: n }).free, owe = v?.owe || 0; return { free, owe, left: Math.max(0, free - owe) }; } // このまま12月を迎えた時の見込み
  function useFit(s) { const n = nation(s), won = (n.proj || []).filter(p => p.st === 'win').length; return { life: clamp(1 + 9 * Math.log(n.need.life / n.b.life) + (s.gov && s.vote - s.m < 18 ? 0.3 : 0), 0.4, 2), tax: clamp(1.2 - (n.g - 0.7) * 0.45 - (n.price - 2.2) * 0.4, 0.4, 2), debt: clamp((n.rate - 1.5) / 1.3, 0.4, 2), ind: clamp(1.8 - won * 0.14 - (n.fund || 0) * 0.25, 0.4, 2) }; }
  function harvest(s) { const n = nation(s), m = n.mark || { gdp: n.gdp, sv: n.debt * n.eff / 100, lift: 0 }, up = taxes(n) - taxes({ ...n, gdp: m.gdp }), price = sum(KEYS.map(k => n.b[k] * (grow(n, k) - 1))) + n.misc * n.price * 0.005 - n.b.life * ageing(n) / 100, age = n.b.life * ageing(n) / 100, int = Math.max(0, n.debt * n.eff / 100 - m.sv), lift = (n.lift || 0) - m.lift; n.mark = { gdp: n.gdp, sv: n.debt * n.eff / 100, lift: n.lift || 0 }; return { up, ind: Math.min(Math.max(0, up), lift * tax1(n)), price, age, int, free: Math.max(0, up - price - age), done: null }; }
  const cutBill = s => ({ tax: { ...s.nation.tax, inc: s.nation.tax.inc - 5 } });
  function useWhy(s, how) { const h = s.gov?.spare; return !h || h.done ? '12月に決める' : how === 'tax' && !odds(s, cutBill(s), 'full').pass ? '参議院の賛成が足りない' : null; }
  function use(s, box) { // box={life,tax,debt,ind} 兆円。残りは国債を減らす
    const v = s.gov, h = v?.spare; if (!h || h.done) return '12月に決める'; const x = { life: Math.max(0, box.life || 0), tax: Math.max(0, box.tax || 0), ind: Math.max(0, box.ind || 0) }, all = x.life + x.tax + x.ind; if (all > h.free + 0.01) return '使える分をこえている'; if (x.tax && useWhy(s, 'tax')) return useWhy(s, 'tax');
    x.debt = Math.max(0, h.free - all); h.done = x; v.bonus = x; const e = useFit(s); s.nation.risk -= x.debt * 0.3 * e.debt; pop(s, Math.min(4, x.debt * 1.2 * e.debt)); s.nation.fund = (s.nation.fund || 0) + x.ind; s.nation.dem += 0.5 * x.ind / s.nation.gdp * 100; pop(s, Math.min(4, x.ind * 1.2 * e.ind)); pop(s, Math.min(4, x.life * 1.2 * e.life)); // 工事と雇用がすぐ動き、立地する県の期待も上がる
    v.used = v.used || {}; for (const k in x) v.used[k] = (v.used[k] || 0) + x[k]; v.last = { kind: 'use', ...x }; return v.last;
  }

  // 手ごとの「向く時」と見込み。[言葉, s => z]。z が0以上なら合っていて、見込みは 0.5±0.4 の間でなめらかに動く
  // 線（z=0）と幅は、長く続いた政権（1〜14年目）で実際に出る数の真ん中と広がり。開始直後の値に合わせると、後の年に同じ答えばかりになる
  const triadOf = (cost, ap, x) => ({ pop: ap >= 2 ? 'up' : ap < 0 ? 'dn' : 'mid', ...(x.uni === undefined ? { grow: (x.pot || 0) * 1.5 + (x.dem || 0) >= 0.12 ? 'up' : (x.dem || 0) <= -0.10 ? 'dn' : 'mid', debt: cost >= 1.2 ? 'dn' : cost <= 0.2 ? 'up' : 'mid' } : { uni: x.uni > 0 ? 'up' : x.uni < -2 ? 'dn' : 'mid', tru: x.tru > 0 ? 'up' : x.tru < 0 ? 'dn' : 'mid' }) });
  const Z = { // 国の数を、線からの遠さに直す
    free: s => (purse(s).left - 2.2) / 1.8, loc: s => (nation(s).b.loc / nation(s).need.loc - 0.93) / 0.08, life: s => (nation(s).b.life / nation(s).need.life - 1.04) / 0.06,
    ind: s => (nation(s).S.ind - 1.06) / 0.13, edu: s => (nation(s).S.edu - 1.13) / 0.09, infra: s => (nation(s).S.infra - 1.06) / 0.07, def: s => (nation(s).S.def - 0.97) * 8 + (nation(s).safe || 0) * 0.4 - 0.4,
    price: s => (nation(s).price - 2.3) / 0.35, light: s => (152 - nation(s).debt / nation(s).gdp * 100) / 11, grow: s => (nation(s).g - 1.65) / 0.7,
    pop: s => ((s.gov?.approve ?? 45) - 43) / 8, trust: s => (s.trust - 0.54) / 0.08, unity: s => (s.unity - 73) / 4, laws: (s, ...a) => a.filter(k => nation(s).laws[k]).length,
    rel: (s, i, c, w) => ((s.world?.rel?.[i] ?? [50, 55, 60, 45][i]) - c) / w, tense: s => ((s.world?.tense ?? 30) - 31) / 8, fuel: s => ((s.world?.fuel ?? 0) - 0.1) / 0.4,
    bare: s => { const n = nation(s), on = id => (n.laws[id] ? n.laws[id].share ?? 1 : 0); return -clamp(((n.S.def || 1) - 1) * 1.5 + clamp((n.safe || 0) * 0.08, 0, 0.4) + 0.15 * on('guard') - 0.12 * on('talks'), -0.6, 1) / 0.2; },
  }, both2 = (a, b) => (a + b) / 1.4;
  const READY = {
    quake: [['12月に使えるお金がある', Z.free], ['防衛の予算と部隊がある', Z.def], ['地方の予算が多い', Z.loc]],
    yen: [['産業の予算が多い', Z.ind], ['物価が高く、国の借金が少ない', s => both2(Z.price(s), Z.light(s))], ['社会保障の予算が少ない', s => -Z.life(s)]],
    scandal: [['内閣の支持が低い', s => -Z.pop(s)], ['信頼が高いか、政治とお金の法律', s => Z.trust(s) + 0.7 * Z.laws(s, 'money')], ['支持が高く、党がまとまっている', s => both2(Z.pop(s), Z.unity(s))]],
    virus: [['地方の予算が多い', Z.loc], ['社会保障の予算が多い', Z.life], ['地方の予算が多く、景気が弱い', s => both2(Z.loc(s), -Z.grow(s))]],
    sea: [['緊張が高く、備えが足りない', s => both2(Z.tense(s), Z.bare(s))], ['メリダスとの関係が良くなっている', s => Z.rel(s, 3, 50, 5)], ['ほかの国との関係が良い', s => (Z.rel(s, 0, 52.5, 1) + Z.rel(s, 1, 51.5, 1) + Z.rel(s, 2, 62, 1)) / 3 / 2.5]],
    bank: [['景気が弱い', s => -Z.grow(s)], ['教育の予算が多い', Z.edu], ['景気が良く、国の借金が多い', s => both2(Z.grow(s), -Z.light(s))]],
    chip: [['産業と教育の予算が多い', s => both2(Z.ind(s), Z.edu(s))], ['道路と港の予算が多い', Z.infra], ['産業の計画が2つ成功している', s => ((nation(s).proj || []).filter(p => p.st === 'win').length - 1.2) / 1.2]],
    power: [['原発の法律があるか、燃料が高い', s => Z.laws(s, 'nuke') * 1.1 - 0.4 + Z.fuel(s)], ['物価が高い', Z.price], ['新エネの法律があるか、燃料が安い', s => Z.laws(s, 'renew') * 1.1 - 0.4 - Z.fuel(s)]],
    baby: [['12月に使えるお金がある', Z.free], ['働き方か賃金の法律がある', s => (Z.laws(s, 'rest', 'equal', 'wage') - 0.6) / 0.9], ['子どもの法律が2つある', s => (Z.laws(s, 'child', 'free', 'family') - 1.2) / 0.7]],
  };
  function ready(s, i) { const c = s.gov.crisis, d = CRISES.find(x => x.id === c.id), [hint, f] = READY[c.id][i], z = f(s), p = 0.5 + 0.4 * Math.tanh(z), [, cost, ap, x] = d.pick[i]; return { p, hint, fit: z >= 0, triad: triadOf(cost, ap, x), why: [[hint, p - 0.5]] }; }

  // ---- 年を追うごとの重さ（最初の2年は変わらない）。大きさは仮の数 ----
  const HARD = { age: 0.13, ageMax: 2, rate: 0.12, rateMax: 2, bore: 2.25, boreMax: 70, ripe: 60, fade: 0.016, low: 0.25 };
  const later = n => Math.max(0, n.age - (n.hold || 0) - 24) / 12;         // 3年目から数えた年。はじめて政権を取るまでの年（hold）は数えない
  // 相手の政権の予算。新しい国債が経済規模の6%をこえたら支出の伸びをおさえ、足りなければ増税もする。余裕があれば少し足す
  function steward(n) {
    let gap = books(n).bond - n.gdp * 0.057; if (gap < 0) { const x = Math.min(0.5, -gap); n.b.life += x * 0.6; n.b.ind += x * 0.4; return; }
    const cut = Math.min(gap, n.gdp * 0.012), room = KEYS.map(c => Math.max(0, n.b[c] - n.need[c] * 0.93)), all = sum(room), x = Math.min(cut, all); if (all > 0) KEYS.forEach((c, i) => { n.b[c] -= x * room[i] / all; });
    gap = books(n).bond - n.gdp * 0.062; if (gap > 0) retax(n, { ...n.tax, corp: Math.min(30, n.tax.corp + 1), inc: Math.min(12, n.tax.inc + 2) });
  }
  const ageing = n => AGE + Math.min(HARD.ageMax, later(n) * HARD.age);    // 社会保障の自然増（年%）。高齢の人の割合とともに少しずつ速くなる
  const world = n => Math.min(HARD.rateMax, later(n) * HARD.rate);         // 世界の金利が少しずつ上がる
  // 成功した産業は、育ち切って5年たつと海外との競争で細る。同じ県で次の段が実ると止まり、産業の基金がある間は遅くなる
  const fading = (n, p) => p.st === 'win' && p.got >= p.goal && (p.old || 0) > HARD.ripe && (p.lost || 0) < p.goal * (1 - HARD.low) && !n.proj.some(q => q.a === p.a && q.k === p.k && (q.lv || 0) > (p.lv || 0) && q.st === 'win');

  // ---- 国の姿 ----
  function nation(s) {
    if (s.nation) return s.nation; const b = {}, S = {}; for (const k of KEYS) { b[k] = CATS[k].b; if (CATS[k].w) S[k] = 1; }
    return s.nation = { gdp: GDP0, debt: DEBT0, eff: 1.39, rate: 2.6, price: 2.2, g: 0.7, jobless: 2.5, tax: { cons: 10, inc: 0, corp: 23 }, b, need: { ...b }, ref: { life: b.life, loc: b.loc }, S, law: 0, once: 0, dem: 0, pot: 0, sup: 0, shock: 0, risk: 0, safe: 0, pain: 0, laws: {}, proj: [], cut: 0, misc: MISC, lift: 0, fx: [], hist: [], wish: 0.7, age: 0 };
  }
  // 人口が減るので放っておくと少しずつ下がる。投資は続けるほど伸びしろが小さくなる
  // 法律の、時期で変わる効き。from〜to の月の間だけ dem 景気, price 物価, home 暮らし（兆円）, job 失業 に足す
  const tideOf = (n, k) => sum((n.tide || []).filter(t => n.age >= t.a && n.age < t.b).map(t => t[k] || 0));
  const potential = n => { const x = n.pot + sum(Object.keys(n.S).map(k => CATS[k].w * Math.log(Math.max(0.3, n.S[k])))) - (n.tax.corp - 23) * 0.022; return 0.6 - n.age * 0.0025 + (x > 0 ? 2.1 * (1 - Math.exp(-x / 1.9)) : x); };
  const taxes = (n, t = n.tax) => (2.63 * t.cons + 32 * (1 + t.inc / 100) + 29 * t.corp / 23 + 12.5) * Math.pow(n.gdp / GDP0, 1.1) - (n.cut || 0); // 12.5=相続税など
  const aid = n => (n.fund || 0) / 3 + sum((n.proj || []).filter(p => p.st === 'run').map(p => p.cost)); // 産業の計画と、3年で使う基金
  const service = n => n.debt * (PAYBACK + n.eff / 100);                // 国債費（返す分＋利払い）
  function books(n, p = n) { const tax = taxes(n, p.tax || n.tax), sv = service(n), total = sum(Object.values(p.b)) + sv + n.misc + n.law + aid(n); return { misc: n.misc, plan: aid(n), tax, other: OTHER, service: sv, interest: n.debt * n.eff / 100, back: n.debt * PAYBACK, law: n.law, total, bond: total - tax - OTHER }; }
  function market(n, bond) { const d = n.debt / n.gdp * 100, x = bond / n.gdp * 100; return 1.7 + 0.4 * n.price + clamp(n.g - 1, -1, 2) * 0.12 + Math.max(-10, d - 166) * 0.022 + Math.max(0, x - 5.9) * 0.45 + Math.max(0, x - 6.9) * 0.7 + n.risk + world(n); } // 発行が経済規模の5.9%、6.9%をこえるごとに、買い手が高い金利を求める
  // 同じ分野を続けて増やすと、効きが落ちる（使い切れず、工事や人の値段が上がる）
  const level = (n, c, b = n.b) => { const x = b[c] / n.need[c]; return x > 1 ? 1 + (x - 1) / (1 + 0.35 * Math.max(0, (n.run?.[c] || 0) - 1)) : x; };
  function month(s, n) { // 国が1か月動く
    const k = books(n); for (const c in n.S) n.S[c] += (level(n, c) - n.S[c]) / CATS[c].tau;
    for (const f of n.fx) if (f.at-- <= 0) { n.pot += f.pot || 0; n.sup += f.price || 0; f.done = 1; } n.fx = n.fx.filter(f => !f.done); n.pot *= 0.9972; n.age++;
    let rise = 0; for (const p of n.proj || []) if (p.st === 'run') p.t++; else if (p.got < p.goal) { const d = Math.min(p.goal - p.got, p.goal / 48); p.got += d; rise += d; } else if (p.st === 'win') { p.old = (p.old || 0) + 1; if (fading(n, p)) { const d = p.goal * HARD.fade / (1 + 2 * (n.fund || 0)); p.lost = (p.lost || 0) + d; rise -= d; } } n.lift = (n.lift || 0) + rise; n.rise = rise / n.gdp * 1200; // 成功した産業は4年かけて大きくなる
    n.g = clamp(potential(n) + n.dem + tideOf(n, 'dem') - Math.max(0, n.rate - 3) * 0.3 + rise / n.gdp * 1200, -5, 6);
    const want = 2.0 + Math.max(-1.2, n.dem * 0.9) + Math.max(0, k.bond / n.gdp * 100 - 6.3) * 0.45 + n.shock + n.sup + tideOf(n, 'price'); n.price += (clamp(want, -1, 9) - n.price) * 0.09;
    n.rate += (clamp(market(n, k.bond), 0.3, 12) - n.rate) * 0.12; n.eff += (n.rate - n.eff) / 90; n.jobless += (clamp(2.6 - (n.g - 0.7) * 0.45 + tideOf(n, 'job'), 1.8, 7) - n.jobless) * 0.08; // 利払いは借りかえた分からだけ増える
    n.gdp *= 1 + (n.g + n.price * 0.95) / 1200; n.debt += (k.bond - k.back + n.once * 12) / 12; n.once = 0;
    for (const c in n.ref) n.ref[c] += ((c === 'life' ? home(n) : n.b[c]) - n.ref[c]) / 16; n.dem *= 0.94; n.shock *= 0.93; n.risk *= 0.97; n.pain *= 0.96; n.fund = (n.fund || 0) * 0.972; n.thin = (n.thin || 0) * 0.93; n.wish += (n.g - n.wish) / 40; // 伸びにも慣れる
    return k;
  }
  const index = (n, k) => 1 + (n.price + (k === 'life' ? ageing(n) : 0)) / 100; // 物価と高齢化で、同じことをするにも年々お金が必要
  const grow = (n, k) => (k === 'life' ? index(n, k) : 1 + n.price * 0.5 / 100); // 暮らしは制度でふえる。ほかは物価の半分だけで、足さないと実質は細る
  function spend(n, b) { const inv = b.edu + b.infra + b.ind - n.b.edu - n.b.infra - n.b.ind, now = b.life + b.loc - n.b.life - n.b.loc; n.thin = clamp((n.thin || 0) + (inv - now) * 1.3, 0, 9); for (const k of KEYS) { n.dem += CATS[k].dem * (b[k] - n.b[k]) / n.gdp * 100; n.b[k] = b[k]; } }
  function retax(n, t) { const d = taxes(n, t) - taxes(n); n.dem -= 0.45 * d / n.gdp * 100; n.pain += d * 0.9; n.tax = { ...t }; }
  function relief(n, x) { n.cut = (n.cut || 0) + x; const e = clamp(1.2 - (n.g - 0.7) * 0.45 - (n.price - 2.2) * 0.4, 0.4, 2); n.dem += 0.6 * e * x / n.gdp * 100; n.pain -= x * (2 + 1.2 * e); n.pot += 0.07 * x; } // 減税。景気が弱い時ほど効く
  function yearly(n) { n.misc *= 1 + n.price * 0.5 / 100; n.run = n.run || {}; for (const k in n.S) n.run[k] = n.b[k] > n.need[k] * 1.15 ? (n.run[k] || 0) + 1 : Math.max(0, (n.run[k] || 0) - 2); for (const k of KEYS) { const i = index(n, k); n.need[k] *= i; n.b[k] *= grow(n, k); if (n.ref[k]) n.ref[k] *= i; } }

  // ---- 予算。12月から1月に組み、4月に始まる。就任した時は1回だけ補正予算を組める ----
  const draft = s => { const b = { ...nation(s).b }, q = s.gov?.bonus; if (q) b.life += q.life; return { b }; }; // 税収の使い道で決めた分を足しておく
  const TYPES = { keep: ['いまのまま', '大きくは変えない'], grow: ['先に投資', '教育・土木・産業へ'], give: ['給付を広げる', '暮らしと地方へ'], save: ['支出を見直す', '国債を抑える'] };
  function preset(s, how) { const p = draft(s), n = s.nation, m = { keep: {}, grow: { edu: 1.35, infra: 1.25, ind: 1.25 }, give: { life: 1.07, loc: 1.08 }, save: { life: 0.98, loc: 0.96, infra: 0.88, ind: 0.88, def: 0.94 } }[how]; for (const k in m) p.b[k] = clamp(p.b[k] * m[k], n.need[k] * 0.5, n.need[k] * 2.6); return p; }
  function look(s, p, years = 5) { // 組んだ予算でこのまま行くとどうなるか（事件は数えない）。p.tax があれば税率も
    const n = JSON.parse(JSON.stringify(nation(s))), now = books(n, p), out = [[n.gdp, n.debt]]; n.hist = []; const hope = (n.proj || []).map(q => { const c = q.st === 'run' ? reason(s, q.a, q.k, { b: p.b }).p : 0; return c + (1 - c) * 0.165; }); spend(n, p.b); if (p.tax) retax(n, p.tax); if (s.gov?.bonus?.tax) relief(n, s.gov.bonus.tax); let g = 0, r = 0, feel = 0; for (let i = 0; i < years * 12; i++) { if (i && i % 12 === 0) yearly(n); month(s, n); (n.proj || []).forEach((q, j) => { if (q.st === 'run' && q.t >= KIND[q.k].years * 12) { q.st = 'win'; q.goal = KIND[q.k].gain * (1 + 0.35 * (q.lv || 0)) * hope[j]; } }); if (i === 8 && s.gov) feel = aim({ gov: s.gov, nation: n }); if (i >= years * 12 - 12) { g += (n.g + n.price * 0.95) / 12; r += n.eff / 12; } if (i % 12 === 11) out.push([n.gdp, n.debt]); }
    return { ...now, feel, line: out, grow: g, cost: r, real: n.g, price: n.price, gdp: n.gdp, debt: n.debt, builds: rights(s, p) };
  }
  function rights(s, p) { // 建てられる数。配分が違えば違う物が建つ
    const n = nation(s), x = k => p.b[k] / n.need[k] + 0.001; return { infra: clamp(Math.floor(x('infra') * 2.2), 0, 5), edu: clamp(Math.floor(x('edu') * 1.5), 0, 4), ind: clamp(Math.floor(x('ind') * 1.6), 0, 4), life: x('life') >= 0.97 ? 1 : 0, def: clamp(Math.floor((x('def') - 1) * 5), 0, 2) };
  }
  const budgetOpen = s => !!s.gov && s.gov.due !== null;
  // 1年に出せる国債の上限。もう10%をこえている国でも、いまの予算より6%減らせば組める（組めずに行き詰まることはない）
  function bondLimit(s) { const n = nation(s), top = n.gdp * 0.1, now = books(n, draft(s)).bond * 0.94; return { max: Math.max(top, now), top, over: now > top }; }
  function budget(s, p) {
    const v = s.gov, n = nation(s); if (!v) return '与党になると組める'; if (v.due === null) return '予算を組むのは12月から1月'; for (const k of KEYS) if (!(p.b[k] >= n.need[k] * 0.35)) return `${CATS[k].name}を減らしすぎ`;
    const k = books(n, p); { const L = bondLimit(s); if (k.bond > L.max) return `国債の買い手がつかない。1年に出せるのは${L.max.toFixed(1)}兆円まで（${L.over ? 'いまの予算より減らす' : '経済規模の10%'}）。あと${(Math.ceil((k.bond - L.max) * 10) / 10).toFixed(1)}兆円、支出を減らすか税収を増やす`; } const b = { ...p.b }; let help = null;
    if (hold(s) < MAJ) { help = near(s); if (help === null) return '賛成する党がない'; b[STANCE[help].want] += 1.2; pop(s, -1); }             // 少数与党は、近い党の求めをのむ
    const move = KEYS.map(c => [b[c] - n.b[c], c]).sort((x, y) => y[0] - x[0]), up = move[0][0] > 0.15 ? CATS[move[0][1]].glad : null, dn = move[5][0] < -0.15 ? CATS[move[5][1]].sad : k.bond > 1 ? '将来、国債を返す人' : '増額を期待していた人'; // 喜ぶ人と困る人
    v.next = { b, cut: v.bonus?.tax || 0 }; v.bonus = null; if (v.spare && !v.spare.done) v.spare.done = {}; v.rights = rights(s, v.next); v.due = null; const wait = upHold(s) <= UP / 2, first = v.first, late = v.late || 0; v.late = 0; v.startAt = first ? s.m : s.m - s.m % 12 + (s.m % 12 > 8 ? 15 : 3) + late;
    if (first) { v.first = false; start(s); } else v.next.wait = wait; v.last = { kind: 'budget', help, wait, first, late, glad: up || 'いま支援を受けている人', sad: dn, ...books(n, { b }) }; return v.last;
  }
  function start(s) { const v = s.gov, n = s.nation; if (!v.next) return; spend(n, v.next.b); if (v.next.cut) relief(n, v.next.cut); v.next = null; for (const k in v.rights) v.stock[k] = (v.stock[k] || 0) + v.rights[k]; v.rights = null; if (v.workNext === undefined || v.workNext === null) v.workNext = firstWork(Math.max(v.since ?? 0, s.m - 4)); if (v.workNext >= s.m && v.workNext - s.m <= 7) v.placeBy = v.workNext + 4; else quietPlace(s, 0.64); }

  // ---- 建てる場所を選ぶ ----
  const firstWork = m => { const a = m + 4; return a + (7 - a % 12 + 12) % 12; }; // 与党になって4か月以降の最初の8月
  const stock = s => s.gov?.big?.length || 0; // 場所を決めていない大きな事業の数
  function worth(s, type, a) { const same = s.built[a].filter(b => b.type === type).length, all = sum(s.built.map(x => x.length)), fit = WANT[a].includes(type) ? 1.7 : 1, d = Math.pow(0.55, same), b = BUILD[type]; return { fit: fit > 1, same, g: b.g * fit * d / (1 + all * 0.03) * (0.75 + PREF[a].n / 25), mood: b.mood * (b.mood > 0 ? fit * d : 1) }; }
  function put(s, type, a, k = 1) { const n = nation(s), w = worth(s, type, a), b = BUILD[type]; s.built[a].push({ type, since: s.m }); n.fx.push({ at: b.lag, pot: w.g * k, price: b.g ? (b.price || 0) * w.g / b.g : 0 }); if (b.safe) n.safe += b.safe; mood(s, a, w.mood * k); return w; }
  function quietPlace(s, k) { const v = s.gov; for (const f in v.stock) while (v.stock[f] > 0) { v.stock[f]--; let best = null; for (const ty in BUILD) if (BUILD[ty].from === f) for (let a = 0; a < LAND; a++) { const w = worth(s, ty, a), q = w.g * 40 + w.mood * 0.25 + rnd(s) * 0.6; if (!best || q > best[0]) best = [q, ty, a]; } put(s, best[1], best[2], k); } } // 小さな建物は、各省が効く所へ置く
  function autoPlace(s) { if (!stock(s)) return '建てるものがない'; while (stock(s)) choose(s, 0, 1); s.gov.last = { kind: 'auto' }; return s.gov.last; }
  // 大きな事業。3年に1度、8月（概算要求の季節）に1件だけ、性格の違う3県から場所を選ぶ。残りの小さな建物は各省が置く
  const WORK = { road: '高速道路と港', rail: '新しい鉄道', house: '駅前の住まい', school: '大学と研究所', hospital: '地域の中核病院', factory: '大きな工業団地', power: '大きな発電所', base: '防災と自衛隊の拠点' };
  const ROLE = { grow: '産業をのばす', crowd: '経済成長', home: '暮らしを支える' }, UNIT = 6; // 大きな事業1件は、3年分をまとめた大きさ
  function upAt(s, type, a) { const run = running(s).filter(p => p.a === a).map(p => p.k); let up = 0, k = null; for (const x of run.length ? run : LOCAL[a]) { const d = reason(s, a, x, { add: type, n: 2 }).p - reason(s, a, x).p; if (d > up) { up = d; k = x; } } return { up, k, run: run.length > 0 }; }
  function works(s) { // 3年に1度・1件だけ。分野は前回と替え、場所はこの数回に候補になった県をはずす
    const v = s.gov, big = [], f0 = ['infra', 'edu', 'ind', 'life'].filter(f => (v.stock[f] || 0) > 0), all = f0.length ? f0 : (v.stock.def || 0) > 0 ? ['def'] : ['infra'];
    const f = all.map(k => [(v.stock[k] || 0) * 0.25 + rnd(s) - (v.workAt?.[k] === true ? 1.2 : 0), k]).sort((a, b) => b[0] - a[0])[0][1]; v.workAt = { [f]: true }; v.type = v.type || {};
    const l = Object.keys(BUILD).filter(x => BUILD[x].from === f), type = l[((v.type[f] ?? Math.floor(rnd(s) * l.length) - 1) + 1) % l.length]; v.type[f] = l.indexOf(type); v.stock[f] = Math.max(0, (v.stock[f] || 0) - UNIT); const used = [], opts = [], hid = (v.shown || []).flat();
    const best = (role, val) => {
      const lead = role !== 'grow' && opts[0] ? opts[0].up : 99; // ほかの役の県は、産業の役より産業がのびない所から
      let b = null; for (let a = 0; a < LAND; a++) { if (used.includes(a) || (lead < 99 && Math.round(upAt(s, type, a).up * 100) > lead) || (hid.includes(a) && !(role === 'grow' && upAt(s, type, a).run))) continue; const x = val(a); if (!b || x > b[0]) b = [x, a]; }
      if (!b) for (let a = 0; a < LAND; a++) { if (used.includes(a)) continue; const x = val(a); if (!b || x > b[0]) b = [x, a]; }
      used.push(b[1]); const a = b[1], w = worth(s, type, a), g = upAt(s, type, a);
      const baseMul = role === 'crowd' ? 1.55 : role === 'grow' ? 1.55 : 1.05;
      const pot = Math.max(0.05, w.g * baseMul) + (role === 'grow' ? (g.run ? 0.08 : 0.025 * (g.up * 10)) : 0);
      const moodVal = role === 'home' ? Math.max(7, Math.round(w.mood * 1.6)) : Math.max(3, Math.round(w.mood * 1.0));
      const upVal = Math.max(0, Math.round(g.up * 100));
      opts.push({ a, role, up: upVal, k: g.k, run: g.run, pot, gdp: pot / 100 * nation(s).gdp, mood: moodVal });
    };
    best('grow', a => { const g = upAt(s, type, a); return g.up * (g.run ? 3 : 1) + rnd(s) * 0.02; });
    best('crowd', a => worth(s, type, a).g * PREF[a].n);
    best('home', a => -s.areaMood[a] - PREF[a].n * 0.12 + rnd(s) * 1.5);
    { const [g, c, h] = opts, G = nation(s).gdp / 100; for (const o of [g, h]) if (o.pot > c.pot * 0.8) o.pot = c.pot * 0.8; for (const o of opts) o.gdp = o.pot * G; h.mood = Math.max(h.mood, g.mood + 2, c.mood + 2); } // 役の名前どおり、「経済成長」は経済規模、「暮らし」は県の支持がいちばん
    big.push({ type, from: f, opts }); v.shown = [...(v.shown || []), used].slice(-4);
    v.big = big; quietPlace(s, 0.64);
  }
  function choose(s, i, j) {
    const v = s.gov, q = v?.big?.[i], o = q?.opts[j]; if (!o) return '選べる事業がない';
    const b = BUILD[q.type], n = nation(s), pot = o.pot ?? Math.max(0.05, worth(s, q.type, o.a).g * 1.6), dem = o.role === 'crowd' ? 0.09 : o.role === 'grow' ? 0.07 : 0.05;
    for (let c = 0; c < 2; c++) s.built[o.a].push({ type: q.type, since: s.m });
    n.fx.push({ at: b.lag, pot, price: b.g ? (b.price || 0) * pot / b.g : 0 }); n.dem += dem;
    if (b.safe) n.safe += b.safe;
    const boost = o.role === 'home' ? clamp(1.05 + (-s.areaMood[o.a]) * 0.16, 0.5, 1.8) : o.role === 'crowd' ? clamp(0.45 + o.gdp * 0.25, 0.4, 1.5) : clamp(0.65 + o.up * 0.043 + (o.run ? 0.18 : 0), 0.3, 1.5);
    pop(s, boost);
    mood(s, o.a, o.mood);
    for (const m of MATES[PREF[o.a].block] || []) if (m !== o.a) mood(s, m, o.role === 'home' ? 3.5 : 1.5);
    v.builds = v.builds || []; v.builds.push({ type: q.type, a: o.a, at: s.m + b.lag });
    v.big.splice(i, 1); v.last = { kind: 'work', type: q.type, area: o.a, role: o.role, up: o.up, gdp: o.gdp, mood: o.mood }; return v.last;
  }
  const mood = (s, a, d) => { PREF.forEach((p, i) => { if (p.block === PREF[a].block) s.areaMood[i] = clamp(s.areaMood[i] + d * (i === a ? 1.2 : 0.6), -12, 12); }); };

  // ---- 国会 ----
  const inTime = s => [0, 1, 2, 3, 9].includes(s.m % 12); // 参議院の60日を待っても、同じ国会の中で衆議院がもう一度決められるか
  const session = s => { const k = s.m % 12; return k <= 5 ? '通常国会' : k >= 9 ? '臨時国会' : null; };
  const sync = s => { s.partner = (s.gov?.ally || []).map(a => a.k); };
  const hold = s => s.seats + sum((s.gov?.ally || []).map(x => s.riv[x.k].seats)), upHold = s => s.upper.me + sum((s.gov?.ally || []).map(x => s.upper.riv[x.k]));
  // 税率を変える法案。上げ下げの向きで賛成する党が変わる
  function bill(s, id) { if (typeof id === 'string') { const l = LAW[id], k = s.gov?.taught?.[id], z = Math.min(12, (s.pilots?.done[id]?.length || 0) * 1.2); const f = id === 'same' && s.nation?.laws.kenF; return k || f || z ? { ...l, pub: Math.min(80, Math.round(l.pub + (k || 0) * 5 + (f ? 5 : 0) + z)), con: f ? '続いてきた結婚の形を大切にしたい声が残る' : l.con, heat: f ? 1 : l.heat, wide: (l.wide || 0) + (f ? 0.25 : 0) } : l; } if (id.fix) { const l = LAW[id.fix]; return { ...l, heat: 1, wide: 0.35 }; } if (id.end) { const l = LAW[id.end]; return { ...l, e: -l.e, s: -l.s, wide: 0.1 }; } const n = nation(s), d = taxes(n, id.tax) - taxes(n), t = id.tax, x = Object.keys(TAX).filter(k => t[k] !== n.tax[k]), up = d > 0, big = x.sort((a, b) => Math.abs(t[b] - n.tax[b]) - Math.abs(t[a] - n.tax[a]))[0] || 'cons'; return { id: 'tax', name: `${x.map(k => TAX[k].name).join('と') || '税率'}を${up ? '上げる' : '下げる'}`, tax: t, delta: d, e: (up ? 0.75 : -0.75) * (big === 'cons' ? -0.2 : 1) , s: 0, pub: clamp(up ? 44 - d * 1.4 : 60, 18, 62), heat: Math.abs(d) > 6 ? 3 : 2, cost: 0, fx: {}, glad: up ? TAX[big].up : TAX[big].down, sad: up ? TAX[big].down : TAX[big].up }; }
  // 修正の相手。党ごとに求める物（1回だけの支出、兆円）と見返りが違う。数は仮
  const TRADE = [{ cat: 'def', add: 0.4, give: '与党内の反対がおさまる' }, { cat: 'ind', add: 0.4, give: '審議が15日短い' }, { cat: 'life', add: 0.4, give: '世論の評価が上がる' }];
  const isTalk = way => String(way).startsWith('talk'), wayBase = way => (isTalk(way) ? 'talk' : way), mateOf = way => (/^talk[0-2]$/.test(way) ? +way[4] : null);
  const taste = (k, l) => l.e * STANCE[k].e + l.s * STANCE[k].s;                 // 相手の考え方との近さ
  const cutOf = (k, l) => Math.round(clamp(0.38 - taste(k, l) * 0.32, 0.1, 0.6) * 10) / 10; // 修正で減る中身。考え方の遠い党ほど多く削る
  const shareOf = (l, way) => (mateOf(way) === null ? (way === 'talk' ? 0.75 : 1) : 1 - cutOf(mateOf(way), l));
  // 相手を決めずに「修正で合意」とだけ言われた時は、いちばん見込みの高い党を選ぶ
  const settleWay = (s, id, way) => (way !== 'talk' ? way : [0, 1, 2].map(k => ['talk' + k, odds(s, id, 'talk' + k).pr - cutOf(k, bill(s, id)) * 0.3]).sort((a, b) => b[1] - a[1])[0][0]);
  const asked = (s, k) => s.gov?.asked?.[k] || 0;                              // 同じ年に同じ党へ何度も頼むと、話がまとまりにくい
  function lean(s, k, l, way) { const q = STANCE[k], a = (s.gov?.ally || []).find(x => x.k === k); if (a?.ban === l.id) return -1; return l.e * q.e + l.s * q.s + (l.wide || 0) + (mateOf(way) === k ? 0.5 - (l.heat - 1) * 0.1 - asked(s, k) * 0.3 : 0) + (a ? 0.6 : -0.5) + (s.gov.approve - 45) / 150 - (way === 'rush' && !a ? 0.35 : 0); }
  const near = s => { let b = null, t = 1e9; for (let k = 0; k < 3; k++) if (hold(s) + s.riv[k].seats >= MAJ && s.riv[k].seats < t) { t = s.riv[k].seats; b = k; } return b; };
  // 採決の読み。迷う党と、与党の中の反対が残る。pr=可決の見込み。roll を渡すと実際の採決になる
  function odds(s, id, way = 'full', roll = null) {
    way = settleWay(s, id, way); const l = bill(s, id), m = [0, 1, 2].map(k => (lean(s, k, l, way) - 0.12) / 0.2), py = m.map(x => 0.02 + 0.93 / (1 + Math.exp(-x))), sway = m.map(x => Math.abs(x) < 2.6), mean = mateOf(way) === 0 ? 0 : Math.round(s.seats * ((l.heat - 1) * 0.007 + (way === 'rush' ? 0.014 : 0) + (s.gov.approve < 38 ? 0.015 : 0)) * (1 - 5 * R.craft(s, 'pol')));
    const need = l.ken ? 310 : MAJ, upNeed = l.ken ? 166 : UP / 2 + 1, tally = (yes, reb) => { const low = s.seats - reb + sum(yes.map((y, k) => (y ? s.riv[k].seats : 0))), up = s.upper.me - Math.round(reb / 2) + sum(yes.map((y, k) => (y ? s.upper.riv[k] : 0))), lowOk = low >= need, upOk = up >= upNeed, two = lowOk && !upOk && !l.ken && low >= 310, again = two && inTime(s); return { yes, reb, low, up, lowOk, upOk, again, late: two && !again, pass: lowOk && (upOk || again) }; };
    let pr = 0; for (let c = 0; c < 8; c++) { const y = [0, 1, 2].map(k => !!(c >> k & 1)), w = y.reduce((q, on, k) => q * (on ? py[k] : 1 - py[k]), 1); pr += w * (tally(y, 0).pass + 2 * tally(y, mean).pass + tally(y, mean * 2).pass) / 4; }
    return { ...(roll ? tally(py.map(p => rnd(s) < p), Math.round(mean * (rnd(s) + rnd(s)))) : tally(m.map(x => x > 0), mean)), sway, need, upNeed, pr };
  }
  // ---- 党のお金の使い道。国の予算とは別の財布 ----
  const teachCost = (s, id) => Math.round(20000 * Math.pow(1.9, (s.gov?.taught?.[id] || 0) + (s.gov?.ads || 0) * 0.35) / 1000) * 1000;
  function teach(s, id) { const v = s.gov; if (!v) return '与党になると使える'; const n = v.taught = v.taught || {}, c = teachCost(s, id); if ((n[id] || 0) >= 3) return 'これ以上は広がらない'; if (s.cash < c) return '党の資金が足りない'; s.cash -= c; n[id] = (n[id] || 0) + 1; v.ads = (v.ads || 0) + 1; return { kind: 'teach', id, cost: c }; }
  const backCost = s => Math.round(40000 * Math.pow(1.7, s.gov?.backed || 0) / 1000) * 1000;
  function back(s) { const v = s.gov; if (!v) return '与党になると使える'; if (s.m - (v.backAt ?? -9) < 4) return `次は${4 - s.m + v.backAt}か月後`; const c = backCost(s); if (s.cash < c) return '党の資金が足りない'; s.cash -= c; v.backed = (v.backed || 0) + 1; v.backAt = s.m; for (const x of branches(s)) x.m *= 1.07; s.aware = clamp(s.aware + 0.03, 0, 1); return { kind: 'back', cost: c }; }
  // 会期の日数。通常国会は150日、臨時国会は60日ほど。法案はこの日数を分け合い、日がたっても減る
  const WAYS = { full: { name: '審議を重ねる', days: 60 }, talk: { name: '修正で合意', days: 75 }, rush: { name: '急いで採決', days: 15 } }, KEN = 30; // 憲法は憲法審査会で別に話し合うので、本会議で使う日数だけを数える
  const term = s => (s.m % 12 <= 5 ? 150 : 60), days = s => (session(s) ? clamp(Math.min(term(s) - (s.gov?.used || 0), ((s.m % 12 <= 5 ? 6 : 12) - s.m % 12) * 30), 0, 150) : 0), wayDays = (l, way) => (l.ken ? KEN : WAYS[wayBase(way)].days - (mateOf(way) === 1 ? 15 : 0));
  function lawWhy(s, id, way = 'full') { way = settleWay(s, id, way); const n = nation(s), l = bill(s, id), v = s.gov; return !v ? '与党になると出せる' : l.tax && KEYS && Object.keys(TAX).every(k => l.tax[k] === n.tax[k]) ? '税率が変わっていない' : n.laws[l.id] && !l.tax ? 'もう通した' : v.vote?.id === l.id ? '国民投票を待っている' : v.re?.id === l.id ? '再可決を待っている' : v.re && l.tax ? '前の法案を先に決める' : l.no && n.laws[l.no] ? `「${LAW[l.no].name}」と両立しない` : !session(s) ? `国会は閉じている。10月に開く` : (v.tried[l.id] ?? -9) > s.m - 6 ? '同じ国会には出し直せない' : l.ken && way === 'rush' ? '憲法は急いで決められない' : l.ken && v.vote ? '国民投票は1つずつ' : days(s) < wayDays(l, way) ? `会期があと${days(s)}日。この進め方には${wayDays(l, way)}日必要` : null; }
  function law(s, id, way = 'full') {
    way = settleWay(s, id, way); const w = lawWhy(s, id, way); if (w) return w; const l = bill(s, id), v = s.gov, read = odds(s, id, way), o = odds(s, id, way, true), before = v.approve, look0 = running(s).length ? outlook(s) : 0, was = tally(s); v.used = (v.used || 0) + wayDays(l, way); v.tried[l.id] = s.m; let d = 0;
    if (way === 'rush') { v.rush = (v.rush || 0) + 1; d -= 1 + l.heat * 0.9 + v.rush * 0.8; } else if (way === 'full') d -= Math.max(0, l.heat - 1) * 0.4; else d += 0.8;
    if (!o.pass) d -= 2; else if (l.ken) v.vote = { id: l.id, at: s.m + 3 }; else if (o.again) { v.re = { id: l.id, tax: l.tax || null, way, at: s.m + 2 }; d -= 2; } // 参議院が60日決めないので、衆議院でもう一度
    else d += enact(s, l, way);
    const mate = mateOf(way); if (mate !== null) { v.asked = v.asked || [0, 0, 0]; v.asked[mate]++; } if (o.pass && mate !== null) { const x = TRADE[mate]; v.owe = (v.owe || 0) + x.add; if (mate === 2) d += 2; } // 相手の求める物をのむ
    pop(s, d); for (const a of v.ally) a.happy = clamp(a.happy + (o.pass ? lean(s, a.k, l, way) - 0.6 : 0) * 14, 0, 100);
    v.last = { kind: 'law', id: l.id, name: l.name, way, mate, cut: mate === null ? 0 : cutOf(mate, l), before, d, glad: l.glad, sad: l.sad, ken: !!l.ken, ...o, pr: read.pr, did: o.pass && !l.ken && !o.again ? changed(was, tally(s), l, way) : null, spot: o.pass && !l.ken && !o.again ? spot(s, l, look0) : null }; return v.last;
  }
  // 成立の前と後を比べ、変わった物を数字で多くて4つ
  const tally = s => ({ p: outlook(s) * 100, tax: taxes(s.nation), law: s.nation.law });
  function changed(a, b, l, way) { const k = shareOf(l, way), x = l.fx || {}, out = [], d = b.tax - a.tax, w = b.law - a.law, y = (n, u) => (n > 0 ? '+' : '−') + (Math.round(Math.abs(n) * 10) / 10) + u;
    for (const t of x.tide || []) { const when = `${t.from ? `${t.from}か月後から` : 'はじめの'}${Math.round((t.to - t.from) / 12)}年`; if (t.price) out.push({ text: `物価（${when}）`, now: y(t.price * k, '%'), good: t.price < 0 }); else if (t.home) out.push({ text: `暮らしの実感（${when}）`, now: y(t.home * k, '兆円分'), good: t.home > 0 }); }
    if (x.price) out.push({ text: `物価（${x.lag || 6}か月後）`, now: y(x.price * k, '%'), good: x.price < 0 }); if (x.pot) out.push({ text: `経済成長（${Math.max(1, Math.round((x.lag || 6) / 12))}年後）`, now: (x.pot > 0 ? '+' : '−') + Math.abs(x.pot * k).toFixed(2) + '%', good: x.pot > 0 }); // 長く効く物を先に。良い面と困る面の片方だけが残らないようにする
    const n0 = out.length; if (Math.abs(b.p - a.p) >= 0.6) out.push({ text: '産業の成功率', was: Math.round(a.p) + '%', now: Math.round(b.p) + '%', good: b.p > a.p }); if (Math.abs(d) >= 0.05) out.push({ text: '税収（年）', now: y(d, '兆円'), good: d > 0 }); if (Math.abs(w) >= 0.05) out.push({ text: '国の支出（年）', now: y(w, '兆円'), good: w < 0 }); return [...out.slice(0, n0), ...out.slice(n0).sort((p, q) => (q.text === '国の支出（年）') - (p.text === '国の支出（年）'))].slice(0, 4); }
  function spot(s, l, was) { // 効いた先を1つだけ選ぶ
    if (l.build) return { a: at(l.build[1]), text: BUILD[l.build[0]].name + 'の建設が決まる', good: true }; const d = was ? outlook(s) - was : 0, q = running(s)[0]; if (q && Math.abs(d) >= 0.01) return { a: q.a, text: `${KIND[q.k].name}の成功率 ${d > 0 ? '+' : '−'}${Math.abs(d * 100).toFixed(0)}%`, good: d > 0 };
    const x = Object.entries(l.fx?.area || {}).sort((p, r) => Math.abs(r[1]) - Math.abs(p[1]))[0]; return x ? { a: main(+x[0]), text: `地方の支持 ${x[1] > 0 ? '+' : '−'}${Math.abs(x[1])}`, good: x[1] > 0 } : { a: s.home, text: `支持率 ${l.pub >= 50 ? '▲' : '▼'}`, good: l.pub >= 50 };
  }
  function enact(s, l, way) { // 法律が動き出す。喜ぶ人と困る人の差が支持率になる
    const n = nation(s), v = s.gov, x = l.fx || {}, k = shareOf(l, way); if (l.tax) { const pain = n.pain, t = {}; for (const c in l.tax) t[c] = n.tax[c] + Math.round((l.tax[c] - n.tax[c]) * k * 2) / 2; retax(n, t); if (isTalk(way)) n.pain = pain + (n.pain - pain) * 0.8; } else n.laws[l.id] = { m: s.m, way, share: k }; if (l.rev) n.cut = (n.cut || 0) + l.cost * k; else n.law += (l.cost || 0) * k; if (v) { v.laws.push(l.id === 'tax' ? l.name : l.id); deed(s, 'law', l.name, l.id); } n.dem += (x.dem || 0) * k; n.safe += x.safe || 0; for (const t of x.tide || []) (n.tide = (n.tide || []).filter(q => n.age < q.b)).push({ a: n.age + t.from, b: n.age + t.to, dem: (t.dem || 0) * k, price: (t.price || 0) * k, home: (t.home || 0) * k, job: (t.job || 0) * k }); if (x.pot || x.price) n.fx.push({ at: x.lag || 6, pot: (x.pot || 0) * k, price: (x.price || 0) * k });
    for (const b in x.area || {}) PREF.forEach((p, i) => { if (p.block === +b) s.areaMood[i] = clamp(s.areaMood[i] + x.area[b], -12, 12); }); if (l.build) { const a = at(l.build[1]); s.built[a].push({ type: l.build[0], since: s.m }); if (l.build[0] === 'base') mood(s, a, -1); } if (l.party && v) { v.clean = true; s.trust = clamp(s.trust + 0.08, 0, 1); } // 献金は減るが、政治への信頼が上がる
    return l.tax ? 0 : (l.pub - 50) * 0.16;
  }
  const pop = (s, d) => { const v = s.gov; v.approve = clamp(v.approve + d * 0.6, 3, 92); v.glow += d * 0.7; if (v.eff) v.eff.最近の出来事 += d * 0.6; };

  // ---- 政権をとる・失う・組む ----
  function take(s, ally = []) {
    const n = nation(s); n.mark = { gdp: n.gdp, sv: n.debt * n.eff / 100, lift: n.lift || 0 }; s.talk = null; s.offer = null; s.won = true; s.ruling = [];
    s.gov = { since: s.m, approve: 56, glow: 12, tired: 0, used: 0, eff: null, ally, laws: [], tried: {}, big: [], stock: {}, workNext: firstWork(s.m), builds: [], due: s.m + 3, first: true, next: null, rights: null, crisis: null, quiet: s.m, low: 0, re: null, vote: null, revolt: null, vow: null, from: { gdp: n.gdp, debt: n.debt, m: s.m }, last: null }; if (R.setManifesto && !s.planks) R.setManifesto(s, R.planksOf(s)); s.gov.vow = newVow(s); sync(s);
  }
  // 与党から始める時の公約3つ。「果たす約束2つと、守り続ける約束1つ」が基本（福祉だけ、守る約束が2つ）。評価とはじめの選挙の見込みもほぼ同じになる組み合わせ
  const VOW0 = { grow: ['bond+', 'open+', 'money-'], care: ['old-', 'tax-', 'wage+'], peace: ['def-', 'same+', 'ken-'], tax: ['tax+', 'wage+', 'old-'], edu: ['edu+', 'name+', 'old-'], def: ['def+', 'ken+', 'wage-'], new: ['same+', 'name+', 'seats-'], old: ['name-', 'ken+', 'same-'], cut: ['bond-', 'seats+', 'edu-'] };
  function startRuling(s) { if (R.setManifesto && !s.planks) R.setManifesto(s, VOW0[s.policy] || R.planksOf(s)); R.rulingStart(s); s.mood = 3; take(s); }      // 与党から始める。衆議院は過半数を少しこえ、参議院は足りない（党の値は core.js）
  // 連立。相手は考え方の遠さで条件を断ることがある
  function terms(s, k) { const l = LAWS.filter(x => !x.ken).map(x => [x.e * STANCE[k].e + x.s * STANCE[k].s, x.id]).sort((a, b) => a[0] - b[0])[0][1], ask = CATS[STANCE[k].want]; return [{ id: 'seat', text: `閣僚を${Math.max(1, Math.round(s.riv[k].seats / 25))}人迎える`, cost: '自分の党の一体感が下がる', p: 0.6 }, { id: 'money', text: `${ask.name}の予算を1.5兆円ふやす`, cost: '国の支出が増える', p: 0.75 }, { id: 'ban', text: `「${LAW[l].name}」を出さない`, cost: 'その法律が出せなくなる', law: l, p: 0.9 }]; }
  const canTalk = s => { const me = s.seats, r = s.riv.map(x => x.seats); return me >= 180 && me >= Math.max(...r); };
  const talkSum = s => s.seats + sum((s.talk?.ally || s.gov?.ally || []).map(x => s.riv[x.k].seats));
  const chance = (s, t) => clamp(t.p - Math.max(0, 215 - s.seats) * 0.012 - (s.talk?.old ? Math.max(0, 50 - s.talk.old.approve) * 0.022 : 0) - (s.talk ? 0 : 0.15), 0.05, 0.95); // 議席が減り、支持率が低いほど断られる
  function invite(s, k, term) { // 与党でも、連立を広げる時に使える
    const t0 = s.talk || s.gov, box = t0?.ally; if (!box) return 'いまは組めない'; if (box.some(a => a.k === k)) return 'もう組んでいる'; if (box.length > 1) return '組めるのは2つまで'; if (s.gov && s.gov.approve < 35) return '支持率が低く、話に乗ってこない'; const t = terms(s, k).find(x => x.id === term); if (!t) return '条件を選ぶ';
    const no = t0.no = t0.no || {}, key = k + term; if ((no[key] ?? -99) > s.m - 6) return 'その条件は断られた'; if (s.talk && (s.talk.miss || 0) >= 3) return 'もう話し合いに応じてもらえない'; if (rnd(s) > chance(s, t)) { no[key] = s.m; if (s.talk) s.talk.miss = (s.talk.miss || 0) + 1; return { kind: 'invite', k, ok: false }; }
    const a = { k, term, happy: 65, ban: t.law || null }; box.push(a); if (s.gov) { join(s, a); sync(s); } return { kind: 'invite', k, ok: true, now: talkSum(s) };
  }
  function join(s, a) { const n = nation(s); if (a.term === 'money') { n.b[STANCE[a.k].want] += 1.5; if (s.gov.next) s.gov.next.b[STANCE[a.k].want] += 1.5; } if (a.term === 'seat') s.unity = clamp(s.unity - 10, 0, 100); // 自分の党の議員に回る席が減る
    }
  function form(s) { const t = s.talk; if (!t) return 'いまは組めない'; const lack = MAJ - talkSum(s); if (lack > 0) return `あと${lack}議席足りない`; if (t.old) { const had = t.old.ally.map(a => a.k); s.gov = t.old; s.gov.ally = t.ally; s.talk = null; won(s); t.ally.filter(a => !had.includes(a.k)).forEach(a => join(s, a)); } else { take(s, t.ally); t.ally.forEach(a => join(s, a)); } sync(s); return { kind: 'form' }; }
  function giveUp(s) { const t = s.talk; if (!t) return 'いまは選べない'; s.talk = null; if (t.old) { s.gov = t.old; lose(s, '選挙で過半数を失った'); } sync(s); return { kind: 'giveUp' }; }
  function part(s, k) { const v = s.gov; if (!v?.ally.some(a => a.k === k)) return '組んでいない'; v.ally = v.ally.filter(a => a.k !== k); sync(s); pop(s, -3); return { kind: 'part', k }; }
  function won(s) { const v = s.gov; v.glow = Math.max(v.glow, 0) + 7; v.tired *= 0.7; v.low = 0; v.backed = Math.max(0, (v.backed || 0) - 2); v.ads = 0; v.rush = 0; v.revolt = null; v.approve = Math.max(v.approve, 46); s.offer = null; s.ruling = []; }
  function lose(s, why) { (s.legacy = s.legacy || []).push({ ...record(s, true), why }); s.gov = null; s.partner = []; s.ally = 0; s.mood = clamp(s.mood * 0.3, -2, 2); R.formRuling(s); }
  function afterElection(s, r) {
    const was = !!s.gov; if (was && s.seats < MAJ) { const f = s.gov; f.ally = f.ally.filter(a => s.riv[a.k].seats > 0 && rnd(s) < 0.95 - Math.max(0, 210 - s.seats) * 0.01 - Math.max(0, 45 - f.approve) * 0.02 - (s.seats < s.riv[a.k].seats ? 0.5 : 0)); sync(s); } // 負けがひどいと、組んでいた党も離れる
    if (hold(s) >= MAJ) { if (was) { won(s); s.gov.vow = newVow(s); return 'keep'; } take(s); return 'take'; }
    if (canTalk(s)) { s.talk = { ally: was ? [...s.gov.ally] : [], old: s.gov, until: s.m + 2 }; s.gov = null; s.partner = []; s.offer = null; return 'talk'; } // 第1党で180あれば連立を交渉できる。それより少ないと相手どうしが組む
    if (was) { lose(s, '選挙で過半数を失った'); return 'lose'; } s.offer = r?.offer || null; return null; // 野党のまま。誘いがあれば画面が開く
  }
  const dissolveWhy = s => (!s.gov ? '与党になると選べる' : s.vote - s.m <= 2 ? 'もうすぐ選挙' : s.m - s.lastVote < 6 ? '前の選挙から近すぎる' : null);
  // 参院選の前の3か月に、党のお金で1つだけ選べる
  const upperOn = s => s.m % 36 >= 15 && s.m % 36 < 18, AID = 30000;
  // 参院選の備え。知名度や党員はもう頭打ちなので、県ごとの空気に効かせる。広報は都市ほど、候補者の支援は地方ほど。大きさは仮の数
  function help(s, how) { s.areaMood = s.areaMood || Array(LAND).fill(0); R.PREFS.forEach((q, a) => { s.areaMood[a] = clamp(s.areaMood[a] + 5 * (how === 'ads' ? q.city : 1 - q.city), -12, 12); }); }
  function upperHelp(s, how) { if (!upperOn(s)) return '参院選の3か月前から選べる'; if (s.upAid === Math.floor(s.m / 36)) return '1つだけ選べる'; if (s.cash < AID) return '党の資金が足りない'; s.cash -= AID; s.upAid = Math.floor(s.m / 36); help(s, how); return { kind: 'upperHelp', how }; }
  function upperSee(s) { // 備えごとに、自分の党が取る議席のおよその見込み。写しの上で7月まで進め、6回の平均を取る
    const see = how => { let t = 0; for (let i = 0; i < 6; i++) { const c = JSON.parse(JSON.stringify({ ...s, news: [], gov: null, turn: null, reply: 'staff' })); c.seed = (i + 1) * 7919; c.vote = c.m + 40; c.cash = Math.max(c.cash, 60000) - (how ? AID : 0); if (how) help(c, how); c.m += 17 - c.m % 36; const e = R.tick(c).find(x => x.type === 'upper'); t += e ? e.won : 0; } return Math.round(t / 6); };
    const stay = s.upper.cls ? s.upper.me - s.upper.cls[Math.floor(s.m / 36) % 2][0] : Math.round(s.upper.me / 2), mates = upHold(s) - s.upper.me; return { none: see(null), ads: see('ads'), back: see('back'), stay, mates, need: UP / 2 + 1 }; // stay=選び直さない自分の議席、mates=組んでいる党のいまの議席
  }
  function dissolve(s) { const w = dissolveWhy(s); if (w) return w; const v = s.gov, early = s.m - s.lastVote < 18, late = s.m % 12 <= 2 && !v.first; if (early) pop(s, -4); if (late) { pop(s, -2); if (v.next) v.startAt += 2; else v.late = 2; } s.vote = s.m + 2; v.revolt = null; v.low = 0; return { kind: 'dissolve', early, late }; }
  // 議席が過半数あれば、国会で選ばれるのは次の党首。政権は続くが、痛みは代わるたびに重くなる。数はどれも仮
  const flee = (s, n) => { const k = [0, 1, 2].filter(i => !(s.gov?.ally || []).some(a => a.k === i)).sort((a, b) => s.riv[b].seats - s.riv[a].seats)[0]; n = Math.min(n, s.seats - 1); if (k === undefined || n < 1) return 0; s.seats -= n; s.riv[k].seats += n; return n; };
  const heads = s => { const v = s.gov, n = v.heads || 0, again = v.headAt !== undefined && v.headAt >= s.lastVote; return { n, again, approve: Math.max(28, 45 - 6 * n), unity: -(18 + 6 * n), backing: -(15 + 5 * n), trust: -(0.08 + 0.04 * n), leave: again ? Math.ceil(s.seats * 0.07) : 0 }; }; // again=選挙をはさまずに2回目。党が割れる
  function change(s) {
    const v = s.gov; if (!v) return '与党ではない'; if (hold(s) < MAJ) return '過半数がないと、次の党首は首相に選ばれない'; const h = heads(s), left = flee(s, h.leave);
    v.heads = h.n + 1; v.headAt = s.m; v.wear = (v.wear || 0) + 4 + 2 * h.n; v.approve = h.approve; v.glow = 6; v.low = 0; v.revolt = null; v.taught = {}; v.log = []; v.eff = null; s.unity = clamp(s.unity + h.unity, 0, 100); s.backing = clamp(s.backing + h.backing, 0, 100); s.trust = clamp(s.trust + h.trust, 0, 1); s.hype -= 0.05; return { kind: 'change', ...h, left };
  }
  // 党内の声を聞き流して続ける。離党する議員が出る
  const stayCost = s => Math.max(2, Math.ceil(s.seats * 0.03));
  function stay(s) { const v = s.gov; if (!v?.revolt) return 'いまは選べない'; const left = flee(s, stayCost(s)); s.unity = clamp(s.unity - 12, 0, 100); s.backing = clamp(s.backing - 6, 0, 100); pop(s, -2); v.revolt = null; v.low = 0; return { kind: 'stay', left }; }
  function resign(s) { if (!s.gov) return '与党ではない'; if (hold(s) >= MAJ) return change(s); lose(s, '内閣が総辞職した'); s.hype -= 0.1; return { kind: 'resign' }; }
  // 相手の政権から連立に誘われた時（野党の側）
  function answer(s, how) { s.offer = null; if (how === 'no') { s.aware = clamp(s.aware + 0.03, 0, 1); s.hype += 0.05; return { kind: 'no' }; } R.joinRuling(s); if (how === 'policy') { s.ally *= 0.4; s.hype += 0.15; } return { kind: 'join', how }; }

  // ---- 危機 ----
  function crisis(s, i, none) { // none=手を決めないまま時間が過ぎた。必ず悪い結果になる
    // 手を決める。すぐ動くのは支持の一部だけで、結果は3か月後
    const v = s.gov, c = v?.crisis; if (!c) return 'いまは静か'; const d = CRISES.find(x => x.id === c.id), [label, cost, ap, x, glad, sad] = d.pick[i], n = nation(s), rd = none ? { p: 0, fit: false } : ready(s, i), p = rd.p, up = none ? -3 : Math.round(ap * 0.5);
    n.once += cost; n.dem += x.dem || 0; n.shock += x.price || 0; n.risk += x.rate || 0; n.pot += x.pot || 0; if (x.pw) v.used = (v.used || 0) - x.pw * 15; if (x.uni) s.unity = clamp(s.unity + x.uni, 0, 100); if (x.tru) s.trust = clamp(s.trust + x.tru, 0, 1); if (x.local) mood(s, c.area, x.local * 0.5);
    pop(s, up); v.crisis = null; v.quiet = s.m; v.wait = { id: d.id, i, area: c.area, p, calm: cost <= 0.3 && rd.fit, at: s.m + 3 }; if (none) v.wait.none = true; v.last = { kind: 'crisis', id: d.id, name: d.name, label, cost, d: up, p, glad, sad, area: c.area }; return v.last;
  }
  function after(s) { // 危機の手の結果。3つの答えとも同じ重さで効き、落ち着いた手が合えば信頼が少し上がる
    const v = s.gov, w = v.wait, d = CRISES.find(x => x.id === w.id), x = d.pick[w.i][3], ok = rnd(s) < w.p, up = ok ? 6 : -7; v.wait = null;
    if (w.id === 'sea' && s.world) { const q = s.world; q.tense = clamp(q.tense + [ok ? -6 : 6, ok ? -12 : 4, ok ? -4 : 5][w.i], 0, 100); if (w.i === 0) q.push = Math.min(0.5, (q.push || 0) + 0.16); q.rel[3] = clamp(q.rel[3] + [-3, 6, 1][w.i], 0, 100); }
    if (ok && w.calm) s.trust = clamp(s.trust + 0.015, 0, 1);
    v.quiet = s.m; if (x.local) mood(s, w.area, ok ? 4 : -4); if (ok && (x.build || x.coin)) put(s, x.build || x.coin, w.area); pop(s, up);
    return { type: 'gov:result', id: w.id, name: d.name, label: w.none ? '対応を決めなかった' : d.pick[w.i][0], calm: !!w.calm, ok, p: w.p, area: w.area, d: up };
  }

  // ---- 法律の5年後の見直し。毎年10月、5年たった法律から1つ。続ける・直す・やめるを国会で決める。大きさは仮の数 ----
  // [うまくいく条件, 条件の値, 成果が出た時, 課題が残った時, 直し方, 直す費用(年・兆円), 直して困る人]
  const REVIEW = {
    zero: ['物価が落ち着いている', s => -Z.price(s), '買い物の負担が軽くなり、消費が続いた', '物価が上がり、減税の恩恵を感じにくくなった', '所得の低い家への給付を増やす', 0.5, '税を負担する人'],
    free: ['教育の予算が多い', s => Z.edu(s), '家の収入で進学をあきらめる人が減った', '通う人は増えたが、先生と教室が足りない', '先生と教室を増やす', 0.6, '税を負担する人'],
    child: ['暮らしの予算が多い', s => Z.life(s), '子育て中の家計に余裕ができた', '保育や住まいが足りず、子育ての負担があまり減っていない', '保育と組み合わせる', 0.8, '子どものいない人'],
    same: ['政策への信頼がある', s => Z.trust(s), '結婚と同じ保障が、暮らしの中で使われている', '窓口や職場で、扱いに差が残る', '相続や親子の制度を整える', 0.05, '伝統的な結婚を守りたい人'],
    name: ['地方の予算が多い', s => Z.loc(s), '仕事や手続きでの不便が減った', '窓口によって対応がちがう', '戸籍の仕組みと窓口を整える', 0.1, '家族の姓を保ちたい人'],
    alias: ['地方の予算が多い', s => Z.loc(s), '旧姓で済む手続きが増えた', '海外や銀行で通じない場面が残る', '使える場面をさらに広げる', 0.05, '名前を変えたくない人'],
    family: ['地方の予算が多い', s => Z.loc(s), '家で支える家が増え、施設の負担が軽くなった', '介護で仕事を辞める人が残る', '一時預かりを増やす', 0.4, '一人暮らしの人'],
    nuke: ['燃料が高い', s => Z.fuel(s), '燃料の値上がりの影響をおさえた', '工事が遅れ、費用がふくらんだ', '安全対策と避難の備えを強める', 0.3, '税を負担する人'],
    renew: ['土木の予算が多い', s => Z.infra(s), '燃料の輸入が減った', '送電網が足りず、電気を送りきれない', '送電網と蓄電を急ぐ', 0.5, '電気を多く使う工場'],
    open: ['暮らしの予算が多い', s => Z.life(s), '人手の足りない現場と地域を維持できた', '日本語教育や学校の支援が追いつかない', '日本語教育と学校の支援を増やす', 0.3, '税を負担する人'],
    limit: ['産業の予算が多い', s => Z.ind(s), '人手を省く投資が進んだ', '介護や建設で人手が足りない', '人手の足りない仕事だけ上限を上げる', 0.1, '急な変化が心配な地域'],
    old70: ['景気がよい', s => Z.grow(s), '働く高齢の人が増え、保険料が落ち着いた', '長く働けない人の暮らしが苦しい', '早く受け取れる制度を広げる', 0.8, '現役の世代'],
    wage: ['景気がよい', s => Z.grow(s), '賃金が上がり、消費を支えた', '小さな会社の人件費の負担が重い', '小さな会社の設備を助ける', 0.5, '税を負担する人'],
    loose: ['景気がよい', s => Z.grow(s), '新しい会社が入り、値段が下がった', '安全の点検が追いつかない', '安全の点検を強める', 0.2, '新しく始める会社'],
    plant: ['教育の予算が多い', s => Z.edu(s), '工場と仕事が国内に残った', '働く人が集まらず、工場が増えない', '工場のある地方で人を育てる', 0.3, '小さな店'],
    hours: ['人手に余裕がある', s => (nation(s).jobless - 2.5) / 0.35, '現場が仕事を受けられた', '疲れて辞める人が増えた', '健康の確認を義務にする', 0.1, '人手の足りない会社'],
    rest: ['人手に余裕がある', s => (nation(s).jobless - 2.5) / 0.35, '体をこわして辞める人が減った', '夜の現場で、交代の人が足りない', '交代の人を雇う費用を助ける', 0.3, '税を負担する人'],
    equal: ['景気がよい', s => Z.grow(s), '非正規で働く人の賃金が上がった', '仕事の分け方を変え、賃金の差を残す会社がある', '点検と相談の窓口を増やす', 0.2, '人件費の増える会社'],
    seats: ['政策への信頼がある', s => Z.trust(s), '国会の費用が減り、信頼につながった', '声が届きにくいと訴える地方がある', '地方の声を聞く場を法律に書く', 0.02, '議員は多すぎると思う人'],
    slim: ['地方の予算が多い', s => Z.loc(s), '支出が減り、窓口も回っている', '災害の時に、人手が足りなかった', '窓口と災害の担当を戻す', 0.5, '将来、税を負担する人'],
    guard: ['周りの緊張が高い', s => Z.tense(s), '備えが整い、守りの計画が進んだ', '費用が重く、必要性が伝わっていない', '整備と訓練の計画を見直す', 0.2, '緊張を心配する人'],
    talks: ['周りの緊張が低い', s => -Z.tense(s), '話し合いが続き、災害の備えも厚くなった', '守りの備えに遅れが出た', '警戒の装備だけ増やす', 0.4, '緊張を心配する人'],
    spy: ['政策への信頼がある', s => Z.trust(s), '技術の持ち出しを防げた', '取材や研究がためらわれている', '第三者の点検を取り入れる', 0.03, '備えを急ぎたい人'],
    money: ['政策への信頼がある', s => Z.trust(s), 'お金の流れへの疑いが減った', '別の団体を通したお金の流れが残る', '政治のお金の公開を広げる', 0.02, '献金する会社と団体'],
    move: ['地方の予算が多い', s => Z.loc(s), '移った先の町に仕事が生まれた', '行き来が多く、仕事が遅れる', '通信設備と職員を増やす', 0.2, '税を負担する人'],
    carbon: ['産業の予算が多い', s => Z.ind(s), '省エネの投資が進んだ', '電気と輸送の値上がりの負担が残った', '負担の重い家庭と会社を助ける', 0.6, '環境の技術を持つ会社'],
  };
  const REV = { age: 60, days: 30, wait: 3 }, revAge = (s, id) => s.m - (nation(s).laws[id]?.m ?? s.m);
  const revList = (s, at = s.m) => Object.keys(REVIEW).filter(id => { const l = nation(s).laws[id]; return l && !l.rev && at - l.m >= REV.age; }).sort((a, b) => { const w = i => LAW[i].heat + Math.abs(LAW[i].cost) + (LAW[i].fx.pot || 0) * 6; return w(b) - w(a); });
  // いまの見通し。条件が半分、成立の時に決まる運が半分弱。1で成果、-1で課題
  function revSee(s, id) { const l = nation(s).laws[id], q = REVIEW[id], h = Math.abs(Math.sin((s.salt | 0) % 9973 + l.m * 12.9898 + id.length * 78.233 + id.charCodeAt(0)) * 43758.5453) % 1, z = Math.tanh(q[1](s)) * 0.75 + (h - 0.5) * 1.1 + (l.mend ? 0.2 : 0); return clamp(z, -1, 1); }
  const revGrade = z => (z > 0.25 ? 'good' : z < -0.25 ? 'weak' : 'mid');
  // 3つの答え。p=国会を通る見込み。続けるのは採決がいらない
  function reviewView(s) {
    const r = s.gov?.review; if (!r || !nation(s).laws[r.id]) return null; const n = nation(s), id = r.id, l = LAW[id], q = REVIEW[id], got = n.laws[id], k = got.share ?? 1, g = revGrade(r.z), met = q[1](s) >= 0, cost = l.cost * k, own = !!s.gov.laws.includes(id), vow = R.pledges ? R.pledges(s).find(p => p.state === 'kept' && p.law.includes(id)) : null, pub = revPub(s, id, r.z), why = !session(s) ? '国会は閉じている' : days(s) < REV.days ? `会期があと${days(s)}日。${REV.days}日必要` : null, pot = (l.fx.pot || 0) * k;
    const o = (key, name, pr, up, x) => ({ key, name, p: pr, up, why: key === 'keep' ? null : why, ...x, triad: { ...x.triad, pop: up >= 2 ? 'up' : up < 0 ? 'dn' : 'mid' } });
    return { id, name: l.name, art: l.art, m: got.m, own, grade: g, z: r.z, until: r.until, hint: q[0], met, text: g === 'good' ? q[2] : g === 'weak' ? q[3] : `${q[2]}。一方で、${q[3]}`, cost, rev: !!l.rev, pub, vow: vow?.name || null, opts: [
      o('keep', 'このまま続ける', 1, g === 'good' ? 3 : g === 'mid' ? (met ? 2 : -1) : -3, { hint: '成果が出た、または出る途中', fit: g === 'good' || (g === 'mid' && met), glad: l.glad, sad: l.sad, pay: 0, triad: { pop: 0, grow: g === 'good' && pot > 0 ? 'up' : g === 'weak' && pot > 0 ? 'dn' : 'mid', debt: 'mid' } }),
      o('fix', q[4], odds(s, { fix: id }).pr, (g === 'weak' ? 3 : g === 'mid' ? 2 : 1) + (met ? 1 : -2), { hint: '課題が残り、うまくいく条件はそろっている', fit: g !== 'good' && met, glad: l.glad, sad: q[6], pay: q[5], triad: { pop: 0, grow: pot > 0 ? 'up' : 'mid', debt: q[5] >= 0.3 ? 'dn' : 'mid' } }),
      o('end', 'この法律をやめる', odds(s, { end: id }).pr, Math.round(clamp((52 - pub) * 0.3 + (g === 'weak' ? 1.5 : 0), -5, 5)) - (vow ? 2 : 0), { hint: '世論の賛成が半分より低い', fit: pub < 50 && !vow, glad: l.sad, sad: l.glad, pay: -cost, triad: { pop: 0, grow: pot > 0 ? 'dn' : pot < 0 ? 'up' : 'mid', debt: cost >= 0.1 ? 'up' : cost <= -0.1 ? 'dn' : 'mid' } })] };
  }
  const revPub = (s, id, z) => Math.round(clamp(LAW[id].pub + 13 * z, 15, 85));
  function repeal(s, id) { // 動いていた分を戻す。建てた物は残る
    const n = nation(s), l = LAW[id], got = n.laws[id], k = got.share ?? 1, x = l.fx || {}; delete n.laws[id]; if (l.rev) n.cut = (n.cut || 0) - l.cost * k; else n.law -= l.cost * k; n.law -= got.more || 0; n.dem -= (x.dem || 0) * k * 0.5; n.safe = Math.max(0, (n.safe || 0) - (x.safe || 0)); if (x.pot || x.price) n.fx.push({ at: 12, pot: -(x.pot || 0) * k * 0.7, price: -(x.price || 0) * k * 0.7 });
    for (const b in x.area || {}) PREF.forEach((p, i) => { if (p.block === +b) s.areaMood[i] = clamp(s.areaMood[i] - x.area[b] * 0.7, -12, 12); }); if (l.party) { s.gov.clean = false; s.trust = clamp(s.trust - 0.06, 0, 1); } s.gov.laws = s.gov.laws.filter(i => i !== id); s.gov.tried[id] = s.m; s.seen = (s.seen || []).filter(i => i !== id);
  }
  function review(s, how, auto) {
    const v = s.gov, w = reviewView(s); if (!w) return 'いまは見直す法律がない'; const o = w.opts.find(x => x.key === how); if (!o) return '3つから選ぶ'; if (o.why) return o.why; const n = nation(s), got = n.laws[w.id], l = LAW[w.id], k = got.share ?? 1, before = v.approve; let ok = true, d = o.up;
    if (how !== 'keep') { v.used = (v.used || 0) + REV.days; const y = odds(s, { [how]: w.id }, 'full', true); ok = y.pass; for (const a of v.ally) a.happy = clamp(a.happy + (ok ? (lean(s, a.k, bill(s, { [how]: w.id }), 'full') - 0.6) * 8 : 0), 0, 100); }
    got.rev = s.m; v.review = null;
    if (!ok) d = w.grade === 'weak' ? -3 : -1;
    else if (how === 'end') { repeal(s, w.id); s.trust = clamp(s.trust + (w.vow ? -0.07 : !w.own ? 0 : w.grade === 'weak' ? 0.01 : -0.03), 0, 1); if (w.vow) for (const p of R.pledges(s)) if (p.state === 'kept' && p.law.includes(w.id)) { s.kept[p.id] = 'broken'; if (v.vow) v.vow.seen[p.id] = 'broken'; s.flips = (s.flips || 0) + 1; } }
    else if (how === 'fix') { const up = w.grade === 'good' ? 0.1 : 0.25; got.share = k + up; got.more = o.pay; n.law += o.pay; if (l.fx.pot > 0) n.fx.push({ at: 18, pot: l.fx.pot * (up + (w.grade === 'weak' ? 0.2 : 0.1)), price: 0 }); if (l.fx.pot < 0) n.fx.push({ at: 18, pot: -l.fx.pot * 0.6, price: 0 }); s.trust = clamp(s.trust + (w.grade === 'good' ? 0 : 0.015), 0, 1); }
    if ((how === 'keep' || !ok) && l.fx.pot > 0) { const g = w.grade === 'good' ? 0.15 : w.grade === 'weak' ? -0.25 : 0; if (g) n.fx.push({ at: 12, pot: l.fx.pot * k * g, price: 0 }); }
    pop(s, d); v.last = { kind: 'review', id: w.id, name: w.name, how, label: o.name, ok, auto: !!auto, p: o.p, d, before, glad: ok ? o.glad : w.opts[0].glad, sad: ok ? o.sad : w.opts[0].sad, pay: ok ? o.pay : 0, vow: ok && how === 'end' ? w.vow : null }; return v.last;
  }
  function reviewTick(s) {
    const v = s.gov, out = [], k = s.m % 12, r = v.review; if (r && !nation(s).laws[r.id]) v.review = null; else if (r && s.m >= r.until) { const x = review(s, 'keep', true); if (typeof x !== 'string') out.push({ type: 'gov:reviewed', name: x.name }); else v.review = null; }
    if (k === 9 && !v.review && s.vote - s.m > 1) { const id = revList(s)[0]; if (id) { v.review = { id, z: revSee(s, id), until: s.m + REV.wait }; out.push({ type: 'gov:review', id, name: LAW[id].name }); } }
    const at = s.m + (9 - k + 11) % 12 + 1, id = revList(s, at)[0]; v.revNext = id ? LAW[id].name : null; return out;
  }

  // ---- 選んだ政策の反動。どの法律にも困る人がいるので、成立から1年ほどで必ず1度、具体的な問題になって返ってくる。野党の間は、掲げた公約に反論が来る ----
  // [起きたこと, くわしく, 手当て, 手当ての費用（兆円・1度だけ）, 国への効き]
  const SIDE = {
    zero: ['小さな店が、値札とレジの変更に困っている', '税率の切り替えに手が回らず、値下げが遅れる店も出ています', '小さな店の切り替えを助ける', 0.2],
    free: ['教室と先生が足りない', '通いたい人が増え、都市の学校で定員をこえました', '臨時の先生を雇う', 0.3],
    child: ['子どものいない世帯から不満の声', '負担だけが増えたという声が広がっています', '所得の低い世帯の負担を軽くする', 0.4],
    same: ['窓口ごとに扱いがちがう', '準備の遅れた窓口があり、反対する人の集会も開かれました', '窓口の研修と相談を増やす', 0.05],
    name: ['子どもの姓の決め方に戸惑う声', '家族の間でも窓口でも、手続きが止まる例が出ています', '相談の窓口と手引きを用意する', 0.05],
    alias: ['名前が2つあり、本人確認に手間がかかる', '銀行や海外の手続きで、止まる人が出ています', '銀行と役所の記録をつなぐ', 0.1],
    family: ['一人暮らしの人に不公平感', '減税の対象にならない世帯から、見直しを求める声が出ています', '一人暮らしの人にも支えを広げる', 0.2],
    nuke: ['建設地で反対の集会', '避難道路が足りないと、近くの町が訴えています', '避難道路を先に整える', 0.3],
    renew: ['電気代が上がった', '送電網の費用が料金に上乗せされ、家計と工場の負担になっています', '電気代を一時的に抑える', 0.5, { price: 0.15 }],
    open: ['受け入れた町で、支援が足りない', '学校と窓口で、日本語を教える人が足りません', '受け入れた町を助ける', 0.2],
    limit: ['介護と建設で人が足りない', '仕事を断る会社や、開けない施設が出ています', '人手を省く機械を助ける', 0.3, { dem: -0.1 }],
    old70: ['60代の暮らしが苦しい', '仕事が見つからず、貯金を取りくずす人が増えました', 'つなぎの給付を出す', 0.5, { dem: -0.1 }],
    wage: ['小さな店が、雇う人を減らした', '人件費が上がり、店を閉める所も出ています', '小さな会社の賃上げを助ける', 0.4, { dem: -0.1 }],
    loose: ['運転手の働きすぎが問題に', '値下げの競争で、事故と過労の心配が出ています', '安全を点検する人を増やす', 0.1],
    plant: ['得をするのは大きな会社だけ、との声', '減税の多くが大きな会社に回ったと報じられました', '下請けの会社にも回す', 0.3],
    hours: ['過労の訴えが増えた', '残業の増えた職場で、体をこわす人が出ています', '相談と検査を増やす', 0.1],
    rest: ['夜の病院と物流で、人が足りない', '交代の人が見つからず、受付時間を短くする所が出ています', '交代の人の募集を助ける', 0.2],
    equal: ['新しく雇う人数をしぼる会社', '人件費をおさえるため、募集を止める会社が出ています', '小さな会社の負担を軽くする', 0.2, { dem: -0.06 }],
    seats: ['地方の議席が減った', '人口の少ない県から、声が届かないという訴えが出ています', '地方の声を聞く場を増やす', 0.02],
    slim: ['役所の窓口が混み合う', '手続きに時間がかかり、災害の担当も足りません', '混む窓口に人を戻す', 0.2],
    guard: ['基地の近くで不安の声', '訓練の音と、攻撃の標的になる心配を町が訴えています', '町への説明と防音を進める', 0.2],
    talks: ['部隊の装備が古くなった', '修理を待つ船と機体が増えています', '修理だけ先に進める', 0.3],
    spy: ['取材を控える動き', 'どこまでが罪になるのかと、記者と研究者が心配しています', '第三者が点検する仕組みを作る', 0.03],
    money: ['政党の活動がせまくなった', '献金が減り、事務所を閉じる党が出ています', '個人の寄付をしやすくする', 0.1],
    move: ['引っ越しで、役所の仕事が遅れる', '東京との行き来が増え、許可を待つ会社が困っています', '遠隔で働ける設備を増やす', 0.1],
    carbon: ['車に頼る地方から反発', '電気と輸送の値上がりが、工場と農家の負担になっています', '車が欠かせない地方に補助を出す', 0.4, { price: 0.1 }],
  };
  const SIDES = { wait: 8, wide: 10, old: 30, gap: 6, gapOut: 14, open: 3 }, hash = (s, id, m) => Math.abs(Math.sin((s.salt | 0) % 9973 + m * 7.137 + id.length * 31.7 + id.charCodeAt(0) * 3.3) * 24634.6345) % 1;
  const mine = (s, id) => !!s.gov?.laws.includes(id) || (s.deeds || []).some(d => d.id === id);
  function sideNext(s) { // 次に返ってくる物。自分の党がかかわった法律が先。なければ公約（政権の外にいる時だけ）
    const n = nation(s); for (const id in n.laws) { const l = n.laws[id]; if (!l || l.side || !SIDE[id] || !mine(s, id)) continue; const age = s.m - l.m; if (age > SIDES.old) continue; if (age >= SIDES.wait + Math.floor(hash(s, id, l.m) * SIDES.wide)) return { kind: 'law', id }; }
    if (!s.gov && s.planks) for (const p of s.planks) { const k = R.PLANKS.find(x => x.id === p), at = s.vowAt?.[p] ?? s.m, yes = k?.law.find(x => SIDE[x]), id = yes || k?.not.find(x => SIDE[x]); if (!id || s.sided?.includes(p) || n.laws[id] || s.m - at < SIDES.wait) continue; return { kind: 'plank', id, plank: p, anti: !yes }; } return null;
  }
  // 3つの答え。手当て＝お金で直す、ゆるめる＝中身を減らす、説明＝そのまま続けて理解を求める（信頼と世論しだい）
  function sideView(s) {
    const r = s.side; if (!r) return null; const L = LAW[r.id], l = r.anti ? { ...L, con: L.pro, glad: L.sad, sad: L.glad, pub: 100 - L.pub } : L, q = SIDE[r.id], out = !s.gov, plank = r.kind === 'plank', vow = plank || (s.planks || []).some(p => R.PLANKS.find(x => x.id === p)?.law.includes(r.id)), t = trust(s), p = clamp(0.2 + t * 0.6 + (l.pub - 50) / 80, 0.1, 0.9), cash = Math.round(Math.max(800, Math.min(20000, s.cash * 0.04)) / 100) * 100, poor = out && s.cash < cash;
    return { ...r, law: l.name, name: plank ? R.PLANKS.find(x => x.id === r.plank).name : l.name, art: l.art, title: plank ? R.PLANKS.find(x => x.id === r.plank).name : q[0], text: plank ? `「${l.con}」と、${l.sad}から意見が届きました` : q[1], glad: l.glad, sad: l.sad, vow, out, p, cash, pub: l.pub, opts: [
      { key: 'fix', name: out ? (plank ? '意見を聞く会を開き、案に加える' : '対策を国会で求める') : q[2], p: 1, up: out ? 0 : 1.5, pay: out ? 0 : q[3], cash: out ? cash : 0, why: poor ? '党の資金が足りない' : null, glad: l.sad, sad: out ? '党の資金' : '税を負担する人', fx: out ? { trust: 0.02 } : {} },
      { key: 'ease', name: plank ? '公約の内容を弱める' : '法律の内容を弱める', p: 1, up: out ? 0 : 1, pay: 0, cash: 0, why: null, glad: l.sad, sad: l.glad, fx: { trust: vow ? -0.04 : -0.01, hype: out ? -0.03 : 0 } },
      { key: 'hold', name: plank ? '公約を変えずに説明する' : '説明して、このまま続ける', p, up: out ? 0 : 1.5, dn: out ? 0 : -4, pay: 0, cash: 0, why: null, glad: l.glad, sad: l.sad, fx: { trust: 0.02, hype: out ? 0.05 : 0 }, bad: { trust: -0.01, hype: out ? -0.06 : 0 } }] };
  }
  const losers = (id, f) => { const x = LAW[id].fx.area || {}; PREF.forEach((p, i) => { if (x[p.block] < 0) f(i); }); };
  function side(s, how, auto) { // auto=答えないまま3か月。党がいつもの立場で説明する
    const w = sideView(s); if (!w) return 'いまは返事を待っている意見がない'; const o = w.opts.find(x => x.key === how); if (!o) return '3つから選ぶ'; if (o.why && !auto) return o.why; const n = nation(s), l = { ...LAW[w.id], glad: w.glad, sad: w.sad }, got = n.laws[w.id], before = s.gov?.approve ?? null, t0 = trust(s), ok = how !== 'hold' ? true : rnd(s) < w.p, fx = ok ? o.fx : o.bad;
    if (o.pay) n.once += o.pay; if (o.cash) s.cash -= o.cash; if (fx.trust) s.trust = clamp((s.trust ?? 0.2) + fx.trust, 0, 1); if (fx.hype) s.hype = clamp(s.hype + fx.hype, -0.5, 0.8);
    const heal = () => losers(w.id, i => { s.areaMood[i] = clamp(s.areaMood[i] + 2, -12, 12); });
    if (w.kind === 'law' && got) { if (how === 'fix') { heal(); got.mend = true; } if (how === 'ease') { heal(); const k = got.share ?? 1, d = k * 0.35, x = l.fx; got.share = k - d; if (l.rev) n.cut = (n.cut || 0) - l.cost * d; else n.law -= l.cost * d; if (x.pot || x.price) n.fx.push({ at: 6, pot: -(x.pot || 0) * d, price: -(x.price || 0) * d }); got.mend = true; } if (how !== 'hold' && SIDE[w.id][4]) n.dem -= (SIDE[w.id][4].dem || 0) * 0.7; }
    if (s.gov) pop(s, ok ? o.up : o.dn); s.side = null; s.lastSide = s.m; return s.sideLast = { kind: 'side', how, ok, auto: !!auto, name: w.name, label: o.name, glad: ok ? o.glad : l.sad, sad: ok ? o.sad : l.glad, art: w.art, before, trust: [t0, trust(s)], pay: o.pay, cash: o.cash, out: w.out };
  }
  function sideTick(s) {
    const out = [], r = s.side; if (r) { if (r.kind === 'law' ? !nation(s).laws[r.id] : s.gov || !(s.planks || []).includes(r.plank)) s.side = null; else if (s.m >= r.until) { const x = side(s, 'hold', true); out.push({ type: 'gov:sided', name: x.name, ok: x.ok }); } return out; }
    if (s.called || s.turn || s.gov?.crisis || s.gov?.review || s.gov?.revolt || s.vote - s.m < 2 || s.m - (s.lastSide ?? -99) < (s.gov ? SIDES.gap : SIDES.gapOut)) return out; const x = sideNext(s); if (!x) return out;
    s.side = { ...x, until: s.m + SIDES.open }; if (x.kind === 'law') { const n = nation(s), q = SIDE[x.id][4] || {}; n.laws[x.id].side = s.m; n.dem += q.dem || 0; n.shock += q.price || 0; losers(x.id, i => { s.areaMood[i] = clamp(s.areaMood[i] - 2, -12, 12); }); if (s.gov) pop(s, -1.5); } else s.sided = [...(s.sided || []), x.plank]; out.push({ type: 'gov:side', id: x.id }); return out;
  }

  // ---- 政権の外から。連立の一員として、または小さな党のまま、法案を1本ずつ通す ----
  // 法案を出すには賛成者が必要（国会法56条：衆議院20人、予算が動く法案は50人）。足りなければ、他党と共同で出す
  const FIELD = { life: ['社会保障', ['free', 'child', 'family', 'old70', 'zero']], edu: ['教育と科学', ['free', 'spy']], ind: ['産業とエネルギー', ['plant', 'loose', 'nuke', 'renew', 'carbon', 'hours']], work: ['働き方と地方', ['wage', 'equal', 'rest', 'hours', 'move', 'open', 'limit']], law: ['法務と行政', ['same', 'name', 'alias', 'seats', 'slim', 'money']] };
  const trust = s => clamp(R.trust ? R.trust(s) : s.trust ?? 0.2, 0, 1);  // 政策への信頼 0〜1
  const DEAL = { fix: '修正で合意', open: '世論に説明', back: '予算に賛成', give: '与党に託す' }, TURN = 21; // give=与党の案として出してもらう。名前は残らない。TURN=自分の党の案が次に審議されるまでの月（仮の数）
  const giveWhy = (s, id) => (!s.ruling?.length ? '与党がない' : s.ally ? '与党の一員なので、自分で出せる' : LAW[id].heat === 0 ? '超党派で進める法案' : LAW[id].heat > 1 ? '与党の中でも意見が割れているため、引き受けない' : null);
  function moveWhy(s, id) { const n = nation(s), l = LAW[id]; return s.gov ? '官邸から出せる' : !s.seats ? '議席が1つ必要' : !l || l.ken ? '改憲は両院の3分の2が必要' : n.laws[id] ? 'もう成立している' : l.no && n.laws[l.no] ? `「${LAW[l.no].name}」と両立しない` : !session(s) ? '国会は閉じている。10月に開く' : s.m - (s.moved ?? -99) < TURN ? `次に審議されるまで${TURN - s.m + s.moved}か月` : null; }
  function partyReason(k, l, p) {
    const q = STANCE[k], de = l.e * q.e, ds = l.s * q.s;
    if (p < 0.5 && l.cost > 1 && q.e < 0) return '国の負担が増えるので慎重';
    if (p >= 0.5) {
      if (de >= ds && de > 0.15) return q.e > 0 ? '暮らしや福祉を重んじるので前向き' : '小さな政府を重んじるので前向き';
      if (ds > 0.15) return q.s > 0 ? '制度の見直しを重んじるので前向き' : '防衛と伝統を重んじるので前向き';
      if (l.heat === 0) return '党をこえてまとまりやすいので前向き';
      return '世論とこれまでの働きかけを見て前向き';
    }
    if (de <= ds && de < -0.15) return q.e < 0 ? '国の役割が広がるので慎重' : '福祉が手薄になるので慎重';
    if (ds < -0.15) return q.s < 0 ? '防衛と伝統を重んじるので慎重' : '制度の見直しを重んじるので慎重';
    if (l.cost > 1) return '国の負担が増えるので慎重';
    if (l.heat > 1) return '党内でも意見が割れているので慎重';
    return '考え方が離れており慎重';
  }
  function partyOdds(s, id, deal, withK = null) {
    const l = bill(s, id), rule = s.ruling || [], base = sum(rule.map(k => s.riv[k].seats)), lackN = MAJ - base, f = s.seat && FIELD[s.seat.field]?.[1].includes(id), pub = l.pub + (deal === 'open' ? 6 : 0);
    return [0, 1, 2].map(k => { const r = rule.includes(k), rows = [['考え方の近さ', (l.e * STANCE[k].e + (l.heat > 1 ? 0 : l.s * STANCE[k].s * 0.2)) * NEAR[l.heat]], ['党内の意見の対立', SPLIT[l.heat]], ['これまでの説明', (s.voice?.[id] || 0) * 0.17], ['世論', (pub - 50) / 60], ['信頼と実績', -0.95 + Math.min(1, trust(s) * 1.3) * 1.25], ['議員連盟', leagueUp(s, id)], ['修正の合意', deal === 'fix' ? 0.35 : 0], ['共同で提出', withK === k ? (l.heat > 1 ? 0.06 : 0.3) : 0], ['党の大きさ', l.heat === 1 && deal !== 'give' ? -SIZE * (1 - Math.min(1, s.seats / 120)) * (1 - Math.min(1, trust(s) / 0.7) ** 2) * (1 - 0.35 * (s.leagues?.[id] || 0)) : 0], ['与党の優先順位', deal === 'give' && r ? -0.15 : 0], ['働きかけ', R.lobbied ? R.lobbied(s, id, k) * TALK : 0]]; if (r) rows.push(['与党の都合', lackN > 0 ? 0.15 : -0.3], ['予算への賛成', deal === 'back' ? (lackN > 0 ? 0.5 : 0.2) : 0], ['閣内の担当', s.ally ? (f ? 0.6 : 0.3) : 0]); else rows.push(['ほかの野党', deal === 'back' ? -0.12 : 0.02]); const x = sum(rows.map(q => q[1])), p = 0.03 + 0.92 / (1 + Math.exp(-(x - 0.2) / (l.heat > 1 ? 0.12 : WIDE))); return { k, x, p, why: partyReason(k, l, p), rows: rows.filter(q => Math.abs(q[1]) >= 0.03) }; });
  }
  function partner(s, id, deal = 'fix', least = 0.5) {
    const l = LAW[id], need = l.cost ? 50 : 20; if (s.seats >= need) return { need, k: null };
    let b = null; // 共同で出した時の見込みで見る
    for (let k = 0; k < 3; k++) if (s.seats + s.riv[k].seats >= need) {
      const p = partyOdds(s, id, deal, k)[k].p; if (p < least) continue; const x = l.e * STANCE[k].e + l.s * STANCE[k].s;
      if (!b || p > b.p + 1e-9 || (Math.abs(p - b.p) <= 1e-9 && x > b.x)) b = { k, p, x };
    }
    return { need, k: b ? b.k : undefined };
  } // 共同で出す党（賛成見込み50%以上の党だけ）
  // 各党の賛否。deal は fix / open / back のどれか1つ。理由も返す
  // 超党派の議員連盟。毎月少しずつ賛成が増える。党内の意見の対立る法案（heat）では、ほとんど進まない（FACTS.md 12章）
  const LTOP = { 0: 1.1, 1: 1.28, 2: 0.3, 3: 0.1 }, leagueUp = (s, id) => (s.leagues?.[id] || 0) * LTOP[LAW[id].heat], LCOST = 1000;
  function leagueWhy(s, id) { const l = s.leagues || {}; return s.gov ? '野党の時に使える' : !s.seats ? '議席が1つ必要' : l[id] !== undefined ? '活動している' : LAW[id].ken || nation(s).laws[id] ? '作れない' : Object.keys(l).filter(i => !nation(s).laws[i]).length >= 2 ? '同時に2つまで' : s.cash < LCOST ? '党の資金が足りない' : null; }
  function league(s, id) { const w = leagueWhy(s, id); if (w) return w; s.cash -= LCOST; s.leagues = { ...s.leagues, [id]: 0.1 }; return { kind: 'league', id }; }
  // 予算審議で折り合い、与党が法案を1つ受け入れた時（core.js の standGo）。1つ選んで成立させる
  const standOwed = s => !!(s.stand && s.stand.way === 'talk' && s.stand.ok && s.stand.open === 'low' && !s.stand.used);
  function standLaw(s, id) { const l = LAW[id]; if (!standOwed(s)) return 'いまは選べない'; if (!l || l.ken || l.heat > 2 || nation(s).laws[id] || (l.no && nation(s).laws[l.no])) return '与党が受け入れない'; s.stand.used = id; enact(s, l, 'talk'); deed(s, 'law', l.name + '（予算の修正協議）', id); return { kind: 'stand', id, name: l.name, glad: l.glad, sad: l.sad }; }
  // 党内の意見の対立る法案は、どの党の中にも賛成と反対がいる。だから「変える」も「守る」も同じだけ重く、伝統と変化の軸での近さは数えず、国の役割の軸だけを小さく数える。説明の積み上げで道が開く
  const NEAR = { 0: 0, 1: 0.6, 2: 0.15, 3: 0.1 }, SPLIT = { 0: -0.72, 1: 0, 2: -0.4, 3: -0.7 };
  const WIDE = 0.2, TALK = 0.4; // 割れない法案の見込みのなだらかさと、働きかけの重み
  const SIZE = 0.68; // 小さな党が大きな支出や制度の案を自分の名前で通すのは難しい
  function moveOdds(s, id, deal) {
    const w = partner(s, id, deal), party = partyOdds(s, id, deal, w.k), near = w.k === undefined ? partyOdds(s, id, deal, partner(s, id, deal, 0).k) : party; // near=まだ相手がいない時、いちばん近い党と組めたとしたら
    const pass = y => s.seats + sum(y.map((q, k) => (q ? s.riv[k].seats : 0))) >= MAJ && s.upper.me + sum(y.map((q, k) => (q ? s.upper.riv[k] : 0))) > UP / 2; let est = 0; for (let c = 0; c < 8; c++) { const y = [0, 1, 2].map(k => !!(c >> k & 1)); if (pass(y)) est += y.reduce((q, on, k) => q * (on ? near[k].p : 1 - near[k].p), 1); }
    return { party, pr: w.k === undefined ? 0 : est, est, with: w.k, need: w.need, lowNeed: MAJ, upNeed: UP / 2 + 1 };
  }
  function move(s, id, deal) { // 提案して採決へ
    const w = moveWhy(s, id); if (w) return w; const l = LAW[id], o = moveOdds(s, id, deal); if (o.with === undefined) return `賛成者が${o.need}人必要。共同で出す党がない`; if (!DEAL[deal]) return '進め方を1つ選ぶ'; if (deal === 'back' && !s.ruling?.length) return 'いまは選べない'; if (deal === 'give' && giveWhy(s, id)) return giveWhy(s, id); const c = 5000; if (deal === 'open') { if (s.cash < c) return '党の資金が足りない'; s.cash -= c; s.voice = { ...s.voice, [id]: Math.min(4, (s.voice?.[id] || 0) + 1) }; }
    s.moved = s.m; const yes = o.party.map(p => rnd(s) < p.p), low = s.seats + sum(yes.map((y, k) => (y ? s.riv[k].seats : 0))), up = s.upper.me + sum(yes.map((y, k) => (y ? s.upper.riv[k] : 0))), pass = low >= MAJ && up > UP / 2, n = nation(s);
    if (deal === 'back') { s.hype -= 0.06; if (s.sold !== s.m) s.sold = s.m; } if (pass) { enact(s, l, deal === 'fix' ? 'talk' : 'full'); const g = deal === 'give'; deed(s, g ? 'give' : l.heat ? 'law' : 'joint', l.name + (g ? '（与党の法律になった）' : l.heat ? '' : '（各党で共同提出）'), id); if (!g) { s.aware = clamp(s.aware + (l.heat ? 0.05 : 0.02), 0, 1); s.hype += l.heat ? 0.12 : 0.04; } } else { s.aware = clamp(s.aware + 0.015, 0, 1); }
    if (s.trust !== undefined || !R.trust) s.trust = clamp((s.trust ?? 0.2) + (pass ? 0.08 : 0.02), 0, 1); return { kind: 'move', id, name: l.name, deal, joint: l.heat === 0, yes, low, up, need: MAJ, upNeed: UP / 2 + 1, lowOk: low >= MAJ, upOk: up > UP / 2, pass, pr: o.pr, glad: l.glad, sad: l.sad };
  }
  // 与党が自分から取り入れる。議員連盟や説明で道をつけた、割れない案だけ。自分の党の名前は残らないが、政策への信頼は上がる
  function adopt(s) {
    if (s.gov || s.ally || !s.seats || !session(s) || !s.ruling?.length) return null; const n = nation(s); for (const id in s.leagues || {}) { const l = LAW[id]; if (l.heat !== 1 || n.laws[id] || (l.no && n.laws[l.no]) || s.leagues[id] < 0.4) continue; const o = moveOdds(s, id, 'give'); if (rnd(s) < 0.04 * o.pr) { enact(s, l, 'talk'); deed(s, 'give', l.name + '（与党の法律になった）', id); s.trust = clamp((s.trust ?? 0.2) + 0.06, 0, 1); return { type: 'gov:adopt', id, name: l.name, k: [...s.ruling].sort((a, b) => s.riv[b].seats - s.riv[a].seats)[0] }; } } return null;
  }
  const deed = (s, kind, text, id) => { (s.deeds = s.deeds || []).push({ m: s.m, kind, text, id, as: s.gov ? 'gov' : s.ally ? 'cab' : 'opp' }); keep(s, id); };
  // 団体との政策協定（s.pacts）。約束した法律が通れば果たし、逆の法律なら破ったことになる。効きは core.js
  function keep(s, id) { for (const p of s.pacts || []) { const want = p.law || p.want, ok = want === id, bad = p.not === id || (LAW[id]?.no && LAW[id].no === want); if (ok || bad) { if (R.pactDone) R.pactDone(s, p, ok); else { p.kept = ok; s.hype += ok ? 0.06 : -0.12; } if (s.gov) pop(s, ok ? 1.5 : -3); } } }
  function field(s, f) { if (!s.ally || s.gov) return '連立に入ると持てる'; if (!FIELD[f]) return '分野を選ぶ'; if (s.seat) return 'もう担当がある'; s.seat = { field: f, since: s.m }; deed(s, 'seat', FIELD[f][0] + 'の担当大臣'); return { kind: 'field', field: f }; }

  // ---- 歴史の評価。何をしたかだけを数え、考え方の良し悪しは点にしない ----
  function record(s, end) {
    const v = s.gov, n = nation(s), f = v.from, y = (s.m - f.m) / 12, grow = y > 0.2 ? (Math.pow(n.gdp / f.gdp, 1 / y) - 1) * 100 : 0, laws = v.laws.length, ratio = n.debt / n.gdp * 100, was = f.debt / f.gdp * 100, built = sum(s.built.map(a => a.filter(b => b.since >= f.m).length));
    // 暮らし・物価・仕事。在任中の平均。暮らし=必要な水準と比べた福祉、物価=2%からの離れ方、仕事=失業率
    const q = v.live, L = q?.n ? { life: (q.life / q.n - 1) * 100, price: q.price / q.n, job: q.job / q.n } : null, live = L ? (clamp(L.life * 1.5, -10, 15) + clamp(8 - q.gap / q.n * 8, -10, 8) + clamp((2.9 - L.job) * 12, -8, 8)) * Math.min(1, y / 4) : 0;
    const names = [[y >= 10, '長く政権を担った政権'], [(n.proj || []).filter(p => p.st === 'win' && p.end >= f.m).length >= 5, '産業を育てた政権'], [y >= 3 && grow >= 4, '経済を成長させた政権'], [y >= 3 && ratio < was - 10, '国の借金を減らした政権'], [y >= 3 && live >= 14, '暮らしを支えた政権'], [laws >= 8, '法律を大きく変えた政権'], [y >= 4, '役目を果たした政権'], [true, '短い任期の政権']];
    return { from: f.m, to: s.m, years: y, grow, live: L, gdp: [f.gdp, n.gdp], ratio: [was, ratio], laws: [...v.laws], built, plans: ['win', 'half', 'lose'].map(z => (n.proj || []).filter(p => p.st === z && p.end >= f.m).length), used: { ...v.used }, name: !end && y < 4 ? '始まったばかりの政権' : names.find(x => x[0])[1], score: Math.max(0, Math.round(y * 8 + clamp((grow - 2.4) * y * 4, -20, 45) + live + laws * 3 + clamp((was - ratio) * 0.6, -20, 30))) };
  }

  // ---- 1か月 ----
  // 法律で家計に直接とどく分（兆円）。社会保障の予算と同じように、暮らしの実感に入れる。支出や値上がりだけを数えると、給付の側が一方的に損になる。大きさは仮の数
  const CARE = { child: 4, free: 1.6, wage: 1.5, equal: 0.7, family: 0.8, zero: 0.6, old70: -2 }, home = n => n.b.life + tideOf(n, 'home') + sum(Object.keys(CARE).map(k => (n.laws[k] ? CARE[k] * (n.laws[k].share ?? 1) : 0)));
  // ---- 政権の柱。発足した時に1つ選ぶ。福祉と財政は、条件がそろった年月だけ信用が積み上がり、支持を支える。数はどれも仮 ----
  // 福祉は「水準・財源・人手」、財政は「借りる額・必要な所を削りすぎない」がそろわないと積み上がらない。だから予算の1つの型を押し続けても続かない
  const PILLARS = { ind: { name: '産業', what: '産業を育て、税収をのばす', hard: '成果が出るまで3〜4年かかる' }, care: { name: '福祉', what: '暮らしの安心で支持を得る', hard: '財源と人手がいる' }, sound: { name: '財政', what: '借金を抑え、信用を高める', hard: '不満が出やすく、伸びも弱い' } };
  const PIL = { top: 16, miss: 0.5, up: 26, down: 14, ind: 3 }, HANDS = { open: 0.22, wage: 0.2, equal: 0.18, rest: 0.18, free: 0.1, child: 0.12 };
  function pillar(s, id = s.gov?.pillar) {
    if (!PILLARS[id]) return null; const n = s.nation, k = books(n), x = k.bond / n.gdp, part = (name, v, hint) => ({ name, v: clamp(v, 0, 1), hint }); let parts = [], goal = 0;
    if (id === 'care') { parts = [part('給付の水準', ((home(n) / n.need.life - 1) * 0.6 + (n.b.loc / n.need.loc - 1) * 0.4) / 0.07, '暮らしと地方の予算をふやす'), part('財源', (0.061 - x) / 0.014, '税率を上げるか、支出を減らす'), part('支える人手', 0.2 + sum(Object.keys(HANDS).map(i => (n.laws[i] ? HANDS[i] : 0))) + 0.8 * Math.log(n.S.edu || 1) - later(n) * 0.045, '働く人をふやす法律を通す')]; goal = parts[0].v * (0.25 + 0.75 * parts[1].v) * (0.2 + 0.8 * parts[2].v); }
    if (id === 'sound') { const low = Math.min(...['life', 'loc', 'edu', 'infra'].map(c => n.b[c] / n.need[c])); parts = [part('借りる額', (0.056 - x) / 0.022, '税収をふやすか、支出を減らす'), part('必要な予算', (low - 0.9) / 0.07, 'いちばん足りない分野に回す')]; goal = parts[0].v * (0.1 + 0.9 * parts[1].v); }
    return { id, ...PILLARS[id], v: id === 'ind' ? null : s.gov.pil || 0, goal, parts, worst: [...parts].sort((a, b) => a.v - b.v)[0] || null };
  }
  const pillarIf = (s, b) => pillar({ ...s, nation: { ...s.nation, b } }), soundAt = s => 0.056 * s.nation.gdp; // 組みかけの予算なら、柱の条件はどうなるか
  const pillarWhy = (s, id) => (!s.gov ? '与党になると選べる' : !PILLARS[id] ? '柱を1つ選ぶ' : s.gov.pillar === id ? 'いまの柱' : s.gov.pillar && s.m - s.gov.pilAt < 24 ? `あと${24 - s.m + s.gov.pilAt}か月は変えられない` : null);
  function setPillar(s, id) { const w = pillarWhy(s, id); if (w) return w; const v = s.gov, had = v.pillar; v.pillar = id; v.pilAt = s.m; v.pil = 0; if (had) pop(s, -4); return { kind: 'pillar', id, had: had || null }; } // 途中で変えると、積み上げは消える
  const aimParts = s => { const v = s.gov, n = s.nation; return { 景気: clamp(6 * (n.g - 0.28 - n.wish * 0.6), -14, 11), 物価: -4 * Math.max(0, n.price - 2.4), 仕事: -3 * Math.max(0, n.jobless - 2.8), 金利: -2 * Math.max(0, n.rate - 3.4), 暮らし: clamp(44 * Math.log(home(n) / n.ref.life) + 28 * Math.log(n.b.loc / n.ref.loc), -16, 12) + clamp(12 * Math.log(home(n) / n.need.life), -8, 5), 足りない予算: -(n.thin || 0), 税: -clamp(n.pain, -9, 16), 政権の柱: v.pillar && v.pillar !== 'ind' ? PIL.top * ((v.pil || 0) - PIL.miss * Math.min(1, ((s.m ?? v.pilAt) - v.pilAt) / 24)) : 0, 政権の疲れ: -v.tired, 最近の出来事: v.glow }; };
  // なぜこの数字か。label と v を足すと、画面に出る数と必ず合う（digits=小数のけた）
  function fit(rows, total, digits = 0) { const u = Math.pow(10, digits), r = rows.map(([label, v]) => ({ label, v: Math.round(v * u), e: v * u })), goal = Math.round(total * u); let d = goal - sum(r.map(x => x.v)); while (d) { const g = Math.sign(d), x = r.reduce((p, q) => ((q.e - q.v) * g > (p.e - p.v) * g ? q : p)); x.v += g; d -= g; } return r.filter(x => x.v).map(x => ({ label: x.label, v: x.v / u })).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)); }
  const RATE = n => { const k = books(n), x = k.bond / n.gdp * 100; return [['もとの水準', 1.7], ['物価の上昇', 0.4 * n.price], ['景気', clamp(n.g - 1, -1, 2) * 0.12], ['国債の残り', Math.max(-10, n.debt / n.gdp * 100 - 166) * 0.022], ['新しい国債の多さ', Math.max(0, x - 5.9) * 0.45 + Math.max(0, x - 6.9) * 0.7], ['市場の信頼', n.risk], ['世界の金利', world(n)]]; };
  function why(s, key, a, k, x) {
    const n = nation(s), v = s.gov; let rows, total, d = 1;
    if (key === 'approve') { if (!v) return null; rows = [['もとの支持', 41], ...Object.entries(aimParts(s))]; total = v.approve; d = 0; rows.push(['これから反映される分', total - sum(rows.map(q => q[1]))]); }
    else if (key === 'chance') { const c = reason(s, a, k, x); rows = [['もとの確率', KIND[k].base - 7], ...Object.entries(c.f).map(([f, z]) => [FACTOR[f], z])]; total = c.p * 100; d = 0; rows.push(['上限と下限', total - sum(rows.map(q => q[1]))]); }
    else if (key === 'rate') { rows = RATE(n); total = n.rate; rows.push(['これから反映される分', total - sum(rows.map(q => q[1]))]); }
    else if (key === 'growth') { const e = n.g - n.rise, inv = Object.keys(n.S).map(c => [CATS[c].name + 'の予算', CATS[c].w * Math.log(Math.max(0.3, n.S[c]))]), raw = sum(inv.map(q => q[1])) + n.pot - (n.tax.corp - 23) * 0.022, full = potential(n) - 0.6 + n.age * 0.0025, m = raw > 0 ? full / raw : 1; rows = [['もとの成長率', 0.6], ['人口の減少', -n.age * 0.0025], ...inv.map(q => [q[0], q[1] * m]), ['法律と公共事業', n.pot * m], ['法人税', -(n.tax.corp - 23) * 0.022 * m], ['成功した産業', n.rise || 0], ['物価', n.price * 0.95]]; total = n.g + n.price * 0.95; rows.push(['目先の景気と金利', total - sum(rows.map(q => q[1]))]); }
    else { const y = n.mark || n, up = taxes(n) - taxes({ ...n, gdp: y.gdp }), ind = clamp(((n.lift || 0) - (y.lift || 0)) * tax1(n), -99, Math.max(0, up)); total = taxes(n); rows = [['消費税', 2.63 * n.tax.cons], ['所得税', 32 * (1 + n.tax.inc / 100)], ['法人税', 29 * n.tax.corp / 23], ['ほかの税', 12.5]]; const m = Math.pow(y.gdp / GDP0, 1.1); rows = rows.map(q => [q[0], q[1] * m]); rows.push(['減税の法律', -(n.cut || 0)]); rows.push(['この1年、産業から', ind], ['この1年、景気と物価から', up - ind]); }
    return { total: Math.round(total * (d ? 10 : 1)) / (d ? 10 : 1), rows: fit(rows, total, d) };
  }
  const aim = s => 41 + sum(Object.values(aimParts(s)));
  function tick(s) {
    const n = nation(s), out = [], k = s.m % 12; if (s.talk && s.m >= s.talk.until) { giveUp(s); out.push({ type: 'gov:lose', why: '連立がまとまらなかった' }); }
    const v = s.gov, bk = month(s, n); out.push(...settle(s)); for (const p of n.proj || []) if (!p.told && fading(n, p)) { p.told = 1; out.push({ type: 'gov:fade', a: p.a, k: p.k, lv: p.lv || 0 }); } if (k === 3) yearly(n); if (!v && k === 3) steward(n); if (!v && !s.won) n.hold = n.hold === undefined ? n.age : n.hold + 1; else if (n.hold === undefined) n.hold = v?.since || 0; // 古い保存は、就任した月から数え直す
    if (s.m % 3 === 0) { n.hist.push([Math.round(n.gdp * 10) / 10, Math.round(n.debt * 10) / 10, v ? Math.round(v.approve) : null]); if (n.hist.length > 120) n.hist.shift(); }
    if (s.m % 36 === 15) out.push({ type: 'gov:upper3' });                 // 参院選の3か月前
    if (!v) { const ad = adopt(s); if (ad) out.push(ad); for (const id in s.leagues || {}) if (n.laws[id]) delete s.leagues[id]; else s.leagues[id] = Math.min(1, s.leagues[id] + 0.015 + 0.02 * trust(s)); out.push(...sideTick(s)); return out; }
    if (v.next && s.m >= v.startAt) { if (k >= 3 && k < 9) for (const c of KEYS) v.next.b[c] *= grow(n, c); start(s); out.push({ type: 'gov:start', n: stock(s) }); }
    if (v.workNext === undefined || v.workNext === null) v.workNext = firstWork(Math.max(v.since ?? 0, s.m - 4));
    if (v.builds?.length) { const left = []; for (const b of v.builds) if (s.m >= b.at) out.push({ type: 'gov:done', a: b.a, kind: b.type }); else left.push(b); v.builds = left; }
    if (k === 7 && s.m >= v.workNext) { v.workNext = s.m + 36; if (!sum(Object.values(v.stock || {}))) v.stock = rights(s, { b: n.b }); v.placeBy = s.m + 4; works(s); out.push({ type: 'gov:work', n: stock(s) }); }
    { const q = v.live = v.live || { n: 0, life: 0, price: 0, gap: 0, job: 0 }; q.n++; q.life += home(n) / n.need.life; q.price += n.price; q.gap += Math.abs(n.price - 2); q.job += n.jobless; }
    const early = s.m - v.from.m < 12; // 最初の1年は期待と注目が残り、少し穏やか
    v.tired = Math.min(72, v.tired + (early ? 0.05 : 0.19)); v.tired = Math.max(v.tired, Math.min(HARD.boreMax, Math.max(0, s.m - v.from.m - 24) / 12 * HARD.bore + Math.max(0, s.m - v.from.m - 168) / 12 * 2) + (v.wear || 0)); // 長い政権への飽き。選挙に勝っても、この分は戻らない
    if (v.pillar && v.pillar !== 'ind') { const g = pillar(s).goal, d = g - (v.pil || 0); v.pil = (v.pil || 0) + d / (d > 0 ? PIL.up : PIL.down); }
    v.glow *= early ? 0.97 : 0.93; if (early) s.aware = Math.max(s.aware, 0.7); { const q = aimParts(s); v.eff = v.eff || { ...q }; for (const x in q) v.eff[x] = (v.eff[x] || 0) + (q[x] - (v.eff[x] || 0)) * 0.13; } v.approve = clamp(v.approve + (aim(s) - v.approve) * 0.13 + (rnd(s) - 0.5) * 1.6, 3, 92); s.mood = clamp((v.approve - 45) * 0.75, -16, 6); // 支持率が追い風と逆風になる
    // 約束を守ると、公約に冷たかった土地でも見直される
    const kept = Object.values(s.kept || {}).filter(x => x === 'kept').length / Math.max(1, s.planks?.length || 1);
    for (let a = 0; a < LAND; a++) { const rural = (1.3 - PREF[a].land) * 1.8, base = clamp(9 * Math.log(n.b.loc / n.need.loc) * rural + Math.min(3, s.built[a].length * 0.35) + kept * Math.max(0, 1 - fitOf(a, s.policy)) * 50, -6, 6); s.areaMood[a] = clamp(s.areaMood[a] + (base - s.areaMood[a]) * 0.05, -12, 12); }
    s.ally = v.clean ? 0 : s.seats * 12;                                // 与党になって増えた党への寄付。国のお金ではない
    if (k === 0) v.asked = [0, 0, 0]; if (k === 0 || k === 9) { v.used = 0; v.rush = 0; out.push({ type: 'gov:session', name: session(s) }); }
    if (k === 2 && v.next && !v.next.ok) { v.next.ok = true; out.push({ type: 'gov:passed', wait: v.next.wait }); } // 3月に国会で成立
    if (k === 11 && !v.next) { v.due = s.m + 2; v.first = false; v.bonus = null; v.spare = payOwed(s); out.push({ type: 'gov:budget' }); }
    if (v.due !== null && s.m >= v.due) { const r = budget(s, draft(s)); if (typeof r === 'string') { v.due = null; pop(s, -6); } out.push({ type: 'gov:auto' }); }
    if (stock(s) && s.m >= v.placeBy) { autoPlace(s); out.push({ type: 'gov:placed' }); }
    out.push(...vowTick(s)); for (const d of n.deals || []) if (s.m === d.at) out.push({ type: 'gov:visit', id: d.id });
    if (v.re && s.m >= v.re.at) { const r = v.re, l = r.tax ? bill(s, { tax: r.tax }) : LAW[r.id], ok = odds(s, r.tax ? { tax: r.tax } : r.id, r.way).low >= 310; if (ok) pop(s, enact(s, l, r.way)); v.re = null; v.last = { kind: 'again', id: r.id, name: l.name, ok, glad: l.glad, sad: l.sad }; out.push({ type: 'gov:again', id: r.id, name: l.name, ok }); }
    if (v.vote && s.m >= v.vote.at) { const l = bill(s, v.vote.id), yes = clamp(l.pub + (v.approve - 48) * 0.28 + (rnd(s) - 0.5) * 8, 20, 80), ok = yes > 50; if (ok) { enact(s, l, 'full'); pop(s, 5); } else pop(s, -4); v.last = { kind: 'ref', id: l.id, name: l.name, yes, ok, glad: ok ? l.glad : l.sad, sad: ok ? l.sad : l.glad }; v.vote = null; out.push({ type: 'gov:ref', id: l.id, yes, ok }); }
    for (const a of [...v.ally]) { a.happy = clamp(a.happy + (v.approve - 40) * 0.03 + 0.2, 0, 100); if (a.happy < 22) { part(s, a.k); out.push({ type: 'gov:part', k: a.k }); } }
    out.push(...reviewTick(s)); out.push(...sideTick(s));
    if (v.wait && s.m >= v.wait.at) out.push(after(s));
    if (v.crisis && s.m >= v.crisis.until) { crisis(s, 2, true); out.push({ type: 'gov:late' }); }
    else if (!v.crisis && !v.wait && s.m - v.quiet > 7 && s.vote - s.m > 1 && rnd(s) < 0.16) { const old = v.seen || [], c = CRISES.filter(x => !old.includes(x.id)).flatMap(x => (x.id === 'sea' && s.world?.gap ? Array(1 + Math.round(s.world.gap * 6)).fill(x) : [x])), d = c[Math.floor(rnd(s) * c.length)]; v.seen = [...old, d.id].slice(-7); v.crisis = { id: d.id, area: d.id === 'chip' ? at(['熊本', '北海道', '宮城', '三重', '岩手'][Math.floor(rnd(s) * 5)]) : d.area ? Math.floor(rnd(s) * LAND) : null, until: s.m + 3 }; if (d.id === 'yen') n.shock += 0.9; if (d.id === 'power') n.shock += 0.4; if (d.id === 'virus') n.dem -= 0.4; if (d.id === 'bank') n.dem -= 0.2; if (d.id === 'quake') { n.dem -= 0.2; mood(s, v.crisis.area, -2); } out.push({ type: 'gov:crisis', id: d.id, area: v.crisis.area, name: d.name }); }
    // 支持を失った時。過半数がなければ不信任案が通り、解散か総辞職（選ばなければ解散）。過半数があれば党内から退陣を求める声が出て、解散・党首の交代・続ける（選ばなければ続ける）
    v.low = v.approve < (hold(s) < MAJ ? 27 : 20) ? v.low + 1 : 0; if (v.low === 4 && s.vote - s.m > 2 && !v.revolt) { v.revolt = s.m + 1; out.push({ type: 'gov:revolt' }); } else if (v.revolt && s.m >= v.revolt) { if (hold(s) >= MAJ) stay(s); else { v.revolt = null; v.low = 0; if (s.vote - s.m > 2) s.vote = s.m + 2; } }
    const log = v.log = v.log || [], pt = { ...v.eff }, old = log[0]; log.push({ a: v.approve, pt }); if (log.length > 4) log.shift(); // 3か月前と比べ、動いた理由を1つ選ぶ
    if (old) { const d = v.approve - old.a, q = Object.keys(pt).map(x => ({ name: x, d: pt[x] - (old.pt[x] || 0) })).filter(x => x.d * d > 0 && Math.abs(x.d) >= 0.5).sort((x, y) => Math.abs(y.d) - Math.abs(x.d)).slice(0, 2); v.why = { d, list: q }; if (d < -5 && q.length && s.m - (v.told ?? -99) > 5) { v.told = s.m; out.push({ type: 'gov:slip', list: q, d }); } }
    v.bond = bk.bond; return out;
  }
  return { enact, SIDE, SIDES, sideNext, sideView, side, REVIEW, REV, revList, revSee, reviewView, review, repeal, month, tideOf, purse, SIT, visitCost, pillarIf, soundAt, PILLARS, pillar, pillarWhy, setPillar, PIL, TRADE, asked, cutOf, mateOf, isTalk, settleWay, shareOf, taste, heads, change, stay, stayCost, hold, inTime, SMALL, giveWhy, TURN, HARD, fading, leagueWhy, league, leagueUp, LCOST, standOwed, standLaw, PREF, main, at, branches, FIELD, DEAL, trust, moveWhy, moveOdds, move, field, deed, why, step, lack, NEED, ready, READY, upperOn, upperHelp, AID, harvest, useFit, fit, KIND, LOCAL, FACTOR, USE, reason, levers, outlook, slots, running, planWhy, plan, useWhy, use, aid, tax1, CATS, KEYS, TAX, BUILD, WANT, STANCE, LAWS, LAW, CRISES, WAYS, TYPES, VOW, vows, vowOf, VISITS, VLAG, visitWhy, visitPlan, visit, deal, WORK, ROLE, choose, works, days, term, wayDays, upperSee, UP, MAJ, nation, potential, books, taxes, look, draft, preset, rights, bondLimit, steward, budgetOpen, budget, stock, worth, autoPlace, session, upHold, bill, odds, lawWhy, law, teach, teachCost, back, backCost, terms, chance, canTalk, talkSum, invite, form, giveUp, part, dissolveWhy, dissolve, resign, answer, crisis, record, aim, aimParts, take, startRuling, afterElection, tick };
})();
if (typeof module !== 'undefined') module.exports = GOV;
