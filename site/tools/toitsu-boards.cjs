// 「日本統一」の盤面を選ぶ。勝てる手順が見つかり、むずかしさが段に合う盤面だけを残す。
//   node site/tools/toitsu-boards.cjs make <秒> <出力.json>   候補を作って選ぶ（並べて何本動かしてもよい）
//   node site/tools/toitsu-boards.cjs merge <段ごとの数> <入力.json...>   games/toitsu/boards.js に書き出す
//   node site/tools/toitsu-boards.cjs check   書き出した盤面を全部、勝てる手順のとおりに打って確かめる
const fs = require("fs"), path = require("path");
const dir = path.join(__dirname, "../games/toitsu"), html = fs.readFileSync(dir + "/index.html", "utf8");
const a = html.indexOf("// 日本統一(日本地図パズル)"), file = dir + "/boards.js";
const load = boards => new Function(`${boards}\n${html.slice(a, html.indexOf("</script>", a))}\nreturn{N,lost,ME,tap,mine,rate,aim,rawRace,newRace,race,rivalMove,revive,over,BOARDS}`)();
const [, , cmd, ...arg] = process.argv;
const C = load(cmd === "check" ? fs.readFileSync(file, "utf8") : "const BOARDS=[];");
const { N, lost, ME, tap, mine, rate, aim, rivalMove, revive, over } = C;
// 人の目安の打ち手が勝つ割合。段が上がるほど低い盤面を選ぶ
const BAND = [[.9, 1], [.85, 1], [.8, .95], [.72, .9], [.65, .82], [.58, .75], [.52, .7], [.47, .65], [.43, .6], [.38, .55], [.34, .5], [.3, .46], [.26, .42], [.23, .38], [.2, .35], [.18, .32], [.15, .28], [.12, .25], [.08, .2], [.04, .2]];
const clone = S => ({ ...S, c: S.c.slice(), rs: { ...S.rs }, next: S.next.slice() });
// 画面の go() と同じ順番で1手進める
function step(S, i) {
  const r = tap(S.c, i); S.c = r.c; S.got += r.got; S.rgot += r.rgot;
  if (!S.c.every(k => k >= 100) && !lost(S)) {
    for (const x of S.next) rivalMove(S, x);
    if (!lost(S)) revive(S, ME);
    if (!lost(S)) revive(S);
  }
  S.day++; const f = over(S); S.next = f ? [] : aim(S); return f;
}
// 取れる数、相手の次の手、進み具合を見て選ぶ。ただし人と同じように見落とす
function human(S) {
  let b = -1, v = -1e9;
  for (let i = 0; i < N; i++) if (mine(S.c, i)) {
    const r = tap(S.c, i), T = { c: r.c, got: 0, rgot: 0 }; let g = 0;
    for (const x of S.next) { const q = rivalMove(T, x); if (q) g += q.rgot; }
    const y = r.got * 2 - g * 1.2 + rate(T.c, ME) - .5 * rate(T.c, true) + Math.random() * 30;
    if (y > v) { v = y; b = i; }
  }
  return b;
}
function play(S, pick = human) { const mv = []; let f = over(S); while (!f) { const i = pick(S, mv.length); mv.push(i); f = step(S, i); } return [S.got, mv]; }
const enc = mv => mv.map(i => String.fromCharCode(65 + i)).join("").replace(/\\/g, "~"), dec = s => [...s.replace(/~/g, "\\")].map(c => c.charCodeAt(0) - 65);

if (cmd === "make") {
  const end = Date.now() + arg[0] * 1e3, out = BAND.map(() => []), tried = BAND.map(() => 0);
  while (Date.now() < end) {
    let b = 0; for (let i = 1; i < BAND.length; i++) if (out[i].length < out[b].length) b = i;
    const S = C.rawRace(b + 1), c = S.c.join(""), [lo, hi] = BAND[b]; tried[b]++;
    let w = 0, n = 0, sol;
    for (const stop of [8, 40]) {
      while (n < stop) { const [g, mv] = play(clone(S)); n++; if (g >= S.L.goal) { w++; sol = mv; } }
      if (w / n < lo - (n < 40 ? .2 : 0) || w / n > hi + (n < 40 ? .2 : 0)) { sol = null; break; }
    }
    if (sol) out[b].push([`${c}.${S.seed.toString(36)}.${enc(sol)}`, w / n]);
  }
  fs.writeFileSync(arg[1], JSON.stringify(out)); console.log("選んだ数", out.map(x => x.length).join(" "), "候補", tried.join(" "));
} else if (cmd === "merge") {
  const all = BAND.map(() => []); for (const f of arg.slice(1)) JSON.parse(fs.readFileSync(f)).forEach((x, i) => all[i].push(...x));
  const use = all.map(x => x.slice(0, +arg[0])); console.log("段ごとの数", use.map(x => x.length).join(" "), "目安の勝率", use.map(x => (x.reduce((a, y) => a + y[1], 0) / x.length * 100).toFixed(0) + "%").join(" "));
  fs.writeFileSync(file, `// site/tools/toitsu-boards.cjs で作る（手で直さない）。むずかしさの段ごとの盤面\nconst BOARDS=${JSON.stringify(use.map(x => x.map(y => y[0]))).replace(/","/g, '",\n"')};\n`);
} else if (cmd === "check") {
  let bad = 0, n = 0;
  C.BOARDS.forEach((B, b) => B.forEach((s, k) => { const mv = dec(s.split(".")[2]), S = C.newRace(b + 1, k); let g = 0; try { g = play(S, (S, i) => { if (!mine(S.c, mv[i])) throw 0; return mv[i]; })[0]; } catch { } n++; if (g < S.L.goal) bad++; }));
  console.log(`${n}面中、勝てない盤面 ${bad}`); process.exit(bad ? 1 : 0);
}
