// 秘書の横に、あと少しで届く物を1つだけ出す。計算は soon.js
const SOONUI = (() => {
  let G, H, el, hold = 0, sig = '', cur = null; const esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const GO = { drive: () => DRIVEUI.open(), aide: () => DRIVEUI.train(), react: () => DRIVEUI.react(), star: () => STARUI.open(), mission: () => MISSIONUI.open(), hq: () => H.visit('hq', 'power'), plan: () => H.visit('hq', 'plan'), studio: () => H.visit('studio'), cal: () => PARTYUI.cal() };
  function draw() {
    const s = G.s; if (!el || !s) return; const off = OPENING.on(s) || s.over || s.called || G.night || s.guide || !document.getElementById('advice').hidden; el.hidden = !!off; if (off || Date.now() < hold) return; cur = SOON.now(s); if (!cur) { el.hidden = true; return; }
    const h = `<span><b>${esc(cur.name)}</b><em>あと${esc(cur.left)}</em></span><i><u style="width:${Math.round(cur.rate * 100)}%"></u></i>`; if (h !== sig) { const same = el.dataset.k === cur.key; el.className = same ? '' : 'in'; if (same && el.querySelector('u')) { el.querySelector('span').innerHTML = `<b>${esc(cur.name)}</b><em>あと${esc(cur.left)}</em>`; el.querySelector('u').style.width = `${Math.round(cur.rate * 100)}%`; } else el.innerHTML = h; el.dataset.k = cur.key; sig = h; }
  }
  // 届いた時は、少しの間だけ緑になる。音も、秘書の知らせも増やさない
  function hit(e) { if (e.type !== 'soon:hit' || !el) return; hold = Date.now() + 2600; el.className = 'hit'; el.innerHTML = `<span><b>${esc(e.text)}</b></span><i><u style="width:100%"></u></i>`; sig = ''; el.dataset.k = ''; setTimeout(draw, 2650); }
  function init(g, hud) { G = g; H = hud; document.getElementById('ui').insertAdjacentHTML('beforeend', '<button id="soon" hidden></button>'); el = document.getElementById('soon'); el.onclick = () => { if (H.busy() || G.modal || !cur) return; H.sound('tap'); const [k, a] = cur.go.split(':'); if (k === 'pref') H.show({ kind: 'pref', area: +a }); else GO[k]?.(); }; G.on('event', hit); G.on('change', draw); G.on('new', () => { sig = ''; hold = 0; draw(); }); new MutationObserver(draw).observe(document.getElementById('advice'), { attributes: true, attributeFilter: ['hidden'] }); draw(); }
  return { init, draw };
})();
