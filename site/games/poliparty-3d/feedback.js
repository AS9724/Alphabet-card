// 遊んだ人の感想。「送る」を押した時だけ、書いた文と遊びの数字・起きた不具合を、サイトの受け口（/api/voice/）へ送る。党の名前は入れない
// 受け口が使えない所（Claudeのページ、手元のファイル、送り先が未設定のサイト）では ready が false のままで、入口のボタンを出さない
const FEEDBACK = (() => {
  const KEY = 'seito-3d-voice', URL = '/api/voice/'; let ready = false;
  let G, H, R, d = { min: 0, seen: {}, err: [], text: '' }, tick = 0; try { d = { ...d, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {} if (typeof d.text !== 'string') d.text = '';
  const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(d)); } catch {} }, esc = x => String(x ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
  const oops = m => { m = String(m || '').slice(0, 160); if (!m || d.err.includes(m)) return; d.err = [...d.err, m].slice(-5); keep(); };
  addEventListener('error', e => oops(e.message && `${e.message}（${String(e.filename || '').split('/').pop()}:${e.lineno}）`)); addEventListener('unhandledrejection', e => oops(e.reason?.message || e.reason));
  function facts() { // 遊びの数字。1行に1つ
    const s = G.s, n = Object.values((s.turns || []).reduce((o, t) => ({ ...o, [t.key]: [t.key, (o[t.key]?.[1] || 0) + 1] }), {})), top = Object.entries(d.seen).sort((a, b) => b[1] - a[1]).slice(0, 8);
    return [`進んだ所：${Math.floor(s.m / 12) + 1}年目の${s.m % 12 + 1}月${s.over ? '（終わった：' + s.over + '）' : ''}　立場：${s.gov ? '与党' : s.ally ? '連立' : '野党'}`, `議席：衆${s.seats}・参${s.upper?.me || 0}　支部${R.offices(s)}　地方議員${Math.round(R.locals(s))}`, `資金：${Math.round(s.cash / 1000) / 10}億円　借入：${Math.round(s.debt / 1000) / 10}億円　期待${Math.round(s.hope)}　一体感${Math.round(s.unity)}${s.gov ? `　支持率${Math.round(s.gov.approve)}%` : ''}`, `力の配分：地域${s.eff.local}・発信${s.eff.media}・団体${s.eff.group}・政策${s.eff.policy}`, `遊んだ時間：およそ${Math.round(d.min)}分　画面：${innerWidth}×${innerHeight}`, `節目の答え：${n.map(x => x.join('')).join('・') || 'なし'}`, `よく開いた画面：${top.map(x => x.join('')).join('・') || 'なし'}`, `不具合：${d.err.join(' ／ ') || 'なし'}`];
  }
  function open() {
    if (!ready || H.busy?.() && document.body.classList.contains('dark')) return; let state = ''; const SAY = { busy: ['送っています', ''], ng: ['もう一度送る', '送れませんでした'] };
    H.open('voice', { big: true, skin: 'turn', title: '感想を送る', html: () => (state === 'ok' ? '<p class="lead">届きました。ありがとうございます。</p>' : `<div class="fb"><textarea id="fb-text" rows="5" maxlength="1000" aria-label="感想" placeholder="面白かった所、わかりにくかった所など">${esc(d.text)}</textarea><p class="note">作者に届きます。議席や遊んだ時間などの記録と、起きた不具合も一緒に送ります。名前や連絡先は書かないでください。</p>${H.key('send', 0, SAY[state]?.[0] || '送る', SAY[state]?.[1] || '', { off: state === 'busy', cls: 'main huge' })}</div>`),
      on(act) { if (act !== 'send' || state === 'busy') return; if (!d.text.trim()) return document.getElementById('fb-text')?.focus(); state = 'busy'; H.refresh();
        fetch(URL, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: d.text, facts: facts().join('\n') }) }).then(r => r.ok).catch(() => false).then(ok => { state = ok ? 'ok' : 'ng'; if (ok) { d.text = ''; keep(); } H.sound(ok ? 'good' : 'bad'); if (document.querySelector('#pan .fb')) H.refresh(); }); } });
  }
  function init(g, hud) {
    G = g; H = hud; R = G.R; const was = H.open; H.open = (id, o) => { d.seen[id] = (d.seen[id] || 0) + 1; return was(id, o); };
    document.addEventListener('input', e => { if (e.target.id === 'fb-text') { d.text = e.target.value; keep(); } });
    if (window.SITE_HOME) fetch(URL).then(r => r.json()).then(r => { ready = !!r.on; }).catch(() => {});
    document.addEventListener('click', e => { if (e.target.closest?.('[data-act=voice]')) { e.stopPropagation(); open(); } }, true);
    clearInterval(tick); tick = setInterval(() => { if (!document.hidden) { d.min += 0.5; keep(); } }, 30000);
  }
  return { init, open, get ready() { return ready; } };
})();
