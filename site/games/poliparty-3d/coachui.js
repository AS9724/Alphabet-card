// 選挙対策委員長と躍進の波の画面。計算は coach.js と core.js。hud.js の部品（H）だけを使う
const COACHUI = (() => {
  const $ = q => document.querySelector(q), pc = v => `${Math.round(v * 100)}%`, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const bar = (name, v, low, mark) => `<div class="co-bar ${low ? 'low' : ''}"><span>${name}</span><i><u style="width:${v * 100}%"></u>${mark ? `<em style="left:${mark * 100}%"></em>` : ''}</i><b>${pc(v)}</b></div>`;
  let G, H, R, W, C, job = 0, res = null;
  const free = s => s && !s.over && !s.called && !s.turn && !s.gov && !G.night && !G.modal && !H.busy();
  // 見込みの変わり方。議席が動かない時は比例の票で
  const move = x => { const [a, b] = x.seats.map(Math.round), [p, q] = x.pr; return a !== b ? `<b>${a}議席 → ${b}議席</b>` : `<b>比例 ${p.toFixed(1)}% → ${q.toFixed(1)}%</b>`; };
  const money = x => [x.cost > 0 ? `はじめに ${H.yen(x.cost)}` : x.cost < 0 ? `${H.yen(-x.cost)} 入る` : '', Math.abs(x.month) >= 1 ? `毎月 ${x.month > 0 ? '+' : '−'}${H.yen(Math.abs(x.month))}` : '', x.p !== null ? `うまくいく見込み ${pc(x.p)}` : ''].filter(Boolean).join('　');
  const WAY = { seat: '議席が伸びる', cash: 'お金が残る', good: '信頼とまとまりが上がる' }, gain = x => (x.way === 'cash' ? `<b>選挙の前に +${H.yen(x.money)}</b>` : x.way === 'good' ? `<b>信頼とまとまり +${Math.round(x.good)}</b>` : move(x));
  // ---- 与党の「次の手」。押すと、その手を選んだ状態で決める画面が開く ----
  const LEAD = { vote: '支持が上がる', grow: '経済が成長する', sound: '借金が減る' }, sgn = (v, d) => { const x = Math.abs(v).toFixed(d); return +x ? `${v > 0 ? '+' : '−'}${x}` : '±0'; };
  const DAILY = { vote: 'seat', grow: 'good', sound: 'cash' }, num = (n, v, d, u, up) => { const t = sgn(v, d); return `<span>${n}<b class="${t === '±0' ? '' : (v > 0) === up ? 'up' : 'dn'}">${t}${t === '±0' ? '' : u}</b></span>`; };
  function rule() {
    const s = G.s, V = GOV, d = V.days(s), n = GOVUI.next(s), first = n?.[3] && !['budget', 'spare'].includes(n[0]) ? n : null;
    const top = H.facts([['内閣支持率', `${Math.round(s.gov.approve)}%`, res?.worst ? `${res.worst.name}で下がっている` : ''], ['国会', d ? `あと${d}日` : '閉会中', d ? '' : '次は10月か1月'], ['総選挙まで', `${s.vote - s.m}か月`, `いま ${s.seats}議席`]]);
    if (!res) return `<p class="lead">打てる手を1つずつ試しています</p>${top}<div class="co-wait"><i></i></div>`;
    return `${top}${first ? `<button class="key main" data-act="first"><b>まず、${esc(first[2])}</b></button>` : ''}
${res.moves.length ? `<div class="co-moves co-gov">${res.moves.map((x, i) => `<button class="w-${DAILY[x.lead]}" data-act="see" data-v="${i}"><small>${LEAD[x.lead]}${x.vow ? '　公約' : ''}</small><strong>${esc(x.name)}</strong><p>${num('支持', x.d.app, 1, '%', true)}${num('国の経済', x.d.gdp, 0, '兆円', true)}${num('借金', x.d.debt, 0, '兆円', false)}</p><span>${[x.p !== null ? `${x.to === 'plan' ? '成功' : '成立'}見込み ${pc(x.p)}` : '', esc(x.bad)].filter(Boolean).join('　')}</span></button>`).join('')}</div><p class="note">何もしない時との差。支持は1年、国は4年後</p>` : '<p class="lead">いまは、待つのがよい時期です</p>'}`;
  }
  const SEE = { diet: x => GOVUI.open.diet(x.arg, x.way), budget: x => GOVUI.open.budget(x.arg), spare: x => GOVUI.open.spare(x.arg), plan: x => GOVUI.open.put('ind', x.arg), visit: () => GOVUI.open.visit() };
  function body() {
    if (G.s.gov) return rule();
    if (!res) return `<p class="lead">打てる手を1つずつ試し、次の総選挙の見込みを比べています</p><div class="co-wait"><i></i></div>`;
    return `<p class="lead"><b>${esc(res.line)}</b></p>
${res.moves.length ? `<div class="co-moves">${res.moves.map(x => `<button class="w-${x.way}" data-act="do" data-v="${x.id}"><small>${WAY[x.way]}</small><strong>${esc(x.name)}</strong><p>${gain(x)}<span>${money(x)}</span></p></button>`).join('')}</div>` : '<p class="lead">いまは、ためて待つのがよい時期です</p>'}
<button class="key" data-act="board"><b>執行部を見る</b></button>`;
  }
  // ---- 執行部。仕事を進める人は、3か月に1度、自分の分野を進める ----
  const DID = { aid: e => `支部長の活動費を「${R.AID[e.n].name}」にした`, wave: () => '各地で集まりを開き、応援してくれる人に会った', hire: e => `候補者になれる人を${e.n}人公募した`, appeal: e => `寄付を呼びかけ、${H.yen(e.n)}集めた`, party: e => `パーティーで${H.yen(e.n)}集めた`, repay: e => `銀行へ${H.yen(e.n)}返した`, lend: e => `支援者から${H.yen(e.n)}借りた`, bet: e => `「${R.BETS[e.n].name}」を始めた` };
  // 執行部の画面は党本部の「執行部」1つだけ
  function board() { if (!G.s) return; H.close(true); PARTYUI.staffHome(); setTimeout(() => H.visit('hq', 'staff'), 60); }
  function report(e) { if (e.what === 'ask') return H.note('政策協定を話し合える団体があります。結ぶかどうかと相手は、代表が決めてください', '', () => H.visit('guild')); const s = G.s, t = DID[e.what]?.(e); if (!t) return; s.did = { ...(s.did || {}), [e.role]: { m: s.m, text: t } }; H.wire(`${R.STAFF[e.role].name}　${t}`, 'good', board); }

  function open() {
    if (!G.s || G.s.over || G.s.called || G.night) return; G.s.coached = G.s.m; res = null; const my = ++job, gov = !!G.s.gov, g = gov ? GOVCOACH.think(G.s) : C.think(G.s);
    H.open('coach', { big: true, skin: 'hq', title: '次の手', confirm: gov ? undefined : '[data-act=do]', html: body, close() { job++; }, on(act, v) { if (act === 'no') return H.close(); if (act === 'board') { H.close(); return setTimeout(board, 60); } if (act === 'first') { const n = GOVUI.next(G.s); H.close(); return setTimeout(() => n && GOVUI.go(n[0]), 60); } if (act === 'see' && res) { const x = res.moves[+v]; H.close(); return setTimeout(() => SEE[x.to](x), 60); } if (act !== 'do' || !res) return; pick(v); } });
    const step = () => { if (my !== job) return; const t = performance.now(); let q; do q = g.next(); while (!q.done && performance.now() - t < 8); if (q.done) { res = q.value; H.sound('bell'); H.refresh(); } else requestAnimationFrame(step); }; requestAnimationFrame(step);
  }
  function pick(id) {
    const s = G.s, x = res.moves.find(q => q.id === id); if (!x) return; if (id.startsWith('pact:')) { H.close(); return setTimeout(() => H.visit('guild'), 50); } if (id === 'pledge') { H.close(); return setTimeout(() => PARTYUI.open(), 50); }
    const c = s.cash, n = s.seats, w = C.run(s, id); if (w) return H.wire(w, 'bad'); H.close(); G.emit('act', { name: 'coach', args: [], ok: true, cash: s.cash - c, seats: s.seats - n }); G.changed(); H.sound('build'); H.wire(`${x.name}。資金は${H.yen(s.cash)}`, 'good', open);
  }
  // ---- 応援の集まり。党に関心が集まった時に、会いに行くかどうかだけを聞く ----
  const WAVE = {
    local: { t: '党の地方議員が、新聞で評判です', who: '地元の人たち', act: '各地で報告会を開く', end: '報告会' },
    group: { t: '働く人の集まりで、党が話題です', who: '働く人たち', act: '集まりに出て、話をする', end: '集まり' },
    policy: { t: '党の政策に、注目が集まっています', who: '政策を知りたい人たち', act: '各地で説明会を開く', end: '説明会' },
    media: { t: '党の動画を見る人が、増えています', who: '動画で党を知った人たち', act: '各地で街頭演説を開く', end: '街頭演説' } };
  const LACK = { known: '党の名前が、まだあまり知られていません', people: '各地で迎える人が、まだ足りません', base: { local: '地方議員が、まだ少なめです', group: '団体とのつながりが、まだ弱めです', policy: '政策への信頼が、まだ低めです', media: '発信の力が、まだ足りません' } };
  const lackOf = (x, kind) => { const k = ['known', 'people', 'base'].sort((a, b) => x.part[a] - x.part[b])[0]; return k === 'base' ? LACK.base[kind] : LACK[k]; };
  function omen() {
    const s = G.s, o = s.omen; if (!o) return; const w = WAVE[o.kind];
    H.open('omen', { big: true, skin: 'turn', title: w.t, html() { if (!G.s.omen) return ''; const x = R.waveReady(G.s), did = G.s.omen.drive, go = did ? x.v : x.v + 0.25, why = R.waveWhy(G.s), n = `${(G.s.omen.at % 12) + 1}月`;
      return `<p class="lead">${did ? `${n}まで、各地を回っています。` : `${w.who}に会いに行くと、応援してくれる人が増えそうです。`}</p>${did || go >= R.WAVE_NEED ? '' : SEC.line(`${lackOf(x, o.kind)}。このままだと、大きな広がりにはならないかもしれません。`)}
${did ? '' : `<button class="key main huge" data-act="drive" ${why ? 'disabled' : ''}><b>${w.act}</b><small>${why ? `${why}　` : ''}${H.yen(R.waveCost(G.s))}</small></button>`}<button class="key" data-act="no"><b>${did ? '地図に戻る' : '今回は見送る'}</b></button>`; },
    on(act) { if (act === 'no') return H.close(); if (act === 'drive') { const w = G.act('waveDrive'); if (w) return H.wire(w, 'bad'); H.sound('build'); H.refresh(); } } });
  }
  function wave(e) {
    const w = WAVE[e.kind], s = G.s; if (e.miss) return H.note(`${w.who}への広がりは、小さく終わりました。${lackOf(e.ready, e.kind)}`, ''); if (!e.on) return H.note(`${w.who}への広がりが、落ち着きました`, '');
    H.sound('fanfare'); H.open('wave', { big: true, skin: 'turn', title: '党を応援する人が、増えています', html: `<p class="lead">${w.who}に、応援が広がっています。1年ほど続きそうです</p>${Math.round(R.count(s).seats) > s.seats ? H.facts([['いま選挙なら', `${Math.round(R.count(s).seats)}議席`, `いま ${s.seats}議席`]]) : ''}<button class="key main huge" data-act="no"><b>地図に戻る</b></button>`, on() { H.close(); } });
  }
  function later(f) { const t = () => (free(G.s) ? f() : G.s && !G.s.over && setTimeout(t, 400)); setTimeout(t, 200); }
  function tick() {
    const s = G.s; if (s?.gov && s.coached === undefined) s.coached = s.m; if (!s || s.gov || s.over || s.m < 6 || OPENING.on(s)) return; // 盤が自分から開くのは、はじめの1回だけ。その後は秘書の顔に印を付けて知らせる
    if (s.coached === undefined) { s.coached = s.m > 12 ? s.m - 12 : s.m; if (s.m <= 12 && s.vote - s.m > 1) later(open); }
  }
  // 入口は秘書の画面だけ。can=いま相談できるか、hot=1年以上相談していない
  const can = () => { const s = G?.s; return !!s && !s.over && !s.called && !s.turn && (s.gov ? !s.gov.first : s.m >= 3); }, hot = () => can() && G.s.m - (G.s.coached ?? G.s.m) >= 12;
  function init(g, w, hud) {
    G = g; W = w; H = hud; R = G.R; C = COACH;
    G.on('tick', tick); G.on('event', e => { if (e.type === 'duty') report(e); if (e.type === 'omen') { H.note(WAVE[G.s.omen.kind].t, 'good', omen); } if (e.type === 'wave') { if (e.on) later(() => wave(e)); else wave(e); } }); G.on('new', () => { job++; tick(); });
    const old = H.advice; H.advice = s => old?.(s) || (s.omen && !s.omen.drive ? { text: WAVE[s.omen.kind].t, facts: [], go: omen } : null);
  }
  return { init, open, omen, omenName: () => WAVE[G.s.omen?.kind]?.t || '', board, can, hot };
})();
