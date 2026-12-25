import React from 'react';
import { useLocation } from 'wouter';
import { CARD_DEFINITIONS, GAME_CONSTANTS } from '@/lib/gameTypes';
import { getTrophies } from '@/lib/trophyStore';
import { onlineAvailable } from '@/lib/online/config';

/**
 * Home Page
 * Game introduction, detailed rules, and card effects
 */

export default function Home() {
  const [, setLocation] = useLocation();
  const [showTrophies, setShowTrophies] = React.useState(false);
  const trophies = getTrophies();
  const earnedCount = trophies.filter(t => t.earned).length;

  return (
    <div className="min-h-screen overflow-y-auto bg-[#fcfcfc] text-[#1a1a1a] font-sans">
      {/* ── Hero Section ── */}
      <header className="bg-black text-white pt-20 pb-14 px-6 text-center relative overflow-hidden">
        {/* Trophy Button (Top Right) */}
        <button
          onClick={() => setShowTrophies(true)}
          aria-label="トロフィー一覧"
          className="absolute top-4 right-4 bg-white/10 hover:bg-white/20 border border-white/20 p-2 rounded-full transition-all flex items-center gap-2 group"
        >
          <span className="text-xl">🏆</span>
          {earnedCount > 0 && (
            <span className="bg-yellow-400 text-black text-[10px] font-black px-1.5 py-0.5 rounded-full -ml-1">
              {earnedCount}
            </span>
          )}
          <span className="max-w-0 overflow-hidden group-hover:max-w-xs transition-all duration-300 text-[10px] font-black uppercase tracking-widest whitespace-nowrap">
            Trophies
          </span>
        </button>

        <h1 className="text-4xl md:text-6xl font-black tracking-tighter mb-4">
          ALPHABET <span className="text-gray-400">CARD GAME</span>
        </h1>
        <p className="text-gray-400 max-w-xl mx-auto mb-8 text-base text-balance">
          26種類のアルファベットが織りなす戦略的カードバトル。<br />
          リソースを管理し、相手のLPを0にすれば勝利。
        </p>
        <button
          onClick={() => setLocation('/game')}
          className="game-btn bg-white text-black px-10 py-3 text-lg hover:bg-gray-200"
        >
          AIと対戦
        </button>
        {onlineAvailable && (
          <button
            onClick={() => setLocation('/online')}
            className="game-btn game-btn--online ml-3 px-6 py-3 text-lg"
          >
            ネット対戦
          </button>
        )}
        <div className="mt-4">
          <button onClick={() => setLocation('/tutorial')} className="game-btn game-btn--online px-6 py-3">
            はじめての方：遊び方を練習する
          </button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* ── Basic Rules ── */}
        <section className="mb-16">
          <h2 className="text-2xl font-black border-b-4 border-black pb-2 mb-6">BASIC RULES</h2>
          <div className="grid md:grid-cols-2 gap-4 md:gap-8 text-base leading-relaxed">
            <div className="space-y-4">
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1 text-lg">勝敗条件</h3>
                <p>相手プレイヤーのライフポイント (LP) を 0 にした方の勝利です。</p>
                <div className="mt-2 text-sm font-bold bg-gray-100 p-2 rounded">
                  初期LP: {GAME_CONSTANTS.INITIAL_LIFE}
                </div>
              </div>
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1 text-lg">コストとドロー</h3>
                <p>毎ターン 3 コスト回復し、山札から 2 枚ドローします。</p>
                <p className="text-gray-600 mt-1">※手札上限は {GAME_CONSTANTS.MAX_HAND_SIZE} 枚です。</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1 text-lg">召喚と攻撃</h3>
                <p>1ターンに1度、手札のカードを「Uni」として召喚できます。</p>
                <p className="mt-1">攻撃ボタンを押すと、自分のUni全員で一斉に攻撃します。</p>
              </div>
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1 text-lg">エフェクトの使用</h3>
                <p>手札のカードを「エフェクトカード」として使用し、特殊効果を発動できます。</p>
                <p className="text-gray-600 mt-1">※コストがある限り、1ターンに何枚でも使用可能です。</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Uni Details ── */}
        <section className="mb-16 bg-black text-white p-8 rounded-2xl flex flex-col md:flex-row items-center gap-8 shadow-xl">
          <div className="w-32 h-44 border-4 border-white rounded-xl flex items-center justify-center bg-zinc-900 overflow-hidden shrink-0">
            <img src={`${import.meta.env.BASE_URL}uni.webp`} alt="Uni" className="w-[80%] opacity-80" />
          </div>
          <div>
            <h2 className="text-2xl font-black mb-2 italic">ABOUT "Uni"</h2>
            <p className="text-base text-gray-300 mb-4 leading-relaxed">
              全てのアルファベットカードは、フィールドに召喚されると「Uni（ウニ）」になります。
              Uniは実体を持った兵士であり、直接攻撃の要となります。
            </p>
            <div className="inline-flex items-center gap-4 bg-zinc-800 px-4 py-2 rounded-lg border border-zinc-600">
              <span className="text-sm font-bold text-gray-300 uppercase">Status</span>
              <span className="text-xl font-black tracking-widest italic">ATK 1000 / DEF 1000</span>
            </div>
            <p className="text-sm text-gray-300 mt-4">
              ※相手の場にUniがいる場合、攻撃はまず相手のUniに向かいます。Uni同士の戦闘では双方が破壊されます。
            </p>
          </div>
        </section>

        {/* ── Battle Screen Explanation ── */}
        <section className="mb-16">
          <h2 className="text-2xl font-black border-b-4 border-black pb-2 mb-6">BATTLE SCREEN</h2>
          <div className="bg-white border-2 border-black rounded-2xl overflow-hidden shadow-lg">
            <div className="p-6 bg-black text-white">
              <h3 className="text-lg font-black italic">画面の見方と流れ</h3>
            </div>
            <div className="p-6 space-y-6 text-base leading-relaxed">
              <div className="flex gap-4">
                <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-black shrink-0">1</div>
                <div>
                  <h4 className="font-black mb-1 text-lg">フェイズ進行</h4>
                  <p>ゲームは「ドローフェイズ → メインフェイズ → エンドフェイズ」の順で進みます。メインフェイズではカードの使用やUniの召喚、攻撃が行えます。</p>
                </div>
              </div>
              <div className="flex gap-4 border-t border-gray-100 pt-6">
                <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-black shrink-0">2</div>
                <div>
                  <h4 className="font-black mb-1 text-lg">フィールド構成</h4>
                  <p>中央の仕切りを挟んで、上が相手、下が自分のフィールドです。Uniは最大 {GAME_CONSTANTS.MAX_UNI_SLOTS} 体まで並べることができます。</p>
                </div>
              </div>
              <div className="flex gap-4 border-t border-gray-100 pt-6">
                <div className="w-8 h-8 rounded-full bg-black text-white flex items-center justify-center font-black shrink-0">3</div>
                <div>
                  <h4 className="font-black mb-1 text-lg">戦闘のルール</h4>
                  <p>攻撃ボタンを押すと、自分のUniが相手のUniを狙って攻撃します。相手にUniがいない場合、直接プレイヤーにダメージを与えます。</p>
                  <p className="text-gray-600 mt-1 italic">※Uniの攻撃力は一律 {GAME_CONSTANTS.UNI_ATTACK} です。</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Card List ── */}
        <section className="mb-12">
          <h2 className="text-2xl font-black border-b-4 border-black pb-2 mb-8">CARD EFFECTS (A-Z)</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {Object.values(CARD_DEFINITIONS).map((card) => (
              <div key={card.letter} className="flex border-2 border-black rounded-xl overflow-hidden bg-white hover:border-gray-400 transition-colors">
                <div className="w-14 bg-black text-white flex items-center justify-center font-black text-2xl shrink-0 italic">
                  {card.letter}
                </div>
                <div className="p-3 flex-1">
                  <div className="flex justify-between items-center mb-1">
                    <span className="text-base font-black">{card.name}</span>
                    <span className="text-sm font-bold bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                      コスト {card.cost}
                    </span>
                  </div>
                  <p className="text-base leading-normal text-gray-700">{card.description}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Final CTA ── */}
        <div className="text-center py-12 border-t-2 border-dashed border-gray-300">
          <button
            onClick={() => setLocation('/game')}
            className="game-btn bg-black text-white px-12 py-4 text-xl font-black hover:bg-gray-800 shadow-2xl animate-pulse"
          >
            AIと対戦
          </button>
        </div>
      </main>

      <footer className="bg-zinc-100 py-8 text-center border-t border-zinc-200">
        {/* The site's front page is one folder up */}
        <a href="../" className="inline-flex items-center min-h-12 px-6 rounded-lg border-2 border-black bg-white font-bold hover:bg-gray-200">
          ← たまごまのトップへ戻る
        </a>
      </footer>

      {/* ── Trophy Modal ── */}
      {showTrophies && (
        <div className="modal-overlay z-50 p-6 flex items-center justify-center">
          <div className="bg-white w-full max-w-4xl max-h-[90vh] rounded-3xl overflow-hidden shadow-2xl border-4 border-black flex flex-col">
            <header className="bg-black text-white p-6 shrink-0 flex justify-between items-center">
              <div>
                <h2 className="text-2xl font-black italic tracking-tighter">TROPHY GALLERY</h2>
                <div className="text-sm font-bold text-gray-300 mt-1">
                  {earnedCount} / {trophies.length} 獲得
                </div>
              </div>
              <button
                onClick={() => setShowTrophies(false)}
                aria-label="閉じる"
                className="bg-white/10 hover:bg-white/20 w-10 h-10 rounded-full transition-colors"
              >
                <span className="text-xl">✕</span>
              </button>
            </header>

            <div className="p-4 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 bg-[#f9f9f9]">
              {trophies.map(t => (
                <div
                  key={t.id}
                  className={`p-4 border-2 rounded-xl transition-all ${t.earned ? 'border-yellow-400 bg-white shadow-md' : 'border-gray-200 bg-gray-100'}`}
                >
                  <div className="text-3xl mb-3">{t.earned ? '⭐' : '🔒'}</div>
                  <div className="text-base font-black mb-1 leading-tight">{t.name}</div>
                  <p className="text-sm text-gray-700 leading-normal">{t.description}</p>
                  {t.earned && t.earnedDate && (
                    <div className="text-sm text-yellow-800 mt-3 font-black bg-yellow-400/10 py-1 px-2 rounded-full inline-block">
                      {t.earnedDate}
                    </div>
                  )}
                </div>
              ))}
            </div>

            <footer className="p-4 border-t-2 border-black text-center bg-white">
              <button
                onClick={() => setShowTrophies(false)}
                className="game-btn bg-black text-white px-8 py-2"
              >
                閉じる
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}

