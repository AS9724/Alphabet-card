// つなぎ役。状態・時間・命令・保存だけを持つ。絵は world.js と town.js、操作の画面は hud.js、計算は core.js
const G = (() => {
  const R = CORE, HOT = window.claude?.hot, L = {};
  const G = { R, s: null, speed: 0, view: { level: 'japan', area: null }, night: false, on(e, f) { (L[e] = L[e] || []).push(f); }, emit(e, d) { for (const f of L[e] || []) f(d); } };
  let live = false; const save = () => { if (live) SAVES.auto(G.s); }; // 題の画面の後ろにある仮の党は保存しない
  G.changed = () => { OPENING.rule(G.s); if (!G.night) FOLK.sync(G.s); save(); G.emit('change'); };
  G.say = text => { const s = G.s; s.news.unshift([s.m, text]); s.news.length = Math.min(20, s.news.length); G.emit('news', text); };
  // 命令。core.js の関数名をそのまま呼ぶ。成功なら null、だめなら理由の文字を返す
  G.act = (name, ...args) => {
    const s = G.s, before = { cash: s.cash, seats: s.seats }, who = name === 'appoint' ? FOLK.picks(s, args[0])[args[1]] : null, why = R[name](s, ...args), ok = why === null || why === undefined || typeof why !== 'string'; if (ok && who) FOLK.seat(s, args[0], who.i);
    G.emit('act', { name, args, ok, why: ok ? null : why, result: ok ? why : null, cash: s.cash - before.cash, seats: s.seats - before.seats }); G.changed(); return ok ? null : why;
  };
  // 政権の命令。gov.js の関数を呼ぶ。知らせの name は 'gov:○○'
  G.gov = (name, ...args) => { const s = G.s, c = s.cash, r = GOV[name](s, ...args), ok = typeof r !== 'string'; G.emit('act', { name: 'gov:' + name, args, ok, why: ok ? null : r, result: ok ? r : null, cash: s.cash - c, seats: 0 }); G.changed(); return ok ? null : r; };
  // 世界の出来事への答え。k は 0〜2
  G.world = k => { const s = G.s, r = ABROAD.answer(s, k), ok = typeof r !== 'string'; G.emit('act', { name: 'world', args: [k], ok, why: ok ? null : r, result: ok ? r : null, cash: 0, seats: 0 }); G.changed(); return ok ? null : r; };
  // 県の取り組みを始める
  G.pilot = (a, id) => { const s = G.s, c = s.cash, r = PILOT.start(s, a, id), ok = typeof r !== 'string'; G.emit('act', { name: 'pilot', args: [a, id], ok, why: ok ? null : r, result: ok ? r : null, cash: s.cash - c, seats: 0 }); G.changed(); return ok ? null : r; };
  G.root = a => { const w = G.act('openAt', a, 1); if (w) return w; OPENING.rooted(G.s, a); G.changed(); return null; }; // 序盤の、最初の支部

  // 代表の予定。drive.js の関数を呼ぶ
  G.drive = (name, ...args) => { const r = DRIVE[name](G.s, ...args), ok = typeof r !== 'string'; G.emit('act', { name: 'drive:' + name, args, ok, why: ok ? null : r, result: null, cash: 0, seats: 0 }); G.changed(); return ok ? null : r; };
  // 視察で会った人と、どう過ごすか
  G.reply = id => { const r = LETTERS.reply(G.s, id), ok = typeof r !== 'string'; G.emit('act', { name: 'reply', args: [id], ok, why: ok ? null : r, result: ok ? r : null, cash: 0, seats: 0 }); G.changed(); return ok ? r : null; }; // 手紙の返事
  G.greet = k => { const r = TREND.greet(G.s, k), ok = typeof r !== 'string'; G.emit('act', { name: 'greet', args: [k], ok, why: ok ? null : r, result: ok ? r : null, cash: 0, seats: 0 }); G.changed(); return ok ? r : null; };
  // 政局。与党からの話への返事と、ほかの党首と会うこと
  G.flux = (name, ...args) => { const s = G.s, c = s.cash, r = FLUX[name](s, ...args), ok = typeof r !== 'string'; G.emit('act', { name: 'flux:' + name, args, ok, why: ok ? null : r, result: ok ? r : null, cash: s.cash - c, seats: 0 }); G.changed(); return ok ? r : null; };
  G.set = (key, v) => { G.s[key] = v; G.emit('act', { name: 'set', args: [key, v], ok: true, cash: 0, seats: 0 }); G.changed(); };
  let clock = 0; const blocked = () => G.modal || G.night || G.s.over || G.s.called || G.s.turn;
  G.pace = v => { if (v && G.s && OPENING.hold(G.s)) { v = 0; G.emit('held'); } G.speed = v; clearInterval(clock); clock = v ? setInterval(step, [0, 4000, 1400][v]) : 0; G.emit('pace', v); };
  function step() { if (blocked() || document.hidden) return; OPENING.before(G.s); let ev = [...FOLK.month(G.s, R.tick(G.s)), ...GOV.tick(G.s), ...(typeof WORLDUI !== 'undefined' && !OPENING.on(G.s) ? ABROAD.tick(G.s) : [])]; if (typeof PILOT !== 'undefined') ev.push(...PILOT.tick(G.s, ev)); if (typeof TREND !== 'undefined') ev.push(...TREND.tick(G.s)); if (typeof LETTERS !== 'undefined') ev.push(...LETTERS.tick(G.s)); if (typeof DRIVE !== 'undefined') ev.push(...DRIVE.tick(G.s)); if (typeof NEAR !== 'undefined') ev.push(...NEAR.tick(G.s)); if (typeof SOON !== 'undefined') ev.push(...SOON.tick(G.s)); if (typeof FLUX !== 'undefined' && !OPENING.on(G.s)) ev.push(...FLUX.tick(G.s, ev)); if (typeof PRESS !== 'undefined') ev.push(...PRESS.tick(G.s, ev)); ev = OPENING.tidy(G.s, ev); if (OPENING.after(G.s)) G.pace(0); for (const e of ev) G.emit('event', e); G.emit('tick'); G.changed(); }
  // 開票。47都道府県の小選挙区（北から順）、つづけて11ブロックの比例を少しずつ知らせる
  // 開票の速さ。0 ふつう、1 速い、2 すぐ結果。選んだ速さは、次の選挙でも使う
  const RATE = [1, 0.35, 0]; G.tempo = () => { try { return +localStorage.getItem('poliparty-night') || 0; } catch { return tempo; } }; let tempo = 0, turnOver = null; G.nightRate = () => RATE[G.tempo()];
  G.setTempo = v => { tempo = +v; try { localStorage.setItem('poliparty-night', tempo); } catch {} turnOver?.(); };
  G.vote = (extra, blitz) => {
    const r = R.election(G.s, extra, blitz); if (r.why) return r.why; r.folk = FOLK.election(G.s, r); if (typeof NEAR !== 'undefined') NEAR.after(G.s, r); const g = GOV.afterElection(G.s, r); OPENING.voted(G.s); if (OPENING.on(G.s)) G.pace(0); save(); G.night = true; G.emit('night:start', r); let k = 0, total = 0;
    const order = R.BLOCKS.flatMap(b => b.prefs), list = [...order.map(a => ['night:area', r.by[a], a]), ...r.blocks.map((b, i) => ['night:block', b, i])];
    const next = () => { if (k >= list.length) return G.emit('night:end', { ...r, total: G.s.seats, gov: g }); const [ev, b, area] = list[k++]; total += b.seats; G.emit(ev, { area, name: b.name, seats: b.seats, winner: b.winner, riv: b.riv, total, folk: r.folk[ev === 'night:area' ? 'area' : 'block'][area] || null, left: list.length - k }); wait(ev === 'night:area' ? 280 : 550); }; let id = 0; const wait = ms => { clearTimeout(id); id = setTimeout(next, Math.max(12, ms * G.nightRate())); }; turnOver = () => { if (G.night && k < list.length) wait(280); }; wait(900); return null;
  };
  G.nightDone = () => { G.night = false; G.changed(); };
  G.start = (o, slot) => { if (slot) SAVES.use(slot); live = true; G.s = R.newGame(o); if (o?.start === 'ruling') { GOV.startRuling(G.s); const s = G.s; s.planks = null; s.kept = {}; s.vowAt = {}; s.mark = null; s.owe = 0; for (const p of s.pacts) p.law = p.not = null; /* これまで支えてきた団体。法律の約束はしていない */ } /* 政権公約は、プレイヤーが自分で選ぶ */ else { FOLK.sync(G.s); OPENING.begin(G.s); } G.night = false; TREND.start(G.s); G.pace(0); G.emit('new'); G.changed(); };
  // 保存した続きから始める
  G.load = n => { const s = SAVES.read(n); if (!s) return false; G.pace(0); SAVES.use(n); tidyOld(s); G.s = s; G.night = false; live = true; TREND.start(G.s); FOLK.sync(G.s); G.emit('new'); G.changed(); return true; };
  // 前の保存に残っている、候補者を1人ずつ選ぶ仕組みの記録を外す。選んだ人は、ふつうの党員として残る
  function tidyOld(s) { OPENING.free(s); delete s.star; const d = s.drive; if (!d) return; if (d.plan?.type === 'back') d.plan = null; for (const k of ['wish', 'circle']) if (d.found) delete d.found[k]; if (d.use) delete d.use.back; }
  G.boot = () => {
    const go = d => { G.s = d?.s; live = !!d?.s; SAVES.init(G, HUD); const fresh = G.s?.v !== R.VERSION; if (!fresh) tidyOld(G.s); if (fresh) G.s = R.newGame({ seed: 5 }); WORLD.init(G, document.getElementById('gl')); TOWN.init(G, WORLD); BGM.init(G); HUD.init(G, WORLD, fresh); RESULTUI.init(G, WORLD, HUD); if (typeof CHEER !== 'undefined') CHEER.init(G, HUD); if (typeof MISSIONUI !== 'undefined') MISSIONUI.init(G, WORLD, HUD); GUIDEUI.init(G); if (typeof DRIVEUI !== 'undefined') DRIVEUI.init(G, WORLD, HUD); TREND.start(G.s); TRENDUI.init(G, WORLD, HUD); if (typeof NEARUI !== 'undefined') NEARUI.init(G, HUD); if (typeof FLUXUI !== 'undefined') FLUXUI.init(G, HUD); if (typeof SOONUI !== 'undefined') SOONUI.init(G, HUD); GOVUI.init(G, WORLD, HUD); COACHUI.init(G, WORLD, HUD); if (typeof FEEDBACK !== 'undefined') FEEDBACK.init(G, HUD); if (typeof WORLDUI !== 'undefined') WORLDUI.init(G, WORLD, HUD); FOLK.sync(G.s); if (typeof FOLKUI !== 'undefined') FOLKUI.init(G, WORLD, HUD); G.emit('new'); G.changed(); };
    HOT?.snapshot?.(() => ({ s: G.s })); if (HOT?.ready) HOT.ready(go); else go(HOT?.data);
  };
  return G;
})();
