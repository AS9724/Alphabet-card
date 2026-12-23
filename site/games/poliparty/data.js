// ゲームの数字はすべてここ。バランス調整はこのファイルだけで済む。
// お金の単位は「万円」。

const DATA = {
  MAJORITY: 233,
  TOTAL: 465,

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

  // power=全国での基礎的な強さ。price=連立の協力金（原作と同額）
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
  // points=どの関心に何点効くか, cost=つくる費用, weekly=並べている間、毎週入るお金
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
      { id: 'casino', name: 'カジノの売上', short: 'カジノで', points: { industry: 1, safety: -1 }, cost: 100, weekly: 60 },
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
  FRESH: [0.7, 0.95, 1.15, 1.15, 1.15], // 並べてからの週ごとの人気。このあとは毎週 STALE ずつ飽きられる
  STALE: 0.07,
  BUZZ_MIN: 0.35,
  STOCK: 8,           // 手元に置ける政策の数
  SALES: 5,           // 政策の寄付額 = 有権者 × 地盤 × 刺さり × 人気 × この値

  // when: 'opp'=野党の時だけ, 'gov'=与党の時だけ, 省略=いつでも
  EVENTS: [
    { title: '経済団体からの大型献金', text: '主要な経済団体が我が党の政策を支持し、政治資金が提供されました。', support: 1, money: 1500 },
    { title: '経済団体との交渉決裂', text: '政策調整が難航し、今後の支援体制に不透明感が出ています。', support: -1, money: -300 },
    { title: '党幹部の失言報道', text: '不適切な発言がSNSで拡散され、批判が集中しています。', support: -2.5 },
    { title: '収支報告書の不備', text: '公設秘書による収支報告のミスが指摘され、説明責任を問われています。', support: -1.5, money: -300 },
    { title: '討論番組で党首が好評', text: '落ち着いた受け答えが話題になり、支持が広がっています。', support: 2 },
    { title: '内閣の失言問題', text: '政府高官の発言が波紋を広げ、内閣責任を問う声が上がっています。', cabinet: -5, when: 'opp' },
    { title: '株価の下落続く', text: '政府への経済失策批判が強まっています。', cabinet: -4, when: 'opp' },
    { title: '好景気で内閣に追い風', text: '現政権の経済運営が評価されています。', cabinet: 4, when: 'opp' },
    { title: '好景気が続く', text: '現政権の経済運営能力が評価されています。', support: 2, when: 'gov' },
    { title: '政権を揺るがす疑惑', text: '閣僚と特定団体との不透明な関係がスクープされました。', support: -4, when: 'gov' },
  ],

  START: { easy: 30000, normal: 5000, hard: 1000 }, // 原作の難易度と同額
  VOTE_SUPPORT: 0.4,  // 得票率 = 支持率×この値 + 地盤×下の値 + 政策の刺さり
  VOTE_BASE: 0.15,
  APPEAL: 6,          // 刺さり = 好みの比重 × 政策の点 × この値
  TOPIC_MAX: 5,       // 同じ関心に積める点の上限
  TREND_WEEKS: 7,    // 流行が続く週数
  TREND: 20,          // 流行した関心の比重に足す値
  DECAY: { easy: 0.02, normal: 0.035, hard: 0.045 }, // 地盤が毎週痩せる割合
  HANDICAP: { easy: 1, normal: -0.5, hard: -3.5 }, // 難易度ごとに、自党の得票率へ足す値
  LIMIT: { easy: 72, normal: 56, hard: 48 }, // 党首の任期（週）。これまでに政権を取れなければ終わり
  DEPOSIT: 600,       // 供託金（1人）
  SUBSIDY: 220,      // 選挙後にもらえる助成金（1議席）。原作は4000で、1回勝つと資金難が消えていた
  ACTIONS: 3,         // 1週間の行動回数
  CAMPAIGN_WEEKS: 2,  // 選挙戦の長さ
  TERM: 24,           // 任期（週）
  SAFE_WEEKS: 6,      // 選挙からこの週数は解散が起きない
  HEAT: 2.6,          // 政局熱が1週間に上がる量
  RETARGET: 3,        // ライバルが狙う土地を変える間隔（週）
  WALK: 9,            // 地元をまわった時に育つ地盤
  FAN: [[22, 1.5], [15, 1], [9, 0.5]], // 評判がこの値以上の土地は、毎週ひとりでに地盤が育つ
};
if (typeof module !== 'undefined') module.exports = DATA;
