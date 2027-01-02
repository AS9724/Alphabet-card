// 制度便覧の画面。題の画面、秘書、盤の「制度」から開く。どの画面の上にも出せるように dialog を使う
const GUIDEUI = (() => {
  const M = SEIDO, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); let G, d = null, ch = 0, on = null;
  const live = () => (G?.s && !document.body.classList.contains('intro') ? G.s : null);
  // 1つの項目。遊ぶのに使う話を先に、実際の制度はその下に
  function item(t) {
    const s = live(), now = s && t.now ? t.now(s) : null, part = (k, n, x) => (x ? `<section class="gd-${k}"><h3>${n}</h3><p>${esc(x)}</p></section>` : '');
    return `<article class="gd-item">${now ? `<p class="gd-now"><small>いまの党</small><b>${esc(now)}</b></p>` : ''}${part('game', 'ゲームでは', t.game)}${part('real', '実際の制度', t.real)}${part('diff', 'ゲームとの違い', t.diff)}${t.law || t.src ? `<p class="gd-law">${esc(t.law)}${t.src ? `<a href="${t.src[1]}" target="_blank" rel="noopener noreferrer">出典　${esc(t.src[0])}</a>` : ''}</p>` : ''}</article>`;
  }
  function year(c) { const s = live(), m = s ? s.m % 12 + 1 : 0, at = m ? [...c.year].reverse().find(x => x[0] <= m) : null; return `<ol class="gd-year">${c.year.map(x => `<li class="${x === at ? 'on' : ''}"><b>${x[0]}月</b><span>${x[1]}<small>${x[2]}</small></span></li>`).join('')}</ol>`; }
  // 一覧と本文は別の画面。本文を読む間は、分類のボタンを出さない
  function draw() {
    const c = M.CH[ch], t = on && c.list.find(x => x.id === on), x = '<button class="gd-x" data-g="x" aria-label="閉じる"></button>';
    d.innerHTML = t ? `<header><button class="gd-back" data-g="back" aria-label="一覧に戻る"></button><h2><small>${c.name}</small>${esc(t.name)}</h2>${x}</header><div class="gd-body">${item(t)}</div>`
      : `<header><h2>制度便覧</h2>${x}</header><nav>${M.CH.map((q, i) => `<button data-g="ch" data-v="${i}" aria-pressed="${i === ch}" aria-label="${q.name}">${q.tab}</button>`).join('')}</nav><div class="gd-body">${c.year ? year(c) : `<div class="gd-list">${c.list.map(q => `<button data-g="on" data-v="${q.id}">${esc(q.name)}</button>`).join('')}</div>`}<p class="gd-src">地図の一部は、地球地図日本（国土地理院）をもとに作成</p></div>`;
  }
  function open(id) {
    if (d) return; const f = id && M.find(id); ch = id === 'YEAR' ? M.CH.findIndex(x => x.id === 'year') : f ? M.CH.indexOf(f.c) : ch; on = f ? id : null; const back = document.activeElement, held = G && !G.modal; if (held) G.modal = true; // 読む間は時間を止める
    d = document.createElement('dialog'); d.id = 'guide'; d.setAttribute('aria-label', '制度便覧'); document.body.append(d); draw();
    d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { if (e.target === d) return d.close(); const b = e.target.closest('[data-g]'); if (!b) return; HUD.sound('tap'); const k = b.dataset.g, v = b.dataset.v; if (k === 'x') return d.close(); const was = on; if (k === 'ch') { ch = +v; on = null; } if (k === 'on') on = v; if (k === 'back') on = null; draw(); d.querySelector(k === 'on' ? '.gd-back' : k === 'back' ? `[data-v="${was}"]` : `[data-g="ch"][data-v="${v}"]`)?.focus(); });
    d.addEventListener('close', () => { d.remove(); d = null; if (held) G.modal = false; back?.focus?.(); }); d.showModal();
  }
  function init(g) { G = g; document.addEventListener('click', e => { const b = e.target.closest('[data-guide]'); if (b) { HUD.sound('tap'); open(b.dataset.guide || null); } }); }
  return { init, open };
})();
