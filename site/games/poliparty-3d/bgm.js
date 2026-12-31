// 音楽。選挙（投票の準備から開票の終わりまで）は election、それ以外は bgm。曲は最初に触ってから読む
const BGM = (() => {
  const VOL = { bgm: 0.16, election: 0.17 }, KEY = 'seito-3d-vol', buf = {}, vol = { m: 5, s: 5 }; let G, ac, bus, now = '', cur = null, rest = 0;
  // 音量は0〜10。5が標準で、0は鳴らさない。前の「音を消す」の設定は引き継ぐ
  try { const g = k => localStorage.getItem(k), v = JSON.parse(g(KEY) || 'null'); if (v) for (const k of ['m', 's']) { if (v[k] >= 0 && v[k] <= 10) vol[k] = Math.round(v[k]); } else { if (g('seito-3d-mute') === '1') vol.s = vol.m = 0; if (g('seito-3d-bgm') === '0') vol.m = 0; if (g('seito-3d-bgm') === '1') vol.m = 5; } } catch {}
  const gain = v => (v / 5) ** 1.3;
  const want = () => (G.night || (G.s?.called && !G.s.over && !document.body.classList.contains('intro')) ? 'election' : 'bgm');
  function load(n) {
    return buf[n] = buf[n] || new Promise((ok, no) => { const e = document.createElement('script'); e.src = `audio/${n}.js`; e.onload = ok; e.onerror = no; document.head.append(e); }).then(() => {
      const t = window.TUNE[n], b = atob(t.data), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); t.data = '';
      return new Promise((ok, no) => ac.decodeAudioData(a.buffer, x => ok({ x, len: t.len, pad: t.pad }), no));
    });
  }
  const fade = (g, to, sec) => { const t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(to, t + sec); };
  function stop() { if (!cur) return; const c = cur; cur = null; fade(c.g.gain, 0, 0.9); c.o.stop(ac.currentTime + 1); }
  function check() {
    if (!ac) return; const n = vol.m && rest < 4 ? want() : ''; if (n === now) return; now = n; stop(); if (!n) return;
    load(n).then(q => { if (now !== n || cur) return; const o = ac.createBufferSource(), g = ac.createGain(); o.buffer = q.x; o.loop = true; o.loopStart = q.pad; o.loopEnd = q.pad + q.len; g.gain.value = 0; o.connect(g).connect(bus); o.start(0, q.pad); fade(g.gain, VOL[n] * gain(vol.m), n === 'election' ? 0.3 : 1.2); cur = { o, g, n }; if (n === 'bgm') load('election').catch(() => {}); })
      .catch(() => { buf[n] = null; now = '?'; rest++; });
  }
  // 大きな達成の音の間は、音楽を下げる
  function duck(sec) { if (!cur) return; const g = bus.gain, t = ac.currentTime; g.cancelScheduledValues(t); g.setValueAtTime(g.value, t); g.linearRampToValueAtTime(0.35, t + 0.06); g.setValueAtTime(0.35, t + sec); g.linearRampToValueAtTime(1, t + sec + 0.7); }
  function start(a) { if (ac) return; ac = a; bus = ac.createGain(); bus.connect(ac.destination); check(); }
  function set(k, v) { vol[k] = +v; rest = 0; try { localStorage.setItem(KEY, JSON.stringify(vol)); } catch {} if (k === 's') HUD.volume(); else { if (cur && vol.m) fade(cur.g.gain, VOL[cur.n] * gain(vol.m), 0.08); check(); } }
  // 音量の設定。題の画面と帳簿から開く
  function panel() {
    document.getElementById('vol')?.remove(); const d = document.createElement('dialog'), back = document.activeElement; d.id = 'vol'; d.setAttribute('aria-labelledby', 'volh');
    const say = v => (v ? v : 'なし'), row = (k, name) => `<label><span>${name}</span><input type="range" min="0" max="10" step="1" value="${vol[k]}" data-k="${k}"><b>${say(vol[k])}</b></label>`;
    d.innerHTML = `<h2 id="volh">音量</h2>${row('m', '音楽')}${row('s', '効果音')}<button>閉じる</button>`; document.body.append(d);
    d.addEventListener('input', e => { const k = e.target.dataset.k; set(k, e.target.value); e.target.nextElementSibling.textContent = say(vol[k]); });
    d.addEventListener('change', e => { if (e.target.dataset.k === 's') HUD.sound('good'); }); // 離した時に、その大きさで試しに鳴らす
    d.addEventListener('keydown', e => e.stopPropagation()); d.addEventListener('click', e => { if (e.target === d || e.target.closest('button')) d.close(); }); d.addEventListener('close', () => { d.remove(); back?.focus?.(); }); d.showModal();
  }
  function init(g) { G = g; for (const e of ['change', 'new', 'night:start']) G.on(e, check); setInterval(check, 500); }
  return { init, start, set, panel, duck, vol, gain, get playing() { return cur?.n || ''; } };
})();
