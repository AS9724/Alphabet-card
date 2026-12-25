// 画面だけを担当。ルールは rules.js、数字は data.js。
{
  const D = DATA, R = RULES, SAVE = 'poliparty-re-v1';
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const yen = v => { // 万円 → 読みやすい表記
    const a = Math.abs(Math.round(v)), oku = Math.floor(a / 10000), man = a % 10000;
    return (v < 0 && a ? '−' : '') + (oku ? `${oku}億${man ? man.toLocaleString() + '万' : ''}円` : `${man.toLocaleString()}万円`);
  };
  const sign = (v, unit) => `<b class="num ${v >= 0 ? 'plus' : 'minus'}">${v >= 0 ? '+' : '−'}${unit === '円' ? yen(Math.abs(v)) : Math.abs(v).toFixed(1) + unit}</b>`;
  const names = s => ({ player: s.party, ...Object.fromEntries(D.RIVALS.map(r => [r.id, r.name])) });

  let s = null, at = 'tokyo', count = 1, tool = null, pick = null, note = '', view = null, timer = null;

  // ---- 保存（このブラウザの中だけ） ----
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} };
  const load = () => { try { return R.upgrade(JSON.parse(localStorage.getItem(SAVE))); } catch { return null; } };

  // ---- 絵 ----
  // 関心ごとの印。土地の「欲しいもの」と材料の「効くもの」に同じ印を使うので、見比べればわかる
  const GLYPH = {
    life: 'M12 4 3 12h3v8h12v-8h3z', welfare: 'M12 20S4 14.5 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 5.5-8 11-8 11z',
    industry: 'M3 20V9l6 4V9l6 4V4h5v16z', safety: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', reform: 'M14 2 5 14h6l-2 8 10-13h-7z',
  };
  const mark = (t, cls = '') => `<svg class="t t-${t} ${cls}" viewBox="0 0 24 24" role="img" aria-label="${D.TOPICS[t]}"><path d="${GLYPH[t]}"/></svg>`;
  const pips = pts => Object.entries(pts).filter(([, v]) => v).map(([t, v]) => `<span class="pip${v < 0 ? ' neg' : ''}">${v < 0 ? '−' : ''}${mark(t).repeat(Math.abs(v))}</span>`).join('');
  const PIC = {
    local: '<path d="M3 9l6 1c2 4 5 5 10 6 2 .4 2.5 1.5 2.5 4H3z"/><path d="M11 12l2-2M13.5 14l2-2"/>',
    field: '<circle cx="12" cy="7" r="4"/><path d="M4 21c0-5 3-8 8-8s8 3 8 8z"/><path d="M9 13.5l6 7.5"/>',
    make: '<path d="M4 10c0-4 3.5-6 8-6s8 2 8 6z"/><path d="M3 13h18M4 16h16v1.5a2.5 2.5 0 0 1-2.5 2.5h-11A2.5 2.5 0 0 1 4 17.5z"/>',
    party: '<circle cx="12" cy="12" r="9"/><path d="M8 7l4 5 4-5M12 12v6M8.5 13h7M8.5 15.5h7"/>',
    probe: '<circle cx="10" cy="10" r="6.5"/><path d="M15 15l6 6"/>',
    attack: '<path d="M3 4h18v12h-9l-5 5v-5H3z"/><path d="M12 6.5v4.5M12 13v.6"/>',
    speech: '<rect x="8.5" y="2.5" width="7" height="11" rx="3.5"/><path d="M5 11a7 7 0 0 0 14 0M12 18v4M8 22h8"/>',
    ads: '<rect x="6" y="2" width="12" height="20" rx="2.5"/><path d="M10 9l5 3-5 3z"/>',
    govern: '<path d="M2 21h20M4 21V11h16v10M9 11l3-8 3 8M9 21v-6M15 21v-6"/>',
    dissolve: '<path d="M3 11h18v10H3zM8 11V3h8v8M9 15h6"/>',
  };
  const pic = k => `<svg class="pic" viewBox="0 0 24 24" aria-hidden="true">${PIC[k]}</svg>`;
  // 政策の評判を顔で出す
  const MOOD = [[22, '熱狂的', 'M6 12.5q6 9 12 0z'], [15, '大人気', 'M7 13q5 7 10 0z'], [9, '好評', 'M7 14q5 4 10 0'], [4, 'いまいち', 'M8 15h8'], [-99, '不評', 'M7 17q5-5 10 0']];
  const moodOf = v => MOOD.findIndex(m => v >= m[0]);
  const face = v => { const i = moodOf(v); return `<svg class="face f${i}" viewBox="0 0 24 24" role="img" aria-label="政策は${MOOD[i][1]}"><circle cx="12" cy="12" r="10"/><path class="e" d="${i ? 'M8.5 8v2.5M15.5 8v2.5' : 'M6.5 9.5l2-2 2 2M13.5 9.5l2-2 2 2'}"/><path class="m" d="${MOOD[i][2]}"/></svg>`; };
  const flagOf = (id, label = '') => `<svg class="flag" viewBox="0 0 12 14" role="img" aria-label="${label}"><path d="M1.5 0v14" stroke="currentColor" stroke-width="1.5"/><path class="s-${id}" d="M2 1h9L8.5 4.5 11 8H2z"/></svg>`;
  const flags = id => R.hunters(s, id).map(r => flagOf(r.id, r.name + 'が狙う')).join('');
  const wants = id => { const w = R.taste(s, id); return Object.keys(w).sort((a, b) => w[b] - w[a]).slice(0, 2); };

  // ---- メイン画面 ----
  function draw() {
    if (!s) return;
    if (tool && (R.check(s, tool, { at, n: 1 }) || '').match(/行動|公示|期間/)) tool = pick = null; // 使えなくなった道具は手から離す
    document.body.className = pick ? 'picking' : '';
    drawTop(R.forecast(s)); drawMap(); drawPoster(); drawTray(); drawBar(); drawOwl(); save();
  }

  // 1週目だけ、次に押す場所を光らせる
  let tip = {};
  const lit = type => (tip.type === type && !tool ? ' lit' : '');
  function drawOwl() {
    const a = tool ? (tool === 'field' ? (pick ? '何人立てる？　黄色い印までなら、通りそうじゃ。' : 'どこに立てる？　「あと○人」は通りそうな人数じゃ。') : 'どこへ行く？　地図の土地を押すのじゃ。')
      : s.actions ? note || tip.text : '今週はもう動けん。「今週を終える」を押すのじゃ。';
    $('advice').textContent = a;
    $('do').innerHTML = tool ? '<button data-do="cancel">やめる</button>' : '';
  }

  const narrow = () => innerWidth <= 560;
  function drawTop(f) {
    tip = R.advice(s);
    const p = Math.round(R.dissolveChance(s) * 100), weekly = R.sum(R.weeklyMoney(s)), now = s.seats.player, w = n => n / D.TOTAL * 100;
    const left = D.LIMIT[s.level || 'normal'] - s.week + 1;
    const vote = s.phase === 'campaign' ? ['投票日まで', `あと${s.campaignLeft}週`, s.campaignLeft === D.CAMPAIGN_WEEKS ? '擁立は今週まで' : '擁立は締め切り']
      : s.ruling ? ['次の選挙', `${D.TERM - s.sinceElection}週以内`, '解散はあなた次第']
      : ['次の選挙', s.sinceElection < D.SAFE_WEEKS ? `${D.SAFE_WEEKS - s.sinceElection}週は来ない` : p < 5 ? 'まだ先' : p < 20 ? 'そろそろ' : '近い！', s.sinceElection < D.SAFE_WEEKS ? '今のうちに準備' : `今週の解散 ${p}%`];
    const need = D.MAJORITY - now;
    $('top').innerHTML = `<div class="name"><span class="side${s.ruling ? ' gov' : ''}">${s.ruling ? '与党' : '野党'}</span><h1>${esc(s.party)}</h1><b class="need num">${s.ruling ? (s.partner ? `${names(s)[s.partner]}と連立中` : 'あなたの党が政権') : `与党まであと${need}議席`}</b><span class="when">第${s.week}週${s.wins ? '' : `・残り${left}週`}</span></div>
      <div class="tools"><button data-do="rules" aria-label="しくみ">${narrow() ? '？' : 'しくみ'}</button><button data-do="menu" aria-label="メニュー">${narrow() ? '≡' : 'メニュー'}</button></div>
      <div class="race num"><div class="track"><i class="fc" style="width:${w(f.mid)}%"></i><i class="now" style="width:${w(now)}%"></i><u style="left:${w(D.MAJORITY)}%"></u></div>
        <p><b>いま${now}議席</b><b class="exp">選挙なら ${f.low === f.high ? f.mid : `${f.low}〜${f.high}`}</b><b class="goal2">${D.MAJORITY}で与党</b></p></div>
      <div id="stats" class="num">${[
        ['資金', yen(s.money).replace('円', ''), `毎週 ${weekly >= 0 ? '+' : '−'}${yen(Math.abs(weekly))}`],
        [s.ruling ? '内閣支持率' : '支持率', s.support.toFixed(1) + '%', s.ruling || !s.elections ? '全国の票の土台' : `内閣は ${s.cabinet.toFixed(0)}%`], vote,
      ].map(([a, b, c]) => `<div><span>${a}</span><b>${b}</b><small>${c}</small></div>`).join('')}</div>`;
  }

  const shapes = Object.fromEntries(MAP);
  // 札の位置と、海の上に逃がした札から土地へ引く線
  const SPOT = { hokkaido: [366, 52], tohoku: [316, 152], kitakanto: [408, 190, 326, 234], tokyo: [408, 244, 322, 260], minamikanto: [408, 298, 330, 268], hokuriku: [206, 186, 262, 222], tokai: [326, 352, 268, 278], kinki: [250, 368, 236, 300], chugoku: [140, 250, 172, 282], shikoku: [160, 378, 190, 312], kyushu: [84, 304] };

  // 札の中身。道具を持っている時は「そこで使うとどうなるか」に変わる
  function tag(id) {
    if (tool === 'local' || tool === 'speech') return `<em>地盤+${Math.round(R.localGain(s, id) * (tool === 'speech' ? 1.5 : 1))}</em>`;
    if (tool === 'field') {
      if (!s.known[id]) return '<em class="q">？</em>';
      const n = R.safeCount(s, id) - s.blocks[id].cand;
      return n > 0 ? `<em>あと${n}人</em>` : '<em class="no">賭け</em>';
    }
    return s.known[id] ? `${wants(id).map(t => mark(t)).join('')}${s.board.some(Boolean) ? face(R.appeal(s, id)) : ''}${flags(id)}` : `<em class="q">？</em>${flags(id)}`;
  }
  function drawMap() {
    const X = 44, Y = 0, W = 408, H = 402;
    $('map').innerHTML = `<svg viewBox="${X} ${Y} ${W} ${H}" aria-hidden="true">${D.BLOCKS.map(b => `<g class="blk${b.id === pick ? ' sel' : ''}" data-at="${b.id}">${b.prefs.map(p => `<path d="${shapes[p]}"${p === '沖縄' ? ' transform="translate(60 140) scale(.5)"' : ''} fill="color-mix(in srgb, var(--me) ${Math.round(s.blocks[b.id].base)}%, light-dark(#cfcabb,#4a463d))"/>`).join('')}</g>`).join('')}
      ${Object.values(SPOT).filter(p => p[2]).map(p => `<line x1="${p[0]}" y1="${p[1]}" x2="${p[2]}" y2="${p[3]}"/>`).join('')}</svg>` +
      D.BLOCKS.map(b => {
        const [x, y] = SPOT[b.id], c = s.blocks[b.id].cand;
        return `<button class="mk${tool ? ' aim' : ''}${b.id === pick ? ' sel' : ''}${tip.type === 'local' && tool === 'local' && b.id === s.home ? ' lit' : ''}" id="mk-${b.id}" data-at="${b.id}" style="left:${(x - X) / W * 100}%;top:${(y - Y) / H * 100}%"><b>${b.name}${c ? `<small>${c}人</small>` : ''}${tool === 'local' && !s.known[b.id] ? '<small>？</small>' : ''}</b><span>${tag(b.id)}</span></button>`;
      }).join('');
  }
  // 行動の結果を、その場所から浮かせる
  function pop(where, text) {
    const el = $(where); if (!el) return;
    const p = document.createElement('i'); p.className = 'pop num'; p.textContent = text;
    el.append(p); setTimeout(() => p.remove(), 1400);
  }

  // 政策は3つの材料を重ねた絵で出す
  const lead = id => Object.entries(R.piece(id).points).sort((a, b) => b[1] - a[1])[0][0];
  const stack = (parts, big) => `<span class="stack${big ? ' big' : ''}">${parts.map((id, i) => (id ? `<i class="bg-${lead(id)} l${i}">${big ? R.piece(id).name : ''}</i>` : `<i class="l${i} none">${big ? ['だれに', 'なにを', 'どこのお金で'][i] : ''}</i>`)).join('')}</span>`;
  const pulse = m => (m.weeks < 2 ? ['伸びている', 'up'] : R.buzz(m) >= 1.05 ? ['大人気', 'top'] : R.buzz(m) >= 0.85 ? ['落ち着いた', 'mid'] : ['飽きられ気味', 'old']);
  const trend = (now, was) => (was == null ? '<em class="new">新作</em>' : now > was * 1.03 ? '<em class="plus">▲</em>' : now < was * 0.97 ? '<em class="minus">▼</em>' : '<em>→</em>');

  // 棚。前から2つずつが1セット
  function shelf(cell) {
    const list = R.board(s), sets = R.setsIn(list), out = [];
    for (let i = 0; i < list.length; i += 2) {
      const pair = list.length > i + 1, q = sets.find(x => x.at === i);
      out.push(`<div class="set${pair ? '' : ' solo'}${q && q.bonus ? (q.bonus > 0 ? ' good' : ' bad') : ''}"><small>${q ? `${q.name}${q.bonus ? (q.bonus > 0 ? ' ▲' : ' ▼') : ''}` : pair ? 'セット' : '単品'}</small>${cell(list[i], i)}${pair ? cell(list[i + 1], i + 1) : ''}</div>`);
    }
    return `<div class="shelf2">${out.join('')}</div>`;
  }
  function drawPoster() {
    $('poster').innerHTML = `<h3 class="plain">政策の棚</h3>` + shelf((m, i) => (m
      ? `<button class="slot" data-shelf="${i}">${stack(m.parts)}<b>${esc(m.name)}</b><small class="num st-${pulse(m)[1]}">${m.last == null ? '来週わかる' : yen(m.last)}</small></button>`
      : `<button class="slot empty" data-shelf="${i}"><b>＋</b><span>並べる</span></button>`));
  }

  const tile = (type, name, effect, attr = `data-act="${type}"`) => {
    const a = R.ACTIONS[type], why = a ? R.check(s, type, { at: s.home, n: 1 }) : null, cost = a ? a.cost(s, { n: 1 }) : 0;
    const no = why && !/全選挙区/.test(why); // 本拠地が満員でも、ほかの土地には立てられる
    return `<button class="tile${tool === type ? ' held' : ''}${lit(type)}" id="tile-${type}" ${attr}${no ? ' disabled' : ''}${attr.startsWith('data-tool') ? ` aria-pressed="${tool === type}"` : ''}>${pic(type)}<b>${name}</b><span>${no && s.actions ? `<em class="minus">${why}</em>` : effect}</span><small class="num${cost ? '' : ' free'}">${type === 'make' ? '材料しだい' : cost ? yen(cost) + (type === 'field' ? '／人' : '') : 'タダ'}</small></button>`;
  };
  function drawTray() {
    if (pick) return drawField();
    const war = s.phase === 'campaign', t = [];
    t.push(tile('make', '政策をつくる', '<em class="plus">票と寄付に</em>', 'data-do="make"'));
    if (war) t.push(tile('speech', '演説する', '<em class="plus">地盤 大アップ</em>', 'data-tool="speech"'));
    t.push(tile('local', '地元をまわる', '<em class="plus">地盤アップ</em>', 'data-tool="local"'));
    if (R.canField(s)) t.push(tile('field', '候補者を立てる', '<em class="plus">議席のもと</em>', 'data-tool="field"'));
    t.push(tile('party', 'お金を集める', `<em class="plus">+約${yen(R.partyGain(s))}</em>支持率 −0.5`));
    if (war) t.push(tile('ads', '広告を出す', '<em class="plus">支持率 +4</em>'));
    if (s.ruling) {
      t.push(tile('govern', '政権運営に専念', '<em class="plus">支持率 +2</em>'));
      if (!war) t.push(tile('dissolve', '解散する', '今すぐ選挙へ', 'data-do="dissolve"'));
    } else if (s.elections) {
      t.push(tile('probe', '疑惑を調べる', `証拠 ${'●'.repeat(s.evidence)}${'○'.repeat(3 - s.evidence)}`));
      t.push(tile('attack', '内閣を追及', `<em class="plus">内閣 −${s.evidence ? '9　自党 +2.5' : '2　自党 +0.5'}</em>${s.evidence ? '証拠を1つ使う' : '証拠があると強い'}`));
    }
    if (t.length > 3) document.body.className = 'busy';
    $('tray').innerHTML = `<div class="tiles">${t.join('')}</div>`;
  }
  // 何人立てるか。選挙区を丸で並べ、通りそうな所までを黄色い枠で示す
  function drawField() {
    const b = R.block(pick), c = s.blocks[pick].cand, left = b.smd - c, known = s.known[pick], safe = known ? R.safeCount(s, pick) : 0;
    const can = Math.min(left, Math.floor(s.money / D.DEPOSIT));
    count = Math.max(1, Math.min(count, left || 1));
    const why = R.check(s, 'field', { at: pick, n: count });
    $('tray').innerHTML = `<div class="field"><h3>${b.name}に候補者を立てる</h3>
      <div class="dots" role="img" aria-label="${b.smd}選挙区のうち擁立済み${c}人、追加${count}人${known ? `、通りそうなのは${safe}人まで` : ''}">${Array.from({ length: b.smd }, (_, i) => `<i class="${i < c ? 'on' : i < c + count ? 'new' : ''}${i < safe ? ' safe' : ''}"></i>`).join('')}</div>
      <p>${why ? `<b class="minus">${why}</b>` : !known ? '好みを知らない土地。通るかどうかは賭け' : c + count <= safe ? '<b class="plus">全員通りそう</b>' : `<b class="minus">${c + count - Math.max(safe, c)}人は落ちそう</b>（土地を固めると増える）`}</p>
      <div class="step"><button data-n="-1" aria-label="1人減らす">−</button><b class="num">${count}人</b><button data-n="1" aria-label="1人増やす">＋</button>${known && safe > c && can > 0 ? `<button data-set="${Math.min(safe - c, can)}">通る分</button>` : ''}${can > 1 ? `<button data-set="${can}">最大</button>` : ''}</div>
      <button class="main" data-act="field"${why ? ' disabled' : ''}>${count}人立てる（${yen(count * D.DEPOSIT)}）</button></div>`;
  }
  function drawBar() {
    $('bar').innerHTML = `<div class="ap" role="img" aria-label="今週あと${s.actions}回動ける"><span>今週あと</span>${Array.from({ length: D.ACTIONS }, (_, i) => `<i class="${i < s.actions ? 'on' : ''}"></i>`).join('')}</div>
      <button data-do="end"${s.actions ? '' : ' class="lit"'}>${s.phase === 'campaign' && s.campaignLeft === 1 ? '投票日へ' : '今週を終える'}</button>`;
  }

  // ---- 重ねて出す画面 ----
  function sheet(name, html) {
    view = name; clearInterval(timer);
    $('sheet').innerHTML = html;
    if (!$('dlg').open) $('dlg').showModal();
    $('dlg').scrollTop = 0;
  }
  function close() { view = null; clearInterval(timer); if ($('dlg').open) $('dlg').close(); $('sheet').innerHTML = ''; }

  function showTitle() {
    const old = load();
    sheet('title', `<div class="cover"><h2>PoliParty</h2><p><b>1議席から、233議席へ。</b></p></div>
      <div>${old ? '<div class="btns"><button class="main" data-do="resume">つづきから</button></div>' : ''}
      <label>党名<input id="party" maxlength="20" placeholder="例: オリゴ党" autocomplete="off"></label>
      <label>本拠地（最初の1議席と地盤）<select id="home">${D.BLOCKS.map(b => `<option value="${b.id}"${b.id === 'tokyo' ? ' selected' : ''}>${b.name}（小選挙区${b.smd}）</option>`).join('')}</select></label>
      <label>難しさ<select id="level"><option value="easy" selected>初級（はじめての人に。3億円）</option><option value="normal">中級（5,000万円）</option><option value="hard">上級（1,000万円）</option></select></label>
      <div class="btns"><button class="${old ? '' : 'main'}" data-do="start">はじめから</button></div>
      <a class="home" href="../">← たまごまのトップへ戻る</a></div>`);
  }

  function showRules() {
    sheet('rules', `<div class="head"><h2>しくみ</h2></div><div>
      <p>1週間に3回行動し、「今週を終える」。やがて衆議院が解散され、2週間の選挙戦のあと投票日が来ます。465議席のうち<b>233議席</b>を、党首の任期（初級${D.LIMIT.easy}週・中級${D.LIMIT.normal}週・上級${D.LIMIT.hard}週）のうちに取れば勝ちです。</p>
      <h3>票になるものは3つ</h3>
      <ol><li><b>政策の評判</b>（土地ごと、顔の印）。だれに・なにを・どこのお金で、の3つを重ねてつくる。土地の欲しいものと同じ印が多いほど喜ばれる。</li><li><b>支持率</b>（全国）。追及やニュースで動き、毎週土台へ戻る。</li><li><b>地盤</b>（土地ごと）。地元をまわると育ち、放っておくと痩せる。</li></ol>
      <h3>政策は毎週、寄付も集める</h3>
      <p>棚に並べた政策には、週の終わりに寄付が集まります。3週で人気が伸びきり、6週目から飽きられていきます。材料を変えて作り直すと、また新作です。となりどうしの2つは1セットで、同じ相手や同じ中身なら評判が上がり、同じ財源だと下がります。特定の材料の組み合わせには、かくし味があります。評判のいい土地では、毎週ひとりでに地盤も育ちます。</p>
      <p class="formula">得票率 = 支持率×${D.VOTE_SUPPORT} + 地盤×${D.VOTE_BASE} + 政策の評判${D.HANDICAP[s ? s.level : 'normal'] ? ` ${D.HANDICAP[s ? s.level : 'normal'] > 0 ? '+' : '−'} ${Math.abs(D.HANDICAP[s ? s.level : 'normal'])}（難易度）` : ''}（投票日は風で±3ほど動く）</p>
      <p>候補者のいない選挙区では絶対に勝てません。1人${D.DEPOSIT}万円。</p>
      <h3>ライバルと流行</h3>
      <p>4党はそれぞれ狙う土地（党の色の旗）を持ち、${D.RETARGET}週ごとに狙いを変えます。あなたの一番強い土地にも来ます。相手の得意分野（GRAND党=産業、UNION党=福祉、LOGIC党=改革、EDGE党=暮らし）の印が付いた政策を並べると、その党から票を奪えます。流行した関心は${D.TREND_WEEKS}週のあいだ、全国で比重が増えます。</p>
      <p>小選挙区は1位だけが当選。比例はブロックごとにドント式で配分し、落選した候補者が復活します。</p>
      <h3>解散はいつ来る？</h3>
      <p class="formula">政局熱 = 選挙からの週数×${D.HEAT} + 内閣不人気 + 追及<br>解散確率 = (政局熱 ÷ 100) の3乗</p>
      <p>野党の時は、証拠を集めて追及すれば早められます。与党の時は、好きな週に自分で解散できます。任期は${D.TERM}週です。</p>
      <h3>届かなかった時は連立</h3>
      <p>自党が第一党で、相手と足して233に届くなら、協力金を払って連立政権を組めます。</p>
      <div class="btns"><button class="main" data-do="close">閉じる</button></div></div>`);
  }

  // 土地を押した時の詳しい情報。ここからも、その土地での行動ができる
  function showBlock(id) {
    at = id;
    const b = R.block(id), m = s.blocks[id], nm = names(s), sh = R.shares(s, id), p = R.points(R.board(s)), w = R.taste(s, id), v = R.appeal(s, id), H = R.hunters(s, id);
    const go = (type, label, attr) => { const why = type === 'field' && m.cand < b.smd ? R.check(s, 'field', { at: id, n: 1 }) : R.check(s, type, { at: id, n: 1 }); return `<button class="main" ${attr}${why ? ' disabled' : ''}>${label}${why ? `<br><small>${why}</small>` : ''}</button>`; };
    sheet('block', `<div class="head"><h2>${b.name}</h2><p>小選挙区 ${b.smd}・比例 ${b.pr}　／　地盤 ${Math.round(m.base)}　候補者 ${m.cand}人</p></div><div>
      ${s.known[id] ? `<div><h3>みんなが欲しいもの</h3><div class="tastes">${Object.keys(w).sort((x, y) => w[y] - w[x]).map(t => `<div>${mark(t)}<span>${D.TOPICS[t]}${s.trend && s.trend.topic === t ? '（流行）' : ''}</span><i class="bg-${t}" style="width:${Math.round(w[t])}%"></i><em>${Math.abs(p[t]) > 0.05 ? `政策 ${p[t] > 0 ? '+' : '−'}${Math.abs(p[t]).toFixed(1)}` : ''}</em></div>`).join('')}</div>
        ${s.board.some(Boolean) ? `<p class="moodline">${face(v)}<b>いまの政策は${MOOD[moodOf(v)][1]}</b></p>` : ''}</div>
      <div><h3>いま投票したら</h3>${Object.entries(sh).sort((x, y) => y[1] - x[1]).map(([k, n]) => `<div class="vote"><span>${esc(nm[k])}</span><i class="c-${k}" style="width:${n * 1.6}%"></i><b class="num">${n.toFixed(1)}%</b></div>`).join('')}</div>` : '<p><b>何を欲しがっている土地か、まだわからない。</b>地元をまわるとわかる。</p>'}
      ${H.length ? `<p class="why2">${flags(id)} ${H.map(r => r.name).join('・')}が狙っている。相手が強くなり、地盤が毎週削られる。</p>` : ''}
      <div class="btns">${go('local', `地元をまわる（${yen(100)}）`, 'data-here="local"')}${R.canField(s) ? go('field', '候補者を立てる', 'data-here="field"') : ''}</div>
      <div class="btns"><button data-do="close">地図へ戻る</button></div></div>`);
  }

  // ---- 政策をつくる ----
  // draft: いま重ねている材料。from: 作り直しの元になる政策
  let draft = [null, null, null], from = null, named = '';
  const ROWS = [['who', 'だれに'], ['what', 'なにを'], ['how', 'どこのお金で']];
  function openMake(m) { from = m ? m.id : null; draft = m ? [...m.parts] : [null, null, null]; named = ''; showMake(); }
  function showMake() {
    const top = $('dlg').scrollTop, same = view === 'make', ready = draft.every(Boolean), got = draft.filter(Boolean);
    const next = draft.findIndex(x => !x), why = ready ? R.check(s, 'make', { parts: draft, replace: from }) : null;
    const known = D.BLOCKS.filter(b => s.known[b.id]).sort((a, b) => s.blocks[b.id].base - s.blocks[a.id].base).slice(0, 6); // 地盤のある順
    const old = from && s.stock.find(m => m.id === from);
    // 見つけた物だけ教える。まだ知らないかくし味は、つくってのお楽しみ
    const spice = R.recipesIn(got).filter(c => s.recipes.includes(c.name));
    sheet('make', `<div class="head build"><h2>${old ? '政策を作り直す' : '政策をつくる'}</h2>
      <div class="pan">${stack(draft, true)}<div><b class="mname">${ready ? esc(named || R.autoName(draft)) : got.length ? '……' : '材料を3つ重ねよう'}</b><span>${got.length ? pips(R.partPoints(got)) : ''}</span>${spice.map(c => `<b class="${c.bonus > 0 ? 'good' : 'bad'}">${c.name}</b>`).join('')}</div></div>
      <button class="main${ready && tip.type === 'make' ? ' lit' : ''}" data-do="cook"${ready && !why ? '' : ' disabled'}>${why || (ready ? `これでつくる（${yen(R.price(draft))}）` : `${['だれに', 'なにを', 'どこのお金で'][next]}を選ぶ`)}</button></div><div>
      <div><h3>みんなが欲しいもの</h3><div class="moods">${known.map(b => `<span><b>${b.name}</b>${wants(b.id).map(t => mark(t)).join('')}</span>`).join('')}</div></div>
      ${ROWS.map(([k, label], i) => `<section class="shelf"><h3>${label}</h3><div class="parts">${D.PARTS[k].map(p => `<button class="card${draft[i] === p.id ? ' on' : ''}${tip.type === 'make' && next === i && tip.arg.parts[i] === p.id ? ' lit' : ''}" data-part="${p.id}" data-row="${i}" aria-pressed="${draft[i] === p.id}"><b>${p.name}</b><span>${pips(p.points)}</span>${i ? `<small class="num">${p.cost ? yen(p.cost) : 'タダ'}${p.weekly ? `・毎週 +${yen(p.weekly)}` : ''}</small>` : ''}</button>`).join('')}</div></section>`).join('')}
      ${ready ? `<label>政策の名前（好きに変えてよい）<input id="mname" maxlength="20" placeholder="${esc(R.autoName(draft))}" value="${esc(named)}" autocomplete="off"></label>` : ''}
      ${s.recipes.length ? `<details><summary>見つけたかくし味 ${s.recipes.length}/${D.RECIPES.length}</summary><ul>${D.RECIPES.filter(c => s.recipes.includes(c.name)).map(c => `<li><b class="${c.bonus > 0 ? 'plus' : 'minus'}">${c.name}</b>　${c.pair.map(id => R.piece(id).name).join(' × ')}</li>`).join('')}</ul></details>` : ''}
      <div class="btns"><button data-do="close">やめる</button></div></div>`);
    if (same) $('dlg').scrollTop = top;
  }
  function cook() {
    const had = [...s.recipes], parts = [...draft];
    if (R.act(s, 'make', { parts, name: named, replace: from })) return;
    const m = s.stock[s.stock.length - 1], fresh = R.recipesIn(parts).filter(c => !had.includes(c.name)), on = s.board.indexOf(m.id) >= 0;
    draw(); // 1週目の手本を先へ進めておく
    sheet('cooked', `<div class="head cooked">${stack(parts, true)}<h2>「${esc(m.name)}」完成！</h2></div><div>
      ${fresh.map(c => `<p class="flash">かくし味を発見！「${c.name}」${c.bonus > 0 ? '　全国で評判アップ' : '　うわ、評判ダウン…'}</p>`).join('')}
      <p>${on ? '棚に並べた。<b>売れ行きは、今週を終えるとわかる。</b>' : '棚がいっぱいなので、手元に置いた。'}</p>
      <div class="btns"><button class="main" data-do="close">地図へ戻る</button>${on ? '' : '<button data-shelf="0">棚を入れかえる</button>'}</div></div>`);
  }

  // ---- 棚に並べる ----
  let slot = 0;
  function showShelf() {
    const cur = R.board(s)[slot], rest = s.stock.filter(m => !cur || m.id !== cur.id), full = R.slots(s);
    sheet('shelf', `<div class="head build"><h2>政策の棚</h2>${shelf((m, i) => (m
        ? `<button class="slot${i === slot ? ' cur' : ''}" data-slot="${i}">${stack(m.parts)}<b>${esc(m.name)}</b><small>${pulse(m)[0]}</small></button>`
        : `<button class="slot empty${i === slot ? ' cur' : ''}" data-slot="${i}"><b>＋</b><span>空き</span></button>`))}
      <p>となりどうしが1セット。<b>同じ相手</b>か<b>同じ中身</b>なら喜ばれ、<b>同じ財源</b>だと嫌われる。</p></div><div>
      ${cur ? `<div class="btns"><button class="main" data-do="remake">「${esc(cur.name)}」を作り直す</button><button data-do="off">棚から下ろす</button></div>` : ''}
      <div><h3>${cur ? 'ここに置きかえる' : 'ここに並べる'}</h3><div class="parts">${rest.map(m => `<button class="card" data-put="${m.id}">${stack(m.parts)}<b>${esc(m.name)}</b><span>${pips(R.partPoints(m.parts))}</span><small>${pulse(m)[0]}${s.board.slice(0, full).includes(m.id) ? '・棚にある' : ''}</small></button>`).join('')}
        <button class="card empty" data-do="make"><b>＋</b><span>新しくつくる</span></button></div></div>
      ${rest.some(m => !s.board.includes(m.id)) ? `<details><summary>手元の政策を捨てる（${s.stock.length}/${D.STOCK}）</summary><div class="btns">${rest.filter(m => !s.board.includes(m.id)).map(m => `<button data-trash="${m.id}">${esc(m.name)}を捨てる</button>`).join('')}</div></details>` : ''}
      <p class="calc">棚は5議席で3つ、50議席で4つに増える。並べかえは何度でもタダ。</p>
      <div class="btns"><button data-do="close">地図へ戻る</button></div></div>`);
  }

  const TURN = {
    dissolved: ['総理、衆議院を解散', '政局熱が高まり、総理が解散を断行しました。2週間の選挙戦です。候補者を立てられるのは今週が最後です。'],
    term: ['任期満了、総選挙へ', '衆議院議員の任期が満了しました。2週間の選挙戦です。候補者を立てられるのは今週が最後です。'],
    noconfidence: ['内閣不信任案、可決', '支持率の低迷で不信任案が可決され、総選挙になりました。候補者を立てられるのは今週が最後です。'],
    campaign: ['選挙戦、続く', '各党が最後の訴えを続けています。'],
  };
  function showNews() {
    const n = s.news, t = n.turn && (n.turn !== 'campaign' || !n.event) ? TURN[n.turn] : null, e = n.event;
    const sold = [...n.sold].sort((a, b) => b.yen - a.yen), max = Math.max(1, ...sold.map(x => Math.max(x.yen, x.last || 0))), total = R.sum(n.sold.map(x => x.yen));
    const was = n.sold.reduce((a, x) => a + (x.last || 0), 0);
    const voice = x => (x.worst && x.yen < (x.last ?? x.yen) ? `${R.block(x.worst).name}「うちには関係ないかな」` : `${R.block(x.best).name}「${['これは助かる！', 'こういうのを待ってた', 'わかってるねえ', '近所でも評判だよ'][(x.id + s.week) % 4]}」`);
    const lines = Object.entries(n.money).filter(([, v]) => v).map(([k, v]) => `<div><span>${k}</span>${sign(v, '円')}</div>`).join('');
    const bits = [e && ['support', 'cabinet'].filter(k => e[k]).map(k => `${k === 'cabinet' || s.ruling ? '内閣支持率' : '支持率'} ${sign(e[k], '')}`).join('　'), e && e.money ? `資金 ${sign(e.money, '円')}` : ''].filter(Boolean).join('　');
    sheet('news', `<div class="head"><p><b>第${s.week - 1}週の結果</b></p><p class="big num"><span id="total">${yen(total)}</span></p><p><b>政策に集まった寄付${was ? `　先週は${yen(was)}` : ''}</b></p></div><div>
      ${t ? `<div class="news"><h2>${t[0]}</h2><p>${t[1]}</p></div>` : ''}
      ${sold.length ? `<div class="sold">${sold.map((x, k) => `<div class="sale" style="--d:${k * 0.25}s">${stack(x.parts)}<div><b>${esc(x.name)}</b><span class="bar"><i style="width:${x.yen / max * 100}%"></i></span><small>${pulse(x)[0]}・${voice(x)}</small></div><b class="num">${yen(x.yen)}<br>${trend(x.yen, x.last)}</b></div>`).join('')}</div>` : '<p><b>棚が空っぽ。</b>政策をつくって並べると、毎週ここに寄付が集まる。</p>'}
      <div class="chance"><span>いま選挙なら</span><b class="num">${n.now}議席</b><b class="num ${n.now > n.was ? 'plus' : n.now < n.was ? 'minus' : ''}">${n.now === n.was ? '先週と同じ' : `先週より${n.now > n.was ? '+' : '−'}${Math.abs(n.now - n.was)}`}</b></div>
      ${n.grew.length ? `<p><b class="plus">口コミで地盤アップ</b>　${n.grew.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([id, v]) => `${R.block(id).name}+${v}`).join('、')}${n.grew.length > 5 ? ' ほか' : ''}</p>` : ''}
      ${n.sets.filter(q => q.bonus).map(q => `<p><b class="${q.bonus > 0 ? 'plus' : 'minus'}">「${q.name}」${q.bonus > 0 ? 'が好評。評判も寄付もアップ' : 'は不評。評判も寄付もダウン'}</b></p>`).join('')}
      ${e ? `<div class="news"><b>${e.title}</b>　${bits}<p>${e.text}</p></div>` : ''}
      ${n.boom ? `<p class="flash">${mark(n.boom)} 世間で「${D.TOPICS[n.boom]}」が流行！ ${D.TREND_WEEKS}週のあいだ、この印の政策がよく効く。</p>` : ''}
      ${n.moved ? '<p>ライバルが狙う土地を変えた。地図の旗を見よう。</p>' : ''}
      <details><summary>先週の収支　${sign(R.sum(n.money), '円')}</summary><div class="lines">${lines}</div></details>
      <div class="btns"><button class="main" data-do="close">第${s.week}週をはじめる</button></div></div>`);
    if (total && !matchMedia('(prefers-reduced-motion:reduce)').matches) { // 金額がくるくる上がる
      let k = 0; timer = setInterval(() => { k++; $('total').textContent = yen(total * Math.min(1, k / 18)); if (k >= 18) clearInterval(timer); }, 40);
    }
  }

  function showOver() {
    sheet('over', `<div class="head"><h2>党首の任期満了</h2></div><div>
      <p class="big num">${s.seats.player}<small> 議席</small></p>
      <p>${D.LIMIT[s.level || 'normal']}週で政権に届かず、党首を退任しました。過半数まであと${D.MAJORITY - s.seats.player}議席でした。見つけたかくし味は${s.recipes.length}/${D.RECIPES.length}でした。</p>
      <div class="btns"><button class="main" data-do="title">もう一度はじめる</button></div></div>`);
  }

  // 開票速報。結果は計算済みで、ブロックごとに開けていくだけ
  function showResult(quick) {
    const r = s.result, nm = names(s), order = ['player', 'logic', 'union', 'edge', 'grand'], seats = { player: 0, grand: 0, union: 0, logic: 0, edge: 0 };
    sheet('result', `<div class="head"><h2 id="rh">開票速報</h2></div><div>
      <p class="big num"><span id="rn">0</span><small> 議席（前回 ${r.before}）</small></p>
      <div class="seatbar">${order.map(k => `<i class="c-${k}" id="sb-${k}" style="width:0"></i>`).join('')}</div>
      <div class="goal"><span>過半数 ${D.MAJORITY}</span></div>
      <div class="key num" id="rk"></div>
      <div class="night num" id="rb"></div>
      <div id="rf" style="display:grid;gap:14px"><div class="btns"><button data-do="skip">結果を一度に見る</button></div></div></div>`);
    let i = 0;
    const paint = () => {
      $('rn').textContent = seats.player;
      for (const k of order) $('sb-' + k).style.width = seats[k] / D.TOTAL * 100 + '%';
      $('rk').innerHTML = order.map(k => `<span><i class="c-${k}"></i>${esc(nm[k])} ${seats[k]}</span>`).join('');
      $('rb').innerHTML = r.blocks.map((b, j) => `<div class="${j < i ? '' : 'wait'}"><span>${R.block(b.id).name}</span><b>${j < i ? `${b.smd.player + b.pr.player}${b.pr.player ? `（比例${b.pr.player}）` : ''}` : '開票中'}</b></div>`).join('');
    };
    const open = () => { const b = r.blocks[i++]; for (const k in seats) seats[k] += b.smd[k] + b.pr[k]; };
    const finish = () => {
      clearInterval(timer);
      while (i < r.blocks.length) open();
      paint();
      const n = s.seats.player, P = R.partners(s);
      $('rh').textContent = s.ruling ? (r.wasRuling ? '政権維持' : '政権獲得！') : s.phase === 'over' ? '議席を失った' : r.wasRuling ? '下野' : n > r.before ? '議席を伸ばした' : '伸び悩み';
      $('rf').innerHTML = `<p>${r.wind > 1 ? '追い風' : r.wind < -1 ? '向かい風' : 'ほぼ無風'}の選挙でした（得票率 ${r.wind >= 0 ? '+' : '−'}${Math.abs(r.wind).toFixed(1)}）。${s.phase === 'over' ? 'すべての議席を失い、党は解散しました。' : s.ruling ? `第${s.week}週、${esc(s.party)}が政権を${r.wasRuling ? '守りました' : '握りました'}。このまま続けて、政権をどこまで守れるか挑戦できます。` : `過半数まであと${D.MAJORITY - n}議席。当選者は次の選挙でもそのまま候補者になります。`}</p>
        <div class="lines"><div><span>助成金（議席数に応じる）</span>${sign(r.subsidy, '円')}</div><div><span>供託金の返還</span>${sign(r.refund, '円')}</div></div>
        ${P.map(p => `<div class="act"><h3>${p.name}（${s.seats[p.id]}議席）と連立</h3><p>「${p.line}」</p><button class="main" data-join="${p.id}"${s.money < p.price ? ' disabled' : ''}>${yen(p.price)}</button></div>`).join('')}
        <div class="btns">${s.phase === 'over' ? '<button class="main" data-do="title">もう一度はじめる</button>' : `<button class="${P.length ? '' : 'main'}" data-do="after">${s.ruling ? '政権運営へ' : P.length ? '連立せず野党を続ける' : '次の選挙へ向けて'}</button>`}</div>`;
    };
    showResult.finish = finish;
    paint();
    if (quick || matchMedia('(prefers-reduced-motion:reduce)').matches) finish();
    else timer = setInterval(() => { if (i >= r.blocks.length) return finish(); open(); paint(); if (i >= r.blocks.length) finish(); }, 450);
  }

  // ---- 操作 ----
  const DO = {
    rules: showRules, make() { openMake(); }, cook,
    remake() { openMake(R.board(s)[slot]); },
    off() { R.place(s, slot, null); draw(); showShelf(); }, title: showTitle, menu: showTitle,
    close() { close(); draw(); },
    start() {
      s = R.newGame({ party: $('party').value.trim() || '新政党', home: $('home').value, level: $('level').value });
      at = s.home; count = 1; tool = pick = null; note = ''; close(); draw();
    },
    resume() { s = load(); at = s.home; close(); draw(); after(); },
    cancel() { tool = pick = null; draw(); },
    end() { tool = pick = null; note = ''; const was = R.forecast(s).mid; R.endWeek(s); if (s.news) Object.assign(s.news, { was, now: R.forecast(s).mid }); draw(); after(); },
    dissolve() { R.dissolve(s); close(); draw(); },
    skip() { showResult.finish(); },
    after() { R.closeResult(s); close(); draw(); },
  };
  function after() { // 週が変わった後に出すもの
    if (s.over) showOver(); else if (s.phase === 'result' || s.phase === 'over') showResult(); else if (s.news && s.news.grew) showNews();
  }
  // 土地での行動。結果はその場所に浮かべ、フクロウが一言そえる
  function go(type, id) {
    const from = s.blocks[id].base, fresh = !s.known[id], name = R.block(id).name;
    if (R.act(s, type, { at: id })) return;
    note = fresh && s.known[id] ? `${name}の人々が欲しいのは「${wants(id).map(t => D.TOPICS[t]).join('」と「')}」じゃ！` : `${name}の地盤が${Math.round(from)}から${Math.round(s.blocks[id].base)}になったぞ。`;
    if (s.week === 1) { note = ''; tool = null; } // 1週目は次の手本へ進む
    draw(); pop('mk-' + id, `地盤 +${Math.round(s.blocks[id].base - from)}`);
  }
  const DOMARKS = '[data-do],[data-act],[data-tool],[data-here],[data-at],[data-n],[data-set],[data-part],[data-shelf],[data-slot],[data-put],[data-trash],[data-join]';
  document.addEventListener('click', e => {
    const t = e.target.closest(DOMARKS);
    if (!t) return;
    const d = t.dataset;
    if (d.do) DO[d.do]();
    else if (d.tool) { tool = tool === d.tool ? null : d.tool; pick = null; draw(); }
    else if (d.here) { const id = at; close(); if (d.here === 'field') { tool = 'field'; pick = id; count = 1; draw(); } else go(d.here, id); }
    else if (d.at) {
      if (tool === 'field') { pick = d.at; count = 1; draw(); }
      else if (tool) go(tool, d.at); else showBlock(d.at);
    }
    else if (d.act === 'field') {
      const id = pick, n = count;
      if (!R.act(s, 'field', { at: id, n })) { tool = pick = null; count = 1; note = `${R.block(id).name}に${n}人立てたぞ。`; draw(); pop('mk-' + id, `+${n}人`); }
    }
    else if (d.act) {
      const m = s.money, u = s.support;
      if (R.act(s, d.act)) return;
      note = ''; draw();
      pop('tile-' + d.act, d.act === 'party' ? `+${yen(s.money - m)}` : d.act === 'probe' ? '証拠 +1' : `支持率 +${(s.support - u).toFixed(1)}`);
    }
    else if (d.n) { count = Math.max(1, count + +d.n); drawField(); }
    else if (d.set) { count = +d.set; drawField(); }
    else if (d.part) { const i = +d.row; draft[i] = draft[i] === d.part ? null : d.part; showMake(); }
    else if (d.shelf) { slot = +d.shelf; if (!s.stock.length || (!R.board(s)[slot] && s.stock.every(m => s.board.includes(m.id)))) openMake(); else showShelf(); }
    else if (d.slot) { slot = +d.slot; showShelf(); }
    else if (d.put) { R.place(s, slot, +d.put); draw(); showShelf(); }
    else if (d.trash) { R.discard(s, +d.trash); draw(); showShelf(); }
    else if (d.join) { R.coalition(s, d.join); draw(); showResult(true); }
  });
  document.addEventListener('input', e => { if (e.target.id === 'mname') { named = e.target.value; document.querySelector('.mname').textContent = named.trim() || R.autoName(draft); } });
  $('dlg').addEventListener('cancel', e => { // Escで閉じてよいのは、閉じるボタンのある画面だけ
    if (view === 'result' || view === 'over' || (view === 'title' && !s)) e.preventDefault(); else { view = null; draw(); }
  });

  const boot = data => {
    if (data && data.s) { s = R.upgrade(data.s); at = data.at; draw(); after(); return; }
    s = R.newGame({ seed: 1 }); drawTop(R.forecast(s)); drawMap(); drawPoster(); drawTray(); drawBar(); drawOwl();
    $('key').innerHTML = `<span>${mark('life')} 欲しいもの</span><span>${face(20)} 評判</span><span>${flagOf('grand')} ライバルが狙う</span><span><i class="sw"></i> 地盤</span>`;
    s = null; showTitle();
  };
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => (s ? { s, at } : {}));
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
}
