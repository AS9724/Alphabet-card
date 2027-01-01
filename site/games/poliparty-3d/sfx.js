// 効果音。木・紙・はんこ・硬貨・マリンバ・拍手を、物の響き方から計算で作る。電子音の波形は使わない
// 音の高さは曲の調に合わせる。普段はト長調、選挙はニ短調。同じ音も、高さ・強さ・当たり方が毎回少し違う
const SFX = (() => {
  const DAY = [0, 2, 4, 7, 9], NIGHT = [0, 3, 5, 7, 10], deg = (night, i) => { const s = night ? NIGHT : DAY, o = Math.floor(i / 5); return (night ? 293.66 : 392) * 2 ** (o + s[i - o * 5] / 12); }; // 5つの音の階段。i=0 が主音
  const TAU = Math.PI * 2;
  // 1回分の音を組み立てる台。b は左右の2本
  function bench(sr, sec, rnd) {
    const N = Math.ceil(sr * sec), L = new Float32Array(N), R = new Float32Array(N), rr = (a, b) => a + (b - a) * rnd();
    const add = (i, v, pan) => { L[i] += v * (1 - Math.max(0, pan)); R[i] += v * (1 + Math.min(0, pan)); };
    // たたかれた物の1つの鳴り。f 高さ、a 大きさ、d 60dB下がるまでの秒、bend 当たった瞬間だけ高くなる割合
    const ring = (t, f, a, d, pan = 0, bend = 0) => { if (f > sr * 0.45) return; let p = rr(0, 0.6), i = Math.floor(t * sr); const e = Math.min(N, i + Math.floor(d * sr)), k = Math.exp(-6.9 / (d * sr)), at = Math.max(1, Math.floor(0.0012 * sr)), gl = 1 - Math.max(0, pan), gr = 1 + Math.min(0, pan), head = Math.min(e, i + (bend ? Math.floor(0.1 * sr) : at)), w = TAU * f / sr; let g = a, n = 0;
      for (; i < head; i++, n++) { const v = Math.sin(p) * g * Math.min(1, n / at); L[i] += v * gl; R[i] += v * gr; p += w * (1 + bend * Math.exp(-n / (0.018 * sr))); g *= k; }
      // 当たった後は高さが動かないので、回すだけの速い計算にする
      let x = Math.cos(p) * g, y = Math.sin(p) * g; const c = Math.cos(w) * k, z = Math.sin(w) * k; for (; i < e; i++) { L[i] += y * gl; R[i] += y * gr; const q = x * c - y * z; y = x * z + y * c; x = q; } };
    // 色の付いた雑音。env は0〜1の時間から大きさへ
    const air = (t, len, f, q, a, env, pan = 0) => { const w = TAU * f / sr, al = Math.sin(w) / (2 * q), c = Math.cos(w), a0 = 1 + al; let x1 = 0, x2 = 0, y1 = 0, y2 = 0, i = Math.floor(t * sr); const s = i, n = Math.floor(len * sr), e = Math.min(N, i + n); for (; i < e; i++) { const x = rnd() * 2 - 1, y = (al * x - al * x2 + 2 * c * y1 - (1 - al) * y2) / a0; x2 = x1; x1 = x; y2 = y1; y1 = y; add(i, y * a * env((i - s) / n), pan); } };
    const hit = d => x => Math.exp(-x * d) * Math.min(1, x * 40);
    const wood = (t, f, v, pan = 0) => { ring(t, f, v, 0.07, pan, 0.05); ring(t, f * 2.71, v * 0.45, 0.035, pan); ring(t, f * 5.15, v * 0.18, 0.018, pan); air(t, 0.012, f * 3, 1.2, v * 1.1, hit(5), pan); };
    const mallet = (t, f, v, pan = 0) => { f *= 1 + rr(-0.0012, 0.0012); const d = 0.95 * (440 / f) ** 0.55; ring(t, f, v, d, pan); ring(t, f * 3.93, v * v * 0.42, d * 0.28, pan); ring(t, f * 9.4, v * v * 0.16, d * 0.09, pan); air(t, 0.02, 900 + f, 0.9, v * 0.45, hit(6), pan); };
    const metal = (t, f, v, d, pan = 0) => { [[1, 1], [1.006, 0.5], [2.76, 0.42], [5.4, 0.2], [8.93, 0.08]].forEach(([m, a]) => ring(t, f * m, v * a, d / m ** 0.6, pan)); };
    const coin = (t, v, pan = 0) => { const f = rr(3050, 3900); [[1, 1, 0.24], [1.004, 0.7, 0.22], [1.53, 0.55, 0.16], [2.09, 0.5, 0.11], [2.87, 0.28, 0.07]].forEach(([m, a, d]) => ring(t, f * m * rr(0.995, 1.005), v * a, d * rr(0.8, 1.2), pan)); air(t, 0.008, 6200, 1, v * 1.2, hit(5), pan); };
    const paper = (t, len, v, f = 3600, pan = 0) => { const g = Array.from({ length: 14 }, () => rr(0.15, 1)); air(t, len, f, 0.55, v, x => { const y = x * 13, i = Math.floor(y), z = y - i; return (g[i] * (1 - z) + (g[i + 1] ?? 0) * z) * Math.sin(Math.PI * Math.min(1, x * 1.05)) ** 0.7; }, pan); air(t, len * 0.7, f * 0.45, 0.8, v * 0.35, x => Math.sin(Math.PI * x), pan); };
    const stamp = (t, v) => { ring(t, 92, v, 0.16, 0, 0.5); ring(t, 214, v * 0.5, 0.09, 0, 0.1); wood(t, 430, v * 0.34); air(t, 0.05, 1500, 0.6, v * 0.7, hit(5)); paper(t + 0.115, 0.05, v * 0.16, 2600); };
    const drum = (t, v) => { ring(t, 66, v, 0.75, 0, 0.55); ring(t, 105, v * 0.42, 0.4, 0, 0.25); ring(t, 141, v * 0.26, 0.28); air(t, 0.06, 420, 0.7, v * 0.8, hit(5)); };
    // ゆっくり立ち上がる弦。少しずつ高さの違う音を重ね、上の倍音ほど弱くする
    const string = (t, f, v, len, pan = 0) => { const W = 2048, w = new Float32Array(W + 1), h = Math.min(9, Math.floor(5200 / f)); for (let k = 1; k <= h; k++) { const q = rr(0, TAU); for (let i = 0; i <= W; i++) w[i] += Math.sin(TAU * k * i / W + q) / k ** 1.75; } for (const z of [-0.0035, 0.001, 0.0042]) { const s = Math.floor(t * sr), n = Math.floor(len * sr), up = 0.11 * sr, vb = TAU * rr(4.6, 5.6) / sr; let p = rr(0, W), st = 0, e = 0; for (let j = 0; j < n && s + j < N; j++) { if (j % 32 === 0) { const x = j / n; e = Math.min(1, j / up) * Math.min(1, (1 - x) * 2.2) ** 1.5 * v * 0.34; st = f * (1 + z) * W / sr * (1 + 0.0028 * Math.min(1, j / up / 2) * Math.sin(vb * j)); } const a = p | 0; add(s + j, (w[a] + (w[a + 1] - w[a]) * (p - a)) * e, pan); p += st; if (p >= W) p -= W; } } };
    // 拍手。1人ずつ、手の大きさ・速さ・立つ場所が違う
    const applause = (t, len, v, n) => { for (let m = 0; m < n; m++) { const f = rr(850, 2300), pan = rr(-0.85, 0.85), far = rr(0.25, 1), gap = rr(0.19, 0.31), a = t + rr(0, 0.55), z = t + len * rr(0.55, 1); for (let x = a; x < z; x += gap * rr(0.9, 1.12)) { const g = v * far * rr(0.6, 1) * Math.min(1, (x - t) / 0.35 + 0.3) * Math.min(1, (t + len - x) / (len * 0.55)); air(x, 0.022, f * rr(0.94, 1.06), 1.5, g * 1.6, hit(6.5), pan); air(x + 0.004, 0.05, f * 0.55, 0.8, g * 0.5, hit(6), pan); } } };
    // やわらかいピアノ。弦の倍音を少しずつ広げ、フェルトの当たりを足す
    const piano = (t, f, v, pan = 0, len = 1.5) => { const d = len * (330 / f) ** 0.35; for (let k = 1; k <= 7; k++) { const g = f * k * Math.sqrt(1 + 0.0005 * k * k), a = v * Math.exp(-(k - 1) * (1.05 - 0.35 * v)); ring(t, g, a * 0.7, d / k ** 0.75, pan); ring(t, g * 1.0011, a * 0.4, d * 1.4 / k ** 0.75, pan); } air(t, 0.03, 480, 0.7, v * 0.35, hit(6), pan); };
    // 親指ピアノ。短い鉄の板をはじく
    const thumb = (t, f, v, pan = 0) => { ring(t, f, v, 0.7 * (440 / f) ** 0.4, pan); ring(t, f * 2.01, v * 0.1, 0.25, pan); ring(t, f * 5.43, v * 0.16, 0.08, pan); ring(t, f * 9.1, v * 0.06, 0.035, pan); air(t, 0.01, 2400, 1, v * 0.35, hit(5), pan); };
    // カメラのシャッター。幕が2回走る
    const shutter = (t, v, pan = 0) => { const g = rr(0.035, 0.055); for (const [x, a] of [[0, 1], [g, 0.7]]) { air(t + x, 0.014, 3300, 0.9, v * a, hit(5), pan); ring(t + x, 1720 * rr(0.95, 1.05), v * a * 0.3, 0.022, pan); ring(t + x, 540, v * a * 0.25, 0.03, pan); } };
    // ペンで線を引く。紙のざらつきで強さがゆれる
    const pen = (t, len, v, pan = 0) => { const g = Array.from({ length: 40 }, () => rr(0.3, 1)); air(t, len, rr(4200, 5200), 1.3, v, x => g[Math.floor(x * 39.9)] * Math.sin(Math.PI * x) ** 0.5, pan); };
    return { piano, thumb, shutter, pen, L, R, rr, ring, air, wood, mallet, metal, coin, paper, stamp, drum, string, applause };
  }
  // 名前: [長さ, 大きさ（いちばん高い所）, 響きの量, 何通り作るか, 組み立て方]
  const SET = {
    tap: [0.12, 0.16, 0.05, 5, b => b.wood(0, b.rr(560, 620), 0.5)],
    pick: [0.2, 0.17, 0.06, 4, b => { b.wood(0, b.rr(760, 820), 0.5); b.wood(0.045, b.rr(1000, 1060), 0.28); }],
    shut: [0.14, 0.11, 0.05, 4, b => b.wood(0, b.rr(390, 430), 0.5)],
    open: [0.24, 0.1, 0.05, 4, b => b.paper(0, b.rr(0.15, 0.19), 0.5, b.rr(3200, 4000))],
    ok: [0.36, 0.3, 0.08, 4, b => b.stamp(0, b.rr(0.9, 1))],
    build: [0.62, 0.32, 0.1, 4, b => { b.stamp(0, 1); b.wood(0.2, b.rr(500, 540), 0.34, -0.2); b.wood(0.285, b.rr(640, 690), 0.4, 0.2); }],
    coin: [0.62, 0.16, 0.1, 5, b => { let t = 0; for (let i = 0; i < 4; i++) { b.coin(t, [1, 0.72, 0.8, 0.45][i] * b.rr(0.8, 1), b.rr(-0.4, 0.4)); t += b.rr(0.045, 0.095); } }],
    clink: [0.05, 0.05, 0, 6, b => b.wood(0, b.rr(1150, 1300), 0.3)],
    count: [0.22, 0.2, 0.06, 5, b => { b.paper(0, 0.07, 0.4, 3000); b.wood(0.06, b.rr(300, 340), 0.5); }],
    bad: [1.3, 0.2, 0.16, 2, (b, n, k) => { b.mallet(0, 293.66, 0.8); b.ring(0, 82, 0.5, 0.35, 0, 0.3); b.mallet(0.24, k ? 220 : 246.94, 0.85); b.ring(0.24, 61.7, 0.6, 0.5, 0, 0.3); }],
    bell: [2.4, 0.16, 0.3, 2, (b, n, k) => { b.metal(0, deg(k, 5), 0.8, 2.2, -0.15); b.metal(0.17, deg(k, 8), 0.55, 2, 0.15); }],
    combo: [1.1, 0.2, 0.16, 2, (b, n, k) => { b.mallet(0, deg(k, n), 0.85, b.rr(-0.25, 0.25)); b.mallet(0.008, deg(k, n) / 2, 0.3); b.paper(0, 0.045, 0.08, 3200); }],
    good: [1.1, 0.24, 0.2, 3, (b, n, k) => { b.mallet(0, deg(k, 3), 0.7, -0.2); b.mallet(0.1 + b.rr(-0.006, 0.006), deg(k, 5), 0.9, 0.2); }],
    fanfare: [1.9, 0.36, 0.24, 2, (b, n, k) => { [0, 2, 3, 5, 7].forEach((i, j) => b.mallet(j * 0.082 + b.rr(-0.006, 0.006), deg(k, i), 0.6 + j * 0.09, j * 0.16 - 0.32)); [0, 2, 3].forEach((i, j) => b.string(0.3, deg(k, i) / 2, 0.16, 1.3, j * 0.4 - 0.4)); b.metal(0.41, deg(k, 10), 0.16, 1.2); }],
    kyuin: [2.6, 0.4, 0.28, 1, (b, n, k) => { for (let j = 0; j < 13; j++) b.mallet(0.46 * (j / 12) ** 0.85, deg(k, j - 2), 0.4 + j * 0.035, j / 8 - 0.75); b.air(0, 0.55, 5200, 0.5, 0.09, x => x * x); b.drum(0.5, 0.6); [0, 3, 5, 7].forEach((i, j) => b.string(0.47, deg(k, i) / 2, 0.16, 1.8, j * 0.4 - 0.6)); b.metal(0.5, deg(k, 10), 0.3, 1.9, -0.3); b.metal(0.58, deg(k, 12), 0.2, 1.7, 0.3); }],
    grand: [5, 0.5, 0.26, 1, (b, n, k) => { b.drum(0, 1); b.drum(0.56, 0.75); b.drum(0.84, 1); [[0, 0], [0.14, 0], [0.28, 2], [0.56, 3], [0.84, 5]].forEach(([t, i], j) => { b.mallet(t, deg(k, i), 0.8, j * 0.15 - 0.3); b.mallet(t + 0.004, deg(k, i) * 2, 0.32, 0.2); if (j > 2) b.string(t, deg(k, i) / 2, 0.2, j === 4 ? 2.2 : 0.4); }); [0, 2, 3].forEach((i, j) => b.string(0.84, deg(k, i) / 2, 0.2, 2.4, j * 0.5 - 0.5)); b.metal(0.84, deg(k, 10), 0.24, 2); b.applause(0.95, 3.9, 0.17, 46); }],
    don: [1.1, 0.5, 0.18, 2, b => { b.drum(0, 1); b.wood(0, 260, 0.35); }],
    roll: [1.7, 0.21, 0.2, 1, b => { for (let i = 0, t = 0; t < 1.1; i++) { const x = t / 1.1; b.air(t, 0.07, 340 + 160 * x, 0.8, (0.14 + 0.5 * x * x) * b.rr(0.8, 1), v => Math.exp(-v * 5) * Math.min(1, v * 30), i % 2 ? 0.2 : -0.2); b.ring(t, 118, 0.06 + 0.16 * x * x, 0.1); t += 0.075 - 0.028 * x; } b.drum(1.13, 0.9); }],
    clap: [3, 0.26, 0.2, 1, b => b.applause(0, 2.9, 0.3, 34)],
  };
  // B：やわらかい楽器。ピアノ、親指ピアノ、弦
  const SOFT = {
    tap: [0.3, 0.13, 0.08, 4, b => b.thumb(0, 783.99, 0.35)],
    pick: [0.5, 0.15, 0.1, 4, b => { b.thumb(0, 783.99, 0.4); b.thumb(0.06, 1174.66, 0.35); }],
    shut: [0.3, 0.11, 0.08, 4, b => b.thumb(0, 587.33, 0.35)],
    open: [0.6, 0.12, 0.12, 3, b => { b.thumb(0, 587.33, 0.3, -0.2); b.thumb(0.05, 783.99, 0.35, 0.2); }],
    ok: [1, 0.24, 0.12, 3, b => { b.piano(0, 196, 0.7, -0.1, 0.9); b.piano(0.012, 293.66, 0.5, 0.1, 0.9); }],
    build: [1.3, 0.26, 0.14, 3, b => { b.piano(0, 196, 0.8, -0.2, 1); b.piano(0.12, 392, 0.6, 0.2, 1); }],
    coin: [0.9, 0.15, 0.16, 4, b => { [1567.98, 1975.53, 2349.32].forEach((f, i) => b.thumb(i * 0.055 + b.rr(0, 0.012), f, 0.5 - i * 0.07, i * 0.3 - 0.3)); }],
    clink: [0.12, 0.05, 0, 5, b => b.thumb(0, 1174.66, 0.2)],
    count: [0.4, 0.16, 0.08, 4, b => b.thumb(0, 392, 0.45)],
    bad: [2, 0.24, 0.2, 2, (b, n, k) => { b.piano(0, k ? 146.83 : 164.81, 0.65, -0.1); b.piano(0, k ? 293.66 : 293.66, 0.35, 0.1); b.piano(0.3, k ? 110 : 123.47, 0.7, -0.1); b.piano(0.3, k ? 220 : 246.94, 0.4, 0.1); }],
    bell: [1.6, 0.15, 0.24, 2, (b, n, k) => { b.thumb(0, deg(k, 5), 0.6, -0.15); b.thumb(0.13, deg(k, 8), 0.5, 0.15); }],
    combo: [1.4, 0.2, 0.18, 2, (b, n, k) => { b.piano(0, deg(k, n), 0.7, b.rr(-0.2, 0.2), 1); b.thumb(0, deg(k, n) * 2, 0.2); }],
    good: [1.5, 0.2, 0.2, 2, (b, n, k) => { b.piano(0, deg(k, 3), 0.55, -0.15); b.piano(0.11, deg(k, 5), 0.7, 0.15); }],
    fanfare: [2.6, 0.32, 0.26, 2, (b, n, k) => { [0, 2, 3, 5, 7].forEach((i, j) => b.piano(j * 0.1 + b.rr(-0.006, 0.006), deg(k, i), 0.5 + j * 0.08, j * 0.14 - 0.28)); b.piano(0.4, deg(k, 0) / 2, 0.6); [0, 2, 3, 5].forEach((i, j) => b.string(0.3, deg(k, i) / 2, 0.2, 2, j * 0.35 - 0.5)); }],
    kyuin: [3, 0.36, 0.3, 1, (b, n, k) => { for (let j = 0; j < 15; j++) b.thumb(j * 0.036, deg(k, j - 3), 0.35 + j * 0.03, j / 9 - 0.75); [-5, 0, 3, 5, 7].forEach((i, j) => b.piano(0.56 + j * 0.012, deg(k, i), 0.7, j * 0.3 - 0.6, 2)); [0, 2, 3, 7].forEach((i, j) => b.string(0.5, deg(k, i) / 2, 0.18, 2.2, j * 0.4 - 0.6)); }],
    grand: [4.6, 0.42, 0.3, 1, (b, n, k) => { [[0, [0, 3]], [0.5, [2, 5]], [1, [3, 7]], [1.5, [0, 3, 5, 7]]].forEach(([t, l], j) => { b.piano(t, deg(k, l[0]) / 2, 0.8, -0.2, 2); l.forEach((i, m) => { b.piano(t + m * 0.014, deg(k, i), 0.75, m * 0.25 - 0.3, 2); b.string(t, deg(k, i) / (m % 2 ? 1 : 2), 0.17, j === 3 ? 2.9 : 0.75, m * 0.4 - 0.5); }); }); [5, 7, 8, 10].forEach((i, j) => b.thumb(1.75 + j * 0.13, deg(k, i), 0.35, 0.3)); }],
    don: [1.6, 0.36, 0.22, 2, b => { b.piano(0, 98, 0.9, -0.1); b.piano(0, 146.83, 0.7, 0.1); b.drum(0, 0.5); }],
    roll: [2, 0.26, 0.24, 1, (b, n, k) => { [-5, -2, 0, 3].forEach((i, j) => b.string(j * 0.22, deg(k, i) / 2, 0.14 + j * 0.05, 1.7 - j * 0.2, j * 0.4 - 0.6)); b.piano(1.1, deg(k, 0) / 2, 0.7); }],
  };
  // C：選挙の現場。紙、ペン、票、カメラ、演台
  const LIVE = {
    tap: [0.12, 0.13, 0.03, 5, b => b.paper(0, 0.055, 0.6, b.rr(2600, 3200))],
    pick: [0.2, 0.15, 0.03, 4, b => { b.pen(0, 0.06, 0.5); b.pen(0.075, 0.09, 0.6); }],
    shut: [0.2, 0.13, 0.05, 4, b => { b.paper(0, 0.09, 0.35, 2200); b.ring(0.07, 190, 0.25, 0.06); }],
    open: [0.34, 0.14, 0.05, 4, b => { b.paper(0, 0.12, 0.45, 3900, -0.3); b.paper(0.09, 0.17, 0.5, 3000, 0.3); }],
    ok: [0.6, 0.3, 0.08, 4, b => { b.pen(0, 0.13, 0.13); b.stamp(0.19, 1); }],
    build: [0.9, 0.32, 0.14, 3, b => { b.air(0, 0.16, 1100, 1.1, 0.35, x => Math.sin(Math.PI * x) * x); b.stamp(0.17, 0.9); b.wood(0.36, 700, 0.4, 0.2); b.wood(0.47, 700, 0.35, 0.2); }],
    coin: [1.1, 0.18, 0.1, 4, b => { b.wood(0, 340, 0.35, -0.2); b.air(0.02, 0.13, 800, 0.8, 0.25, x => Math.sin(Math.PI * x)); let t = 0.11; for (let i = 0; i < 6; i++) { b.coin(t, b.rr(0.4, 0.9), b.rr(-0.5, 0.5)); t += b.rr(0.03, 0.08); } b.ring(0.5, 130, 0.5, 0.1); }],
    clink: [0.06, 0.05, 0, 6, b => b.pen(0, 0.03, 0.4)],
    count: [0.24, 0.2, 0.06, 5, b => { b.paper(0, 0.06, 0.5, 3400, -0.2); b.paper(0.08, 0.05, 0.4, 2600, 0.2); b.ring(0.1, 200, 0.3, 0.05); }],
    bad: [1, 0.24, 0.14, 2, b => { b.drum(0, 0.7); let t = 0.1; for (let i = 0; i < 6; i++) { b.shutter(t, b.rr(0.25, 0.6), b.rr(-0.8, 0.8)); t += b.rr(0.05, 0.15); } }],
    bell: [0.9, 0.16, 0.14, 3, b => { b.wood(0, 410, 0.55, -0.1); b.wood(0.15, 410, 0.5, -0.1); b.paper(0.34, 0.13, 0.16, 3300, 0.2); }],
    combo: [0.9, 0.2, 0.12, 2, (b, n, k) => { b.paper(0, 0.055, 0.5, 3300, -0.1); b.ring(0.045, 180, 0.35, 0.06); b.wood(0.045, deg(k, n), 0.55); b.ring(0.045, deg(k, n), 0.35, 0.24); }],
    good: [1.7, 0.18, 0.2, 2, b => { b.stamp(0, 0.35); b.applause(0.06, 1.5, 0.24, 9); }],
    fanfare: [3, 0.28, 0.22, 1, b => { b.drum(0, 0.7); b.applause(0.08, 2.8, 0.26, 30); for (let i = 0; i < 5; i++) b.shutter(b.rr(0.2, 1.5), 0.3, b.rr(-0.8, 0.8)); }],
    kyuin: [3.6, 0.34, 0.24, 1, b => { b.drum(0, 0.6); b.drum(0.2, 0.8); b.drum(0.4, 1); b.applause(0.42, 3.1, 0.26, 50); for (let i = 0; i < 12; i++) b.shutter(b.rr(0.45, 2.2), b.rr(0.2, 0.4), b.rr(-0.9, 0.9)); }],
    grand: [5.6, 0.44, 0.26, 1, b => { [[0, 0.8], [0.3, 0.8], [0.6, 1]].forEach(([t, v]) => { b.drum(t, v); b.wood(t, 380, v * 0.4); }); b.applause(0.6, 4.9, 0.27, 85); for (let i = 0; i < 24; i++) b.shutter(b.rr(0.7, 3.6), b.rr(0.2, 0.42), b.rr(-0.9, 0.9)); }],
    don: [1, 0.42, 0.18, 2, b => { b.stamp(0, 0.8); b.drum(0, 0.8); b.shutter(0.17, 0.35, -0.5); b.shutter(0.29, 0.3, 0.5); b.shutter(0.36, 0.25, 0.1); }],
    roll: [1.9, 0.22, 0.12, 1, b => { for (let t = 0, i = 0; t < 1.3; i++) { b.paper(t, 0.05, 0.3 + 0.35 * t, b.rr(2700, 3900), i % 2 ? 0.25 : -0.25); t += 0.085 - 0.035 * t; } b.wood(1.38, 360, 0.9); b.ring(1.38, 150, 0.7, 0.2); }],
  };
  const KITS = { a: SET, b: SOFT, c: LIVE };
  // ゲームで使う組み合わせ。tools/sound の聞き比べで選んだ物（ボタンを押す音は hud.js にある）
  const PICK = { pick: 'b', ok: 'b', open: 'b', shut: 'a', clink: 'b', build: 'c', coin: 'b', bell: 'b', good: 'a', bad: 'a', don: 'b', count: 'a', roll: 'b', combo: 'a', fanfare: 'b', kyuin: 'a', grand: 'b' };
  const seed = a => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  function render(name, { n = 0, night = false, v = 0, sr = 44100, kit = 'a' } = {}) {
    const [sec, top, , , f] = KITS[kit][name], b = bench(sr, sec, seed(name.length * 7919 + name.charCodeAt(0) * 131 + v * 977 + n * 17)); f(b, n, night); let m = 0; for (const c of [b.L, b.R]) for (const x of c) m = Math.max(m, Math.abs(x)); const g = top / (m || 1), e = Math.floor(0.012 * sr);
    for (const c of [b.L, b.R]) for (let i = 0; i < c.length; i++) c[i] *= g * Math.min(1, (c.length - 1 - i) / e); return [b.L, b.R];
  }
  // 鳴らす台。out へ直接の音と、小さな部屋の響きを送る
  function make(ac, out) {
    const sr = ac.sampleRate, store = {}, last = {}, room = ac.createConvolver(), ir = ac.createBuffer(2, Math.floor(sr * 0.9), sr);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), r = seed(91 + c); let lp = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; lp += (r() * 2 - 1 - lp) * (0.5 - 0.4 * Math.min(1, t * 2)); d[i] = t < 0.009 ? 0 : lp * Math.exp(-t * 8.5); } for (const [t, a] of [[0.011, 0.5], [0.017, -0.35], [0.026, 0.28], [0.039, -0.2]]) d[Math.floor((t + c * 0.0017) * sr)] += a; }
    room.buffer = ir; room.connect(out);
    const get = (name, n, night, v, kit = 'a') => { const k = `${kit}${name}${n}${night ? 'n' : ''}${v}`; if (!store[k]) { const [l, r] = render(name, { n, night, v, sr, kit }), b = ac.createBuffer(2, l.length, sr); b.copyToChannel(l, 0); b.copyToChannel(r, 1); store[k] = b; } return store[k]; };
    const TONAL = { bad: 1, bell: 1, roll: 1, combo: 1, good: 1, fanfare: 1, kyuin: 1, grand: 1 };
    function play(name, { n = 0, night = false, at = 0, kit = PICK[name] || 'a' } = {}) {
      const q = KITS[kit][name]; if (!q) return; n = name === 'combo' ? Math.max(0, Math.min(11, n)) : 0; night = !!(night && TONAL[name]); let v = Math.floor(Math.random() * q[3]); if (q[3] > 1 && v === last[name]) v = (v + 1) % q[3]; last[name] = v;
      const o = ac.createBufferSource(), g = ac.createGain(), w = ac.createGain(); o.buffer = get(name, n, night, v, kit); if (!TONAL[name] && kit !== 'b') o.playbackRate.value = 0.96 + Math.random() * 0.08; g.gain.value = 0.86 + Math.random() * 0.14; w.gain.value = q[2] * 1.6; o.connect(g); g.connect(out); g.connect(w).connect(room); o.start(ac.currentTime + at); return o;
    }
    // 重い音は、手が空いた時に先に作っておく
    const warm = () => { const l = []; for (const name in PICK) { const kit = PICK[name], big = ['roll', 'kyuin', 'grand'].includes(name); for (const night of TONAL[name] ? (big ? [true] : [false, true]) : [false]) for (let n = 0; n < (name === 'combo' ? 12 : 1); n++) for (let v = 0; v < KITS[kit][name][3]; v++) l.push([name, n, night, v, kit]); } const step = () => { const x = l.shift(); if (!x) return; get(...x); setTimeout(step, 40); }; setTimeout(step, 600); };
    return { play, warm };
  }
  return { make, render, SET, KITS, PICK, deg };
})();
if (typeof module !== 'undefined') module.exports = SFX;
