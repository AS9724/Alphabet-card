// 試し遊びの感想。書いた事と、党の数字・遊んだ時間・起きた不具合を1つの文にまとめ、写し取れるようにする。どこにも自動では送らない。党の名前も入れない
const FEEDBACK = (() => {
  const KEY = 'seito-3d-voice', ASK = [['good', '面白かった所', '例：選挙の夜にドキドキした'], ['lost', '迷った所・わかりにくい所', '例：次に何をすればいいか分からなかった'], ['stop', 'やめた時の気持ち', '例：もう1回選挙までやりたい／あきた']];
  let G, H, R, d = { min: 0, seen: {}, err: [], text: {} }, tick = 0; try { d = { ...d, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} }, esc = x => String(x ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const oops = m => { m = String(m || '').slice(0, 160); if (!m || d.err.includes(m)) return; d.err = [...d.err, m].slice(-5); keep(); };
  addEventListener('error', e => oops(e.message && `${e.message}（${String(e.filename || '').split('/').pop()}:${e.lineno}）`)); addEventListener('unhandledrejection', e => oops(e.reason?.message || e.reason));
  function facts() { // 遊びの数字。1行に1つ
    const s = G.s, n = Object.values((s.turns || []).reduce((o, t) => ({ ...o, [t.key]: [t.key, (o[t.key]?.[1] || 0) + 1] }), {})), top = Object.entries(d.seen).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return [`進んだ所：${Math.floor(s.m / 12) + 1}年目の${s.m % 12 + 1}月${s.over ? '（終わった：' + s.over + '）' : ''}　立場：${s.gov ? '与党' : s.ally ? '連立' : '野党'}`, `議席：衆${s.seats}・参${s.upper?.me || 0}　支部${R.offices(s)}　地方議員${Math.round(R.locals(s))}`, `資金：${Math.round(s.cash / 1000) / 10}億円　借入：${Math.round(s.debt / 1000) / 10}億円　期待${Math.round(s.hope)}　一体感${Math.round(s.unity)}${s.gov ? `　支持率${Math.round(s.gov.approve)}%` : ''}`, `力の配分：地域${s.eff.local}・発信${s.eff.media}・団体${s.eff.group}・政策${s.eff.policy}`, `遊んだ時間：およそ${Math.round(d.min)}分　画面：${innerWidth}×${innerHeight}`, `節目の答え：${n.map(x => x.join('')).join('・') || 'なし'}`, `よく開いた画面：${top.map(x => x.join('')).join('・') || 'なし'}`, `不具合：${d.err.join(' ／ ') || 'なし'}`];
  }
  const text = () => ['【POLIPARTY! の感想】', ...ASK.map(([k, q]) => `■${q}\n${(d.text[k] || '').trim() || '（なし）'}`), '■遊びの記録', ...facts()].join('\n');
  function open() {
    if (H.busy?.() && document.body.classList.contains('dark')) return; const root = () => document.querySelector('#pan .fb');
    H.open('voice', { big: true, skin: 'turn', title: '感想を送る', html: `<div class="fb">${ASK.map(([k, q, eg]) => `<label for="fb-${k}"><b>${q}</b><textarea id="fb-${k}" data-k="${k}" rows="2" maxlength="400" placeholder="${eg}">${esc(d.text[k])}</textarea></label>`).join('')}<p class="note">一言でも、空のままでも大丈夫です。議席や資金などの数字も一緒に入ります。党の名前は入りません。</p><textarea id="fb-out" readonly hidden rows="6" aria-label="送る文"></textarea><button class="key main huge" data-act="copy"><b>感想をコピーする</b><small>LINEなどに貼って、作った人へ送る</small></button></div>`,
      on(act) { if (act !== 'copy') return; const t = text(), b = root()?.querySelector('[data-act=copy]'), done = ok => { const o = root()?.querySelector('#fb-out'); if (!o || !b) return; b.innerHTML = ok ? '<b>コピーしました</b><small>LINEなどに貼って送ってください</small>' : '<b>下の文を選んでコピーしてください</b>'; if (!ok) { b.before(o); o.hidden = false; o.value = t; o.focus(); o.select(); } };
        try { navigator.clipboard.writeText(t).then(() => done(true), () => done(false)); } catch { done(false); } } });
    root()?.addEventListener('input', e => { const k = e.target.dataset.k; if (k) { d.text[k] = e.target.value; keep(); } });
  }
  function init(g, hud) {
    G = g; H = hud; R = G.R; const was = H.open; H.open = (id, o) => { d.seen[id] = (d.seen[id] || 0) + 1; return was(id, o); };
    document.addEventListener('click', e => { if (e.target.closest?.('[data-act=voice]')) { e.stopPropagation(); open(); } }, true);
    clearInterval(tick); tick = setInterval(() => { if (!document.hidden) { d.min += 0.5; keep(); } }, 30000);
  }
  return { init, open, text };
})();
