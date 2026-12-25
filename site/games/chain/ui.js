// 画面だけを担当。ルールは rules.js、数字は data.js。
{
  const D = DATA, R = RULES, SAVE = 'poliparty-chain-v1';
  const $ = id => document.getElementById(id);
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const yen = v => { const a = Math.abs(Math.round(v)), oku = Math.floor(a / 10000), man = a % 10000; return (v < 0 && a ? '−' : '') + (oku ? `${oku}億${man && oku < 10 ? man.toLocaleString() + '万' : ''}円` : `${man.toLocaleString()}万円`); };
  const plus = v => `<b class="num ${v >= 0 ? 'plus' : 'minus'}">${v >= 0 ? '+' : '−'}${yen(Math.abs(v))}</b>`;
  const ppl = v => Math.round(v).toLocaleString() + '人';
  const date = d => `${Math.floor(d / 360) + 1}年目 ${Math.floor(d % 360 / 30) + 1}月${d % 30 + 1}日`;
  const names = s => ({ player: s.party, ...Object.fromEntries(D.RIVALS.map(r => [r.id, r.name])) });

  let s = null, tab = 'office', at = null, speed = 0, held = 0, chart = 'member', logs = [], view = null, timer = null, fore = 0;
  const save = () => { try { localStorage.setItem(SAVE, JSON.stringify(s)); } catch {} };
  const load = () => { try { const o = JSON.parse(localStorage.getItem(SAVE)); return o && o.v === 1 ? o : null; } catch { return null; } };

  // ---- 絵 ----
  const GLYPH = { life: 'M12 4 3 12h3v8h12v-8h3z', welfare: 'M12 20S4 14.5 4 9a4 4 0 0 1 8-1.5A4 4 0 0 1 20 9c0 5.5-8 11-8 11z', industry: 'M3 20V9l6 4V9l6 4V4h5v16z', safety: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6z', reform: 'M14 2 5 14h6l-2 8 10-13h-7z' };
  const mark = t => `<svg class="t t-${t}" viewBox="0 0 24 24" role="img" aria-label="${D.TOPICS[t]}"><path d="${GLYPH[t]}"/></svg>`;
  const pips = pts => Object.entries(pts).filter(([, v]) => v).map(([t, v]) => `<span class="pip${v < 0 ? ' neg' : ''}">${v < 0 ? '−' : ''}${mark(t).repeat(Math.abs(v))}</span>`).join('');
  const wants = p => { const w = R.taste(s, p); return Object.keys(w).sort((a, b) => w[b] - w[a]).slice(0, 2).map(mark).join(''); };
  const lead = id => Object.entries(R.piece(id).points).sort((a, b) => b[1] - a[1])[0][0];
  const stack = (parts, big) => `<span class="stack${big ? ' big' : ''}">${parts.map((id, i) => (id ? `<i class="bg-${lead(id)} l${i}">${big ? R.piece(id).name : ''}</i>` : `<i class="l${i} none">${big ? ['だれに', 'なにを', 'どこのお金で'][i] : ''}</i>`)).join('')}</span>`;
  // 支部の建物。大きくするほど背が伸びる
  const HOUSE = ['M4 22V12l8-6 8 6v10z', 'M4 22V8h16v14zM2 8h20V5H2z', 'M5 22V4h14v18z', 'M7 22V6l5-5 5 5v16zM2 22V13h5v9zM17 22V13h5v9z'];
  const house = lv => `<svg class="house" viewBox="0 0 24 24" aria-hidden="true"><path d="${HOUSE[lv]}"/><path class="win" d="${['M10 22v-6h4v6z', 'M7 11h4v4H7zM13 11h4v4h-4zM10 22v-5h4v5z', 'M8 7h3v3H8zM13 7h3v3h-3zM8 12h3v3H8zM13 12h3v3h-3zM10 22v-5h4v5z', 'M10 8h4v2h-4zM10 12h4v2h-4zM10 16h4v2h-4z'][lv]}"/></svg>`;
  const HAIR = ['M5 11C4 3 20 3 19 11c-3-3-11-3-14 0z', 'M4 14C2 1 22 1 20 14l-2-4c-4 0-8-1-9-3-1 2-2 3-3 4z', 'M5 10c1-7 13-7 14 0-5-1-7-3-8-3s-3 2-6 3z', 'M4 18C1 1 23 1 20 18l-2-1V9c-4 1-9 0-12-1v9z'];
  const who = x => `<svg class="who" viewBox="0 0 24 24" aria-hidden="true"><path class="suit j-${x.job}" d="M2 24c0-5 4-7 10-7s10 2 10 7z"/><circle cx="12" cy="11" r="7" fill="${['#ffd9b3', '#f3c398', '#e0a878'][x.look % 3]}"/><path d="${HAIR[x.look % 4]}" fill="${['#2b2118', '#5a3a22', '#111', '#8a8a8a'][(x.look >> 2) % 4]}"/><path d="M9.5 11.5v1M14.5 11.5v1M10 15q2 1.5 4 0" stroke="#17150f" stroke-width="1" fill="none" stroke-linecap="round"/></svg>`;
  const stars = n => `<span class="stars" role="img" aria-label="星${n}">${'★'.repeat(n)}<i>${'★'.repeat(5 - n)}</i></span>`;
  const ICON = { office: HOUSE[1], policy: 'M4 10c0-4 3.5-6 8-6s8 2 8 6zM3 12h18v3H3zM4 17h16c0 2-1 3-3 3H7c-2 0-3-1-3-3z', stats: 'M3 21V11h4v10zM10 21V3h4v18zM17 21V8h4v13z' };
  const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[k]}"/></svg>`;
  const mood = m => (m.days < D.FRESH_UP ? ['新作・伸びている', 'up'] : R.buzz(m) > 1.1 ? ['大人気', 'up'] : R.buzz(m) > 0.8 ? ['落ち着いた', ''] : ['飽きられている', 'old']);

  // ---- 地図 ----
  const X = 60, W = 380, H = 402, center = {};
  for (const [name, d] of MAP) { // 札を置く場所。一番大きい陸地の真ん中
    const big = d.split(/(?=M)/).map(q => (q.match(/-?[\d.]+/g) || []).map(Number)).sort((a, b) => b.length - a.length)[0], xs = big.filter((_, i) => i % 2 === 0), ys = big.filter((_, i) => i % 2);
    let x = (Math.min(...xs) + Math.max(...xs)) / 2, y = (Math.min(...ys) + Math.max(...ys)) / 2;
    if (name === '沖縄') { x = x * 0.5 + 60; y = y * 0.5 + 140; }
    center[name] = [x, y];
  }
  function buildMap() {
    $('map').innerHTML = `<svg viewBox="${X} 0 ${W} ${H}" role="group" aria-label="日本地図">${MAP.map(([n, d]) => `<path id="p-${n}" data-at="${n}" d="${d}"${n === '沖縄' ? ' transform="translate(60 140) scale(.5)"' : ''}><title>${n}</title></path>`).join('')}</svg><div id="pins"></div>`;
  }
  function drawMap() {
    for (const [n] of MAP) {
      const el = $('p-' + n), v = R.support(s, n);
      el.style.fill = `color-mix(in srgb, var(--me) ${Math.round(Math.min(100, v * 2.6))}%, light-dark(#cfcabb,#4a463d))`;
      el.classList.toggle('sel', n === at);
    }
    $('pins').innerHTML = Object.entries(s.offices).map(([p, o]) => {
      const full = D.LEVELS[o.lv + 1] && s.money >= R.cost.grow(s, p) && o.members > D.LEVELS[o.lv].cap * 0.93 && R.demand(s, p) / 100 * R.crowd(p) > D.LEVELS[o.lv].cap * 1.2;
      return `<button class="pin lv${o.lv}${p === at ? ' sel' : ''}" id="pin-${p}" data-at="${p}" aria-label="${p}の支部" style="left:${(center[p][0] - X) / W * 100}%;top:${center[p][1] / H * 100}%">${house(o.lv)}${!o.staff.length || full ? `<b class="bang">!</b>` : ''}</button>`;
    }).join('');
  }
  function pop(id, html, cls = '') {
    const el = $(id); if (!el) return;
    const p = document.createElement('i'); p.className = 'pop num ' + cls; p.innerHTML = html; el.append(p); setTimeout(() => p.remove(), 1500);
  }

  // ---- 上と下 ----
  function drawTop() {
    const n = s.seats.player, w = v => v / D.TOTAL * 100, left = s.vote - s.day;
    $('top').innerHTML = `<div class="name"><span class="side${s.ruling ? ' gov' : ''}">${s.ruling ? '与党' : '野党'}</span><b class="need num">${s.ruling ? 'あなたの党が政権' : `与党まであと${D.MAJORITY - n}議席`}</b><span class="party">${esc(s.party)}</span></div>
      <div class="tools"><button data-do="help" aria-label="遊び方">？</button><button data-do="menu" aria-label="メニュー">≡</button></div>
      <div class="race num"><div class="track"><i class="fc" style="width:${w(fore)}%"></i><i class="now" style="width:${w(n)}%"></i><u style="left:${w(D.MAJORITY)}%"></u></div><p><b>いま${n}議席</b><b>選挙なら約${fore}</b><b class="goal2">${D.MAJORITY}で与党</b></p></div>
      <div id="stats" class="num"><div><span>資金</span><b id="l-money"></b><small id="l-profit"></small></div><div><span>党員</span><b id="l-member"></b><small>支部 ${Object.keys(s.offices).length}か所</small></div>
      <div${s.called ? ' class="hot"' : ''}><span>${s.called ? '投票日まで' : '次の選挙'}</span><b id="l-vote"></b><small>${s.called ? '支部をかためよう' : left < 90 ? 'そろそろ来そう' : '日付は秘密'}</small></div></div>`;
    live();
  }
  const profit = () => R.sum(Object.keys(s.offices).map(p => R.sum(R.money(s, p)))) + s.seats.player * D.SEAT_PAY;
  function live() { // 毎日動く数字だけを書きかえる
    const set = (id, v) => { const e = $(id); if (e && e.textContent !== v) e.textContent = v; };
    const p = profit();
    set('l-money', yen(s.money).replace('円', '')); $('l-money').classList.toggle('minus', s.money < 0);
    set('l-profit', `毎月 ${p >= 0 ? '+' : '−'}${yen(Math.abs(p))}`);
    set('l-member', ppl(R.total(s)));
    set('l-vote', s.called ? `あと${s.vote - s.day}日` : s.vote - s.day < 90 ? '近い' : 'まだ先');
    set('date', date(s.day));
    const o = at && s.offices[at];
    if (o && $('g-now')) { set('g-now', ppl(o.members)); $('g-bar').style.width = o.members / D.LEVELS[o.lv].cap * 100 + '%'; }
    if (s.dev) { set('dev-left', `完成まで${s.dev.left}日`); const b = $('dev-bar'); if (b) b.style.width = (1 - s.dev.left / D.DEV_DAYS) * 100 + '%'; }
  }
  function drawBar() {
    $('bar').innerHTML = `<b class="num" id="date">${date(s.day)}</b><div class="speeds" role="group" aria-label="時間の速さ">${[['Ⅱ', '止める'], ['▶', '進める'], ['▶▶', '速く'], ['▶▶▶', 'もっと速く']].map(([t, n], i) => `<button data-speed="${i}" aria-label="${n}" aria-pressed="${speed === i}"${!speed && i === 1 && s.day < 3 && s.stock.length + !!s.dev ? ' class="lit"' : ''}>${t}</button>`).join('')}</div>`;
  }
  // いま手を打てる所を札で出す。押すとそこへ飛ぶ
  function todos() {
    const out = [], O = Object.entries(s.offices), empty = O.find(([, o]) => !o.staff.length), list = R.menu(s);
    if (!s.stock.length && !s.dev) out.push(['最初の政策をつくる', 'make']);
    if (empty && s.people.length) out.push([`${empty[0]}の支部に人がいない`, 'at', empty[0]]);
    if (s.stock.length && list.some(m => !m) && !s.dev) out.push(['政策の棚が空いている', 'policy']);
    const full = O.find(([p, o]) => D.LEVELS[o.lv + 1] && o.members > D.LEVELS[o.lv].cap * 0.93 && R.demand(s, p) / 100 * R.crowd(p) > D.LEVELS[o.lv].cap * 1.2);
    if (full) out.push([`${full[0]}の支部が満員`, 'at', full[0]]);
    const old = list.find(m => m && R.buzz(m) < 0.8);
    if (old && !s.dev) out.push(['飽きられた政策がある', 'policy']);
    const red = O.find(([p, o]) => o.last && s.day - o.open > 180 && R.sum(R.money(s, p)) < 0);
    if (red) out.push([`${red[0]}の支部が赤字`, 'at', red[0]]);
    if (s.stock.length && s.money > 800 && O.length < 47) out.push(['新しい県に支部を出せる', 'expand']);
    return out.slice(0, 3);
  }
  function drawTodo() {
    const g = D.GOALS[s.goal];
    $('todo').innerHTML = `${g ? `<p><b>つぎの目標</b> ${g.text}</p>` : ''}<div>${todos().map(([t, k, p], i) => `<button data-go="${k}"${p ? ` data-p="${p}"` : ''}${s.day < 3 && !i ? ' class="lit"' : ''}>${t}</button>`).join('')}</div>`;
  }
  const say = (html, cls = '') => { logs.unshift(`<p class="${cls}">${html}</p>`); logs.length = Math.min(logs.length, 3); $('ticker').innerHTML = logs.join(''); };

  // ---- 右の画面 ----
  function drawPanel() {
    $('tabs').innerHTML = [['office', '支部'], ['policy', '政策'], ['stats', '数字']].map(([k, n]) => `<button data-tab="${k}" aria-pressed="${tab === k}">${icon(k)}${n}</button>`).join('');
    $('panel').innerHTML = tab === 'office' ? (at ? officeCard(at) : officeList()) : tab === 'policy' ? policyTab() : statsTab();
    live();
  }
  const candidates = () => R.PREFS.filter(p => !s.offices[p]).map(p => ({ p, ...R.estimate(s, p) })).sort((a, b) => Math.round(b.profit / 10) - Math.round(a.profit / 10) || b.want / R.land(b.p) - a.want / R.land(a.p));
  function officeList() {
    const O = Object.keys(s.offices).map(p => [p, R.sum(R.money(s, p))]).sort((a, b) => b[1] - a[1]);
    return `<h2>支部を出すなら</h2><p class="soft">${s.stock.length ? 'いまの政策での見込み。地図の県を押してもいい。' : 'まだ売る政策がない。先に政策をつくろう。'}</p>
      <div class="rows">${candidates().slice(0, 5).map(c => `<button class="rowb" data-at="${c.p}"><b>${c.p}</b><span>${wants(c.p)}</span><span class="soft">${D.SMD[c.p]}区</span><span>月 ${plus(c.profit)}</span></button>`).join('')}</div>
      <h2>いまの支部</h2><div class="rows">${O.map(([p, v]) => `<button class="rowb" data-at="${p}">${house(s.offices[p].lv)}<b>${p}</b><span class="soft num">${ppl(s.offices[p].members)}</span><span>月 ${plus(v)}</span></button>`).join('')}</div>`;
  }
  function officeCard(p) {
    const o = s.offices[p], sh = R.shares(s, p), nm = names(s), land = R.land(p), head = `<div class="cardhead"><h2>${p}</h2><span>欲しいもの ${wants(p)}</span><button data-do="back">一覧へ</button></div>`;
    const poll = `<details${o ? '' : ' open'}><summary>いま投票したら（小選挙区 ${D.SMD[p]}）</summary>${Object.entries(sh).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<div class="vote"><span>${esc(nm[k])}</span><i class="c-${k}" style="width:${v * 1.6}%"></i><b class="num">${v.toFixed(0)}%</b></div>`).join('')}</details>`;
    if (!o) {
      const e = R.estimate(s, p), c = R.cost.open(p);
      return `${head}<div class="plan"><div><span>集まりそうな党員</span><b class="num">約${ppl(e.members)}</b>${e.full ? '<small>すぐ満員。増築で伸びる</small>' : ''}</div><div><span>毎月の見込み</span>${plus(e.profit)}<small>家賃 ${yen(D.LEVELS[0].rent * land)}</small></div></div>
        <button class="main wide" data-do="open"${s.money < c ? ' disabled' : ''}>${s.money < c ? '資金が足りない　' : 'ここに支部を出す　'}${yen(c)}</button>${poll}`;
    }
    const L = D.LEVELS[o.lv], N = D.LEVELS[o.lv + 1], m = R.money(s, p, o), want = R.demand(s, p) / 100 * R.crowd(p), g = R.goalMembers(s, p, o), gc = R.cost.grow(s, p), sign = R.item(s, o.sign);
    return `${head}
      <div class="shop">${house(o.lv)}<div><b>${L.name}</b><div class="gauge"><i id="g-bar"></i></div><p class="num"><b id="g-now"></b> ／ ${L.cap.toLocaleString()}人　${want > L.cap * 1.05 ? `<b class="minus">入りきれない人 ${ppl(want - L.cap)}</b>` : g > o.members * 1.05 ? `<b class="plus">${ppl(g)}まで伸びる</b>` : g < o.members * 0.95 ? '<b class="minus">減っている</b>' : 'ほぼ頭打ち'}</p></div></div>
      <div class="pl num">${Object.entries(m).map(([k, v]) => `<span>${k} ${plus(v)}</span>`).join('')}<span><b>毎月</b> ${plus(R.sum(m))}</span></div>
      <h3>はたらく人</h3><div class="desks">${Array.from({ length: L.desks }, (_, i) => { const x = o.staff[i]; return x ? `<button class="desk" data-staff="${x.id}">${who(x)}<b>${x.name}</b><span>${D.JOBS[x.job].name}</span>${stars(x.star)}</button>` : `<button class="desk empty${i ? '' : ' need'}" data-do="hire"><b>＋</b><span>人を置く</span></button>`; }).join('')}</div>
      <h3>この支部の看板政策</h3>${sign ? `<button class="sign" data-do="sign">${stack(sign.parts)}<b>${esc(sign.name)}</b><span>${pips(R.partPoints(sign.parts))}</span></button>` : '<p class="soft">政策をつくると選べる。</p>'}
      ${N ? `<button class="${want > L.cap * 1.05 ? 'main ' : ''}wide" data-do="grow"${s.money < gc ? ' disabled' : ''}>${N.name}に建て替える　${yen(gc)}<small>定員 ${N.cap.toLocaleString()}人・${N.desks}人置ける・家賃 ${yen(N.rent * land)}</small></button>` : ''}
      ${poll}${Object.keys(s.offices).length > 1 ? '<button class="quiet" data-do="shut">この支部を閉める</button>' : ''}`;
  }
  const trend = (a, b) => (b == null ? '' : a > b * 1.03 ? '<b class="plus">▲</b>' : a < b * 0.97 ? '<b class="minus">▼</b>' : '');
  function shelf(cell) {
    const list = R.menu(s), sets = R.setsIn(list), out = [];
    for (let i = 0; i < list.length; i += 2) { const pair = list.length > i + 1, q = sets.find(x => x.at === i);
      out.push(`<div class="set${pair ? '' : ' solo'}${q && q.bonus ? (q.bonus > 0 ? ' good' : ' bad') : ''}"><small>${q ? q.name + (q.bonus ? (q.bonus > 0 ? ' ▲' : ' ▼') : '') : pair ? 'セット' : '単品'}</small>${cell(list[i], i)}${pair ? cell(list[i + 1], i + 1) : ''}</div>`); }
    return `<div class="shelf2">${out.join('')}</div>`;
  }
  function policyTab() {
    const next = D.SLOTS.find(x => s.peak < x[0]), sold = Object.entries(s.soldLast).filter(([id]) => R.item(s, +id)).sort((a, b) => b[1] - a[1]), max = Math.max(1, ...sold.map(x => x[1]));
    return `<h2>全国の支部に並べる政策</h2>${shelf((m, i) => (m ? `<button class="slot" data-slot="${i}">${stack(m.parts)}<b>${esc(m.name)}</b><small class="${mood(m)[1]}">${mood(m)[0]}</small></button>` : `<button class="slot empty" data-slot="${i}"><b>＋</b><span>並べる</span></button>`))}
      <p class="soft">となりどうしが1セット。同じ相手か同じ中身なら喜ばれ、同じ財源だと嫌われる。${next ? `棚は党員${next[0].toLocaleString()}人で${next[1]}つになる。` : ''}</p>
      ${s.dev ? `<div class="dev">${stack(s.dev.parts)}<div><b>「${esc(s.dev.name)}」を開発中</b><div class="gauge"><i id="dev-bar"></i></div><small id="dev-left" class="num"></small></div></div>` : `<button class="main wide" data-do="make">新しい政策をつくる</button>`}
      <h2>先月の売れ行き</h2>${sold.length ? `<div class="sold">${sold.map(([id, v]) => { const m = R.item(s, +id); return `<div class="sale">${stack(m.parts)}<div><b>${esc(m.name)}</b><span class="barr"><i style="width:${v / max * 100}%"></i></span></div><b class="num">${yen(v)} ${trend(v, m.was)}</b></div>`; }).join('')}</div>` : '<p class="soft">月が変わると、どの政策がいくら寄付を集めたかが出る。</p>'}`;
  }
  function statsTab() {
    const i = { money: 0, member: 1, seat: 2 }[chart], v = s.hist.map(h => h[i]), f = chart === 'money' ? yen : chart === 'member' ? ppl : x => x + '議席', L = s.lastMonth;
    return `<div class="seg" role="group" aria-label="グラフの種類">${[['member', '党員'], ['money', '資金'], ['seat', '選挙の予想']].map(([k, n]) => `<button data-chart="${k}" aria-pressed="${chart === k}">${n}</button>`).join('')}</div>
      ${v.length > 1 ? line(v, f) : '<p class="soft">2か月たつとグラフが出る。</p>'}
      <h2>先月の決算</h2>${L ? `<div class="lines">${Object.entries(L).filter(([, x]) => Math.abs(x) >= 1).map(([k, x]) => `<div><span>${k}</span>${plus(x)}</div>`).join('')}<div><b>合計</b>${plus(R.sum(L))}</div></div>` : '<p class="soft">最初の月が終わると出る。</p>'}
      <h2>国会の議席</h2><div class="seatbar">${ORDER.map(k => `<i class="c-${k}" style="width:${s.seats[k] / D.TOTAL * 100}%"></i>`).join('')}</div><div class="key num">${ORDER.map(k => `<span><i class="c-${k}"></i>${esc(names(s)[k])} ${s.seats[k]}</span>`).join('')}</div>`;
  }
  const ORDER = ['player', 'logic', 'union', 'edge', 'grand'];
  function line(v, f) {
    const lo = Math.min(0, ...v), hi = Math.max(1, ...v) * 1.08, x = i => 8 + i / (v.length - 1) * 384, y = n => 150 - (n - lo) / (hi - lo) * 135, pts = v.map((n, i) => `${x(i).toFixed(1)},${y(n).toFixed(1)}`).join(' '), last = v[v.length - 1];
    return `<div class="chart" data-kind="${chart}"><p><b class="num" id="ch-v">${f(last)}</b> <span class="soft" id="ch-t">いま　最高 ${f(Math.max(...v))}</span></p><svg viewBox="0 0 400 156" role="img" aria-label="${v.length}か月の推移。いま${f(last)}"><polygon points="${x(0)},${y(lo)} ${pts} ${x(v.length - 1)},${y(lo)}"/><line x1="8" x2="392" y1="${y(0)}" y2="${y(0)}"/><polyline points="${pts}"/><line id="ch-x" y1="8" y2="150" x1="-9" x2="-9"/><circle id="ch-c" cx="${x(v.length - 1)}" cy="${y(last)}" r="5"/></svg><p class="soft ends"><span>${v.length > 239 ? '20年前' : '1か月目'}</span><span>いま</span></p></div>`;
  }

  // ---- 重ねて出す画面。開いている間は時間が止まる ----
  function sheet(name, html) { view = name; clearInterval(timer); $('sheet').innerHTML = html; if (!$('dlg').open) $('dlg').showModal(); $('dlg').scrollTop = 0; }
  function shut() { view = null; clearInterval(timer); if ($('dlg').open) $('dlg').close(); $('sheet').innerHTML = ''; }
  const back = '<div class="btns"><button data-do="close">もどる</button></div>';
  function showTitle() {
    const old = load();
    sheet('title', `<div class="head cover"><h2>政党チェーン経営</h2><p><b>支部を出し、人を雇い、政策を売って、与党になる。</b></p><div class="row3">${[0, 1, 2, 3].map(house).join('')}</div></div><div>
      ${old && !old.over ? `<div class="btns"><button class="main" data-do="resume">つづきから（${date(old.day)}）</button></div>` : ''}
      <label>党名<input id="party" maxlength="16" placeholder="例: オリゴ党" autocomplete="off"></label>
      <label>最初の支部<select id="home">${D.BLOCKS.map(b => `<optgroup label="${b.name}">${b.prefs.map(p => `<option${p === '静岡' ? ' selected' : ''}>${p}</option>`).join('')}</optgroup>`).join('')}</select></label>
      <div class="btns"><button class="${old && !old.over ? '' : 'main'}" data-do="start">はじめる</button></div>
      <a class="home" href="../">← たまごまのトップへ戻る</a></div>`);
  }
  function showHelp() {
    sheet('help', `<div class="head"><h2>遊び方</h2></div><div>
      <ol><li><b>政策をつくる。</b>材料を3つ重ねる。県の欲しいものと同じ印が多いほど、党員が集まる。</li><li><b>支部を出して、人を置く。</b>党員は毎月寄付をくれる。家賃と給料は毎月出ていく。</li><li><b>満員になったら建て替え、もうかったら次の県へ。</b>大きな県は議席が多いが、家賃も高い。</li><li><b>選挙は突然やってくる。</b>30日前に発表される。党員の割合が、そのまま票になる。</li></ol>
      <p>地図は黄色いほど党員が多い県。「!」は、人がいないか満員の支部。</p><p>一発で効くかくし味や、政策の流行もある。残高の赤字が${D.BROKE_DAYS}日続くと倒産する。</p>${back}</div>`);
  }
  function showHire() {
    sheet('hire', `<div class="head"><h2>${at}の支部に置く人</h2><p>応募者は毎月入れかわる。働くほど星が増える。</p></div><div><div class="cv">${s.people.map(x => `<button class="person" data-hire="${x.id}">${who(x)}<div><b>${x.name}</b> ${stars(x.star)}<br><b class="job j-${x.job}">${D.JOBS[x.job].name}</b> ${D.JOBS[x.job].text}</div><span class="num">月 ${yen(D.SALARY[x.star])}</span></button>`).join('') || '<p>今月の応募者はもういない。</p>'}</div>${back}</div>`);
  }
  function showStaff(id) {
    const x = s.offices[at].staff.find(q => q.id === id);
    sheet('staff', `<div class="head"><h2>${x.name}</h2></div><div><div class="person">${who(x)}<div>${stars(x.star)}<br><b class="job j-${x.job}">${D.JOBS[x.job].name}</b> ${D.JOBS[x.job].text}</div><span class="num">月 ${yen(D.SALARY[x.star])}</span></div>${x.star < 5 ? `<p>あと${D.GROW_DAYS - x.days % D.GROW_DAYS}日働くと、星が1つ増える。</p>` : ''}<div class="btns"><button data-do="close">もどる</button><button data-fire="${id}">やめてもらう</button></div></div>`);
  }
  function showPick(title, text, attr, cur, more = '') { // 手持ちの政策から選ぶ
    sheet('pick', `<div class="head"><h2>${title}</h2><p>${text}</p></div><div><div class="parts">${s.stock.map(m => `<button class="card${m.id === cur ? ' on' : ''}" ${attr}="${m.id}">${stack(m.parts)}<b>${esc(m.name)}</b><span>${pips(R.partPoints(m.parts))}</span><small>${mood(m)[0]}</small></button>`).join('')}</div>${more}${back}</div>`);
  }
  let slot = 0, draft = [null, null, null], from = null, named = '';
  function showSlot(i) {
    slot = i; const m = R.menu(s)[i];
    if (!s.stock.length || (!m && s.stock.every(x => s.menu.includes(x.id)))) return s.dev ? sheet('wait', `<div class="head"><h2>政策を開発中</h2></div><div><p>「${esc(s.dev.name)}」は、あと${s.dev.left}日で完成する。</p>${back}</div>`) : openMake();
    showPick(m ? `「${esc(m.name)}」` : 'ここに並べる', '並べかえは何度でもタダ。', 'data-put', m && m.id, `${m ? `<div class="btns"><button class="main" data-do="remake"${s.dev ? ' disabled' : ''}>${s.dev ? 'いまは別の政策を開発中' : '材料を変えて新作にする'}</button><button data-do="off">棚から下ろす</button><button data-do="trash">捨てる</button></div>` : ''}`);
  }
  function openMake(m) { from = m ? m.id : null; draft = m ? [...m.parts] : [null, null, null]; named = ''; showMake(); }
  function showMake() {
    const top = $('dlg').scrollTop, same = view === 'make', ready = draft.every(Boolean), got = draft.filter(Boolean), next = draft.findIndex(x => !x), why = ready ? R.make(s, { parts: draft, replace: from }, true) : null;
    const known = R.recipesIn(got).filter(c => s.recipes.includes(c.name)), big = Object.keys(s.offices).sort((a, b) => s.offices[b].members - s.offices[a].members).slice(0, 6);
    sheet('make', `<div class="head build"><h2>${from ? '新作に作り直す' : '政策をつくる'}</h2><div class="pan">${stack(draft, true)}<div><b class="mname">${ready ? esc(named || R.autoName(draft)) : got.length ? '……' : '材料を3つ重ねよう'}</b><span>${got.length ? pips(R.partPoints(got)) : ''}</span>${known.map(c => `<b class="${c.bonus > 0 ? 'good' : 'bad'}">${c.name}</b>`).join('')}</div></div>
      <button class="main" data-do="cook"${ready && !why ? '' : ' disabled'}>${why || (ready ? `開発する（${yen(R.price(draft))}・${D.DEV_DAYS}日）` : `${['だれに', 'なにを', 'どこのお金で'][next]}を選ぶ`)}</button></div><div>
      <div><h3>支部のある県が欲しいもの</h3><div class="moods">${big.map(p => `<span><b>${p}</b>${wants(p)}</span>`).join('')}</div></div>
      ${[['who', 'だれに'], ['what', 'なにを'], ['how', 'どこのお金で']].map(([k, n], i) => `<section><h3>${n}</h3><div class="parts">${D.PARTS[k].map(p => `<button class="card${draft[i] === p.id ? ' on' : ''}" data-part="${p.id}" data-row="${i}" aria-pressed="${draft[i] === p.id}"><b>${p.name}</b><span>${pips(p.points)}</span>${i ? `<small class="num">${p.cost ? yen(p.cost) : 'タダ'}${p.monthly ? `・毎月+${yen(p.monthly)}` : ''}</small>` : ''}</button>`).join('')}</div></section>`).join('')}
      ${ready ? `<label>名前（好きに変えてよい）<input id="mname" maxlength="20" placeholder="${esc(R.autoName(draft))}" value="${esc(named)}" autocomplete="off"></label>` : ''}
      ${s.recipes.length ? `<details><summary>見つけたかくし味 ${s.recipes.length}/${D.RECIPES.length}</summary><ul>${D.RECIPES.filter(c => s.recipes.includes(c.name)).map(c => `<li><b class="${c.bonus > 0 ? 'plus' : 'minus'}">${c.name}</b>　${c.pair.map(id => R.piece(id).name).join(' × ')}</li>`).join('')}</ul></details>` : ''}${back}</div>`);
    if (same) $('dlg').scrollTop = top;
  }
  function showMade(e) {
    sheet('made', `<div class="head cooked">${stack(e.item.parts, true)}<h2>「${esc(e.item.name)}」完成！</h2></div><div>${e.found.map(c => `<p class="flash">かくし味を発見！「${c.name}」${c.bonus > 0 ? '　全国で人気アップ' : '　うわ、評判ダウン…'}</p>`).join('')}<p>${e.on ? '全国の支部に並べた。党員の増え方を見てみよう。' : '棚がいっぱいなので、手元に置いた。支部の看板にはできる。'}</p><div class="btns"><button class="main" data-do="close">地図へ</button></div></div>`);
  }
  function showCalled() { sheet('called', `<div class="head"><h2>衆議院、解散！</h2></div><div><p>投票日は<b>${D.NOTICE}日後</b>。いまのままなら<b>約${fore}議席</b>。</p><p>党員の割合が30%くらいある県は、小選挙区でも勝てる。支部のない県では、ほとんど票が入らない。</p><div class="btns"><button class="main" data-do="close">選挙戦へ</button></div></div>`); }
  function showResult(r) {
    const nm = names(s), seats = { player: 0, grand: 0, union: 0, logic: 0, edge: 0 }; let i = 0;
    sheet('result', `<div class="head"><h2 id="rh">開票速報</h2></div><div><p class="huge num"><span id="rn">0</span><small> 議席（前回 ${r.before}）</small></p><div class="seatbar goalbar">${ORDER.map(k => `<i class="c-${k}" id="sb-${k}" style="width:0"></i>`).join('')}<u></u></div><p class="half">過半数 ${D.MAJORITY}</p><div class="key num" id="rk"></div><div class="night num" id="rb"></div><div id="rf"><div class="btns"><button data-do="skip">結果を一度に見る</button></div></div></div>`);
    const paint = () => { $('rn').textContent = seats.player; for (const k of ORDER) $('sb-' + k).style.width = seats[k] / D.TOTAL * 100 + '%'; $('rk').innerHTML = ORDER.map(k => `<span><i class="c-${k}"></i>${esc(nm[k])} ${seats[k]}</span>`).join('');
      $('rb').innerHTML = r.blocks.map((b, j) => `<div class="${j < i ? '' : 'wait'}"><span>${R.BLOCK[D.BLOCKS.find(x => x.id === b.id).prefs[0]].name}</span><b>${j < i ? b.smd.player + b.pr.player : '…'}</b></div>`).join(''); };
    const one = () => { const b = r.blocks[i++]; for (const k in seats) seats[k] += b.smd[k] + b.pr[k]; };
    showResult.finish = () => { clearInterval(timer); while (i < r.blocks.length) one(); paint(); const n = seats.player;
      $('rh').textContent = s.ruling ? (r.was ? '政権を守った！' : '政権獲得！') : r.was ? '野党に転落' : n > r.before ? '議席を伸ばした' : n < r.before ? '議席を減らした' : '横ばい';
      $('rf').innerHTML = `<p>${s.ruling ? `${date(s.day)}、${esc(s.party)}が与党になった。支部は${Object.keys(s.offices).length}か所、党員は${ppl(R.total(s))}。このまま続けて、どこまで大きくできるか試せる。` : `与党まであと${D.MAJORITY - n}議席。議員1人につき毎月${yen(D.SEAT_PAY)}の交付金が入る。`}</p><div class="btns"><button class="main" data-do="close">経営にもどる</button></div>`; };
    paint();
    if (matchMedia('(prefers-reduced-motion:reduce)').matches) showResult.finish(); else timer = setInterval(() => { one(); paint(); if (i >= r.blocks.length) showResult.finish(); }, 420);
  }
  function showOver() { sheet('over', `<div class="head"><h2>党の資金が尽きた</h2></div><div><p>${date(s.day)}、${esc(s.party)}は倒産した。最高は${s.best}議席、党員は${ppl(s.peak)}だった。</p><p>支部を急に増やすと、党員が育つ前に家賃と給料で苦しくなる。</p><div class="btns"><button class="main" data-do="title">もう一度はじめる</button></div></div>`); }

  // ---- 時間 ----
  const RATE = [0, 2, 7, 24]; // 1秒に進む日数
  let carry = 0, stamp = 0;
  function redraw() { drawTop(); drawMap(); drawTodo(); drawPanel(); drawBar(); }
  function loop(now) {
    requestAnimationFrame(loop);
    const dt = Math.min(0.25, (now - stamp) / 1000); stamp = now;
    if (!s || !speed || view || document.hidden || s.over) return;
    carry += dt * RATE[speed];
    let ran = 0, big = false;
    while (carry >= 1 && !view) { carry--; ran++; for (const e of R.tick(s)) big = happen(e) || big; }
    if (!ran) return;
    if (big && !held) redraw(); else live();
  }
  function happen(e) { // 出来事を画面に出す。大きい物だけ時間を止めて見せる
    if (e.type === 'month') {
      fore = s.hist[s.hist.length - 1][2];
      for (const m of s.stock) { m.was = m.sold; m.sold = s.soldLast[m.id] || 0; }
      say(`${Math.floor((s.day - 1) % 360 / 30) + 1}月の決算　${plus(e.profit)}`);
      if (speed < 3) for (const p of Object.keys(s.offices).sort((a, b) => R.sum(s.offices[b].last || {}) - R.sum(s.offices[a].last || {})).slice(0, 8)) { const v = R.sum(s.offices[p].last || {}); setTimeout(() => pop('pin-' + p, (v >= 0 ? '+' : '−') + yen(Math.abs(v)), v >= 0 ? '' : 'red'), 30); }
      save();
    } else if (e.type === 'made') { // 最初の3つと、かくし味が見つかった時だけ大きく見せる
      if ((s.made = (s.made || 0) + 1) <= 3 || e.found.length) showMade(e); else say(`「${esc(e.item.name)}」が完成。${e.on ? '全国の支部に並べた' : '棚がいっぱいなので手元に置いた'}`, 'yes');
    }
    else if (e.type === 'called') { fore = R.forecast(s); showCalled(); }
    else if (e.type === 'election') { fore = R.forecast(s); save(); showResult(e); }
    else if (e.type === 'over') { save(); showOver(); }
    else if (e.type === 'trend') say(`${mark(e.topic)} 世間で「${D.TOPICS[e.topic]}」が流行中。${D.TREND_DAYS}日のあいだ、よく売れる`, 'yes');
    else if (e.type === 'news') say(`${e.text}　${e.money ? plus(e.money) : `党員 <b class="${e.members > 0 ? 'plus' : 'minus'}">${e.members > 0 ? '+' : '−'}${Math.round(Math.abs(e.members * 100))}%</b>`}`);
    else if (e.type === 'star') say(`${e.at}の${e.who.name}が成長した ${stars(e.who.star)}`, 'yes');
    else if (e.type === 'slot') say(`政策の棚が${e.n}つに増えた！`, 'yes');
    else if (e.type === 'red') { speed = 0; say(`残高が赤字になった。${D.BROKE_DAYS}日続くと倒産する`, 'no'); }
    else if (e.type === 'goal') say(`目標達成！「${e.text}」`, 'yes');
    return true;
  }

  // ---- 操作 ----
  const tell = why => { if (why) say(why, 'no'); return why; };
  const toMap = () => { if (innerWidth <= 860) scrollTo({ top: 0, behavior: 'smooth' }); };
  const DO = {
    help: showHelp, title: showTitle, menu: showTitle, make: () => openMake(), hire: showHire, close() { shut(); if (s) redraw(); },
    start() { s = R.newGame({ party: $('party').value.trim() || '新政党', home: $('home').value }); at = null; tab = 'office'; speed = 0; logs = []; $('ticker').innerHTML = ''; fore = R.forecast(s); shut(); redraw(); save(); },
    resume() { s = load(); fore = R.forecast(s); speed = 0; shut(); redraw(); },
    back() { at = null; redraw(); },
    open() { if (!tell(R.open(s, at))) { redraw(); pop('pin-' + at, '開店！'); if (s.people.length) showHire(); } },
    grow() { if (!tell(R.grow(s, at))) { redraw(); pop('pin-' + at, D.LEVELS[s.offices[at].lv].name); } },
    shut() { sheet('shut', `<div class="head"><h2>${at}の支部を閉める？</h2></div><div><p>党員${ppl(s.offices[at].members)}と、はたらく人がいなくなる。元には戻せない。</p><div class="btns"><button class="main" data-do="close">やめておく</button><button data-do="shutyes">閉める</button></div></div>`); },
    shutyes() { tell(R.close(s, at)); at = null; shut(); redraw(); },
    sign() { showPick(`${at}の看板政策`, `欲しいもの ${wants(at)}　看板はこの支部だけで、もう1回ぶん効く。`, 'data-sign', s.offices[at].sign); },
    remake() { openMake(R.menu(s)[slot]); }, off() { R.place(s, slot, null); shut(); redraw(); }, trash() { R.discard(s, R.menu(s)[slot].id); shut(); redraw(); },
    cook() { if (tell(R.make(s, { parts: draft, name: named, replace: from }))) return; tab = 'policy'; shut(); redraw(); },
    skip() { showResult.finish(); },
  };
  const GO = { make: () => openMake(), policy() { tab = 'policy'; redraw(); }, at(p) { tab = 'office'; at = p; redraw(); }, expand() { tab = 'office'; at = null; redraw(); } };
  const openAt = p => { at = p; tab = 'office'; redraw(); if (innerWidth <= 860) $('side').scrollIntoView({ block: 'nearest', behavior: 'smooth' }); };
  function near(e, map) { // 海を押したら、近くの県を開く
    const b = map.getBoundingClientRect(), x = (e.clientX - b.left) / b.width * W + X, y = (e.clientY - b.top) / b.height * H;
    const [p, far] = R.PREFS.map(q => [q, Math.hypot(center[q][0] - x, center[q][1] - y)]).sort((m, n) => m[1] - n[1])[0];
    if (far < 22) openAt(p);
  }
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-do],[data-at],[data-tab],[data-speed],[data-go],[data-chart],[data-hire],[data-fire],[data-staff],[data-slot],[data-put],[data-sign],[data-part]');
    const sea = !t && e.target.closest('#map'); if (sea && s) return near(e, sea);
    if (!t) return; const d = t.dataset;
    if (d.do) DO[d.do]();
    else if (d.at) openAt(d.at);
    else if (d.tab) { tab = d.tab; if (d.tab === 'office') at = null; redraw(); }
    else if (d.speed) { speed = +d.speed; carry = 0; drawBar(); drawTodo(); }
    else if (d.go) GO[d.go](d.p);
    else if (d.chart) { chart = d.chart; drawPanel(); }
    else if (d.hire) { if (!tell(R.hire(s, at, +d.hire))) { shut(); redraw(); toMap(); } }
    else if (d.fire) { R.fire(s, at, +d.fire); shut(); redraw(); }
    else if (d.staff) showStaff(+d.staff);
    else if (d.slot) showSlot(+d.slot);
    else if (d.put) { R.place(s, slot, +d.put); shut(); redraw(); }
    else if (d.sign) { s.offices[at].sign = +d.sign; shut(); redraw(); }
    else if (d.part) { draft[+d.row] = draft[+d.row] === d.part ? null : d.part; showMake(); }
    if (s && !view) save();
  });
  // グラフをなぞると、その月の数字を出す
  document.addEventListener('pointermove', e => {
    const g = e.target.closest && e.target.closest('.chart svg'); if (!g) return;
    const i = { money: 0, member: 1, seat: 2 }[chart], v = s.hist.map(h => h[i]), b = g.getBoundingClientRect(), k = Math.max(0, Math.min(v.length - 1, Math.round(((e.clientX - b.left) / b.width * 400 - 8) / 384 * (v.length - 1))));
    const lo = Math.min(0, ...v), hi = Math.max(1, ...v) * 1.08, x = 8 + k / (v.length - 1) * 384, ago = v.length - 1 - k;
    $('ch-v').textContent = chart === 'money' ? yen(v[k]) : chart === 'member' ? ppl(v[k]) : v[k] + '議席'; $('ch-t').textContent = ago ? `${ago}か月前` : 'いま';
    $('ch-x').setAttribute('x1', x); $('ch-x').setAttribute('x2', x); $('ch-c').setAttribute('cx', x); $('ch-c').setAttribute('cy', 150 - (v[k] - lo) / (hi - lo) * 135);
  });
  // 押している最中に書きかわると、押した事にならない。指が離れるまで待つ
  addEventListener('pointerdown', () => { held = 1; }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => setTimeout(() => { held = 0; }, 0));
  document.addEventListener('input', e => { if (e.target.id === 'mname') { named = e.target.value; document.querySelector('.mname').textContent = named.trim() || R.autoName(draft); } });
  $('dlg').addEventListener('cancel', e => { e.preventDefault(); if (!['result', 'over'].includes(view) && s && !s.over) DO.close(); });

  buildMap();
  const boot = data => {
    if (data && data.s && data.s.v === 1) { s = data.s; fore = R.forecast(s); redraw(); return; }
    s = R.newGame({ seed: 1, home: '静岡' }); redraw(); s = null; showTitle();
  };
  const hot = window.claude && window.claude.hot;
  if (hot && hot.snapshot) hot.snapshot(() => (s ? { s } : {}));
  if (hot && hot.ready) hot.ready(boot); else boot(hot && hot.data);
  requestAnimationFrame(t => { stamp = t; loop(t); });
}
