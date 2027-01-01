// 選挙の結果の盤と、秘書からの連絡（見返せる記録）。計算はせず、core.js と folk.js の知らせをそのまま見せる
const RESULTUI = (() => {
  const $ = q => document.querySelector(q), esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), pc = (v, d = 0) => `${(v * 100).toFixed(d)}%`;
  const KEEP = 40, FULL = 14, WAY = { own: '独自の候補を立てた', back: '推薦・応援にまわった', pass: '候補を立てなかった' }, LWAY = { go: '県をしぼって戦った', even: '支部のある県すべてで戦った', hold: '今回は控えた' };
  let G, H, R, W, tos = new Map(), sig = '';
  const party = k => (k === 0 ? G.s.party : R.RIVALS[k - 1].name), color = k => (k === 0 ? '#25b87c' : R.RIVALS[k - 1].color), when = m => `${2027 + Math.floor(m / 12)}年${m % 12 + 1}月`, PM = (v, d = 0) => `${v < 0 ? '−' : '+'}${Math.abs(v).toFixed(d)}`;
  const spotName = e => `${R.PREFS[e.area].name}　${e.kind === 'gov' ? '知事選' : e.house === 'up' ? '参院補欠選挙' : '補欠選挙'}`, OK = '<button class="key main huge" data-act="ok"><b>地図に戻る</b></button>';
  const FX = { aware: ['党の知名度', 1, '%'], hype: ['勢い', 1, ''], trust: ['政策への信頼', 1, '%'], unity: ['一体感', 0, ''], backing: ['党内の支持', 0, ''], people: ['候補者になる人', 0, '人'] };
  const rows = l => (l.length ? `<ul class="rs-fx">${l.map(([t, v, bad]) => `<li><span>${t}</span><b class="${bad ? 'dn' : 'up'}">${v}</b></li>`).join('')}</ul>` : ''), stamp = (t, ok) => `<div class="rs-stamp ${ok ? 'ok' : 'ng'}">${t}</div>`;

  // ---- 補欠選挙と知事選 ----
  const spotLine = e => e.kind === 'by' ? `${spotName(e)}：${e.winner === 0 ? `${e.who}さんが当選` : `${party(e.winner)}の${e.who}さんが当選${e.way === 'own' ? '。自分の候補は落選' : ''}`}` : `${spotName(e)}：${e.way === 'own' ? (e.win ? `擁立した${e.who}さんが当選` : '擁立した候補は落選') : e.way === 'back' ? (e.win ? `推薦した${e.who}さんが当選` : '推薦した候補は落選') : `${e.who}さんが当選`}`;
  function spot(e) {
    const mine = e.win === true, by = e.kind === 'by', lost = by && e.holder === 0 && e.winner !== 0, moved = by && e.holder !== e.winner;
    const why = e.way === 'pass' ? '' : mine ? (e.p >= 0.5 ? '見込みどおりの勝利' : '見込みは低かったが、競り勝った') : e.p >= 0.5 ? '有利と見られていたが、敗れた' : '不利な戦いで、及ばなかった';
    return { title: `<small>${when(e.m)}の投票</small>${spotName(e)}`, html: `${stamp(mine ? '当選' : e.way === 'pass' ? (lost ? '議席を失う' : '結果') : '惜敗', mine || (e.way === 'pass' && !lost))}<p class="rs-win"><i style="background:${by ? color(e.winner) : mine ? color(0) : '#8794a6'}"></i><span><small>当選</small><b>${esc(e.who)}さん</b>${by ? esc(party(e.winner)) : mine ? (e.way === 'own' ? '自分の党が擁立' : '自分の党が推薦') : 'ほかの陣営'}</span></p>${H.facts([['今回の方針', WAY[e.way], e.way === 'back' && by ? esc(party(e.k + 1)) + 'を応援' : ''], ...(e.way === 'pass' ? [] : [['事前の見込み', pc(e.p), why]]), ...(by ? [['この議席', moved ? `${esc(party(e.holder))} → ${esc(party(e.winner))}` : `${esc(party(e.winner))}が守る`, e.house === 'up' ? '参議院' : '衆議院']] : [])])}${!by && e.way === 'back' && mine ? '<p class="note">幅広い党の推薦なので、自分の党の色は出にくい</p>' : ''}${rows((e.fx || []).map(([k, v]) => [FX[k][0], PM(v, FX[k][1]) + FX[k][2], v < 0]))}${OK}` };
  }

  // ---- 統一地方選 ----
  const localLine = e => (e.run ? `統一地方選：${e.run}人を立て、${e.won}人が当選` : '統一地方選：今回は候補を立てなかった');
  function local(e) {
    const list = [...(e.by || [])].filter(q => q.run).sort((a, b) => (b.focus ? 1 : 0) - (a.focus ? 1 : 0) || b.won - a.won), top = list.slice(0, innerHeight < 760 ? 4 : 6), rest = list.slice(top.length), sum = (l, k) => l.reduce((t, q) => t + q[k], 0), was = Math.max(0, (e.total ?? 0) - (e.won ?? 0)), F = list.filter(q => q.focus), f = [sum(F, 'run'), sum(F, 'won')], o = [e.run - f[0], e.won - f[1]], a = e.after;
    const row = q => `<li class="${q.focus ? 'focus' : ''}"><b>${esc(q.name)}${q.focus ? '<em>重点</em>' : ''}</b><span>${q.run}人 → <strong>${q.won}人当選</strong></span></li>`;
    if (OPENING.first(G.s)) return { title: '統一地方選の結果', html: `<p class="op-won"><b>${e.won}人が当選</b><span>${e.run}人が立候補</span></p>${SEC.line(e.won ? `やりましたね。${top[0].name}から、さっそく電話が来ています。` : '……悔しいです。でも、次の準備は今日から始められます。')}<ul class="lr-list">${top.map(q => `<li><b>${esc(q.name)}</b><span><strong>${q.won}人当選</strong></span></li>`).join('')}</ul>${OK}` };
    return { title: '統一地方選の結果', html: `<p class="lr-way">方針：<b>${esc(LWAY[e.way] || LWAY.even)}</b></p>${top.length ? `<ul class="lr-list">${top.map(row).join('')}${rest.length ? `<li class="rest"><b>ほか${rest.length}県</b><span>${sum(rest, 'run')}人 → ${sum(rest, 'won')}人当選</span></li>` : ''}</ul>` : `<p class="lead">${e.way === 'hold' ? '今回は候補者を抑え、資金と人を次に残した' : '今回は候補者を立てていない'}</p>`}
${e.run ? H.facts([['当選率', pc(e.won / e.run), F.length && o[0] > 0 ? `重点 ${pc(f[0] ? f[1] / f[0] : 0)}・ほか ${pc(o[1] / o[0])}` : `${e.run}人中${e.won}人`], ['地方議員', `${was}人 → ${e.total}人`, e.won ? `+${e.won}人` : '同じ'], ['使った金額', H.yen(e.run * R.C.CAND), `1人 ${H.yen(R.C.CAND)}`]]) : ''}${e.won && a ? `<p class="rs-h">これから変わること</p>${rows([['運営できる支部', `${Math.round(a.was)} → ${Math.round(a.now)}か所（いま${a.off}）`], ['毎月の収支', `${a.cash < 0 ? '−' : '+'}${H.yen(Math.abs(a.cash))}`, a.cash < 0]])}` : ''}${OK}` };
  }

  // ---- 参院選（野党の時）と、国政政党の要件 ----
  const upLine = e => (e.ran ? `参院選：${e.won}議席を獲得。比例の得票${pc(e.pr, 1)}` : '参院選：資金が足りず、候補を立てられなかった');
  const upper = e => ({ title: `<small>${when(e.m)}の投票</small>参議院選挙の結果`, html: `${e.ran ? '' : '<p class="lead">資金が足りず、候補者を立てられなかった</p>'}<div class="rs-bar">${[e.won, ...e.riv].map((n, k) => (n ? `<i style="flex:${n};background:${color(k)}"></i>` : '')).join('')}</div><table class="rs-tb"><tr><th></th><th>今回の当選</th><th>比例の得票</th><th>参議院の合計</th></tr>${[0, 1, 2, 3].map(k => `<tr class="${k ? '' : 'me'}"><td><i style="background:${color(k)}"></i>${esc(party(k))}</td><td><b>${k ? e.riv[k - 1] : e.won}</b></td><td>${e.prs ? pc(e.prs[k], 1) : '—'}</td><td>${k ? e.total.riv[k - 1] : e.total.me}</td></tr>`).join('')}</table>${H.facts([['今回の当選', `${e.won}議席`, `全124議席のうち`], ['自分の党', `${e.was} → ${e.now}議席`, '参議院の合計'], ['比例の得票', pc(e.pr, 1), e.pr >= 0.02 ? '2%をこえた' : '2%で要件に近づく']])}${e.party ? partyBox(e.party) : ''}${OK}` });
  const partyWhy = () => { const s = G.s, n = s.seats + (s.upper?.me || 0), v = Math.max(s.votes.smd, s.votes.pr, ...s.votes.up.flat()); return { n, v, by: n >= 5 ? 'seats' : 'votes', grant: s.grant }; };
  const partyBox = p => `<div class="rs-party"><b>国政政党の要件を満たした</b><p>${p.by === 'seats' ? `国会議員が${p.n}人になった（要件は5人）` : `国会議員が${p.n}人いて、得票が${pc(p.v, 1)}（要件は1人と2%）`}</p><ul><li><b>政党交付金</b>${p.grant ? `年${H.yen(p.grant)}。毎月の収入に加わる` : '1月1日の議員の数で決まり、1月から受け取る'}</li><li><b>会社や団体の寄付</b>政党として受けられ、協定からの収入が増える</li><li><b>比例の名簿</b>候補者がそろわなくても、全国11ブロックに出せる</li></ul></div>`;
  const partyView = p => ({ title: '<small>党の節目</small>国政政党になった', html: partyBox(p) + OK });

  // ---- 表示 ----
  const VIEW = { spotEnd: spot, local, upper, party: e => partyView(e.p) }, LINE = { spotEnd: spotLine, local: localLine, upper: upLine, party: () => '国政政党の要件を満たした' }, ID = { spotEnd: 'spotres', local: 'localres', upper: 'upres', party: 'partyres' };
  function show(e) { const v = VIEW[e.type](e); H.open(ID[e.type], { big: true, skin: 'turn', kind: e.type === 'party' ? 'party' : 'elec', ...v, on(act) { if (act === 'ok') H.close(); } }); }
  const soon = e => { const s0 = G.s, go = n => { if (G.s !== s0 || s0.over) return; if (H.busy() || G.modal || G.night || s0.called) return n && setTimeout(go, 300, n - 1); H.sound(e.type === 'party' || (e.type === 'upper' && e.party) ? 'grand' : e.type === 'spotEnd' ? (e.win ? 'fanfare' : 'bell') : (e.type === 'local' ? e.won : e.now > e.was) ? 'fanfare' : 'bell'); show(e); }; go(200); };
  let up = null, got = null;
  function event(e) {
    const s = G.s, m = s.m; if (e.type === 'spotEnd') { const x = { ...e, m }; delete x.folk; const pop = e.way !== 'pass' || e.holder === 0; if (pop) H.note(spotLine(x), e.win || (e.kind === 'by' && e.winner === 0) ? 'good' : e.win === false || e.holder === 0 ? 'bad' : '', () => show(x), x); if (pop) soon(x); }
    if (e.type === 'local') { const t = JSON.parse(JSON.stringify(s)); for (const q of e.by || []) t.p[q.area].me.loc = Math.max(0, t.p[q.area].me.loc - q.won); const x = { ...e, m, after: { was: R.care(t).goal, now: R.care(s).goal, off: R.offices(s), cash: R.profit(s) - R.profit(t) } }; H.note(localLine(x), e.won ? 'good' : '', null, x); soon(x); }
    if (e.type === 'upper' && !s.gov) { up = { ...e, m }; delete up.folk; } if (e.type === 'party') got = partyWhy();
  }
  // 参院選と要件の達成が同じ月なら、1枚にまとめる
  function flush() { const s = G.s; if (up) { const x = { ...up, party: got }; up = got = null; H.note(upLine(x), x.now > x.was ? 'good' : '', null, x); if (x.party) H.note(LINE.party(), 'good', null, { type: 'party', p: x.party, m: s.m }); soon(x); } if (got) { const x = { type: 'party', p: got, m: s.m }; got = null; if (!s.gov) { H.note(LINE.party(), 'good', null, x); soon(x); } } s.isParty = R.qualified(s); }
  // 総選挙で要件を満たした時。開票の夜が終わってから見せる
  function afterVote() { const s = G.s, now = R.qualified(s); if (!s.over) { note('総選挙を終えて、各党が公約を見直しました', '', PARTYUI.rivals); if (s.vote0 < 0 && s.debut) note('はじめての総選挙で、党の知名度が3%上がりました', 'good'); } if (now && s.isParty === false && !s.gov && !s.over) { const x = { type: 'party', p: partyWhy(), m: s.m }; H.note(LINE.party(), 'good', null, x); soon(x); } s.isParty = now; }

  // ---- 秘書からの連絡 ----
  function note(text, tone = '', to = null, rec = null) { const s = G.s; if (!s) return; const l = s.notes = s.notes || [], id = (l[0]?.id || 0) + 1; l.unshift({ id, m: s.m, t: text, c: tone, ...(rec ? { r: rec } : {}) }); l.length = Math.min(KEEP, l.length); l.filter(x => x.r).slice(FULL).forEach(x => delete x.r); if (to && !rec) tos.set(id, to); draw(); }
  const act = x => (x.r ? () => show(x.r) : tos.get(x.id)), open = x => { const f = act(x); if (f) { H.close(true); setTimeout(f, 30); } };
  // 秘書は1人。名前は名簿と同じ、九州の地名の苗字。知らせを預かり、困ったことから順に話す
  const who = () => SEC.name, fx = l => (l || []).map(f => { const bad = f.v < 0 !== (f.key === 'wind'); return `<i class="${bad ? 'dn' : 'up'}">${f.label.replace('政策への', '').replace('いまの', '')} ${f.v > 0 ? '+' : '−'}${Math.abs(f.v)}</i>`; }).join('');
  // 秘書の画面。連絡、陳情（困っている人の声）、国会（党が示した態度と、次にあること）の3つに分ける
  const LT = { say: '連絡', ask: '陳情', diet: '国会' }, POSE = { plank: '公約に沿って', talk: '話し合いで', fight: '対決する', self: '毎回自分で' };
  function wants(s) { const v = s.gov ? GOVUI.next(s) : null; return v && v[3] && ['pillar', 'budget', 'spare', 'put', 'review', 'crisis', 'revolt'].includes(v[0]) ? v : null; }
  function ahead(s) { const k = s.m % 12, y = (m, n) => [(m - k + 11) % 12 + 1, n]; if (s.gov) return ''; const [d, n] = [y(1, '予算の審議'), y(4, '国会の会期末'), y(8, '秋の国会')].sort((a, b) => a[0] - b[0])[0]; return `次は${(s.m + d) % 12 + 1}月の${n}`; }
  const hall = (s, x) => !!s.gov && !x.r && /国会|予算|法案|法律|参議院|概算要求|公約|約束/.test(x.t); // 政権にいる間の国会の連絡は「国会」の欄に出す
  function log(to) {
    const s = G.s, from = s.noted || 0, hint = s.over || s.called ? null : H.hint?.(); let tab = LT[to] ? to : 'say', sel = null, old = false; s.noted = s.notes?.[0]?.id || 0; draw();
    const row = x => `<${act(x) ? `button data-act="n" data-v="${x.id}"` : 'div'} class="lg ${x.c}"><small>${x.m % 12 + 1}月</small><span>${esc(x.t)}</span>${act(x) ? '<b>見る</b>' : ''}</${act(x) ? 'button' : 'div'}>`, part = (t, l) => (l.length ? `<h3>${t}</h3>${l.map(row).join('')}` : '');
    const say = () => {
      const s = G.s, l = (s.notes || []).filter(x => !hall(s, x)), now = l.filter(x => x.id > from), bad = now.filter(x => x.c === 'bad'), good = now.filter(x => x.c !== 'bad'), past = l.filter(x => x.id <= from), mail = LETTERS.inbox(s).length; let y = null;
      return `<div class="sc-say">${FACES.sec('sc-face')}<p>${bad.length ? `<b>気をつけたいことが${bad.length}件あります。</b>` : ''}${esc(SEC.talk(s))}</p></div>${hint ? `<div class="sc-hint"><b>${esc(hint.text)}</b>${(hint.facts || []).map(f => `<span>${esc(f)}</span>`).join('')}<button class="key main" data-act="hint"><b>${esc(hint.cta || 'くわしく見る')}</b></button></div>` : ''}<div class="sc-go">${COACHUI.can() ? '<button data-act="coach"><b>次の手を相談する</b></button>' : ''}${s.over ? '' : `<button data-act="drive"><b>代表の予定</b>${s.drive?.plan ? `<small>${esc(DRIVE.title(s, s.drive.plan))}</small>` : s.drive?.auto ? '<small>秘書に任せている</small>' : ''}</button><button data-act="tour"><b>${mail ? '届いた手紙' : '視察の記録'}</b><small>${mail ? `${mail}通` : `${TREND.count(s)}／47`}</small></button><button data-act="mission"><b>ミッション</b><small>${MISSIONUI.done()}個 達成</small></button><button data-act="rivals"><b>各党の政策</b></button>`}</div><div class="lg-list">${part('気をつけたいこと', bad)}${part('進んだこと', good)}${past.length ? (old ? past.map(x => { const k = 2027 + Math.floor(x.m / 12), h = k === y ? '' : `<h3>${k}年の記録</h3>`; y = k; return h + row(x); }).join('') : `<button class="sc-old" data-act="old">前の記録を見る（${past.length}件）</button>`) : ''}<button class="sc-guide" data-guide="">実際の制度を調べる</button></div>`;
    };
    const ask = () => {
      const s = G.s, w = s.side && !s.over ? GOV.sideView(s) : null, a = TRENDUI.plea.area(sel), l = TRENDUI.plea.rows(sel);
      return `<div class="tv-list">${w ? `<button class="tv-row bad" data-act="side"><i>${TRENDUI.icon('heart')}</i><span><small>${w.kind === 'plank' ? '公約への反対の声' : '法律で困っている人の声'}　${w.until - s.m > 1 ? `あと${w.until - s.m}か月` : '今月まで'}</small><b>${esc(w.title)}</b></span></button>` : ''}${l}${G.s.omen && !G.s.omen.drive && !s.over ? `<button class="tv-row" data-act="omen"><i>${TRENDUI.icon('heart')}</i><span><small>応援してくれそうな人たち</small><b>${COACHUI.omenName()}</b></span></button>` : ''}${w || l || G.s.omen ? '' : SEC.line('いま届いている陳情は、ありません。')}</div>${a === null ? '' : TRENDUI.goKey(a, '話を聞きに行く')}<div class="tv-else"><button data-act="own">自分で県を選んで視察する</button></div>`;
    };
    const diet = () => {
      const s = G.s, d = (s.diet || []).slice(0, innerHeight < 800 ? 3 : 5), v = wants(s), n = ahead(s), w = s.spot && R.spotOpen(s), q = w && R.PREFS[s.spot.area].name, can = !s.gov && GOVUI.next(s);
      return `${v ? `<button class="tv-row hot" data-act="want"><i>${TRENDUI.icon('work')}</i><span><small>政府の仕事</small><b>${v[2]}</b></span></button>` : ''}${w ? `<button class="tv-row" data-act="spot"><i>${TRENDUI.icon('cup')}</i><span><small>${(s.spot.m) % 12 + 1}月に投票</small><b>${q}の${s.spot.kind === 'gov' ? '知事選' : '補欠選挙'}に、候補を立てる</b></span></button>` : ''}${s.gov ? '' : `<div class="dt-pose"><h3>国会での態度</h3><div>${Object.entries(POSE).map(([k, t]) => `<button data-act="pose" data-v="${k}" aria-pressed="${R.poseOf(s) === k}" class="${R.poseOf(s) === k ? 'on' : ''}">${t}</button>`).join('')}</div></div>`}<div class="sc-go">${can && can[0] === 'propose' ? '<button data-act="propose"><b>法案を出す</b></button>' : ''}<button data-act="hall"><b>${s.gov ? '法律を出す' : '国会議事堂へ'}</b></button>${s.gov ? '<button data-act="vows"><b>公約の進み具合</b></button>' : ''}</div>${s.gov ? `<div class="lg-list">${(s.notes || []).filter(x => hall(s, x)).slice(0, innerHeight < 700 ? 5 : 8).map(row).join('') || SEC.line(`国会は、${GOV.days(s) > 0 ? `あと${GOV.days(s)}日です。` : 'いま閉じています。'}`)}</div>` : ''}
<div class="dt-log">${n ? `<h3>${n}</h3>` : ''}${(s.gov ? [] : d).map(x => `<div class="${x.ok === false ? 'ng' : ''}"><small>${2027 + Math.floor(x.m / 12)}年${x.m % 12 + 1}月　${esc(x.title)}</small><b>${esc(x.name)}${x.ok === false ? '<em>まとまらず</em>' : ''}</b>${x.why ? `<span>${esc(x.why)}</span>` : ''}<p>${fx(x.fx)}</p></div>`).join('') || (s.gov ? '' : SEC.line(s.planks ? '国会が開いたら、公約に沿って動きます。' : '公約を決めると、それに沿って国会で動きます。'))}</div>`;
    };
    const mark = { say: () => false, ask: () => !!G.s.side || TRENDUI.plea.fresh(), diet: () => !!wants(G.s) || (G.s.diet?.[0]?.m ?? -1) > (G.s.dietSeen ?? -1) }, seen = () => { if (tab === 'ask') TRENDUI.plea.seen(); if (tab === 'diet') G.s.dietSeen = G.s.diet?.[0]?.m ?? -1; draw(); };
    seen(); H.open('log', { big: true, skin: 'hq', title: `<small>秘書</small>${esc(who())}`, html: () => `<div class="tv-tabs" role="tablist">${Object.entries(LT).map(([k, t]) => `<button role="tab" data-act="tab" data-v="${k}" aria-selected="${k === tab}" class="${k === tab ? 'on' : ''}">${t}${k !== tab && mark[k]() ? '<i></i>' : ''}</button>`).join('')}</div>${{ say, ask, diet }[tab]()}`,
      on(a, v) {
        if (a === 'tab') { tab = v; sel = null; seen(); H.sound('tap'); return H.refresh(); } if (a === 'sel') { sel = +v === sel ? null : +v; H.sound('tap'); return H.refresh(); } if (a === 'go') return TRENDUI.send(TRENDUI.plea.area(sel)); if (a === 'pose') { G.act('setPose', v); H.sound('tap'); return H.refresh(); }
        const go = { coach: COACHUI.open, mission: MISSIONUI.open, rivals: PARTYUI.rivals, own: () => TRENDUI.places(), side: GOVUI.open.side, propose: GOVUI.open.propose, vows: GOVUI.open.vows, omen: COACHUI.omen, want: () => { const x = wants(G.s); if (x) GOVUI.go(x[0]); }, hall: () => (G.s.gov ? GOVUI.open.diet() : H.visit('diet', 'pull')), spot: () => { if (!G.act('askSpot')) PARTYUI.turn(); }, tour: () => (LETTERS.inbox(G.s).some(x => !x.done) ? TRENDUI.letter() : TRENDUI.book()), drive: DRIVEUI.open }[a]; if (go) { H.close(true); return setTimeout(go, 30); }
        if (a === 'old') { old = true; return H.refresh(); } if (a === 'hint') { H.close(true); return setTimeout(() => hint.go?.(), 30); } const x = a === 'n' && G.s.notes.find(q => q.id === +v); if (x) open(x);
      } });
  }
  // 数字は、気をつけたい連絡だけ。陳情や国会の動きは、小さな印で知らせる
  function draw() { const s = G.s, b = $('#log'); if (!b || !s) return; const n = (s.notes || []).filter(x => x.id > (s.noted || 0) && x.c === 'bad').length, dot = !!s.side || TRENDUI.plea.fresh() || (s.diet?.[0]?.m ?? -1) > (s.dietSeen ?? -1) || LETTERS.inbox(s).some(q => !q.read), h = `<button class="sc-btn" data-log="all" aria-label="秘書に聞く${n ? `。気をつけたいこと${n}件` : ''}">${FACES.sec('sc-face')}${n ? `<em class="bad">${n > 9 ? '9+' : n}</em>` : dot ? '<em class="dot"></em>' : ''}</button>`; if (h !== sig) { sig = h; b.innerHTML = h; } b.classList.remove('none'); }
  function init(g, w, hud) {
    G = g; W = w; H = hud; R = G.R; H.note = note; $('#ui').insertAdjacentHTML('beforeend', '<div id="log" class="none"></div>');
    $('#log').onclick = e => { const b = e.target.closest('[data-log]'); if (!b || H.busy() || G.modal) return; H.sound('tap'); const x = b.dataset.log !== 'all' && G.s.notes.find(q => q.id === +b.dataset.log); if (x && act(x)) { G.s.noted = Math.max(G.s.noted || 0, x.id); draw(); open(x); } else log(); };
    G.on('event', event); G.on('tick', flush); G.on('change', draw); G.on('new', () => { tos.clear(); up = got = null; sig = ''; if (G.s.isParty === undefined) G.s.isParty = R.qualified(G.s); draw(); }); let night = false; G.on('night:start', () => { night = true; }); G.on('change', () => { if (night && !G.night) { night = false; afterVote(); } });
  }
  return { init, show, log, note };
})();
