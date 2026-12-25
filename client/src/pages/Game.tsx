import React, { useState, useEffect, useLayoutEffect, useRef, useCallback, useSyncExternalStore } from 'react';
import { useGame } from '@/contexts/GameContext';
import { CARD_DEFINITIONS, CardLetter, GAME_CONSTANTS, GameState } from '@/lib/gameTypes';
import { canAttack, canUseEffect, canSummonCard } from '@/lib/gameEngine';
import { getNextAIAction, getAIDelayMs } from '@/lib/ai';
import type { GameAction } from '@/lib/gameEngine';
import { FRESH_INFO, type Match, type MatchInfo, type RemoteMove } from '@/lib/online/view';
import * as fx from '@/lib/fx';
import { isMuted, playSound, setMuted, unlockSound } from '@/lib/sound';
import { checkAchievements, Trophy } from '@/lib/trophyStore';
import { useLocation } from 'wouter';

/* ─────────────────────────────────────────────
   LP that counts to its new value
───────────────────────────────────────────── */
function LifeNumber({ value, className }: { value: number; className: string }) {
  const [shown, setShown] = useState(value);
  const from = useRef(value);

  useEffect(() => {
    const start = from.current;
    if (start === value) return;
    const began = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = Math.min(1, Math.max(0, now - began) / 550);
      from.current = Math.round(start + (value - start) * (1 - (1 - t) ** 3));
      setShown(from.current);
      if (t < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [value]);

  return <span className={className}>{shown}</span>;
}

/* ─────────────────────────────────────────────
   Sound on / off
───────────────────────────────────────────── */
function SoundButton() {
  const [off, setOff] = useState(isMuted);
  return (
    <button
      className="top-btn"
      aria-pressed={!off}
      aria-label="効果音"
      onClick={() => {
        setMuted(!off);
        setOff(!off);
        playSound('tap');
      }}
    >
      音 {off ? 'OFF' : 'ON'}
    </button>
  );
}

/* ─────────────────────────────────────────────
   Face‑down card (opponent's hand)
───────────────────────────────────────────── */
function CardBack({ away }: { away?: boolean }) {
  return (
    <div className={`card-back-display ${away ? 'hand-card--away' : ''}`}>
      <div className="card-back-pattern">✦</div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Uni card on field (face‑down, shows ATK)
───────────────────────────────────────────── */
function FieldCard({ id, attack, isOpponent, order }: { id: string; attack: number; isOpponent: boolean; order: number }) {
  return (
    <div data-uni={id} style={{ animationDelay: `${order * 90}ms` }} className={`field-card ${isOpponent ? 'field-card--opp' : 'field-card--own'}`}>
      <div className="field-card-img-container">
        <img src={`${import.meta.env.BASE_URL}uni.webp`} alt="Uni" className="field-card-img" />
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
function HandCard({ letter, selected, usable, onClick, onRightClick, dimmed, away }: {
  letter: CardLetter;
  selected: boolean;
  /** Pressing the selected card again uses it */
  usable: boolean;
  onClick: () => void;
  onRightClick: () => void;
  dimmed?: boolean;
  away?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      onContextMenu={(e: React.MouseEvent) => { e.preventDefault(); onRightClick(); }}
      aria-pressed={selected}
      aria-label={`${letter} ${CARD_DEFINITIONS[letter].name}（コスト${CARD_DEFINITIONS[letter].cost}）${selected && usable ? 'もう一度押すと使用' : ''}`}
      className={`hand-card ${selected ? 'hand-card--selected' : ''} ${dimmed ? 'hand-card--dimmed' : ''} ${away ? 'hand-card--away' : ''}`}
    >
      <span className="hand-card-cost">{CARD_DEFINITIONS[letter].cost}</span>
      <span className="hand-card-letter">{letter}</span>
      {selected
        ? <span className={`hand-card-use ${usable ? '' : 'hand-card-use--off'}`}>使用</span>
        : <span className="hand-card-name">{CARD_DEFINITIONS[letter].name}</span>}
    </button>
  );
}

/* ─────────────────────────────────────────────
   Cost pips
───────────────────────────────────────────── */
function CostPips({ cost }: { cost: number }) {
  const total = Math.max(GAME_CONSTANTS.COST_PER_TURN, cost);
  return (
    <span className="cost-pips" role="img" aria-label={`コスト ${cost}`}>
      {Array.from({ length: total }).map((_, i) => (
        <span key={i} className={`cost-pip ${i < cost ? 'cost-pip--on' : ''}`} />
      ))}
    </span>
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
   What the selected card does — opens above the board, so that the hand
   stays in reach and tapping another card just switches it
───────────────────────────────────────────── */
function CardInfo({ card, onClose }: { card: CardLetter; onClose: () => void }) {
  const def = CARD_DEFINITIONS[card];
  return (
    <section className="action-menu" aria-label="選んだカード">
      <button onClick={onClose} className="action-close-btn" aria-label="閉じる">✕</button>
      <div className="action-menu-header" aria-live="polite">
        <div className="action-menu-card-preview">{card}</div>
        <div className="action-menu-info">
          <div className="action-menu-name">{def.name} <small>コスト {def.cost}</small></div>
          <div className="action-menu-desc">{def.description}</div>
        </div>
      </div>
    </section>
  );
}

/* ─────────────────────────────────────────────
   Selection Overlay (Quest / Counter)
   Used for choosing cards to return or countering.
───────────────────────────────────────────── */
function SelectionOverlay({ state, onResolve }: {
  state: NonNullable<GameState['selectionState']>;
  onResolve: (selected: CardLetter[]) => void
}) {
  // Indices, not letters: the choices can contain duplicates
  const [selected, setSelected] = useState<number[]>([]);

  const isQuest = state.type === 'QUEST';
  const cards = state.type === 'JOKER_SELECT'
    ? (Object.keys(CARD_DEFINITIONS) as CardLetter[])
    : (state.cards ?? []);
  const required = isQuest ? Math.min(GAME_CONSTANTS.QUEST_RETURN, cards.length) : 1;
  const missing = required - selected.length;

  const toggle = (i: number) => {
    playSound('tap');
    if (selected.includes(i)) setSelected(selected.filter(x => x !== i));
    else if (!isQuest) setSelected([i]);
    else if (missing > 0) setSelected([...selected, i]);
  };

  const title = isQuest
    ? `Quest：デッキに戻す${required}枚を選ぶ`
    : state.type === 'JOKER_SELECT'
      ? 'Joker：手札に加える1枚を選ぶ'
      : 'Mirror：相手が使ったカードから1枚を選ぶ';

  return (
    <div className="modal-overlay selection-overlay">
      <div className="selection-modal animate-fade-in" role="dialog" aria-modal="true" aria-label={title}>
        <h2>{title}</h2>
        <div className="selection-list">
          {cards.map((c, i) => {
            const def = CARD_DEFINITIONS[c];
            const isSelected = selected.includes(i);
            return (
              <button
                key={`${c}-${i}`}
                className={`selection-card ${isSelected ? 'selection-card--on' : ''} ${isQuest ? 'selection-card--return' : ''}`}
                aria-pressed={isSelected}
                disabled={isQuest && missing === 0 && !isSelected}
                onClick={() => toggle(i)}
              >
                <span className="selection-card-letter">{c}</span>
                <span className="selection-card-text">
                  <span className="selection-card-head">
                    <b>{def.name}</b>
                    <span>{isSelected ? (isQuest ? '戻す' : '選択中') : `コスト ${def.cost}`}</span>
                  </span>
                  <span className="selection-card-desc">{def.description}</span>
                </span>
              </button>
            );
          })}
        </div>
        <button
          disabled={missing > 0}
          onClick={() => onResolve(selected.map(i => cards[i]))}
          className="selection-submit"
        >
          {missing > 0 ? `あと${missing}枚選んでください` : isQuest ? `この${required}枚を戻す` : '手札に加える'}
        </button>
      </div>
    </div>
  );
}

/* ─────────────────────────────────────────────
   Game Log
───────────────────────────────────────────── */
/** The card a log line is about, e.g. "Attack(A)を使用" */
const loggedCard = (action: string) => action.match(/\(([A-Z])(?:を使用)?\)/)?.[1];

/** All 26 cards, to look up an effect at any time */
function CardIndex({ onOpen }: { onOpen: (letter: string) => void }) {
  return (
    <nav className="card-index" aria-label="カード一覧">
      {Object.values(CARD_DEFINITIONS).map(card => (
        <button key={card.letter} className="card-index-btn" onClick={() => onOpen(card.letter)} aria-label={`${card.letter} ${card.name}の効果を見る`}>
          {card.letter}
        </button>
      ))}
    </nav>
  );
}

function GameLogPanel({ logs, show, onToggle, onOpenCard }: {
  logs: Array<{ turn: number; action: string; player: string }>;
  show: boolean;
  onToggle: () => void;
  onOpenCard: (letter: string) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.scrollTop = ref.current.scrollHeight;
  }, [logs, show]);

  const latest = logs[logs.length - 1];

  return (
    <aside className={`log-panel ${show ? 'log-panel--open' : ''}`}>
      <button onClick={onToggle} className="log-toggle" aria-expanded={show}>
        <span className="log-toggle-title">バトルログ</span>
        <span className="log-latest">{latest ? latest.action : 'まだ行動はありません'}</span>
        <span className="log-toggle-arrow">{show ? '▼' : '▲'}</span>
      </button>
      <div ref={ref} className="log-scroll">
        {logs.slice(-40).map((log, i) => {
          const card = loggedCard(log.action);
          const className = `log-entry ${log.player === 'player1' ? 'log-entry--self' : 'log-entry--opp'}`;
          const line = <><span className="log-turn">T{log.turn}</span> {log.action}</>;
          return card ? (
            <button key={i} className={`${className} log-entry--card`} onClick={() => onOpenCard(card)}>
              <span>{line}</span>
              <span className="log-look">効果</span>
            </button>
          ) : <div key={i} className={className}>{line}</div>;
        })}
      </div>
    </aside>
  );
}

const NO_SUBSCRIPTION = () => () => {};

/* ─────────────────────────────────────────────
   Online: connection problems, and a way out when the other player is gone
───────────────────────────────────────────── */
function MatchNotice({ info, foeTurn, moveCount, onClaim }: {
  info: MatchInfo;
  foeTurn: boolean;
  moveCount: number;
  onClaim: () => void;
}) {
  const [canClaim, setCanClaim] = useState(false);
  const away = !info.foeOnline;
  const watching = info.connected && (away || foeTurn);

  useEffect(() => {
    setCanClaim(false);
    if (!watching) return;
    const t = setTimeout(() => setCanClaim(true), away ? 45_000 : 120_000);
    return () => clearTimeout(t);
  }, [watching, away, moveCount]);

  const text = info.rejected
    ? '通信がずれて続けられなくなりました。左上の「戻る」からやり直してください。'
    : !info.connected
      ? '通信が切れました。つなぎ直しています…'
      : away
        ? '相手の通信が切れています。戻るのを待っています…'
        : canClaim ? '相手がしばらく動いていません。' : '';
  if (!text) return null;
  return (
    <div className="match-notice" role="status">
      <span>{text}</span>
      {canClaim && !info.rejected && <button onClick={onClaim}>待たずに勝ちにする</button>}
    </div>
  );
}

/* ═════════════════════════════════════════════
   MAIN GAME COMPONENT
═════════════════════════════════════════════ */
/** A quick double tap only selects the card, it doesn't use it */
const DOUBLE_TAP_MS = 350;

/** The practice match: only what is being taught can be done, explained in a bar at the bottom */
interface LessonProps {
  allows: (action: GameAction) => boolean;
  bar: React.ReactNode;
  onPlay: () => void;
  onAgain: () => void;
}

export default function Game({ match, onExit, onWin, lesson }: {
  match?: Match;
  onExit?: () => void;
  /** Counts a win for the ranking and returns the new total */
  onWin?: () => Promise<number>;
  lesson?: LessonProps;
}) {
  const { state: gameState, dispatch } = useGame();
  const [selection, setSelection] = useState<{ idx: number; card: CardLetter } | null>(null);
  const [detailCard, setDetailCard] = useState<string | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [viewingBoard, setViewingBoard] = useState(false);
  const [earnedTrophies, setEarnedTrophies] = useState<Trophy[]>([]);
  const selectedAt = useRef(0);
  const handArea = useRef<HTMLDivElement>(null);
  const [summonX, setSummonX] = useState(0);
  // While an action is being animated nothing else can be played
  const [busy, setBusy] = useState(false);
  const [castingIdx, setCastingIdx] = useState<number | null>(null);
  const [showResult, setShowResult] = useState(false);
  const [, setLocation] = useLocation();

  // Online: moves of the other player, waiting for their turn to be shown
  const [inbox, setInbox] = useState<RemoteMove[]>([]);
  const [askedRematch, setAskedRematch] = useState(false);
  const info = useSyncExternalStore(match?.subscribeInfo ?? NO_SUBSCRIPTION, match?.getInfo ?? (() => FRESH_INFO));
  const foeName = match?.foeName ?? 'AI';
  const practice = !!lesson;

  const [playerFloatingTexts, setPlayerFloatingTexts] = useState<FloatingTextEffect[]>([]);
  const [oppFloatingTexts, setOppFloatingTexts] = useState<FloatingTextEffect[]>([]);

  const prevPlayerLife = useRef(gameState.player1.life);
  const prevOppLife = useRef(gameState.player2.life);
  const prevState = useRef(gameState);
  const lastAction = useRef<GameAction | null>(null);
  const positions = useRef(new Map<string, DOMRect>());
  const fxLayer = useRef<HTMLDivElement>(null);

  const isPlayerTurn = gameState.currentPlayer === 'player1';
  const player = gameState.player1;
  const opponent = gameState.player2;
  // Lapses when the hand shifts (a card stolen or erased), so a tap never plays a different card
  const selectedIdx = selection && player.hand[selection.idx] === selection.card ? selection.idx : null;
  const selectedCard = selectedIdx !== null ? player.hand[selectedIdx] : null;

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

  /* ── Effects layer, and sound: allowed by the browser from the first tap on ── */
  useEffect(() => {
    const events = ['pointerdown', 'click', 'keydown'];
    events.forEach(type => window.addEventListener(type, unlockSound));
    unlockSound();
    const unmount = fx.mountFx(fxLayer.current!);
    return () => {
      events.forEach(type => window.removeEventListener(type, unlockSound));
      unmount();
    };
  }, []);

  useEffect(() => fx.setFoeName(foeName), [foeName]);

  /* ── A tap skips the animation that is playing ── */
  useEffect(() => {
    if (!busy) return;
    window.addEventListener('pointerdown', fx.skipFx);
    return () => window.removeEventListener('pointerdown', fx.skipFx);
  }, [busy]);

  /* ── Every action goes through here: animate it, then let the rules apply it ── */
  const perform = useCallback(async (action: GameAction, handIdx?: number, remote?: RemoteMove) => {
    const isCurrent = fx.beginFx();
    if (action.type === 'USE_EFFECT_CARD' || action.type === 'ATTACK_ALL') {
      const by = action.playerId;
      const foe = gameState[by === 'player1' ? 'player2' : 'player1'];
      setBusy(true);
      if (action.type === 'USE_EFFECT_CARD') {
        const idx = handIdx ?? gameState[by].hand.indexOf(action.card);
        const source = document.querySelector(`[data-fx="${by}-hand"]`)?.children[idx] ?? null;
        setCastingIdx(idx);
        await fx.castCard(action.card, by, source, foe.lastPlayedEffect);
      } else {
        await fx.attack(by, gameState[by], foe);
      }
      if (!isCurrent()) return;
    }
    positions.current = fx.uniPositions();
    lastAction.current = action;
    setCastingIdx(null);
    setBusy(false);
    if (remote) {
      dispatch({ type: 'SHOW_STATE', state: { ...remote.state, log: [...gameState.log, ...remote.news] } });
    } else if (match) {
      dispatch({ type: 'SHOW_STATE', state: match.play(action, gameState) });
    } else {
      dispatch(action);
    }
  }, [gameState, dispatch, match]);

  /* ── Online: show the other player's moves one after the other ── */
  useEffect(() => match?.receiveWith(move => setInbox(moves => [...moves, move])), [match]);

  useEffect(() => {
    if (busy || inbox.length === 0) return;
    const [move] = inbox;
    setInbox(moves => moves.slice(1));
    if (move.action) void perform(move.action, undefined, move);
    else dispatch({ type: 'SHOW_STATE', state: { ...move.state, log: [...gameState.log, ...move.news] } });
  }, [inbox, busy, perform, dispatch, gameState.log]);

  /* ── Online: the other player gave up or left ── */
  const winByDefault = useCallback((reason: string) => {
    dispatch({
      type: 'SHOW_STATE',
      state: {
        ...gameState,
        status: 'player1-win',
        selectionState: null,
        log: [...gameState.log, { turn: gameState.turn, player: 'player2', action: reason, timestamp: Date.now() }],
      },
    });
  }, [gameState, dispatch]);

  useEffect(() => {
    if (info.foeLeft && !busy && inbox.length === 0 && gameState.status === 'playing') winByDefault('相手が退出しました');
  }, [info.foeLeft, busy, inbox.length, gameState.status, winByDefault]);

  /* ── React to what the rules decided ── */
  useEffect(() => {
    const before = prevState.current;
    prevState.current = gameState;
    if (before === gameState || gameState.log.length < before.log.length) return;
    const action = lastAction.current;
    const news = gameState.log.slice(before.log.length);
    const said = (text: string) => news.some(entry => entry.action.includes(text));

    (['player1', 'player2'] as const).forEach(id => {
      const old = before[id];
      const now = gameState[id];
      if (now.life < old.life) fx.hitPlayer(id, old.life - now.life);
      if (now.life > old.life) fx.healPlayer(id);
      if (now.hand.length > old.hand.length) playSound('draw');
      now.unis.filter(u => !old.unis.some(o => o.id === u.id)).forEach((u, i) => fx.landUni(u.id, i));
      // Unis lost in battle have already been shattered by the attack animation
      if (action?.type !== 'ATTACK_ALL') {
        old.unis.filter(o => !now.unis.some(u => u.id === o.id))
          .forEach((o, i) => fx.removeUni(id, positions.current.get(o.id), said('デッキに戻した'), i));
      }
    });

    const turnPlayer = before.currentPlayer;
    const defender = turnPlayer === 'player1' ? 'player2' : 'player1';
    if (said('Block発動')) fx.blockHit(defender, 'BLOCK!', 'panel');
    if (said('Guard発動')) fx.blockHit(defender, 'GUARD!', 'field');
    news.filter(entry => entry.action.includes('Undead発動')).forEach(entry => fx.reviveFx(entry.player));
    if (said('失敗')) {
      playSound('fail');
      fx.callout(turnPlayer, 'MISS', '#6b6b6b');
    }
    if (gameState.currentPlayer !== before.currentPlayer) fx.turnBanner(gameState.currentPlayer === 'player1');
  }, [gameState]);

  /* ── The result waits until the last blow has been seen ── */
  useEffect(() => {
    if (gameState.status === 'playing') return;
    const t = setTimeout(() => {
      setShowResult(true);
      fx.finishFx(gameState.status === 'player1-win');
    }, 1100);
    return () => clearTimeout(t);
  }, [gameState.status]);

  /* ── AI: one action per state change. Cleanup cancels a pending action when
        the game is reset or the page is left. ── */
  useEffect(() => {
    if (busy || match) return;
    const action = getNextAIAction(gameState);
    if (!action) return;
    const t = setTimeout(() => perform(action), getAIDelayMs());
    return () => clearTimeout(t);
  }, [gameState, busy, perform, match]);

  /* ── Ranking: one win per game. Someone leaving right away doesn't count ── */
  const [totalWins, setTotalWins] = useState<number | null>(null);
  const winCounted = useRef(false);
  useEffect(() => {
    if (!onWin || winCounted.current || gameState.status !== 'player1-win') return;
    winCounted.current = true;
    if (opponent.life > 0 && gameState.turn < 3) return;
    onWin().then(setTotalWins, () => {});
  }, [gameState.status, gameState.turn, opponent.life, onWin]);

  /* ── Trophies: checked once when the player wins ── */
  useEffect(() => {
    if (gameState.status === 'player1-win' && !practice) {
      const earned = checkAchievements(gameState, 'player1');
      if (earned.length > 0) setEarnedTrophies(earned);
    }
  }, [gameState, practice]);

  /* ── Esc closes the open card dialogs ── */
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSelection(null);
      setDetailCard(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  /* ── handlers ── */
  const canPlay = isPlayerTurn && gameState.status === 'playing' && !busy && inbox.length === 0 && !info.rejected;

  const handleCardClick = (idx: number) => {
    playSound('tap');
    // Cards can also be read while the opponent is playing
    if (selectedIdx !== idx) {
      selectedAt.current = Date.now();
      setSelection({ idx, card: player.hand[idx] });
    } else if (Date.now() - selectedAt.current > DOUBLE_TAP_MS) {
      if (canUseSelected) handleUseCard();
      else setSelection(null);
    }
  };

  const handleUseCard = () => {
    if (!selectedCard || !canPlay) return;
    perform({ type: 'USE_EFFECT_CARD', playerId: 'player1', card: selectedCard }, selectedIdx!);
    setSelection(null);
  };

  const handleSummonCard = () => {
    if (!selectedCard || !canPlay) return;
    perform({ type: 'SUMMON_UNI', playerId: 'player1', card: selectedCard });
    setSelection(null);
  };

  const handleAttackAll = () => {
    setSelection(null);
    if (canPlay && canAttack(gameState, 'player1')) perform({ type: 'ATTACK_ALL', playerId: 'player1' });
  };

  const handleEndTurn = () => {
    setSelection(null);
    if (canPlay) perform({ type: 'END_TURN' });
  };

  /** Online, going back or giving up ends the match for both players */
  const handleLeave = () => {
    if (!match) {
      setLocation('/');
      return;
    }
    if (!lesson && gameState.status === 'playing' && !info.rejected && !window.confirm('対戦をやめますか？ あなたの負けになります。')) return;
    onExit?.();
  };

  const handleReset = () => {
    fx.clearFx();
    setBusy(false);
    setCastingIdx(null);
    setShowResult(false);
    dispatch({ type: 'RESET_GAME' });
    setSelection(null);
    setDetailCard(null);
    setEarnedTrophies([]);
    setViewingBoard(false);
    // Don't show the LP reset as damage / healing
    prevPlayerLife.current = GAME_CONSTANTS.INITIAL_LIFE;
    prevOppLife.current = GAME_CONSTANTS.INITIAL_LIFE;
  };

  const permitted = (action: GameAction) => canPlay && (!lesson || lesson.allows(action));

  const playerCanUseEffect = selectedCard ? (
    canUseEffect(gameState, 'player1', selectedCard) &&
    (selectedCard !== 'W' || opponent.commonGraveyard.length > 0)
  ) : false;
  const canUseSelected = !!selectedCard && playerCanUseEffect
    && permitted({ type: 'USE_EFFECT_CARD', playerId: 'player1', card: selectedCard });
  const canSummonSelected = !!selectedCard && canSummonCard(gameState, 'player1')
    && permitted({ type: 'SUMMON_UNI', playerId: 'player1', card: selectedCard });
  const choosing = !!selectedCard && canPlay;

  /* ── The summon button sits right above the selected card, inside the screen ── */
  useLayoutEffect(() => {
    if (selectedIdx === null) return;
    const place = () => {
      const area = handArea.current!;
      const card = area.querySelector('.hand-row')!.children[selectedIdx] as HTMLElement;
      const middle = card.getBoundingClientRect().left + card.offsetWidth / 2 - area.getBoundingClientRect().left;
      setSummonX(Math.min(Math.max(middle, 56), area.clientWidth - 56));
    };
    place();
    window.addEventListener('resize', place);
    return () => window.removeEventListener('resize', place);
  }, [selectedIdx, player.hand.length]);

  const handleResolveSelection = (selected: CardLetter[]) => {
    perform({ type: 'RESOLVE_SELECTION', selectedCards: selected });
  };

  const MAX_FIELD = 5;

  // What the attack will do: Unis cancel out one for one, the rest hit the AI directly
  const attackPairs = Math.min(player.unis.length, opponent.unis.length);
  const directDamage = player.canDirectAttack
    ? player.unis.slice(attackPairs).reduce((sum, u) => sum + u.attack, 0)
    : 0;
  const attackPreview = [
    attackPairs > 0 && `${attackPairs}体と相打ち`,
    directDamage > 0 && `${directDamage}ダメージ`,
  ].filter(Boolean).join('＋') || '直接攻撃は不可';

  return (
    <div className={`game-root ${lesson ? 'game-root--lesson' : ''}`}>

      {/* ── Top bar ── */}
      <header className="top-bar">
        <button onClick={handleLeave} className="top-btn">← 戻る</button>
        <div className="top-info">
          <span>ターン {gameState.turn}</span>
          <span className="top-sep">|</span>
          <span className={isPlayerTurn ? 'you-indicator' : 'opp-indicator'}>
            {gameState.status !== 'playing' ? '決着' : isPlayerTurn ? 'あなたの番' : match ? `${foeName}の番` : 'AIの番'}
          </span>
        </div>
        <div className="top-info">
          <SoundButton />
          <button onClick={match ? handleLeave : handleReset} className="top-btn">{lesson ? 'やめる' : match ? '降参' : 'リセット'}</button>
        </div>
      </header>

      <div className="card-top">
        {!lesson && <CardIndex onOpen={setDetailCard} />}
        {selectedCard && !gameState.selectionState && gameState.status === 'playing' && (
          <CardInfo card={selectedCard} onClose={() => setSelection(null)} />
        )}
      </div>

      {match && !lesson && gameState.status === 'playing' && (
        <MatchNotice
          info={info}
          foeTurn={!isPlayerTurn}
          moveCount={gameState.log.length}
          onClaim={() => {
            match.leave();
            winByDefault('相手が戻らなかったため、あなたの勝ちです');
          }}
        />
      )}

      {/* ── Board ── */}
      <main className="board" onClick={() => setSelection(null)}>

        {/* ── Opponent Hand (face‑down) ── */}
        <div className="hand-row hand-row--opp" data-fx="player2-hand">
          {opponent.hand.map((_: CardLetter, i: number) => (
            <CardBack key={`ohand-${i}`} away={!isPlayerTurn && castingIdx === i} />
          ))}
        </div>

        {/* ── Opponent stats ── */}
        <div data-fx="player2-panel" className={`stats-row ${isPlayerTurn ? '' : 'stats-row--active'}`}>
          <div className="stat-block">
            <span className="stat-label">{foeName}</span>
            <LifeNumber className="stat-lp" value={opponent.life} />
            <div className="lp-bar"><div className={`lp-fill lp-fill--opp ${opponent.life <= 3000 ? 'lp-fill--low' : ''}`} style={{ width: `${(opponent.life / GAME_CONSTANTS.INITIAL_LIFE) * 100}%` }} /></div>
            {oppFloatingTexts.map(t => (
              <FloatingText key={t.id} value={t.value} type={t.type} />
            ))}
          </div>
          <div className="stat-side">
            <span>手札 {opponent.hand.length}</span>
            <span>コスト <CostPips cost={opponent.cost} /></span>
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
            <div className="deck-icon" data-fx="player2-deck">山</div>
            <div className="deck-count">{opponent.deck.length}</div>
          </div>
          <div className="field-cards" data-fx="player2-field">
            {Array.from({ length: MAX_FIELD }).map((_, idx) => (
              <div key={opponent.unis[idx]?.id ?? `of-${idx}`}>
                {idx < opponent.unis.length ? (
                  <FieldCard id={opponent.unis[idx].id} attack={opponent.unis[idx].attack} isOpponent={true} order={opponent.unis[idx].id.startsWith('common-') ? idx : 0} />
                ) : (
                  <EmptySlot />
                )}
              </div>
            ))}
          </div>
          <div className="field-side-box">
            <div className="grave-icon" data-fx="player2-grave">墓</div>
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
            <div className="deck-icon" data-fx="player1-deck">山</div>
            <div className="deck-count">{player.deck.length}</div>
          </div>
          <div className="field-cards" data-fx="player1-field">
            {Array.from({ length: MAX_FIELD }).map((_, idx) => (
              <div key={player.unis[idx]?.id ?? `pf-${idx}`}>
                {idx < player.unis.length ? (
                  <FieldCard id={player.unis[idx].id} attack={player.unis[idx].attack} isOpponent={false} order={player.unis[idx].id.startsWith('common-') ? idx : 0} />
                ) : (
                  <EmptySlot />
                )}
              </div>
            ))}
          </div>
          <div className="field-side-box">
            <div className="grave-icon" data-fx="player1-grave">墓</div>
            <div className="grave-count">{player.graveyard.length}</div>
          </div>
        </div>

        {/* ── Player stats ── */}
        <div data-fx="player1-panel" className={`stats-row ${isPlayerTurn ? 'stats-row--active' : ''}`}>
          <div className="stat-block">
            <span className="stat-label">YOU</span>
            <LifeNumber className="stat-lp stat-lp--you" value={player.life} />
            <div className="lp-bar"><div className={`lp-fill lp-fill--you ${player.life <= 3000 ? 'lp-fill--low' : ''}`} style={{ width: `${(player.life / GAME_CONSTANTS.INITIAL_LIFE) * 100}%` }} /></div>
            {playerFloatingTexts.map(t => (
              <FloatingText key={t.id} value={t.value} type={t.type} />
            ))}
          </div>
          <div className="stat-side">
            <span>コスト <CostPips cost={player.cost} /></span>
            <span>召喚 {canSummonCard(gameState, 'player1') ? '可' : '不可'}</span>
            <span>手札 {player.hand.length}/{GAME_CONSTANTS.MAX_HAND_SIZE}</span>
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
      <div className={`action-row ${choosing ? 'action-row--away' : ''}`} onClick={() => setSelection(null)}>
        {player.unis.length > 0 && (
          <button
            onClick={handleAttackAll}
            disabled={!permitted({ type: 'ATTACK_ALL', playerId: 'player1' }) || !canAttack(gameState, 'player1')}
            className="game-btn game-btn--attack"
          >
            攻撃
            <span className="game-btn-sub">{attackPreview}</span>
          </button>
        )}
        <button
          onClick={handleEndTurn}
          disabled={!permitted({ type: 'END_TURN' })}
          className="game-btn game-btn--end"
        >
          ターン終了
        </button>
      </div>

      {/* ── Player Hand ── */}
      <div ref={handArea} className="hand-area">
      {choosing && (
        <button className="hand-summon" style={{ left: summonX }} onClick={handleSummonCard} disabled={!canSummonSelected}>
          召喚
        </button>
      )}
      <div className="hand-row hand-row--player" data-fx="player1-hand">
        {player.hand.map((card: CardLetter, idx: number) => (
          <HandCard
            key={`${card}-${idx}`}
            letter={card}
            selected={selectedIdx === idx}
            usable={canUseSelected}
            onClick={() => handleCardClick(idx)}
            onRightClick={() => setDetailCard(card)}
            dimmed={!canPlay || !player.canPlayCards}
            away={isPlayerTurn && castingIdx === idx}
          />
        ))}
      </div>
      </div>
      {!lesson && <div className="hand-hint">{canUseSelected ? '同じカードをもう一度押すと使用します' : 'カードを押すと、上に効果が出ます'}</div>}

      {/* ── Game Log ── */}
      {lesson ? lesson.bar : <GameLogPanel logs={gameState.log} show={showLog} onToggle={() => setShowLog(!showLog)} onOpenCard={setDetailCard} />}

      {/* ── Battle effects ── */}
      <div ref={fxLayer} className="fx-layer" aria-hidden="true"><canvas /></div>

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
      {gameState.status !== 'playing' && showResult && !viewingBoard && (
        <div className="modal-overlay">
          <div className="gameover-modal relative">
            <div className={`gameover-header ${gameState.status === 'player1-win' ? 'gameover--win' : 'gameover--lose'}`}>
              <div className="gameover-title">
                {gameState.status === 'player1-win' ? 'VICTORY' : 'DEFEAT'}
              </div>
              <div className="gameover-subtitle">
                {lesson ? 'これで基本はばっちりです！' : gameState.status === 'player1-win' ? 'おめでとうございます！' : '次回に期待！'}
              </div>
            </div>
            <div className="gameover-body">
              <div className="gameover-stat"><span>ターン</span><span>{gameState.turn}</span></div>
              <div className="gameover-stat"><span>あなた</span><span>{player.life} LP</span></div>
              <div className="gameover-stat"><span>{foeName}</span><span>{opponent.life} LP</span></div>

              {earnedTrophies.length > 0 && (
                <div className="mt-4 p-3 bg-yellow-50 border border-yellow-200 rounded-lg">
                  <div className="text-xs font-black text-yellow-700 uppercase mb-2 tracking-widest flex items-center gap-2">
                    <span className="text-lg">🏆</span> 新しいトロフィーを獲得！
                  </div>
                  <div className="space-y-1">
                    {earnedTrophies.map(t => (
                      <div key={t.id} className="text-sm font-bold flex items-center gap-2">
                        <span className="text-yellow-600">★</span> {t.name}
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {totalWins !== null && (
                <p className="gameover-wins">ランダム対戦 通算{totalWins}勝</p>
              )}

              {lesson ? (
                <>
                  <p className="lesson-tip">
                    カードはA〜Zの26種類。試合中は、画面の上に並ぶA〜Zを押すと、いつでも効果を調べられます。
                  </p>
                  <button onClick={lesson.onPlay} className="gameover-btn gameover-btn--play">AIと対戦する</button>
                  <button onClick={lesson.onAgain} className="gameover-btn gameover-btn--home">もう一度練習する</button>
                  <button onClick={onExit} className="gameover-btn gameover-btn--home">トップに戻る</button>
                </>
              ) : match ? (
                <>
                  <button
                    onClick={() => { match.rematch(); setAskedRematch(true); }}
                    disabled={info.foeLeft || askedRematch || !info.connected}
                    className="gameover-btn gameover-btn--play"
                  >
                    {info.foeLeft ? '相手は退出しました' : askedRematch ? '相手の返事を待っています…' : info.foeWantsRematch ? '再戦を受ける' : 'もう一度対戦'}
                  </button>
                  <button onClick={onExit} className="gameover-btn gameover-btn--home">対戦を終える</button>
                </>
              ) : (
                <>
                  <button onClick={handleReset} className="gameover-btn gameover-btn--play">もう一度</button>
                  <button onClick={() => { handleReset(); setLocation('/'); }} className="gameover-btn gameover-btn--home">ホーム</button>
                </>
              )}
              {!lesson && <button onClick={() => { setViewingBoard(true); setShowLog(true); }} className="gameover-btn bg-gray-200 text-black hover:bg-gray-300 mt-2">
                盤面・ログを見る
              </button>}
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
