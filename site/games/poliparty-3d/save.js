// セーブ。4つの枠があり、いま遊んでいる枠には、月の終わりと何かを決めるたびに自動で保存する。画面は dialog（題の画面の上にも出せる）
const SAVES = (() => {
  const N = 4, KEY = n => (n === 1 ? 'seito-3d-1' : 'seito-3d-1-' + n), CUR = 'seito-3d-slot'; let cur = 1, bad = false, G, H;
  const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  try { const n = +localStorage.getItem(CUR); if (n >= 1 && n <= N) cur = n; } catch {}
  // 前の版は、何も始めずに閉じた時も空の党を保存していた（seed 5・最初の月）。それは無いものとして扱う
  const read = n => { try { const s = JSON.parse(localStorage.getItem(KEY(n))); return s && s.v === CORE.VERSION && !(s.seed === 5 && !s.m) ? s : null; } catch { return null; } };
  const write = (n, s) => { try { localStorage.setItem(KEY(n), JSON.stringify(s)); return true; } catch { return false; } };
  const all = () => Array.from({ length: N }, (_, i) => read(i + 1)), any = () => all().some(Boolean), free = () => all().findIndex(s => !s) + 1;
  const use = n => { cur = n; try { localStorage.setItem(CUR, n); } catch {} }, auto = s => { bad = !write(cur, s); };
  // 続きから始める枠。前に遊んでいた枠が空なら、ほかの枠を使う
  const last = () => { if (read(cur)) return cur; const i = all().findIndex(Boolean); return i < 0 ? 0 : i + 1; };
  const date = s => `${2027 + Math.floor(s.m / 12)}年${s.m % 12 + 1}月`, line = s => `${date(s)}　${s.gov ? '与党' : s.ally ? '連立' : '野党'}　${s.seats}議席`;
  function dialog(id, title, draw, on) {
    document.getElementById(id)?.remove(); const d = document.createElement('dialog'), back = document.activeElement, pace = G.speed; G.pace(0); d.id = id; d.className = 'svbox'; d.setAttribute('aria-label', title); document.body.append(d);
    const show = () => { d.innerHTML = `<header><h2>${title}</h2><button data-k="x" aria-label="閉じる"></button></header>${draw()}`; }; show();
    d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { const b = e.target.closest('button'); if (e.target === d || b?.dataset.k === 'x') return d.close(); if (b && !b.disabled) on(b.dataset.k, +b.dataset.v, show, d); });
    d.addEventListener('close', () => { d.remove(); back?.focus?.(); if (pace && !G.modal && !G.speed && d.returnValue !== 'stay') G.pace(pace); }); d.showModal();
  }
  // mode: 'play' 遊んでいる途中、'load' 題の画面から続きを選ぶ、'new' 空きがない時に、新しく始める枠を選ぶ
  function open(mode = 'play', done) {
    let sel = null, sure = false, said = ''; const T = { play: 'セーブ', load: '続きから', new: 'どれと入れ替えますか？' };
    const act = () => {
      if (sel === null) return ''; const s = read(sel), b = (k, t, c = '') => `<button class="sv-do ${c}" data-k="${k}">${t}</button>`, mine = mode === 'play' && sel === cur;
      if (mine) return ''; if (mode === 'load') return b('go', 'このデータで遊ぶ', 'main'); if (mode === 'new') return b('swap', 'このデータを消して始める', 'red');
      if (!s) return b('copy', 'ここにも保存する', 'main'); return sure ? b('copy', '前のデータを消して、保存する', 'red') : `<div class="sv-two">${b('go', 'このデータで遊ぶ', 'main')}${b('over', '上書きする')}</div>`;
    };
    dialog('saves', T[mode], () => `${mode === 'play' ? `<p class="${bad ? 'ng' : ''}">${bad ? 'このブラウザでは保存できません。閉じると、続きから遊べなくなります。' : said || '自動で保存しています。'}</p>` : ''}<div class="sv-list">${all().map((s, i) => { const n = i + 1, now = mode === 'play' && n === cur; return `<button data-k="sel" data-v="${n}" aria-pressed="${n === sel}" class="${n === sel ? 'on' : ''} ${now ? 'now' : ''}" ${now || (!s && mode !== 'play') ? 'disabled' : ''}><i>${n}</i><span>${s ? `<b>${esc(s.party)}</b><small>${line(s)}</small>` : '<b class="none">空き</b>'}</span>${now ? '<em>プレイ中</em>' : ''}</button>`; }).join('')}</div>${act()}`,
      (k, v, show, d) => {
        if (k === 'sel') { sel = v; sure = false; said = ''; H.sound('pick'); show(); } if (k === 'over') { sure = true; H.sound('tap'); show(); }
        if (k === 'copy') { const ok = write(sel, G.s); said = ok ? `${sel}番に保存しました。` : '保存できませんでした。'; H.sound(ok ? 'good' : 'bad'); sel = null; sure = false; show(); }
        if (k === 'go') { const n = sel; d.close('stay'); H.load(n); } if (k === 'swap') { const n = sel; d.close('stay'); done?.(n); }
      });
  }
  function menu() {
    dialog('menu', 'メニュー', () => `<div class="sv-menu"><button class="sv-do main" data-k="save">セーブ</button><button class="sv-do" data-k="vol">音量</button>${FEEDBACK.ready ? '<button class="sv-do" data-k="voice">感想を送る</button>' : ''}<button class="sv-do" data-k="title">最初の画面へ</button></div>`,
      (k, v, show, d) => { H.sound('tap'); d.close(k === 'title' ? 'stay' : ''); if (k === 'save') open(); if (k === 'vol') BGM.panel(); if (k === 'voice') FEEDBACK.open(); if (k === 'title') H.title(); });
  }
  function init(g, hud) { G = g; H = hud; }
  return { N, init, read, write, auto, use, free, any, last, line, open, menu, get cur() { return cur; } };
})();
