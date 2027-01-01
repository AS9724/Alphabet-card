// 人の絵。元の POLIPARTY の絵（avatar_v3 の33枚）を img/people.webp に並べ、肌の色だけを付けた。氏名で決まるので、同じ人はいつも同じ絵。目や口は描き足さない（ユーザーの指示）
const FACES = (() => {
  // 番号は絵の並び（0から）。8は秘書だけの絵。18と19は使わない
  const M = [0, 2, 4, 6, 9, 11, 13, 15, 17, 20, 22, 24, 26, 29, 31, 32], W = [1, 3, 5, 7, 10, 12, 14, 16, 21, 23, 25, 27, 28, 30], SEC = 8;
  const hash = t => { let h = 2166136261; for (const c of String(t)) h = Math.imul(h ^ c.codePointAt(0), 16777619); return (h ^ (h >>> 15)) >>> 0; };
  const of = name => { const t = String(name || ''), g = FOLK.GIVEN.indexOf(t.split(' ').pop()), L = g % 2 ? M : W; return L[hash(t) % L.length]; };
  const draw = (k, cls) => `<i class="av ${cls}" style="--x:${k % 11};--y:${Math.floor(k / 11)}" aria-hidden="true"></i>`;
  const html = (name, cls = '') => draw(of(name), cls), sec = (cls = '') => draw(SEC, cls); // sec は秘書
  return { of, html, sec };
})();
