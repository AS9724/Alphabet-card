import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useGame } from '@/contexts/GameContext';
import { CARD_DEFINITIONS, CardLetter, GAME_CONSTANTS } from '@/lib/gameTypes';
import { canUseEffect, canSummonCard, GameAction } from '@/lib/gameEngine';
import { getAITurnActions, getAIDelayMs, getAISelectionAction } from '@/lib/ai';
import { useLocation } from 'wouter';

/* ─────────────────────────────────────────────
   Effect Popup — appears center screen when
   an effect card is used.
───────────────────────────────────────────── */
function EffectPopup({ card, onDone }: { card: CardLetter | null; onDone: () => void }) {
  useEffect(() => {
    if (card) {
      const t = setTimeout(onDone, 1800);
      return () => clearTimeout(t);
    }
  }, [card, onDone]);

  if (!card) return null;
  const def = CARD_DEFINITIONS[card];
  if (!def) return null;

  return (
    <div className="effect-popup-overlay" onClick={onDone}>
      <div className="effect-popup" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <div className="effect-popup-letter">{card}</div>
        <div className="effect-popup-name">{def.name}</div>
        <div className="effect-popup-desc">{def.description}</div>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Face‑down card (opponent's hand)
───────────────────────────────────────────── */
function CardBack({ small }: { small?: boolean }) {
  return (
    <div className={`card-back-display ${small ? 'card-sm' : ''}`}>
      <div className="card-back-pattern">✦</div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Uni card on field (face‑down, shows ATK)
───────────────────────────────────────────── */
function FieldCard({ attack, isOpponent, isAttacking }: { attack: number; isOpponent: boolean; isAttacking?: boolean }) {
  return (
    <div className={`field-card ${isOpponent ? 'field-card--opp' : 'field-card--own'} ${isAttacking ? 'uni-attacking' : ''}`}>
      <div className="field-card-img-container">
        <img src="/uni.png" alt="Uni" className="field-card-img" />
      </div>
      <div className="field-card-label">ウニ</div>
      <div className="field-card-atk">{attack}</div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Floating Text (LP changes)
───────────────────────────────────────────── */
interface FloatingTextEffect {
  id: string;
  value: number;
  type: 'damage' | 'heal';
}

function FloatingText({ value, type }: { value: number; type: 'damage' | 'heal' }) {
  const text = type === 'damage' ? `-${Math.abs(value)}` : `+${value}`;
  return (
    <div className={`floating-text floating-text--${type}`}>
      {text}
    </div>
  );
}

/* ─────────────────────────────────────────────
   Empty slot on field
───────────────────────────────────────────── */
function EmptySlot() {
  return <div className="field-slot-empty" />;
}

/* ─────────────────────────────────────────────
   Hand card (player — shows letter)
───────────────────────────────────────────── */
function HandCard({ letter, selected, onClick, onRightClick, dimmed }: {
  letter: string;
  selected: boolean;
  onClick: () => void;
  onRightClick: () => void;
  dimmed?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      onContextMenu={(e: React.MouseEvent) => { e.preventDefault(); onRightClick(); }}
      className={`hand-card ${selected ? 'hand-card--selected' : ''} ${dimmed ? 'hand-card--dimmed' : ''}`}
    >
      <span className="hand-card-letter">{letter}</span>
    </button>
  );
}

/* ─────────────────────────────────────────────
   Card detail modal (right‑click)
───────────────────────────────────────────── */
function CardDetailModal({ letter, onClose }: { letter: string; onClose: () => void }) {
  const cardDef = CARD_DEFINITIONS[letter as CardLetter];
  if (!cardDef) return null;

  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-card-detail" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <div className="modal-card-letter">{letter}</div>
        <h3 className="modal-card-name">{cardDef.name}</h3>
        <p className="modal-card-desc">{cardDef.description}</p>
        <div className="modal-card-cost">コスト: {cardDef.cost}</div>
        <button onClick={onClose} className="modal-close-btn">閉じる</button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Action menu (Use / Summon) — bottom sheet
───────────────────────────────────────────── */
function CardActionMenu({ card, canUse, canSummon, onUse, onSummon, onCancel, cost }: {
  card: CardLetter;
  canUse: boolean;
  canSummon: boolean;
  onUse: () => void;
  onSummon: () => void;
  onCancel: () => void;
  cost: number;
}) {
  const def = CARD_DEFINITIONS[card];
  if (!def) return null;
  return (
    <div className="modal-overlay action-menu-overlay" onClick={onCancel}>
      <div className="action-menu animate-slide-up" onClick={(e: React.MouseEvent) => e.stopPropagation()}>
        <div className="action-menu-header">
          <div className="action-menu-card-preview">{card}</div>
          <div className="action-menu-info">
            <div className="action-menu-name">{def.name} ({cost} Cost)</div>
            <div className="action-menu-desc">{def.description}</div>
          </div>
        </div>
        <div className="action-menu-buttons">
          <button onClick={onUse} disabled={!canUse} className="action-btn action-btn--use">
            <span className="action-btn-icon">✦</span>
            <span>使用する</span>
            <span className="action-btn-sub">エフェクト発動</span>
          </button>
          <button onClick={onSummon} disabled={!canSummon} className="action-btn action-btn--summon">
            <span className="action-btn-icon">▼</span>
            <span>召喚する</span>
            <span className="action-btn-sub">Uniとして配置</span>
          </button>
        </div>
        <button onClick={onCancel} className="action-cancel-btn">キャンセル</button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Selection Overlay (Quest / Counter)
   Used for choosing cards to return or countering.
───────────────────────────────────────────── */
function SelectionOverlay({ state, onResolve }: {
  state: NonNullable<any>;
  onResolve: (selected: CardLetter[], useCounter?: boolean) => void
}) {
  const [selected, setSelected] = useState<CardLetter[]>([]);

  if (state.type === 'QUEST') {
    const isReady = selected.length === 2;
    const cards = Array.isArray(state.cards) ? state.cards : [];
    return (
      <div className="modal-overlay selection-overlay">
        <div className="selection-modal selection-modal--large animate-fade-in max-w-4xl max-h-[90vh] overflow-y-auto">
          <h2 className="text-xl font-black mb-4">Quest: デッキに戻す2枚を選択</h2>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {cards.map((c: CardLetter, i: number) => {
              const def = CARD_DEFINITIONS[c];
              if (!def) return null;
              const isSelected = selected.includes(c);
              return (
                <button
                  key={`${c}-${i}`}
                  className={`flex flex-col text-left p-3 rounded-xl border-2 transition-all ${isSelected ? 'border-red-500 bg-red-50 ring-4 ring-red-500/10' : 'border-gray-200 hover:border-gray-400'}`}
                  onClick={() => {
                    if (isSelected) setSelected(selected.filter(x => x !== c));
                    else if (selected.length < 2) setSelected([...selected, c]);
                  }}
                >
                  <div className="flex justify-between items-center w-full mb-1">
                    <span className="font-black text-xl">{c}</span>
                    <span className="text-[10px] font-bold bg-gray-200 px-1.5 py-0.5 rounded">コスト {def.cost}</span>
                  </div>
                  <span className="text-sm font-bold truncate w-full">{def.name}</span>
                  <span className="text-[10px] text-gray-500 mt-1 line-clamp-3 leading-tight">{def.description}</span>
                  {isSelected && <div className="mt-2 text-[10px] font-bold text-red-600 uppercase tracking-tighter">選択済み (戻す)</div>}
                </button>
              )
            })}
          </div>
          <button
            disabled={!isReady}
            onClick={() => onResolve(selected)}
            className="selection-submit mt-6 w-full text-lg py-3 sticky bottom-0 z-10 shadow-xl"
          >
            決定して戻す
          </button>
        </div>
      </div>
    );
  }

  if (state.type === 'JOKER_SELECT' || state.type === 'MIRROR_SELECT') {
    const options = state.type === 'JOKER_SELECT'
      ? (Object.keys(CARD_DEFINITIONS) as CardLetter[])
      : (Array.isArray(state.cards) ? state.cards : [] as CardLetter[]);

    const isReady = selected.length === 1;

    return (
      <div className="modal-overlay selection-overlay">
        <div className="selection-modal selection-modal--large animate-fade-in max-w-4xl max-h-[90vh] overflow-y-auto">
          <h2 className="text-xl font-black mb-4">
            {state.type === 'JOKER_SELECT' ? 'Joker: 手札に加えるカードを選択' : 'Mirror: 相手が直前に使用したカードから選択'}
          </h2>
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-2">
            {options.map((c: CardLetter, i: number) => {
              const def = CARD_DEFINITIONS[c];
              if (!def) return null;
              return (
                <button
                  key={`${c}-${i}`}
                  className={`flex flex-col text-left p-3 rounded-xl border-2 transition-all ${selected.includes(c) ? 'border-black bg-gray-100 ring-4 ring-black/10' : 'border-gray-200 hover:border-gray-400'}`}
                  onClick={() => {
                    if (selected.includes(c)) setSelected([]);
                    else setSelected([c]);
                  }}
                >
                  <div className="flex justify-between items-center w-full mb-1">
                    <span className="font-black text-xl">{c}</span>
                    <span className="text-[10px] font-bold bg-gray-200 px-1.5 py-0.5 rounded">コスト {def.cost}</span>
                  </div>
                  <span className="text-sm font-bold truncate w-full">{def.name}</span>
                  <span className="text-[10px] text-gray-500 mt-1 line-clamp-3 leading-tight">{def.description}</span>
                </button>
              )
            })}
          </div>
          <button
            disabled={!isReady}
            onClick={() => onResolve(selected)}
            className="selection-submit mt-6 w-full text-lg py-3 sticky bottom-0 z-10 shadow-xl"
          >
            決定して手札に加える
          </button>
        </div>
      </div>
    );
  }



  return null;
}

/* ─────────────────────────────────────────────
   Game Log
───────────────────────────────────────────── */
function GameLogPanel({ logs, show, onToggle }: {
  logs: Array<{ turn: number; action: string; player: string }>;
  show: boolean;
  onToggle: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current && show) ref.current.scrollTop = ref.current.scrollHeight;
  }, [logs, show]);

  return (
    <div className={`log-panel ${show ? 'log-panel--open' : ''}`}>
      <button onClick={onToggle} className="log-toggle">
        ログ {show ? 'CLOSE' : 'OPEN'} ({logs.length})
      </button>
      {show && (
        <div ref={ref} className="log-scroll">
          {logs.slice(-40).map((log, i) => (
            <div key={i} className={`log-entry ${log.player === 'player1' ? 'log-entry--self' : 'log-entry--opp'}`}>
              <span className="log-turn">T{log.turn}</span> {log.action}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ═════════════════════════════════════════════
   MAIN GAME COMPONENT
═════════════════════════════════════════════ */
export default function Game() {
  const { state: gameState, dispatch } = useGame();
  const [selectedCard, setSelectedCard] = useState<CardLetter | null>(null);
  const [detailCard, setDetailCard] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [viewingBoard, setViewingBoard] = useState(false);
  const [aiProcessing, setAiProcessing] = useState(false);
  const [effectPopupCard, setEffectPopupCard] = useState<CardLetter | null>(null);
  const [, setLocation] = useLocation();

  const [playerFloatingTexts, setPlayerFloatingTexts] = useState<FloatingTextEffect[]>([]);
  const [oppFloatingTexts, setOppFloatingTexts] = useState<FloatingTextEffect[]>([]);
  const [playerAttacking, setPlayerAttacking] = useState(false);
  const [oppAttacking, setOppAttacking] = useState(false);

  const prevPlayerLife = useRef(gameState.player1.life);
  const prevOppLife = useRef(gameState.player2.life);
  const prevPlayerAttacked = useRef(gameState.player1.attackedThisTurn);
  const prevOppAttacked = useRef(gameState.player2.attackedThisTurn);

  const isPlayerTurn = gameState.currentPlayer === 'player1';
  const player = gameState.player1;
  const opponent = gameState.player2;

  // Track LP leaks/changes
  useEffect(() => {
    if (player.life !== prevPlayerLife.current) {
      const diff = player.life - prevPlayerLife.current;
      const id = `p-${Date.now()}`;
      setPlayerFloatingTexts(prev => [...prev, { id, value: diff, type: diff < 0 ? 'damage' : 'heal' }]);
      prevPlayerLife.current = player.life;
      setTimeout(() => setPlayerFloatingTexts(prev => prev.filter(t => t.id !== id)), 1200);
    }
    if (opponent.life !== prevOppLife.current) {
      const diff = opponent.life - prevOppLife.current;
      const id = `o-${Date.now()}`;
      setOppFloatingTexts(prev => [...prev, { id, value: diff, type: diff < 0 ? 'damage' : 'heal' }]);
      prevOppLife.current = opponent.life;
      setTimeout(() => setOppFloatingTexts(prev => prev.filter(t => t.id !== id)), 1200);
    }
  }, [player.life, opponent.life]);

  // Track Attack animations
  useEffect(() => {
    if (player.attackedThisTurn && !prevPlayerAttacked.current) {
      setPlayerAttacking(true);
      setTimeout(() => setPlayerAttacking(false), 800);
    }
    prevPlayerAttacked.current = player.attackedThisTurn;

    if (opponent.attackedThisTurn && !prevOppAttacked.current) {
      setOppAttacking(true);
      setTimeout(() => setOppAttacking(false), 800);
    }
    prevOppAttacked.current = opponent.attackedThisTurn;
  }, [player.attackedThisTurn, opponent.attackedThisTurn]);

  /* ── AI turn ── */
  const processAITurn = useCallback(() => {
    if (gameState.currentPlayer !== 'player2' || gameState.status !== 'playing') return;
    setAiProcessing(true);
    const actions = getAITurnActions(gameState);
    let delay = 0;
    actions.forEach((action, idx) => {
      delay += getAIDelayMs();
      setTimeout(() => {
        // Show popup for AI effect cards
        if (action.type === 'USE_EFFECT_CARD') {
          setEffectPopupCard(action.card);
        }
        dispatch(action);
        if (idx === actions.length - 1) setAiProcessing(false);
      }, delay);
    });
  }, [gameState, dispatch]);

  useEffect(() => {
    if (gameState.currentPlayer === 'player2' && gameState.status === 'playing' && !aiProcessing && !gameState.selectionState) {
      const t = setTimeout(processAITurn, 600);
      return () => clearTimeout(t);
    }
  }, [gameState.currentPlayer, gameState.status, aiProcessing, processAITurn, gameState.selectionState]);

  /* ── AI selection (Counter/Quest) ── */
  useEffect(() => {
    if (gameState.selectionState?.playerId === 'player2' && gameState.status === 'playing') {
      const action = getAISelectionAction(gameState);
      if (action) {
        const delay = getAIDelayMs();
        setTimeout(() => {
          dispatch(action);
        }, delay);
      }
    }
  }, [gameState.selectionState, gameState.status, dispatch]);

  /* ── handlers ── */
  const handleCardClick = (card: CardLetter) => {
    if (!isPlayerTurn || aiProcessing) return;
    setSelectedCard(card);
  };

  const handleUseCard = () => {
    if (!selectedCard || !isPlayerTurn) return;
    setEffectPopupCard(selectedCard);
    dispatch({ type: 'USE_EFFECT_CARD', playerId: 'player1', card: selectedCard });
    setSelectedCard(null);
  };

  const handleSummonCard = () => {
    if (!selectedCard || !isPlayerTurn) return;
    dispatch({ type: 'SUMMON_UNI', playerId: 'player1', card: selectedCard });
    setSelectedCard(null);
  };

  const handleAttackAll = () => {
    if (isPlayerTurn && player.unis.length > 0) {
      dispatch({ type: 'ATTACK_ALL', playerId: 'player1' });
    }
  };

  const handleEndTurn = () => {
    if (isPlayerTurn) dispatch({ type: 'END_TURN' });
  };

  const handleReset = () => {
    dispatch({ type: 'RESET_GAME' });
    setSelectedCard(null);
    setAiProcessing(false);
    setViewingBoard(false);
  };

  const playerCanUseEffect = selectedCard ? (
    canUseEffect(gameState, 'player1', selectedCard) &&
    (selectedCard !== 'W' || opponent.commonGraveyard.length > 0)
  ) : false;
  const playerCanSummonCard = canSummonCard(gameState, 'player1');

  const handleResolveSelection = (selected: CardLetter[], useCounter?: boolean) => {
    dispatch({ type: 'RESOLVE_SELECTION', selectedCards: selected, useCounter });
  };

  const MAX_FIELD = 5;

  return (
    <div className="game-root">

      {/* ── Top bar ── */}
      <header className="top-bar">
        <button onClick={() => setLocation('/')} className="top-btn">← 戻る</button>
        <div className="top-info">
          <span>ターン {gameState.turn}</span>
          <span className="top-sep">|</span>
          <span className={isPlayerTurn ? 'you-indicator' : 'opp-indicator'}>
            {isPlayerTurn ? 'あなたのターン' : (aiProcessing ? 'AI思考中…' : '相手のターン')}
          </span>
        </div>
        <button onClick={handleReset} className="top-btn">リセット</button>
      </header>

      {/* ── Board ── */}
      <main className="board">

        {/* ── Opponent Hand (face‑down) ── */}
        <div className="hand-row hand-row--opp">
          {opponent.hand.map((_: CardLetter, i: number) => (
            <CardBack key={`ohand-${i}`} />
          ))}
        </div>

        {/* ── Opponent stats ── */}
        <div className="stats-row">
          <div className="stat-block">
            <span className="stat-label">AI</span>
            <span className="stat-lp">{opponent.life}</span>
            <div className="lp-bar"><div className="lp-fill lp-fill--opp" style={{ width: `${(opponent.life / GAME_CONSTANTS.INITIAL_LIFE) * 100}%` }} /></div>
            {oppFloatingTexts.map(t => (
              <FloatingText key={t.id} value={t.value} type={t.type} />
            ))}
          </div>
          <div className="stat-side">
            <span>手札 {opponent.hand.length}</span>
            <span>デッキ {opponent.deck.length}</span>
            <span>墓地 {opponent.graveyard.length}</span>
            <span>コスト {opponent.cost}/3</span>
          </div>
          <div className="applied-effects">
            {opponent.appliedEffects.map((e, i) => (
              <span key={i} className={`effect-icon effect-icon--${e.card}`} title={CARD_DEFINITIONS[e.card]?.name || e.card}>
                {e.card}
              </span>
            ))}
          </div>
        </div>

        {/* ── Opponent field ── */}
        <div className="field-row">
          <div className="field-side-box">
            <div className="deck-icon">山</div>
            <div className="deck-count">{opponent.deck.length}</div>
          </div>
          <div className="field-cards">
            {Array.from({ length: MAX_FIELD }).map((_, idx) => (
              <div key={`of-${idx}`}>
                {idx < opponent.unis.length ? (
                  <FieldCard attack={(opponent.unis[idx] as any).attack} isOpponent={true} isAttacking={oppAttacking} />
                ) : (
                  <EmptySlot />
                )}
              </div>
            ))}
          </div>
          <div className="field-side-box">
            <div className="grave-icon">墓</div>
            <div className="grave-count">{opponent.graveyard.length}</div>
          </div>
        </div>

        {/* ── Center divider ── */}
        <div className="center-divider">
          <div className="divider-line" />
          {/* Status badges */}
          <div className="badges">
            {!player.canPlayCards && <span className="badge badge--red">行動不能</span>}
            {!player.canSummon && <span className="badge badge--purple">召喚不可</span>}
            {player.appliedEffects.length > 0 && (
              <span className="badge badge--blue">
                {player.appliedEffects.map(e => CARD_DEFINITIONS[e.card]?.name || e.card).join(', ')}
              </span>
            )}
          </div>
          <div className="divider-line" />
        </div>

        {/* ── Player field ── */}
        <div className="field-row">
          <div className="field-side-box">
            <div className="deck-icon">山</div>
            <div className="deck-count">{player.deck.length}</div>
          </div>
          <div className="field-cards">
            {Array.from({ length: MAX_FIELD }).map((_, idx) => (
              <div key={`pf-${idx}`}>
                {idx < player.unis.length ? (
                  <FieldCard attack={(player.unis[idx] as any).attack} isOpponent={false} isAttacking={playerAttacking} />
                ) : (
                  <EmptySlot />
                )}
              </div>
            ))}
          </div>
          <div className="field-side-box">
            <div className="grave-icon">墓</div>
            <div className="grave-count">{player.graveyard.length}</div>
          </div>
        </div>

        {/* ── Player stats ── */}
        <div className="stats-row">
          <div className="stat-block">
            <span className="stat-label">YOU</span>
            <span className="stat-lp stat-lp--you">{player.life}</span>
            <div className="lp-bar"><div className="lp-fill lp-fill--you" style={{ width: `${(player.life / GAME_CONSTANTS.INITIAL_LIFE) * 100}%` }} /></div>
            {playerFloatingTexts.map(t => (
              <FloatingText key={t.id} value={t.value} type={t.type} />
            ))}
          </div>
          <div className="stat-side">
            <span>コスト {player.cost}/3</span>
            <span>エフェクト {player.effectCardsUsedThisTurn}</span>
            <span>墓地 {player.graveyard.length}</span>
            <span>召喚 {player.summonedThisTurn ? '済' : '可'}</span>
          </div>
          <div className="applied-effects">
            {player.appliedEffects.map((e, i) => (
              <span key={i} className={`effect-icon effect-icon--${e.card}`} title={CARD_DEFINITIONS[e.card]?.name || e.card}>
                {e.card}
              </span>
            ))}
          </div>
        </div>

        {/* ── X-Ray reveal (Only show if this player revealed it) ── */}
        {player.xrayRevealed && (
          <div className="xray-banner">
            <span>X-Ray</span>
            {opponent.hand.map((c: CardLetter, i: number) => (
              <span key={i} className="xray-card">{c}</span>
            ))}
            {opponent.deck.length > 0 && (
              <>
                <span className="xray-sep">|次</span>
                <span className="xray-card xray-card--deck">{opponent.deck[opponent.deck.length - 1]}</span>
              </>
            )}
          </div>
        )}

      </main>

      {/* ── Action buttons ── */}
      <div className="action-row">
        {player.unis.length > 0 && (
          <button
            onClick={handleAttackAll}
            disabled={!isPlayerTurn || aiProcessing || !player.canDirectAttack || player.attackedThisTurn}
            className="game-btn game-btn--attack"
          >
            攻撃 ({player.unis.reduce((s: number, c: any) => s + c.attack, 0)})
          </button>
        )}
        <button
          onClick={handleEndTurn}
          disabled={!isPlayerTurn || aiProcessing}
          className="game-btn game-btn--end"
        >
          ターン終了
        </button>
      </div>

      {/* ── Player Hand ── */}
      <div className="hand-row hand-row--player">
        {player.hand.map((card: CardLetter, idx: number) => (
          <HandCard
            key={`${card}-${idx}`}
            letter={card}
            selected={selectedCard === card}
            onClick={() => handleCardClick(card)}
            onRightClick={() => setDetailCard(card)}
            dimmed={!isPlayerTurn || aiProcessing || !player.canPlayCards}
          />
        ))}
      </div>
      <div className="hand-hint">タップで選択 · 右クリックで詳細</div>

      {/* ── Game Log ── */}
      <GameLogPanel logs={gameState.log} show={showLog} onToggle={() => setShowLog(!showLog)} />

      {/* ── Effect popup ── */}
      <EffectPopup card={effectPopupCard} onDone={() => setEffectPopupCard(null)} />

      {/* ── Action menu ── */}
      {selectedCard && isPlayerTurn && !aiProcessing && (
        <CardActionMenu
          card={selectedCard}
          canUse={playerCanUseEffect}
          canSummon={playerCanSummonCard}
          cost={CARD_DEFINITIONS[selectedCard].cost}
          onUse={handleUseCard}
          onSummon={handleSummonCard}
          onCancel={() => setSelectedCard(null)}
        />
      )}

      {/* ── Selection Overlay (Only show if it's player1's turn to select) ── */}
      {gameState.selectionState && gameState.selectionState.playerId === 'player1' && (
        <SelectionOverlay
          state={gameState.selectionState}
          onResolve={handleResolveSelection}
        />
      )}

      {/* ── Card detail modal ── */}
      {detailCard && <CardDetailModal letter={detailCard} onClose={() => setDetailCard(null)} />}

      {/* ── Game Over ── */}
      {gameState.status !== 'playing' && !viewingBoard && (
        <div className="modal-overlay">
          <div className="gameover-modal relative">
            <div className={`gameover-header ${gameState.status === 'player1-win' ? 'gameover--win' : 'gameover--lose'}`}>
              <div className="gameover-title">
                {gameState.status === 'player1-win' ? 'VICTORY' : 'DEFEAT'}
              </div>
              <div className="gameover-subtitle">
                {gameState.status === 'player1-win' ? 'おめでとうございます！' : '次回に期待！'}
              </div>
            </div>
            <div className="gameover-body">
              <div className="gameover-stat"><span>ターン</span><span>{gameState.turn}</span></div>
              <div className="gameover-stat"><span>あなた</span><span>{player.life} LP</span></div>
              <div className="gameover-stat"><span>AI</span><span>{opponent.life} LP</span></div>

              {Array.isArray(gameState.earnedTrophies) && gameState.earnedTrophies.length > 0 && (
                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="text-xs font-black text-yellow-700 uppercase mb-2 tracking-widest flex items-center gap-2">
                    <span className="text-lg">🏆</span> 新しいトロフィーを獲得！
                  </div>
                  <div className="space-y-1">
                    {gameState.earnedTrophies.filter((t: any) => t && typeof t === 'object').map((t: any) => (
                      <div key={t?.id || Math.random()} className="text-sm font-bold flex items-center gap-2">
                        <span className="text-yellow-600">★</span> {t?.name || 'Trophy'}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <button onClick={handleReset} className="gameover-btn gameover-btn--play">もう一度</button>
              <button onClick={() => setLocation('/')} className="gameover-btn gameover-btn--home">ホーム</button>
              <button onClick={() => { setViewingBoard(true); setShowLog(true); }} className="gameover-btn bg-gray-200 text-black hover:bg-gray-300 mt-2">
                盤面・ログを見る
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Viewing Board Notice ── */}
      {gameState.status !== 'playing' && viewingBoard && (
        <div className="fixed top-20 right-4 z-50">
          <button
            onClick={() => setViewingBoard(false)}
            className="bg-black text-white px-6 py-3 rounded-full font-black shadow-2xl animate-bounce hover:bg-gray-800"
          >
            ← 結果画面に戻る
          </button>
        </div>
      )}
    </div>
  );
}
