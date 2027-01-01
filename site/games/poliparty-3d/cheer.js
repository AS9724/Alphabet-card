// 節目の祝い。数字が初めてある段に届いた時だけ、秘書の記録に残す（音は鳴らさない）。計算には何も足さない
const CHEER = (() => {
  // [値の取り方, 段, 知らせの文]。資金は借りた分を引く（借りただけで届かないように）
  const LIST = {
    off: [s => CORE.offices(s), [10, 50, 100, 300], n => `支部が${n}か所になりました`],
    pref: [s => s.p.filter(p => p.me.off > 0).length, [10, 24, 47], n => (n === 47 ? '47都道府県すべてに支部ができました' : `${n}の都道府県に支部ができました`)],
    mem: [s => CORE.members(s), [1000, 10000, 100000, 500000], n => `党員が${n >= 10000 ? `${n / 10000}万` : n.toLocaleString()}人になりました`],
    cash: [s => s.cash - (s.debt || 0) - (s.owe || 0), [10000, 100000, 1000000], n => `党の資金が${n / 10000}億円になりました`],
    seat: [s => s.seats, [1, 20, 100, 310], n => (n === 1 ? '初めて衆議院の議席を得ました' : n === 310 ? '衆議院の3分の2を得ました' : `衆議院の議席が${n}になりました`)],
    tour: [s => Object.keys(s.trend?.book || {}).length, [5, 10, 24, 47], n => (n === 47 ? '47都道府県すべてを視察しました' : `視察した県が${n}になりました`)],
    law: [s => s.gov?.laws?.length || 0, [5, 10, 20], n => `政権として成立させた法律が${n}本になりました`],
  };
  const level = (l, v) => l.filter(x => v >= x).length;
  // 新しく届いた段の文を返す。初めて見る党では、いまの段を覚えるだけ
  function check(s) {
    const first = !s.cheer, c = s.cheer = s.cheer || {}, out = [];
    for (const k in LIST) { const [f, l, say] = LIST[k], v = level(l, f(s)); if (first || c[k] === undefined) c[k] = v; else if (v > c[k]) { c[k] = v; out.push(say(l[v - 1])); } }
    return out;
  }
  function init(G, H) {
    let wait = 0; const run = () => { wait = 0; const s = G.s; if (!s || s.over || G.night) return; const l = check(s); if (!l.length) return; for (const t of l) H.note(t, 'good'); // 小さな節目は音を鳴らさず、秘書に預ける
    };
    G.on('new', () => { if (G.s && !G.s.cheer) check(G.s); });
    G.on('change', () => { if (!wait && !G.night) wait = setTimeout(run, 450); }); // 操作そのものの音が鳴ってから
  }
  return { init, check, LIST };
})();
if (typeof module !== 'undefined') module.exports = CHEER;
