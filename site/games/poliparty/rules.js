// ゲームのルール全部。画面のことは一切知らない。
// state を受け取り、state を書き換えるだけなので、上から読めば仕組みがわかる。

const RULES = (() => {
  const D = typeof DATA !== 'undefined' ? DATA : require('./data.js');
  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const block = id => D.BLOCKS.find(b => b.id === id);
  const PIECES = Object.values(D.PARTS).flat();
  const piece = id => PIECES.find(p => p.id === id);

  // 乱数。種を state に持つので、同じ state からは必ず同じ結果になる
  function rnd(s) {
    s.seed = (s.seed + 0x6d2b79f5) | 0;
    let t = Math.imul(s.seed ^ (s.seed >>> 15), 1 | s.seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  const noise = s => (rnd(s) + rnd(s) + rnd(s) - 1.5) * 2; // だいたい -3〜+3 の山形

  function newGame({ party = '新政党', level = 'normal', home = 'tokyo', seed = Date.now() | 0 } = {}) {
    const blocks = {};
    for (const b of D.BLOCKS) blocks[b.id] = { base: b.id === home ? 25 : 5, cand: 0, seats: 0 };
    blocks[home].cand = blocks[home].seats = 1; // 1議席からのスタート
    const s = {
      party, home, seed, blocks, level,
      week: 1, sinceElection: 0, elections: 0,
      phase: 'normal',      // normal → campaign → result → normal。最後は over
      campaignLeft: 0,
      actions: D.ACTIONS,
      money: D.START[level],
      support: 10,          // 自党の支持率
      cabinet: 45,          // 内閣支持率（野党の時だけ使う）
      pressure: 0,          // 追及で積み上げた政局熱
      evidence: 0,          // 追及に使う証拠
      stock: [], nextId: 1, // つくった政策 { id, parts, name, weeks, last }
      board: [null, null, null, null], // 並べている政策の id。前から2つずつが1セット
      seats: { player: 1, grand: 255, union: 118, logic: 57, edge: 34 },
      ruling: false, partner: null, weeksInPower: 0, wins: 0,
      pace: 2,              // 1ゲームの長さの版。古いセーブを直すのに使う
      news: null, result: null,
      taste: {}, known: {}, // 地域の好みと、それを知っているか
      recipes: [],          // 見つけたかくし味
      trend: null,          // { topic, left } いま流行している関心
      targets: {},          // ライバルが狙っているブロック
    };
    for (const b of D.BLOCKS) {
      s.taste[b.id] = {};
      for (const t in D.TOPICS) s.taste[b.id][t] = Math.max(2, D.TASTE[b.id][t] + Math.round(noise(s) * 3));
    }
    s.known[home] = true;
    retarget(s);
    return s;
  }

  // 古いセーブに、後から増えた項目を足す
  function upgrade(old) {
    if (!old) return old;
    if (!old.pace) { // 1ゲームが約半分の長さになる前のセーブ
      old = { ...old, pace: 2, week: Math.ceil(old.week / 2), sinceElection: Math.floor(old.sinceElection / 2), weeksInPower: Math.floor((old.weeksInPower || 0) / 2), campaignLeft: Math.min(old.campaignLeft, D.CAMPAIGN_WEEKS), news: null };
    }
    if (old.stock) return old;
    const s = { ...newGame({ home: old.home, seed: old.seed }), ...old };
    delete s.policies; delete s.combos; delete s.title; // 前の公約カードは、いまの政策づくりには引き継げない
    if (!old.taste) for (const b of D.BLOCKS) if (old.blocks[b.id].cand || old.blocks[b.id].base > 10) s.known[b.id] = true;
    return s;
  }

  // ---- 計算式（画面にもそのまま表示する） ----

  // 支持率の土台。毎週の支持率はここへ少しずつ戻る
  function supportFloor(s) {
    const fatigue = s.ruling ? s.weeksInPower * 0.5 : 0; // 与党は飽きられていく
    return clamp(12 + s.seats.player * 0.04 - fatigue, 3, 60);
  }

  // 並べられる政策の数
  const slots = s => (s.seats.player >= 50 ? 4 : s.seats.player >= 5 ? 3 : 2);

  // ---- 政策: つくる → 並べる → セットになる ----

  const recipesIn = parts => D.RECIPES.filter(c => c.pair.every(id => parts.includes(id)));
  const autoName = ([who, what, how]) => piece(how).short + piece(who).short + piece(what).short;
  const price = parts => parts.reduce((n, id) => n + (piece(id).cost || 0), 0);
  function partPoints(parts) {
    const out = {};
    for (const t in D.TOPICS) out[t] = parts.reduce((n, id) => n + (piece(id).points[t] || 0), 0);
    return out;
  }
  // 人気。並べて3週で伸びきり、6週目から飽きられていく
  const buzz = m => D.FRESH[m.weeks] || Math.max(D.BUZZ_MIN, 1.15 - (m.weeks - D.FRESH.length + 1) * D.STALE);
  const item = (s, id) => s.stock.find(m => m.id === id) || null;
  const board = s => s.board.slice(0, slots(s)).map(id => (id ? item(s, id) : null));

  // 隣どうし2つで1セット。同じ相手なら喜ばれ、同じ財源だと足りなくなる
  function setsIn(list) {
    const out = [];
    for (let i = 0; i + 1 < list.length; i += 2) {
      const [a, b] = [list[i], list[i + 1]];
      if (!a || !b) continue;
      const same = k => a.parts[k] === b.parts[k];
      let name = 'ふつうのセット', bonus = 0;
      if (same(0) && same(1)) { name = '中身が同じセット'; bonus = -3; }
      else if (same(0)) { name = `${piece(a.parts[0]).name}まるごとセット`; bonus = 3; }
      else if (same(1)) { name = `${piece(a.parts[1]).name}づくしセット`; bonus = 2; }
      if (same(2)) { name = '財源かぶりセット'; bonus -= 3; }
      out.push({ at: i, name, bonus });
    }
    return out;
  }

  // 並べた政策が、各関心に何点効くか
  function points(list) {
    const out = {};
    for (const t in D.TOPICS) out[t] = Math.min(D.TOPIC_MAX, list.reduce((n, m) => n + (m ? partPoints(m.parts)[t] * buzz(m) : 0), 0));
    return out;
  }

  // そのブロックの好み（%）。流行中の関心は比重が増える
  function taste(s, id) {
    const w = { ...s.taste[id] };
    if (s.trend) w[s.trend.topic] += D.TREND;
    const total = sum(w);
    for (const t in w) w[t] = w[t] / total * 100;
    return w;
  }
  // 政策の刺さり = Σ(好みの比重 × 点) × 6 + かくし味 + セットの効果
  function appeal(s, id, list = board(s)) {
    const p = points(list), w = taste(s, id);
    let v = 0;
    for (const t in p) v += w[t] / 100 * p[t];
    return v * D.APPEAL + list.reduce((n, m) => n + (m ? sum(recipesIn(m.parts).map(c => c.bonus)) * buzz(m) : 0), 0) + sum(setsIn(list).map(x => x.bonus));
  }

  // 1つの政策が、先週いくら寄付を集めたか。地盤のある土地で、好みに合うほど集まる
  function sales(s, m, set) {
    const p = partPoints(m.parts), extra = sum(recipesIn(m.parts).map(c => c.bonus)) / D.APPEAL + (set ? set.bonus / D.APPEAL / 2 : 0);
    const by = D.BLOCKS.map(b => {
      const w = taste(s, b.id);
      let fit = extra;
      for (const t in p) fit += w[t] / 100 * p[t];
      return { id: b.id, fit, yen: Math.max(0, fit) * b.smd * s.blocks[b.id].base / 100 * buzz(m) * D.SALES };
    });
    const seen = by.filter(x => s.known[x.id]);
    return { yen: sum(by.map(x => x.yen)), best: by.sort((a, b) => b.yen - a.yen)[0], worst: seen.sort((a, b) => a.fit - b.fit)[0] };
  }

  // ライバルは半分の確率で、自党の一番強い所を奪いに来る
  function retarget(s) {
    const mine = D.BLOCKS.map(b => b.id).sort((a, b) => s.blocks[b].base - s.blocks[a].base)[0];
    for (const r of D.RIVALS) {
      const own = D.BLOCKS.map(b => b.id).sort((a, b) => block(b).lean[r.id] - block(a).lean[r.id]).slice(0, 5);
      s.targets[r.id] = rnd(s) < 0.4 ? mine : own[Math.floor(rnd(s) * own.length)];
    }
  }
  const hunters = (s, id) => D.RIVALS.filter(r => s.targets[r.id] === id);

  function weeklyMoney(s) {
    const n = s.seats.player;
    return {
      '個人寄付・党費': Math.round(s.support * 10),
      '政党交付金（5議席から）': n >= 5 ? n * 25 : 0,
      '並べた政策への寄付': Math.round(sum(board(s).map((m, i, l) => (m ? sales(s, m, setsIn(l).find(q => q.at === i - i % 2)).yen + sum(m.parts.map(id => piece(id).weekly || 0)) : 0)))),
      '事務所の維持費': -40,
      '議員の活動費': -n * 20,
    };
  }
  const sum = o => Object.values(o).reduce((a, b) => a + b, 0);

  // 政局熱(0〜100)。今週末に解散が起きる確率は (熱/100)の3乗
  function heat(s) {
    if (s.ruling) return 0; // 与党の時は自分で決める
    return clamp(s.sinceElection * D.HEAT + Math.max(0, 50 - s.cabinet) * 0.8 + s.pressure, 0, 100);
  }
  function dissolveChance(s) {
    if (s.ruling || s.sinceElection < D.SAFE_WEEKS) return 0;
    if (s.sinceElection >= D.TERM) return 1;
    return (heat(s) / 100) ** 3;
  }

  // ブロックの得票率。自党 = 支持率×0.4 + 地盤×0.15 + 政策の刺さり、残りをライバルが分け合う
  // wind は投票日にだけ吹く全国一律の風（-3〜+3ポイント）
  function shares(s, id, wind = 0) {
    const player = clamp(s.support * D.VOTE_SUPPORT + s.blocks[id].base * D.VOTE_BASE + appeal(s, id) + D.HANDICAP[s.level || 'normal'] + wind, 1, 75);
    const grandWind = s.ruling ? 0.8 : clamp(s.cabinet / 50, 0.7, 1.4); // 内閣が不人気だとGRAND党が弱る
    const mine = points(board(s));
    const w = D.RIVALS.map(r => r.power * block(id).lean[r.id] * (r.id === 'grand' ? grandWind : 1)
      * (s.targets[r.id] === id ? 1.3 : 1)                    // 狙っている所では強い
      * (s.trend && s.trend.topic === r.topic ? 1.2 : 1)      // 得意分野が流行すると強い
      * (1 - Math.max(0, mine[r.topic]) * 0.06));             // 同じ関心を訴える党からは票を奪える
    const total = w.reduce((a, b) => a + b, 0);
    const out = { player };
    D.RIVALS.forEach((r, i) => { out[r.id] = (100 - player) * w[i] / total; });
    return out;
  }

  // ---- 選挙 ----

  // 比例はドント式。候補者が足りない党(自党)は limit で止まる
  function dhondt(votes, seats, limit) {
    const won = Object.fromEntries(Object.keys(votes).map(k => [k, 0]));
    for (let i = 0; i < seats; i++) {
      let best = null;
      for (const k in votes) {
        if (k in limit && won[k] >= limit[k]) continue;
        if (!best || votes[k] / (won[k] + 1) > votes[best] / (won[best] + 1)) best = k;
      }
      won[best]++;
    }
    return won;
  }

  function countBlock(s, id, wind) {
    const b = block(id), sh = shares(s, id, wind), cand = s.blocks[id].cand;
    const smd = { player: 0, grand: 0, union: 0, logic: 0, edge: 0 };
    for (let i = 0; i < b.smd; i++) {
      let best = null, top = -Infinity;
      for (const k in sh) {
        if (k === 'player' && i >= cand) continue; // 候補者のいない区では勝てない
        const v = sh[k] + noise(s) * 3.2;
        if (v > top) { top = v; best = k; }
      }
      smd[best]++;
    }
    const pr = dhondt(sh, b.pr, { player: cand - smd.player }); // 比例は落選した候補者の復活当選
    return { id, share: sh, smd, pr, cand };
  }

  // このブロックに何人まで立てれば、ほぼ全員が通りそうか。
  // 小選挙区で勝てる確率 p と、比例で取れる席数 q から、人数 ≦ q ÷ (1 − p)
  function safeCount(s, id) {
    const sh = shares(s, id), copy = { seed: 777 }, runs = 200;
    let win = 0;
    for (let i = 0; i < runs; i++) {
      const me = sh.player + noise(copy) * 3.2;
      if (D.RIVALS.every(r => me > sh[r.id] + noise(copy) * 3.2)) win++;
    }
    const q = dhondt(sh, block(id).pr, {}).player, p = win / runs;
    return Math.min(block(id).smd, p > 0.98 ? 99 : Math.floor(q / (1 - p)));
  }

  function runElection(s, wind = noise(s)) {
    const blocks = D.BLOCKS.map(b => countBlock(s, b.id, wind));
    const seats = { player: 0, grand: 0, union: 0, logic: 0, edge: 0 };
    for (const r of blocks) for (const k in seats) seats[k] += r.smd[k] + r.pr[k];
    return { blocks, seats, wind };
  }

  // 今すぐ選挙なら何議席か。本番と同じ計算を、向かい風・無風・追い風で回した平均
  function forecast(s, runs = 8) {
    const copy = { ...s, seed: 12345 }, per = {};
    const [low, mid, high] = [-2, 0, 2].map(wind => {
      let total = 0;
      for (let i = 0; i < runs; i++) {
        for (const r of runElection(copy, wind).blocks) {
          const n = (r.smd.player + r.pr.player) / runs;
          if (wind === 0) per[r.id] = (per[r.id] || 0) + n;
          total += n;
        }
      }
      return Math.round(total);
    });
    return { low, mid, high, blocks: per };
  }

  function holdElection(s) {
    const before = s.seats.player, wasRuling = s.ruling;
    const r = runElection(s);
    let refund = 0;
    for (const b of r.blocks) {
      const won = b.smd.player + b.pr.player, mine = s.blocks[b.id];
      const paid = Math.max(0, mine.cand - mine.seats); // 現職は供託金を払っていない扱い
      if (b.share.player >= 10) refund += paid * D.DEPOSIT;
      mine.seats = won;
      mine.cand = Math.min(won, block(b.id).smd); // 当選者は次も立つ
    }
    const n = r.seats.player;
    const subsidy = n * D.SUBSIDY + (n >= 5 ? 3000 : 0); // 助成金
    s.money += refund + subsidy;
    s.seats = r.seats;
    s.elections++;
    s.sinceElection = 0; s.pressure = 0; s.campaignLeft = 0;
    s.cabinet = 45;
    s.partner = null;
    s.result = { ...r, before, wasRuling, refund, subsidy };
    s.phase = n === 0 ? 'over' : 'result';
    setRuling(s, n >= D.MAJORITY);
  }

  function setRuling(s, yes) {
    if (yes) s.wins++;
    s.ruling = yes;
    s.weeksInPower = 0;
  }

  // 過半数に届かない時、組めば届く相手だけが候補。自党が第一党であること
  function partners(s) {
    const n = s.seats.player;
    if (s.phase !== 'result' || s.ruling) return [];
    return D.RIVALS.filter(r => s.seats[r.id] < n && n + s.seats[r.id] >= D.MAJORITY);
  }
  function coalition(s, id) {
    const r = partners(s).find(x => x.id === id);
    if (!r) return '組める相手ではありません';
    if (s.money < r.price) return '協力金が足りません';
    s.money -= r.price;
    s.partner = id;
    setRuling(s, true);
    return null;
  }
  function closeResult(s) {
    if (s.phase !== 'result') return;
    s.phase = 'normal'; s.result = null; s.actions = D.ACTIONS; s.news = null;
  }

  // ---- 1週間の行動 ----
  // can は「できない理由」を返す（できるなら null）。run が実際の処理

  const localGain = (s, id) => (D.WALK + Math.min(5, s.seats.player / 20)) * (1 - s.blocks[id].base / 130);
  const partyGain = s => 1000 + s.seats.player * 25;
  const canField = s => s.phase === 'normal' || s.campaignLeft === D.CAMPAIGN_WEEKS;

  const ACTIONS = {
    local: {
      name: '地域活動', cost: () => 100,
      run(s, { at }) { s.blocks[at].base = Math.min(100, s.blocks[at].base + localGain(s, at)); s.known[at] = true; }, // 足を運ぶと、その土地の好みがわかる
    },
    field: {
      name: '候補者を擁立', cost: (s, { n = 1 }) => n * D.DEPOSIT,
      can(s, { at, n = 1 }) {
        if (!canField(s)) return '公示後は擁立できません';
        if (!Number.isInteger(n) || n < 1) return '人数を選んでください';
        if (s.blocks[at].cand + n > block(at).smd) return '全選挙区に擁立済みです';
      },
      run(s, { at, n = 1 }) { s.blocks[at].cand += n; },
    },
    party: {
      name: '資金パーティー', cost: () => 0,
      run(s) { s.money += Math.round(partyGain(s) * (0.8 + rnd(s) * 0.4)); s.support = Math.max(1, s.support - 0.5); },
    },
    make: {
      name: '政策をつくる', cost: (s, { parts }) => (parts ? price(parts) : 0),
      can(s, { parts, replace }) {
        if (!parts) return null;
        if (parts.length !== 3 || !['who', 'what', 'how'].every((k, i) => D.PARTS[k].some(p => p.id === parts[i]))) return '材料を3つ選んでください';
        if (!replace && s.stock.length >= D.STOCK) return `手元に置けるのは${D.STOCK}つまでです`;
        if (s.stock.some(m => m.id !== replace && m.parts.join() === parts.join())) return '同じ政策がもうあります';
      },
      run(s, { parts, name, replace }) {
        const m = { id: s.nextId++, parts: [...parts], name: (name || '').trim().slice(0, 20) || autoName(parts), weeks: 0, last: null };
        const at = replace ? s.board.indexOf(replace) : s.board.slice(0, slots(s)).findIndex(id => !id);
        if (replace) s.stock = s.stock.filter(x => x.id !== replace);
        s.stock.push(m);
        if (at >= 0) s.board[at] = m.id; // 空いていれば、そのまま並べる
        for (const c of recipesIn(parts)) if (!s.recipes.includes(c.name)) s.recipes.push(c.name);
      },
    },
    probe: {
      name: '疑惑を調査', cost: () => 300,
      can(s) { if (s.ruling) return '与党の間は使えません'; if (s.evidence >= 3) return '証拠は3つまでです'; },
      run(s) { s.evidence++; },
    },
    attack: {
      name: '国会で追及', cost: () => 0,
      can(s) { if (s.ruling) return '与党の間は使えません'; },
      run(s) {
        const hit = s.evidence > 0; // 証拠があれば自動で1つ使う
        if (hit) s.evidence--;
        s.cabinet = clamp(s.cabinet - (hit ? 9 : 2), 5, 90);
        s.support = Math.min(80, s.support + (hit ? 2.5 : 0.5));
        s.pressure += hit ? 14 : 5;
      },
    },
    govern: {
      name: '政権運営に専念', cost: () => 0,
      can(s) { if (!s.ruling) return '与党だけの行動です'; },
      run(s) { s.support = Math.min(80, s.support + 2); },
    },
    speech: {
      name: '街頭演説', cost: () => 0,
      can(s) { if (s.phase !== 'campaign') return '選挙期間だけの行動です'; },
      run(s, { at }) { s.blocks[at].base = Math.min(100, s.blocks[at].base + localGain(s, at) * 1.5); s.support = Math.min(80, s.support + 0.3); },
    },
    ads: {
      name: 'ネット広告', cost: () => 1500,
      can(s) { if (s.phase !== 'campaign') return '選挙期間だけの行動です'; },
      run(s) { s.support = Math.min(80, s.support + 4); },
    },
  };

  function check(s, type, arg = {}) {
    if (s.phase !== 'normal' && s.phase !== 'campaign') return '今は行動できません';
    if (s.actions <= 0) return '今週の行動は使い切りました';
    const a = ACTIONS[type], why = a.can && a.can(s, arg);
    if (why) return why;
    const cost = a.cost(s, arg);
    return cost > 0 && s.money < cost ? '資金が足りません' : null;
  }
  function act(s, type, arg = {}) {
    const why = check(s, type, arg);
    if (why) return why;
    s.money -= ACTIONS[type].cost(s, arg);
    s.actions--;
    ACTIONS[type].run(s, arg);
    return null;
  }

  // 行動回数を使わない操作
  function place(s, at, id) { // 並べる。もう並んでいる政策なら場所を入れかえる
    if (at < 0 || at >= slots(s) || (id && !item(s, id))) return;
    const from = id ? s.board.indexOf(id) : -1;
    if (from >= 0) s.board[from] = s.board[at];
    s.board[at] = id;
  }
  function discard(s, id) {
    s.stock = s.stock.filter(m => m.id !== id);
    s.board = s.board.map(x => (x === id ? null : x));
  }
  function dissolve(s) { // 首相の専権事項
    if (!s.ruling || s.phase !== 'normal') return '解散できるのは首相だけです';
    startCampaign(s);
    return null;
  }
  function startCampaign(s) {
    s.phase = 'campaign'; s.campaignLeft = D.CAMPAIGN_WEEKS; s.actions = D.ACTIONS;
  }

  // ---- 週の終わり ----
  function endWeek(s) {
    if (s.phase !== 'normal' && s.phase !== 'campaign') return;

    // 1. お金
    // 並べた政策の売れ行き。毎週ここが返ってくる
    const list = board(s), sets = setsIn(list), sold = [];
    list.forEach((m, i) => {
      if (!m) return;
      const x = sales(s, m, sets.find(q => q.at === i - i % 2)), yen = Math.round(x.yen * (0.9 + rnd(s) * 0.2));
      sold.push({ id: m.id, name: m.name, parts: m.parts, yen, last: m.last, weeks: m.weeks, best: x.best.id, worst: x.worst && x.worst.fit < 0.6 ? x.worst.id : null });
      m.last = yen; m.weeks++;
    });
    const money = weeklyMoney(s);
    money['並べた政策への寄付'] = sum(sold.map(x => x.yen)) + sum(sold.flatMap(x => x.parts.map(id => piece(id).weekly || 0)));
    s.money += sum(money);

    // 2. 支持率は土台へ、内閣支持率は42%へ、少しずつ戻る
    const from = s.support;
    s.support += (supportFloor(s) - s.support) * 0.12;
    s.cabinet = clamp(s.cabinet + (42 - s.cabinet) * 0.08 + noise(s) * 0.5, 5, 90);
    s.pressure *= 0.9;
    const drift = s.support - from;

    // 3. ニュース
    let event = null;
    if (rnd(s) < 0.45) {
      const pool = D.EVENTS.filter(e => !e.when || e.when === (s.ruling ? 'gov' : 'opp'));
      event = pool[Math.floor(rnd(s) * pool.length)];
      s.support = clamp(s.support + (event.support || 0), 1, 80);
      s.cabinet = clamp(s.cabinet + (event.cabinet || 0), 5, 90);
      s.money += event.money || 0;
    }

    // 4. 流行とライバル。狙われているブロックの地盤は削られる
    let boom = null;
    if (s.trend && --s.trend.left <= 0) s.trend = null;
    if (!s.trend && rnd(s) < 0.2) {
      const keys = Object.keys(D.TOPICS);
      s.trend = { topic: keys[Math.floor(rnd(s) * keys.length)], left: D.TREND_WEEKS };
      boom = s.trend.topic;
    }
    // 評判のいい土地では、政策が口コミで広がって地盤が育つ
    const grew = [];
    for (const b of D.BLOCKS) {
      const f = list.some(Boolean) && D.FAN.find(x => appeal(s, b.id, list) >= x[0]);
      if (f) { s.blocks[b.id].base = Math.min(100, s.blocks[b.id].base + f[1]); grew.push([b.id, f[1]]); }
    }
    for (const b of D.BLOCKS) { // 地盤は放っておくと痩せる
      const m = s.blocks[b.id];
      if (m.base > 5) m.base = Math.max(5, m.base * (1 - D.DECAY[s.level || 'normal']));
    }
    for (const id of Object.values(s.targets)) s.blocks[id].base = Math.max(Math.min(5, s.blocks[id].base), s.blocks[id].base - 1);
    const moved = s.week % D.RETARGET === 0 && s.phase === 'normal';
    if (moved) retarget(s);

    // 5. 時間を進め、解散か投票日かを決める
    s.week++; s.actions = D.ACTIONS;
    if (!s.wins && s.phase === 'normal' && s.week > D.LIMIT[s.level || 'normal']) { s.phase = 'over'; s.over = 'term'; s.news = null; return; }
    let turn = null;
    if (s.phase === 'campaign') {
      s.campaignLeft--;
      if (s.campaignLeft === 0) { s.news = null; holdElection(s); return; }
      turn = 'campaign';
    } else {
      s.sinceElection++;
      if (s.ruling) s.weeksInPower++;
      if (s.sinceElection >= D.TERM) turn = 'term';
      else if (s.ruling && s.support < 15 && rnd(s) < 0.35) turn = 'noconfidence';
      else if (!s.ruling && rnd(s) < dissolveChance(s)) turn = 'dissolved';
      if (turn) startCampaign(s);
    }
    s.news = { grew, sold, sets, money, drift, event, turn, boom, moved };
  }

  // ---- フクロウ。最初の1週間だけ手を教え、あとは状況から気づきを1つ言う（答えは言わない） ----
  function advice(s) {
    const say = (text, type, arg = {}) => (type && !check(s, type, arg) ? { text, type, arg } : { text });
    const name = id => block(id).name;
    if (s.week === 1 && s.actions > 0) {
      const fav = Object.entries(s.taste[s.home]).sort((a, b) => b[1] - a[1])[0][0];
      if (s.actions === 3) {
        const top = k => [...D.PARTS[k]].sort((a, b) => (b.points[fav] || 0) - (a.points[fav] || 0))[0].id;
        const parts = [top('who'), top('what'), 'tour'];
        return say(`${name(s.home)}の人々が欲しいのは「${D.TOPICS[fav]}」じゃ。同じ印の材料で政策をつくるのじゃ。`, 'make', { parts });
      }
      if (s.actions === 2) return say(`次は地元をまわる。土地が黄色く染まるほど、票が増えるぞ。`, 'local', { at: s.home });
      return say('候補者を立てるには金がいる。稼いでおくのじゃ。', 'party');
    }
    const cand = D.BLOCKS.map(b => b.id).filter(id => s.blocks[id].cand > 0);
    const hunted = D.BLOCKS.map(b => b.id).filter(id => s.blocks[id].base >= 20 && hunters(s, id).length >= 1).sort((a, b) => hunters(s, b).length - hunters(s, a).length)[0];
    const list = board(s), bad = list.filter(Boolean).flatMap(m => recipesIn(m.parts)).find(c => c.bonus < 0) || setsIn(list).find(x => x.bonus < 0);
    if (bad) return say(`「${bad.name}」は評判が悪いぞ。材料か並べ方を変えるのじゃ。`);
    if (s.phase === 'campaign' && canField(s)) return say('候補者を立てられるのは今週が最後じゃ。広く薄くか、勝てる所に絞るか。');
    if (s.phase === 'campaign') return say('接戦のブロックはどこじゃ。演説は、あと少しで勝てる所でこそ効く。');
    if (list.some(m => !m)) return say('棚が空いておる。となりと同じ相手に向けた政策なら、セットで喜ばれるぞ。');
    const old = list.find(m => buzz(m) < 0.85);
    if (old) return say(`「${old.name}」は飽きられてきたのう。材料を変えて作り直す頃合いじゃ。`);
    if (s.trend && points(list)[s.trend.topic] < 2) return say(`世間は「${D.TOPICS[s.trend.topic]}」の話でもちきりじゃが、うちの政策は触れておらんな。`);
    const weak = cand.find(id => s.known[id] && s.blocks[id].cand >= 3 && appeal(s, id) < 8);
    if (weak) return say(`${name(weak)}では、いまの政策があまり刺さっておらん。作り直すか、他で戦うか。`);
    if (hunted) return say(`${hunters(s, hunted).map(r => r.name).join('と')}が${name(hunted)}を狙っておる。守るか、手薄になった所を攻めるか。`);
    if (Object.keys(s.known).length < 5) return say('まだ知らない土地が多いのう。うちの政策が刺さる場所は、案外よそにあるかもしれん。');
    if (s.money < 1500) return say('財布が軽い。解散は待ってくれんぞ。');
    return say('笑っている土地はどこじゃ。そこに人を立てるのが近道じゃ。');
  }

  return {
    newGame, act, check, place, discard, dissolve, endWeek, coalition, partners, closeResult,
    supportFloor, slots, weeklyMoney, heat, dissolveChance, shares, dhondt, forecast, safeCount, advice,
    localGain, partyGain, upgrade, points, partPoints, recipesIn, setsIn, board, buzz, price, autoName, piece, taste, appeal, hunters, canField, ACTIONS, block, sum,
  };
})();
if (typeof module !== 'undefined') module.exports = RULES;
