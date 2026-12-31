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
  const TRI = [['known', '知られている'], ['people', '候補者がいる'], ['talk', '話題がある']];
  // ---- 与党の「次の手」。押すと、その手を選んだ状態で決める画面が開く ----
  const LEAD = { vote: '支持が上がる', grow: '経済が成長する', sound: '借金が減る' }, sgn = (v, d) => { const x = Math.abs(v).toFixed(d); return +x ? `${v > 0 ? '+' : '−'}${x}` : '±0'; };
  const DAILY = { vote: 'seat', grow: 'good', sound: 'cash' }, num = (n, v, d, u, up) => { const t = sgn(v, d); return `<span>${n}<b class="${t === '±0' ? '' : (v > 0) === up ? 'up' : 'dn'}">${t}${t === '±0' ? '' : u}</b></span>`; };
  function rule() {
    const s = G.s, V = GOV, d = V.days(s), n = GOVUI.next(s), first = n?.[3] && !['budget', 'spare'].includes(n[0]) ? n : null;
    const top = H.facts([['内閣支持率', `${Math.round(s.gov.approve)}%`, res?.worst ? `${res.worst.name}で下がっている` : ''], ['国会', d ? `あと${d}日` : '閉会中', d ? '' : '次は10月か1月'], ['総選挙まで', `${s.vote - s.m}か月`, `いま ${s.seats}議席`]]);
    if (!res) return `<p class="lead">打てる手を1つずつ試しています</p>${top}<div class="co-wait"><i></i></div>`;
    return `${top}${first ? `<button class="key main" data-act="first"><b>先に決める　${esc(first[2])}</b></button>` : ''}
${res.moves.length ? `<div class="co-moves co-gov">${res.moves.map((x, i) => `<button class="w-${DAILY[x.lead]}" data-act="see" data-v="${i}"><small>${LEAD[x.lead]}${x.vow ? '　公約' : ''}</small><strong>${esc(x.name)}</strong><p>${num('支持', x.d.app, 1, '%', true)}${num('国の経済', x.d.gdp, 0, '兆円', true)}${num('借金', x.d.debt, 0, '兆円', false)}</p><span>${[x.p !== null ? `${x.to === 'plan' ? '成功' : '成立'}見込み ${pc(x.p)}` : '', esc(x.bad)].filter(Boolean).join('　')}</span></button>`).join('')}</div><p class="note">何もしない時との差。支持は1年、国は4年後</p>` : '<p class="lead">いまは、待つのがよい時期です</p>'}`;
  }
  const SEE = { diet: x => GOVUI.open.diet(x.arg, x.way), budget: x => GOVUI.open.budget(x.arg), spare: x => GOVUI.open.spare(x.arg), plan: x => GOVUI.open.put('ind', x.arg), visit: () => GOVUI.open.visit() };
  function body() {
    if (G.s.gov) return rule(); const s = G.s, r = C.ready(s), low = TRI.map(x => x[0]).sort((a, b) => r[a] - r[b])[0], tri = `<div class="co-tri">${TRI.map(([k, n]) => bar(n, r[k], k === low)).join('')}</div>`;
    if (!res) return `<p class="lead">打てる手を1つずつ試し、次の総選挙の見込みを比べています</p>${tri}<div class="co-wait"><i></i></div>`;
    return `<p class="lead"><b>${esc(res.line)}</b></p>${tri}
${res.moves.length ? `<div class="co-moves">${res.moves.map(x => `<button class="w-${x.way}" data-act="do" data-v="${x.id}"><small>${WAY[x.way]}</small><strong>${esc(x.name)}</strong><p>${gain(x)}<span>${money(x)}</span></p></button>`).join('')}</div>` : '<p class="lead">いまは、ためて待つのがよい時期です</p>'}
<button class="key" data-act="board"><b>執行部を見る</b></button>`;
  }
  // ---- 執行部。仕事を進める人は、3か月に1度、自分の分野を進める ----
  const DID = { aid: e => `支部長の活動費を「${R.AID[e.n].name}」にした`, wave: () => '全国で公募と集会を開き、波に備えた', hire: e => `候補者になれる人を${e.n}人公募した`, appeal: e => `寄付を呼びかけ、${H.yen(e.n)}集めた`, party: e => `パーティーで${H.yen(e.n)}集めた`, repay: e => `銀行へ${H.yen(e.n)}返した`, lend: e => `支援者から${H.yen(e.n)}借りた`, bet: e => `「${R.BETS[e.n].name}」を始めた` };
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
  // ---- 波 ----
  const PART = { known: '知られている', people: '候補者がいる', base: '積み重ね', drive: '全国での備え' };
  const parts = x => { const low = Object.keys(PART).sort((a, b) => x.part[a] - x.part[b])[0]; return Object.keys(PART).map(k => bar(PART[k], x.part[k], k === low)).join(''); };
  function omen() {
    const s = G.s; if (!s.omen) return; const w = R.WAVES[s.omen.kind];
    H.open('omen', { big: true, skin: 'turn', know: 'omen', title: `<small>前ぶれ</small>${w.name}`, html() { if (!G.s.omen) return ''; const x = R.waveReady(G.s), why = R.waveWhy(G.s), cost = R.waveCost(G.s);
      return `<p class="lead">${w.omen}。${G.s.omen.at - G.s.m}か月後<span class="once">に、大きな伸びになるかもしれない</span></p><div class="co-tri">${bar('備え', x.v, !x.ok, R.WAVE_NEED)}</div><p class="note"><span class="once">基準をこえると党が大きく伸び始める。備えが多いほど、伸びも大きくなる。</span>いまは${x.ok ? '足りている' : 'まだ足りない'}</p><div class="co-tri thin">${parts(x)}</div>
<button class="key main huge" data-act="drive" ${why ? 'disabled' : ''}><b>${G.s.omen.drive ? '備えは進んでいる' : '全国で公募と集会を開く'}</b><small>${G.s.omen.drive ? '' : why === null ? `${H.yen(cost)}　資金 ${H.yen(G.s.cash)}` : `${why}　${H.yen(cost)}　資金 ${H.yen(G.s.cash)}`}</small></button><button class="key" data-act="no"><b>成り行きを見る</b></button>`; },
    on(act) { if (act === 'no') return H.close(); if (act === 'drive') { const w = G.act('waveDrive'); if (w) return H.wire(w, 'bad'); H.sound('build'); H.refresh(); } } });
  }
  function wave(e) {
    const w = R.WAVES[e.kind], s = G.s, left = s.vote - s.m; if (!e.on && !e.miss) return H.wire(`「${w.name}」の伸びが落ち着きました`, ''); H.sound(e.on ? 'fanfare' : 'bad');
    const low = e.ready && Object.keys(PART).filter(k => k !== 'drive').sort((a, b) => e.ready.part[a] - e.ready.part[b])[0], fix = { known: '発信に力を入れて、党の名前を広める', people: '支部を置き、候補者になれる人を増やす', base: 'いまの育て方を続けて、土台を厚くする' }[low];
    H.open('wave', { big: true, skin: 'turn', know: 'wave', title: `<small>${e.on ? '躍進の波' : '今回は伸びず'}</small>${w.name}`, html: e.on ? `<p class="lead"><span class="once">これまでの積み重ねが実を結び、党を支える人が大きく増え始めた。</span>${s.wave ? s.wave.until - s.m : 15}か月つづく</p>${H.facts([['いま選挙なら', `${Math.round(R.count(s).seats)}議席`, `いま ${s.seats}議席`], ['総選挙まで', `${left}か月`, left <= 15 ? '波の間に行われる' : '解散がなければ、波の後']])}<p class="lead once">候補者と資金をそろえるほど、議席に変わる</p><button class="key main huge" data-act="coach"><b>次の手を相談する</b></button><button class="key" data-act="no"><b>地図に戻る</b></button>` : `<p class="lead once">関心は集まったが、受け止める備えが足りなかった</p><div class="co-tri thin">${parts(e.ready)}</div><p class="lead">次に向けて：${fix}</p><button class="key main huge" data-act="no"><b>地図に戻る</b></button>`,
      on(act) { H.close(); if (act === 'coach') setTimeout(open, 60); } });
  }
  function later(f) { const t = () => (free(G.s) ? f() : G.s && !G.s.over && setTimeout(t, 400)); setTimeout(t, 200); }
  function tick() {
    const s = G.s; if (s?.gov && s.coached === undefined) s.coached = s.m; if (!s || s.gov || s.over || s.m < 6 || OPENING.on(s)) return; // 盤が自分から開くのは、はじめの1回だけ。その後は秘書の顔に印を付けて知らせる
    if (s.coached === undefined) { s.coached = s.m > 12 ? s.m - 12 : s.m; if (s.m <= 12 && s.vote - s.m > 1) later(open); }
  }
  // 入口は秘書の画面だけ。can=いま相談できるか、hot=1年以上相談していない
  const can = () => { const s = G?.s; return !!s && !OPENING.on(s) && !s.over && !s.called && !s.turn && (s.gov ? !s.gov.first : s.m >= 3); }, hot = () => can() && G.s.m - (G.s.coached ?? G.s.m) >= 12;
  function init(g, w, hud) {
    G = g; W = w; H = hud; R = G.R; C = COACH;
    G.on('tick', tick); G.on('event', e => { if (e.type === 'duty') report(e); if (e.type === 'omen') { if (G.s.omened) H.wire(`前ぶれ「${R.WAVES[G.s.omen.kind].name}」`, 'good', omen); else { G.s.omened = true; later(omen); } } if (e.type === 'wave') { if (e.on || e.miss) later(() => wave(e)); else wave(e); } }); G.on('new', () => { job++; tick(); });
    const old = H.advice; H.advice = s => old?.(s) || (s.omen ? { text: `前ぶれ「${R.WAVES[s.omen.kind].name}」。あと${s.omen.at - s.m}か月`, facts: [`備え ${pc(R.waveReady(s).v)}（必要 ${pc(R.WAVE_NEED)}）`, s.omen.drive ? '全国での備えを進めた' : `全国での備え ${H.yen(R.waveCost(s))}`], go: omen } : s.wave ? { text: `躍進の波「${R.WAVES[s.wave.kind].name}」。あと${s.wave.until - s.m}か月`, facts: [`いま選挙なら ${Math.round(R.count(s).seats)}議席`, `総選挙まで ${s.vote - s.m}か月`], go: open } : null);
  }
  return { init, open, omen, board, can, hot };
})();
