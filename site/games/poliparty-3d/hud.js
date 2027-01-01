// ゲームの操作画面。計算は core.js、つなぎは main.js。ここは「見せる・押す・返す」だけ
const HUD = (() => {
  const $ = id => document.getElementById(id), clamp = (v, a, b) => Math.max(a, Math.min(b, v)), now = () => performance.now();
  const esc = t => String(t).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches, small = () => innerWidth < 760;
  let G, W, R, pan = null, title = null, night = null, topH = 0;
  const API = { handler: {}, advice: null };
  // ---- 数字の書き方 ----
  const yen = n => { const m = n < 0 ? '−' : ''; n = Math.abs(Math.round(n)); if (n >= 1e8) return `${m}${(n / 1e8).toFixed(1)}兆円`; if (n >= 1e4) return `${m}${n >= 1e5 ? Math.round(n / 1e4).toLocaleString() : (n / 1e4).toFixed(1)}億円`; return `${m}${n.toLocaleString()}万円`; };
  const plus = n => (Math.round(n) < 0 ? '' : '+') + yen(n), pct = n => `${Math.round(n * 100)}%`;
  // 回る数字。右端からそろえるので、けたが増えても動きが続く
  const reel = (text, cls = '') => `<span class="reel ${cls}" role="img" aria-label="${esc(text)}">${[...String(text)].reverse().map(c => /\d/.test(c) ? `<i class="d" style="--d:${c}"><b>0\n1\n2\n3\n4\n5\n6\n7\n8\n9</b></i>` : `<i class="${/[^\d.,+−%]/.test(c) ? 'u' : 'p'}">${c}</i>`).join('')}</span>`;
  // 描き直し。同じ形の要素は残して中身だけ変えるので、針や目盛りが動いて見え、つまみも途中で離れない
  const tpl = document.createElement('template');
  function sync(a, b) {
    const A = [...a.childNodes], B = [...b.childNodes];
    B.forEach((n, i) => { const o = A[i]; if (!o) return a.append(n); if (o.nodeName !== n.nodeName || o.dataset?.k !== n.dataset?.k) return o.replaceWith(n); if (n.nodeType !== 1) { if (o.data !== n.data) o.data = n.data; return; }
      for (const q of [...o.attributes]) if (!n.hasAttribute(q.name)) o.removeAttribute(q.name); for (const q of n.attributes) if (o.getAttribute(q.name) !== q.value) o.setAttribute(q.name, q.value);
      if (o.nodeName === 'INPUT') { if (o.type === 'range' && o.value !== n.getAttribute('value')) o.value = n.getAttribute('value'); } else sync(o, n); });
    for (let i = B.length; i < A.length; i++) A[i].remove();
  }
  const draw = (el, html) => { tpl.innerHTML = html; sync(el, tpl.content); };

  // ---- 音。最初に触ってから鳴らす ----
  let ac = null, out = null, hiss = null, mute = !BGM.vol.s;
  const tone = (f, at, len, vol, type = 'sine', to = 0) => { const t = ac.currentTime + at, o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0002, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02); };
  const knock = (at, vol, freq, len = 0.07) => { const t = ac.currentTime + at, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = hiss; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = 1.5; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0003, t + len); n.connect(f).connect(g).connect(out); n.start(t); n.stop(t + len); };
  const S = {
    tap() { knock(0, 0.5, 1500, 0.04); tone(420, 0, 0.07, 0.12, 'triangle', 260); },
    build() { [0, 0.16].forEach(t => { knock(t, 0.45, 1300, 0.05); tone(180, t, 0.09, 0.12, 'triangle', 120); }); },
    coin() { tone(1175, 0, 0.35, 0.035); tone(1568, 0.06, 0.45, 0.025); },
    clink() { tone(1300, 0, 0.09, 0.012, 'triangle'); },
    bad() { tone(196, 0, 0.7, 0.1, 'triangle', 185); tone(147, 0.12, 0.9, 0.08, 'triangle'); },
    count() { knock(0, 0.35, 900, 0.09); tone(330, 0, 0.09, 0.08, 'triangle'); },
    roll() { for (let i = 0; i < 9; i++) knock(i * 0.065, 0.1 + i * 0.02, 320, 0.07); },
    bell() { for (const t of [0, 0.45]) [880, 1320, 2217].forEach((f, i) => tone(f, t, 1.7, 0.09 / (i + 1))); },
    // ここから下は、達成の音。「ドパ選挙」の音をもとに、小さい順に combo → good → fanfare → kyuin → grand
    combo(n = 0) { const f = 440 * 2 ** ([0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26][Math.max(0, Math.min(11, n))] / 12); tone(f, 0, 0.13, 0.11, 'square'); tone(f * 1.5, 0.02, 0.16, 0.16, 'triangle'); },
    good() { [659, 988].forEach((f, i) => { tone(f, i * 0.07, 0.2, 0.09, 'square'); tone(f, i * 0.07, 0.35, 0.09, 'triangle'); }); },
    fanfare() { [523, 659, 784, 1047, 1319].forEach((f, i) => { tone(f, i * 0.055, i === 4 ? 0.55 : 0.15, 0.13, 'square'); tone(f / 2, i * 0.055, i === 4 ? 0.7 : 0.15, 0.13, 'triangle'); }); },
    kyuin() { tone(500, 0, 0.32, 0.13, 'sawtooth', 3200); tone(1200, 0.3, 0.5, 0.22, 'sine', 3600); tone(2400, 0.34, 0.5, 0.06, 'square'); [1047, 1319, 1568].forEach((f, i) => tone(f, 0.42 + i * 0.05, 0.7, 0.08, 'triangle')); },
    grand() { S.don(); [523, 523, 523, 698, 880, 784, 880, 1047].forEach((f, i) => { const at = [0, 0.12, 0.24, 0.36, 0.52, 0.68, 0.8, 0.92][i] + 0.1, l = i === 7 ? 1.1 : 0.16; tone(f, at, l, 0.13, 'square'); tone(f * 0.75, at, l, 0.09, 'triangle'); tone(f / 2, at, l, 0.13, 'triangle'); }); },
    don() { tone(150, 0, 0.35, 0.42, 'sine', 42); tone(90, 0, 0.2, 0.25, 'triangle', 40); },
  };
  // 大きな達成の音が鳴っている間は、それより小さい音を重ねない
  const BIG = { good: 1, coin: 1, bell: 1, build: 1, fanfare: 2, kyuin: 3, grand: 4 }, LONG = { fanfare: 0.5, kyuin: 0.9, grand: 1.8 }; let loud = 0, until = 0;
  API.sound = (name, n) => { if (!ac || mute || !S[name]) return; const b = BIG[name] || 0; if (b && ac.currentTime < until && b < loud) return; if (LONG[name]) { loud = b; until = ac.currentTime + LONG[name]; BGM.duck(LONG[name]); } try { S[name](n); } catch {} };
  API.volume = () => { mute = !BGM.vol.s; if (out) out.gain.value = 0.5 * BGM.gain(BGM.vol.s); };
  function wake() { if (!ac) try { ac = new (window.AudioContext || window.webkitAudioContext)(); out = ac.createGain(); API.volume(); out.connect(ac.destination); hiss = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); const d = hiss.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; BGM.start(ac); } catch { ac = null; } if (ac?.state === 'suspended') ac.resume(); }

  // ---- 絵。面だけの小さな印 ----
  const I = (d, cls = '') => `<svg class="ic ${cls}" viewBox="0 0 40 40" aria-hidden="true">${d}</svg>`;
  const IC = {
    bank: I('<path d="M20 4 36 13v3H4v-3zM7 18h5v13H7zM17.500 18h5v13h-5zM28 18h5v13h-5zM4 33h32v4H4z"/>'), hq: I('<path d="M6 16h28v21H23v-9h-6v9H6zM18 3h2v12h-2zM20 3l13 4-13 5z"/>'), studio: I('<path d="M4 9h23v22H4zM29 17l8-6v18l-8-6z"/><circle cx="15.500" cy="20" r="6" fill="#fff" opacity=".6"/>'), guild: I('<path d="M4 14 20 5l16 9v3H4z"/><circle cx="11" cy="23" r="4"/><circle cx="29" cy="23" r="4"/><circle cx="20" cy="22" r="4.500"/><path d="M4 37c0-7 3-9 7-9s4 1 4 1-2 3-2 8zM36 37c0-7-3-9-7-9s-4 1-4 1 2 3 2 8zM14 37c0-7 2-10 6-10s6 3 6 10z"/>'), institute: I('<path d="M6 5h20l8 8v23H6z" opacity=".45"/><path d="M11 17h18v3H11zM11 23h18v3H11zM11 29h11v3H11zM26 5v8h8z"/>'), dials: I('<path d="M8 4h3v32H8zM18.500 4h3v32h-3zM29 4h3v32h-3z" opacity=".45"/><path d="M4 23h11v6H4zM14.500 10h11v6h-11zM25 18h11v6H25z"/>'), coin: I('<circle cx="20" cy="20" r="16"/><path d="M14 11h3l3 6 3-6h3l-4 8h3v2h-4v2h4v2h-4v5h-2v-5h-4v-2h4v-2h-4v-2h3z" fill="#fff" opacity=".8"/>'), swap: I('<path d="M4 12h22V6l10 9-10 9v-6H4zM36 30H16v5L6 28l10-7v5h20z"/>'),
    diet: I('<path d="M17 4h6l3 9h-12zM12 14h16v6H12zM3 21h34v4H3zM5 26h4v9H5zM13 26h4v9h-4zM23 26h4v9h-4zM31 26h4v9h-4zM3 35h34v3H3z"/>'), cabinet: I('<path d="M4 14h32v4H4zM6 19h28v14H6zM3 34h34v4H3z"/><path d="M10 22h5v11h-5zM18 22h5v11h-5zM26 22h5v11h-5z" fill="#fff" opacity=".6"/>'),
    japan: I('<path d="M27 3l8 3-2 6-7 1-3-4zM24 14l4 1 1 9-3 5-7 2-7 3-2-3 6-4 5-3zM13 34l5-1-1 4-4 1zM5 32l5 1-1 6-4-1z"/>'), house: I('<path d="M20 5 37 19h-4v17H7V19H3z"/><path d="M16 24h8v12h-8z" fill="#fff" opacity=".75"/>'),
    peg: I('<circle cx="20" cy="11" r="7.500"/><path d="M11 37c0-12 3-18 9-18s9 6 9 18z"/>'), horn: I('<path d="M5 15h8L31 5v30L13 25H5zM33 15c4 1 4 9 0 10zM9 26h6l2 10h-5z"/>'), flag: I('<path d="M8 3h4v35H8zM12 5h22v20H12z"/>'), book: I('<path d="M4 7c6-3 11-2 15 1v27c-4-3-9-4-15-1zM21 8c4-3 9-4 15-1v27c-6-3-11-2-15 1z"/>'), box: I('<path d="M4 16h32v21H4zM13 10h14v3H13z"/><path d="M12 3h16v11H12z" opacity=".55"/>'), join: I('<path d="M3 13h13v14H3zM24 13h13v14H24zM14 18h12v4H14z"/>'), tear: I('<path d="M8 4h24v32H8z" opacity=".35"/><path d="M12 9h16v3H12zM12 15h16v3H12zM12 21h9v3h-9z"/><circle cx="28" cy="29" r="6"/>'),
    grow: I('<path d="M4 33h32v4H4zM5 23h7v8H5zM16 16h7v15h-7zM27 8h7v23h-7z"/>'), care: I('<path d="M20 35C6 25 3 19 3 13 3 4 15 2 20 11 25 2 37 4 37 13c0 6-3 12-17 22z"/>'), peace: I('<path d="M3 9h22v15H13l-7 6v-6H3zM28 14h9v15h-3v6l-7-6H16v-3h12z"/>'),
    tax: I('<path d="M7 31 31 7l3 3L10 34z"/><circle cx="11" cy="11" r="6"/><circle cx="29" cy="29" r="6"/>'), edu: I('<path d="M20 6 39 15 20 24 1 15z"/><path d="M9 21v8c5 6 17 6 22 0v-8l-11 5zM34 17h3v13h-3z"/>'), def: I('<path d="M20 3 35 9v10c0 9-6 15-15 18C11 34 5 28 5 19V9z"/><path d="M20 8v24c-6-3-10-7-10-13v-7z" fill="#fff" opacity=".4"/>'), new: I('<path d="M14 9a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12zM26 9a11 11 0 1 0 0 22 11 11 0 0 0 0-22zm0 5a6 6 0 1 1 0 12 6 6 0 0 1 0-12z" fill-rule="evenodd"/>'), old: I('<circle cx="12" cy="9" r="5.500"/><circle cx="28" cy="9" r="5.500"/><circle cx="20" cy="22" r="4"/><path d="M3 36c0-13 2-19 9-19 4 0 5 2 5 2-3 3-3 7-1 9-2 2-2 4-2 8zM37 36c0-13-2-19-9-19-4 0-5 2-5 2 3 3 3 7 1 9 2 2 2 4 2 8zM16 36c0-6 1-8 4-8s4 2 4 8z"/>'), cut: I('<path d="M4 33h32v4H4zM5 8h7v22H5zM16 14h7v16h-7zM27 21h7v9h-7z"/>'),
    warn: I('<path d="M20 3 39 36H1z"/><path d="M18 14h4v11h-4zM18 28h4v4h-4z" fill="#fff"/>'), globe: I('<circle cx="20" cy="20" r="17" opacity=".45"/><path d="M18.500 3h3v34h-3zM3 18.500h34v3H3z"/><path d="M20 3c-13 8-13 26 0 34 13-8 13-26 0-34zm0 4c8 7 8 19 0 26-8-7-8-19 0-26z" fill-rule="evenodd"/>'),
    snd: I('<path d="M5 15h7l11-9v28l-11-9H5zM27 13c5 4 5 10 0 14z"/>'), off: I('<path d="M5 15h7l11-9v28l-11-9H5zM26 15l2-2 10 10-2 2zM36 13l2 2-10 10-2-2z"/>'), stop: I('<path d="M11 8h6v24h-6zM23 8h6v24h-6z"/>'), play: I('<path d="M12 6 32 20 12 34z"/>'), fast: I('<path d="M5 7 20 20 5 33zM20 7 35 20 20 33z"/>'), skip: I('<path d="M7 6 26 20 7 34zM28 6h5v28h-5z"/>'),
  };
  // 選択肢の効き目。動く物だけを、大きさが分かる形で並べる。動かない物は書かない。画面どうしで同じ形を使う
  const sg = n => (n > 0 ? '+' : '−') + Math.abs(n), chip = (t, good) => `<span class="${good ? 'up' : 'dn'}">${t}</span>`;
  API.fx = o => { const L = [], tr = o.triad || {}, up = Math.round(o.up || 0), c = o.pay || 0, money = n => (n >= 0.1 ? `${Math.round(n * 10) / 10}兆円` : `${Math.round(n * 100) * 100}億円`); if (up) L.push(chip(`内閣の支持 ${sg(up)}`, up > 0)); if (tr.grow && tr.grow !== 'mid') L.push(chip(tr.grow === 'up' ? '経済成長 ↑' : '経済成長 ↓', tr.grow === 'up')); if (o.rel) L.push(chip(`関係 ${sg(Math.round(o.rel))}`, o.rel > 0)); if (o.tense) L.push(chip(`緊張 ${sg(Math.round(o.tense))}`, o.tense < 0)); if (tr.uni && tr.uni !== 'mid') L.push(chip(`党のまとまり ${tr.uni === 'up' ? '↑' : '↓'}`, tr.uni === 'up')); if (tr.tru && tr.tru !== 'mid') L.push(chip(`党への信頼 ${tr.tru === 'up' ? '↑' : '↓'}`, tr.tru === 'up')); if (Math.abs(c) >= 0.005) L.push(chip(c > 0 ? `${o.unit || '費用'} ${money(c)}` : `${o.save || '年'}${money(-c)}の節約`, c < 0)); return `<span class="f3-tri">${L.join('') || '<span>数字はほぼ動かない</span>'}</span>`; };
  API.fit = (hint, ok, no = '合わない') => (hint ? `<span class="f3-fit"><em class="${ok ? 'on' : ''}">${ok ? '合う' : no}</em><span>${esc(hint)}</span></span>` : '');
  API.who = (good, bad) => `<span class="f3-who"><i>＋ ${esc(good)}</i><i class="ng">− ${esc(bad)}</i></span>`;
  // ---- 条件つき灰色ボタンの進捗と上げ方 ----
  function condInfo(why, cost = 0) {
    const s = G.s; if (!s || !why) return { nowText: '', ratio: null, how: '' };
    const t = String(why), bar = (now, goal, unit, how) => ({ nowText: `${now}${unit}`, ratio: goal > 0 ? clamp(now / goal, 0, 1) : null, how });
    let m;
    if ((m = t.match(/党への期待が(\d+)/))) return bar(Math.round(s.hope), +m[1], '', '発信・政策への信頼・党員を増やすと上がる');
    if ((m = t.match(/議席が(\d+)/)) && !t.includes('支部')) return bar(s.seats, +m[1], '議席', '総選挙や入党の働きかけで衆議院の議席を増やす');
    if ((m = t.match(/人目の枠は、支部(\d+)か所か国会議員(\d+)人/))) { const x = R.staffNext(s); return { nowText: `支部${x.off}か所・議員${x.mps}人`, ratio: clamp(Math.max(x.off / +m[1], x.mps / +m[2]), 0, 1), how: '県を押して支部を増やすか、衆院選・参院選・入党の働きかけで議員を増やす' }; }
    if ((m = t.match(/支部が(\d+)か所/))) return bar(R.offices(s), +m[1], 'か所', '県を押して「支部を置く」で増やす');
    if (t.includes('支部が増えると')) return bar(R.offices(s), 4, 'か所', '県を押して「支部を置く」で増やす');
    if ((m = t.match(/議員が50人/))) return bar(s.seats, 50, '人', '総選挙や入党の働きかけで衆議院の議席を増やす');
    if ((m = t.match(/国会議員が(\d+)人/))) return bar(s.seats + upMe(), +m[1], '人', '衆院選・参院選・入党の働きかけで増やす');
    if (t.includes('国会議員がいると')) return bar(s.seats + upMe(), 1, '人', '総選挙・参院選・入党の働きかけで1議席を得る');
    if (t.includes('党内がまとまるのを待つ')) return bar(Math.round(s.unity), 45, '', '協定や合流を控え、時間を進めると少しずつ戻る');
    if (t.includes('団体に力を入れると')) return bar(s.eff.group, 1, '', '党本部の「力の配分」で団体の段階を1以上にする');
    if (t.includes('幹事長')) return bar(Object.keys(s.staff || {}).length, 1, '役', '党本部の「執行部」で該当する役を選ぶ');
    if (/支部長になる人がいない|候補者.*がいない/.test(t)) return bar(Math.floor(s.people), 1, '人', '政策研究所の「候補者の公募」で増やすか、月を進める');
    if (t.includes('資金が足りない')) return cost > 0 ? { nowText: yen(s.cash), ratio: clamp(s.cash / cost, 0, 1), how: '寄付・パーティー・銀行融資などで資金を増やす' } : { nowText: yen(s.cash), ratio: null, how: '寄付・パーティー・銀行融資などで資金を増やす' };
    if ((m = t.match(/重点の県は(\d+)まで/))) return bar(R.focused(s), +m[1], '県', 'ほかの重点県を外すか、衆議院の議席を25ごとに増やす');
    if (t.includes('与党が過半数')) return { nowText: `与党${R.side(s)}人`, ratio: clamp(233 / Math.max(1, R.side(s)), 0, 1), how: '「連立の一党と政策協議」で過半数を割らせる' };
    if (t.includes('返せる自前のお金がない')) return { nowText: yen(R.ownCash(s)), ratio: clamp(R.ownCash(s) / Math.max(100, s.debt), 0, 1), how: '交付金以外（党費・寄付・パーティー）で資金を増やす' };
    if (t.includes('上限まで借りている')) return { nowText: `${yen(s.debt)}／${yen(R.limit(s))}`, ratio: 1, how: '議席や交付金を増やすか、返済して枠を空ける' };
    if (t.includes('借りている人が3人いる')) return bar(s.lend.length, 3, '人', '返済期限が来るまで待つ');
    if (t.includes('同じ国会では出し直せない')) return { nowText: '提出ずみ', ratio: null, how: '次の国会（1月または7月）まで待つ' };
    if (/あと\d+か月|\d+か月後/.test(t)) return { nowText: '待ち', ratio: null, how: '時間を進めて該当の月まで待つ' };
    return { nowText: '', ratio: null, how: '条件を満たすと選べるようになる' };
  }
  const showCond = el => {
    const why = el.dataset.cond, cost = +el.dataset.cost || 0;
    const info = condInfo(why, cost);
    API.why(el, '条件と上げ方', [{ label: why, v: info.nowText ? `いま ${info.nowText}` : '' }, { label: `上げ方：${info.how}`, v: '' }], null);
  };
  // ---- 部品 ----
  const key = (act, v, main, sub = '', o = {}) => {
    if (typeof o.off === 'string' && o.off) {
      const info = condInfo(o.off, o.cost || 0);
      const nowPart = info.nowText && !String(sub).includes('いま') ? `（いま${info.nowText}）` : '';
      const barRatio = o.off.includes('資金が足りない') && o.cost > 0 ? clamp(G.s.cash / o.cost, 0, 1) : info.ratio;
      const barHtml = barRatio !== null ? `<span class="cond-bar"><i style="width:${Math.round(clamp(barRatio, 0, 1) * 100)}%"></i></span>` : '';
      return `<button class="key ${o.cls || ''} locked" data-act="${act}" data-v="${v}" data-cond="${esc(o.off)}" data-cost="${o.cost || 0}" aria-disabled="true"><b>${main}</b><small>${sub}${nowPart}</small>${barHtml}</button>`;
    }
    return `<button class="key ${o.cls || ''}" data-act="${act}" data-v="${v}" ${o.off ? 'disabled' : ''}><b>${main}</b>${sub ? `<small>${sub}</small>` : ''}</button>`;
  };
  const slide = (act, v, min, max, step, label, cls = '') => `<div class="slide ${cls}" style="--p:${(v - min) / Math.max(1, max - min)};--n:${max - min}"><input type="range" data-act="${act}" min="${min}" max="${max}" step="${step}" value="${v}" aria-label="${label}"></div>`;
  const polar = (r, a) => `${(60 - r * Math.cos(a * Math.PI)).toFixed(1)} ${(58 - r * Math.sin(a * Math.PI)).toFixed(1)}`, arc = (a, b, c) => `<path d="M${polar(46, a)}A46 46 0 0 1 ${polar(46, b)}" stroke="${c}"/>`;
  // 針の計器。zones=[ここまで, 色]
  const dial = (v, zones, text, cap) => `<div class="dial"><svg viewBox="0 0 120 66" aria-hidden="true"><g fill="none" stroke-width="13">${zones.map(([to, c], i) => arc(i ? zones[i - 1][0] : 0, to, c)).join('')}</g>${zones.slice(0, -1).map(([to]) => `<path d="M${polar(38, to)}L${polar(55, to)}" stroke="#ffffff" stroke-width="2"/>`).join('')}<path class="needle" d="M57 58 60 14 63 58z" style="transform:rotate(${(clamp(v, 0, 1) - 0.5) * 180}deg)"/><circle cx="60" cy="58" r="6"/></svg><b>${text}</b><span>${cap}</span></div>`;
  const desk = (all, on, hall) => { const list = hall ? all.filter(([k]) => !OPENING.on(G.s) || (k !== 'book' && OPENING.can(G.s, hall, k))) : all; return hall && list.length < 2 ? '' : `<div class="desk">${list.map(([k, ic, t]) => `<button data-act="desk" data-v="${k}" class="${k === on ? 'on' : ''}" aria-pressed="${k === on}">${IC[ic]}<span>${t}</span></button>`).join('')}</div>`; }; // hall を渡すと、まだ教えていない札を出さない
  const seatPos = (() => { const p = []; let left = 465; for (let r = 0; r < 10; r++) { const rad = 58 + r * 9, n = r === 9 ? left : Math.round(465 * rad / 985); left -= n; for (let i = 0; i < n; i++) { const a = i / (n - 1); p.push([a, 150 - rad * Math.cos(a * Math.PI), 148 - rad * Math.sin(a * Math.PI)]); } } return p.sort((a, b) => a[0] - b[0]); })();
  // 自分、連立の相手、ほかの党。帯も議場もこの順に並べる
  const partner = () => (G.s.partner || []).filter(k => G.s.riv?.[k]), alliance = () => partner().reduce((t, k) => t + (G.s.riv[k].seats || 0), 0);
  const parties = () => { const p = partner(), one = k => [G.s.riv?.[k]?.seats || 0, R.RIVALS[k].color, k]; return { me: G.s.seats, ally: p.map(one), foe: R.RIVALS.map((_, k) => k).filter(k => !p.includes(k)).map(one) }; };
  // 議場。左から自分の席。中央の線をこえると過半数
  function hemi(ghost = 0) { const p = parties(); let i = 0, h = ''; const dots = (n, c, w = 6.4) => { let d = ''; const e = Math.min(465, i + n); for (; i < e; i++) d += `M${seatPos[i][1].toFixed(1)} ${seatPos[i][2].toFixed(1)}h0`; h += `<path d="${d || 'M0 0'}" stroke="${c}" stroke-width="${d ? w : 0}"/>`; };
    dots(p.me, '#12a57a'); for (const [n, c] of p.ally) dots(n, c); const foe = p.foe.reduce((t, x) => t + x[0], 0), rest = 465 - i - foe, g = clamp(ghost - p.me, 0, p.ally.length ? 0 : rest); dots(g, '#a6e0cb', 5.6); dots(Math.max(0, rest - g), '#d3dbe5', 5); for (const [n, c] of p.foe) dots(n, c);
    return `<svg class="hemi" viewBox="0 0 300 156" role="img" aria-label="自分${p.me}議席"><g fill="none" stroke-linecap="round">${h}</g><path d="M150 2v94" stroke="#d9414e" stroke-width="2.500" stroke-dasharray="5 3"/></svg>`; }

  // ---- 見通し。選ぶ前に「このまま」と「実行した時」を並べる。計算は R.forecast（運と他党の動きは入らない） ----
  const grey = '#94a3b8', line2 = '#12a57a', brown = '#f0a01e', brick = '#d9414e', FAR = 42, copy = () => JSON.parse(JSON.stringify(G.s));
  const seen = new Map(), fc = (o = {}, months = FAR) => { const k = JSON.stringify([o, months]); if (!seen.has(k)) seen.set(k, R.forecast(G.s, { ...o, months })); return seen.get(k); }; // 状態が変わったら空にする
  function future(o, nb = '実行した場合', na = 'このまま') {
    const f = fc(o), A = fc().cash, B = f.cash, hi = Math.max(...A, ...B, 0), lo = Math.min(...A, ...B, 0), X = n => 4 + n * 312 / FAR, Y = v => 84 - (v - lo) / Math.max(1, hi - lo) * 72, path = l => l.map((v, n) => `${n ? 'L' : 'M'}${X(n).toFixed(1)} ${Y(v).toFixed(1)}`).join(''), same = A.every((v, n) => Math.abs(v - B[n]) < 1), meet = same ? 0 : catchUp(o), low = Math.min(...B), at = B.indexOf(low);
    return `<figure class="future"><figcaption><span>資金の見通し</span>${same ? '' : `<i style="--c:${grey}">${na}</i><i style="--c:${line2}">${nb}</i>`}</figcaption><svg viewBox="0 0 320 104" role="img" aria-label="${na}だと3年半後${yen(A[FAR])}、${nb}は${yen(B[FAR])}"><path d="M${X(12)} 8V84M${X(24)} 8V84M${X(36)} 8V84" class="tick"/>${lo < 0 ? `<path d="M4 ${Y(0)}H316V88H4z" fill="${brick}" opacity=".13"/>` : ''}<path d="M4 ${Y(0)}H316" class="zero"/>${f.vote ? `<path d="M${X(f.vote)} 14V84" stroke="${brown}" stroke-dasharray="2 3"/><text x="${clamp(X(f.vote), 24, 296)}" y="11" text-anchor="middle">総選挙</text>` : ''}<path d="${path(A)}" stroke="${grey}" stroke-width="2" stroke-dasharray="4 4" fill="none"/>${same ? '' : `<path d="${path(B)}" stroke="${line2}" stroke-width="3" fill="none"/>`}${at ? `<circle cx="${X(at)}" cy="${Y(low)}" r="4" fill="${low < 0 ? brick : brown}"/>` : ''}${meet ? `<circle cx="${X(meet)}" cy="${Y(B[meet])}" r="5" fill="#ffffff" stroke="${line2}" stroke-width="2.500"/>` : ''}<text x="4" y="101">いま</text><text x="${X(12)}" y="101" text-anchor="middle">1年後</text><text x="${X(24)}" y="101" text-anchor="middle">2年後</text><text x="${X(36)}" y="101" text-anchor="middle">3年後</text></svg></figure>`;
  }
  // 使ったお金が戻る月。3年で戻らなければ 0
  function catchUp(o) { const A = fc().cash, B = fc(o).cash; return Math.max(0, B.findIndex((c, n) => n > 1 && c >= A[n] && B[1] < A[1])); }
  // 先の手元。いちばん少ない月と、議席が増えない選挙のあとも見る
  function look(o = {}) { const f = fc(o), c = f.cash, dry = c.findIndex(x => x < 0); return { m3: c[3], m6: c[6], low: f.low.cash, at: f.low.month, dry, vote: f.vote, flat: f.vote ? f.flat.cash[Math.min(FAR, f.vote + 6)] : f.flat.end }; }
  // 専門の言葉。押すと1行の説明が出る
  const WORDS = { 交付金: '議席と得票に応じて国が党に出すお金', 一体感: '党がまとまっている度合い。低いと離党が出る', 比例の票: '党の名前で入る票', 比例の得票率: '党の名前で入った票の割合', 小選挙区: '1つの区で1人だけが当選する選挙', 寄付疲れ: '続けて頼むほど寄付が減る度合い', 政策への信頼: '政策で選ぶ人からの信用', 代表の自由: '党首が自分の考えで決められる幅', 勢い: '話題になっている度合い。ゆっくり戻る', 候補者になれる人: '選挙に出る準備ができた人', 党内の支持: '党内で代表を支える人の割合', 変化: 'この選択で動く数字の見込み' };
  const wordDetail = w => { const s = G.s; if (!s) return null; return { 党内の支持: [{ label: '意味', v: '党内で代表を支える人の割合' }, { label: 'いまの値', v: `${Math.round(s.backing)}` }, { label: 'これで変わるもの', v: '代表選で続けられる見込み' }], 勢い: [{ label: '意味', v: '話題になっている度合い（ゆっくり戻る）' }, { label: 'いまの値', v: `${s.hype >= 0 ? '+' : '−'}${Math.round(Math.abs(s.hype * 100))}` }, { label: 'これで変わるもの', v: '党の支持と党員の増え方' }], 一体感: [{ label: '意味', v: '党がまとまっている度合い' }, { label: 'いまの値', v: `${Math.round(s.unity)}` }, { label: 'これで変わるもの', v: '低いと離党が出て、党内の支持も下がる' }], 変化: [{ label: '意味', v: 'この選択で動く数字の見込み' }, { label: 'いまの値', v: '選択肢ごとに変わる' }, { label: 'これで変わるもの', v: '支持・資金・議員数・党内のまとまり' }] }[w] || null; };
  const ask = k => { const w = !k.includes('<') && Object.keys(WORDS).find(x => k.includes(x)); return w ? whyAt(`word,${w}`, k) : k; };
  // 公約をまとめる画面（partyui.js）。読みこまれていなければ出さない
  const PU = () => typeof PARTYUI !== 'undefined', planks = back => PU() && PARTYUI.open(back), planKey = (cls = 'main') => (PU() ? key('planks', 0, G.s?.gov ? '政権公約をまとめる' : '公約をまとめる', PARTYUI.label(), { cls }) : '');
  const facts = list => `<div class="facts3 ${list.length === 4 ? 'four' : ''}">${list.map(([k, v, was, bad]) => `<div class="${bad ? 'bad' : ''}"><span>${ask(k)}</span><b>${v}</b><small>${was || ''}</small></div>`).join('')}</div>`;
  const bigger = (n, d = 1) => (n < 0 ? '−' : '+') + Math.abs(n).toFixed(d), date = m => `${2027 + Math.floor(m / 12)}年${m % 12 + 1}月`, wait12 = () => 12 - G.s.m % 12;
  // 写しの局で実際にやってみて、変わる数を先に見せる。式を画面側に写さない
  function trial(name, ...args) { const z = copy(), w = R[name](z, ...args); return { z, why: typeof w === 'string' ? w : null, cash: z.cash - G.s.cash }; }
  const pref = a => R.PREFS[a], seatsOf = z => R.plan(z, 0, 0).seats, upMe = () => G.s.upper?.me || 0;
  const LAWS = k => (typeof GOV !== 'undefined' && GOV.LAW?.[k]?.name) || { plant: '工場への投資を助ける法律', wage: '最低賃金を上げる法律', rest: '休みを増やす法律', hours: '働く時間をゆるめる法律', move: '地方へ移る人を助ける法律', loose: '規制をゆるめる法律', child: '子育てを支える法律', old70: '70歳からの負担を見直す法律', money: '政治資金を公開する法律', spy: '機密を守る法律' }[k] || k;

  // ---- なぜこの数字か。数字のそばに内訳の札を出す。rows=[{label, v}]、足すと total になる ----
  let slip = null, slipHover = 0; function unwhy() { slip = null; $('why').hidden = true; }
  const signed = n => (n < 0 ? '−' : '+') + Math.abs(n).toLocaleString('ja-JP');
  API.why = (el, title, rows, total, fmt = signed) => {
    if (!el || !rows?.length) return; const d = $('why'), sum = total === null ? '' : typeof total === 'string' ? total : fmt(total); slip = el; d.innerHTML = `<b>${esc(title)}</b>${rows.map(x => `<div class="${x.v < 0 || x.bad ? 'dn' : ''}"><span>${esc(x.label)}</span><i>${typeof x.v === 'string' ? esc(x.v) : fmt(x.v)}</i></div>`).join('')}${total === null ? '' : `<div class="tot"><span>合計</span><i>${esc(sum)}</i></div>`}`;
    d.hidden = false; const q = el.getBoundingClientRect(), w = d.offsetWidth, h = d.offsetHeight, below = q.bottom + 8 + h < innerHeight - 8; d.style.transform = `translate(${Math.round(clamp(q.left + q.width / 2 - w / 2, 8, innerWidth - w - 8))}px,${Math.round(below ? q.bottom + 8 : Math.max(8, q.top - h - 8))}px)`;
  };
  // 端数を大きい行から直し、見えている数を足すと必ず合うようにする
  function fit(rows, u) { const l = rows.map(x => ({ label: x.label, e: x.v * u, v: Math.round(x.v * u) })), goal = Math.round(rows.reduce((n, x) => n + x.v, 0) * u); let d = goal - l.reduce((n, x) => n + x.v, 0); while (d) { const g = Math.sign(d), x = l.reduce((p, q) => ((q.e - q.v) * g > (p.e - p.v) * g ? q : p)); x.v += g; d -= g; } return { rows: l.filter(x => x.v).sort((x, y) => Math.abs(y.v) - Math.abs(x.v)).map(x => ({ label: x.label, v: x.v / u })), total: goal / u }; }
  const point = n => signed(n) + '%', WHY = { profit: ['毎月の収支', 1, n => plus(n)], seats: ['いま選挙なら', 1, n => signed(n) + '議席'], share: ['党の支持', 10, point], hope: ['党への期待', 1, signed], backing: ['党内の支持', 1, signed], people: ['毎月ふえる候補者', 10, n => signed(n) + '人'], hands: ['運営できる支部の数', 1, n => signed(n)], limit: ['銀行の融資の上限', 1, n => plus(n)], grant: ['1年の交付金', 1, n => plus(n)], unit: ['育った支部1つの毎月の収支', 1, n => plus(n)] };
  let ahead = {}; function reason(el) { const [key, a] = el.dataset.why.split(','); if (key === 'word') { API.why(el, a, wordDetail(a) || [{ label: WORDS[a], v: '' }], null); return; } if (key === 'rift') { const r = R.riftView(G.s); return API.why(el, '党内の亀裂', [...r.parts.map(x => ({ label: x.label, v: `${x.v > 0 ? '+' : '−'}${Math.abs(Math.round(x.v))}`, bad: x.v > 0 })), { label: `この先の予想${Math.round(r.goal)}　いま`, v: `${Math.round(r.v)}`, bad: r.v >= 40 }], null); } if (key === 'later') { const m = fc(ahead).cash; return API.why(el, 'この先の資金', [1, 3, 6, 12, 24].map(n => ({ label: n < 12 ? `${n}か月後` : `${n / 12}年後`, v: yen(m[n]) })), null); } const [name, u, fmt] = WHY[key], q = R.why(G.s, key, a === undefined ? {} : { area: +a }); if (!q?.length) return; const f = fit(q, u); if (key === 'backing') f.rows.push({ label: 'これで変わるもの', v: '代表選で続けられる見込み' }); API.why(el, name, f.rows, f.total, fmt); if (key === 'profit') $('why').insertAdjacentHTML('beforeend', '<button data-hud="book">帳簿を開く</button>'); }
  const whyAt = (key, inner, cls = '') => `<button class="why ${cls}" data-why="${key}">${inner}</button>`;

  // ---- 場所 ----
  const HALLS = ['hq', 'studio', 'guild', 'institute', 'bank', 'diet', 'cabinet'];
  // 建物の位置。街担当の TOWN.where があればそこ、なければ東京の中心
  const spot = kind => { let q = null; const T = W.anchor[39]; try { q = TOWN.where?.(kind, 39) || TOWN.where?.(kind); } catch {} return q?.point || (q && Math.hypot(q.x - T.x, q.z - T.z) < 14 ? new THREE.Vector3(q.x, q.y || T.y, q.z) : T); };
  const vec = q => (typeof q === 'function' ? q() : q);
  const reach = h => { const f = API.handler[h.kind]; if (f && f(h) !== false) return; (h.kind === 'land' ? P.pref : P[h.kind])?.(h); };
  // 印から開く。どこにいても、地図を動かさず、すぐ端に盤を出す
  let dock = false; function visit(kind, tab) { if (!OPENING.can(G.s, kind, OPENING.on(G.s) ? tab : undefined)) return; API.close(true); dock = true; try { reach({ kind, area: 39, tab }); } finally { dock = false; } }
  // 日本全体の眺めで、指の近くに県が2つ以上ある時は、名前を並べて選んでもらう
  const tap = { x: 0, y: 0, touch: false }; let asked = null;
  function pick(h) {
    if (h?.kind === 'nagata' && OPENING.on(G.s) && OPENING.step(G.s) === 'branch') { const [a, d] = R.PREFS.map((_, a) => { const q = W.toScreen(W.anchor[a]); return [a, Math.hypot(q.x - tap.x, q.y - tap.y)]; }).sort((x, y) => x[1] - y[1])[0]; h = d < 60 ? { kind: 'land', area: a } : null; } // 支部を置く県を選ぶ間は、国会の建物より近くの県をとる
    if (tap.touch && !night && G.view.level === 'japan' && pan?.near !== false && (!pan || !pan.big) && (!h || (h.kind === 'land' && !h.flag))) {
      const l = R.PREFS.map((_, a) => { const q = W.toScreen(W.anchor[a]); return { a, d: a === h?.area ? 0 : Math.hypot(q.x - tap.x, q.y - tap.y) }; }).filter(x => x.d < 30 && (!pan?.areas || pan.areas.includes(x.a))).sort((x, y) => x.d - y.d).slice(0, 6).map(x => x.a);
      if (l.length > 1) return nearby(l, a => picked({ kind: 'land', area: a })); if (l.length && pan?.areas) h = { kind: 'land', area: l[0] };
    }
    picked(h);
  }
  function nearby(l, go) { const d = $('near'); asked = go; d.innerHTML = `<b>どの県ですか</b><div>${l.map(a => `<button data-near="${a}">${pref(a).name}</button>`).join('')}</div>`; d.hidden = false; const w = d.offsetWidth, h = d.offsetHeight, y = tap.y - h - 26; d.style.transform = `translate(${Math.round(clamp(tap.x - w / 2, 10, innerWidth - w - 10))}px,${Math.round(y > 10 ? y : Math.min(innerHeight - h - 10, tap.y + 30))}px)`; API.sound('tap'); }
  function picked(h) {
    if (night) return; if (title) { if (h && h.area !== undefined && h.area !== null) { if (title.step !== 2) return; title.home = h.area; API.sound('tap'); W.select?.(h.area); drawTitle(); W.sortNow?.(); } return; }
    if (pan?.onpick) return pan.onpick(h); if (pan?.big) return; if (!h) return API.close(); API.sound('tap'); if (OPENING.on(G.s) && !OPENING.can(G.s, HALLS.includes(h.kind) ? h.kind : h.kind === 'nagata' ? 'diet' : 'pref')) return API.close(); if (h.kind === 'nagata') { API.close(); return W.go('nagata', 39); } if (h.kind === 'land' || HALLS.includes(h.kind) || P[h.kind]) return reach(h); if (h.area !== undefined && h.area !== null) return reach({ ...h, kind: 'land' }); API.close();
  }
  const cashBar = (cost, label = '使うと') => { const s = G.s, after = s.cash - cost; const a = yen(s.cash), z = yen(after); return `<div class="cashbar ${after < 0 ? 'bad' : ''}"><span>資金 <b>${a}</b></span>${a === z ? '' : `<i>→</i><span>${label} <b>${z}</b></span>`}</div>`; };
  Object.defineProperty(API, 'pan', { get: () => pan }); // Object.assign に書くと、その時の値（空）が固まる
  Object.assign(API, { wire: (...a) => wire(...a), hop: (...a) => hop(...a), copy: () => copy(), busy: () => !!(title || night || pan), show: reach, visit, yen, reel, key, condInfo, cashBar, whyAt, ask, slide, dial, hint: () => hint(), draw, future, facts });

  // ---- 盤（場所のそばに出る操作盤）。at は Vector3、{area,x,z}、または関数 ----
  // 一度答えた種類の画面は、次から説明を短くする（別の局でも覚えておく）。押せば全文に戻る。o.know=種類の名前
  const KNOW = 'seito-3d-know'; let know = {}; try { know = JSON.parse(localStorage.getItem(KNOW)) || {}; } catch {}
  const here = () => `${G.s?.salt}:${G.s?.m}`, knows = k => !!know[k] && know[k] !== here(); // 同じ月に開き直した時は、まだ短くしない
  const learn = k => { if (!k || know[k]) return; know[k] = here(); try { localStorage.setItem(KNOW, JSON.stringify(know)); } catch {} };
  // 出来事の種類。上の帯の色・絵・言葉で、開いた瞬間に見分けられるようにする
  const KIND = { elec: ['選挙', 'box'], diet: ['国会・政策', 'diet'], alert: ['緊急', 'warn'], world: ['世界', 'globe'], party: ['党の動き', 'flag'], gov: ['政権', 'cabinet'], memo: ['秘書', 'book'] };
  const KINDS = { ballot: 'elec', herald: 'elec', after: 'elec', omen: 'party', wave: 'party', surge: 'party', year: 'party', coach: 'party', worldev: 'world', world: 'world', 'gov-up3': 'elec', 'gov-upped': 'elec', 'gov-dissolve': 'elec', 'gov-crisis': 'alert', 'gov-revolt': 'alert', 'gov-result': 'alert', 'gov-ref': 'elec', ...Object.fromEntries(['budget', 'done', 'spare', 'review', 'side', 'diet', 'move', 'stand', 'owed', 'adopt'].map(k => ['gov-' + k, 'diet'])), ...Object.fromEntries(['pillar', 'vows', 'visit', 'plan', 'talk', 'offer', 'seat', 'record', 'dawn', 'deeds', 'cab'].map(k => ['gov-' + k, 'gov'])) };
  API.knows = knows; API.learn = learn;
  API.open = (id, o) => {
    const room = id.replace('gov-', ''), ask = G.s && !title ? OPENING.ask(G.s, room) : ''; if (G.s && !title) OPENING.met(G.s, room);
    if (pan) API.close(true); pan = { id, ...o, side: 0, held: !G.modal }; G.modal = true; // 盤を開いて考える間は時間を止める。もう他が止めていたら、閉じても戻さない
    const d = $('pan'); const brief = o.know && knows(o.know); d.className = `pan ${brief ? 'brief' : ''} ${o.big ? 'big' : ''} ${o.at ? 'near' : ''} skin-${o.skin || 'wood'}`; d.dataset.id = id; const K = o.big ? KIND[o.kind || KINDS[id]] : null; if (K) d.classList.add('k-' + (o.kind || KINDS[id])); d.innerHTML = `${K ? `<div class="kind"><i>${IC[K[1]]}</i><span>${K[0]}</span></div>` : ''}<header>${IC[o.skin] && !o.big ? `<i class="chip">${IC[o.skin]}</i>` : ''}<h2></h2>${brief ? '<button class="more" data-more aria-expanded="false">説明</button>' : ''}${o.fixed ? '' : '<button class="shut" data-shut aria-label="閉じる"></button>'}</header>${ask ? `<p class="op-ask"><small>いま考えること</small>${ask}</p>` : ''}<div class="body"></div>${o.confirm ? '<div class="decide" hidden><button class="key main huge" data-decide><b></b><small></small></button></div>' : ''}`; d.style.transform = ''; d.hidden = false; $('dim').hidden = !o.big; document.body.classList.add('panel'); d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
    d.style.minHeight = ''; API.refresh(); hold(); aim.until = now() + (o.zoom ? 9000 : 1600); place(0); advise(); if (G.s && !title) top();
  };
  API.refresh = () => { if (!pan) return; const d = $('pan'), me = pan, live = typeof pan.html === 'function', t = typeof pan.title === 'function' ? pan.title() : pan.title || '', h = live ? pan.html() : pan.html || ''; if (pan !== me) return; draw(d.querySelector('h2'), t); if (live || !pan.done) draw(d.querySelector('.body'), h); pan.done = true; mark(); grow(); };
  // 取り消せない答えは2段で決める。1回目で選び、下の「決める」で確定する。confirm は選ぶボタンを指す書き方
  const pickKey = b => `${b.dataset.act}|${b.dataset.v ?? ''}`;
  function mark() { const d = $('pan'), box = d.querySelector('.decide'); if (!box || !pan?.confirm) return; const l = [...d.querySelectorAll('.body ' + pan.confirm.split(',').join(',.body '))]; box.hidden = l.every(b => b.disabled); let on = null; for (const b of l) { const y = pan.sel === pickKey(b) && !b.disabled; b.classList.toggle('chosen', y); b.setAttribute('aria-pressed', y); if (y) on = b; } if (!on) pan.sel = null; const k = box.firstElementChild, t = on && (on.querySelector('strong') || on.querySelector(':scope>b, :scope>span>b, b')); k.disabled = !on; k.children[0].textContent = on ? 'これに決める' : '1つ選ぶ'; k.children[1].textContent = on ? t?.textContent || '' : know.pick2 ? '' : '押しただけでは決まりません'; }
  // 切り替えても押す所が動かないよう、いちばん高い札に合わせて盤の高さを決めておく
  const grow = () => { const d = $('pan'); if (pan && !pan.big && d.offsetHeight > (parseFloat(d.style.minHeight) || 0)) d.style.minHeight = d.offsetHeight + 'px'; };
  function hold() { const l = [...$('pan').querySelectorAll('[data-act=desk]')], on = l.find(b => b.classList.contains('on'))?.dataset.v; if (!on || pan.big) return; for (const v of l.map(b => b.dataset.v).filter(v => v !== on).concat(on)) pan.on('desk', v); }
  // 盤と盤の間は、地図を眺める間をあける
  let shutAt = -1e9; API.rested = (ms = 4000) => !pan && !G.modal && !night && !title && now() - shutAt > (calm() ? 600 : ms); API.later = (f, n = 0) => { if (API.rested()) return f(); if (n < 60) setTimeout(() => API.later(f, n + 1), 400); };
  API.close = quiet => { if (slip) unwhy(); if (!pan) return; if (quiet !== true) shutAt = now(); const c = pan; pan = null; learn(c.know); $('pan').hidden = $('stem').hidden = $('dim').hidden = true; document.body.classList.remove('panel'); if (c.held) G.modal = false; c.close?.(); if (quiet !== true) advise(); if (G.s && !title && !night) top(); };
  document.addEventListener('click', e => { if (pan && !pan.big && e.target.closest?.('[data-g]') && !e.target.closest('#pan')) API.close(); }, true); // 政権の札は、開いている盤を片づけてから押せる
  const MID = new THREE.Vector3(0, 0, 10), aim = { x: 0, y: 0, tx: 0, ty: 0, until: 0, z: 1 };
  // z を小さくすると、盤の上の残りの場所に地図全体が入る
  const frameIt = () => { const w = innerWidth, h = innerHeight, z = aim.z; if (aim.x || aim.y || z !== 1) W.camera.setViewOffset(w * z, h * z, (w * z - w) / 2 - aim.x, (h * z - h) / 2 - aim.y, w, h); else W.camera.clearViewOffset(); };
  // カメラの絵をずらして、押した建物が盤に隠れないようにする
  function syncInset() {
    if (!W.setInset) return; const w = innerWidth, h = innerHeight;
    if (title) {
      const c = document.querySelector('#title .cover')?.getBoundingClientRect(), ch = document.querySelector('#title .choose')?.getBoundingClientRect();
      if (small()) W.setInset(c ? Math.max(0, c.bottom) : 170, ch ? Math.max(0, h - ch.top) : 290, 0, 0);
      else W.setInset(0, 0, c ? Math.max(0, c.right) : 400, 0);
      return;
    }
    const m = $('medal'); const b = m && m.offsetHeight && small() ? Math.max(0, h - m.getBoundingClientRect().top) : 0;
    W.setInset(topH, b, 0, 0);
  }
  function place(dt) {
    const d = $('pan'), w = innerWidth, h = innerHeight; let q = null;
    if (title) {
      const c = document.querySelector('#title .cover')?.getBoundingClientRect(), ch = document.querySelector('#title .choose')?.getBoundingClientRect();
      const box = small() ? [0, c ? c.bottom : 170, w, ch ? ch.top : h - 290] : [c ? c.right : 400, 0, w, h];
      aim.tx = (box[0] + box[2]) / 2 - w / 2; aim.ty = (box[1] + box[3]) / 2 - h / 2;
    }
    else if (night) { const box = small() ? [0, 300, w, h - 150] : [110, 40, w - 150, h - 60], p = W.cam.d < 300 ? { x: w / 2 + aim.x, y: h / 2 + aim.y } : W.toScreen(MID); aim.tx = (box[0] + box[2]) / 2 - (p.x - aim.x); aim.ty = (box[1] + box[3]) / 2 - (p.y - aim.y); }
    else if (pan?.at && !pan.big) { q = W.toScreen(vec(pan.at)); if (now() < aim.until) { const x = q.x - aim.x, y = q.y - aim.y; if (small()) { aim.tx = w / 2 - x; aim.ty = (topH + h - d.offsetHeight) / 2 + 20 - y; } else { aim.tx = clamp(x, 90, w - 150) - x; aim.ty = clamp(y, topH + 80, h - 110) - y; } aim.tx = clamp(aim.tx, -w, w); aim.ty = clamp(aim.ty, -h * 0.6, h * 0.6); } }
    else { aim.tx = pan?.zoom ? -190 : 0; aim.ty = 0; }
    const k = calm() ? 1 : 1 - Math.exp(-dt * 7), ox = aim.x, oy = aim.y; aim.x += (aim.tx - aim.x) * k; aim.y += (aim.ty - aim.y) * k; if (Math.abs(aim.x - aim.tx) + Math.abs(aim.y - aim.ty) < 0.6) { aim.x = aim.tx; aim.y = aim.ty; }
    const oz = aim.z, tz = pan?.zoom || 1; aim.z += (tz - aim.z) * k; if (Math.abs(aim.z - tz) < 0.004) aim.z = tz; if (ox !== aim.x || oy !== aim.y || oz !== aim.z) frameIt();
    if (pan?.dock && !small()) d.style.transform = `translate(${w - d.offsetWidth - 104}px,${Math.round(clamp((topH + h - d.offsetHeight) / 2, topH + 10, h))}px)`;
    if (!q) return; $('stem').hidden = !!pan.zoom; $('ring').style.transform = `translate(${q.x}px,${q.y}px)`;
    if (small()) { d.style.transform = ''; $('pole').style.width = '0'; return; }
    const pw = d.offsetWidth, ph = d.offsetHeight, gap = 84; if (!pan.side || now() < aim.until) pan.side = q.x + gap + pw + 90 < w ? 1 : -1;
    const x = clamp(pan.side > 0 ? q.x + gap : q.x - gap - pw, G.s.gov ? 170 : 12, w - pw - 12), y = clamp(q.y - ph * 0.42, topH + 10, Math.max(topH + 10, h - ph - 14)); d.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
    const ex = pan.side > 0 ? x : x + pw, ey = clamp(q.y - 10, y + 24, y + ph - 24), dx = ex - q.x, dy = ey - q.y; $('pole').style.width = `${Math.hypot(dx, dy)}px`; $('pole').style.transform = `translate(${q.x}px,${q.y}px) rotate(${Math.atan2(dy, dx)}rad)`;
  }
  // ---- 場所から跳ねる数字 ----
  let stack = 0, stackAt = 0;
  function hop(v, text, tone) { const q = W.toScreen(v); if (!q.ok || q.x < -40 || q.x > innerWidth + 40) return; if (now() - stackAt > 500) stack = 0; stackAt = now(); const d = document.createElement('div'); d.className = `float ${tone}`; d.textContent = text; $('fx').append(d); const x = clamp(q.x - d.offsetWidth / 2, 6, innerWidth - d.offsetWidth - 6), y = clamp(q.y - 20 - (stack++ % 5) * 34, topH + 30, innerHeight - 30), at = (dy, k) => `translate(${x}px,${y + dy}px) scale(${k})`; d.animate(calm() ? [{ transform: at(0, 1) }, { transform: at(0, 1) }] : [{ transform: at(6, 1), opacity: 0 }, { transform: at(0, 1), opacity: 1, offset: 0.14 }, { transform: at(-14, 1), opacity: 1, offset: 0.8 }, { transform: at(-18, 1), opacity: 0 }], { duration: 1700, easing: 'ease-out' }).onfinish = () => d.remove(); }
  API.float = (area, x, z, text, tone = 'good') => hop(W.townPoint(area, x, 11, z), text, tone);
  // 小さな物（硬貨・票）が弧を描いて飛ぶ
  function throwTo(cls, from, to, delay, end) { if (calm()) return end?.(); const d = document.createElement('div'); d.className = cls; $('fx').append(d); const mx = (from.x + to.x) / 2 + (Math.random() - 0.5) * 80, my = Math.min(from.y, to.y) - 30 - Math.random() * 40, fr = []; for (let i = 0; i <= 10; i++) { const t = i / 10, u = 1 - t; fr.push({ opacity: 1, transform: `translate(${u * u * from.x + 2 * u * t * mx + t * t * to.x}px,${u * u * from.y + 2 * u * t * my + t * t * to.y}px) rotate(${t * 60}deg) scale(${1 - t * 0.35})` }); } d.animate(fr, { duration: 850, delay, easing: 'cubic-bezier(.5,0,.7,1)' }).onfinish = () => { d.remove(); end?.(); }; }

  // ---- 場所ごとの盤 ----
  const sold = (act, c, why, main, cls = 'main huge', v = 0) => key(act, v, main, why || yen(c), { off: why, cls, cost: c });
  // 票の割合の帯。押すと出る数ではなく、いつもの形で各党の割合と支部の数を並べる
  function votes(a) { const s = G.s, h = R.shares(s, a), o = R.holds(s, a), c = ['#12a57a', ...R.RIVALS.map(r => r.color), '#a9b4c2'], n = ['自分', ...R.RIVALS.map(r => r.name), 'その他']; return `<div class="votes"><div class="strip">${h.map((v, i) => `<i style="width:${v}%;background:${c[i]}"></i>`).join('')}</div><div class="cols">${h.map((v, i) => `<div style="--c:${c[i]}"><span>${n[i]}</span><b>${v < 9.95 ? v.toFixed(1) : Math.round(v)}%</b><small>${i < 4 ? `支部${o[i]}` : ''}</small></div>`).join('')}</div></div>`; }
  // 力の入れ方。0〜4の段階。変える前に先の資金を見せる
  const STEP = ['なし', '少し', '中くらい', '多め', '最大'], used = e => Object.values(e).reduce((x, y) => x + y, 0);
  const mine = () => `<ul class="mine">${R.pledges(G.s).map(p => `<li><b>${p.name}</b>${p.state === 'open' ? '' : `<em class="${p.state}">${p.state === 'kept' ? '守った' : '破った'}</em>`}</li>`).join('')}</ul>`;
  // 秘書官メモが指している力。党本部のつまみに同じ印を付ける
  const markOf = () => { const s = G.s, e = s.eff; return s.guide === 2 ? 'local' : R.nextLocal(s) - s.m <= 4 && e.local < 2 ? 'local' : s.m < 12 && !e.media ? 'media' : null; };
  const push = k => key('effort', 0, `${R.EFFORT[k].name}に入れる力`, `いま「${STEP[G.s.eff[k]]}」　党本部で変える`, { cls: 'plain' });
  const turn = (k, d) => { if (!G.act('setEffort', k, d)) API.sound('build'); };
  const line = (label, v, cap, why) => `<div class="level">${why ? whyAt(why, label) : `<span>${label}</span>`}<div class="tube"><i style="width:${clamp(v, 0, 1) * 100}%"></i></div><b>${cap}</b></div>`;
  const opts = (k, skin, title) => ({ skin, at: dock ? null : spot(k), dock, title });
  const hallName = a => { const k = { 東京: '都', 北海道: '道', 大阪: '府', 京都: '府' }[pref(a).name] || '県'; return `${k}庁・${k}議会`; };
  const reqText = s => `衆院${s.seats}＋参院${upMe()}＝${s.seats + upMe()}人`;
  // 支部を n か所置いた後の、運営の人手
  function hold1(a, n) { const z = copy(); z.p[a].me.off += n; const c = R.care(z), v = Math.round(c.spare); return [whyAt('hands', '運営の人手'), v < 0 ? `−${-v}か所` : `あと${v}か所`, v < 0 ? `不足。支部の成長は${Math.round(c.grow * 100)}%に` : '置いた後の余り', v < 0]; }
  // 支部ができた時の結果。地図の数字だけでなく、盤の中でも前と後を見せる
  const offState = a => { const s = G.s; return { off: s.p[a].me.off, pr: R.shares(s, a)[0], sm: R.shares(s, a, 'smd')[0], m: s.p[a].me.m }; };
  function newOffice(a, x) {
    const s = G.s, p = (s.folk?.list || []).filter(q => q.a === a && !q.h).sort((q, w) => w.i - q.i)[0], c = p && FOLK.card(p), one = v => (v < 0.1 && v > 0 ? '0.1%未満' : `${v.toFixed(1)}%`), row = (k, w, v) => `<div><dt>${k}</dt><dd>${w}　から<b>${v}</b></dd></div>`, w = R.openWhy(s, a);
    return `<div class="new-off"><h3>${pref(a).name}に支部が${x.n > 1 ? `${x.n}か所` : ''}できました</h3>${c ? `<div class="hd">${FACES.html(c.name)}<div><b>支部長　${esc(c.name)}</b><span>元・${esc(c.job)}。次の総選挙に立つ</span></div></div>` : ''}<dl>${row('支部', `${x.was.off}か所`, `${x.now.off}か所`)}${row('小選挙区の票', one(x.was.sm), one(x.now.sm))}${row('比例の票', one(x.was.pr), one(x.now.pr))}</dl><p class="note">党員は毎月増え、育つと支部1つで約${Math.round(R.unit(s, a).members || 0).toLocaleString()}人になる</p><div class="keys">${key('more', 0, 'もう1か所置く', w || '', { off: w, cls: 'plain' })}${key('fin', 0, s.guide ? '次へ' : '地図に戻る', '', { cls: 'main' })}</div></div>`;
  }
  // はじめての支部。県を1つ選んで置くだけ。数字の読みは後から
  function plant(a) {
    const s = G.s, why = R.openWhy(s, a), q = R.PREFS[a]; let sent = false;
    API.open('plant', { big: true, skin: 'turn', title: '<small>最初の支部</small>' + q.name, html: () => `<p class="lead">${a === s.home ? '党の本拠地です。' : ''}ここで、総選挙に立つ人を探します。</p>${key('go', 0, `${q.name}に支部を置く`, why || yen(R.openCost(a)), { off: why, cls: 'main huge' })}${key('map', 0, 'ほかの県を見る', '', { cls: 'plain' })}`,
      on(act) { if (act === 'map') { API.close(); return W.go('japan'); } if (act !== 'go' || sent) return; sent = true; const w = G.root(a); if (w) { sent = false; return wire(w, 'bad'); } API.sound('build'); API.close(); } });
  }
  const P = {
    // 野党の時の官邸。与党になると政権担当の盤に替わる
    cabinet() { API.open('cabinet', { ...opts('cabinet', 'cabinet', '<small>内閣の仕事場</small>総理大臣官邸'), html() { const s = G.s, more = R.C.MAJ - s.seats - alliance(); return `<div class="sum"><span>${more > 0 ? '過半数まであと' : '過半数を超えた議席'}</span>${reel(Math.abs(more))}</div><div class="cab">${groove(s.seats, Math.round(R.plan(s, 0, 0).seats))}</div><p>いまの政権　<b>${(s.ruling || []).map(k => R.RIVALS[k].name).join('・')}</b></p>`; } }); },
    // 県。隣の県を押すと、盤は開いたまま中身だけ替わる
    pref(h) {
      if (OPENING.step(G.s) === 'branch') return plant(h.area);
      if (pan?.id === 'pref') { pan.go(h.area); pan.at = W.anchor[h.area]; aim.until = now() + 900; W.select?.(h.area); return API.refresh(); }
      let a = h.area, n = 1, tab = 'off', sure = false, plan = null, made = null; const max = () => clamp(Math.min(pref(a).n - G.s.p[a].me.off, Math.floor(G.s.people), Math.floor(G.s.cash / R.openCost(a))), 1, 30); W.select?.(a);
      API.open('pref', { skin: 'lot', at: W.anchor[a], go: x => { a = x; n = 1; sure = false; plan = null; made = null; }, close: () => W.select?.(null), title: () => `<small>${R.BLOCKS[pref(a).block].name === pref(a).name ? '' : R.BLOCKS[pref(a).block].name + '　'}小選挙区${pref(a).n}</small>${pref(a).name}`,
        html() { const s = G.s, q = pref(a), me = s.p[a].me, u = R.unit(s, a), w = R.openWhy(s, a), m = max(); n = Math.min(n, m); const seats = R.plan(s, 0, 0).by[a].seats;
          if (tab === 'care' && !me.off) tab = 'off'; const fWhy = !me.focus && R.focused(s) >= R.focusMax(s) ? `重点の県は${R.focusMax(s)}まで` : null; const body = { care: () => `${me.focus ? '' : cashBar(me.off * R.C.FOCUS, '毎月使うと')}${facts([['支部', `${me.off}か所`, `小選挙区${q.n}`], ['党員', Math.round(me.m).toLocaleString(), '支部が集める'], ['地方議員', `${Math.round(me.loc)}人`, hallName(a)]])}${me.focus ? `<p class="note focus-info">いま重点県です。外すと党員の増え方は通常に戻ります<br>毎月の負担<b>${yen(me.off * R.C.FOCUS)}</b>が減ります（重点県 ${R.focused(s)}/${R.focusMax(s)}）</p>` : `<p class="note focus-info">増えるもの：党員の増え方（1.5倍）・地方議員・小選挙区の票<br>減るもの：資金 毎月<b>${yen(me.off * R.C.FOCUS)}</b>（重点県 ${R.focused(s)}/${R.focusMax(s)}）</p>`}${key('focus', 0, me.focus ? '重点県から外す' : '重点県にする', fWhy || `支部ごとに毎月${R.C.FOCUS}万円`, { cls: me.focus ? 'gold' : 'main', off: fWhy })}${key('shut', 0, sure ? '本当に1つ閉める' : '支部を1つ閉める', sure ? '費用は戻りません' : '', { cls: sure ? 'red' : 'plain', off: R.offices(s) < 2 })}`, off: () => made ? newOffice(a, made) : u.full ? '<p class="note mid">すべての区に支部があります</p>' : `${cashBar(R.openCost(a) * n)}${future({ opens: n, area: a }, '置いた場合')}${facts([[whyAt(`unit,${a}`, '育った後の毎月'), plus(u.month), '1つあたり', u.month < 0], ['県の比例の票', `${bigger(u.votes)}%`, `交付金 年${yen(u.year)}`], hold1(a, n)])}${m > 1 ? `<div class="many"><span>置く数</span>${reel(n)}${slide('n', n, 1, m, 1, '支部を置く数')}</div>` : ''}${key('open', 0, n > 1 ? `支部を${n}か所置く` : '支部を置く', w || `${yen(R.openCost(a) * n)}と、候補者${Math.floor(s.people)}人のうち${n}人`, { off: w, cls: 'main huge', cost: R.openCost(a) * n })}`,
            loc: () => { const l = R.localUnit(s, a), run = R.unifiedRun(s), z = MISSIONUI.pilot(a, plan); if (z) return z; return `<div class="lab"><b>${pref(a).name}　${hallName(a)}</b><span>自分の議員 <b>${Math.round(me.loc)}</b>人</span></div>${facts([['候補1人の費用', yen(l.cost), '当選後 毎月' + yen(l.pay)], ['当選の見込み', me.off ? pct(l.win) : '支部なし', '統一地方選で'], ['県の比例の票', `${bigger(l.votes, 2)}%`, `交付金 年${yen(l.year)}`]])}<p class="note">次の統一地方選は<b>${date(R.nextLocal(s))}</b><br>全国で<b>${run}人</b>を立て、費用は<b>${yen(run * l.cost)}</b></p><p class="note">地方議員が<b>${PILOT.seat12(a)}人</b>になるか、知事選で推した人が当選すると、この県で政策を先に試せる</p>${key('effort', 0, '地方議員に入れる力を変える', `いま「${STEP[s.eff.local]}」`, { cls: 'main' })}`; } }[tab]();
          return `${votes(a)}<div class="now2">${whyAt('seats', `いま選挙なら この県で <b>${seats.toFixed(1)}</b>／${q.n}`)}<span>党員 <b>${Math.round(me.m).toLocaleString()}</b></span></div>${desk([['off', 'house', '支部'], ['loc', 'peg', '地方議会'], ...(me.off ? [['care', 'flag', '重点・整理']] : [])], tab, 'pref')}<div data-k="${tab}">${body}</div>`; },
        on(act, v) { if (act === 'plan') { plan = v; API.refresh(); } if (act === 'pilot' && plan && !G.pilot(a, plan)) { plan = null; API.sound('build'); API.refresh(); } if (act === 'more') { made = null; API.refresh(); } if (act === 'fin') API.close(); if (act === 'desk') { tab = v; made = null; API.refresh(); aim.until = now() + 500; } if (act === 'n') { n = +v; API.refresh(); } if (act === 'open') { const was = offState(a), k = n; if (!G.act('openAt', a, n)) made = { was, now: offState(a), n: k }; n = 1; API.refresh(); } if (act === 'focus') G.act('setFocus', a, !G.s.p[a].me.focus); if (act === 'effort') visit('hq', 'power'); if (act === 'shut') { if (!sure) { sure = true; API.refresh(); } else { sure = false; G.act('closeAt', a); } } } }); },
    hq(h) { let tab = h?.tab || 'power', plan = null, flag = G.s.policy, eff = { ...G.s.eff };
      API.open('hq', { ...opts('hq', 'hq', () => `<small>党本部</small>${esc(G.s.party)}`),
        html() { const s = G.s, body = {
          power: () => { const cost = e => Object.keys(e).reduce((t, k) => t + R.effortCost(s, k, e[k]), 0), z = fc({ eff }, 12), o = fc({}, 12), same = Object.keys(eff).every(k => eff[k] === s.eff[k]); const mark = markOf(); return `${PU() ? PARTYUI.art('hq', eff) : ''}<div class="efforts">${Object.keys(R.EFFORT).map(k => `<div class="${k === mark && eff[k] === s.eff[k] ? 'memo' : ''}"><span>${R.EFFORT[k].name}<small>${{ local: '党員と支部', media: '党の知名度', group: '寄付と協定', policy: '信頼と公約' }[k]}</small></span>${slide('eff-' + k, eff[k], 0, 4, 1, R.EFFORT[k].name + 'への力', 'notch')}<small>${eff[k] ? `${STEP[eff[k]]}　${yen(R.effortCost(s, k, eff[k]))}` : 'なし'}</small></div>`).join('')}</div><p class="note mid">力の合計 <b>${used(eff)}／${R.power(s)}</b></p>${facts([['毎月の費用', yen(cost(eff)), same ? '' : `いま ${yen(cost(s.eff))}`], ['1年後の知名度', pct(z.aware), same ? '' : `このまま ${pct(o.aware)}`], ['1年後の候補者', `${Math.floor(z.people)}人`, same ? '' : `このまま ${Math.floor(o.people)}人`]])}${key('seteff', 0, same ? 'いまの配分' : 'この配分にする', '', { off: same, cls: 'main' })}`; },
          plan: () => PARTYUI.plans(plan), staff: () => PARTYUI.staff(),
          face: () => { const c = ['#f0a01e', '#8b5bd6', '#12a57a', '#3c7be8'], w = R.sources(s), q = R.qualified(s); return `<div class="votes"><span class="lab"><b>票の出どころ</b></span><div class="strip">${w.map((x, i) => `<i style="width:${x.v}%;background:${c[i]}"></i>`).join('')}</div><div class="cols c4">${w.map((x, i) => `<div style="--c:${c[i]}"><span>${x.label.replace('と支部', '')}</span><b>${Math.round(x.v)}%</b></div>`).join('')}</div></div>${line('党への期待', s.hope / 100, Math.round(s.hope), 'hope')}${line('党内の支持', s.backing / 100, Math.round(s.backing), 'backing')}${line('一体感', s.unity / 100, Math.round(s.unity), 'word,一体感')}${(r => `<div class="rift ${r.v >= 40 ? 'hot' : ''}">${line('党内の亀裂', r.v / 100, r.word, 'rift')}<p>${r.parts.length && r.goal > 12 ? `おもな理由は「${r.parts.reduce((a, b) => (b.v > a.v ? b : a)).label}」` : 'いまは、大きな不満はない'}</p>${r.v >= 15 ? key('soothe', 0, '地方を回り、不満を聞く', R.sootheWhy(s) || `${yen(R.sootheCost(s))}　亀裂 −11`, { off: R.sootheWhy(s) }) : ''}</div>`)(R.riftView(s))}<div class="pair">${dial(R.chiefOdds(s), [[0.5, '#ee7f86'], [0.8, '#f5bf4a'], [1, '#6cc9a8']], pct(R.chiefOdds(s)), '代表を続けられる見込み')}<div class="lamps"><span>代表選 <b>${date(s.chief)}</b></span><span>国会議員 <b>${reqText(s)}</b></span><span class="lamp ${q ? 'on' : ''}"><i></i>国政政党の要件${q ? 'を満たしています' : '　5人か、得票2%'}</span>${q && !s.grant ? `<span class="lamp soon"><i></i>交付金は1月1日に決まる（あと${wait12()}か月）</span>` : ''}</div></div>`; },
          flag: () => { if (s.planks && PU()) return `${mine()}${planKey('main huge')}`; const like = [...R.BLOCKS].sort((x, y) => y.fit[flag] - x.fit[flag]), z = { ...s, policy: flag }; return `${spines('data-act="flag"', flag, s.policy)}<p class="note">支持の集まりやすい地方　<b>${like.slice(0, 3).map(b => b.name).join('・')}</b><br>集まりにくい地方　<b>${like.slice(-2).map(b => b.name).join('・')}</b></p>${flag === s.policy ? '<p class="note mid">いま掲げている公約</p>' : facts([['いま選挙なら', bigger(seatsOf(z) - seatsOf(s)), '議席'], ['政策への信頼', '−5%', `いま ${pct(s.trust)}`], ['勢い', '下がる', '数か月で戻る']]) + key('policy', flag, '重点公約を替える', '', { cls: 'main' })}`; },
          book: () => { const f = Object.entries(R.flow(s)).filter(x => Math.round(x[1])).sort((x, y) => y[1] - x[1]), m = Math.max(1, ...f.map(x => Math.abs(x[1]))), p = R.profit(s); return `<div class="ledger">${f.map(([k, v]) => `<div class="${v > 0 ? 'in' : 'ex'}"><span>${esc(k)}</span><i><u style="width:${Math.max(2, Math.abs(v) / m * 100)}%"></u></i><b>${plus(v)}</b></div>`).join('')}</div><div class="tot ${p < 0 ? 'ex' : 'in'}"><span>毎月のこるお金</span>${reel(plus(p))}</div><p class="note">資金のうち交付金 <b>${yen(s.pub)}</b>　返済には使えない</p><div class="keys">${key('vol', 0, '音量', '', { cls: 'plain' })}${key('voice', 0, '感想を送る', '', { cls: 'plain' })}${OPENING.on(s) && !OPENING.first(s) ? key('skip', 0, '順番に教えてもらうのをやめる', '全部の機能が使えるようになる', { cls: 'plain' }) : ''}${key('again', 0, '最初からやり直す', '', { cls: 'plain' })}</div>`; } }[tab]();
          const more = PU() && (R.offices(s) >= 10 || s.bets?.length || Object.keys(s.got || {}).length);
          const crew = PU(), book = !crew || !more; // 札は5つまで。計画の札が出た党では、帳簿は上の資金から開く。執行部は枠がない時も見せ、増やし方を示す
          return (!book && tab === 'book' ? '' : desk([['power', 'dials', crew ? '配分' : '力の配分'], ...(more ? [['plan', 'tax', '計画']] : []), ...(crew ? [['staff', 'join', '執行部']] : []), ['face', 'peg', '党の姿'], ['flag', 'flag', crew ? '公約' : '重点公約'], ...(book ? [['book', 'book', '帳簿']] : [])], tab, 'hq')) + `<div data-k="${tab}">${body}</div>`; },
        on(act, v) { if (act === 'desk') { tab = v; if (PU()) PARTYUI.staffHome(); API.refresh(); aim.until = now() + 500; } if (act.startsWith('eff-')) { const k = act.slice(4), rest = used(eff) - eff[k]; eff[k] = Math.min(+v, R.power(G.s) - rest); API.refresh(); } if (act === 'seteff') { const l = Object.keys(eff).sort((x, y) => (eff[x] - G.s.eff[x]) - (eff[y] - G.s.eff[y])), want = { ...eff }; for (const k of l) if (want[k] !== G.s.eff[k]) turn(k, want[k]); eff = { ...G.s.eff }; API.refresh(); } if (act === 'flag') { flag = v; API.refresh(); } if (PU() && PARTYUI.staffOn(act, v)) API.refresh(); if (act === 'bet') { plan = v; API.refresh(); } if (act === 'odds') PARTYUI.odds(v); if (act === 'gobet' && !G.act('bet', v)) API.sound('build'); if (act === 'planks') return planks(() => visit('hq', 'flag')); if (act === 'policy') G.act('setPolicy', v); if (act === 'soothe' && !G.act('soothe')) API.refresh(); if (act === 'vol') BGM.panel(); if (act === 'skip') { OPENING.end(G.s); G.s.guide = 0; API.close(); return G.changed(); } if (act === 'again') openTitle(true); } }); },
    studio(h) { let tab = h?.tab === 'party' ? 'party' : 'give';
      API.open('studio', { ...opts('studio', 'studio', '<small>動画・交流サイト・小口の寄付</small>発信スタジオ'),
        html() { const s = G.s, w = trial('appeal').why, pw = R.partyWhy(s); return `${PU() ? PARTYUI.art('studio') : ''}${desk([['give', 'horn', '寄付の呼びかけ'], ['party', 'coin', '資金パーティー']], tab, 'studio')}<div data-k="${tab}">${tab === 'give' ? `${facts([['寄付の見込み', yen(R.appealGot(s)), '全国から'], ['寄付疲れ', pct(s.tired), s.last.appeal ? `前回 ${yen(s.last.appeal.n)}` : '休むと下がる'], ['党の知名度', pct(s.aware), '多いほど集まる']])}${key('appeal', 0, '寄付を呼びかける', w || '続けて呼びかけると、集まりにくくなる', { off: w, cls: 'main huge' })}` : `${facts([['集まる額', yen(R.partyGot(s)), '会場の費用を除く'], ['党内の支持', '下がる', '頼るほど下がる'], ['政策への信頼', '−1%', `いま ${pct(s.trust)}`]])}${key('party', 0, 'パーティーを開く', pw || '半年に1度まで', { off: pw, cls: 'main huge' })}`}</div>`; },
        on(act, v) { if (act === 'desk') { tab = v; API.refresh(); } if (act === 'appeal' || act === 'party') G.act(act); } }); },
    guild(h) { let g = null, sure = false;
      API.open('guild', { ...opts('guild', 'guild', '<small>政策協定</small>団体の会館'),
        html() { if (!g) return `<div data-k="pact">${PU() ? PARTYUI.folks(g) : ''}<p class="lead mid">話をする団体を選んでください</p><p class="note">協定を結ぶと、寄付と票が増える。代わりに、その団体が望む法律を約束する</p></div>`; const s = G.s, q = R.GROUPS[g], have = s.pacts.find(p => p.id === g), w = R.pactWhy(s, g), z = copy(); z.pacts = [...z.pacts.filter(p => p.id !== g), { id: g, name: q.name, rel: 0.5, law: q.law, not: q.not, since: s.m }]; const zero = { ...s, pacts: s.pacts.filter(p => p.id !== g) };
          return `<div data-k="pact">${PU() ? PARTYUI.folks(g) : ''}<p class="lead mid"><b>${q.name}</b></p>${facts([['毎月の寄付', plus(R.flow(z).団体の寄付 - R.flow(zero).団体の寄付), have ? `いまの支援 ${pct(have.rel)}` : '支援が50%の時'], ['いま選挙なら', bigger(seatsOf(z) - seatsOf(zero)) + '議席', '支援が50%の時'], ['党の一体感', '−3', '協定1つで']])}<p class="note">望む　<b>${LAWS(q.law)}</b><br>反対　<b>${LAWS(q.not)}</b>${have && !have.law ? '<br>前から支えている団体。法律の約束はしていない' : have ? '' : '<br>結ぶと、この2つを約束する'}</p>${have ? key('unpact', 0, sure ? '本当に協定をやめる' : '協定をやめる', sure ? '3年は結び直せず、政策への信頼も下がる' : '', { cls: sure ? 'red' : 'plain' }) : s.eff.group < 1 ? key('effort', 0, '団体に力を入れる', '党本部で変えると、話ができる', { cls: 'main huge' }) : key('pact', 0, '政策協定を結ぶ', w || '', { off: w, cls: 'main huge' })}</div>`; },
        on(act, v) { if (act === 'effort') visit('hq', 'power'); if (act === 'g') { g = v; sure = false; API.refresh(); } if (act === 'pact') G.act('pact', g); if (act === 'unpact') { if (!sure) { sure = true; API.refresh(); } else { sure = false; G.act('unpact', g); } } } }); },
    institute(h) { let tab = h?.tab || 'plan', n = 1;
      API.open('institute', { ...opts('institute', 'institute', '<small>専門家と候補者</small>政策研究所'),
        html() { const s = G.s, c = R.hireCost(s), m = clamp(Math.min(12, Math.floor(s.cash / c)), 1, 12), q = trial('hire', n = Math.min(n, m)); return (PU() ? PARTYUI.art('institute') : '') + desk([['plan', 'book', '公約づくり'], ['hire', 'peg', '候補者の公募']], tab, 'institute') + `<div data-k="${tab}">${tab === 'plan' ? `${s.planks ? mine() : '<p class="note">まだ公約を発表していない</p>'}${line('政策への信頼', s.trust, pct(s.trust))}${planKey('main huge')}` : `${cashBar(q.why ? c * n : -q.cash)}${facts([['候補者になれる人', `${Math.floor(s.people)}人`, `公募の後 ${Math.floor(q.z.people)}人`], [whyAt('people', '毎月の増え方'), `+${R.why(s, 'people').reduce((t, x) => t + x.v, 0).toFixed(1)}人`, '公募しない時'], ['1人の費用', yen(c), '続けると上がる']])}${m > 1 ? `<div class="many"><span>公募</span>${reel(n + '人')}${slide('n', n, 1, m, 1, '公募する人数')}</div>` : ''}${sold('hire', -q.cash, q.why, `候補者を${n}人公募する`)}`}</div>`; },
        on(act, v) { if (act === 'desk') { tab = v; API.refresh(); } if (act === 'effort') visit('hq', 'power'); if (act === 'n') { n = +v; API.refresh(); } if (act === 'planks') return planks(() => visit('institute')); if (act === 'hire') G.act('hire', n); } }); },
    bank() { let v = 40, use = 0; const q = n => { const st = n >= 1e5 ? 1e4 : n >= 1e4 ? 1000 : 100; return Math.floor(n / st) * st; };
      const amt = () => { const s = G.s, room = Math.max(0, R.cap(s)), back = Math.max(0, Math.min(s.debt, R.ownCash(s))); return v >= 0 ? (v === 100 ? Math.floor(room / 100) * 100 : q(room * v / 100)) : v === -100 ? -back : -Math.min(back, q(back * -v / 100)); };
      API.open('bank', { ...opts('bank', 'bank', '<small>融資の相談</small>銀行'),
        html() { const s = G.s, n = amt(), room = Math.max(0, R.cap(s)), best = R.bestPref(s), o = { loan: n }; if (n > 0 && use === 1 && best >= 0) o.opens = Math.min(Math.floor(s.people), Math.floor(n / R.openCost(best))); if (n > 0 && use === 2) o.extra = Math.min(R.runMax(s), Math.floor(n / R.C.RUN)); const f = look(o), b = look(), r = R.rate(s, s.debt + n), lw = R.lendWhy(s);
          return `${cashBar(-n, n < 0 ? '返すと' : n > 0 ? '借りると' : 'そのまま')}${future(o, n < 0 ? '返した場合' : '借りた場合')}${facts([[(ahead = o, whyAt('later', '6か月後の資金')), yen(f.m6), yen(f.m6) === yen(b.m6) ? '' : `このまま ${yen(b.m6)}`, f.m6 < 0], [f.at ? `最少は${f.at}か月後` : '最少はいま', yen(f.low), yen(f.low) === yen(b.low) ? '' : `このまま ${yen(b.low)}`, f.low < 0], [f.vote ? '選挙で伸びない時' : '3年半後', yen(f.flat), yen(f.flat) === yen(b.flat) ? '' : `このまま ${yen(b.flat)}`, f.flat < 0]])}
<div class="sum"><span>${n < 0 ? '返す額' : '借りる額'}</span>${reel(yen(Math.abs(n)))}</div>${slide('v', n ? v : 0, -100, 100, 1, '借りる額、左は返す額', 'two')}<div class="ends"><span>返す</span><span>残高 ${yen(s.debt)}　${whyAt('limit', `上限 ${yen(R.limit(s))}`)}</span><span>借りる</span></div>
${n > 0 ? `<div class="lever3" style="--at:${use}"><div><i></i>${[['使わずに置く', '備え'], ['支部を増やす', o.opens !== undefined ? `${o.opens}か所` : ''], ['選挙の候補', o.extra !== undefined ? `${o.extra}人` : '']].map(([t, u], i) => `<button data-act="use" data-v="${i}" class="${i === use ? 'on' : ''}" aria-pressed="${i === use}"><b>${t}</b><small>${use === i ? u : ''}</small></button>`).join('')}</div></div>` : ''}${n > 0 && n >= room * 0.98 ? '<p class="note warn">上限まで借りると、読みが外れた時に借り足せない</p>' : ''}
${key('go', 0, n < 0 ? '返済する' : '融資を受ける', n === 0 ? (v < 0 ? '返せる自前のお金がない' : R.limit(s) < 100 ? '国会議員がいると相談できる' : room < 100 ? 'いまは上限まで借りている' : '額を決める') : `年${r.toFixed(1)}%　毎月の返済 ${yen((s.debt + n) * (0.02 + r / 1200) + (s.debt + n > 0 ? 20 : 0))}`, { off: n === 0 ? (v < 0 ? '返せる自前のお金がない' : R.limit(s) < 100 ? '国会議員がいると相談できる' : room < 100 ? 'いまは上限まで借りている' : true) : false, cls: 'main huge' })}${key('lend', 0, '支援者から借りる', lw || `${plus(R.lendMax(s))}　3年後に返す。党内の支持が下がる`, { off: lw, cls: 'plain' })}`; },
        on(act, x) { if (act === 'v') { v = Math.abs(+x) < 5 ? 0 : +x; API.refresh(); } if (act === 'use') { use = +x; API.refresh(); } if (act === 'lend') G.act('lend'); if (act === 'go') { const n = amt(); G.act(n < 0 ? 'repay' : 'borrow', Math.abs(n)); } } }); },
    diet(h) { let tab = h?.tab || 'pull', mini = null, k = null, dn = 1;
      API.open('diet', { ...opts('diet', 'diet', '<small>議員、合流、連立</small>国会'),
        html() { const s = G.s, e = R.plan(s, 0, 0), up = upMe(), nowGrant = R.grantOf(s.seats, s.share, up), give = m => plus(R.grantOf(s.seats + m, s.share, up) - nowGrant);
          const body = { pull: () => { const q = R.poachView(s), need = 5 - s.seats - up; return `<p class="note">${!R.qualified(s) ? `国政政党の要件まであと<b>${need}人</b>（${reqText(s)}）<br>` : `国会議員 <b>${reqText(s)}</b><br>`}移籍を考えている、小選挙区選出の議員は<b>${s.pool}人</b></p><div class="tt-odds"><button class="why" data-act="podds">応じる見込み</button><i><u style="width:${q.p * 100}%"></u></i><b>${pct(q.p)}</b></div>${facts([['応じた時の議席', '+1', `いま ${s.seats}議席`], ['1年の交付金', give(1), `${wait12()}か月後の1月から`], ['一体感', '−2.5', `いま ${Math.round(s.unity)}`]])}${key('poach', 0, '会って、入党の話をする', q.why || '党への期待と信頼を見て、本人が決める', { off: q.why, cls: 'main huge' })}`; },
            join: () => { const sp = (s.splits || []).map((x, i) => ({ i, ...R.rejoinView(s, i) })), back = sp.length ? `<div class="back2"><b>分かれた党と、もう一度合流する</b>${sp.map(x => key('rejoin', x.i, `${date(x.m)}に分かれた党`, x.why || `${yen(x.cost)}　${x.n ? `議員+${x.n}・` : ''}支部+${x.off}・一体感−6`, { off: x.why })).join('')}</div>` : ''; const l = R.MINIS.map(x => ({ ...R.mini(s, x.id), done: s.merged.includes(x.id), w: R.mergeWhy(s, x.id) })); if (mini === null) mini = (l.find(x => !x.done) || l[0]).id; const x = l[mini]; return `${back || cashBar(x.cost)}<div class="plates">${l.map(q => `<button data-act="mini" data-v="${q.id}" class="${q.id === mini ? 'on' : ''} ${q.done ? 'done' : q.w ? 'lock' : ''}"><b>${q.name}</b><span>${q.done ? '合流ずみ' : q.seats + '議席'}</span></button>`).join('')}</div>${facts([['1年の交付金', give(x.seats), '次の1月から'], ['一体感', `−${x.unity}`, `いま ${Math.round(s.unity)}`], ['代表の自由', '減る', `党内の支持に −${Math.round(x.depend * 0.6)}`]])}<p class="note">${pref(x.pref).name}を中心に支部 <b>+${x.offices}</b></p>${sold('merge', x.cost, x.w, `${x.name}と合流する`, 'main huge', mini)}`; },
            deal: () => { const free = [0, 1, 2].filter(i => !R.dealWhy(s, i)); if (k === null) k = s.deal ? s.deal.k : free[0] ?? 1; const m = Math.max(1, R.dealMax(s)); dn = Math.min(dn, m); const w = R.dealWhy(s, k), z = copy(); z.deal = { k, n: dn }; return `<p class="note">次の総選挙で、同じ数の区を譲り合う</p><div class="plates">${R.RIVALS.map((r, i) => `<button data-act="k" data-v="${i}" class="${i === k ? 'on' : ''} ${R.dealWhy(s, i) ? 'lock' : ''}"><b>${r.name}</b><span>${s.ruling.includes(i) ? '与党' : '野党'}</span></button>`).join('')}</div>${m > 1 && !w ? `<div class="many"><span>譲り合う区</span>${reel(dn)}${slide('dn', dn, 1, m, 1, '譲り合う区の数')}</div>` : ''}${facts([['いま選挙なら', bigger(seatsOf(z) - seatsOf(s)), '議席'], ['一体感', `−${Math.round(4 + dn * 0.15)}`, `いま ${Math.round(s.unity)}`], ['政策への信頼', '−2%', `いま ${pct(s.trust)}`]])}${key('deal', 0, s.deal ? `${R.RIVALS[s.deal.k].name}と${s.deal.n}区で調整ずみ` : `${dn}区で調整する`, w || '', { off: w, cls: 'main huge' })}`; },
            fall: () => { const ru = s.ruling || [], over = R.side(s) - 232, sw = R.splitWhy(s), sc = R.splitCost(s), poor = !sw && s.cash < sc, w = R.censureWhy(s); return `${!s.gov && !s.ally && (!sw || w) ? cashBar(sc) : ''}<div class="cab ${s.gov || w ? '' : 'slim'}"><span>いまの政権　<b>${ru.map(i => R.RIVALS[i].name).join('＋') || 'なし'}</b></span><div class="groove"><div class="us">${ru.map(i => `<i style="width:${s.riv[i].seats / R.C.TOTAL * 100}%;background-color:${R.RIVALS[i].color}"></i>`).join('')}</div><u></u></div><p class="note">${s.gov ? '自分の政権です。解散は官邸で決めます' : over > 0 ? `与党は過半数より<b>${over}人</b>多い` : '<b class="red">与党が過半数を割っている</b>'}</p></div>${s.gov ? '' : `${w ? '' : (v => `<div class="ayes"><p>賛成の見込み<span>可決に${v.need}人　自分${v.mine}人</span></p>${v.list.map(x => `<div><b>${x.name}</b><span>${x.seats}人</span><i><u style="width:${x.p * 100}%;background:${R.RIVALS[x.k].color}"></u></i><em>${pct(x.p)}</em></div>`).join('')}<p class="sum">可決の見込み <b>${pct(v.p)}</b><span>否決なら党の勢いが下がる</span></p></div>`)(R.censureView(s))}${s.ally ? key('leaveRuling', 0, '連立を抜ける', `毎月${yen(s.ally)}の寄付がなくなる`, { cls: 'gold' }) : sw && !w ? '' : key('split', 0, '連立の一党と政策協議をする', sw || `${yen(sc)}${poor ? '　資金が足りない' : ''}`, { off: sw || (poor ? '資金が足りない' : false), cls: 'gold', cost: sc })}${key('censure', 0, '内閣不信任案を提出する', w ? esc(w) : `可決なら2か月後に総選挙。いまの予想は${Math.round(e.seats)}議席`, { off: w, cls: 'main huge' })}`}`; } }[tab]();
          return `<div class="hall">${hemi(Math.round(e.seats))}<div class="hallno">${reel(s.seats)}<span>議席</span></div></div><div class="now2">${whyAt('seats', `いま選挙なら <b>${Math.round(e.seats)}</b>`)}<span>参議院 <b>${up}</b></span><span>過半数 <b>233</b></span></div>${desk([['pull', 'peg', '入党'], ['join', 'join', '合流'], ['deal', 'swap', '候補調整'], ['fall', 'tear', '不信任案']], tab, 'diet')}<div data-k="${tab}">${body}</div>`; },
        on(act, v) { if (act === 'desk') { tab = v; API.refresh(); } if (act === 'dn') { dn = +v; API.refresh(); } if (act === 'k') { k = +v; API.refresh(); } if (act === 'mini') { mini = +v; API.refresh(); } if (act === 'podds') API.why($('pan').querySelector('[data-act=podds]'), '応じる見込みの内訳', R.poachView(G.s).parts.filter(x => Math.round(x.v * 100)).map(x => ({ label: x.label, v: (x.v < 0 ? '−' : '+') + Math.round(Math.abs(x.v) * 100) + '%' })), null); if (act === 'poach') { const c = G.s.seats; if (!G.act('poach')) { const ok = G.s.seats > c; API.sound(ok ? 'bell' : 'tap'); wire(ok ? '議員が1人、入党しました' : '「いまの党に残ります」との返事でした', ok ? 'good' : ''); } } if (act === 'merge' && !G.act('merge', mini)) API.sound('bell'); if (act === 'rejoin' && !G.act('rejoin', +v)) { API.sound('bell'); wire('分かれていた仲間が、党に戻りました', 'good'); } if (act === 'deal') G.act('deal', k, dn); if (act === 'split' && !G.act('split')) wire('協議がまとまり、与党が過半数を割りました', 'good'); if (act === 'leaveRuling') G.act('leaveRuling'); if (act === 'censure') { const no = G.act('censure'); if (no) { API.close(); const i = no.indexOf('。'); return herald(no.slice(0, i), no.slice(i + 1)); } API.close(); herald('内閣不信任案を可決', '内閣は衆議院の解散を選んだ。総選挙は2か月後に行われる。'); } } }); },
    built(h) { const t = { road: '道路', rail: '鉄道', school: '学校', hospital: '病院', factory: '工場', base: '基地', power: '発電所', house: '住宅' }[h.type || h.what]; if (t && h.point) hop(h.point, t, 'good'); },
  };
  const FLAG = { grow: '経済成長を優先', edu: '教育を無償に', tax: '消費税を下げる', care: '社会保障を厚く', def: '防衛力を強める', peace: '防衛費を抑える' };
  const spines = (attr, on, cur) => `<div class="shelf">${Object.keys(R.POLICY).map(k => `<button ${attr} data-v="${k}" class="${k === on ? 'on' : ''} ${k === cur ? 'now' : ''}" aria-pressed="${k === on}"><i>${IC[k]}</i><span>${FLAG[k]}</span></button>`).join('')}</div>`;

  // ---- 上の計器盤。いつも見えるのは、立場、議席、資金、支持の4つ ----
  let house = 'low';
  const groove = (seats, ghost) => { const p = parties(), x = n => clamp(n / R.C.TOTAL * 100, 0, 100); return `<div class="groove"><div class="foe">${p.foe.map(([n, c]) => `<i style="width:${x(n)}%;background-color:${c}"></i>`).join('')}</div><i class="ghost" style="width:${x(ghost)}%"></i><div class="us"><i class="me" style="width:${x(seats)}%"></i>${p.ally.map(([n, c]) => `<i style="width:${x(n)}%;background-color:${c}" class="ally"></i>`).join('')}</div><u></u></div>`; };
  const partiesUp = () => { const p = partner(), u = G.s.upper || { me: 0, riv: [0, 0, 0] }, one = k => [u.riv?.[k] || 0, R.RIVALS[k].color, k]; return { me: u.me || 0, ally: p.map(one), foe: R.RIVALS.map((_, k) => k).filter(k => !p.includes(k)).map(one) }; };
  const grooveUp = () => { const p = partiesUp(), x = n => clamp(n / 248 * 100, 0, 100); return `<div class="groove"><div class="foe">${p.foe.map(([n, c]) => `<i style="width:${x(n)}%;background-color:${c}"></i>`).join('')}</div><div class="us"><i class="me" style="width:${x(p.me)}%"></i>${p.ally.map(([n, c]) => `<i style="width:${x(n)}%;background-color:${c}" class="ally"></i>`).join('')}</div><u></u></div>`; };
  // 上の盤は、ふだんは党名・お金・月・議席だけ。党名を押すと、全部の数字を出す
  let wide = false, lensOn = false; try { wide = localStorage.getItem('poliparty-wide') === '1'; } catch {}
  function top() {
    document.body.classList.toggle('mini', !wide);
    const s = G.s, p = R.profit(s), e = R.plan(s, 0, 0), left = Math.max(0, s.vote - s.m), al = alliance(), more = R.C.MAJ - s.seats - al, dry = fc().cash.findIndex(x => x < 0), bad = s.cash < 0 || (dry >= 0 && dry < 4);
    const up = upMe(), upAl = partner().reduce((t, k) => t + (s.upper?.riv?.[k] || 0), 0), moreUp = 125 - up - upAl, nextUp = Math.max(0, R.nextUpper(s) - s.m);
    const bandHtml = house === 'up'
      ? `<div class="band up" data-k="up"><b class="few">${up}<small>参院</small></b>${grooveUp()}<div class="cap"><span class="seat-sw"><span>参院 ${reel(up)}議席${upAl ? ` <b>+${upAl}</b>` : ''}</span><button class="house-btn" data-hud="house" aria-label="衆議院に戻す">参</button></span><span class="mid">${moreUp > 0 ? `過半数まで <b>${moreUp}</b>` : moreUp ? `過半数より <b>${-moreUp}</b>` : '<b>過半数125</b>'}</span><span>参院選 <b>${nextUp}</b>か月後</span></div></div>`
      : `<div class="band" data-k="low"><b class="few">${s.seats}<small>議席</small></b>${groove(s.seats, Math.round(e.seats))}<div class="cap"><span class="seat-sw">${whyAt('seats', `${reel(s.seats)}議席${al ? ` <b>+${al}</b>` : ''}`)}<button class="house-btn" data-hud="house" aria-label="参議院を見る">衆</button></span><span class="mid">${more > 0 ? `過半数まで <b>${more}</b>` : more ? `過半数より <b>${-more}</b> 多い` : '<b>ちょうど過半数</b>'}</span>${whyAt('share', `党の支持 <b>${(e.pr * 100).toFixed(1)}%</b>`)}</div></div>`;
    draw($('top'), `<button class="plate" data-hud="wide" aria-expanded="${wide}" aria-label="党の数字をくわしく見る"><h1 class="${s.party.length > 7 ? 'long' : ''}">${esc(s.party)}</h1><em class="${s.gov ? 'rule' : ''}">${s.gov ? '与党' : s.ally ? '連立' : '野党'}</em></button>
<button class="cal ${left <= 2 ? 'soon' : ''}" data-hud="cal" aria-label="暦。押すと、これからの1年"><b>${s.m % 12 + 1}<small>月</small></b><div><span>${2027 + Math.floor(s.m / 12)}年</span><span>${(x => `${x.name}まで<b>${x.n}</b>か月`)(PU() && left > 2 ? PARTYUI.next(s) : { name: '総選挙', n: left })}</span></div></button>
<button class="till ${bad ? 'bad' : ''} ${p < 0 ? 'less' : 'gain'}" id="cash" data-why="profit" aria-label="資金と毎月の収支。押すと内訳">${reel(yen(s.cash))}<span class="${p < 0 ? 'dn' : 'up'}">毎月 ${plus(p)}</span></button>
<div class="tape ${pan && G.speed ? 'held' : ''}" role="group" aria-label="時間">${[['stop', '止める'], ['play', '進める'], ['fast', '早送り']].map(([k, t], i) => `<button data-hud="pace" data-v="${i}" class="${G.speed === i ? 'on' : ''}" aria-pressed="${G.speed === i}" aria-label="${t}">${IC[k]}</button>`).join('')}</div>
${bandHtml}`);
    document.body.classList.toggle('warn', !!bad); draw($('alarm'), bad ? `<button data-hud="help">${s.cash < 0 ? `資金不足　あと${Math.max(1, 4 - s.short)}か月` : `${dry}か月後に資金不足`}</button>` : '');
    document.body.classList.toggle('ruling', !!s.gov); document.body.classList.toggle('surge', !!s.surge); topH = $('top').offsetTop + $('top').offsetHeight + (small() ? 2 : 6); document.documentElement.style.setProperty('--top', topH + 'px'); syncInset();
  }
  // 地図の見方。同じ地図の色だけを変える
  let mode = 0; const hasInd = () => !!(G.s?.gov || (G.s?.industry || []).some(Boolean));
  const VIEWS = [['全国の情勢', '色は、いちばん票の多い党'], ['自分の票', '濃いほど得票率が高い。30%で最も濃い'], ['支部と議員', '濃い県ほど、支部と地方議員が多い'], ['産業', '<i style="--c:#12a57a"></i>成功　<i style="--c:#f5bf4a"></i>建設中　<i style="--c:#e27a80"></i>失敗']];
  const mix2 = (a, b, k) => '#' + [1, 3, 5].map(i => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - k) + parseInt(b.slice(i, i + 2), 16) * k).toString(16).padStart(2, '0')).join('');
  function tint(quick = false) { if (mode === 3 && !hasInd()) mode = 0; W.customPaint = mode > 0; if (!mode || night || title || !W.paint) return; const s = G.s, pale = '#e9eff4', v = mode === 1 ? R.PREFS.map((_, a) => R.shares(s, a)[0]) : null;
    R.PREFS.forEach((q, a) => { const me = s.p[a].me, j = s.industry?.[a]; W.paint(a, mode === 1 ? (W.voteShade ? W.voteShade(v[a]) : mix2(pale, '#0b8f68', clamp(v[a] / 30, 0, 1))) : mode === 2 ? mix2(pale, '#2f5fd0', clamp(me.off / q.n * 0.6 + me.loc / q.n / 6 * 0.4 + (me.off ? 0.12 : 0), 0, 1)) : !j ? pale : j.st === 'win' ? '#12a57a' : j.st === 'half' ? '#8fc95a' : j.st === 'lose' ? '#e27a80' : '#f5bf4a', quick); }); }
  function side() {
    if (mode === 3 && !hasInd()) mode = 0;
    const far = G.view.level === 'japan', maxMode = hasInd() ? 3 : 2;
    draw($('foot'), `<button class="globe ${far ? 'far' : ''}" aria-label="${far ? '本拠地へ' : '日本全体へ'}" data-hud="${far ? 'home' : 'japan'}">${far ? IC.hq : IC.japan}<span>${far ? '本拠地' : '日本全体'}</span></button>${G.view.level === 'nagata' ? '' : `<button class="layers ${mode ? 'on' : ''}" data-hud="lens" aria-expanded="${lensOn}" aria-label="地図の見方"><svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5"/></svg></button>${!lensOn ? (mode ? `<span class="lens-now">${VIEWS[mode][0]}</span>` : '') : `<div class="lens">${VIEWS[mode][1] ? `<p>${VIEWS[mode][1]}</p>` : ''}<div><b>${VIEWS[mode][0]}</b>${slide('mode', mode, 0, maxMode, 1, '地図の見方', 'notch')}</div></div>`}`}`);
    document.body.classList.toggle('opn', OPENING.on(G.s)); draw($('medal'), [['diet', '国会'], ['cabinet', '官邸'], ['hq', '本部'], ['bank', '銀行'], ['studio', '発信'], ['guild', '団体'], ['institute', '政策']].filter(([k]) => (OPENING.on(G.s) ? OPENING.can(G.s, k) : G.s.guide !== 2 || k === 'hq')).map(([k, t]) => `<button data-hud="visit" data-v="${k}" class="${OPENING.on(G.s) && OPENING.step(G.s) === 'see' && [OPENING.cur(G.s)?.at?.[0], OPENING.cur(G.s)?.go].includes(k) ? 'fresh' : ''}"><i>${IC[k]}</i><span>${t}</span></button>`).join(''));
  }
  // ---- 秘書官のメモ。答えではなく、判断の材料を1件だけ ----
  // 予想と結果の差が、どこから来たか。いちばん大きい所を1行で
  // ふだんの予想（全国の名簿・資金がそろった時）より減った理由
  let usual = 0, mainly = false; function gapOf(g) {
    const e = g.end; if (!hoped || g.skip) return ''; const less = usual - e.total, l = []; if (less < 1) return '';
    if (e.lists && e.lists.length < 11) l.push(`比例の名簿を出せたのは11ブロックのうち${e.lists.length}`); if (e.only < 0.995) l.push(`資金が足りず、運動は予定の${Math.round(e.only * 100)}%`); if (mainly && e.pr < hoped.pr) l.push('発信が中心の党は、直前の空気で票が大きく動く'); if (!l.length) return '';
    return `ふだんの予想${usual}議席より少ないのは、${l.slice(0, 2).join('。')}`;
  }
  let hoped = null; function reasonOf(g) {
    const e = g.end, p = hoped; if (!p || g.skip) return ''; const d = e.total - Math.round(p.seats); if (!d) return '予想どおりの結果でした'; const pr = e.prSeats - p.prSeats, smd = d - pr, up = d > 0, k = e.riv.map((v, i) => v - p.riv[i]).reduce((b, v, i, l) => ((up ? -v : v) > (up ? -l[b] : l[b]) ? i : b), 0), n = Math.abs(d), P = x => (x * 100).toFixed(1) + '%';
    return `予想より${n}議席${up ? '多い' : '少ない'}。${(up ? pr >= smd : pr <= smd) ? `比例の得票が${P(p.pr)}の見込みから${P(e.pr)}に` : `接戦の小選挙区で${R.RIVALS[k].name}に${up ? '競り勝った' : '競り負けた'}`}`;
  }
  // 最初の3手。本拠地の県 → 代表の予定 → 時間を進める。1つずつ光らせ、ほかの物は出さない
  const first = () => { const s = G.s, h = s.home; return R.openWhy(s, h) && R.bestPref(s) >= 0 ? R.bestPref(s) : h; }; // 本拠地のすべての区に支部がある県では、次によい県を案内する
  const GUIDE = [null, () => ({ text: `まず、${first() === G.s.home ? '本拠地の' : ''}${pref(first()).name}に支部を置く`, facts: ['光っている県を押す', '支部が党員と候補者を集める'], cta: `${pref(first()).name}を開く`, go: () => { const a = first(); if (a !== G.s.home) W.go('near', a); P.pref({ area: a }); } }), () => ({ text: '次に、代表の最初の予定を決める', facts: ['街頭演説をすると、党の名前が広まる'], cta: '予定を決める', go: () => DRIVEUI.open() }), () => ({ text: '時間を進める', facts: ['上の三角を押すと、月が進む', '大事な時は止まる'], cta: '進める', go: () => G.pace(1) })];
  // 序盤の一本道の案内。いまする事を1つだけ言う。順番は opening.js
  const FIRST = [null,
    () => ({ text: `まず、${pref(first()).name}に支部を置きましょう`, facts: [], cta: `${pref(first()).name}に置く`, go: () => plant(first()) }),
    () => ({ text: '来月、代表は何をしますか', facts: [], cta: '予定を決める', go: () => DRIVEUI.open() }),
    () => { const s = G.s; return { text: OPENING.first(s) && s.lastVote < 0 ? '2月は、総選挙です' : OPENING.first(s) && s.m < 3 ? '次は、4月の統一地方選です' : '今月の用事は済みました', facts: [], cta: '進める', go: () => G.pace(1) }; },
    null,
    () => { const x = OPENING.cur(G.s); return x && { text: x.t, facts: [], cta: x.cta, go: () => { if (x.id === 'drive') return DRIVEUI.open(); if (x.id === 'vow') return pledge(); if (x.go) return GOVUI.go(x.go); if (x.id === 'pref') return P.pref({ area: first() }); visit(...x.at); } }; }];
  // 案内は、どの手が先でも進む。3か月たつか、支部を2つ増やすか、総選挙を終えたら必ず終わる。保存から再開しても、党のいまの形から決め直す
  const START = 2; function guideNow() { const s = G.s; if (OPENING.on(s)) return steps({ go: 3, branch: 1, see: 5 }[OPENING.step(s, G.speed > 0)] || 0); if (!s?.guide) return; const d = s.guided || {}; steps(s.m >= 3 || R.offices(s) >= START + 2 || s.lastVote > 0 || s.called || s.gov || s.over || d.time ? 0 : !d.open && R.offices(s) <= START ? 1 : !d.eff ? 2 : 3); }
  const guided = k => { if (OPENING.on(G.s)) { OPENING.met(G.s, { open: 'branch', eff: 'drive' }[k] || k); return guideNow(); } if (!G.s.guide) return; G.s.guided = { ...(G.s.guided || {}), [k]: 1 }; guideNow(); };
  let taught = ''; const steps = n => { const x = n === 5 && OPENING.cur(G.s)?.id || ''; if ((G.s.guide || 0) === n && taught === x) return; taught = x; G.s.guide = n; hinted = null; if (!title && !night) { side(); advise(); } };
  function lead() { guideNow(); const n = !title && !night && G.s?.guide || 0; for (const i of [1, 2, 3, 4, 5]) document.body.classList.toggle('g' + i, n === i); if (n === 1 && !pan && !OPENING.on(G.s)) { const q = W.toScreen(W.anchor[first()]); $('beacon').hidden = !q.ok; $('beacon').style.transform = `translate(${q.x}px,${q.y}px)`; } else $('beacon').hidden = true; }
  function hint() {
    if (G.s.turn && PU()) return { text: `${R.turnView(G.s).title}　答え待ち`, facts: ['答えるまで時間は進まない'], go: () => PARTYUI.turn() };
    if (OPENING.on(G.s)) return G.s.gov && (G.s.guide === 3 || GOVUI.next(G.s)?.[3]) ? null : FIRST[G.s.guide]?.() || null; if (G.s.guide) return GUIDE[G.s.guide]();
    const s = G.s, low = look(), room = Math.max(0, R.cap(s)), all = s.seats + upMe(), best = R.bestPref(s), left = s.vote - s.m, old = s.hist[s.hist.length - 7]?.[4];
    if (s.surge && s.cash >= 0) { const e = s.surge.until - s.m, g = !!(s.got || {}).ready, b = (s.bets || []).find(x => x.id === 'ready'); return { text: `発信に追い風。あと${e}か月`, facts: [`総選挙まで ${left}か月${left > e ? '（追い風の後になる）' : ''}`, `全国の候補者名簿 ${g ? 'ある' : b ? `あと${b.end - s.m}か月` : 'ない'}`, `いま立てられる区 ${pct(R.readyRun(s))}`], go: () => visit('hq', 'plan') }; }
    if (s.cash < 0 || (low.dry >= 0 && low.dry < 7)) return { text: '資金の見通しが厳しくなっています', facts: [`最も苦しい月 ${low.at}か月後 ${yen(low.low)}`, `借りられる額 ${yen(room)}`, `毎月の収支 ${plus(R.profit(s))}`], go: () => visit(room >= 100 ? 'bank' : 'hq', 'power') };
    const g = API.advice?.(s); if (g) return s.gov ? null : g;
    if (left <= 6 && left > 0) { const p = R.plan(s, 0, 0); return { text: `総選挙まで${left}か月です`, facts: [`支部の候補だけで ${yen(p.cost)}`, `ほかに立てられる人 ${R.runMax(s)}人、1人${yen(R.C.RUN)}`, `手元 ${yen(s.cash)}、借りられる額 ${yen(room)}`], go: () => visit('bank') }; }
    if (PU() && !s.planks && (s.gov || (s.m > 1 && left <= 18))) return { text: `${s.gov ? '政権公約' : '公約'}をまだ発表していません`, facts: [`総選挙まで ${left}か月`, '評価が高いと得票が増える'], go: () => planks() };
    if (!s.gov && !R.censureWhy(s)) return { text: '不信任案を出せる情勢です', facts: [`可決の見込み ${pct(R.censureView(s).p)}`, `与党 ${R.side(s)}人、過半数は233`, `いま選挙なら ${Math.round(seatsOf(s))}議席`], go: () => visit('diet', 'fall') };
    if (s.chief - s.m <= 12 && R.chiefOdds(s) < 0.8) return { text: `代表選は${date(s.chief)}です`, facts: [`続けられる見込み ${pct(R.chiefOdds(s))}`, `党内の支持 ${Math.round(s.backing)}、一体感 ${Math.round(s.unity)}`], go: () => visit('hq', 'face') };
    if (R.nextLocal(s) - s.m <= 4) { const n = R.unifiedRun(s); return { text: `統一地方選まで${R.nextLocal(s) - s.m}か月です`, facts: [`いまの力の入れ方では ${n}人を擁立`, `費用 ${yen(n * R.C.CAND)}、資金 ${yen(s.cash)}`, '当選した議員が党員を集める'], go: () => visit('hq', 'power') }; }
    if (all > 0 && !R.qualified(s)) return { text: `国政政党の要件まであと${5 - all}人です`, facts: [`いま ${reqText(s)}`, '5人か、国政選挙の得票2%で満たす', `交付金 年${yen(R.grantOf(5, s.share))}`, `次の1月1日まで${wait12()}か月`], go: () => visit('diet', 'pull') };
    if (old !== undefined && s.hope > old + 2 && s.tired < 0.2) return { text: '党への期待が伸びています', facts: [`半年前 ${Math.round(old)} → いま ${Math.round(s.hope)}`, `呼びかけで見込む寄付 ${yen(R.appealGot(s))}`, `寄付疲れ ${pct(s.tired)}`], go: () => visit('studio', 'give') };
    if (s.people < 1) return { text: '候補者になれる人がいません', facts: [`公募 1人${yen(R.hireCost(s))}`, `毎月の増え方 ${R.why(s, 'people').reduce((t, x) => t + x.v, 0).toFixed(1)}人`], go: () => visit('institute', 'hire') };
    if (PU() && R.staffMax(s) > Object.keys(s.staff || {}).length) return { text: '執行部に空きがあります', facts: [`置ける役 ${R.staffMax(s)}、いま ${Object.keys(s.staff || {}).length}`, '置くと、その仕事を代わりに進める'], go: () => visit('hq', 'staff') };
    if (s.m < 12 && best >= 0 && s.cash > R.openCost(best) * 3) { const u = R.unit(s, best); return { text: `${pref(best).name}に支部を置く場合`, facts: [`費用 ${yen(u.cost)}、育つと毎月 ${plus(u.month)}`, `県の比例の票 ${bigger(u.votes)}%`, `候補者になれる人 ${Math.floor(s.people)}人`], go: () => { W.go('near', best); P.pref({ area: best }); } }; }
    { const x = typeof DRIVEUI !== 'undefined' && DRIVEUI.hint(); if (x) return x; }
    return null;
  }
  // 地図を隠さないよう、スマホと寄った時は1行にたたむ。押すと開き、もう一度押すとその場所へ
  let hinted = null, hintAt = -9, told = '', unfold = false, met = false, saidT = 0, quiet = false; const folded = () => !unfold && !G.s.guide && !G.s.turn && (met || small() || G.view.level !== 'japan');
  function advise() { const el = $('advice'); if (!G.s || title || night || G.s.over || G.s.called || pan) { el.hidden = true; return; } if (G.s.m !== hintAt || !hinted || G.s.turn) { hinted = hint(); hintAt = G.s.m; } el.hidden = !hinted; if (!hinted) return; if (told !== hinted.text.replace(/\d/g, '')) { told = hinted.text.replace(/\d/g, ''); unfold = false; met = knows('memo:' + told); learn('memo:' + told); quiet = met; clearTimeout(saidT); saidT = setTimeout(() => { quiet = true; advise(); }, 9000); } /* 吹き出しは、初めての話の時に少しの間だけ。あとは秘書の画面で読める */ if (quiet && !unfold && !G.s.guide && !G.s.turn) { el.hidden = true; return; } const f = folded(); el.classList.toggle('fold', f); el.setAttribute('aria-expanded', !f); draw(el, f ? `<button class="adv-fold" data-hud="advunfold"><b>${esc(hinted.text)}</b></button>` : `<b>${esc(hinted.text)}</b>${(hinted.facts || []).map(q => `<span>${esc(q)}</span>`).join('')}<button class="adv-go" data-hud="advgo">${esc(hinted.cta || 'くわしく見る')}</button>`); }

  // ---- 電報のような知らせ。押すと現地へ ----
  const wires = []; let wiring = 0, wireT = 0;
  let tapped = -1e9; document.addEventListener('click', () => { tapped = now(); }, true);
  function wire(text, tone = '', to = null, rec = null) { const tap = now() - tapped < 60; if (!tap) API.note?.(text, tone === 'big' ? 'good' : tone, to, rec); if (!tap && tone !== 'bad' && tone !== 'big') return; if (tone === 'big') tone = 'good'; if (wires.length > 2) wires.shift(); wires.push({ text, tone, to }); if (!wiring) nextWire(); }
  function nextWire() { clearTimeout(wireT); const q = wires.shift(), el = $('wire'); if (!q || title || night) { wiring = 0; el.hidden = true; return; } wiring = 1; el.hidden = false; el.className = q.tone; el.innerHTML = `<span>${esc(q.text)}</span>${q.to ? '<b>見る</b>' : ''}`; el.onclick = () => { API.sound('tap'); nextWire(); q.to?.(); }; el.style.animation = 'none'; void el.offsetWidth; el.style.animation = ''; wireT = setTimeout(nextWire, q.to ? 5200 : 3800); }
  const at = a => () => { W.go('near', a); P.pref({ area: a }); };
  const SAY = {
    surge: e => (e.on ? null : ['発信への追い風がおさまりました', '']), work: e => [e.ok ? `閣内で担当した仕事が成果を上げました。実績は${pct(e.now)}` : `閣内で担当した仕事は、この半年ではまとまりませんでした。実績は${pct(e.now)}`, e.ok ? 'good' : 'bad'],
    rate: e => [`金利が${e.up ? '上がり' : '下がり'}ました。基準は年${e.now}%`, e.up ? 'bad' : 'good'], good: e => !e.again && [['発信した政策が話題になり、党の知名度が上がりました', '動画の解説が広まり、党の知名度が上がりました', '討論番組での受け答えが好評で、党の知名度が上がりました', '街頭演説の様子が広まり、党の知名度が上がりました'][G.s.m % 4], 'good'], bad: e => !e.again && [['発言への批判が広がり、党の勢いが下がりました', '投稿の数字に誤りが見つかり、党の勢いが下がりました', '討論での受け答えに批判が出て、党の勢いが下がりました', '候補者の発言が問題になり、党の勢いが下がりました'][G.s.m % 4], 'bad'], thrift: e => [`会計の見直しで、この1年に${API.yen(e.n)}の費用が浮きました`, 'good', () => visit('hq', 'staff')],
    call: () => ['銀行への返済が3か月とどこおっています。10か月続くと党を続けられません', 'bad', () => visit('bank')], due: e => [`支援者に${yen(e.n)}を返しました`, ''], late: e => [`支援者への返済${yen(e.n)}を半年のばしました。金利が上がります`, 'bad'], red: () => ['資金が不足しています。4か月つづくと財政が行き詰まります', 'bad', () => visit('bank')],
    leave: e => [`党の方針をめぐり、議員${e.n}人が離党しました`, 'bad', () => visit('hq', 'face')],
    rift: e => [`党内の亀裂が広がっています。いちばんの理由は「${e.by}」です`, 'bad', () => visit('hq', 'face')], recall: e => [`収入の見込みが落ち、銀行が${yen(e.n)}分の早い返済を求めています`, 'bad', () => visit('bank')],
    chief: e => (e.ok ? [`代表選で信任されました（見込みは${pct(e.p)}でした）`, 'good'] : null),
    upper: e => (e.ran ? [`参院選で${e.won}人当選。参議院は${e.was}人から${e.now}人に`, e.now > e.was ? 'good' : ''] : ['参院選。資金が足りず、候補を立てられませんでした', 'bad']), split: e => [`${R.RIVALS[e.k].name}が連立を離れ、与党が過半数を割りました`, 'big', () => visit('diet', 'fall')],
  };
  function happen(e) {
    if (e.type === 'called') { const s0 = G.s, go = () => { if (G.s !== s0 || !s0.called || pan?.id === 'ballot' || night) return; if (API.rested(400)) return ballot(); setTimeout(go, 300); }; return go(); } /* 投票の準備は、ほかの画面が閉じるまで必ず待つ */ if (e.type === 'broke' || (e.type === 'chief' && !e.ok)) return setTimeout(ending, 400);
    if (['local', 'party', 'spotEnd'].includes(e.type) || (e.type === 'upper' && !G.s.gov)) return; // 結果の盤は resultui.js
    if (e.type === 'rival') { if (G.view.level === 'near' && G.view.area === e.area) hop(W.anchor[e.area], `${R.RIVALS[e.k].name}が${{ local: '地方議員を増やす', branch: '支部を増やす', voice: '発信を強める' }[e.how] || '活動を強める'}`, 'bad'); return; }
    if (e.type === 'scandal') return tally(e); if (e.type === 'dissolve') return API.later(() => herald('衆議院を解散', `${R.RIVALS[e.k].name}を中心とする内閣が衆議院を解散した。総選挙は2か月後に行われる。`));
    const t = SAY[e.type]?.(e); if (t) { wire(...t); if (t[1] === 'bad') API.sound('bad'); if (t[1] === 'big') API.sound('good'); }
  }
  // 与党の間は、支部のできごとを1月にまとめて知らせる。大きな崩れだけはすぐに
  let moved = 0; function tally(e) { const s = G.s, mine = s.p[e.area].me.off; hop(W.anchor[e.area], '党員 −25%', 'bad'); if (s.gov && mine < R.offices(s) * 0.12) { moved++; return; } API.sound('bad'); wire(`${pref(e.area).name}で党の不祥事。党員が減りました`, 'bad', at(e.area)); }
  function yearly() { if (G.s.m % 12 || !moved) return; wire(`この1年、支部の不祥事は${moved}件。いま支部${R.offices(G.s)}か所`, '', () => visit('hq', 'face')); moved = 0; }
  // 解散のような大きな知らせ。時間を止めて新聞の1面で出す
  function herald(head, text) { const p = G.speed; G.pace(0); API.sound('don'); API.open('herald', { big: true, fixed: true, skin: 'news', title: '速報', html: `<h3>${head}</h3><p class="lead">${text}</p><div class="facts"><div>${reel(Math.round(seatsOf(G.s)))}<span>いまの予想議席</span></div><div>${reel(yen(G.s.cash))}<span>手元の資金</span></div></div>${key('ok', 0, '選挙の準備に入る', '', { cls: 'main huge' })}`, on(act) { if (act === 'ok') { API.close(); G.pace(Math.min(1, p)); } } }); }
  // 毎月の収入は、上の資金の数字が増える動きだけにする（出来事の硬貨は acted で出す）
  function month() {
    yearly(); if (title || night || pan) return; bump();
  }
  const bump = () => { $('cash')?.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.02)' }, { transform: 'scale(1)' }], 160); };
  let run = 0, ranAt = -1e9; // 続けて支部を置くと、音が1段ずつ上がる
  function acted(e) {
    if (!e.ok) { if (e.why) { wire(e.why, 'bad'); API.sound('bad'); } return; } if (title || night) return; hinted = null; if (e.name.startsWith('gov:')) return;
    const v = ['openAt', 'closeAt', 'setFocus'].includes(e.name) ? W.anchor[e.args[0]] : pan?.at && !pan.big ? vec(pan.at) : null;
    if (v) { if (Math.abs(e.cash) >= 1) hop(v, plus(e.cash), e.cash > 0 ? 'good' : 'bad'); if (e.seats > 0) hop(v, `議席 +${e.seats}`, 'good'); if (e.name === 'openAt') hop(v, `支部 +${e.args[1] || 1}`, 'good'); }
    if (e.name === 'openAt') { run = now() - ranAt < 8000 ? run + 1 : 0; ranAt = now(); API.sound('build'); API.sound('combo', run); } else if (e.cash > 0) API.sound('coin');
    if (e.cash > 500 && v) { const f = W.toScreen(v), t = $('cash').getBoundingClientRect(); for (let i = 0; i < 4; i++) throwTo('coin', f, { x: t.x + 34, y: t.y + 20 }, 150 + i * 70, bump); }
  }
  // ---- 投票の準備 ----
  let skipping = false;
  let side1 = 'men', table = null, blitz = 0; // 県ごとに立てる人数と、公示前の活動
  function recLineup(s, e) {
    if (Array.isArray(e)) return R.lineup(s, e);
    const out = R.PREFS.map(() => 0); let left = Math.min(Math.max(0, Math.round(+e || 0)), R.runMax(s));
    if (!left) return out;
    const order = R.PREFS.map((q, a) => ({ a, free: q.n - s.p[a].me.off, net: R.candView(s, a, out).net ?? -1e9 })).filter(x => x.free > 0).sort((x, y) => y.net - x.net);
    for (const x of order) { if (left <= 0) break; const k = Math.min(left, x.free); out[x.a] = k; left -= k; }
    return out;
  }
  function ballot() {
    if (title || night || G.s.over || !G.s.called || pan?.id === 'ballot') return; const s = G.s; if (table?.at !== s.vote) { table = { at: s.vote, l: R.PREFS.map(() => 0) }; blitz = 0; } let sent = false, skip = false, recCache = null; W.go('japan'); API.sound('bell');
    const getRec = () => { if (recCache !== null) return recCache; if (typeof COACH === 'undefined' || !COACH.field) return (recCache = false); const [e, b] = COACH.field(s), l = recLineup(s, e); return (recCache = { l, b, n: l.reduce((a, x) => a + x, 0) }); };
    if (OPENING.first(s) && s.lastVote < 0) return ballot1();
    API.open('ballot', { big: true, fixed: true, skin: 'ballot', title: '総選挙　公示',
      html() { const fix = k => R.plan(s, 0, k), base = fix(blitz), run = R.runMax(s), most = clamp(Math.floor((s.cash - base.cost) / R.C.RUN), 0, run); const p = R.plan(s, table.l, blitz), extra = p.extra, room = Math.floor(Math.max(0, R.cap(s)) / 100) * 100, n = Math.round(p.seats), all = R.C.SMD, cells = 24, own = Math.max(1, Math.round(R.offices(s) / all * cells)), on = Math.round((R.offices(s) + extra) / all * cells), after = s.cash - p.cost + p.back;
        const rec = getRec(), sameRec = !rec || (rec.b === blitz && rec.l.every((v, i) => v === table.l[i])), rp = !sameRec ? R.plan(s, rec.l, rec.b) : null;
        const need = clamp((run - most) * R.C.RUN, 500, room), lv = PU() && !R.listFree(s) ? R.listView(s) : null, tabs = [['men', 'peg', '候補者'], ...(lv ? [['list', 'flag', '名簿']] : []), ['blitz', 'horn', '活動'], ...(PU() ? [['vow', 'book', '公約']] : [])]; if (!tabs.some(x => x[0] === side1)) side1 = 'men';
        const body = {
          men: () => `<div class="posters">${Array.from({ length: cells }, (_, i) => `<i class="${i < Math.max(on, own) ? (i < own ? 'on own' : 'on') : ''}">${i < Math.max(on, own) ? IC.peg : `<b>${i + 1}</b>`}</i>`).join('')}</div>${PU() && run ? key('cand', 0, extra ? `支部のない区に${extra}人を立てる` : '支部のない区にも立てる', extra ? `${table.l.map((v, a) => [v, a]).filter(x => x[0]).sort((x, y) => y[0] - x[0]).slice(0, 4).map(x => pref(x[1]).name + x[0]).join('、')}${table.l.filter(v => v).length > 4 ? ' ほか' : ''}` : most ? '県ごとの損得を見て、地図で選ぶ' : `1人${yen(R.C.RUN)}。いまの資金では立てられない`, { cls: extra ? 'gold' : 'plain' }) : '<p class="note">支部のない区に立てる人がいない</p>'}${room >= 500 && most < run ? key('fill', need, `銀行から${yen(need)}借りる`, `借入の残り ${yen(s.debt)}。選挙の後に返していく`, { cls: 'plain' }) : ''}`,
          list: () => `<p class="lead">小さな党は、候補者を定数の2割以上そろえたブロックにだけ、比例の名簿を出せる</p>${key('lists', 0, lv.ids.length ? `${lv.ids.length}つのブロックに出す` : '出せるブロックがない', lv.ids.length ? lv.ids.slice(0, 5).map(i => R.BLOCKS[i].name).join('、') + (lv.ids.length > 5 ? ' ほか' : '') : '地図で、あと何人かを見る', { cls: 'plain' })}`,
          blitz: () => `<p class="lead">公示の前に、街頭や動画へ人とお金を集める</p><div class="cars">${R.BLITZ.map(k => `<button data-act="blitz" data-v="${k}" class="${k === blitz ? 'on' : ''}" aria-pressed="${k === blitz}" ${k && fix(k).cost > s.cash ? 'disabled' : ''}><span>${['なし', '少し', '中くらい', '多め'][k]}</span><small>${k ? yen(R.blitzCost(s, k)) : '0円'}</small></button>`).join('')}</div>`,
          vow: () => (s.planks ? `<p class="lead">発表した${s.gov ? '政権公約' : '公約'}　<b>評価 ${R.manifesto(s).rank}</b></p>${mine()}` : `<p class="lead">評価の高い公約は、得票を増やす</p>${planKey('plain')}`) }[side1]();
        return `${cashBar(p.cost)}${rp ? key('rec', 0, `おすすめ：${[rec.n ? `支部のない区に${rec.n}人` : '', rec.b !== blitz ? `活動を「${['なし', '少し', '中くらい', '多め'][rec.b]}」に` : ''].filter(Boolean).join('、') || '追加の候補者を立てない'}`, `このまま ${Math.round(p.seats)}議席 → ${Math.round(rp.seats)}議席、使うお金 ${yen(rp.cost)}`, { cls: 'gold' }) : ''}${desk(tabs, side1)}<div class="stage1" data-k="${side1}">${body}</div>
${s.surge ? `<p class="gustline">発信に追い風　全国の候補者名簿は<b>${(s.got || {}).ready ? 'ある' : 'ない'}</b></p>` : ''}${facts([['比例の得票率', `${(p.pr * 100).toFixed(1)}%`, extra ? `立てない時 ${(base.pr * 100).toFixed(1)}%` : `${p.prSeats.toFixed(1)}議席`], ['選挙後の交付金', `年${yen(p.grant)}`, extra ? `立てない時 ${yen(base.grant)}` : '次の選挙まで毎年'], ['選挙後の資金', yen(after), `後で戻る ${yen(p.back)}`, after < 0]])}
<div class="fore">${groove(s.seats, n)}<p>${whyAt('seats', '予想')} ${reel(n)}議席<span>いま${s.seats}　過半数${R.C.MAJ}</span></p></div>
${key('go', 0, '投票へ', p.cost > s.cash ? '資金が足りず、できる範囲の選挙になる' : `使うお金 ${yen(p.cost)}　資金 ${yen(s.cash)}`, { cls: 'main huge' })}<button class="pass ${skip ? 'sure' : ''}" data-act="skip">${skip ? `本当に見送る　${s.seats ? `いまの${s.seats}議席をすべて失う` : '議席は0のまま'}` : `今回の総選挙を見送る　費用0円、${s.seats ? `${s.seats}議席 → 0議席` : '議席は0のまま'}`}</button>`; },
      on(act, v) { if (act === 'desk') { side1 = v; API.refresh(); } if (act === 'rec') { const rec = getRec(); if (rec) { table.l = [...rec.l]; blitz = rec.b; API.sound('build'); API.refresh(); } } if (act === 'planks') { API.close(true); return planks(ballot); } if (act === 'lists') { API.close(true); return PARTYUI.lists(ballot); } if (act === 'cand') { API.close(true); return PARTYUI.cand(table.l, blitz, l => { table.l = l; ballot(); }); } if (act === 'blitz') { blitz = +v; API.refresh(); } if (act === 'fill') G.act('borrow', +v); if (act === 'skip' && !sent) { if (!skip) { skip = true; return API.refresh(); } sent = true; API.close(true); skipping = true; const why = G.vote(-1, 0); skipping = false; if (why) { wire(why, 'bad'); ballot(); } } if (act === 'go' && !sent) { sent = true; API.close(true); usual = Math.round(seatsOf(s)); hoped = R.plan(s, table.l, blitz); mainly = s.eff.media >= 3 && s.eff.media > Math.max(s.eff.local, s.eff.group, s.eff.policy); const why = G.vote(table.l, blitz); if (why) { wire(why, 'bad'); ballot(); } } } });
  }
  // はじめての総選挙。決めるのは、選挙の活動にかけるお金だけ
  // 公約を3つ決める。野党は、はじめての総選挙の前。与党は、政権が始まった翌月。決めるまで閉じない
  function pledge(then) {
    const t = PLEDGEUI.begin({}, G.s.policy); API.open('pledge', { big: true, fixed: true, skin: 'pledge', title: () => { const [q, sub] = PLEDGEUI.head(t, !!G.s.gov); return `<small>${sub}</small>${q}`; }, html: () => PLEDGEUI.html(t),
      on(act, v) { const q = PLEDGEUI.on(t, act, v); if (q === 'draw') { API.sound('tap'); API.refresh(); } if (q === 'next') { const why = G.act('setManifesto', [...t.planks]); if (why) return wire(why, 'bad'); API.sound('build'); API.close(true); then?.(); } } });
  }
  function ballot1() {
    if (!G.s.planks) return pledge(ballot1); const s = G.s, zero = R.PREFS.map(() => 0); let sent = false; blitz = 0;
    API.open('ballot', { big: true, fixed: true, skin: 'ballot', title: '<small>2月</small>はじめての総選挙', html() {
      const L = (s.folk?.list || []).filter(x => !x.h), n = Math.round(R.plan(s, zero, 0).seats);
      return `${s.planks ? `<ul class="op-vow"><li class="no">党の公約</li>${PLEDGEUI.names(s.planks).map(x => `<li>${x}</li>`).join('')}</ul>` : ''}<div class="st-list op-run">${L.slice(0, 3).map(q => { const p = FOLK.card(q); return `<span>${FACES.html(p.name)}<b>${esc(p.name)}<small>${pref(q.a).name}</small></b></span>`; }).join('')}</div>${key('go', 0, '投票へ', `予想 ${n}議席　費用 ${yen(R.plan(s, zero, 0).cost)}`, { cls: 'main huge' })}`; },
      on(act) { if (act === 'go' && !sent) { sent = true; API.close(true); usual = Math.round(seatsOf(s)); hoped = R.plan(s, zero, 0); mainly = false; const why = G.vote(zero, 0); if (why) { wire(why, 'bad'); ballot(); } } } });
  }
  // ---- 開票の夜。票の筒が積み上がり、過半数の線をこえるか ----
  const NIGHT = { take: ['政権交代', '組閣に進む'], keep: ['政権を継続', '国会に戻る'], lose: ['政権を離れる', '野党として続ける'], talk: ['連立協議へ', '協議に進む'] };
  const r0 = g => g.skip;
  const tempo = () => `<div class="tempo tape ${night?.end ? 'in' : ''}" role="group" aria-label="開票の速さ">${[['play', 'ふつう'], ['fast', '速い'], ['skip', 'すぐ結果']].map(([k, x], i) => `<button data-hud="tempo" data-v="${i}" aria-label="${x}" aria-pressed="${G.tempo() === i}" class="${G.tempo() === i ? 'on' : ''}">${IC[k]}</button>`).join('')}</div>`; // 開票の速さ。再生ボタンと同じ記号。いつでも変えられる
  function nightDraw() {
    const g = night, L = g.goal[0], y = n => clamp(n / L * 70, 0, 100), n = g.total, near = !g.end && !g.sure && n < L && n > L * 0.5, t = NIGHT[g.end?.gov];
    $('night').hidden = false; draw($('night'), `<div class="tv"><span>開票速報</span><em>${g.end || g.sure ? '確定' : g.left === undefined ? 'まもなく' : g.left > 11 ? `小選挙区　残り${g.left - 11}県` : g.left ? `比例　残り${g.left}ブロック` : '最後の議席'}</em></div><div class="score ${n >= L ? 'win' : ''} ${n > 99 ? 'big' : ''}">${reel(n)}<span>議席</span></div><div class="foes">${R.RIVALS.map((r, k) => `<span style="--c:${r.color}">${r.name}${reel(Math.round(g.foe[k]))}</span>`).join('')}</div><div class="tower ${near ? 'near' : ''} ${n >= L ? 'win' : ''}"><i style="height:${y(n)}%"></i><u style="bottom:70%"><b>${g.goal[1]} ${L}</b></u><s style="bottom:${y(g.before)}%"><b style="margin-top:${Math.abs(y(g.before) - 70) < 12 ? Math.round((y(g.before) >= 70 ? -1 : 1) * (32 - Math.abs(y(g.before) - 70) * 2.7)) : 0}px">前回 ${g.before}</b></s></div>${g.end ? `<div class="verdict"><h2>${t ? t[0] : OPENING.first(G.s) && !n ? 'はじめての総選挙を戦いました' : n > g.before ? '議席を増やしました' : n === g.before ? '議席は変わりません' : '議席を減らしました'}</h2><p>${n >= 233 ? `過半数を${n - 232}議席こえました` : r0(g) ? '総選挙を見送りました。次の選挙まで議席はありません' : g.end.gov === 'talk' || g.end.gov === 'take' ? '単独では過半数に届かず、連立が必要です' : OPENING.first(G.s) ? (n ? '国会に、はじめての議席を得ました' : '議席には届かず。党の名前は、全国に広まりました') : `過半数まであと${233 - n}議席`}</p>${reasonOf(g) && !OPENING.first(G.s) ? `<p class="cause">${reasonOf(g)}</p>` : ''}${gapOf(g) ? `<p class="cause">${gapOf(g)}</p>` : ''}${key('night', 0, t ? t[1] : '次へ', G.s.grant ? `交付金は年${yen(G.s.grant)}` : '', { cls: 'main huge' })}${tempo()}</div>` : tempo()}`); document.documentElement.style.setProperty('--verdict', `${document.querySelector('.verdict')?.offsetHeight || 0}px`); // 人の札を、結果の札の上に置く
  }
  let lastBefore = null;
  function nightOn() {
    G.on('night:start', r => { API.close(true); lastBefore = r.before; night = { total: 0, skip: skipping, before: r.before, end: null, foe: [0, 0, 0], goal: r.exp > 90 || r.before > 90 ? [233, '過半数'] : r.before < 5 && r.exp < 25 ? [5, '政党の要件'] : r.exp < 40 ? [50, '不信任案'] : [100, '3桁の議席'] }; document.body.classList.add('dark'); W.go('japan'); $('advice').hidden = $('wire').hidden = true; nightDraw(); API.sound('roll'); });
    const come = (e, v) => { if (!night) return; const g = night; g.left = e.left; e.riv?.forEach((n, k) => { g.foe[k] += n; }); const fast = G.nightRate(); if (e.seats && fast) { stack = 0; hop(v, `+${e.seats}`, 'good'); const t = document.querySelector('.tower')?.getBoundingClientRect(), f = W.toScreen(v); if (t) for (let i = 0; i < Math.min(3, e.seats); i++) throwTo('slip', f, { x: t.x + t.width / 2, y: t.y + 10 }, i * 60); } setTimeout(() => { if (night !== g || g.end) return; const was = g.total, L = g.goal[0]; g.total = Math.max(was, e.total); nightDraw(); if (g.total > was && fast) was < L && g.total >= L ? API.sound('kyuin') : API.sound('combo', Math.floor(11 * Math.min(1, g.total / L))); }, calm() || !e.seats ? 0 : 480 * fast); };
    G.on('night:area', e => come(e, W.anchor[e.area])); G.on('night:block', e => come(e, W.anchor[W.CITY?.[e.area] ?? R.BLOCKS[e.area].prefs[0]]));
    G.on('night:end', r => { if (!night) return; const g = night; setTimeout(() => { if (night !== g) return; const cross = g.total < 233 && r.total >= 233; g.total = r.total; const dawn = r.gov === 'take' && !calm(); if (dawn) { document.body.classList.add('dawn'); g.left = 0; g.sure = true; setTimeout(() => { if (night === g) { g.end = r; nightDraw(); } }, G.nightRate() ? 5600 * Math.max(0.5, G.nightRate()) : 0); } else g.end = r; nightDraw(); API.sound(cross || r.gov === 'take' ? 'grand' : r.total > r.before ? 'fanfare' : r.total === r.before ? 'bell' : 'bad'); }, calm() ? 0 : 1000 * G.nightRate()); });
  }
  function nightOff() { const bef = lastBefore; lastBefore = null; if (PU()) { const s0 = G.s, go = () => { if (G.s !== s0 || s0.over) return; if (!pan && !night && !G.modal) return PARTYUI.next1(bef); setTimeout(go, 300); }; setTimeout(go, 700); }; shutAt = now(); night = null; $('night').hidden = true; $('night').innerHTML = ''; document.body.classList.remove('dark', 'dawn'); hinted = null; G.nightDone(); }

  // ---- 始めの画面と、終わりの号外 ----
  // 始めの画面。1画面に質問は1つ：野党か与党か → 一番の政策 → 本拠地 → 党の名前。どれも選ばないと次へ進めない
  const FLAG_SAY = { grow: '将来へ先に投資する。国の借金は増える', edu: '学費の負担をなくす。財源が必要', tax: '毎日の負担を下げる。税収は減る', care: '年金と医療を守る。国の出費は増える', def: '備えを厚くする。防衛費は増える', peace: '外交と救助に力を入れる。備えは手薄になる' };
  let plan0 = null; // 与党は公約3つ、野党は旗の政策で届き方が決まる。実際の計算と同じ式で塗る
  const reach0 = a => { const k = title.kind + title.policy; if (plan0?.k !== k) { let planks = null; plan0 = { k, planks }; } const z = { policy: title.policy, planks: plan0.planks }; return Math.round((R.fitOf(z, pref(a)) - 1) * 100); };
  let said0 = []; const idea = () => { const n = FOLK.partyName(title.policy, title.home, said0); said0 = [...said0, n].slice(-14); return n; }; // 最近出した名前は出さない
  function titleStep(n) { title.step = n; if (n === 3) { const k = title.policy + title.home; if (title.named !== k) { title.named = k; if (title.party === title.idea) title.party = ''; title.idea = idea(); title.party = title.party || title.idea; } } W.hideFlags = n > 0; W.customPaint = n === 2; if (n === 2) { const v = R.PREFS.map((_, a) => reach0(a)), hi = Math.max(...v, 1), lo = Math.min(...v, -1); v.forEach((x, a) => W.paint(a, x >= hi * 0.4 ? '#1fae78' : x <= lo * 0.4 ? '#f4dfb4' : '#a5dcbc', true)); if (title.home !== null) W.select?.(title.home); } else { W.resetTint?.(); W.select?.(null); } drawTitle(); W.sortNow?.(); }
  function drawTitle() {
    const t = title, n = t.step, head = (q, sub) => `<div class="cover step"><div class="tl-nav"><button data-t="prev">戻る</button><span class="tl-dots" aria-label="${n}／3">${[1, 2, 3].map(i => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span></div><h2>${q}</h2>${sub ? `<p>${sub}</p>` : ''}</div>`;
    let h; if (!n) h = `<div class="cover"><h1>POLIPARTY<i>!</i></h1><p class="tl-lead">党をつくり、選挙に勝ち、国を動かす</p><button class="tl-bgm" data-t="vol">音量</button>${window.SITE_HOME ? `<a class="tl-site" href="${window.SITE_HOME}">たまごまのトップへ戻る</a>` : ''}</div><div class="choose"><button class="key main huge" data-t="opposition"><b>野党から始める</b><small>議席は0、資金は${yen(R.C.START)}。小さな党を育てる</small></button><button class="key main" data-t="ruling"><b>与党から始める</b><small>政権を預かり、予算と法律を決める</small></button>${t.back ? '<button class="key plain" data-t="back"><b>続きに戻る</b></button>' : ''}</div>`;
    else if (n === 1) h = head('一番に訴える政策は？', '党の旗印になる。後から変えられる') + `<div class="choose tl-flags" role="group" aria-label="政策">${Object.keys(R.POLICY).map(k => `<button data-t="flag" data-v="${k}" class="${k === t.policy ? 'on' : ''}"><i>${IC[k] || ''}</i><b>${FLAG[k] || R.POLICY[k]}</b></button>`).join('')}</div>`;
    else if (n === 2) { const a = t.home, v = a === null ? 0 : reach0(a); h = head('本拠地はどこにしますか？', '地図の県を押す') + (a === null ? '' : `<div class="pin" id="pin"><b>${pref(a).name}</b></div>`) + `<div class="choose tl-home"><p class="tl-say"><b>${FLAG[t.policy]}</b>${FLAG_SAY[t.policy]}</p><p class="tl-key"><i style="--c:#1fae78">支持されやすい</i><i style="--c:#a5dcbc">ふつう</i><i style="--c:#f4dfb4">支持されにくい</i></p><div class="tl-info">${a === null ? '<p>まだ選んでいません</p>' : `<b>${pref(a).name}</b><span>小選挙区 <b>${pref(a).n}</b></span><span>この政策への支持 <b>${v > 0 ? '+' : v < 0 ? '−' : '±'}${Math.abs(v)}%</b></span><p>${t.kind === 'ruling' ? '党の支部がいちばん多い県になる' : '最初の支部2つと、党員300人がここにいる'}</p>`}</div><div class="keys"><button class="key" data-t="auto"><b>おまかせ</b></button><button class="key main huge" data-t="homeok" ${a === null ? 'disabled' : ''}><b>${a === null ? '県を選ぶ' : pref(a).name + 'にする'}</b></button></div></div>`; }
    else h = head('党の名前を決めましょう', '押すと、自分で書きかえられる') + `<div class="choose tl-name"><input id="pname" maxlength="12" value="${esc(t.party)}" aria-label="党の名前" autocomplete="off" enterkeyhint="go"><button class="key" data-t="dice"><b>別の名前を見る</b></button><p>${t.kind === 'ruling' ? '与党' : '野党'}　・　${FLAG[t.policy]}　・　${pref(t.home).name}</p><button class="key main huge" data-t="go"><b>この名前で始める</b></button></div>`;
    draw($('title'), h); $('title').dataset.step = n; syncInset();
  }
  function openTitle(back) { API.close(true); title = { step: 0, kind: 'opposition', party: '', idea: '', home: null, policy: null, back: back && !G.s.over }; G.modal = true; G.pace(0); document.body.classList.add('intro'); $('title').hidden = false; $('advice').hidden = $('wire').hidden = true; drawTitle(); W.go('japan'); }
  function shutTitle() { title = null; W.hideFlags = false; W.select?.(null); W.resetTint?.(); G.modal = false; document.body.classList.remove('intro'); $('title').hidden = true; $('title').innerHTML = ''; syncInset(); }
  function begin(kind) { const o = { party: ($('pname')?.value || '').trim() || title.idea, home: title.home, policy: title.policy, start: kind }; shutTitle(); hinted = last = null; wires.length = 0; G.start(o); if (kind !== 'ruling') { guideNow(); G.changed(); } API.sound('bell'); kind === 'ruling' ? W.go('japan') : W.go('near', o.home); }
  function ending() { const s = G.s, broke = s.over === 'broke'; if (!s.over || pan?.id === 'over') return; G.pace(0); API.sound('bad');
    API.open('over', { big: true, fixed: true, skin: 'news', title: '速報', html: () => `<h3>${esc(s.party)}${broke ? '　財政が行き詰まり活動を停止' : '　代表が交代'}</h3><p class="lead">${broke ? '党の財政が行き詰まりました。費用や返済を払えない月が続き、活動を続けられなくなりました。' : `代表選で信任を得られず、党首を退くことになりました。党内の支持は${Math.round(s.backing)}でした。`}</p><div class="facts"><div>${reel((s.m / 12).toFixed(1))}<span>年の活動</span></div><div>${reel(s.seats)}<span>議席</span></div><div>${reel(R.offices(s))}<span>支部</span></div><div>${reel(Math.round(R.locals(s)))}<span>地方議員</span></div></div><p class="lead">${broke ? `最後の月の収支は${plus(R.profit(s))}、借入は${yen(s.debt)}でした。` : `党への期待${Math.round(s.hope)}、一体感${Math.round(s.unity)}。支援や合流に頼った分は、党内の支持を${Math.round(s.depend * 0.6)}下げていました。`}</p>${(v => `<p class="lead">残った仲間と、${v.seats ? `議員${v.seats}人・` : ''}支部${v.off}か所・資金${yen(v.cash)}から出直せます。国と他党の動きは、そのまま続きます。</p>`)(R.afresh(s, s.over))}${key('restart', 0, broke ? '小さな党から出直す' : '仲間と新しい党をつくる', '', { cls: 'main huge' })}${key('voice', 0, '感想を送る', '', { cls: 'ghost' })}${key('again', 0, 'はじめに戻る', '', { cls: 'ghost' })}`, on(act) { if (act === 'again') openTitle(true); if (act === 'restart') { if (s.gov) (s.legacy = s.legacy || []).push({ ...GOV.record(s, true), why: broke ? '党の財政が行き詰まった' : '党首が交代した' }); API.close(true); if (G.act('restart')) return ending(); G.modal = false; G.emit('new'); G.changed(); API.sound('bell'); wire('残った仲間と、もう一度始めます', 'good'); } } }); }

  const all = () => { if (!G.s || title) return; seen.clear(); if (mode === 3 && !hasInd()) mode = 0; if (!night) { top(); side(); advise(); tint(); } if (pan) API.refresh(); };
  const DO = { tempo: v => { G.setTempo(v); if (night) nightDraw(); }, wide: () => { wide = !wide; try { localStorage.setItem('poliparty-wide', wide ? '1' : '0'); } catch {} top(); }, lens: () => { lensOn = !lensOn; side(); }, house: () => { house = house === 'low' ? 'up' : 'low'; top(); }, advgo: () => { unfold = false; hinted?.go?.(); }, advunfold: () => { unfold = true; advise(); }, cal: () => { if (PU() && !title && !night) pan?.id === 'cal' ? API.close() : PARTYUI.cal(); }, pace: v => G.pace(+v), japan: () => { API.close(); W.go('japan'); }, home: () => { API.close(); W.go('near', G.s.home); }, visit: v => visit(v), book: () => visit('hq', 'book'), help: () => visit(R.cap(G.s) < 100 ? 'hq' : 'bank') };
  API.init = (g, w, fresh) => { G = g; W = w; R = G.R;
    $('ui').innerHTML = '<div id="top"></div><div id="alarm"></div><button id="wire" hidden></button><div id="medal"></div><div id="foot"></div><div id="advice" hidden></div><div id="near" hidden></div><div id="beacon" hidden><span class="guide-arr" aria-hidden="true">▼</span></div><div id="stem" hidden><i id="pole"></i><i id="ring"></i></div><div id="dim" hidden></div><section id="pan" class="pan" hidden></section><div id="night" hidden></div><div id="title" hidden></div><div id="fx"></div><div id="why" role="status" hidden></div>';
    for (const e of ['pointerdown', 'keydown']) addEventListener(e, wake, true); document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume(); });
    $('ui').addEventListener('click', e => { const b = e.target.closest('[data-more]'); if (!b) return; const on = $('pan').classList.toggle('brief'); b.setAttribute('aria-expanded', !on); b.textContent = on ? '説明' : '短く'; API.sound('tap'); });
    // 内訳：タッチは押す、マウスは指すと出る
    $('ui').addEventListener('click', e => { const b = e.target.closest('[data-why]'); if (b) { if (slip === b && !slipHover) unwhy(); else { reason(b); slipHover = 0; } API.sound('tap'); } });
    $('ui').addEventListener('pointerover', e => { if (e.pointerType !== 'mouse') return; const b = e.target.closest('[data-why]'); if (b && slip !== b) { reason(b); slipHover = 1; } else if (!b && slipHover && !e.target.closest('#why')) unwhy(); });
    document.addEventListener('pointerdown', e => { if (slip && !e.target.closest('#why,[data-why]') && !slip.contains(e.target)) unwhy(); }, true);
    $('ui').addEventListener('click', e => { const cb = e.target.closest('[data-cond]'); if (cb && $('ui').contains(cb)) { showCond(cb); API.sound('tap'); return; } const b = e.target.closest('button,[data-act],[data-shut]'); if (!b || b.disabled || b.dataset.why || b.id === 'wire' || b.nodeName === 'INPUT' || !$('ui').contains(b)) return; const d = b.dataset, mine = b.id === 'advice' || d.hud || d.t || 'shut' in d || $('pan').contains(b) || $('why').contains(b) || $('night').contains(b); if (!mine) return; API.sound('tap');
      if (b.id === 'advice') { if (folded()) { unfold = true; advise(); } else { unfold = false; hinted?.go?.(); } } else if (d.hud) DO[d.hud]?.(d.v); else if ('shut' in d) API.close(); else if (d.act === 'night' && night) nightOff(); else if ('decide' in d) { const p = pan, x = p?.sel && [...$('pan').querySelectorAll('.body [data-act]')].find(y => pickKey(y) === p.sel); if (x) { p.sel = null; learn('pick2'); p.on?.(x.dataset.act, x.dataset.v, x); if (pan === p) mark(); } } else if (d.act && $('pan').contains(b)) { if (pan?.confirm && b.matches(pan.confirm)) { pan.sel = pickKey(b); mark(); } else pan?.on?.(d.act, d.v, b); }
      else if (d.t === 'flag') { title.policy = d.v; titleStep(2); } else if (d.t === 'opposition' || d.t === 'ruling') { title.kind = d.t; titleStep(1); } else if (d.t === 'vol') BGM.panel(); else if (d.t === 'prev') titleStep(title.step - 1); else if (d.t === 'auto') { let a; do a = Math.floor(Math.random() * R.PREFS.length); while (a === title.home); title.home = a; W.select?.(a); drawTitle(); W.sortNow?.(); } else if (d.t === 'homeok') titleStep(3); else if (d.t === 'dice') { title.party = title.idea = idea(); drawTitle(); $('pname').value = title.party; } else if (d.t === 'back') { shutTitle(); all(); if (G.s.called) ballot(); } else if (d.t === 'go') begin(title.kind); }); $('ui').addEventListener('keydown', e => { if (e.target.id === 'pname' && e.key === 'Enter' && !e.isComposing) begin(title.kind); });
    addEventListener('pointerdown', e => { tap.x = e.clientX; tap.y = e.clientY; tap.touch = e.pointerType === 'touch'; if (!e.target.closest?.('#near')) { $('near').hidden = true; asked = null; } }, true); $('near').addEventListener('click', e => { const a = e.target.dataset.near, go = asked; if (a === undefined) return; $('near').hidden = true; asked = null; e.stopPropagation(); go?.(+a); });
    W.renderer.domElement.addEventListener('pointerdown', () => { aim.until = 0; if (unfold) { unfold = false; advise(); } }); // 自分で動かし始めたら、追いかけをやめる
    $('ui').addEventListener('input', e => { const d = e.target.dataset; if (d.act && $('pan').contains(e.target)) { pan?.on?.(d.act, e.target.value, e.target); API.sound('clink'); } else if (d.act === 'mode') { mode = Math.min(+e.target.value, hasInd() ? 3 : 2); API.sound('tap'); side(); if (mode) tint(true); else W.resetTint?.(true); } else if (e.target.id === 'pname') title.party = e.target.value; });
    addEventListener('keydown', e => { if (e.target.tagName === 'INPUT' || title || night || e.ctrlKey || e.metaKey) return; if (e.key === 'Escape' && pan && !pan.fixed) API.close(); if (pan?.big) return; if (e.key === ' ' && e.target.tagName !== 'BUTTON') { e.preventDefault(); G.pace(G.speed ? 0 : 1); } if (/^[123]$/.test(e.key)) G.pace(e.key - 1);  });
    G.on('change', all); G.on('pace', () => G.s && !title && !night && top()); G.on('view', () => { if (!title && G.s) { side(); advise(); } }); G.on('pick', pick); G.on('event', happen); G.on('tick', month); G.on('act', acted); G.on('act', e => { if (!e.ok || !G.s.guide) return; if (e.name === 'openAt') guided('open'); if (e.name === 'drive:set' || e.name === 'drive:setAuto' || e.name === 'setEffort') guided('eff'); }); G.on('pace', v => { if (v && G.s?.guide) { guided('time'); G.changed(); } }); G.on('news', t => wire(t)); nightOn();
    setInterval(() => { if (G.s && !pan && !title && !night && !G.modal && !G.s.over && !G.s.called && !G.s.turn && OPENING.cur(G.s)?.must && !G.s.planks) { G.pace(0); pledge(); } }, 500); // 政権が始まった翌月。ほかの画面が閉じたら開く
    G.on('held', () => { if (pan || title) return; if (OPENING.cur(G.s)?.must) pledge(); else FIRST[1]().go(); }); { let idle = 0; setInterval(() => { const s = G.s, still = s && !G.speed && !pan && !title && !night && !G.modal && !s.over && !s.called && !s.turn && s.m < 36; idle = still ? idle + 1 : 0; document.body.classList.toggle('nudge', idle > 7); }, 1000); } /* 止まったまま何もしていない時は、再生ボタンを光らせる */
    G.on('new', () => { house = 'low'; hinted = last = null; moved = 0; seen.clear(); if (!title && G.s.called) setTimeout(ballot, 300); if (!title && G.s.over) setTimeout(ending, 300); }); addEventListener('resize', () => { $('pan').style.minHeight = ''; frameIt(); aim.until = now() + 400; if (title) drawTitle(); else all(); });
    let lastBlk = '';
    const padBox = (el, p = 4) => { if (!el || !el.offsetWidth) return null; const r = el.getBoundingClientRect(); return [r.left - p, r.top - p, r.right + p, r.bottom + p]; };
    W.frame.push(dt => {
      place(dt); lead();
      const blk = [];
      if (title && $('pin')) {
        const q = (W.flagAt || (a => W.toScreen(W.anchor[a])))(title.home), pinEl = $('pin'), bEl = pinEl.querySelector('b');
        const pw = bEl?.offsetWidth || 120, ph = bEl?.offsetHeight || 34;
        const cEl = document.querySelector('#title .cover'), chEl = document.querySelector('#title .choose');
        const cr = cEl?.getBoundingClientRect(), chr = chEl?.getBoundingClientRect();
        let x = clamp(q.x, pw / 2 + 8, innerWidth - pw / 2 - 8), y = q.y;
        if (small()) y = clamp(q.y, (cr ? cr.bottom : 12) + ph + 14, (chr ? chr.top : innerHeight) - 10);
        else { y = clamp(q.y, ph + 18, innerHeight - 14); if (cr && x - pw / 2 < cr.right + 8 && ((y > cr.top - 8 && y - ph - 10 < cr.bottom + 8) || (chr && y > chr.top - 8 && y - ph - 10 < chr.bottom + 8))) x = Math.min(innerWidth - pw / 2 - 8, cr.right + pw / 2 + 12); }
        pinEl.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`;
        for (const box of [padBox(bEl, 4), padBox(cEl, 4), padBox(chEl, 4)]) if (box) blk.push(box);
      } else if (!night && !$('advice')?.hidden) { const ab = padBox($('advice'), 4); if (ab) blk.push(ab); }
      if (!title && !night) { const lb = padBox($('log'), 4); if (lb) blk.push(lb); }
      W.blockBoxes = blk;
      const sigB = blk.map(b => b.map(n => Math.round(n)).join(',')).join('|');
      if (sigB !== lastBlk) { lastBlk = sigB; W.sortNow?.(); }
    });
    if (PU()) PARTYUI.init(g, w, API); if (fresh) openTitle(false);
  };
  return API;
})();
