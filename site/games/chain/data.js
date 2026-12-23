// ゲームの数字はすべてここ。お金の単位は「万円」、1か月は30日。
const DATA = {
  MAJORITY: 233, TOTAL: 465,
  START: 3000,

  // 11の比例ブロック。smd=小選挙区の数, pr=比例の数, lean=ライバル各党の地域での強さ
  BLOCKS: [
    { id: 'hokkaido', name: '北海道', smd: 12, pr: 8, prefs: ['北海道'], lean: { grand: 0.9, union: 1.4, logic: 0.9, edge: 0.7 } },
    { id: 'tohoku', name: '東北', smd: 21, pr: 12, prefs: ['青森', '岩手', '宮城', '秋田', '山形', '福島'], lean: { grand: 1.1, union: 1.2, logic: 0.8, edge: 0.6 } },
    { id: 'kitakanto', name: '北関東', smd: 33, pr: 19, prefs: ['茨城', '栃木', '群馬', '埼玉'], lean: { grand: 1.0, union: 1.0, logic: 1.0, edge: 0.9 } },
    { id: 'minamikanto', name: '南関東', smd: 36, pr: 23, prefs: ['千葉', '神奈川', '山梨'], lean: { grand: 0.9, union: 1.0, logic: 1.2, edge: 1.0 } },
    { id: 'tokyo', name: '東京', smd: 30, pr: 19, prefs: ['東京'], lean: { grand: 0.85, union: 0.9, logic: 1.5, edge: 1.0 } },
    { id: 'hokuriku', name: '北陸信越', smd: 18, pr: 10, prefs: ['新潟', '富山', '石川', '福井', '長野'], lean: { grand: 1.15, union: 1.1, logic: 0.8, edge: 0.6 } },
    { id: 'tokai', name: '東海', smd: 33, pr: 21, prefs: ['岐阜', '静岡', '愛知', '三重'], lean: { grand: 1.0, union: 1.1, logic: 1.0, edge: 0.8 } },
    { id: 'kinki', name: '近畿', smd: 45, pr: 28, prefs: ['滋賀', '京都', '大阪', '兵庫', '奈良', '和歌山'], lean: { grand: 0.85, union: 0.8, logic: 1.0, edge: 2.4 } },
    { id: 'chugoku', name: '中国', smd: 17, pr: 10, prefs: ['鳥取', '島根', '岡山', '広島', '山口'], lean: { grand: 1.25, union: 0.9, logic: 0.8, edge: 0.7 } },
    { id: 'shikoku', name: '四国', smd: 10, pr: 6, prefs: ['徳島', '香川', '愛媛', '高知'], lean: { grand: 1.2, union: 1.0, logic: 0.8, edge: 0.7 } },
    { id: 'kyushu', name: '九州', smd: 34, pr: 20, prefs: ['福岡', '佐賀', '長崎', '熊本', '大分', '宮崎', '鹿児島', '沖縄'], lean: { grand: 1.15, union: 1.0, logic: 0.8, edge: 0.7 } },
  ],

  // 都道府県の小選挙区の数。有権者の多さにもなる
  SMD: { 北海道: 12, 青森: 3, 岩手: 3, 宮城: 5, 秋田: 3, 山形: 3, 福島: 4, 茨城: 7, 栃木: 5, 群馬: 5, 埼玉: 16, 千葉: 14, 神奈川: 20, 山梨: 2, 東京: 30,
    新潟: 5, 富山: 3, 石川: 3, 福井: 2, 長野: 5, 岐阜: 5, 静岡: 8, 愛知: 16, 三重: 4, 滋賀: 3, 京都: 6, 大阪: 19, 兵庫: 12, 奈良: 3, 和歌山: 2,
    鳥取: 2, 島根: 2, 岡山: 4, 広島: 6, 山口: 3, 徳島: 2, 香川: 3, 愛媛: 3, 高知: 2, 福岡: 11, 佐賀: 2, 長崎: 3, 熊本: 4, 大分: 3, 宮崎: 3, 鹿児島: 4, 沖縄: 4 },
  LAND: { 東京: 2, 神奈川: 1.6, 大阪: 1.6, 愛知: 1.4, 埼玉: 1.3, 千葉: 1.3, 京都: 1.3, 兵庫: 1.3, 福岡: 1.3 }, // 家賃の高さ。書いていない県は1

  // power=全国での基礎的な強さ
  RIVALS: [
    { id: 'grand', topic: 'industry', name: 'GRAND党', power: 42, price: 50000, line: '我が党は安定した政権運営を求めます。' },
    { id: 'union', topic: 'welfare', name: 'UNION党', power: 24, price: 20000, line: '働く人々のための政策を確約していただけるなら。' },
    { id: 'logic', topic: 'reform', name: 'LOGIC党', power: 15, price: 30000, line: '合理的な判断を。資金さえあれば協力しましょう。' },
    { id: 'edge', topic: 'life', name: 'EDGE党', power: 11, price: 5000, line: '既得権益をぶっ壊す連立を組みましょう！' },
  ],

  // 有権者の関心ごと。地域ごとに比重が違う
  TOPICS: { life: '暮らし', welfare: '福祉', industry: '産業', safety: '安全', reform: '改革' },

  // 地域の好み（合計100）。ゲーム開始時に少し揺らすので、毎回同じにはならない
  TASTE: {
    hokkaido: { life: 35, welfare: 20, industry: 10, safety: 30, reform: 5 },
    tohoku: { life: 40, welfare: 30, industry: 10, safety: 15, reform: 5 },
    kitakanto: { life: 30, welfare: 15, industry: 40, safety: 10, reform: 5 },
    minamikanto: { life: 15, welfare: 40, industry: 15, safety: 10, reform: 20 },
    tokyo: { life: 10, welfare: 25, industry: 20, safety: 5, reform: 40 },
    hokuriku: { life: 35, welfare: 15, industry: 25, safety: 20, reform: 5 },
    tokai: { life: 15, welfare: 15, industry: 50, safety: 10, reform: 10 },
    kinki: { life: 20, welfare: 10, industry: 20, safety: 5, reform: 45 },
    chugoku: { life: 15, welfare: 25, industry: 20, safety: 35, reform: 5 },
    shikoku: { life: 35, welfare: 40, industry: 10, safety: 10, reform: 5 },
    kyushu: { life: 20, welfare: 20, industry: 15, safety: 40, reform: 5 },
  },

  // 政策の材料。だれに・なにを・どこのお金で、の3つを重ねて1つの政策になる。
  // points=どの関心に何点効くか, cost=つくる費用, monthly=並べている間、毎月入るお金
  PARTS: {
    who: [
      { id: 'family', name: '子育て世帯', short: '子育て', points: { welfare: 2 } },
      { id: 'worker', name: '働く人', short: '働く人の', points: { life: 2 } },
      { id: 'shop', name: '町の会社', short: '町の会社', points: { industry: 2 } },
      { id: 'senior', name: 'お年寄り', short: 'シニア', points: { safety: 1, welfare: 1 } },
      { id: 'youth', name: '若者', short: '若者', points: { reform: 2 } },
      { id: 'farmer', name: '農家と地方', short: '地方', points: { life: 1, safety: 1 } },
    ],
    what: [
      { id: 'tax', name: '減税', short: '減税', points: { life: 2 }, cost: 300 },
      { id: 'free', name: '無償化', short: '無償化', points: { welfare: 2 }, cost: 300 },
      { id: 'invest', name: '投資', short: '投資', points: { industry: 2 }, cost: 300 },
      { id: 'guard', name: '見守り', short: '見守り', points: { safety: 2 }, cost: 300 },
      { id: 'dereg', name: '規制ゼロ', short: '規制ゼロ', points: { reform: 2 }, cost: 300 },
      { id: 'cash', name: '給付金', short: '給付金', points: { life: 1, welfare: 1 }, cost: 100 },
    ],
    how: [
      { id: 'debt', name: '国債', short: '国債で', points: { reform: -1 }, cost: 0 },
      { id: 'casino', name: 'カジノの売上', short: 'カジノで', points: { industry: 1, safety: -1 }, cost: 100, monthly: 60 },
      { id: 'cut', name: '議員の定数削減', short: '身を切る', points: { reform: 1 }, cost: 300 },
      { id: 'corp', name: '大企業の税金', short: '大企業の金で', points: { welfare: 1, industry: -1 }, cost: 200 },
      { id: 'tour', name: '観光税', short: '観光税で', points: { life: 1 }, cost: 300 },
    ],
  },

  // かくし味。1つの政策に2つの材料がそろうと、全国の評判が bonus だけ動く。つくるまで画面には出ない
  RECIPES: [
    { pair: ['family', 'free'], name: '子育て革命', bonus: 2 },
    { pair: ['worker', 'cash'], name: '手取りアップ', bonus: 3 },
    { pair: ['shop', 'tax'], name: '商店街の逆襲', bonus: 3 },
    { pair: ['farmer', 'invest'], name: 'スマート農業', bonus: 3 },
    { pair: ['senior', 'guard'], name: 'おせっかい見守り隊', bonus: 2 },
    { pair: ['youth', 'invest'], name: '起業し放題', bonus: 3 },
    { pair: ['tax', 'cut'], name: 'まず自分が身を切る', bonus: 2 },
    { pair: ['invest', 'tour'], name: '観光立国', bonus: 2 },
    { pair: ['family', 'casino'], name: '子どもにカジノの金', bonus: -4 },
    { pair: ['guard', 'casino'], name: '見守りながらカジノ', bonus: -4 },
    { pair: ['tax', 'debt'], name: 'ツケは将来へ', bonus: -3 },
    { pair: ['free', 'debt'], name: '財源はどこ？', bonus: -3 },
    { pair: ['senior', 'dereg'], name: 'ついていけない', bonus: -3 },
    { pair: ['shop', 'corp'], name: '会社いじめと誤解', bonus: -2 },
  ],

  // 支部の大きさ。cap=入れる党員の数, rent=毎月の家賃, cost=出す・増築する費用, desks=置ける人数
  LEVELS: [
    { name: '小さな事務所', cap: 600, rent: 25, cost: 300, desks: 1 },
    { name: '駅前の支部', cap: 2000, rent: 90, cost: 1000, desks: 2 },
    { name: '自社ビル', cap: 5500, rent: 260, cost: 3500, desks: 3 },
    { name: 'タワー本部', cap: 15000, rent: 700, cost: 10000, desks: 4 },
  ],
  VOTERS: 1000,       // 小選挙区1つあたりの、党員になりうる人数
  GIVE: 0.26,         // 党員1人が毎月くれる寄付
  SPEED: 0.022,       // 党員が目標の人数へ近づく速さ（1日）
  DEMAND: 7,          // 政策の刺さり1点で増える、支持の割合（%）
  EMPTY: 0.4,         // 人がいない支部の働き
  SEAT_PAY: 12,       // 議員1人につき毎月入る交付金

  // 人の得意分野。star 1つあたりの効き目
  JOBS: {
    talk: { name: '演説', text: '入りたい人が増える', per: 2.5 },
    fund: { name: '金集め', text: '寄付が増える', per: 9 },
    walk: { name: '地元回り', text: '早く増える', per: 30 },
  },
  SALARY: [0, 25, 35, 48, 64, 84], // star ごとの給料
  GROW_DAYS: 540,     // この日数働くと star が1つ増える

  DEV_DAYS: 20,       // 政策の開発にかかる日数
  FRESH_UP: 40,       // 新しい政策の人気が伸びきるまでの日数
  FRESH_KEEP: 150,    // ここまでは人気が続く
  FRESH_DOWN: 0.0022, // その後、1日に落ちる人気
  FRESH_MIN: 0.45,
  STOCK: 10,
  SLOTS: [[0, 2], [2500, 3], [12000, 4]], // 党員が何人で、棚がいくつになるか

  FIRST_ELECTION: 330, ELECTION_GAP: [330, 480], NOTICE: 30, // 選挙の間隔と、解散から投票までの日数
  TREND_DAYS: 120, TREND: 20,
  BROKE_DAYS: 90,     // 赤字残高がこの日数続くと倒産

  // 次の目標。上から順に出る
  GOALS: [
    { text: '支部に人を置く', done: s => Object.values(s.offices).some(o => o.staff.length) },
    { text: '政策を2つ並べる', done: s => s.menu.filter(Boolean).length >= 2 },
    { text: '3つの県に支部を出す', done: s => Object.keys(s.offices).length >= 3 },
    { text: '党員2,500人（棚が3つになる）', done: s => s.peak >= 2500 },
    { text: '選挙で10議席', done: s => s.best >= 10 },
    { text: '10の県に支部を出す', done: s => Object.keys(s.offices).length >= 10 },
    { text: '選挙で50議席', done: s => s.best >= 50 },
    { text: '党員3万人', done: s => s.peak >= 30000 },
    { text: '選挙で第一党', done: s => s.first },
    { text: '233議席で与党になる', done: s => s.best >= 233 },
  ],
  NAMES: ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村', '小林', '加藤', '吉田', '山田', '松本', '井上', '木村', '林', '清水', '山崎', '森', '池田', '橋本', '石川', '前田', '藤田', '岡田', '長谷川', '村上', '近藤', '坂本', '遠藤'],
  NEWS: [
    { text: 'テレビ討論で党首が好評', members: 0.06 },
    { text: '党幹部の失言が報じられた', members: -0.07 },
    { text: '経済団体から献金', money: 0.5 },
    { text: '事務所の書類ミスで罰金', money: -0.3 },
    { text: 'SNSで支部の活動が話題に', members: 0.05 },
  ],
};
if (typeof module !== 'undefined') module.exports = DATA;
