// 政局の画面。与党からの話と、各党の動き。計算は flux.js。入口は秘書の「国会」と、新聞のニュース
const FLUXUI = (() => {
  let G, H, R; const X = FLUX, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), nm = k => R.RIVALS[k].name, later = f => { H.close(true); setTimeout(f, 30); };
  const asked = s => (s?.flux?.ask && !s.over && !s.called ? { k: s.flux.ask.k, text: `${nm(s.flux.ask.k)}から、協力の相談`, wait: s.flux.ask.until - s.m > 1 ? `あと${s.flux.ask.until - s.m}か月` : '今月まで' } : null);
  // ---- 与党からの話。選ぶと、その説明だけが出る ----
  function ask() {
    const s = G.s, a = s.flux?.ask; if (!a) return; let way = null; const q = X.vowOf(s), MORE = { help: q ? `「${esc(q.name)}」を進めてもらう約束です。守られるかは、与党しだいです` : '', join: '大臣を出せます。政府の失敗も、一緒に背負います', no: '与党は別の党をさがすか、少数のまま続けます。解散もありえます' };
    H.open('ask', { big: true, skin: 'turn', kind: 'diet', title: `<small>${esc(X.boss(s, a.k).split(' ')[0])}党首から</small>${nm(a.k)}が、協力を求めています`, html() { if (!G.s.flux?.ask) return ''; const w = way && X.askWhy(G.s, way);
      return `<p class="lead">${a.full ? 'あなたの党が加われば、与党は過半数に届きます。' : 'あなたの党だけでは足りませんが、与党は味方をふやしたい考えです。'}</p><div class="tr-way fx-way">${Object.entries(X.WAYS).map(([k, t]) => `<button data-act="way" data-v="${k}" aria-pressed="${k === way}" class="${k === way ? 'on' : ''}"><b>${t}</b>${k === way ? `<span>${MORE[k]}</span>` : ''}</button>`).join('')}</div>${H.key('go', 0, 'こう返事する', way ? w || '' : '1つ選ぶ', { off: !way || w, cls: 'main huge' })}${H.key('wait', 0, '返事を待ってもらう', '', { cls: 'plain' })}`; },
      on(act, v) { if (act === 'way') { way = v; H.sound('pick'); H.refresh(); } if (act === 'wait') H.close(); if (act === 'go' && way) { const r = G.flux('reply', way); if (!r) return H.refresh(); H.sound(way === 'join' ? 'fanfare' : 'bell'); H.close(); H.wire({ help: `${nm(a.k)}に協力することになりました`, join: '連立に加わりました', no: `${nm(a.k)}への協力を断りました` }[way], way === 'no' ? '' : 'good', () => TRENDUI.paper('news')); } } });
  }
  // ---- 各党の動き。党を選ぶと、いまの様子と、党首に会うボタンが出る ----
  function rivals() {
    const s = G.s; X.box(s); let sel = null, said = null;
    H.open('flux', { big: true, skin: 'turn', kind: 'diet', title: '各党の動き', html() { const l = X.view(G.s), w = X.meetWhy(G.s), a = asked(G.s);
      return `${a ? `<button class="tv-row hot" data-act="ask"><i>${TRENDUI.icon('hall')}</i><span><small>${a.wait}</small><b>${a.text}</b></span></button>` : ''}<div class="tv-list">${l.map(x => `<button class="tv-row fx-row ${x.k === sel ? 'on' : ''}" data-act="sel" data-v="${x.k}" aria-pressed="${x.k === sel}"><i class="fx-c" style="background:${x.color}"></i><span><small>${x.side}　衆議院${x.seats}　参議院${x.up}</small><b>${x.name}　${esc(x.boss)}</b>${x.k === sel ? `<em>${x.firm}<br>${x.feel}<br>ゆずれない政策：${esc(x.red)}</em>` : ''}</span></button>`).join('')}</div>${said ? `<div class="tr-got"><b>${said}</b></div>` : H.key('meet', 0, sel === null ? '党首と会う' : `${nm(sel)}の党首と会う`, sel === null ? '党を選ぶ' : w || H.yen(X.MEET), { off: sel === null || w, cls: 'main huge' })}${H.key('plank', 0, '各党の政策を見る', '', { cls: 'plain' })}`; },
      on(act, v) { if (act === 'sel') { sel = +v === sel ? null : +v; said = null; H.sound('pick'); H.refresh(); } if (act === 'ask') later(ask); if (act === 'plank') later(PARTYUI.rivals); if (act === 'meet' && sel !== null) { const r = G.flux('meet', sel); if (r) { said = esc(r.text); H.sound(r.go === 'good' ? 'good' : r.go === 'seen' ? 'bad' : 'bell'); } H.refresh(); } } });
  }
  // 大きく動いた時だけ、上に短く出す。ほかは新聞で読める
  const SAY = { lead: e => [`${nm(e.k)}の党首が代わりました`, ''], part: e => [`${nm(e.k)}が連立を離れました${e.low ? '。与党は過半数割れです' : ''}`, 'big'], join: e => [`${nm(e.k)}が連立に加わりました`, 'big'], cut: e => [`${nm(e.k)}から、連立の解消を告げられました`, 'bad'], quit: e => [`${nm(e.k)}を離れた議員${e.mine}人が、党に加わりました`, 'big'], kept: e => [{ yes: '与党が、約束した政策を進めます', half: '与党との約束は、一部だけ進みます', no: '与党が、約束を先送りしました', gone: '約束をした党が、政権を離れました' }[e.go], e.bad ? 'bad' : e.go === 'yes' ? 'big' : ''] };
  function event(e) { if (e.type !== 'flux' || !e.big) return; if (e.what === 'ask') { H.sound('bell'); return H.wire(`${nm(e.k)}から、協力してほしいという話が来ています`, 'good', ask); } const t = SAY[e.what]?.(e); if (t) { if (t[1] === 'bad') H.sound('bad'); H.wire(t[0], t[1], () => TRENDUI.paper('news')); } }
  function init(g, hud) { G = g; H = hud; R = G.R; G.on('event', event); }
  return { init, ask, rivals, asked };
})();
