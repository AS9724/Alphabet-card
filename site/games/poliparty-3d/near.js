// あと少しだった区と、次に取り返す所。票差は、開票で実際に勝敗を決めた数字から出す（作った惜しさは見せない）
// s.near = { m, list:[落とした所], win:[僅差で守った所], back:前の目標の結果 }, s.aim = { kind:'smd'|'pr', a, i, b, n, person, name, gap 前回の差(票), m, h:[毎月の見込みの差(票)] }。乱数は使わない
const NEAR = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), F = typeof FOLK !== 'undefined' ? FOLK : require('./folk.js'), P = R.PREFS, B = R.BLOCKS, SEAT = 350000 * 0.55, votes = pt => pt / 100 * SEAT; // 1区の有権者35万人、投票率55%
  // n 議席目まで、あと何票か。ほかの党の n 番目の割り算の答えに届くまでの票。届いていればマイナス
  function prGap(b, n) { const seats = B[b.id].pr, q = []; for (let p = 1; p < 4; p++) for (let k = 1; k <= seats; k++) q.push(b.v[p] / k); q.sort((x, y) => y - x); return (q[seats - n] * n - b.v[0]) * SEAT; }
  const place = x => (x.kind === 'pr' ? `比例${B[x.b].name}` : `${P[x.a].name}${x.i + 1}区`), prefs = x => (!x ? [] : x.kind === 'pr' ? B[x.b].prefs : [x.a]);
  function same(x, y) { return !!x && !!y && x.kind === y.kind && (x.kind === 'pr' ? x.b === y.b : x.a === y.a && x.i === y.i); }
  // 総選挙の後（FOLK.election と STAR.after の後）
  function after(s, r) {
    const used = new Set(), list = [], win = [], free = a => s.folk?.list.find(p => p.a === a && !p.h && p.r > 0 && !used.has(p.i) && !(s.star?.list || []).some(x => x.i === p.i));
    for (const x of [...(r.near || [])].sort((x, y) => x.gap - y.gap)) { if (x.won) { if (x.gap < 3) win.push({ kind: 'smd', a: x.a, i: x.i, gap: votes(x.gap), foe: x.foe }); continue; } if (x.gap > 12) continue; const p = x.star !== null ? s.folk?.list.find(q => q.i === x.star && !q.h) : free(x.a); if (!p) continue; used.add(p.i); list.push({ kind: 'smd', a: x.a, i: x.i, gap: votes(x.gap), foe: x.foe, person: p.i, name: F.card(p).name }); }
    const pr = r.blocks.filter(b => b.v[0] > 0 && b.seats < B[b.id].pr).map(b => ({ kind: 'pr', b: b.id, n: b.seats + 1, gap: Math.max(0, prGap(b, b.seats + 1)) })).sort((x, y) => x.gap - y.gap); list.push(...pr.filter((x, i) => !i || x.gap < 60000));
    let back = null; const g = s.aim; if (g) { const w = g.kind === 'pr' ? r.blocks[g.b].seats >= g.n : !!(r.near || []).find(x => x.a === g.a && x.i === g.i)?.won, z = g.kind === 'pr' ? Math.abs(prGap(r.blocks[g.b], g.n)) : votes((r.near || []).find(x => x.a === g.a && x.i === g.i)?.gap ?? NaN); back = { ...g, won: w, now: Number.isFinite(z) ? z : null }; delete back.h; }
    s.aim = null; return s.near = { m: s.m, list: list.sort((x, y) => x.gap - y.gap).slice(0, 3), win: win.slice(0, 1), back };
  }
  // いま選挙なら、あと何票か（マイナスはリード）。候補を立てられなければ null
  function now(s, x = s.aim) { if (!x) return null; const c = R.count({ ...s, aim: x }); return x.kind === 'pr' ? prGap(c.blocks[x.b], x.n) : c.eye ? votes(c.eye.them - c.eye.me) : null; }
  function aim(s, k) { const x = s.near?.list[k]; if (!x) return '選べません'; s.aim = { ...x, m: s.m, h: [] }; const v = now(s); if (v !== null) s.aim.h.push(Math.round(v)); return null; }
  // 毎月。見込みが逆転した時、逆転された時だけ知らせる
  function tick(s) { const x = s.aim; if (!x || s.over) return []; const v = now(s), out = []; if (v === null) return out; if (!x.lead && v < -800) { x.lead = 1; out.push({ type: 'near:lead', name: place(x) }); } else if (x.lead && v > 800) { x.lead = 0; out.push({ type: 'near:lost', name: place(x) }); } x.h.push(Math.round(v)); if (x.h.length > 12) x.h.shift(); return out; }
  return { after, now, aim, tick, place, prefs, prGap, same, votes };
})();
if (typeof module !== 'undefined') module.exports = NEAR;
