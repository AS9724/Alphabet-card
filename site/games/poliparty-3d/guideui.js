// 制度便覧の画面。題の画面、秘書、盤の「制度」から開く。どの画面の上にも出せるように dialog を使う
const GUIDEUI = (() => {
  const M = SEIDO, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); let G, d = null, ch = 0, on = null;
  const live = () => (G?.s && !document.body.classList.contains('intro') ? G.s : null);
  function item(t) {
    const s = live(), now = s && t.now ? t.now(s) : null, part = (k, n, x) => (x ? `<div class="gd-${k}"><dt>${n}</dt><dd>${esc(x)}</dd></div>` : '');
    return `<article class="gd-item">${t.law || t.tags.length ? `<p class="gd-law">${t.tags.map(k => `<i class="${k}">${M.TAGS[k]}</i>`).join('')}<span>${esc(t.law)}</span></p>` : ''}<dl>${part('real', '実際', t.real)}${part('game', 'ゲーム', t.game)}${part('diff', '違い', t.diff)}</dl>${now ? `<p class="gd-now">いまの党<b>${esc(now)}</b></p>` : ''}${t.src ? `<a class="gd-src" href="${t.src[1]}" target="_blank" rel="noopener noreferrer">出典　${esc(t.src[0])}</a>` : ''}</article>`;
  }
  function year(c) { const s = live(), m = s ? s.m % 12 + 1 : 0, at = m ? [...c.year].reverse().find(x => x[0] <= m) : null; return `<ol class="gd-year">${c.year.map(x => `<li class="${x === at ? 'on' : ''}"><b>${x[0]}月</b><span>${x[1]}<small>${x[2]}</small></span></li>`).join('')}</ol>`; }
  function draw(top) {
    const c = M.CH[ch]; const slim = innerWidth < 760; if (c.list.length && on !== '' && !c.list.some(x => x.id === on)) on = slim ? '' : c.list[0].id; // スマホは一覧か本文のどちらか
    d.innerHTML = `<header><h2>制度便覧</h2><button class="gd-x" data-g="x" aria-label="閉じる"></button></header><nav>${M.CH.map((x, i) => `<button data-g="ch" data-v="${i}" aria-pressed="${i === ch}">${x.name}</button>`).join('')}</nav><div class="gd-body ${on && slim ? 'read' : ''}">${c.year ? year(c) : c.list.map(t => `<section class="${t.id === on ? 'on' : ''}"><button data-g="on" data-v="${t.id}" aria-expanded="${t.id === on}">${t.id === on && slim ? '<small>一覧へ</small>' : ''}${esc(t.name)}</button>${t.id === on ? item(t) : ''}</section>`).join('')}</div>`;
    if (top) d.querySelector('section.on')?.scrollIntoView({ block: 'nearest' });
  }
  function open(id) {
    if (d) return; const f = id && M.find(id); ch = id === 'YEAR' ? M.CH.findIndex(x => x.id === 'year') : f ? M.CH.indexOf(f.c) : ch; on = f ? id : null; const back = document.activeElement, held = G && !G.modal; if (held) G.modal = true; // 読む間は時間を止める
    d = document.createElement('dialog'); d.id = 'guide'; d.setAttribute('aria-label', '制度便覧'); document.body.append(d); draw(true);
    d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { if (e.target === d) return d.close(); const b = e.target.closest('[data-g]'); if (!b) return; HUD.sound('tap'); const k = b.dataset.g, v = b.dataset.v; if (k === 'x') return d.close(); if (k === 'ch') { ch = +v; on = null; } if (k === 'on') on = on === v ? '' : v; draw(k === 'on'); d.querySelector(`[data-g="${k}"][data-v="${v}"]`)?.focus({ preventScroll: true }); });
    d.addEventListener('close', () => { d.remove(); d = null; if (held) G.modal = false; back?.focus?.(); }); d.showModal();
  }
  function init(g) { G = g; document.addEventListener('click', e => { const b = e.target.closest('[data-guide]'); if (b) { HUD.sound('tap'); open(b.dataset.guide || null); } }); }
  return { init, open };
})();
