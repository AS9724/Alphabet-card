// ミッションの盤と知らせ。計算は mission.js。hud.js の部品（H）だけを使う
const MISSIONUI = (() => {
  const M = MISSION, COLOR = { gov: '#c2412c', land: '#0b7d59', law: '#6b41b0', ally: '#a35a00', land2: '#2b5fc0' };
  let G, H, sel = null, wait = 0;
  const num = v => (v % 1 ? (Math.floor(v * 10) / 10).toFixed(1) : String(v)), prog = x => (x.goal === 1 ? 'まだ' : `${num(Math.min(x.v, x.goal))}／${x.goal}${x.unit}`);
  const date = m => `${2027 + Math.floor((m - 1) / 12)}年${(m - 1) % 12 + 1}月`;
  function body() {
    const L = M.view(G.s), on = sel || (sel = [...L].sort((a, b) => b.n + (b.next?.rate || 0) - a.n - (a.next?.rate || 0)).find(r => r.next)?.id || L[0].id);
    return `<div class="ms">${L.map(r => `<button class="ms-road ${r.id === on ? 'on' : ''}" style="--c:${COLOR[r.id]}" data-act="road" data-v="${r.id}" aria-expanded="${r.id === on}"><b>${r.name}</b><span class="ms-line" role="img" aria-label="5つのうち${r.n}つ達成">${r.steps.map(x => `<i class="${x.done ? '' : 'no'}"><u style="width:${x.done ? 100 : x.rate * 100}%"></u></i>`).join('')}</span>${r.id === on ? '' : `<span>${r.next ? `${r.next.name}<em>${prog(r.next)}</em>` : `すべて達成<em>${r.title}</em>`}</span>`}</button>${r.id === on ? `<ul class="ms-steps" style="--c:${COLOR[r.id]}">${r.steps.map(x => `<li class="${x.done ? 'ok' : ''}"><span>${x.name}</span><em>${x.done ? (x.at > 1 ? date(x.at) : '達成') : prog(x)}</em>${x === r.next ? `<small>${x.way}</small>` : ''}</li>`).join('')}</ul>` : ''}`).join('')}</div>`;
  }
  function open() { if (!G.s || G.s.over || G.night) return; M.check(G.s); H.open('mission', { big: true, skin: 'hq', title: 'ミッション', html: body, on(act, v) { if (act === 'road') { sel = v; H.sound('tap'); H.refresh(); } } }); }
  function run() { wait = 0; const s = G.s; if (!s || s.over || G.night || s.called) return; const l = M.check(s); if (!l.length) return; for (const x of l) { H.note(`ミッション達成　${x.name}`, 'good', open); if (x.end) { H.wire(`「${x.road.title}」になりました`, 'big', open); H.sound('grand'); } } sel = l[l.length - 1].road.id; G.changed(); }
  // ---- 県の取り組み。県の盤の「地方議会」に出す。出せない県では null（hud.js がふだんの説明を出す） ----
  const pc = v => `${Math.round(v * 100)}%`, esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  function pilot(a, on) {
    const v = PILOT.view(G.s, a), s = G.s; if (!v.can && !v.run && !v.done.length) return null; const top = `<div class="pl-top"><span>知事<b>${v.head ? `推した${v.head.who ? `${esc(v.head.who)}さん` : '人'}` : 'ほかの陣営'}</b></span><span>地方議員<b>${Math.floor(s.p[a].me.loc)}人</b></span></div>${v.done.length ? `<p class="pl-done">成功した取り組み　<b>${v.done.map(esc).join('、')}</b></p>` : ''}`;
    if (v.run) return `${top}<div class="pl-run"><b>${esc(v.run.name)}</b><span>県議会で話し合い、試している。あと${v.run.left}か月　見込み ${pc(v.run.p)}</span></div>`; if (!v.can) return top;
    const x = v.list.find(q => q.id === on); return `${top}<p class="pl-h">国より先に、この県で試す<small>同時に${PILOT.MAX}県まで・あと${v.left}</small></p><div class="pl-list">${v.list.map(q => `<button data-act="plan" data-v="${q.id}" aria-pressed="${q.id === on}"><b>${esc(q.name)}</b><small>見込み ${pc(q.p)}${q.vow ? '　<i>公約に合う</i>' : ''}</small></button>`).join('')}</div>${x ? `<p class="pl-say"><span class="ok">＋ 県の支持が上がる。広がると、国の「${esc(x.law)}」への賛成も増える</span><span class="ng">− ${esc(x.con)}</span></p>` : ''}<button class="key main huge" data-act="pilot" ${!x || x.why ? 'disabled' : ''}><b>${x ? 'この県で始める' : '1つ選ぶ'}</b><small>${x?.why || `${H.yen(v.cost)}　結果は1年後`}</small></button>`;
  }
  function told(e) { if (e.type === 'pilot') { const n = R().PREFS[e.a].name; H.note(e.ok ? `${n}の「${e.name}」が成功しました` : `${n}の「${e.name}」は、県議会でまとまりませんでした`, e.ok ? 'good' : 'bad'); if (e.ok) G.changed(); } if (e.type === 'pilotSpread' && e.n % 3 === 0) H.note(`「${e.name}」が${e.n}県に広がりました`, 'good'); if (e.type === 'pilotWide') { H.wire(`「${e.name}」が10県に広がり、国でも「${e.law}」を求める声が増えています`, 'big'); H.sound('fanfare'); } }
  const R = () => G.R;
  function init(g, w, hud) {
    G = g; H = hud; G.on('event', e => { M.event(G.s, e); told(e); }); G.on('new', () => { sel = null; if (G.s && !G.s.miss) M.check(G.s); });
    G.on('change', () => { if (!wait && !G.night) wait = setTimeout(run, 700); });
  }
  const done = () => M.view(G.s).reduce((n, r) => n + r.n, 0); // 達成した数（秘書の画面に出す）
  return { init, open, pilot, done };
})();
