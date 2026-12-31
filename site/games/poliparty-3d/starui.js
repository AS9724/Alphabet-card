// 注目の候補者の画面。探す・選ぶ・立てる・支える。計算は star.js。hud.js の部品（H）だけを使う
const STARUI = (() => {
  let G, H, R; const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), pc = v => (v > 0 && v < 0.01 ? '1%未満' : `${Math.round(v * 100)}%`), plank = id => R.PLANKS.find(p => p.id === id).name;
  const later = f => { H.close(true); setTimeout(f, 30); }, foe = k => R.RIVALS[k].name, C = STAR.COST;
  const vow = x => { const v = STAR.vow(G.s, x); return v > 0 ? '<em class="ok">公約にある</em>' : v < 0 ? '<em class="ng">公約と反対</em>' : ''; };
  // 自分と、いちばん強い相手の票
  const race = z => (z && z.them ? `<div class="st-race" style="--c:${R.RIVALS[z.foe].color}"><span>自分<b>${Math.round(z.me)}%</b></span><i><u style="width:${z.me / (z.me + z.them) * 100}%"></u></i><span>${foe(z.foe)}<b>${Math.round(z.them)}%</b></span></div>` : '');
  function open() {
    const s = G.s; if (!s || s.over || G.night) return; STAR.box(s);
    H.open('star', { big: true, skin: 'turn', title: () => `<small>自分で選べる人 ${STAR.box(G.s).list.length}／${STAR.max(G.s)}</small>注目の候補者`, html() {
      const s = G.s, b = STAR.box(s), O = STAR.odds(s), w = STAR.huntWhy(s);
      return `${b.list.length ? '' : '<p class="lead">これから選挙を戦う人を、自分で探して選びます。選んだ人の区では、その人についてくる票が加わります。</p>'}${b.pool.length ? `<button class="key gold huge" data-act="pool"><b>応募した${b.pool.length}人に会う</b></button>` : ''}<div class="st-list">${b.list.map(x => { const p = STAR.person(s, x.i); return p ? `<button data-act="one" data-v="${x.i}" class="${x.ask ? 'ask' : ''}">${FACES.html(p.name)}<b>${esc(p.name)}<small>${R.PREFS[x.a].name}${p.h === 'L' ? '・衆議院議員' : ''}</small></b><span>${x.ask ? '返事を待っている' : STAR.mood(x)}</span><em>いま選挙なら<b>${pc(O[x.i]?.p || 0)}</b></em></button>` : ''; }).join('')}</div>${b.pool.length ? '' : H.key('hunt', 0, b.hunt !== null ? '来月、応募がそろう' : '候補者を探す', w && b.hunt === null ? w : b.hunt !== null ? '' : `${H.yen(C.hunt)}　党が知られているほど、多く集まる`, { off: w, cls: 'main huge' })}`; },
      on(a, v) { if (a === 'pool') later(pool); if (a === 'one') later(() => one(+v)); if (a === 'hunt') { if (!G.star('hunt')) { H.sound('tap'); H.refresh(); } } } });
  }
  // 最初の総選挙。3人から1人を選ぶだけ
  function maiden() {
    let id = null; H.open('star-first', { big: true, skin: 'turn', title: '<small>2月の総選挙　' + (G.s.open.at === undefined ? '' : R.PREFS[G.s.open.at].name) + '</small>だれに立ってもらいますか', html() {
      const s = G.s, L = STAR.box(s).pool, x = STAR.at(s, id); return `<div class="st-list op-pick">${L.map(y => `<button data-act="tab" data-v="${y.p.i}" aria-pressed="${y === x}" class="${y === x ? 'on' : ''}">${FACES.html(FOLK.name(y.p))}<b>${esc(FOLK.name(y.p))}</b>${y === x ? `<span>${esc(FOLK.JOB[y.p.j])}　${STAR.KIND[y.kind].name}</span>` : ''}</button>`).join('')}</div>${H.key('go', 0, x ? `${esc(FOLK.name(x.p))}さんに決める` : '1人選ぶ', '', { off: !x, cls: 'main huge' })}`; },
      on(a, v) { if (a === 'tab') { id = +v; H.sound('tap'); H.refresh(); } if (a === 'go' && id !== null) { const w = G.first(id); if (w) return H.wire(w, 'bad'); H.sound('bell'); H.close(); } } });
  }
  function pool(id = null, place = null) {
    if (OPENING.step(G.s) === 'pick') return maiden();
    const first = STAR.box(G.s).pool[0]; if (!first) return open(); if (!STAR.at(G.s, id)) id = first.p.i; let spots = null, at = place; const load = () => { spots = STAR.places(G.s, id); if (!spots.some(q => q.a === at && !q.why)) at = [...spots].filter(q => !q.why).sort((p, q) => q.p - p.p)[0]?.a ?? null; }; load();
    H.open('star-pool', { big: true, skin: 'turn', title: () => `<small>話を聞いて、だれに頼むかを決める</small>応募した人`, html() {
      const s = G.s, L = STAR.box(s).pool, x = STAR.at(s, id), K = x && STAR.KIND[x.kind], t = STAR.talkWhy(s, id), q = spots.find(y => y.a === at), full = STAR.box(s).list.length >= STAR.max(s); if (!x) return ''; // 決めた直後の描き直し
      return `<div class="st-tabs">${L.map(y => `<button data-act="tab" data-v="${y.p.i}" aria-pressed="${y === x}" class="${y === x ? 'on' : ''}">${FACES.html(FOLK.name(y.p))}<b>${esc(FOLK.name(y.p))}</b></button>`).join('')}</div>
<dl class="st-dl"><div><dt>地元と仕事</dt><dd>${R.PREFS[x.p.a].name}・${esc(FOLK.JOB[x.p.j])}</dd></div><div><dt>強み</dt><dd>${K.name}<small>${K.gain}</small></dd></div>${x.want ? `<div><dt>実現したいこと</dt><dd>${plank(x.want)}${vow(x)}</dd></div>` : ''}<div><dt>気がかり</dt><dd>${x.known ? (x.snag ? `<em class="ng">${STAR.SNAG[x.snag].name}</em><small>立候補の前に本人が説明する。票は少し減る</small>` : '<em class="ok">なし</em>') : x.talk !== null ? '来月わかる' : 'まだ聞いていない'}</dd></div></dl>
<div class="st-spots">${spots.map(y => `<button data-act="spot" data-v="${y.a}" aria-pressed="${y.a === at}" class="${y.a === at ? 'on' : ''}" ${y.why ? 'disabled' : ''}><b>${y.name}</b>${y.home ? '<small>地元</small>' : ''}<em>${y.why ? '' : `見込み ${pc(y.p)}`}</em>${y.cost && !y.why ? `<small>支部 ${H.yen(y.cost)}</small>` : ''}</button>`).join('')}</div>${race(q)}
${H.key('go', 0, q ? `${q.name}で立ってもらう` : '立てる県がない', full ? `自分で選べるのは${STAR.max(s)}人まで` : x.talk !== null ? '来月の話し合いを待っている' : '', { off: full || x.talk !== null || !q, cls: 'main huge' })}<div class="keys">${H.key('talk', 0, x.known ? '話を聞いた' : 'くわしく話を聞く', x.known ? '' : t || `${H.yen(C.talk)}・1か月`, { off: t, cls: 'plain' })}${H.key('pass', 0, '見送る', '', { cls: 'plain' })}</div>`; },
      on(a, v) { if (a === 'tab') { id = +v; at = null; load(); H.refresh(); } if (a === 'spot') { at = +v; H.refresh(); } if (a === 'talk' && !G.star('talk', id)) { H.sound('tap'); H.refresh(); }
        if (a === 'pass') { G.star('pass', id); later(STAR.box(G.s).pool.length ? pool : open); } if (a === 'go' && at !== null) { const n = FOLK.name(STAR.at(G.s, id).p), c = at; if (!G.star('choose', id, at)) { H.sound('bell'); H.note(`${n}さんが、${R.PREFS[c].name}で立つことになりました`, 'good', open); const more = STAR.box(G.s).pool.length && STAR.box(G.s).list.length < STAR.max(G.s); later(more ? pool : open); } } } });
  }
  function one(i) {
    if (!STAR.find(G.s, i) || !STAR.person(G.s, i)) return open();
    H.open('star-one', { big: true, skin: 'turn', title: () => { const p = STAR.person(G.s, i); return `<small>${esc(p?.yomi)}</small>${esc(p?.name)}`; }, html() {
      const s = G.s, x = STAR.find(s, i), p = STAR.person(s, i); if (!x || !p) return ''; const z = STAR.odds(s)[i], D = STAR.drift(s, x), S = x.snag && STAR.SNAG[x.snag], w = STAR.meetWhy(s, i), sum = D.reduce((t, q) => t + q.v, 0);
      const ask = x.ask === 'snag' ? `<div class="st-ask"><b>${S.now}</b>${H.key('fix', 0, S.fix, `${H.yen(C.fix)}　うまくいく見込み ${pc(S.p)}`, { off: s.cash < C.fix ? '資金が足りない' : null, cls: 'main' })}${H.key('cut', 0, x.snag === 'life' ? '立候補を取りやめる' : '公認を取り消す', x.snag === 'life' ? '党を離れる' : '党を離れる。党への信頼は少し戻る', { cls: 'plain' })}</div>` : x.ask === 'waver' ? `<div class="st-ask"><b>党を離れるか、迷っています</b>${H.key('meet', 0, '会って話す', w || H.yen(C.meet), { off: w, cls: 'main' })}${H.key('let', 0, '引き止めない', '党を離れる', { cls: 'plain' })}</div>` : '';
      return `<div class="st-head">${FACES.html(p.name, 'big')}<div><b>${R.PREFS[x.a].name}　${p.h === 'L' ? `衆議院議員（当選${p.w}回）` : x.lost ? `次の総選挙へ再挑戦（落選${x.lost}回）` : '次の総選挙に立つ'}</b><span>元・${esc(p.job)}　${STAR.KIND[x.kind].name}</span><span>いま選挙なら、当選の見込み <strong>${pc(z?.p || 0)}</strong></span></div></div>${race(z)}${ask}
<div class="st-will"><span>気持ち<b>${STAR.mood(x)}</b></span><i class="${x.will < 30 ? 'low' : ''}"><u style="width:${x.will}%"></u></i>${D.map(q => `<small class="${q.v > 0 ? 'ok' : 'ng'}">${q.v > 0 ? '＋' : '−'} ${q.label}</small>`).join('')}</div>${x.want ? `<dl class="st-dl"><div><dt>実現したいこと</dt><dd>${plank(x.want)}${vow(x)}</dd></div></dl>` : ''}
${p.h === 'L' ? '' : H.key('aid', x.aid ? 0 : 1, x.aid ? '活動費の支えをやめる' : '活動費を支える', x.aid ? `いま毎月${H.yen(C.aid)}` : `毎月${H.yen(C.aid)}　地元を回る時間が増え、票も伸びる`, { cls: x.aid ? 'plain' : 'main' })}<div class="keys">${x.ask === 'waver' ? '' : H.key('meet', 0, '会って話す', w || H.yen(C.meet), { off: w, cls: 'plain' })}${H.key('back', 0, '一覧に戻る', '', { cls: 'plain' })}</div>`; },
      on(a, v) { if (a === 'back') return later(open); if (a === 'aid') { G.star('setAid', i, v === '1'); H.sound('tap'); return H.refresh(); } if (a === 'meet') { if (!G.star('meet', i)) { H.sound('bell'); H.wire(`${STAR.person(G.s, i).name}さんと、これからのことを話しました`, 'good'); H.refresh(); } return; }
        if (['fix', 'cut', 'let'].includes(a)) { const r = STAR.answer(G.s, i, a); if (typeof r === 'string') return H.wire(r, 'bad'); G.changed(); H.wire(r.text, r.ok ? 'good' : 'bad'); H.note(r.text, r.ok ? '' : 'bad'); if (r.out) later(open); else H.refresh(); } } });
  }
  // 知らせ。すべて秘書が預かる
  function told(e) {
    if (!e.type.startsWith('star:')) return; const go = () => one(e.i), k = e.type.slice(5);
    if (k === 'pool') H.note(`候補者の公募に、${e.n}人が応募しました`, 'good', pool); if (k === 'known') H.note(`${e.name}さんから、くわしい話を聞けました`, '', pool); if (k === 'away') H.note(`${e.name}さんは、ほかの党から立つことになりました`, 'bad'); if (k === 'late') H.note(`返事を待っていた${e.name}さんが、応募を取り下げました`, 'bad');
    if (k === 'snag') H.note(`${e.name}さん：${STAR.SNAG[e.snag].now}。2か月以内に返事が必要です`, 'bad', go); if (k === 'waver') H.note(`${e.name}さんが、党を離れるか迷っています`, 'bad', go); if (k === 'silent') H.note(e.gone ? `${e.name}さんは、家族の事情で政治の仕事を離れました` : `${e.name}さんの件で返事が遅れ、支持を落としました`, 'bad'); if (k === 'gone') H.note(`${e.name}さんが、党を離れました`, 'bad');
  }
  let last = null; const line = x => (x.win ? `${x.by === 'pr' ? '比例で' : ''}当選` : x.gap === null ? '立候補せず' : `あと${x.gap.toFixed(1)}ポイント届かず`);
  const result = () => (last && last.m === G.s.lastVote && last.L.length ? `<div class="st-res"><small>注目の候補者</small>${last.L.map(x => `<span class="${x.win ? 'ok' : ''}">${FACES.html(x.name)}<b>${esc(x.name)}</b><em>${line(x)}</em></span>`).join('')}</div>` : '');
  function voted() { const L = last.L; for (const x of L) if (!x.win || x.first) H.note(x.win ? `${x.name}さんが${x.by === 'pr' ? '比例で' : ''}初当選しました` : `${x.name}さんは落選しました。次も立つか、話をしましょう`, x.win ? 'good' : 'bad', () => one(x.i)); }
  // 秘書のすすめ。困っている人がいる時と、まだだれも選んでいない時
  function hint() {
    const s = G.s, b = s.star, x = b?.list.find(y => y.ask), p = x && STAR.person(s, x.i); if (p) return { text: x.ask === 'snag' ? `${p.name}さんのことで、返事が必要です` : `${p.name}さんが迷っています`, facts: [x.ask === 'snag' ? STAR.SNAG[x.snag].now : '話をすると、気持ちが変わるかもしれません'], cta: '話を聞く', go: () => one(x.i) };
    if (b?.pool.length) return { text: `応募した${b.pool.length}人が、返事を待っています`, facts: ['地元、強み、実現したいことを見て選ぶ'], cta: '会ってみる', go: pool };
    if (!s.gov && !b?.n && !STAR.huntWhy(s) && s.vote - s.m > 2 && s.m < 40) return { text: '総選挙で戦う人を、探しませんか', facts: [`総選挙まで ${s.vote - s.m}か月`, `公募の費用 ${H.yen(C.hunt)}`], cta: '候補者を探す', go: open }; return null;
  }
  function init(g, w, hud) { G = g; H = hud; R = G.R; G.on('event', told); G.on('night:start', r => { last = { m: G.s.lastVote, L: r.stars || [] }; }); let wait = false; G.on('night:end', () => { wait = true; }); G.on('change', () => { if (wait && !G.night) { wait = false; if (last) voted(); } }); G.on('new', () => { last = null; }); }
  return { init, open, pool, one, hint, result };
})();
