// 公約づくり。野党は、はじめての総選挙の前。与党は、政権が始まった翌月。争点を1つずつ開き、2つの立場から決める。3つそろうと次へ進む。計算は core.js、ここは画面だけ
// どの争点にも、どちらの立場にも、印やすすめを付けない。良い点と心配な点は、両方の立場に同じ量だけ書く
const PLEDGEUI = (() => {
  const R = typeof CORE !== 'undefined' ? CORE : require('./core.js'), N = 3, plank = id => R.PLANKS.find(p => p.id === id), ISSUE = [...new Set(R.PLANKS.map(p => p.issue))], esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  // [良い点, 心配な点]
  const SAY = {
    'tax+': ['毎日の買い物の負担が減る', '年金や医療の財源が減る'], 'tax-': ['年金や医療の財源を保てる', '毎日の買い物の負担が残る'],
    'bond+': ['伸びる分野へ先に投資できる', '将来の返済と利払いが増える'], 'bond-': ['将来の返済と利払いが減る', '投資や行政サービスが減る'],
    'edu+': ['家の収入に左右されず学べる', '毎年、大きな財源が必要になる'], 'edu-': ['教える人と授業に力を入れられる', '学費の負担が家庭に残る'],
    'def+': ['周りの国の軍備拡大に備えられる', '予算を圧迫し、緊張を高めかねない'], 'def-': ['外交と災害救助に力を回せる', '攻められた時の備えが遅れかねない'],
    'ken+': ['時代に合わせて条文を見直せる', '国の権限が広がるとの心配がある'], 'ken-': ['いまの条文の歯止めを保てる', '条文が現実に合わないとの声が残る'],
    'same+': ['同性のカップルも同じ権利を持てる', '伝統の形を大切にしたい人が反対する'], 'same-': ['続いてきた結婚の形を保てる', '同性のカップルは結婚できないまま'],
    'name+': ['名前を変えずに結婚できる', '家族で姓が分かれることに反対がある'], 'name-': ['家族が同じ姓でいられる', '名前を変える負担は残る'],
    'nuke+': ['天気に左右されない電気を作れる', '事故の危険と廃棄物の問題が残る'], 'nuke-': ['原発の事故の心配が減る', '送電網や蓄電に費用がかかる'],
    'open+': ['人手の足りない仕事を支えられる', '賃金や受け入れ体制に心配がある'], 'open-': ['地域の急な変化を抑えられる', '人手不足が重くなりかねない'],
    'old+': ['現役世代の負担が軽くなる', '長く働けない人が困る'], 'old-': ['高齢の人の暮らしを守れる', '現役世代の負担が重くなる'],
    'seats+': ['国会にかかる費用が減る', '地方や少数の声が届きにくくなる'], 'seats-': ['地方や少数の声が国会に届く', '国会にかかる費用は減らない'],
    'money+': ['お金で政策がゆがむ疑いを減らせる', '企業や団体の政治参加がせまくなる'], 'money-': ['企業や団体も政治を支えられる', 'お金で政策がゆがむ疑いが残る'],
    'wage+': ['時給で働く人の収入が増える', '小さな会社の経営が苦しくなる'], 'wage-': ['小さな会社が無理なく続けられる', '働く人の賃上げに時間がかかる'],
    'farm+': ['国内の食料と農村を支えられる', '毎年の財源が必要になる'], 'farm-': ['新しい会社が入り、値段が下がる', '農家や運送の仕事が不安定になる'],
  };
  // 政権を取ったら何をするか。守ったと数える条件（core.js の PLANKS の law・not と MORE）と同じことを書く。法律の名前は gov.js から引く
  const OR = { 'tax+': '消費税の税率を下げる', 'bond+': '教育・土木・産業の予算を大きく増やす', 'edu+': '教育の予算を大きく増やす', 'def+': '防衛の予算を大きく増やす' };
  function work(id) {
    const V = typeof GOV !== 'undefined' ? GOV : require('./gov.js'), p = plank(id), nm = l => l.map(x => `「${V.LAW[x].name}」`), law = nm(p.law), not = nm(p.not);
    return law.length ? (p.issue === 'ken' ? '憲法改正の案を1つ、国会に出す' : `${law[0]}の法律をつくる${OR[id] ? `。または、${OR[id]}` : ''}`) : (p.issue === 'ken' ? '憲法改正の案に賛成しない' : `${not[0]}の法律をつくらない`);
  }
  const cho = v => (Math.abs(v) < 0.05 ? '' : `年に約${Math.round(Math.abs(v) * 10) / 10}兆円`), net = ids => ids.reduce((t, id) => t + plank(id).cost, 0);
  const costOf = v => (!cho(v) ? '国の費用は、ほとんど変わらない' : v > 0 ? `${cho(v)}の財源が必要` : `国の費用が${cho(v)}減る`);
  const FLAG = { tax: 'tax+', edu: 'edu+', def: 'def+', peace: 'def-', care: 'old-', grow: 'bond+' }; // 始める時に選んだ「一番に訴える政策」を、1つ目の約束にする。外すこともできる
  const begin = (t, flag) => Object.assign(t, { planks: FLAG[flag] ? [FLAG[flag]] : [], look: null, hit: null });
  const head = (t, gov) => (t.look ? [plank(t.look + '+').topic, 'どちらの立場をとりますか'] : [gov ? '国民に、何を約束しますか' : '有権者に、何を約束しますか', `争点を${N}つ選び、党の立場を決める`]);
  function html(t) {
    const P = t.planks, ic = PARTYUI.ICON;
    if (t.look) {
      const mine = P.find(id => plank(id).issue === t.look), id = t.hit, p = id && plank(id), full = P.length >= N && !mine;
      return `<div class="pl-side"><div class="pl-two">${['+', '-'].map(z => t.look + z).map(x => `<button data-act="plhit" data-v="${x}" class="${x === id ? 'on' : ''}" aria-pressed="${x === id}">${esc(plank(x).name)}</button>`).join('')}</div>
<div class="pl-say">${p ? `<button data-act="plmore" aria-expanded="${!!t.more}">${t.more ? '中身を閉じる' : '中身を見る'}</button>${t.more ? `<p><i>すること</i>${esc(work(id))}</p><p><i>良い点</i>${SAY[id][0]}</p><p><i>心配な点</i>${SAY[id][1]}</p><p><i>お金</i>${costOf(p.cost)}</p>` : ''}` : ''}</div>
<div class="keys"><button class="key" data-act="${mine ? 'pldrop' : 'plback'}"><b>${mine ? '約束から外す' : 'ほかの争点'}</b></button><button class="key main" data-act="pladd" ${!p || full ? 'disabled' : ''}><b>${full ? `約束は${N}つまで` : mine ? 'これでよい' : '約束する'}</b></button></div></div>`;
    }
    const left = N - P.length; return `<div class="pl-all"><div class="pl-grid" role="group" aria-label="争点">${ISSUE.map(k => { const id = P.find(x => plank(x).issue === k); return `<button data-act="pllook" data-v="${k}" class="${id ? 'on' : ''}"><i>${ic[k]}</i><span>${plank(k + '+').topic}</span></button>`; }).join('')}</div>
<ol class="pl-own">${Array.from({ length: N }, (_, i) => (P[i] ? `<li>${esc(plank(P[i]).name)}</li>` : '<li class="no">まだ決めていない</li>')).join('')}</ol>
<button class="key main huge" data-act="plok" ${left ? 'disabled' : ''}><b>${left ? `あと${left}つ` : 'この公約で進む'}</b>${left ? '' : `<small>${net(P) > 0.05 ? `合わせて${costOf(net(P))}` : net(P) < -0.05 ? `合わせて${costOf(net(P))}` : '合わせると、国の費用はほとんど変わらない'}</small>`}</button></div>`;
  }
  // 押された時。next=次の画面へ
  function on(t, act, v) {
    if (act === 'pllook') { t.look = v; t.hit = t.planks.find(id => plank(id).issue === v) || null; } else if (act === 'plback') t.look = t.hit = null; else if (act === 'plhit') t.hit = v; else if (act === 'plmore') t.more = !t.more;
    else if (act === 'pldrop') { t.planks = t.planks.filter(id => plank(id).issue !== t.look); t.look = t.hit = null; }
    else if (act === 'pladd' && t.hit) { const i = t.planks.findIndex(id => plank(id).issue === t.look); if (i >= 0) t.planks[i] = t.hit; else if (t.planks.length < N) t.planks.push(t.hit); t.look = t.hit = null; }
    else if (act === 'plok') return t.planks.length === N ? 'next' : null; return act.startsWith('pl') ? 'draw' : null;
  }
  const names = ids => ids.map(id => esc(plank(id).name)); // 公約の名前の一覧
  return { N, SAY, work, ISSUE, begin, head, html, on, names, net, costOf };
})();
if (typeof module !== 'undefined') module.exports = PLEDGEUI;
