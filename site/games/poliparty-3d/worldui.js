// 世界の画面。計算は abroad.js（ABROAD）、ここは「見せる・押す・返す」だけ
const WORLDUI = (() => {
  const $ = q => document.querySelector(q), esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  let G, W, H, sel = null, lastTop = -1;

  const JAPAN = { x: 0.64, y: 0.58 };
  // 架空の島のかたち（実在の地図・国旗は使わない）
  const ISLANDS = {
    fuel: 'M-34,-7 C-26,-16 8,-17 28,-9 C37,-2 31,12 10,14 C-12,15 -32,10 -36,1 Z',
    market: 'M-31,-9 C-8,-17 23,-14 33,-3 C37,7 19,15 -6,14 C-25,12 -37,2 -31,-9 Z',
    study: 'M-37,-8 C-18,-16 18,-15 37,-3 C41,6 24,13 2,13 C-22,14 -41,7 -37,-8 Z',
    near: 'M-34,-8 C-14,-14 20,-13 32,-2 C36,8 18,13 -8,12 C-28,11 -38,3 -34,-8 Z',
    japan: 'M-18,-17 C-6,-21 10,-13 18,-2 C24,8 16,18 0,18 C-16,16 -24,6 -20,-6 Z',
  };
  const relColor = r => (r < 35 ? 'var(--red)' : r < 60 ? 'var(--gold)' : 'var(--leaf)');
  const relWidth = r => (2 + clamp(r, 0, 100) / 100 * 4.5).toFixed(1);
  const fuelPct = v => Math.round(clamp((v + 1.5) / 3.5 * 100, 4, 98));
  const ecoPct = v => Math.round(clamp((v + 1.5) / 3.5 * 100, 4, 98));
  const tensePct = v => Math.round(clamp(v, 4, 98));
  const dealLabel = id => ({ energy: '燃料の合意', trade: '貿易の合意', tech: '技術の合意' }[id] || '合意');
  const mapSvg = (v, activeId) => {
    const VW = 340, VH = 172, px = x => Math.round(42 + x * (VW - 84)), py = y => Math.round(24 + y * (VH - 48));
    const jx = px(JAPAN.x), jy = py(JAPAN.y);
    const lines = v.lands.map(l => {
      const lx = px(l.x), ly = py(l.y), mx = Math.round((jx + lx) / 2), my = Math.round((jy + ly) / 2);
      const col = relColor(l.rel), sw = relWidth(l.rel);
      const dash = l.rel < 35 ? 'stroke-dasharray="5 4"' : '';
      const seal = l.dealt ? `<g transform="translate(${mx} ${my})"><circle r="7" fill="var(--green)" stroke="var(--paper)" stroke-width="2"/><path d="M-3 0l2 2 4-4" fill="none" stroke="var(--paper)" stroke-width="1.8"/></g>` : '';
      return `<g class="wu-link" data-id="${l.id}"><line x1="${jx}" y1="${jy}" x2="${lx}" y2="${ly}" stroke="${col}" stroke-width="${sw}" stroke-linecap="round" ${dash}/>${seal}</g>`;
    }).join('');
    const nodes = v.lands.map(l => {
      const lx = px(l.x), ly = py(l.y), on = l.id === activeId;
      return `<g class="wu-land ${on ? 'on' : ''} ${l.here ? 'here' : ''}" data-act="land" data-v="${l.id}" role="button" tabindex="0" aria-label="${esc(l.name)} 関係${l.rel}" transform="translate(${lx} ${ly})">
        <path class="wu-shape" d="${ISLANDS[l.id] || ISLANDS.near}"/>
        ${l.here ? '<circle class="wu-dot" cx="18" cy="-12" r="5"/>' : ''}
        <text y="4" text-anchor="middle">${esc(l.name)}</text>
      </g>`;
    }).join('');
    return `<svg class="wu-map" viewBox="0 0 ${VW} ${VH}" role="img" aria-label="日本と4つの国の関係図">
      <rect class="wu-sea" width="${VW}" height="${VH}" rx="14"/>
      <path class="wu-wave" d="M18 118q18-6 36 0t36 0M242 126q18-6 36 0t36 0M130 22q16-5 32 0"/>
      ${lines}
      <g class="wu-japan" transform="translate(${jx} ${jy})"><path d="${ISLANDS.japan}"/><text y="4" text-anchor="middle">日本</text></g>
      ${nodes}
    </svg>`;
  };
  const metricBtn = (key, label, word, pct, tone) => `<button class="wu-met ${tone}" data-act="met" data-v="${key}"><span class="wu-ml"><b>${label}</b><em>${esc(word)}</em></span><i><u style="width:${pct}%"></u></i></button>`;
  const WHY_MAP = {
    fuel: v => [['国内で変わるもの', '電気代・ガソリン・物価'], ['物価への上乗せ', `${v.fuel.price >= 0 ? '+' : '−'}${Math.abs(v.fuel.price).toFixed(2)}%`], ['いまの状態', v.fuel.word]],
    eco: v => [['国内で変わるもの', '輸出と景気の伸び'], ['いまの状態', v.eco.word]],
    tense: v => [['国内で変わるもの', '海の危機・燃料・物価'], ['日本の備え', v.guard.word, v.guard.word === '足りない'], ['相手の警戒', v.guard.watch, v.guard.watch === '大きい'], ['いまの状態', `${v.tense.word}（${Math.round(v.tense.v)}）`, v.tense.v >= 45]],
  };
  function applyView(v, activeId) {
    const mapEl = $('#pan .wu-mapwrap');
    if (mapEl) {
      for (const l of v.lands) {
        const ln = mapEl.querySelector(`.wu-link[data-id="${l.id}"] line`);
        if (ln) { ln.setAttribute('stroke', relColor(l.rel)); ln.setAttribute('stroke-width', relWidth(l.rel)); if (l.rel < 35) ln.setAttribute('stroke-dasharray', '5 4'); else ln.removeAttribute('stroke-dasharray'); }
        const nd = mapEl.querySelector(`.wu-land[data-v="${l.id}"]`);
        if (nd) nd.classList.toggle('on', l.id === activeId);
      }
    }
    const setBar = (k, pct, word) => {
      const b = $(`#pan .wu-met[data-v="${k}"]`); if (!b) return;
      const u = b.querySelector('u'); if (u) u.style.width = pct + '%';
      const em = b.querySelector('em'); if (em) em.textContent = word;
    };
    setBar('fuel', fuelPct(v.fuel.v), v.fuel.word);
    setBar('eco', ecoPct(v.eco.v), v.eco.word);
    setBar('tense', tensePct(v.tense.v), v.tense.word);
  }

  function open(selId, animFrom) {
    const s = G.s; if (!s || typeof ABROAD === 'undefined') return;
    const real = ABROAD.view(s);
    sel = selId || real.event?.land || sel || real.lands[0]?.id;
    let firstAnim = !!animFrom;
    H.open('world', {
      big: true, skin: 'world', title: '世界の動き',
      html() {
        const v = firstAnim ? animFrom : ABROAD.view(G.s);
        const cur = ABROAD.view(G.s);
        const l = cur.lands.find(x => x.id === sel) || cur.lands[0];
        const dealtText = l.dealt ? `${dealLabel(l.deal)}（あと${Math.max(0, l.dealt.until - G.s.m)}か月）` : '合意なし';
        const fuelTone = cur.fuel.v > 0.4 ? 'bad' : cur.fuel.v < -0.4 ? 'good' : '';
        const ecoTone = cur.eco.v > 0.4 ? 'good' : cur.eco.v < -0.4 ? 'bad' : '';
        const tenseTone = cur.tense.v >= 45 ? 'bad' : cur.tense.v < 25 ? 'good' : '';
        return `<div class="wu">
          <div class="wu-mapwrap">${mapSvg(v, l.id)}</div>
          <div class="wu-mets">
            ${metricBtn('fuel', '燃料の値段', v.fuel.word, fuelPct(v.fuel.v), fuelTone)}
            ${metricBtn('eco', '世界の景気', v.eco.word, ecoPct(v.eco.v), ecoTone)}
            ${metricBtn('tense', '海の緊張', v.tense.word, tensePct(v.tense.v), tenseTone)}
          </div>
          <div class="wu-card">
            <div class="wu-head"><b>${esc(l.name)}</b><span>${esc(l.who)}</span><em>関係 ${l.rel}・${esc(l.word)}</em></div>
            <p class="wu-desc">${esc(l.good)}／${esc(dealtText)}</p>
            <div class="wu-actions">
              ${cur.event ? `<button class="key hot" data-act="ev"><b>出来事に答える</b><small>あと${cur.event.left}か月</small></button>` : ''}
              ${G.s.gov ? `<button class="key main" data-act="summit"><b>首脳会談へ</b></button>` : ''}
            </div>
          </div>
        </div>`;
      },
      on(act, val, el) {
        if (act === 'land') { sel = val; firstAnim = false; H.refresh(); H.sound('tap'); }
        else if (act === 'met') {
          const rows = WHY_MAP[val]?.(ABROAD.view(G.s));
          if (rows) H.why(el, { fuel: '燃料の値段', eco: '世界の景気', tense: '海の緊張' }[val], rows.map(([a, b, bad]) => ({ label: a, v: b, bad })), null); if (val === 'tense') document.getElementById('why').insertAdjacentHTML('beforeend', `<p class="wu-risk">${ABROAD.view(G.s).guard.risk}</p>`);
          H.sound('tap');
        }
        else if (act === 'ev') openEvent();
        else if (act === 'summit') { H.close(true); GOVUI.open.visit(); }
      },
    });
    if (firstAnim) {
      firstAnim = false;
      requestAnimationFrame(() => requestAnimationFrame(() => applyView(ABROAD.view(G.s), sel)));
    }
  }

  function openEvent() {
    const s = G.s; if (!s || typeof ABROAD === 'undefined') return;
    const v = ABROAD.view(s), ev = v.event; if (!ev) return open();
    const land = v.lands.find(x => x.id === ev.land);
    H.open('worldev', {
      big: true, skin: 'world', know: `world:${ev.id}${ev.gov ? 'g' : ''}`, confirm: '.wu-opt',
      title: `<small>${ev.gov ? '世界の出来事' : '世界の出来事・考えを示す'}　あと${ev.left}か月</small>${esc(ev.name)}`,
      html() {
        const cur = ABROAD.view(G.s).event; if (!cur) return '';
        return `<div class="wu-ev ${cur.gov ? '' : 'opp'}">
          <p class="wu-evtext">${land && !cur.text.includes(land.name) ? `<b>${esc(land.name)}</b>：` : ''}${esc(cur.text)}${cur.cause ? `<br><b>起きた理由</b>：${esc(cur.cause)}` : ''}</p>
          <div class="wu-opts">${cur.opts.map(o => `<button class="wu-opt" data-act="pick" data-v="${o.k}">
            <div class="wu-opt-top">${cur.gov && o.p !== undefined ? `<span class="wu-odds"><b>${Math.round(o.p * 100)}%</b><small>見込み</small></span>` : ''}<strong>${esc(o.name)}</strong></div>
            ${H.fit(o.hint, o.fit)}${H.fx({ up: Math.round((o.pop || 0) * 0.5) * 0.6, triad: { grow: o.triad?.grow }, rel: o.rel, tense: o.tense, pay: o.cost })}${H.who(o.good, o.bad)}
          </button>`).join('')}</div>
          <p class="wu-note">${cur.left}か月で決めないと「${esc(cur.opts[2].name)}」になり、内閣の支持が2下がります</p>
        </div>`;
      },
      on(act, k) {
        if (act !== 'pick') return;
        const before = ABROAD.view(G.s), target = before.event?.land;
        const why = G.world(+k);
        if (why) return H.wire(why, 'bad');
        H.sound('build');
        H.close(true);
        open(target, before);
      },
    });
  }

  const free = () => !H.busy() && !G.modal && !G.night && G.s && !G.s.over && !G.s.turn && !G.s.called;
  const later = f => { const t = () => (free() ? f() : G.s && !G.s.over && setTimeout(t, 450)); setTimeout(t, 250); };

  // スマホでは、知らせの帯を左上のボタンの下に出す（支持の丸だけの時は横が空いているので、世界のボタンだけを避ける）
  let lt = 0; const wireTop = b => { const g = document.getElementById('gvg'), bot = e => (e && !e.hidden && e.offsetHeight ? e.getBoundingClientRect().bottom + 8 : 0), v = innerWidth > 700 ? 0 : Math.round(Math.max(bot(b), g?.querySelector('.ring') && !g.querySelector('.nx') ? 0 : bot(g))); if (v !== lt) { lt = v; document.body.style.setProperty('--lt', v + 'px'); } };
  const GLOBE = '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 2.6 4 5.600 4 9s-1 6.400-4 9c-3-2.600-4-5.600-4-9s1-6.400 4-9z"/></svg>';
  function placeBtn() {
    const b = $('#worldBtn'); if (!b) return;
    const tEl = document.getElementById('title'), intro = tEl && !tEl.hidden;
    const off = intro || G.night || !G.s || G.s.over || !!H.pan || G.view.level !== 'japan' || typeof ABROAD === 'undefined';
    if (b.hidden !== off) b.hidden = off;
    if (off) return wireTop(b);
    const ev = ABROAD.view(G.s).event;
    b.classList.toggle('hot', !!ev);
    const html = ev ? `${GLOBE}<em class="wu-badge">あと${ev.left}か月</em>` : GLOBE;
    if (b._h !== html) b.innerHTML = b._h = html;
    // #gvg（政権・野党の法案ボタン）の下に置いて重ならないようにする
    const gvg = document.getElementById('gvg');
    const baseTop = (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--top')) || 140) + 8 + (innerWidth <= 759 && document.querySelector('#alarm button') ? 52 : 0); // 資金の警告が出ている間は、その下
    let top = baseTop, left = '', ring = gvg && !gvg.hidden && innerWidth <= 700 ? gvg.querySelector('.ring,.nx') : null; // スマホでは横に並べる。下は知らせの帯が使う
    b.classList.toggle('side', !!ring);
    if (ring) { const r = ring.getBoundingClientRect(); top = Math.round(r.top); left = Math.round(r.right + 8) + 'px'; } else
    if (gvg && !gvg.hidden && gvg.offsetHeight > 0) {
      const r = gvg.getBoundingClientRect();
      if (r.width > 0 && r.bottom > baseTop) top = Math.round(r.bottom + 8);
    }
    if (b.style.left !== left) b.style.left = left;
    if (top !== lastTop) { lastTop = top; b.style.top = top + 'px'; } wireTop(b);
  }

  function init(g, w, hud) {
    G = g; W = w; H = hud;
    $('#ui').insertAdjacentHTML('beforeend', '<button id="worldBtn" hidden aria-label="世界"></button>');
    $('#worldBtn').onclick = () => {
      if (!free()) return;
      H.sound('tap');
      const ev = typeof ABROAD !== 'undefined' && ABROAD.view(G.s).event;
      ev ? openEvent() : open();
    };
    G.on('event', e => {
      if (e.type !== 'world') return;
      if (e.news) return H.wire(`世界：${e.title}。政府は「${e.name}」と決めました`, '', () => open(e.land));
      if (e.result) return H.wire(`「${e.title}」：${e.ok ? (e.calm ? '落ち着いた判断と評価' : 'うまくいった') : 'うまくいかなかった'}（見込み${Math.round(e.p * 100)}%、支持 ${e.d >= 0 ? '+' : '−'}${Math.abs(e.d)}）`, e.ok ? 'good' : 'bad');
      if (e.on) later(() => ABROAD.view(G.s).event && openEvent());
      else if (e.auto) H.wire(`世界の出来事「${e.title}」は期限が来て「${e.name}」になりました`, '');
    });
    W.frame.push(placeBtn);
    // 左上のボタンや上の帯が変わったら、次のコマを待たずにその場で置き直す（重い時に1コマ重なって見えるのを防ぐ）
    const now = () => { if (G.s) placeBtn(); }, gvg = document.getElementById('gvg'), mo = new MutationObserver(now);
    if (gvg) { mo.observe(gvg, { attributes: true, childList: true, subtree: true, characterData: true }); new ResizeObserver(now).observe(gvg); }
    mo.observe(document.body, { attributes: true, attributeFilter: ['class'] }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['style'] });
  }

  return { init, open, event: openEvent };
})();
