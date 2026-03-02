import React from 'react';
import { useLocation } from 'wouter';
import { Button } from '@/components/ui/button';
import { CARD_DEFINITIONS, GAME_CONSTANTS } from '@/lib/gameTypes';

/**
 * Home Page
 * Game introduction, detailed rules, and card effects
 */

export default function Home() {
  const [, setLocation] = useLocation();

  return (
    <div className="min-h-screen overflow-y-auto bg-[#fcfcfc] text-[#1a1a1a] font-sans">
      {/* ── Hero Section ── */}
      <header className="bg-black text-white py-12 px-6 text-center">
        <h1 className="text-4xl md:text-6xl font-black tracking-tighter mb-4">
          ALPHABET <span className="text-gray-400">CARD GAME</span>
        </h1>
        <p className="text-gray-400 max-w-xl mx-auto mb-8 text-sm md:text-base">
          26種類のアルファベットが織りなす戦略的カードバトル。<br />
          リソースを管理し、相手のLPを0にすれば勝利。
        </p>
        <button
          onClick={() => setLocation('/game')}
          className="game-btn bg-white text-black px-10 py-3 text-lg hover:bg-gray-200"
        >
          GAME START
        </button>
      </header>

      <main className="max-w-4xl mx-auto px-6 py-12">
        {/* ── Basic Rules ── */}
        <section className="mb-16">
          <h2 className="text-2xl font-black border-b-4 border-black pb-2 mb-6">BASIC RULES</h2>
          <div className="grid md:grid-cols-2 gap-8 text-sm leading-relaxed">
            <div className="space-y-4">
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1">勝敗条件</h3>
                <p>相手プレイヤーのライフポイント (LP) を 0 にした方の勝利です。</p>
                <div className="mt-2 text-xs font-bold bg-gray-100 p-2 rounded">
                  初期LP: {GAME_CONSTANTS.INITIAL_LIFE}
                </div>
              </div>
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1">コストとドロー</h3>
                <p>毎ターン 3 コスト回復し、山札から 2 枚ドローします。</p>
                <p className="text-gray-500 mt-1">※手札上限は {GAME_CONSTANTS.MAX_HAND_SIZE} 枚です。</p>
              </div>
            </div>
            <div className="space-y-4">
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1">召喚と攻撃</h3>
                <p>1ターンに1度、手札のカードを「Uni」として召喚できます。</p>
                <p className="mt-1">攻撃ボタンを押すと、自分のUni全員で一斉に攻撃します。</p>
              </div>
              <div className="bg-white p-4 border-2 border-black rounded-lg">
                <h3 className="font-black mb-1">エフェクトの使用</h3>
                <p>手札のカードを「エフェクトカード」として使用し、特殊効果を発動できます。</p>
                <p className="text-gray-500 mt-1">※1ターンに最大 {GAME_CONSTANTS.MAX_EFFECT_CARDS_PER_TURN} 枚まで使用可能。</p>
              </div>
            </div>
          </div>
        </section>

        {/* ── Uni Details ── */}
        <section className="mb-16 bg-black text-white p-8 rounded-2xl flex flex-col md:flex-row items-center gap-8 shadow-xl">
          <div className="w-32 h-44 border-4 border-white rounded-xl flex items-center justify-center bg-zinc-900 overflow-hidden shrink-0">
            <img src="/uni.png" alt="Uni" className="w-[80%] opacity-80" />
          </div>
          <div>
            <h2 className="text-2xl font-black mb-2 italic">ABOUT "Uni"</h2>
            <p className="text-sm text-gray-400 mb-4 leading-relaxed">
              全てのアルファベットカードは、フィールドに召喚されると「Uni（ユニ）」というコモンカードになります。
              Uniは実体を持った兵士であり、直接攻撃の要となります。
            </p>
            <div className="inline-flex items-center gap-4 bg-zinc-800 px-4 py-2 rounded-lg border border-zinc-600">
              <span className="text-xs font-bold text-gray-500 uppercase">Status</span>
              <span className="text-xl font-black tracking-widest italic">ATK 1000 / DEF 1000</span>
            </div>
            <p className="text-xs text-gray-500 mt-4">
              ※相手の場にUniがいる場合、攻撃はまず相手のUniに向かいます。Uni同士の戦闘では双方が破壊されます。
            </p>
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
                    <span className="text-xs font-black uppercase tracking-wider">{card.name}</span>
                    <span className="text-[10px] font-bold bg-gray-100 px-2 py-0.5 rounded border border-gray-200">
                      COST {card.cost}
                    </span>
                  </div>
                  <p className="text-[12px] leading-snug text-gray-600 font-medium">{card.description}</p>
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
            PLAY NOW
          </button>
        </div>
      </main>

      <footer className="bg-zinc-100 py-8 text-center text-[10px] font-bold text-gray-400 border-t border-zinc-200 uppercase tracking-widest">
        Alphabet Card Game Engine v1.0 | Pure Strategy Battle
      </footer>
    </div>
  );
}
