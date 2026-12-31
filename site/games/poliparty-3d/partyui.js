// 政権公約をまとめる画面。札を手でつまんで演台に重ねると、4つの評価と段階がその場で動く。計算は core.js の manifesto
const PARTYUI = (() => {
  const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])), $ = q => document.querySelector(q);
  const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, I = d => `<svg class="ic" viewBox="0 0 40 40" aria-hidden="true">${d}</svg>`, hole = 'fill="#fff" opacity=".7"';
  const ICON = {
    tax: I('<path d="M7 31 31 7l3 3L10 34z"/><circle cx="11" cy="11" r="6"/><circle cx="29" cy="29" r="6"/>'), bond: I('<path d="M5 27h18v7H5zM8 18h18v7H8zM5 9h18v7H5z"/><path d="M29 12h6v22h-6z" opacity=".5"/>'),
    edu: I('<path d="M20 6 39 15 20 24 1 15z"/><path d="M9 21v8c5 6 17 6 22 0v-8l-11 5zM34 17h3v13h-3z"/>'), def: I('<path d="M20 3 35 9v10c0 9-6 15-15 18C11 34 5 28 5 19V9z"/>'),
    ken: I(`<path d="M8 4h24v32H8z"/><path d="M13 11h14v3H13zM13 18h14v3H13zM13 25h9v3h-9z" ${hole}/>`), same: I('<path d="M14 9a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM26 9a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" fill-rule="evenodd"/>'),
    name: I(`<path d="M4 9h32v23H4z"/><circle cx="13" cy="18" r="4" ${hole}/><path d="M7 28c0-8 12-8 12 0zM22 15h11v3H22zM22 22h8v3h-8z" ${hole}/>`), nuke: I('<path d="M23 2 8 23h9l-3 15 18-22H21z"/>'),
    open: I(`<circle cx="20" cy="20" r="16"/><path d="M4 18h32v3H4zM18.500 4h3v32h-3zM10 9c5 4 15 4 20 0l2 2c-6 5-18 5-24 0zM10 31c5-4 15-4 20 0l2-2c-6-5-18-5-24 0z" ${hole}/>`), old: I('<path d="M20 35C6 25 3 19 3 13 3 4 15 2 20 11 25 2 37 4 37 13c0 6-3 12-17 22z"/>'),
    seats: I('<path d="M4 33h32v4H4zM5 8h7v22H5zM16 14h7v16h-7zM27 21h7v9h-7z"/>'), money: I(`<circle cx="20" cy="20" r="16"/><path d="M14 11h3l3 6 3-6h3l-4 8h3v2h-4v2h4v2h-4v5h-2v-5h-4v-2h4v-2h-4v-2h3z" ${hole}/>`),
    wage: I('<path d="M20 3 33 17h-8v12H15V17H7zM8 33h24v4H8z"/>'), farm: I('<path d="M18 37V21C6 21 4 13 4 7c10 0 15 5 16 11C21 9 27 4 36 4c0 9-4 15-14 16v17z"/>'),
  };
  const HUE = { tax: '#d97a00', bond: '#d97a00', old: '#d97a00', wage: '#d97a00', money: '#d97a00', edu: '#e4587a', same: '#e4587a', name: '#e4587a', def: '#3c7be8', ken: '#3c7be8', open: '#3c7be8', nuke: '#12a57a', farm: '#12a57a', seats: '#12a57a' };
  const PARTS = [['life', '暮らし'], ['money', '財源'], ['unity', 'まとまり'], ['diff', '違い']], RANK = 'EDCBA';
  let G, H, R, ids = [], root = null, drag = null, now = null, tip = '', tipT = 0;
  const plank = id => R.PLANKS.find(p => p.id === id), issues = () => [...new Set(R.PLANKS.map(p => p.issue))], topic = id => plank(id).topic;
  // 重ねた後の組。同じ争点の札は入れ替わる
  const put = id => [...ids.filter(x => plank(x).issue !== plank(id).issue), id];

  const card = p => { const on = R.rivalPlanks(G.s).map((l, k) => (l.includes(p.id) ? k : -1)).filter(k => k >= 0); return `<button class="pk" data-p="${p.id}">${esc(p.name)}${on.length ? `<span class="pk-by">${on.map(k => `<i style="--c:${R.RIVALS[k].color}">${R.RIVALS[k].name[0]}</i>`).join('')}</span>` : ''}</button>`; }; // 同じ公約を掲げる党の印
  const shell = () => `<div class="mk"><div id="mkCash" class="mk-cash"></div><div class="mk-stage" id="mkStage"><div class="mk-pile" id="mkPile"></div><div class="mk-desk"><b>${esc(G.s.party)}</b></div></div>
<div class="mk-score"><div class="mk-rank" id="mkRank"><svg viewBox="0 0 120 120" aria-hidden="true"><circle cx="60" cy="60" r="52"/><circle class="go" cx="60" cy="60" r="52" pathLength="100"/></svg><b></b><span></span></div><div class="mk-bars">${PARTS.map(([k, n]) => `<button class="mk-bar" data-act="part" data-v="${k}"><span>${n}</span><i><u></u></i><b></b></button>`).join('')}</div></div>
<div class="mk-tip" id="mkTip" role="status"></div>
<div class="mk-tray" id="mkTray">${issues().map(k => { const l = R.PLANKS.filter(p => p.issue === k); return `<div class="mk-issue" data-k="${k}" style="--g:${HUE[k]}"><span><i>${ICON[k]}</i>${l[0].topic}</span>${l.map(card).join('')}</div>`; }).join('')}</div>
<div class="keys mk-keys"><button class="key" data-act="survey"></button><button class="key main huge" data-act="set"></button></div></div>`;

  function note(m) {
    const say = { clash: q => ['bad', `${topic(q.a)}と${topic(q.b)}の公約がぶつかっている`], money: q => ['bad', q.v > 0 ? `年に${q.v}兆円足りない。財源になる公約も必要` : '負担を増やす分の使い道が見えない'], same: q => ['', `${q.ids.map(topic).slice(0, 2).join('と')}は、ほかの党と考えが近い`], match: q => ['good', `${topic(q.a)}と${topic(q.b)}の公約が支え合う`], layer: q => ['', `${R.LAYERS.find(l => l.id === q.layer).name}向けの公約が弱い`] };
    const l = ['clash', 'money', 'match', 'same', 'layer'].map(k => m.notes.find(q => q.key === k)).filter(Boolean).slice(0, 2); return l.map(q => { const [c, t] = say[q.key](q); return `<span class="${c}">${esc(t)}</span>`; }).join('');
  }
  // 点と段階。つまんだ札を演台の上に持って来た時は、置いた後の数字を先に見せる
  function paint(list = ids) {
    if (!root) return; const m = R.manifesto(G.s, list), base = R.manifesto(G.s, ids), trying = list !== ids, r = $('#mkRank'); root.classList.toggle('trying', trying);
    const pub = G.s.planks?.length ? G.s.planks : null;
    const changed = !!(pub && list.length && (list.length !== pub.length || !list.every(id => pub.includes(id))));
    const prev = changed ? R.manifesto(G.s, pub) : null;
    PARTS.forEach(([k], i) => {
      const b = root.querySelectorAll('.mk-bar')[i], v = list.length ? m[k] : 0, d = v - (ids.length ? base[k] : 0), pd = prev ? v - prev[k] : 0;
      b.querySelector('u').style.width = v + '%'; H.draw(b.querySelector('b'), H.reel(v));
      const old = b.querySelector('.mk-d'); if (old) old.remove();
      if (prev && pd) b.querySelector('b').insertAdjacentHTML('beforeend', `<em class="mk-d ${pd > 0 ? 'up' : 'dn'}">${pd > 0 ? '+' : '−'}${Math.abs(pd)}</em>`);
      b.className = `mk-bar ${(trying && d ? d : pd) > 0 ? 'up' : (trying && d ? d : pd) < 0 ? 'dn' : ''}`;
    });
    const rank = list.length ? m.rank : '−', was = r.dataset.r; r.querySelector('b').textContent = rank; r.querySelector('span').textContent = !list.length ? 'カードを重ねる' : prev ? `前回 ${prev.rank} → ${rank}` : m.next ? `${m.next.rank}まであと${m.next.need}` : '最高の評価'; r.querySelector('.go').style.strokeDasharray = `${list.length ? m.total : 0} 100`; r.dataset.r = rank; r.dataset.c = rank;
    if (!trying) $('#mkTip').innerHTML = tip ? `<span class="bad">${esc(tip)}</span>` : list.length ? note(m) : '<span>カードをつまんで、演台の上に重ねる</span>';
    if (was && was !== rank && RANK.indexOf(rank) > RANK.indexOf(was)) { if (!trying) burst(r); else H.sound('tap'); }
    return m;
  }
  function burst(el) { for (const e of [el, $('#mkStage')]) { e.classList.remove('rise'); void e.offsetWidth; e.classList.add('rise'); } H.sound('bell'); navigator.vibrate?.(18); }
  function pile(fresh) {
    const n = R.slots(G.s), kept = Object.fromEntries(R.pledges(G.s).map(p => [p.id, p.state])), m = R.manifesto(G.s, ids), clash = m.notes.find(q => q.key === 'clash'), pair = m.notes.find(q => q.key === 'match');
    $('#mkPile').innerHTML = Array.from({ length: Math.max(0, n - ids.length) }, () => '<div class="mk-slot"></div>').join('') + ids.map((id, i) => ({ id, i })).reverse().map(({ id, i }) => `<button class="mk-slab ${id === fresh ? 'land' : ''} ${clash && [clash.a, clash.b].includes(id) ? 'clash' : pair && [pair.a, pair.b].includes(id) ? 'pair' : ''}" data-p="${id}" style="--g:${HUE[plank(id).issue]};--x:${[0, 5, -4, 3, -2][i]}px;--r:${[0, 0.5, -0.6, 0.4, -0.3][i]}deg" aria-label="${esc(plank(id).name)}。押すと外す"><i>${ICON[plank(id).issue]}</i><span>${esc(plank(id).name)}</span>${kept[id] === 'kept' ? '<em>守った</em>' : kept[id] === 'broken' ? '<em class="bad">破った</em>' : ''}</button>`).join('');
    root.querySelectorAll('.pk').forEach(b => b.classList.toggle('used', ids.includes(b.dataset.p)));
    const hot = m.hot || []; root.querySelectorAll('.mk-issue').forEach(b => b.classList.toggle('hot', hot.includes(b.dataset.k)));
  }
  const look = list => { const z = JSON.parse(JSON.stringify(G.s)); if (list) R.setManifesto(z, list); const q = R.plan(z, 0, 0); return { n: Math.round(q.seats), v: (q.pr * 100).toFixed(1) }; };
  function keys() {
    const s = G.s, same = s.planks && ids.length === s.planks.length && ids.every(id => s.planks.includes(id)), w = R.manifestoWhy(s, ids), gone = (s.planks || []).filter(id => !ids.includes(id)).length, a = root.querySelector('[data-act=set]'), b = root.querySelector('[data-act=survey]'), z = w || same ? null : look(ids), y = look(), done = R.surveyed(s), c = R.surveyCost(s);
    a.disabled = !!(w || same); a.innerHTML = `<b>${s.planks ? '公約を改める' : 'この公約で臨む'}</b><small>${same ? 'いま発表している公約' : w || (gone ? `${gone}つ外すと政策への信頼が下がる` : y.n === z.n ? `いま選挙なら 得票 ${y.v}% → ${z.v}%` : `いま選挙なら ${y.n} → ${z.n}議席`)}</small>`;
    b.disabled = done || s.cash < c; b.innerHTML = `<b>${done ? '調査ずみ' : '世論調査'}</b><small>${done ? '黄色が注目' : H.yen(c)}</small>`;
    const mc = $('#mkCash'); if (mc && H.cashBar) mc.innerHTML = done ? '' : H.cashBar(c, '調査すると');
  }
  function all(fresh) { if (!root) return; pile(fresh); paint(); keys(); }
  function warn(t) { tip = t; clearTimeout(tipT); paint(); tipT = setTimeout(() => { tip = ''; paint(); }, 2600); }
  function add(id) { if (ids.includes(id)) return remove(id); const l = put(id), n = R.slots(G.s); if (l.length > n) { warn(`いまは${n}つまで。1つ外すと置ける`); H.sound('bad'); return; } ids = l; tip = ''; H.sound('build'); navigator.vibrate?.(8); all(id); }
  function remove(id) { ids = ids.filter(x => x !== id); tip = ''; H.sound('tap'); all(); }

  // ---- 手でつまむ。スマホの札の列は、横に動かすと送り、縦に引くとつまめる ----
  function down(e) {
    const b = e.target.closest?.('.pk,.mk-slab'); if (!b || !root?.contains(b) || e.button) return; const q = b.getBoundingClientRect();
    drag = { b, id: b.dataset.p, from: b.classList.contains('pk') ? 'tray' : 'pile', x: e.clientX, y: e.clientY, dx: e.clientX - q.left, dy: e.clientY - q.top, w: q.width, on: false, over: false, lx: e.clientX, tilt: 0, pid: e.pointerId };
  }
  function move(e) {
    const d = drag; if (!d || e.pointerId !== d.pid) return; if (!d.on) { if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return; if (d.from === 'tray' && ids.includes(d.id)) return; d.on = true; const p = plank(d.id), g = d.g = document.createElement('div'); g.className = 'mk-fly'; g.style.setProperty('--g', HUE[p.issue]); g.innerHTML = `<i>${ICON[p.issue]}</i><span>${esc(p.name)}</span>`; $('#ui').append(g); d.b.classList.add('lift'); root.classList.add('drag'); H.sound('tap'); }
    e.preventDefault(); d.tilt += (Math.max(-9, Math.min(9, (e.clientX - d.lx) * 0.9)) - d.tilt) * 0.35; d.lx = e.clientX; d.g.style.transform = `translate(${e.clientX}px,${e.clientY}px) translate(-50%,-70%) rotate(${calm() ? 0 : d.tilt.toFixed(1)}deg)`;
    const q = $('#mkStage').getBoundingClientRect(), over = e.clientX > q.left - 30 && e.clientX < q.right + 30 && e.clientY > q.top - 40 && e.clientY < q.bottom + 24;
    if (over !== d.over || !d.seen) { d.seen = true; d.over = over; $('#mkStage').classList.toggle('over', over); const l = d.from === 'tray' ? (over ? put(d.id) : ids) : over ? ids : ids.filter(x => x !== d.id); paint(l.length > R.slots(G.s) ? ids : l); }
  }
  function up(e) {
    const d = drag; if (!d || e.pointerId !== d.pid) return; drag = null; const lost = e.type === 'pointercancel';
    if (!d.on) { if (!lost) { skip = performance.now(); d.from === 'tray' ? add(d.id) : remove(d.id); } return; }
    skip = performance.now(); d.g.remove(); d.b.classList.remove('lift'); if (!root) return; root.classList.remove('drag'); $('#mkStage').classList.remove('over'); if (!lost && d.from === 'tray' && d.over) add(d.id); else if (!lost && d.from === 'pile' && !d.over) remove(d.id); else paint();
  }
  let skip = -1e9; // 指で済ませた後に来る click は使わない。キーボードの決定だけ受ける
  function click(e) { const b = e.target.closest?.('.pk,.mk-slab'); if (!b || !root?.contains(b) || performance.now() - skip < 500 || e.detail) return; const id = b.dataset.p; b.classList.contains('pk') ? add(id) : remove(id); }

  function part(k, el) {
    const m = R.manifesto(G.s, ids); if (!ids.length) return; const tr = n => (n > 0 ? '−' : n < 0 ? '+' : '±') + Math.abs(n).toFixed(1) + '兆円';
    if (k === 'life') H.why(el, 'どの層に支持されるか', m.layers.map(l => ({ label: l.name, v: `${l.v}` })), null); else if (k === 'money') H.why(el, '1年の支出と収入', ids.map(id => ({ label: topic(id), v: tr(plank(id).cost) })).concat({ label: '合わせて', v: tr(m.net) }), null);
    else H.why(el, k === 'unity' ? '公約どうしが同じ方を向くほど高い' : 'ほかの党と重ならないほど高い', m.notes.filter(q => (k === 'unity' ? ['clash', 'match'] : ['same']).includes(q.key)).map(q => (q.key === 'same' ? { label: q.ids.map(topic).join('・'), v: '重なる' } : { label: `${topic(q.a)}と${topic(q.b)}`, v: q.key === 'clash' ? 'ぶつかる' : '支え合う' })).concat({ label: 'いまの点', v: `${m[k]}` }), null);
  }
  // ---- 節目の決断。答えるまで時間は進まない ----
  const pct = v => Math.max(1, Math.round(v * 100)) + '%', sign = v => (v > 0 ? '+' : '−') + Math.abs(v), UNIT = { off: 'か所', poll: '%', people: '人', loc: '人', up: '議席', seat: '議席' };
  const val = (f, big) => (f.key === 'cash' || f.key === 'month' ? (f.v > 0 ? '+' : '−') + H.yen(Math.abs(f.v)) : sign(f.v) + (UNIT[f.key] ? (big ? `<small>${UNIT[f.key]}</small>` : UNIT[f.key]) : '')), wan = t => t.replace(/(\d{4,})万円/g, (_, n) => H.yen(+n));
  const fxs = l => `<div class="tt-fx">${l.map(f => `<div class="${f.v < 0 !== (f.key === 'wind') ? 'dn' : 'up'}"><span>${f.label.replace('になる人', '').replace('（万円）', '').replace('手元の', '').replace('政策への', '')}</span><b>${val(f, 1)}</b></div>`).join('')}</div>`;
  const price = o => (o.cost ? `${H.yen(o.cost)}${o.later ? '　投票の時に払う' : ''}` : '費用なし');
  let put0 = null, ask = null, pick = [], shade = false; // put0 = いったん閉じた節目の番号
  const names = v => ((v.line && (v.line = wan(v.line))), v);
  const short = f => f.label.replace('になる人', '').replace('（万円）', '').replace('手元の', '').replace('の収支', '').replace('政策への', '').replace('いまの', '').replace('党の一体感', '一体感').replace('名前の', ''), bad = f => f.v < 0 !== (f.key === 'wind');
  const hint = o => { const up = o.fx.find(f => !bad(f)), other = f => bad(f) && f.key !== up?.key, dn = o.fx.find(other) || o.miss.find(other); return [up, dn].filter(Boolean).map(f => `<i class="${bad(f) ? 'dn' : 'up'}">${short(f)} ${f.v > 0 ? '↑' : '↓'}</i>`).join('') + (o.p !== null ? `<i class="odd">見込み ${pct(o.p)}</i>` : ''); };
  const rows = l => l.map(f => `<li class="${bad(f) ? 'dn' : 'up'}"><span>${short(f)}</span><b>${val(f)}</b></li>`).join('');
  const detail = o => `<p class="tt-say tt-one"><span class="plus">${esc(o.good)}</span><span class="minus">${esc(o.bad)}</span></p><div class="tt-more"><div><p>${o.p !== null ? `うまくいく　${pct(o.p)}` : (H.whyAt ? H.whyAt('word,変化', '見込まれる変化') : '見込まれる変化')}</p><ul>${rows(o.fx) || '<li>大きな動きはない</li>'}</ul></div>${o.p !== null ? `<div><p>うまくいかない　${pct(1 - o.p)}</p><ul>${rows(o.miss) || '<li>大きな動きはない</li>'}</ul></div>` : ''}</div>`;
  const condChip = (why, cost = 0) => { if (!why || !H.condInfo) return `<em>${esc(why)}</em>`; const i = H.condInfo(why, cost); return `<em>${esc(why)}${i.nowText && !why.includes('いま') ? `（いま${i.nowText}）` : ''}</em>${i.ratio !== null ? `<span class="cond-bar"><i style="width:${Math.round(Math.max(0, Math.min(1, i.ratio)) * 100)}%"></i></span>` : ''}`; };
  const card2 = (o, on, mid = '') => `<button class="tt-opt ${mid} ${on ? 'on' : ''} ${o.why ? 'lock' : ''}" data-act="k" data-v="${o.k}" ${o.why ? `data-cond="${esc(o.why)}" data-cost="${o.cost || 0}"` : ''} aria-pressed="${on}"><b>${esc(o.name)}</b>${o.why || o.cost ? (o.why ? condChip(o.why, o.cost || 0) : `<em>${price(o)}</em>`) : ''}</button>`;
  const go = (v, o) => `<button class="key main huge" data-act="ok" ${!o || o.why || (v.pick && o.k === 'go' && pick.length !== v.pick.n) || (o.cost && !o.later && o.cost > G.s.cash) ? 'disabled' : ''}><b>${o ? (['local', 'upper', 'spot'].includes(v.key) ? 'この方針で戦う' : ['budget', 'issue', 'june'].includes(v.key) ? 'この考えで臨む' : 'この方針で進める') : '1つ選ぶ'}</b>${o ? `<small>${o.why || (v.pick && o.k === 'go' && pick.length !== v.pick.n ? `あと${v.pick.n - pick.length}県を地図で選ぶ` : `${price(o)}　資金 ${H.yen(G.s.cash)}`)}</small>` : ''}</button>`;
  const TK = { local: 'elec', upper: 'elec', spot: 'elec', budget: 'diet', issue: 'diet', june: 'diet', rescue: 'alert', fund: 'alert', rift: 'alert' }; // 出来事の種類（hud.js の KIND）
  function turn() {
    const s = G.s; if (!s.turn || H.busy()) return; let v = names(R.turnView(s)), k = v.pick ? 'go' : null, back = 0; const id = s.turn.id ?? s.turn.m, small = innerWidth < 760, W = WORLD; pick = v.pick ? [...v.pick.best] : [];
    if (v.key === 'local' && (OPENING.first(s) || v.pick.list.length <= v.pick.n)) return local1(v, id);
    let last = v; const view = () => (last = s.turn ? names(R.turnView(s, v.pick && pick.length === v.pick.n ? pick : undefined)) : last), close = () => { ask = null; if (v.pick) G.emit('change'); if (G.s.turn && (G.s.turn.id ?? G.s.turn.m) === id) put0 = id; };
    const on = (act, x) => {
      if (act === 'k') { k = x; H.refresh(); } if (act === 'add') take(+x); if (act === 'drop') { pick = pick.filter(a => a !== +x); H.refresh(); }
      if (act === 'ok') { let res = null; const o = view().opts.find(q => q.k === k), get = e => { if (e.ok && e.name === 'decide') res = e.result; }; G.on('act', get); const args = v.pick && k === 'go' ? [k, [...pick]] : [k]; ask = null; const why = G.act('decide', ...args); if (why) return H.wire(why, 'bad'); H.close(true); done(o, res, v); }
    };
    const take = a => { k = 'go'; if (pick.includes(a)) pick = pick.filter(x => x !== a); else { if (pick.length >= v.pick.n) pick.shift(); pick.push(a); } H.sound('build'); H.refresh(); };
    if (v.pick) { // 統一地方選。地図の上で県を選ぶ
      const best = Math.max(...v.pick.list.map(q => q.run * q.win)) || 1; ask = { pins: () => pick, color: a => { const q = v.pick.list.find(z => z.area === a); return pick.includes(a) ? '#0a7a54' : q ? (q.run * q.win > best * 0.4 ? '#4fc79b' : '#9adcc2') : '#d3dce4'; } }; shade = true; W.go('japan');
      H.open('turn', { skin: 'turn', dock: !small, at: small ? new THREE.Vector3(0, 0, 6) : null, zoom: small ? 0.62 : 0.94, areas: v.pick.list.map(z => z.area), title: () => `<small>${esc(wan(v.line))}</small>${v.title}`, close, on,
        html() { const w = view(), o = w.opts.find(q => q.k === k); shade = true; return `<div class="tt-row">${w.opts.map(q => `<button data-act="k" data-v="${q.k}" class="${q.k === k ? 'on' : ''}" aria-pressed="${q.k === k}"><b>${esc(q.name)}</b></button>`).join('')}</div>${k === 'go' ? `<div class="tt-slots">${Array.from({ length: v.pick.n }, (_, i) => { const a = pick[i], q = v.pick.list.find(z => z.area === a); return q ? `<button data-act="drop" data-v="${a}" aria-label="${q.name}を外す"><b>${q.name}</b><span>見込み ${pct(q.win)}</span></button>` : '<div>地図を押す</div>'; }).join('')}</div>${v.pick.list.length > v.pick.n ? `<div class="tt-list">${v.pick.list.map(q => `<button data-act="add" data-v="${q.area}" class="${pick.includes(q.area) ? 'on' : ''}">${q.name}</button>`).join('')}</div>` : ''}` : `<p class="tt-say"><span class="plus">${o.good}</span><span class="minus">${o.bad}</span></p>`}${fxs(o.fx)}${go(v, o)}`; },
        onpick(h) { const a = h?.area; if (a === undefined || a === null) return; if (!v.pick.list.some(z => z.area === a)) { H.sound('bad'); H.hop(W.anchor[a], '支部がない', 'bad'); return; } take(a); } });
    } else {
      if (v.area !== null && G.view.level !== 'near') W.go('near', v.area); const two = v.key === 'issue';
      H.open('turn', { big: true, skin: 'turn', kind: TK[v.key] || 'party', know: `turn:${v.key}${s.turn.issue || ''}`, title: v.title, close, on, html() { const w = view(), o = w.opts.find(q => q.k === k); return `${o?.cost > 0 && H.cashBar ? H.cashBar(o.cost) : ''}${two ? '' : `<p class="lead">${esc(w.line)}</p>`}<div class="tt ${two ? 'two' : ''}">${w.opts.map((q, i) => card2(q, q.k === k, two && i > 1 ? 'wide' : '')).join('')}</div>${o ? detail(o) : ''}${go(v, o)}`; } });
    }
    H.sound('bell');
  }
  // はじめての統一地方選と、支部のある県がまだ少ない時。戦い方を1つ選ぶだけ。しぼるほど県がない時は、「しぼる」を出さない
  function local1(v, id) {
    let k = null, sent = false; const few = v.pick.list.length <= v.pick.n, L = v.opts.filter(o => !few || o.k !== 'go'), SAY = { go: ['県をしぼる', '当選しやすい'], even: few ? ['候補者を立てる', `支部のある${v.pick.list.map(q => q.name).join('、')}で戦う`] : ['支部のある県すべてで戦う', '名前が広まりやすい'], hold: ['今回は控える', 'お金を残せる'] }; WORLD.go('japan');
    H.open('turn', { big: true, skin: 'turn', kind: 'elec', title: '<small>4月の統一地方選</small>どう戦いますか', close() { if (G.s.turn && (G.s.turn.id ?? G.s.turn.m) === id) put0 = id; }, html: () => `<div class="st-list op-way">${L.map(o => `<button data-act="k" data-v="${o.k}" aria-pressed="${o.k === k}" class="${o.k === k ? 'on' : ''}"><b>${SAY[o.k][0]}${o.k === k ? `<small>${SAY[o.k][1]}</small>` : ''}</b></button>`).join('')}</div>${H.key('ok', 0, k ? 'この方針で戦う' : '1つ選ぶ', k ? H.yen(v.opts.find(o => o.k === k).cost) : '', { off: !k, cls: 'main huge' })}`,
      on(a, x) { if (a === 'k') { k = x; H.sound('tap'); return H.refresh(); } if (a !== 'ok' || !k || sent) return; sent = true; const why = G.act('decide', ...(k === 'go' ? [k, [...v.pick.best]] : [k])); if (why) { sent = false; return H.wire(why, 'bad'); } H.close(true); } });
    H.sound('bell');
  }
  // 見込みのある答えは、針が止まるまでを見せる
  function done(o, res, v) {
    const ok = res?.ok, tell = () => H.wire(`${v.title}　${o.name}`, ok === false ? 'bad' : 'good'); if (ok === null || ok === undefined || o.p === null) return tell(); const at = ok ? o.p * (0.15 + Math.random() * 0.7) : o.p + (1 - o.p) * (0.15 + Math.random() * 0.7);
    H.open('turned', { big: true, skin: 'turn', kind: TK[v.key] || 'party', title: esc(o.name), html: `<div class="tt-roll"><i style="width:${o.p * 100}%"></i><u style="--at:${at * 100}%"></u></div><div class="tt-end"><h3 class="${ok ? 'up' : 'dn'}">${ok ? (v.title === '大きな計画' ? '計画が成功した' : 'うまくいった') : '今回は、うまくいかなかった'}</h3><p class="lead">${ok ? esc(o.good) + '。' : ''}${v.line && v.key === 'budget' ? esc(wan(v.line)) + '。' : ''}${`見込みは${pct(o.p)}だった`}</p>${(l => (l.length ? fxs(l) : ''))(res.fx?.length ? res.fx : ok ? o.fx : o.miss)}<button class="key main huge" data-act="ok"><b>続ける</b></button></div>`, on() { H.close(); } }); setTimeout(() => H.sound(ok ? 'fanfare' : 'bad'), calm() ? 0 : 1300);
  }
  // 地図の上の、選んだ県の印。候補を立てられる県だけ色を濃くする
  const pins = []; let bare = false; // 県を選ぶ間は、地方の札を消す
  function frame() {
    const s = G.s; if (s?.turn && !H.busy() && !G.modal && !s.called && !s.over && put0 !== (s.turn.id ?? s.turn.m) && H.rested()) turn();
    const box = $('#picks'); box.hidden = !ask; if (!!ask !== bare) { bare = !!ask; WORLD.hideFlags = bare; } if (!ask) return; if (shade) { shade = false; R.PREFS.forEach((_, a) => WORLD.paint(a, ask.color(a))); }
    // 近い県どうしの札は、横へ出して縦に並べる
    const at = ask.pins().map(a => ({ a, q: WORLD.toScreen(WORLD.anchor[a]) })).sort((x, y) => x.q.y - y.q.y); const put = [], say = ask.text || (a => R.PREFS[a].name);
    for (let i = 0; i < 11; i++) { if (!at[i] && !pins[i]) break; const e = pins[i] = pins[i] || box.appendChild(document.createElement('div')), p = at[i]; e.hidden = !p || p.q.x < 10 || p.q.y < 180 && innerWidth < 760 || p.q.x > innerWidth - 10 || p.q.y > (innerWidth < 760 ? $('#pan').getBoundingClientRect().top - 24 : innerHeight - 40); if (e.hidden) continue; const w = say(p.a), left = p.q.x + 26 + w.length * 15 + 24 > innerWidth, tone = ask.tone?.(p.a) || ''; if (e.dataset.a !== w + tone + left) { e.dataset.a = w + tone + left; e.className = `${tone} ${left ? 'left' : ''}`; e.innerHTML = `<i></i><u></u><b>${w}</b>`; } const wide = w.length * 15 + 34; let y = p.q.y - 17; for (const z of put) if (Math.abs(z.x - p.q.x) < Math.max(z.w, wide) + 30 && y < z.y + 38 && y > z.y - 38) y = z.y + 38; put.push({ x: p.q.x, y, w: wide }); e.style.transform = `translate(${p.q.x}px,${p.q.y}px)`; const dy = y + 17 - p.q.y; e.children[1].style.cssText = `width:${Math.hypot(26, dy)}px;transform:rotate(${Math.atan2(dy, left ? -26 : 26)}rad)`; e.children[2].style.transform = `translate(${left ? 'calc(-100% - 26px)' : '26px'},${dy - 17}px)`; }
  }
  // ---- 支部のない区に、どの県で候補者を立てるか ----
  const SAY = { good: '3年で費用に見合う見込み', even: '3年でおよそ五分の見込み', bad: '費用の方が大きい見込み' }, SHADE = { good: '#4fc79b', even: '#f3cf6b', bad: '#d3dce4' };
  function cand(from, blitz, back) {
    const s = G.s, small = innerWidth < 760, base = R.plan(s, 0, blitz).cost, RUN = R.C.RUN, none = l => l.reduce((x, y) => x + y, 0), views = l => R.PREFS.map((_, a) => R.candView(s, a, l)); let l = [...from], seen = views(l);
    const order = seen.filter(x => !x.full || l[x.area]).sort((x, y) => (y.net ?? 1e9) - (x.net ?? 1e9)).map(x => x.area); let a = order[0] ?? s.home;
    const bestArr = R.lineup(s, R.candBest(s, s.cash - base)), bestN = none(bestArr), bestTop = bestArr.map((v, b) => [v, b]).filter(q => q[0] > 0).sort((x, y) => y[0] - x[0]);
    const bestReason = bestN === 0 ? '費用の方が大きい県だけのため、今回は増やさないのがおすすめ' : `${bestTop.slice(0, 3).map(([v, b]) => `${R.PREFS[b].name}${v}人`).join('・')}${bestTop.length > 3 ? 'ほか' : ''}（計${bestN}人）：比例の議席に届き、3年の交付金で費用を上回る見込み`;
    let noteBest = bestN === 0 ? bestReason : '';
    const room = x => { const m = [...l]; m[x] = 0; return Math.max(0, Math.min(R.PREFS[x].n - s.p[x].me.off, Math.floor((s.cash - base) / RUN) - none(m), R.runMax(s) - none(m))); }, drawn = () => { seen = views(l); shade = true; H.refresh(); };
    ask = { pins: () => [a], color: x => (l[x] ? '#0a7a54' : seen[x].full ? '#a9bbd6' : SHADE[seen[x].say]) }; shade = true; WORLD.go('japan');
    const bucketHtml = (key, label, cap) => { const all = order.filter(b => seen[b].say === key); if (!all.length) return ''; const show = all.filter((b, i) => i < cap || l[b] > 0 || b === a), rest = all.length - show.length; return `<div class="cd-grp ${key}"><span class="cd-glab"><i></i>${label}</span><div class="cd-chips">${show.map(b => `<button data-act="a" data-v="${b}" class="${b === a ? 'on' : ''}">${R.PREFS[b].name}${l[b] ? `<em>${l[b]}</em>` : ''}</button>`).join('')}${rest > 0 ? `<small>ほか${rest}県は地図で</small>` : ''}</div></div>`; };
    H.open('cand', { skin: 'turn', dock: !small, at: small ? new THREE.Vector3(0, 0, 6) : null, zoom: small ? 0.55 : 0.94, fixed: true, title: '<small>緑は見合う見込み、黄は五分、灰は費用が大きい</small>候補者を立てる県', close() { ask = null; G.emit('change'); },
      html() {
        const m = [...l]; m[a] = 0; const max = room(a), n = l[a], x = R.candView(s, a, m, n || Math.max(1, max)), k = none(l), left = s.cash - base - k * RUN;
        const onlyBad = !order.some(b => seen[b].say !== 'bad');
        const chips = `<div class="cd-acts"><button data-act="best" class="act">おすすめ</button><button data-act="zero" class="act">${onlyBad ? '今回は増やさない' : '全部やめる'}</button></div>${noteBest ? `<p class="cd-reason ${bestN === 0 ? 'warn' : ''}">${esc(noteBest)}</p>` : onlyBad ? '<p class="cd-reason warn">見合う県がないため「今回は増やさない」がおすすめ</p>' : ''}<div class="cd-groups">${bucketHtml('good', '見合う', 8)}${bucketHtml('even', '五分', 5)}${bucketHtml('bad', '費用が大きい', 4)}</div>`;
        const top = Math.max(x.block?.need || 0, x.block?.up || 0, 0.1) * 1.15, body = x.full ? '<p class="lead">この県は、すべての区に支部がある</p>' : `<div class="cd-run"><b>${x.name}</b><span>${n}人</span>${max ? H.slide('n', n, 0, max, 1, `${x.name}に立てる人数`) : `<small>${x.why || '手元の資金が足りない'}</small>`}</div>
<div class="cd-need"><span>${x.block.name}の比例　あと<b>${x.block.need.toFixed(1)}</b>%で1議席</span><i><u class="${x.block.up >= x.block.need ? 'ok' : ''}" style="width:${x.block.up / top * 100}%"></u><s style="left:${x.block.need / top * 100}%"></s></i><span>ここで${n || Math.max(1, max)}人立てると <b>+${x.block.up.toFixed(1)}%</b></span></div>${H.facts([['かかる費用', H.yen(x.cost), x.back ? `戻る見込み ${H.yen(x.back)}` : '戻る見込みはない'], ['増える議席', '+' + x.seats.toFixed(1), '見込み'], ['3年の差引', (x.net > 0 ? '+' : '−') + H.yen(Math.abs(x.net)), '交付金を含む', x.net < 0]])}<p class="cd-say ${x.say}">${SAY[x.say]}</p>`;
        return `${H.cashBar ? H.cashBar(base + k * RUN) : ''}${chips}${body}<button class="key main huge" data-act="ok"><b>${k ? `合わせて${k}人を立てる` : '支部のある区だけで戦う'}</b><small>${k ? `費用 ${H.yen(k * RUN)}　` : ''}残る資金 ${left < 0 ? '−' : ''}${H.yen(Math.abs(left))}</small></button>`;
      },
      on(act, v) { if (act === 'a') { a = +v; drawn(); } if (act === 'n') { l[a] = Math.min(+v, room(a)); drawn(); } if (act === 'best') { l = [...bestArr]; a = order.find(b => l[b]) ?? a; noteBest = bestReason; if (!none(l)) H.wire('費用の方が大きい県だけのため、今回は増やさないのがおすすめ'); drawn(); } if (act === 'zero') { l = l.map(() => 0); noteBest = ''; drawn(); } if (act === 'ok') { const out = [...l]; H.close(true); back(out); } },
      onpick(h) { if (h?.area === undefined || h.area === null) return; a = h.area; if (!order.includes(a)) order.push(a); H.sound('tap'); drawn(); } });
  }

  // ---- 比例の名簿を出すブロック。小さな党は、定数の2割の候補者がそろう所だけ ----
  function lists(back) {
    const s = G.s, small = innerWidth < 760, of = R.PREFS.map((_, a) => R.BLOCKS.findIndex(b => b.prefs.includes(a))), mid = R.BLOCKS.map(b => [...b.prefs].sort((x, y) => s.p[y].me.off - s.p[x].me.off || R.PREFS[y].n - R.PREFS[x].n)[0]); let ids = [...R.listView(s).ids], v = R.listView(s, ids), at = ids[0] ?? v.best[0] ?? of[s.home];
    const word = b => (b.on ? '出す' : b.why ? `あと${Math.max(1, b.add - v.left)}人` : '出せる'), drawn = () => { v = R.listView(s, ids); shade = true; H.refresh(); }, flip = id => { at = id; if (ids.includes(id)) ids = ids.filter(x => x !== id); else { const w = v.blocks[id].why; if (w) H.wire(w); else ids = [...ids, id]; } H.sound('tap'); drawn(); };
    ask = { pins: () => (small ? [mid[at]] : mid), text: a => { const b = v.blocks[of[a]]; return `${b.name}　${word(b)}`; }, tone: a => { const b = v.blocks[of[a]]; return b.on ? '' : b.why ? 'lack' : 'can'; }, color: a => { const b = v.blocks[of[a]]; return b.on ? '#0a7a54' : b.why ? '#d3dce4' : '#6fb5ee'; } }; shade = true; WORLD.go('japan');
    H.open('lists', { skin: 'turn', dock: !small, at: small ? new THREE.Vector3(0, 0, 6) : null, zoom: small ? 0.55 : 0.94, fixed: true, know: 'lists', title: '<small class="once">定数の2割の候補者がそろうブロックに出せる</small>比例の名簿を出すブロック', near: false, close() { ask = null; G.emit('change'); },
      html() {
        const b = v.blocks[at], top = Math.max(b.share, b.reach, 0.1) * 1.15, same = [...ids].sort().join() === [...v.best].sort().join();
        return `${H.cashBar ? H.cashBar(v.cost) : ''}<div class="ls-grid">${v.blocks.map(x => `<button data-act="b" data-v="${x.id}" aria-pressed="${x.on}" class="${x.on ? 'on' : x.why ? 'lack' : ''} ${x.id === at ? 'at' : ''}"><b>${x.name}</b><span>${word(x)}</span></button>`).join('')}<button data-act="best" class="act" ${same ? 'disabled' : ''}><b>おすすめ</b><span>${same ? 'いまの形' : 'に戻す'}</span></button></div>
<div class="cd-need"><span>${b.name}　得票 <b>${b.share.toFixed(1)}</b>%　1議席に <b>${b.reach.toFixed(1)}</b>%</span><i><u class="${b.share >= b.reach ? 'ok' : ''}" style="width:${b.share / top * 100}%"></u><s style="left:${b.reach / top * 100}%"></s></i><span>候補者 <b>${b.have}</b>／${b.need}人　1議席に届く見込み <b>${pct(b.p)}</b></span></div>
${H.facts([['しぼると増える得票', `+${Math.round((v.boost - 1) * 100)}%`, '出すブロックの得票'], ['加わる候補者', `${v.people}人`, `残り ${v.left}人`], ['名簿の費用', H.yen(v.cost), `手元 ${H.yen(s.cash)}`, v.cost > s.cash]])}<p class="note once">出すブロックをしぼるとその地域の票が集まり、広く出して全国の比例得票が2%をこえると、議員1人でも政党交付金を受けられる</p>
<button class="key main huge" data-act="ok" ${ids.length ? '' : 'disabled'}><b>${ids.length ? `${ids.length}つのブロックに出す` : '出すブロックを選ぶ'}</b><small>${ids.length ? `定数は合わせて${v.blocks.filter(x => x.on).reduce((n, x) => n + x.pr, 0)}` : '地図かカードを押す'}</small></button>`;
      },
      on(act, x) { if (act === 'b') flip(+x); if (act === 'best') { ids = [...v.best]; drawn(); } if (act === 'ok') { const why = G.act('setLists', ids); if (why) return H.wire(why, 'bad'); H.close(true); back(); } },
      onpick(h) { if (h?.area === undefined || h.area === null) return; flip(of[h.area]); } });
  }

  // ---- 大きな計画。数年かけて実る。実らないこともある ----
  const years = n => (n % 12 ? `${n}か月` : `${n / 12}年`);
  function plans(id) {
    // 進めている物、いま始められる物、まだの物の順
    const s = G.s, run = k => (s.bets || []).find(b => b.id === k), why = Object.fromEntries(Object.keys(R.BETS).map(k => [k, R.betWhy(s, k)])), rank = k => (run(k) ? 0 : why[k] ? 2 : 1), ids = Object.keys(R.BETS).sort((x, y) => rank(x) - rank(y)); id = id || ids[0]; const b = R.betPlan(s, id), on = run(id);
    return `${!on && H.cashBar ? H.cashBar(b.cost) : ''}<div class="plates">${ids.map(k => { const g = run(k), lv = (s.got || {})[k]; return `<button data-act="bet" data-v="${k}" class="${k === id ? 'on' : ''} ${!g && why[k] ? 'lock' : ''}"><b>${R.BETS[k].name}</b><span>${g ? `あと${g.end - s.m}か月` : !why[k] ? '始められる' : lv ? `${lv}回 成功` : H.yen(R.betCost(s, k))}</span></button>`; }).join('')}</div>
<div class="tt-odds"><button class="why" data-act="odds" data-v="${id}">成功の見込み</button><i><u style="width:${b.p * 100}%"></u></i><b>${pct(b.p)}</b></div>${on ? `<div class="bt-road"><i style="width:${(s.m - on.from) / (on.end - on.from) * 100}%"></i></div><p class="note">終わる月の党の形で決まる。それまでは見込みを上げられる</p>` : ''}
<p class="tt-say"><span class="plus">${b.good}</span><span class="minus">${b.bad}</span></p>${on ? '' : H.facts([['はじめに払う', H.yen(b.cost), `手元 ${H.yen(s.cash)}`], ['かかる年月', years(b.months), '終わる月に決まる'], ['成功後の維持費', b.keep ? H.yen(b.keep) : 'なし', b.keep ? '毎月' : '次の総選挙まで有効']])}
${H.key('gobet', id, on ? '進めている' : 'この計画を始める', on ? '' : b.why || H.yen(b.cost), { off: on ? true : b.why, cls: 'main huge', cost: b.cost })}`;
  }
  const odds = id => H.why($('#pan [data-act=odds]'), '成功の見込みの内訳', R.betPlan(G.s, id).parts.filter(x => Math.round(x.v * 100)).map(x => ({ label: x.label, v: (x.v < 0 ? '−' : '+') + Math.round(Math.abs(x.v) * 100) + '%' })), null);
  // 追い風が来た時。光の筋が地図を渡り、空の色が変わる
  const gust = e => {
    if (e.type !== 'surge' || !e.on) return; const s = G.s, left = s.vote - s.m, n = (s.surge?.until ?? e.until) - s.m, go = () => { if (H.busy()) return H.wire(`発信に追い風。あと${n}か月`, 'good');
      H.open('surge', { big: true, skin: 'turn', know: 'surge', title: '発信に追い風', html: `<p class="lead once">党の発信が、ふだん政治を見ない人にまで届き始めた。この間に総選挙があり、候補者を広く立てられると、議席が大きく動く</p>${H.facts([['追い風が続くのは', `あと${n}か月`, `総選挙まで ${left}か月`], ['全国の候補者名簿', (s.got || {}).ready ? 'ある' : 'ない', (s.bets || []).some(b => b.id === 'ready') ? '用意している' : '9か月で用意できる'], ['いま立てられる区', pct(R.readyRun(s)), '支部のない区で']])}<div class="keys"><button class="key plain" data-act="see"><b>大きな計画を見る</b></button><button class="key main" data-act="ok"><b>続ける</b></button></div>`, on(act) { H.close(); if (act === 'see') H.visit('hq', 'plan'); } }); };
    const d = document.createElement('div'); d.id = 'gust'; d.innerHTML = '<i></i>'.repeat(9); document.body.append(d); setTimeout(() => d.remove(), 3400); H.sound('fanfare'); navigator.vibrate?.([20, 60, 30]); const held = !G.modal; G.modal = true; setTimeout(() => { if (held) G.modal = false; H.later(go); }, calm() ? 0 : 1700);
  };
  // ---- 執行部。入口は4つの役の一覧だけ。役を押すと、その人の画面（空席なら候補の3人）になる ----
  const FX = { speed: ['支部の増える速さ', 1], people: ['候補者', 0, '人／月'], win: ['地方選の当選', 1], aware: ['党の知名度', 1], trust: ['政策への信頼', 1], gift: ['小口の寄付', 1], save: ['本部の費用', -1], unity: ['一体感', 0, ''], backing: ['党内の支持', 0, ''] };
  const fxOf = o => Object.entries(o).map(([k, v]) => { const f = FX[k], n = f[1] ? Math.round(v * 100) * f[1] : v; return `<i class="${v > 0 ? 'up' : 'dn'}">${f[0]} ${n > 0 ? '+' : '−'}${Math.abs(n)}${f[1] ? '%' : f[2]}</i>`; }).join('');
  // 置くだけで効く仕事。力に比例する
  const CRAFT = { sec: v => (v ? `運営できる支部 <b>+${Math.round(v)}か所</b>` : '運営できる支部が増える'), ele: v => (v ? `研修で候補者の強さ <b>+${(v * 100).toFixed(1)}%</b>` : '研修で候補者が強くなる'), pol: v => (v ? `国会での答えの見込み <b>+${Math.round(v * 100)}%</b>` : '国会での答えがうまくいきやすい'), fin: v => (v ? `本部と支部の費用 <b>月${H.yen(v)}減</b>` : '本部と支部の費用が減る') };
  const craftOf = r => { const c = R.craftView(G.s, r); return CRAFT[r](c.v); };
  const st = { role: null, pick: null, swap: false, aid: false }, WAY = { dense: ['集中する', '重点の県と、その隣に支部を集める'], wide: ['広げる', '多くの県に、少しずつ支部を置く'], hold: ['増やさない', 'いまある支部を保つ'] };
  // 役の仕事を、ひとことで。do=していること
  const JOB = { sec: ['支部を増やす', '支部を増やしています'], ele: ['候補者を集める', '候補者を集めています'], pol: ['大きな計画を進める', '計画を進めています。協定は代表に聞きます'], fin: ['お金を集め、借金を返す', '寄付集めと返済をしています'] };
  const runs = r => { const s = G.s; return !!s.staff?.[r] && (r === 'sec' ? !!s.deleg : !s.gov && !!s.duty?.[r]); };
  let did = { off: 0, hired: 0 };
  // 枠の数と、次の枠までの道のり。支部と国会議員のどちらか早い方で増える
  function room4(short) {
    const s = G.s, x = R.staffNext(s), n = Object.keys(s.staff || {}).length, q = x.need, row = (name, v, need, unit) => `<div><span>${name}</span><b>${v}／${need}${unit}</b><i><u style="width:${Math.min(100, v / need * 100)}%"></u></i></div>`;
    return `<div class="sf-up"><p><b>執行部の枠</b><span class="sf-dots" aria-hidden="true">${R.STAFF_NEED.map((_, i) => `<i class="${i < n ? 'in' : i < x.max ? 'free' : ''}"></i>`).join('')}</span><em>${x.max ? x.max > n ? `あと${x.max - n}人選べる` : `${x.max}人まで置ける` : 'まだない'}</em>${q && short && x.max <= n ? `<em class="sf-nx">${x.max + 1}人目の枠は、支部${q.off}か所か国会議員${q.mps}人から</em>` : ''}</p>${q && !short ? `<p class="sf-nx">${x.max + 1}人目の枠は、どちらか早い方で増える</p><div class="sf-bars">${row('支部', x.off, q.off, 'か所')}${row('国会議員', x.mps, q.mps, '人')}</div>` : ''}</div>`;
  }
  const lvOf = k => R.gradeOf(G.s, k), faceOf = k => { const p = FOLK.holder(G.s, k); return p ? FACES.html(p.name) : '<i class="sf-none"></i>'; }, two = (act, on, a, b, off) => `<div class="sf-ways two"><button data-act="${act}" data-v="1" aria-pressed="${on}" class="${on ? 'on' : ''}" ${off ? `data-cond="${esc(off)}" aria-disabled="true"` : ''}>${a}</button><button data-act="${act}" data-v="" aria-pressed="${!on}" class="${on ? '' : 'on'}">${b}</button></div>`;
  function staff() { return st.aid ? aidPage() : st.role ? person(st.role) : roster(); }
  function roster() {
    const s = G.s, L = R.STAFF, have = s.staff || {}, open = Object.keys(have).length < R.staffMax(s), q = R.replyWhy(s), aid = R.aidView(s).find(x => x.now);
    return `<p class="note once">人を置くと、その仕事を代わりに進めます</p>${room4(true)}<div class="sf-team">${Object.keys(L).map(r => { const on = runs(r), d = s.did?.[r]; return `<button data-act="sfrole" data-v="${r}" class="${have[r] ? 'has' : ''} ${on ? 'on' : ''}">${faceOf(r)}<b>${L[r].name}<small>${have[r] ? `${FOLK.holder(s, r)?.sur || have[r].name}　力${lvOf(r)}` : '空席'}</small></b><span>${have[r] ? (on ? (r === 'sec' && s.deleg === 'hold' ? 'いまある支部を保っています' : JOB[r][1]) : '仕事は、自分で進めています') : JOB[r][0]}</span>${on && d ? `<em>${d.m % 12 + 1}月　${esc(d.text)}</em>` : ''}<u>${have[r] ? '変える' : open ? '人を選ぶ' : '枠が必要'}</u></button>`; }).join('')}</div>
<div class="sf-ans"><b>国会や選挙の答え</b>${two('sfreply', s.reply === 'staff', '執行部', '自分', q)}</div><button class="sf-aid" data-act="sfaid"><b>支部長の活動費</b><span>${aid.n ? `月${H.yen(aid.month)}` : 'なし'}</span><u>変える</u></button>`;
  }
  const back = t => `<button class="sf-back" data-act="sfback"><i></i>${t}</button>`;
  function person(r) {
    const s = G.s, L = R.STAFF, now = s.staff?.[r], P = R.staffPicks(s, r), w = R.appointWhy(s, r), men = FOLK.picks(s, r), i = st.pick, p = P[i], head = back(`${L[r].name}<small>${JOB[r][0]}</small>`), full = !now && Object.keys(s.staff || {}).length >= R.staffMax(s);
    if (full) return `${head}<div class="sf-now"><p>置くと、${R.DUTY[r]}を代わりに進めます</p><p>${craftOf(r)}</p></div>${room4(false)}`;
    if (now && !st.swap) { const on = runs(r), way = r === 'sec' && on; return `${head}<div class="sf-now"><b>${faceOf(r)}${FOLK.holder(s, r)?.sur || now.name}<small>${R.TYPES[r][now.kind][0]}人</small><em>能力 ${lvOf(r)}</em></b><span class="tt-hint">${fxOf(R.TYPES[r][now.kind][1])}${fxOf(R.TYPES[r][now.kind][2])}</span><p>${craftOf(r)}</p></div>
<div class="sf-give"><p class="lab"><b>${JOB[r][0]}仕事は</b></p>${s.gov && r !== 'sec' ? '<p class="note">与党の間は、自分で進める</p>' : `${two('sfduty', on, 'この人が進める', '自分で進める')}<p class="note">${on ? `${way && s.deleg === 'hold' ? 'いまある支部を保つ' : R.DUTY[r]}。<span class="once">使うのは、固定費と選挙の費用を残したお金だけ</span>` : '勝手には動かない'}</p>`}</div>
${way || (r === 'ele' && s.deleg && !s.staff.sec) ? `<div class="sf-give"><p class="lab"><b>支部の増やし方</b></p><div class="sf-ways three">${Object.keys(WAY).map(k => `<button data-act="sfway" data-v="${k}" aria-pressed="${k === s.deleg}" class="${k === s.deleg ? 'on' : ''}">${WAY[k][0]}</button>`).join('')}</div><p class="note">${WAY[s.deleg]?.[1] || ''}。この1年で <b>+${did.off}か所</b>${s.meddle >= 1 ? '<br><span class="red">自分でも支部を動かしたので、動きがおそい</span>' : ''}</p></div>` : ''}${w ? `<p class="note">${esc(w)}</p>` : H.key('sfswap', 0, 'ほかの人に代える', '候補の3人を見る', { cls: 'plain' })}`; }
    return `${head}<div class="sf-list">${P.map(x => `<button data-act="sfpick" data-v="${x.i}" aria-pressed="${x.i === i}" class="${x.i === i ? 'on' : ''} ${men[x.i] ? 'has' : ''}">${men[x.i] ? FACES.html(men[x.i].name) : ''}<b>${men[x.i] ? `${men[x.i].name}<small>${x.name}人</small>` : `${x.name}人`}<em class="sf-lv">能力 ${x.lv ?? 1}</em>${now?.kind === x.kind ? '<em>いま</em>' : ''}</b>${x.i === i ? `<span class="tt-hint">${fxOf(x.good)}${fxOf(x.bad)}</span>` : ''}</button>`).join('')}</div>${H.key('sfgo', 0, now ? '交代する' : `${L[r].name}に決める`, w || (!p ? '1人選ぶ' : now?.kind === p.kind ? 'いまの担当' : `党内の支持 ${(v => (v < 0 ? '−' : '+') + Math.abs(v))(p.fit - (now ? 3 : 0))}`), { off: w || (!p || now?.kind === p?.kind), cls: 'main' })}`;
  }
  // 支部長の活動費。4つの額から選ぶ。毎月の額・候補者の強さ・減らした時の痛みを、押す前に見せる
  function aidPage() { const s = G.s, V = R.aidView(s), now = V.find(x => x.now); return `${back('支部長の活動費')}<div class="co-aid"><p>支部ごとに毎月渡すお金。1年半ほどかけて、候補者が強くなる。いま <b>+${Math.round((s.fed || 0) * 100)}%</b></p><div role="group" aria-label="支部長の活動費">${V.map(x => `<button data-act="sfaidset" data-v="${x.n}" aria-pressed="${x.now}" ${x.why && !x.now ? 'disabled' : ''}><b>${x.name}</b><small>${x.n ? H.yen(x.month) : '費用なし'}</small><small>${x.n ? `強さ+${Math.round(x.v * 100)}%` : ''}</small></button>`).join('')}</div><p>${now.n ? '減らすと、党内の支持と一体感が下がる' : V[1].why || '増やすのも減らすのも、いつでもできる'}</p></div>`; }
  // 押された物が執行部の物なら true。人を置いたら、その仕事も始めてもらう（あとから自分に戻せる）
  function staffOn(act, v) {
    if (act === 'sfrole') Object.assign(st, { role: v, pick: null, swap: false }); else if (act === 'sfback') { if (st.swap) Object.assign(st, { swap: false, pick: null }); else Object.assign(st, { role: null, pick: null, aid: false }); } else if (act === 'sfaid') st.aid = true; else if (act === 'sfaidset') G.act('setAid', +v); else if (act === 'sfswap') { st.swap = true; st.pick = null; } else if (act === 'sfpick') st.pick = +v;
    else if (act === 'sfgo') { const r = st.role, had = !!G.s.staff?.[r]; if (!G.act('appoint', r, st.pick)) { if (!had) G.act('setDuty', r, true); H.sound('build'); st.pick = null; st.swap = false; } } else if (act === 'sfduty') { did = { off: 0, hired: 0 }; G.act('setDuty', st.role, !!v); } else if (act === 'sfway') { did = { off: 0, hired: 0 }; G.act('delegate', v); } else if (act === 'sfreply') G.act('setReply', v ? 'staff' : null); else return false; return true;
  }
  const home = () => Object.assign(st, { role: null, pick: null, swap: false, aid: false });
  let room = null; const seat = () => { const s = G.s, n = R.staffMax(s); if (room !== null && n > room) H.wire(n === 1 ? '執行部を置けるようになりました' : '執行部の役を、もう1つ置けます', 'good', () => { home(); H.visit('hq', 'staff'); }); room = n; };
  const helped = e => {
    if (e.type === 'staff') { if (G.s.m % 12 === 1) did = { off: 0, hired: 0 }; did.off += e.opened.length; did.hired += e.hired; if (!H.busy()) [...new Set(e.opened)].slice(0, 3).forEach(a => H.hop(WORLD.anchor[a], '支部 +1', 'good')); }
    if (e.type === 'turn' && e.wait === false) H.wire(`執行部の答え　${e.title}は「${e.name}」${e.ok === true ? '。うまくいきました' : e.ok === false ? '。うまくいきませんでした' : ''}`, e.ok === false ? 'bad' : 'good');
  };

  // ---- 有権者の声。いま低い数字からだけ、月に1つまで ----
  const WHO = { local: '地元の人', group: '団体の人', float: '無党派の人', issue: '政策で選ぶ人', member: '党員' };
  const VOICE = { money: ['公約のお金の出どころを、もう少し知りたい', 'planks'], unity: ['公約どうしのつながりが、見えにくい', 'planks'], diff: ['ほかの党との違いを知りたい', 'planks'], life: ['自分たち向けの公約が、まだ見つからない', 'planks'], trust: ['約束が守られるか、見守っている', 'institute'], pledge: ['前の公約がどうなったか、聞かせてほしい', 'planks'], name: ['どんな党なのか、まだよく知らない', 'studio'], party: ['党の中で、もっと話し合いたい', 'face'], cash: ['党の資金の先行きが気になる', 'bank'], tired: ['寄付のお願いが、少し続いている', 'studio'], face: ['この町で、まだ会ったことがない', 'pref'], alone: ['近くにも仲間がいると心強い', 'pref'], care: ['支部を手伝う人が足りない', 'pref'], idle: ['代表の次の一手を待っている', 'power'] };
  let talk = null, said = [], quiet = 0; const hush = () => { if (talk) { talk = null; $('#voice').hidden = true; quiet = performance.now(); } };
  const clash = b => (WORLD.signBoxes || []).some(z => b[0] < z[2] && b[2] > z[0] && b[1] < z[3] && b[3] > z[1]) || ['#top', '#foot', '#medal', '#advice', '#wire', '#alarm button', '#gvg', '#gvl button'].some(k => { const e = document.querySelector(k); if (!e || !e.offsetWidth) return false; const z = e.getBoundingClientRect(); return b[0] < z.right + 6 && b[2] > z.left - 6 && b[1] < z.bottom + 6 && b[3] > z.top - 6; });
  const SPOTS = []; for (let x = -200; x <= 200; x += 40) for (let y = -200; y <= 280; y += 40) if (y < -20 || y > 80 || Math.abs(x) > 150) SPOTS.push([x, y]); SPOTS.sort((a, b) => Math.hypot(a[0], a[1] - 25) - Math.hypot(b[0], b[1] - 25)); // 近い所から、空いている場所を探す
  const boxOf = (q, d, w, h) => [q.x + d[0] - w / 2, q.y + d[1] - h, q.x + d[0] + w / 2, q.y + d[1]];
  function speak() {
    const s = G.s, now = performance.now(); if (talk || OPENING.on(s) || H.busy() || G.modal || s.guide || s.over || s.called || s.turn || WORLD.hideFlags || G.view.level === 'nagata' || now - quiet < (G.speed === 2 ? 9000 : 5000)) return;
    const el = $('#voice'), far = G.view.level === 'japan', L = R.PREFS.map((_, a) => a).filter(a => s.p[a].me.off || a === s.home).map(a => ({ a, q: WORLD.toScreen(WORLD.anchor[a]) })).filter(x => x.q.ok !== false && x.q.x > 20 && x.q.x < innerWidth - 20 && x.q.y > 120 && x.q.y < innerHeight - 60).sort(() => Math.random() - 0.5).slice(0, 8);
    for (const { a, q } of L) { const v = R.voices(s, far ? null : a).find(x => x.v < 45 && VOICE[x.key] && !said.includes(x.key)); if (!v) continue; el.innerHTML = `<button><small>${far ? '' : R.PREFS[a].name + '　'}${WHO[v.who]}</small><b>${VOICE[v.key][0]}</b></button><i></i>`; el.hidden = false; const w = el.firstChild.offsetWidth, h = el.firstChild.offsetHeight, d = SPOTS.find(d => { const b = boxOf(q, d, w, h); return b[0] > 8 && b[2] < innerWidth - 8 && b[1] > 8 && b[3] < innerHeight - 8 && !clash(b); });
      if (!d) { el.hidden = true; continue; } said = [...said, v.key].slice(-3); talk = { a, d, w, h, until: now + 5600, key: v.key }; el.firstChild.onclick = () => { const k = VOICE[v.key][1]; H.sound('tap'); hush(); if (k === 'planks') return open(); if (k === 'pref') return H.show({ kind: 'land', area: a }); ['power', 'face'].includes(k) ? H.visit('hq', k) : H.visit(k); }; hear(); return; }
  }
  function hear() { if (!talk) return; const q = WORLD.toScreen(WORLD.anchor[talk.a]), b = boxOf(q, talk.d, talk.w, talk.h), el = $('#voice'); if (performance.now() > talk.until || H.busy() || G.modal || b[0] < 0 || b[2] > innerWidth || clash(b)) return hush(); el.firstChild.style.transform = `translate(${Math.round(b[0])}px,${Math.round(b[1])}px)`; const x = Math.max(b[0] + 18, Math.min(b[2] - 18, q.x)), y = q.y < b[1] ? b[1] : b[3]; el.lastChild.style.cssText = `width:${Math.hypot(q.x - x, q.y - y)}px;transform:translate(${x}px,${y}px) rotate(${Math.atan2(q.y - y, q.x - x)}rad)`; }

  // ---- 地図の上の動き。決めたことと、毎月の変わり方を、人の行き来で見せる ----
  const TINT = { local: '#12a57a', media: '#3c7be8', group: '#ef8f1f', policy: '#8b5bd6', me: '#e4587a' }, where = a => WORLD.toScreen(WORLD.anchor[a]), seen = q => q.ok !== false && q.x > 10 && q.x < innerWidth - 10 && q.y > 90 && q.y < innerHeight - 40;
  function ring(a, color) { const q = where(a); if (!seen(q)) return; const d = document.createElement('div'); d.className = 'pulse'; d.style.cssText = `left:${q.x}px;top:${q.y}px;--c:${color}`; $('#fx').append(d); setTimeout(() => d.remove(), 1500); }
  // a から b へ n 人が歩く。道は地面に沿わせ、着いた所に輪が広がる
  function walk(a, b, n, color, end) {
    const A = WORLD.anchor[a], B = WORLD.anchor[b]; if (calm() || !A || !B || (!seen(where(a)) && !seen(where(b)))) return end?.(); const near = Math.hypot(A.x - B.x, A.z - B.z) < 0.5; n = Math.min(8, n);
    for (let i = 0; i < n; i++) { const d = document.createElement('i'), ang = i / n * 6.283; d.className = 'folk'; d.style.setProperty('--c', color); const at = t => { const q = near ? where(b) : WORLD.toScreen(A.clone().lerp(B, t)); return near ? { x: q.x + Math.cos(ang) * 90 * (1 - t), y: q.y + Math.sin(ang) * 54 * (1 - t) } : { x: q.x + Math.cos(ang) * 9, y: q.y + Math.sin(ang) * 6 }; };
      $('#fx').append(d); d.animate(Array.from({ length: 13 }, (_, k) => { const p = at(k / 12); return { transform: `translate(${p.x}px,${p.y - (k % 2 ? 5 : 0)}px)`, opacity: k === 0 || k === 12 ? 0 : 1 }; }), { duration: 2100, delay: i * 130, fill: 'both' }).onfinish = () => { d.remove(); if (i === n - 1) { ring(b, color); end?.(); } }; }
  }
  const mine = n => R.PREFS.map((_, a) => a).filter(a => G.s.p[a].me.off).sort((x, y) => G.s.p[y].me.off - G.s.p[x].me.off || G.s.p[y].me.m - G.s.p[x].me.m).slice(0, n), HOME = 39;
  let owed = null; // 盤を閉じたら見せる動き
  const after = e => {
    if (!e.ok) return; if (e.name === 'openAt') { const a = e.args[0], n = e.args[1] || 1; ring(a, TINT.me); walk(a === HOME ? a : G.s.home, a, n * 2 + 1, TINT.me); }
    if (e.name === 'setEffort') owed = { ...(owed || {}), [e.args[0]]: e.args[1] }; if (e.name === 'decide' || e.name === 'appoint' || e.name === 'pact' || e.name === 'bet') owed = { ...(owed || {}), me: 2, to: Array.isArray(e.args[1]) ? e.args[1] : null };
  };
  function pay() { if (!owed || H.busy() || !H.rested(350)) return; const o = owed, to = o.to || mine(6); owed = null; delete o.to; if (!to.length || G.night) return; Object.entries(o).filter(([, v]) => v > 0).forEach(([k, v], i) => setTimeout(() => { ring(HOME, TINT[k]); to.slice(0, 1 + v).forEach(b => walk(HOME, b, 2 + v, TINT[k])); }, i * 700)); }
  // 毎月、いちばん動いた県を1つだけ
  let old = null, beats = 0; const snap = () => R.PREFS.map((_, a) => { const me = G.s.p[a].me, v = R.shares(G.s, a); return { m: me.m, loc: Math.round(me.loc), off: me.off, up: [1, 2, 3].filter(k => v[k] > v[0]).length }; });
  function beat() {
    const s = G.s; if (H.busy() || G.night || (G.speed === 2 && ++beats % 3)) return; const now = snap(), was = old; old = now; if (!was) return;
    const L = now.map((x, a) => { const y = was[a], dm = x.m - y.m; return x.up < y.up && x.m ? { a, v: 9, t: `${R.PREFS[a].name}で${x.up + 1}番目の党に`, ok: 1, n: 5 } : x.loc > y.loc ? { a, v: 5 + x.loc - y.loc, t: `地方議員 +${x.loc - y.loc}`, ok: 1, n: 3 } : y.m > 40 && dm < -y.m * 0.08 ? { a, v: 4, t: `党員 −${Math.round(-dm)}`, ok: 0, n: 0 } : dm >= 5 ? { a, v: Math.min(3, dm / 100), t: `党員 +${Math.round(dm)}`, ok: 1, n: 3 } : null; }).filter(x => x && seen(where(x.a))).sort((x, y) => y.v - x.v); if (!L.length) return;
    const x = L[0], near = R.PREFS[x.a].near || [], from = near.length ? near[Math.floor(Math.random() * near.length)] : x.a, say = () => { if (!H.busy()) H.hop(WORLD.anchor[x.a], x.t, x.ok ? 'good' : 'bad'); }; if (x.n) walk(from, x.a, x.n, TINT.local, say); else say(); L.slice(1, 4).forEach((y, i) => setTimeout(() => y.ok && !H.busy() && ring(y.a, TINT.local), 500 + i * 300));
  }

  // ---- 場所の絵。盤の頭に置き、大事な数字は絵の中に出す ----
  const man = (x, y, c, k = 1) => `<g transform="translate(${x} ${y}) scale(${k})"><circle cx="0" cy="-22" r="7" fill="#f3c9a5"/><path d="M-11 6c0-14 3-19 11-19s11 5 11 19z" fill="${c}"/></g>`;
  const ART = {
    studio: () => `<rect width="340" height="104" fill="#dbe8fb"/><rect y="84" width="340" height="20" fill="#b9cdec"/><path d="M40 0h26l-5 14H45zM274 0h26l-5 14h-16z" fill="#2c4166"/><path d="M45 14h16l34 70H6zM279 14h16l39 70h-94z" fill="#fff" opacity=".45"/>${man(284, 84, '#e4587a', 1.25)}<path d="M258 80h52v14h-52z" fill="#3c7be8"/><path d="M44 44h32v20H44zM76 50l12-7v22l-12-7zM58 64h4l10 30h-5l-7-20-7 20h-5z" fill="#33475f"/>`,
    institute: s => { const c = ['#d97a00', '#e4587a', '#3c7be8', '#12a57a', '#8b5bd6']; return `<rect width="340" height="104" fill="#d8f0ec"/><rect y="86" width="340" height="18" fill="#b4ddd6"/><rect x="14" y="12" width="104" height="74" rx="5" fill="#fff"/><path d="M14 46h104v4H14z" fill="#9ccbc3"/>${Array.from({ length: 14 }, (_, i) => `<rect x="${21 + i % 7 * 13}" y="${(i < 7 ? 20 : 56) + i * 5 % 7}" width="10" height="${(i < 7 ? 26 : 30) - i * 5 % 7}" rx="2" fill="${c[i * 3 % 5]}" opacity="${i < 4 + s.eff.policy * 3 ? 1 : 0.22}"/>`).join('')}${man(272, 86, '#12a59a', 1.2)}${man(308, 86, '#5a6fd8', 1.05)}<path d="M250 78h78v12h-78z" fill="#33475f"/><path d="M262 70h22v8h-22zM292 72h18v6h-18z" fill="#fff"/>`; },
    hq: (s, eff) => `<rect width="340" height="92" fill="#fbe3ea"/><rect y="74" width="340" height="18" fill="#efc5d1"/>${Object.keys(R.EFFORT).map((k, i) => { const x = 44 + i * 84, n = eff[k]; return `${Array.from({ length: n }, (_, j) => man(x + (j - (n - 1) / 2) * 17, 70 - (j % 2) * 4, TINT[k], 0.92)).join('')}<rect x="${x - 36}" y="62" width="72" height="16" rx="4" fill="${n ? TINT[k] : '#fff'}"/><text x="${x}" y="90" text-anchor="middle" font-size="12" font-weight="700" fill="#16233a">${R.EFFORT[k].name}</text>`; }).join('')}`,
  };
  const SIGN = { studio: s => { const l = s.hist, d = l.length > 6 ? Math.round(s.hope - l[l.length - 7][4]) : 0; return [50, '党への期待', Math.round(s.hope), d ? `<em class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${Math.abs(d)}</em>` : '']; }, institute: s => [54.4, '公約の評価', s.planks ? R.manifesto(s).rank : '−', ''] };
  const art = (k, ...a) => { const g = SIGN[k]?.(G.s); return `<div class="art"><svg viewBox="0 0 340 ${k === 'hq' ? 92 : 104}" aria-hidden="true">${ART[k](G.s, ...a)}</svg>${g ? `<div class="sign" style="left:${g[0]}%"><small>${g[1]}</small><b>${g[2]}${g[3]}</b></div>` : ''}</div>`; };
  const GC = ['#3c7be8', '#e4587a', '#12a57a', '#12a59a', '#ef8f1f'];
  const folks = on => `<div class="folks">${Object.entries(R.GROUPS).map(([k, x], i) => { const p = G.s.pacts.find(y => y.id === k), no = !p && G.s.pacts.some(y => x.vs.includes(y.id)); return `<button data-act="g" data-v="${k}" aria-pressed="${k === on}" class="${k === on ? 'on' : ''}"><svg viewBox="0 0 60 52" aria-hidden="true">${man(30, 40, GC[i % 5], 1.15)}<path d="M12 36h36v16H12z" fill="${p ? '#0a7a54' : '#fff'}"/>${p ? '<path d="m23 44 5 5 9-10" fill="none" stroke="#fff" stroke-width="3"/>' : ''}</svg><b>${x.name.replace('・福祉', '').replace('団体', '')}</b><span>${p ? pct(p.rel) : no ? '両立せず' : '協定なし'}</span></button>`; }).join('')}</div>`;

  // ---- 開票の後。今回の結果と、次の目標・3本の帯 ----
  const GOALS = [[1, '1議席', '国会で政府に質問できる'], [5, '5議席（要件）', '得票が2%未満でも交付金を受け取れる'], [20, '20議席（法案）', '自分の党だけで法案を出せる'], [50, '50議席（予算を伴う法案・不信任案）', '予算が動く法案と内閣不信任案を出せる'], [100, '100議席', '政権交代が視野に入る'], [233, '過半数 233議席', '政権を担う']];
  const READY_LAB = [['known', '知られている'], ['people', '候補者がいる'], ['talk', '話題がある']];
  function next1(before) {
    const s = G.s; if (s.gov || s.over || s.talk || s.offer) return;
    if (OPENING.first(s)) return H.open('after', { big: true, skin: 'turn', title: '<small>はじめての総選挙を終えて</small>次は、統一地方選', html: () => `${STARUI.result()}<button class="key main huge" data-act="ok"><b>地図に戻る</b></button>`, on: () => H.close() });
    const up = s.upper.me, all = s.seats + up, goal = GOALS.find(([n]) => (n <= 5 ? all : s.seats) < n) || GOALS[GOALS.length - 1], have = goal[0] <= 5 ? all : s.seats;
    const bef = typeof before === 'number' ? before : s.seats, diff = s.seats - bef, diffText = diff > 0 ? `前回より+${diff}` : diff < 0 ? `前回より−${Math.abs(diff)}` : '前回と同じ';
    const ready = typeof COACH !== 'undefined' && COACH.ready ? COACH.ready(s) : null;
    const lowK = ready ? READY_LAB.map(([k]) => k).sort((a, b) => ready[a] - ready[b])[0] : '';
    const readyHtml = ready ? `<div class="co-tri thin">${READY_LAB.map(([k, n]) => `<div class="co-bar ${k === lowK ? 'low' : ''}"><span>${n}</span><i><u style="width:${Math.round(ready[k] * 100)}%"></u></i><b>${Math.round(ready[k] * 100)}%</b></div>`).join('')}</div>` : '';
    const factsList = [['今回の衆院議席', `${s.seats}議席`, diffText], ['比例の得票', `${((s.votes?.pr || 0) * 100).toFixed(1)}%`, s.votes?.pr >= 0.02 ? '2%をこえた' : '2%と1議席で交付金']];
    if (R.qualified(s)) factsList.push(['政党交付金', `年${H.yen(s.grant || (R.grantOf ? R.grantOf(all, s.share) : 0))}`, s.grant ? '毎年受け取る' : '次の1月から']);
    else factsList.push(['参議院', `${up}議席`, `合わせて${all}人`]);
    const near = typeof NEARUI !== 'undefined' && NEARUI.has(); let at = 0;
    H.open('after', { big: true, skin: 'turn', title: `<small>選挙を終えて</small>次の目標`, html: () => `${H.facts(factsList)}${near ? NEARUI.block(at) : typeof STARUI !== 'undefined' ? STARUI.result() : ''}<div class="goal"><small>次の目標</small><b>${goal[1]}</b><span>${goal[2]}</span><i><u style="width:${Math.max(3, Math.min(100, have / goal[0] * 100))}%"></u></i><p>いま ${have}<em>あと ${Math.max(0, goal[0] - have)}</em></p></div>${near ? NEARUI.keys(at) : `${readyHtml}<div class="keys"><button class="key gold" data-act="coach"><b>次の手を相談する</b></button><button class="key main" data-act="ok"><b>地図に戻る</b></button></div>`}`, on(act, v) { if (act === 'near') { at = +v; H.sound('tap'); return H.refresh(); } if (act === 'aim') return NEARUI.pick(at); H.close(); if (act === 'coach' && typeof COACHUI !== 'undefined') setTimeout(() => COACHUI.open(), 60); } });
  }

  // ---- 1月の比べ。4つの党を1枚で ----
  const big = n => (n >= 1e4 ? `${(n / 1e4).toFixed(n >= 1e6 ? 0 : 1)}万` : Math.round(n).toLocaleString()), ROWS = [['poll', '党の支持', v => v.toFixed(1) + '%', 0.1], ['seats', '国会議員', v => Math.round(v) + '人', 1], ['locals', '地方議員', v => big(v) + '人', 1], ['members', '党員', v => big(v) + '人', 100], ['cash', '資金', v => H.yen(v).replace('円', ''), 100]];
  function january(e, tries = 0) {
    if ((G.s.m % 12 && !e.open) || G.s.over || G.s.called || G.night) return; if (H.busy() || G.modal || G.s.turn) return tries < 4 ? void setTimeout(() => january(e, tries + 1), 900) : tell(e);
    if (G.s.m > 12 && !e.open) { const s = G.s, y = 2027 + s.m / 12; return H.wire(Math.round(e.now) === Math.round(e.was) ? `${y}年になりました。4つの党のすがたを見比べる` : `${y}年。今年の交付金は${H.yen(e.now)}`, e.now >= e.was ? 'good' : 'bad', () => { if (!H.busy() && !G.modal) january({ ...e, open: s.m }); }); }
    const s = G.s, Y = R.yearly(s), me = Y[0], col = ['#12a57a', ...R.RIVALS.map(r => r.color)], move = ROWS.map(([k, n, , min]) => ({ n, d: me.was ? me[k] - me.was[k] : 0, r: me.was ? (me[k] - me.was[k]) / Math.max(min * 10, Math.abs(me.was[k])) : 0, min })).filter(x => Math.abs(x.d) >= x.min).sort((x, y) => y.r - x.r), up = move[0]?.r > 0 ? move[0].n : '', dn = move.length && move[move.length - 1].r < 0 ? move[move.length - 1].n : '';
    H.open('year', { big: true, skin: 'turn', title: `<small>${s.m % 12 ? 'いま' : '1月1日'}</small>${2027 + Math.floor(s.m / 12)}年の党のすがた`, html: `<p class="lead">${me.was ? (up || dn ? `この1年で${up ? `<b class="up">${up}</b>がいちばん伸びた` : ''}${up && dn ? '。' : ''}${dn ? `<b class="dn">${dn}</b>は減った` : ''}` : 'この1年、大きな動きはなかった') : 'はじめの1年が終わった'}</p><table class="yr"><tr><th></th>${Y.map((y, i) => `<th style="--c:${col[i]}">${i ? esc(y.name) : '自分'}</th>`).join('')}</tr>${ROWS.map(([k, n, f, min]) => `<tr><td>${n}</td>${Y.map((y, i) => { const d = y.was ? y[k] - y.was[k] : 0; return `<td class="${i ? '' : 'me'}"><b>${f(y[k])}</b>${Math.abs(d) >= min ? `<small class="${d > 0 ? 'up' : 'dn'}">${d > 0 ? '+' : '−'}${f(Math.abs(d))}</small>` : '<small>同じ</small>'}</td>`; }).join('')}</tr>`).join('')}</table><p class="note">${e.now ? `今年の交付金は <b>年${H.yen(e.now)}</b>` : '今年の交付金はない'}　ほかの党の党員と資金は目安</p><button class="key main huge" data-act="ok"><b>${s.m % 12 ? '閉じる' : `${2027 + s.m / 12}年を始める`}</b></button>`, on() { H.close(); } }); H.sound('bell');
  }
  const tell = e => { if (Math.round(e.now) !== Math.round(e.was)) H.wire(`1月1日。今年の交付金は${H.yen(e.now)}に決まりました`, e.now > e.was ? 'good' : 'bad'); };

  // ---- 各党の政策。考え方と、いま掲げている公約。自分の公約と同じか反対かも見せる ----
  function rivals() {
    const s = G.s, L = R.rivalPlanks(s), fresh = R.rivalNew(s), mine = s.planks || [], opp = id => id.slice(0, -1) + (id.endsWith('+') ? '-' : '+'), side = k => (s.gov ? (s.gov.ally || []).some(x => x.k === k) : (s.ruling || []).includes(k));
    H.open('rivals', { big: true, skin: 'turn', title: '<small>考え方と、いまの公約</small>各党の政策', html: `<div class="rv">${R.RIVALS.map((r, k) => `<section style="--c:${r.color}"><h3>${r.name}<em>${side(k) ? '与党' : '野党'}</em><span>${s.riv[k].seats}議席</span></h3><p>${GOV.STANCE[k].word}</p><ul>${L[k].map(id => `<li class="${mine.includes(id) ? 'same' : mine.includes(opp(id)) ? 'anti' : ''}">${esc(plank(id).name)}${mine.includes(id) ? '<b>自分と同じ</b>' : mine.includes(opp(id)) ? '<b>自分と反対</b>' : fresh[k].includes(id) ? '<b>新しい公約</b>' : ''}</li>`).join('')}</ul></section>`).join('')}</div><p class="note">ほかの党と同じ公約が多いと、違いが伝わりにくい。公約は総選挙のたびに一部が変わる</p>` });
  }

  // ---- 暦。12か月の帯と、これからの節目 ----
  const CAL = { vote: ['総選挙', '#cf3d27'], upper: ['参院選', '#e0662c'], local: ['地方選', '#0a7a54'], spot: ['注目の選挙', '#8b5bd6'], chief: ['代表選', '#d6437a'], jan: ['基準日', '#2f6bd8'], budget: ['予算', '#a86a00'], june: ['会期末', '#526177'], dec: ['予算案', '#526177'], work: ['大きな事業', '#0a7a54'] };
  const next = s => { const L = R.calendar(s), v = L.find(x => x.key === 'vote'), x = v && v.m - s.m <= 6 ? v : L[0]; return x ? { name: x.key === 'spot' ? (x.name.endsWith('知事選') ? '知事選' : '補欠選') : CAL[x.key]?.[0] || x.name, n: x.m - s.m } : { name: '任期', n: Math.max(0, s.vote - s.m) }; };
  function cal() {
    H.open('cal', { skin: 'turn', dock: innerWidth >= 760, title: () => `<small>総選挙まであと${Math.max(0, G.s.vote - G.s.m)}か月</small>これからの1年`, html() { const s = G.s, L = R.calendar(s), t = m => L.filter(x => x.m === m); return `<div class="cl-tape">${Array.from({ length: 12 }, (_, i) => s.m + 1 + i).map(m => `<div class="${m % 12 ? '' : 'new'}"><i>${t(m).map(x => `<u style="background:${CAL[x.key]?.[1]}"></u>`).join('')}</i><span>${m % 12 + 1}</span></div>`).join('')}</div><ul class="cl-list">${L.map(x => `<li style="--c:${CAL[x.key]?.[1]}"><b>${x.m % 12 + 1}月<small>あと${x.m - s.m}か月</small></b><div><strong>${esc(x.name)}</strong><span>${esc(x.note)}</span></div></li>`).join('')}</ul><div class="keys"><button class="key plain" data-act="voice"><b>遊んだ感想を送る</b></button></div>`; }, on() {} });
  }
  const ripe = e => { if (e.type !== 'bet') return; const b = R.BETS[e.id]; H.later(() => done({ name: e.name, p: e.p, good: b.good, fx: [], miss: [] }, { ok: e.ok }, { title: '大きな計画' })); };

  // back: 閉じた後に戻る画面
  function open(back) {
    ids = [...(G.s.planks || [])]; tip = ''; H.open('planks', { big: true, skin: 'planks', title: G.s.gov ? '政権公約をまとめる' : '公約をまとめる', html: shell(), close() { root = null; if (drag?.g) drag.g.remove(); drag = null; clearTimeout(tipT); if (back) setTimeout(back, 0); },
      on(act, v, el) { if (act === 'part') part(v, el || root.querySelector(`[data-v=${v}]`)); if (act === 'survey') { G.act('survey'); H.sound('bell'); all(); } if (act === 'set') { const l = [...ids], r = R.manifesto(G.s, l).rank; if (!G.act('setManifesto', l)) { H.sound('fanfare'); H.close(); H.wire?.(`${G.s.gov ? '政権公約' : '公約'}を発表しました。評価は${r}`, 'good'); } } } });
    root = $('#pan .mk'); all();
  }
  function init(g, w, hud) {
    G = g; H = hud; R = G.R; if (R.ui) R.ui.turn = true; $('#ui').insertAdjacentHTML('beforeend', '<div id="picks" hidden></div><div id="voice" hidden></div>'); w.frame.push(frame); G.on('event', ripe); G.on('event', gust); G.on('event', helped); G.on('event', e => { if (e.type === 'jan') setTimeout(() => january(e), 500); }); G.on('tick', () => { seat(); beat(); speak(); }); G.on('act', after); w.frame.push(pay); G.on('new', () => { room = null; old = owed = null; said = []; st.give = false; st.pick = null; hush(); }); w.frame.push(hear); G.on('new', () => { put0 = null; }); G.on('pace', v => { if (v && G.s?.turn) { put0 = null; } }); document.addEventListener('pointerdown', down); addEventListener('pointermove', move, { passive: false }); addEventListener('pointerup', up); addEventListener('pointercancel', up); document.addEventListener('click', click); G.on('change', () => { if (root && !drag) all(); });
  }
  return { init, art, folks, next1, open, rivals, staff, staffOn, staffHome: home, cal, next, cand, lists, plans, odds, turn: () => { put0 = null; turn(); }, label: () => (G.s.planks ? `いまの評価 ${R.manifesto(G.s).rank}` : 'まだ発表していない') };
})();
