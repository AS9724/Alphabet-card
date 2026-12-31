// 人の絵。元の POLIPARTY の絵（avatar_v3 の33枚）を img/people.webp に並べた。氏名で決まるので、同じ人はいつも同じ絵
const FACES = (() => {
  // 番号は絵の並び（0から）。18と19は使わない
  const M = [0, 2, 4, 6, 9, 11, 13, 15, 17, 20, 22, 24, 26, 29, 31, 32], W = [1, 3, 5, 7, 8, 10, 12, 14, 16, 21, 23, 25, 27, 28, 30];
  const of = name => { const t = String(name || ''), g = FOLK.GIVEN.indexOf(t.split(' ').pop()), L = g % 2 ? M : W; let h = 2166136261; for (const c of t) h = Math.imul(h ^ c.codePointAt(0), 16777619); h ^= h >>> 15; return L[(h >>> 0) % L.length]; };
  const html = (name, cls = '') => { const k = of(name); return `<i class="av ${cls}" style="--x:${k % 11};--y:${Math.floor(k / 11)}" aria-hidden="true"></i>`; };
  return { of, html };
})();
