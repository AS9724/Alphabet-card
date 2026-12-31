// あと少しだった区の画面。計算は near.js
const NEARUI = (() => {
  let G, H, R; const N = NEAR, esc = t => String(t ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const num = v => { const a = Math.abs(v); return a < 100 ? '100票未満' : a >= 10000 ? `${(a / 10000).toFixed(1)}万票` : `${(Math.round(a / 100) * 100).toLocaleString()}票`; }, state = v => (v === null ? 'まず、支部を置く' : v > 0 ? `あと${num(v)}` : `${num(v)}リード`);
  const fresh = () => G.s.near && G.s.near.m === G.s.lastVote ? G.s.near : null, has = () => !!fresh()?.list.length;
  // 前の目標の結果と、落とした所。at=選んでいる番号
  function block(at) {
    const n = fresh(); if (!n) return ''; const b = n.back, w = n.win[0];
    return `${b ? `<div class="nr-back ${b.won ? 'ok' : ''}">${b.name ? FACES.html(b.name) : ''}<div><b>${N.place(b)}${b.won ? 'を取りました' : 'は、今回も届きませんでした'}</b><span>前回あと${num(b.gap)}${b.now === null ? '' : `　今回は${b.won ? `${num(b.now)}差で勝利` : `あと${num(b.now)}`}`}</span></div></div>` : ''}${n.list.length ? `<p class="nr-h">あと少しだった所</p><div class="nr-list">${n.list.map((x, i) => `<button data-act="near" data-v="${i}" aria-pressed="${i === at}" class="${i === at ? 'on' : ''}">${x.name ? FACES.html(x.name) : '<i class="nr-pr">比例</i>'}<b>${N.place(x)}</b><span>${x.name ? esc(x.name) : `${x.n}議席目`}</span><em>あと<strong>${num(x.gap)}</strong></em></button>`).join('')}</div>` : ''}${w && !b ? `<p class="nr-win">${N.place(w)}は、${num(w.gap)}差で当選しました</p>` : ''}`;
  }
  const spark = h => { const m = Math.max(...h.map(Math.abs), 1); return `<span class="nr-bars" aria-hidden="true">${h.map(v => `<i class="${v <= 0 ? 'ok' : ''}" style="height:${Math.max(8, Math.abs(v) / m * 100)}%"></i>`).join('')}</span>`; };
  // 代表の予定の上に出す、目標までの差
  function strip() { const x = G.s.aim; if (!x) return ''; const h = x.h, v = h[h.length - 1] ?? null, d = h.length > 1 ? h[h.length - 2] - v : 0; return `<div class="nr-aim"><div><small>次に取り返す所　${N.place(x)}</small><b>${state(v)}</b>${Math.abs(d) >= 100 ? `<span class="${d > 0 ? 'ok' : 'ng'}">先月より${num(d)}${d > 0 ? '前進' : '後退'}</span>` : `<span>${v === null ? 'ここには、まだ支部がない' : 'いま選挙をした場合の見込み'}</span>`}</div>${h.length > 1 ? spark(h) : ''}</div>`; }
  function open() { let at = 0; if (!has()) return; H.open('near', { big: true, skin: 'turn', title: '<small>選挙を終えて</small>次に取り返す所', html: () => `${block(at)}${keys(at)}`, on(a, v) { if (a === 'near') { at = +v; H.sound('tap'); H.refresh(); } if (a === 'aim') pick(at); if (a === 'ok') H.close(); } }); }
  const keys = at => `<div class="keys">${H.key('ok', 0, '地図に戻る', '', { cls: 'plain' })}${H.key('aim', 0, `${N.place(fresh().list[at])}を狙う`, '', { cls: 'main' })}</div>`;
  function pick(k) { if (N.aim(G.s, k)) return; H.close(); G.changed(); H.note(`次に取り返す所を${N.place(G.s.aim)}に決めました。差は「代表の予定」でお伝えします`, '', DRIVEUI.open); }
  function told(e) { if (e.type === 'near:lead') H.note(`${e.name}の見込みが逆転しました。いま選挙なら、勝てる位置にいます`, 'good', DRIVEUI.open); if (e.type === 'near:lost') H.note(`${e.name}の見込みが、また逆転されました`, 'bad', DRIVEUI.open); }
  function init(g, hud) { G = g; H = hud; R = G.R; G.on('event', told); let wait = false; G.on('night:end', () => { wait = true; }); G.on('change', () => { if (wait && !G.night) { wait = false; if (has() && !G.s.over) H.note('あと少しだった所をまとめました', '', open); } }); }
  return { init, open, block, keys, strip, pick, has };
})();
