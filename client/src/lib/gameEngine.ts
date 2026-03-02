/**
 * Game Engine
 * Core game logic, turn management, and state updates
 * Implements all A-Z card effects per GAME_DESIGN.md
 */

import {
  GameState,
  PlayerState,
  CardLetter,
  CommonCard,
  GAME_CONSTANTS,
  CARD_DEFINITIONS,
  createInitialGameState,
} from './gameTypes';

// Game Actions
export type GameAction =
  | { type: 'DRAW_CARDS'; playerId: 'player1' | 'player2'; count: number }
  | { type: 'USE_EFFECT_CARD'; playerId: 'player1' | 'player2'; card: CardLetter; jokerAs?: CardLetter }
  | { type: 'SUMMON_COMMON_CARD'; playerId: 'player1' | 'player2'; card: CardLetter }
  | { type: 'ATTACK_WITH_COMMON'; attackerPlayerId: 'player1' | 'player2'; attackerCardId: string; targetCardId?: string }
  | { type: 'ATTACK_ALL'; playerId: 'player1' | 'player2' }
  | { type: 'END_TURN' }
  | { type: 'NEXT_PHASE' }
  | { type: 'RESET_GAME' }
  | { type: 'ADD_LOG'; log: string }
  | { type: 'RESOLVE_SELECTION'; selectedCards: CardLetter[]; useCounter?: boolean };

// Game Reducer
export function gameReducer(state: GameState, action: GameAction): GameState {
  if (state.status !== 'playing' && action.type !== 'RESET_GAME') {
    return state;
  }

  switch (action.type) {
    case 'DRAW_CARDS':
      return drawCards(state, action.playerId, action.count);
    case 'USE_EFFECT_CARD':
      return useEffectCard(state, action.playerId, action.card, action.jokerAs);
    case 'SUMMON_COMMON_CARD':
      return summonCommonCard(state, action.playerId, action.card);
    case 'ATTACK_WITH_COMMON':
      return attackWithCommon(state, action.attackerPlayerId, action.attackerCardId, action.targetCardId);
    case 'ATTACK_ALL':
      return attackAll(state, action.playerId);
    case 'END_TURN':
      return endTurn(state);
    case 'NEXT_PHASE':
      return nextPhase(state);
    case 'RESET_GAME':
      return createInitialGameState();
    case 'ADD_LOG':
      return addLog(state, action.log);
    case 'RESOLVE_SELECTION':
      return resolveSelection(state, action.selectedCards, action.useCounter);
    default:
      return state;
  }
}

// --- Helper: Add log entry ---
function addLog(state: GameState, action: string): GameState {
  return {
    ...state,
    log: [
      ...state.log,
      {
        turn: state.turn,
        player: state.currentPlayer,
        action,
        timestamp: Date.now(),
      },
    ],
  };
}

// --- Phase Management ---
function nextPhase(state: GameState): GameState {
  const phases: Array<GameState['phase']> = ['draw', 'main', 'summon', 'battle', 'end'];
  const currentIndex = phases.indexOf(state.phase);
  const nextIndex = currentIndex + 1;

  if (nextIndex >= phases.length) {
    return endTurn(state);
  }

  let newState = { ...state, phase: phases[nextIndex] };

  // Auto-process phases
  if (phases[nextIndex] === 'draw') {
    newState = drawCards(newState, state.currentPlayer, GAME_CONSTANTS.DRAW_PER_TURN);
  }

  return newState;
}

// --- Draw cards ---
function drawCards(state: GameState, playerId: 'player1' | 'player2', count: number): GameState {
  const player = state[playerId];
  const newHand = [...player.hand];
  const newDeck = [...player.deck];

  for (let i = 0; i < count && newDeck.length > 0; i++) {
    const card = newDeck.pop();
    if (card) {
      newHand.push(card);
    }
  }

  // Enforce hand limit
  if (newHand.length > GAME_CONSTANTS.MAX_HAND_SIZE) {
    newHand.splice(GAME_CONSTANTS.MAX_HAND_SIZE);
  }

  let newState: GameState = {
    ...state,
    [playerId]: { ...player, hand: newHand, deck: newDeck },
  };

  // Check DEAD condition: hand is empty
  newState = checkDeadCondition(newState, playerId);

  return newState;
}

// --- Check win/lose conditions ---
function checkDeadCondition(state: GameState, playerId: 'player1' | 'player2'): GameState {
  const player = state[playerId];
  if (player.hand.length === 0 && player.deck.length === 0) {
    const winner = playerId === 'player1' ? 'player2-win' : 'player1-win';
    return { ...state, status: winner as GameState['status'] };
  }
  return state;
}

function checkLifeCondition(state: GameState, playerId: 'player1' | 'player2'): GameState {
  const player = state[playerId];
  if (player.life <= 0) {
    // Check for Undead effect
    const undeadIdx = player.appliedEffects.findIndex(e => e.card === 'U');
    if (undeadIdx !== -1) {
      const newEffects = player.appliedEffects.filter((_, i) => i !== undeadIdx);
      return {
        ...state,
        [playerId]: {
          ...player,
          life: 500,
          appliedEffects: newEffects,
        },
        log: [...state.log, {
          turn: state.turn,
          player: playerId,
          action: `Undead発動！ライフ500で復活！`,
          timestamp: Date.now(),
        }],
      };
    }
    const winner = playerId === 'player1' ? 'player2-win' : 'player1-win';
    return { ...state, status: winner as GameState['status'] };
  }
  return state;
}

// --- Apply damage with Protect/Block consideration ---
function applyDamage(state: GameState, targetPlayerId: 'player1' | 'player2', damage: number, isAttack: boolean): GameState {
  const target = state[targetPlayerId];
  let actualDamage = damage;

  // Check Block (negates one attack)
  if (isAttack) {
    const blockIdx = target.appliedEffects.findIndex(e => e.card === 'B');
    if (blockIdx !== -1) {
      const newEffects = target.appliedEffects.filter((_, i) => i !== blockIdx);
      return {
        ...state,
        [targetPlayerId]: {
          ...target,
          appliedEffects: newEffects,
        },
        log: [...state.log, {
          turn: state.turn,
          player: targetPlayerId,
          action: `Block発動！攻撃を無効化！`,
          timestamp: Date.now(),
        }],
      };
    }
  }

  // Check Protect (halve damage)
  const protectIdx = target.appliedEffects.findIndex(e => e.card === 'P');
  if (protectIdx !== -1) {
    actualDamage = Math.floor(actualDamage / 2);
  }

  const newLife = Math.max(0, target.life - actualDamage);
  let newState: GameState = {
    ...state,
    [targetPlayerId]: {
      ...target,
      life: newLife,
    },
  };

  newState = checkLifeCondition(newState, targetPlayerId);
  return newState;
}

// --- Summon a common card from hand ---
function summonCommonCard(state: GameState, playerId: 'player1' | 'player2', card: CardLetter): GameState {
  const player = state[playerId];

  // Validate
  if (player.summonedThisTurn) return state;
  if (!player.canSummon) return state;
  if (player.commonCards.length >= GAME_CONSTANTS.MAX_COMMON_CARDS) return state;
  if (!player.hand.includes(card)) return state;
  if (!player.canPlayCards) return state;

  const newHand = [...player.hand];
  const cardIndex = newHand.indexOf(card);
  newHand.splice(cardIndex, 1);

  const newCommonCard: CommonCard = {
    id: `common-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
    attack: GAME_CONSTANTS.COMMON_CARD_ATTACK,
    defense: GAME_CONSTANTS.COMMON_CARD_DEFENSE,
  };

  let newState: GameState = {
    ...state,
    [playerId]: {
      ...player,
      hand: newHand,
      commonCards: [...player.commonCards, newCommonCard],
      summonedThisTurn: true,
    },
    log: [...state.log, {
      turn: state.turn,
      player: playerId,
      action: `Uniを召喚 (${card}を使用)`,
      card,
      timestamp: Date.now(),
    }],
  };

  newState = checkDeadCondition(newState, playerId);
  return newState;
}

// --- Use effect card (the core A-Z logic) ---
function useEffectCard(state: GameState, playerId: 'player1' | 'player2', card: CardLetter, jokerAs?: CardLetter): GameState {
  const player = state[playerId];
  const opponentId = playerId === 'player1' ? 'player2' : 'player1';
  const opponent = state[opponentId];

  // Validate basic conditions
  if (!player.hand.includes(card)) return state;
  if (!player.canPlayCards) return state;
  if (player.effectCardsUsedThisTurn >= GAME_CONSTANTS.MAX_EFFECT_CARDS_PER_TURN) return state;

  // Check cost (Y costs 2, others cost 1)
  const effectCard = jokerAs || card;
  const costNeeded = effectCard === 'Y' ? 2 : 1;
  if (player.cost < costNeeded) return state;

  // Z: check player-specific once-per-game limit
  if (effectCard === 'Z' && player.zeroUsed) return state;

  // Remove card from hand and add to graveyard
  const newHand = [...player.hand];
  const cardIndex = newHand.indexOf(card);
  newHand.splice(cardIndex, 1);
  const newGraveyard = [...player.graveyard, card];

  let newState: GameState = {
    ...state,
    [playerId]: {
      ...player,
      hand: newHand,
      graveyard: newGraveyard,
      cost: player.cost - costNeeded,
      effectCardsUsedThisTurn: player.effectCardsUsedThisTurn + 1,
    },
  };

  // If Joker, resolve as the chosen card
  const resolvedCard = card === 'J' ? (jokerAs || card) : card;
  if (card === 'J' && !jokerAs) {
    // J without a target — no-op
    return addLog(newState, `🃏 Joker使用 — 効果なし（対象未選択）`);
  }

  newState = addLog(newState, `${CARD_DEFINITIONS[card].name}(${card})を使用${card === 'J' ? ` → ${jokerAs}として` : ''}`);

  // 1. First check for Counter (Mirror - M) in opponent's hand BEFORE applying the effect
  if (opponent.hand.includes('M') && resolvedCard !== 'M' && state.currentPlayer === playerId) {
    // Return early with selectionState. 
    // The actual effect (applyCardEffect) will only happen after the counter is resolved in handleSelection.
    return {
      ...newState,
      selectionState: {
        type: 'COUNTER',
        playerId: opponentId,
        pendingAction: {
          type: 'USE_EFFECT_CARD',
          playerId,
          card,
          resolvedCard
        }
      }
    };
  }

  // 2. If no counter, apply card-specific effect now
  const beforeOppLife = newState[opponentId].life;
  const beforeSelfLife = newState[playerId].life;

  newState = applyCardEffect(newState, playerId, opponentId, resolvedCard);

  const afterOppLife = newState[opponentId].life;
  const afterSelfLife = newState[playerId].life;

  // Add result log if life changed
  if (afterOppLife !== beforeOppLife) {
    newState = addLog(newState, `  → 相手LP ${beforeOppLife} → ${afterOppLife} (${beforeOppLife - afterOppLife}ダメージ)`);
  }
  if (afterSelfLife !== beforeSelfLife && afterSelfLife < beforeSelfLife) {
    newState = addLog(newState, `  → 自分LP ${beforeSelfLife} → ${afterSelfLife} (${beforeSelfLife - afterSelfLife}自傷)`);
  }
  if (afterSelfLife > beforeSelfLife) {
    newState = addLog(newState, `  → 自分LP ${beforeSelfLife} → ${afterSelfLife} (+${afterSelfLife - beforeSelfLife}回復)`);
  }

  return newState;
}


// --- Apply individual card effects ---
function applyCardEffect(state: GameState, casterId: 'player1' | 'player2', opponentId: 'player1' | 'player2', card: CardLetter): GameState {
  const caster = state[casterId];
  const opponent = state[opponentId];

  switch (card) {
    case 'A': { // Attack — 1000 damage to opponent player
      return applyDamage(state, opponentId, 1000, false);
    }

    case 'B': { // Block — Store as applied effect: negate next attack
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          appliedEffects: [...state[casterId].appliedEffects, { card: 'B', turnsRemaining: -1 }],
        },
      };
    }

    case 'C': { // Copy — Copy opponent's last used effect
      const lastOpponentEffect = opponent.graveyard.length > 0
        ? opponent.graveyard[opponent.graveyard.length - 1]
        : null;
      if (lastOpponentEffect && lastOpponentEffect !== 'J') {
        // Z copy check: can only copy Z if caster hasn't used their own Z yet
        if (lastOpponentEffect === 'Z' && caster.zeroUsed) {
          return addLog(state, `❌ Copy失敗：Zeroは既に使用済み`);
        }
        const loggedState = addLog(state, `Copy → ${CARD_DEFINITIONS[lastOpponentEffect].name}(${lastOpponentEffect})をコピー`);
        return applyCardEffect(loggedState, casterId, opponentId, lastOpponentEffect);
      }
      return addLog(state, `Copy失敗：コピー対象なし`);
    }

    case 'D': { // Draw — Draw 2 cards
      return drawCards(state, casterId, 2);
    }

    case 'E': { // Erase — Discard 1 random card from opponent's hand
      if (opponent.hand.length > 0) {
        const randomIndex = Math.floor(Math.random() * opponent.hand.length);
        const erasedCard = opponent.hand[randomIndex];
        const newHand = opponent.hand.filter((_, i) => i !== randomIndex);
        const newGraveyard = [...opponent.graveyard, erasedCard];
        let newState: GameState = {
          ...state,
          [opponentId]: {
            ...opponent,
            hand: newHand,
            graveyard: newGraveyard,
          },
        };
        newState = addLog(newState, `相手の手札から${erasedCard}を墓地に送った`);
        return checkDeadCondition(newState, opponentId);
      }
      return state;
    }

    case 'F': { // Force — Return opponent's common card to deck
      if (opponent.commonCards.length > 0) {
        const randomIdx = Math.floor(Math.random() * opponent.commonCards.length);
        const newCommonCards = opponent.commonCards.filter((_, i) => i !== randomIdx);
        const newDeck = [...opponent.deck];
        // Shuffle back a card to the deck
        newDeck.push(opponent.graveyard.length > 0 ? opponent.graveyard[0] as CardLetter : 'A' as CardLetter);
        return {
          ...state,
          [opponentId]: {
            ...opponent,
            commonCards: newCommonCards,
          },
        };
      }
      return state;
    }

    case 'G': { // Guard — Protect one of your common cards from effects
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          appliedEffects: [...state[casterId].appliedEffects, { card: 'G', turnsRemaining: -1 }],
        },
      };
    }

    case 'H': { // Heal — Recover 1000 life
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          life: Math.min(GAME_CONSTANTS.INITIAL_LIFE, state[casterId].life + 1000),
        },
      };
    }

    case 'I': { // Infinity — Fill field with common cards, can't direct attack this turn
      const spotsAvailable = GAME_CONSTANTS.MAX_COMMON_CARDS - caster.commonCards.length;
      const newCommonCards = [...caster.commonCards];
      for (let i = 0; i < spotsAvailable; i++) {
        newCommonCards.push({
          id: `common-${Date.now()}-${i}-${Math.random().toString(36).substr(2, 5)}`,
          attack: GAME_CONSTANTS.COMMON_CARD_ATTACK,
          defense: GAME_CONSTANTS.COMMON_CARD_DEFENSE,
        });
      }
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          commonCards: newCommonCards,
          canDirectAttack: false,
        },
      };
    }

    case 'J': { // Joker — Already handled in useEffectCard
      return state;
    }

    case 'K': { // Knockout — Destroy opponent's common card
      if (opponent.commonCards.length > 0) {
        // Check Guard
        const guardIdx = opponent.appliedEffects.findIndex(e => e.card === 'G');
        if (guardIdx !== -1) {
          const newEffects = opponent.appliedEffects.filter((_, i) => i !== guardIdx);
          return addLog({
            ...state,
            [opponentId]: { ...opponent, appliedEffects: newEffects },
          }, `Guard発動！Knockoutを防いだ`);
        }
        const randomIdx = Math.floor(Math.random() * opponent.commonCards.length);
        const target = opponent.commonCards[randomIdx];
        const newCommonCards = opponent.commonCards.filter((_, i) => i !== randomIdx);
        return {
          ...state,
          [opponentId]: {
            ...opponent,
            commonCards: newCommonCards,
            commonGraveyard: [...opponent.commonGraveyard, 'Uni'],
          },
        };
      }
      return state;
    }

    case 'L': { // Lock — Opponent can't summon next turn
      return {
        ...state,
        [opponentId]: {
          ...opponent,
          appliedEffects: [...opponent.appliedEffects, { card: 'L', turnsRemaining: 1 }],
        },
      };
    }

    case 'M': { // Mirror — Reflect opponent's last effect back to them
      const lastEffect = opponent.graveyard.length > 0
        ? opponent.graveyard[opponent.graveyard.length - 1]
        : null;
      if (lastEffect && lastEffect !== 'M') {
        const loggedState = addLog(state, `Mirror → ${lastEffect}を相手に跳ね返す`);
        // Apply effect with swapped caster/opponent, targeting the original caster (now opponent)
        return applyCardEffect(loggedState, casterId, opponentId, lastEffect);
      }
      return addLog(state, `Mirror失敗：跳ね返す効果なし`);
    }

    case 'N': { // Negative — 1500 to opponent, 500 to self
      let newState = applyDamage(state, opponentId, 1500, false);
      if (newState.status !== 'playing') return newState;
      newState = {
        ...newState,
        [casterId]: {
          ...newState[casterId],
          life: Math.max(0, newState[casterId].life - 500),
        },
      };
      return checkLifeCondition(newState, casterId);
    }

    case 'O': { // Overdose — 2000 damage, can't play next turn
      let newState = applyDamage(state, opponentId, 2000, false);
      return {
        ...newState,
        [casterId]: {
          ...newState[casterId],
          appliedEffects: [...newState[casterId].appliedEffects, { card: 'O', turnsRemaining: 1 }],
        },
      };
    }

    case 'P': { // Protect — Halve all damage until next turn
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          appliedEffects: [...state[casterId].appliedEffects, { card: 'P', turnsRemaining: 1 }],
        },
      };
    }

    case 'Q': { // Quest — Draw 3 cards, then select 2 to return
      let newState = drawCards(state, casterId, 3);
      return {
        ...newState,
        selectionState: {
          type: 'QUEST',
          playerId: casterId,
          cards: newState[casterId].hand,
        }
      };
    }

    case 'R': { // Recall — Return 1 effect card from own graveyard to hand
      const casterGraveyard = state[casterId].graveyard;
      if (casterGraveyard.length > 0) {
        const randomIdx = Math.floor(Math.random() * casterGraveyard.length);
        const recalledCard = casterGraveyard[randomIdx];
        const newGraveyard = casterGraveyard.filter((_, i) => i !== randomIdx);
        const newHand = [...state[casterId].hand, recalledCard];
        return addLog({
          ...state,
          [casterId]: {
            ...state[casterId],
            hand: newHand.slice(0, GAME_CONSTANTS.MAX_HAND_SIZE),
            graveyard: newGraveyard,
          },
        }, `墓地から${recalledCard}を手札に戻した`);
      }
      return state;
    }

    case 'S': { // Steal — Take 1 effect card from opponent's graveyard
      if (opponent.graveyard.length > 0) {
        const randomIdx = Math.floor(Math.random() * opponent.graveyard.length);
        const stolenCard = opponent.graveyard[randomIdx];
        const newOpponentGraveyard = opponent.graveyard.filter((_, i) => i !== randomIdx);
        const newHand = [...state[casterId].hand, stolenCard];
        return addLog({
          ...state,
          [opponentId]: {
            ...opponent,
            graveyard: newOpponentGraveyard,
          },
          [casterId]: {
            ...state[casterId],
            hand: newHand.slice(0, GAME_CONSTANTS.MAX_HAND_SIZE),
          },
        }, `相手の墓地から${stolenCard}を奪った`);
      }
      return state;
    }

    case 'T': { // Time Machine — Recover 2 cost, shuffle hand into deck and redraw same count
      const currentHand = [...state[casterId].hand];
      const handCount = currentHand.length;
      const combinedDeck = [...state[casterId].deck, ...currentHand].sort(() => Math.random() - 0.5);
      const newHand: CardLetter[] = [];
      const newDeck = [...combinedDeck];
      for (let i = 0; i < handCount && newDeck.length > 0; i++) {
        const drawn = newDeck.pop();
        if (drawn) newHand.push(drawn);
      }
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          hand: newHand,
          deck: newDeck,
          cost: Math.min(GAME_CONSTANTS.COST_PER_TURN + 2, state[casterId].cost + 2),
        },
      };
    }

    case 'U': { // Undead — Revive with 500 life when reaching 0
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          appliedEffects: [...state[casterId].appliedEffects, { card: 'U', turnsRemaining: -1 }],
        },
      };
    }

    case 'V': { // Void — Reduce opponent's next turn cost to 2
      return {
        ...state,
        [opponentId]: {
          ...opponent,
          appliedEffects: [...opponent.appliedEffects, { card: 'V', turnsRemaining: 1 }],
        },
      };
    }

    case 'W': { // Warp — Summon a common card from opponent's graveyard to own field
      if (caster.commonCards.length < GAME_CONSTANTS.MAX_COMMON_CARDS && opponent.commonGraveyard.length > 0) {
        const newCommonCard: CommonCard = {
          id: `warp-${Date.now()}-${Math.random().toString(36).substr(2, 5)}`,
          attack: GAME_CONSTANTS.COMMON_CARD_ATTACK,
          defense: GAME_CONSTANTS.COMMON_CARD_DEFENSE,
        };
        const newOpponentGraveyard = [...opponent.commonGraveyard];
        newOpponentGraveyard.pop(); // Remove one Uni from graveyard
        return {
          ...state,
          [casterId]: {
            ...state[casterId],
            commonCards: [...state[casterId].commonCards, newCommonCard],
          },
          [opponentId]: {
            ...opponent,
            commonGraveyard: newOpponentGraveyard,
          }
        };
      }
      return state;
    }

    case 'X': { // X-Ray — Reveal opponent's hand for caster
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          xrayRevealed: true,
        },
      };
    }

    case 'Y': { // Yellow — Send ALL cards on field to graveyard (extra cost already deducted)
      return {
        ...state,
        [casterId]: {
          ...state[casterId],
          commonCards: [],
          commonGraveyard: [...state[casterId].commonGraveyard, ...state[casterId].commonCards.map(() => 'Uni')],
          appliedEffects: state[casterId].appliedEffects.filter(e => e.card === 'U'), // Keep Undead
        },
        [opponentId]: {
          ...opponent,
          commonCards: [],
          commonGraveyard: [...opponent.commonGraveyard, ...opponent.commonCards.map(() => 'Uni')],
          appliedEffects: opponent.appliedEffects.filter(e => e.card === 'U'), // Keep Undead
        },
      };
    }

    case 'Z': { // Zero — Halve opponent's life (once per game)
      if (caster.zeroUsed) return addLog(state, `Zero失敗：ゲーム中1回限り`);
      const newLife = Math.floor(opponent.life / 2);
      let newState: GameState = {
        ...state,
        [casterId]: {
          ...caster,
          zeroUsed: true,
        },
        [opponentId]: {
          ...opponent,
          life: newLife,
        },
      };
      return checkLifeCondition(newState, opponentId);
    }

    default:
      return state;
  }
}

// --- ResolveSelection logic ---
// --- ResolveSelection logic ---
export function resolveSelection(state: GameState, selectedCards: CardLetter[], useCounter?: boolean): GameState {
  if (!state.selectionState) return state;
  const { type, playerId, pendingAction } = state.selectionState;

  if (type === 'QUEST') {
    const player = state[playerId];
    // Return selected cards (2 cards) to bottom of deck
    const newHand = player.hand.filter(c => !selectedCards.includes(c));
    const newDeck = [...player.deck, ...selectedCards];
    return {
      ...state,
      selectionState: null,
      [playerId]: { ...player, hand: newHand, deck: newDeck }
    };
  }

  if (type === 'COUNTER' && pendingAction) {
    const counterPlayerId = playerId;
    const originalCasterId = pendingAction.playerId as ('player1' | 'player2');
    const originalReceiverId = originalCasterId === 'player1' ? 'player2' : 'player1';
    const counterPlayer = state[counterPlayerId];

    if (useCounter && counterPlayer.hand.includes('M')) {
      // Consume Mirror (M)
      const newHand = [...counterPlayer.hand];
      newHand.splice(newHand.indexOf('M'), 1);
      const newGraveyard = [...counterPlayer.graveyard, 'M' as CardLetter];

      let newState: GameState = {
        ...state,
        selectionState: null,
        [counterPlayerId]: {
          ...counterPlayer,
          hand: newHand,
          graveyard: newGraveyard,
          cost: Math.max(0, counterPlayer.cost - 1)
        },
      };

      newState = addLog(newState, `Mirror! ${pendingAction.resolvedCard}を跳ね返す`);
      // Apply the same effect back to the original caster
      return applyCardEffect(newState, counterPlayerId, originalCasterId, pendingAction.resolvedCard);
    }

    // No counter — resolve original pending effect
    const beforeOppLife = state[originalReceiverId].life;
    const beforeSelfLife = state[originalCasterId].life;

    let newState = applyCardEffect(state, originalCasterId, originalReceiverId, pendingAction.resolvedCard);

    const afterOppLife = newState[originalReceiverId].life;
    const afterSelfLife = newState[originalCasterId].life;

    if (afterOppLife !== beforeOppLife) {
      newState = addLog(newState, `  → 相手LP ${beforeOppLife} → ${afterOppLife} (${beforeOppLife - afterOppLife}ダメージ)`);
    }
    if (afterSelfLife !== beforeSelfLife && afterSelfLife < beforeSelfLife) {
      newState = addLog(newState, `  → 自分LP ${beforeSelfLife} → ${afterSelfLife} (${beforeSelfLife - afterSelfLife}自傷)`);
    }
    if (afterSelfLife > beforeSelfLife) {
      newState = addLog(newState, `  → 自分LP ${beforeSelfLife} → ${afterSelfLife} (+${afterSelfLife - beforeSelfLife}回復)`);
    }

    return { ...newState, selectionState: null };
  }

  return state;
}

// --- Attack with common cards ---
export function attackWithCommon(state: GameState, attackerPlayerId: 'player1' | 'player2', attackerCardId: string, targetCardId?: string): GameState {
  const attacker = state[attackerPlayerId];
  const opponentId = attackerPlayerId === 'player1' ? 'player2' : 'player1';
  const opponent = state[opponentId];

  const attackerCard = attacker.commonCards.find(c => c.id === attackerCardId);
  if (!attackerCard) return state;

  if (!attacker.canPlayCards) {
    return addLog(state, `${attacker.name}は現在行動不能です`);
  }

  if (targetCardId) {
    // Attack opponent's common card
    const targetCard = opponent.commonCards.find(c => c.id === targetCardId);
    if (!targetCard) return state;

    // Both cards destroy each other
    const newAttackerCards = attacker.commonCards.filter(c => c.id !== attackerCardId);
    const newOpponentCards = opponent.commonCards.filter(c => c.id !== targetCardId);

    return addLog({
      ...state,
      [attackerPlayerId]: { ...attacker, commonCards: newAttackerCards, commonGraveyard: [...attacker.commonGraveyard, 'Uni'] },
      [opponentId]: { ...opponent, commonCards: newOpponentCards, commonGraveyard: [...opponent.commonGraveyard, 'Uni'] },
    }, `Uni同士が戦闘 → 相打ち`);
  } else {
    // Direct attack to player
    if (!attacker.canDirectAttack) {
      return addLog(state, `このターンは直接攻撃できない`);
    }
    return applyDamage(
      addLog(state, `Uniで直接攻撃！ ${attackerCard.attack}ダメージ`),
      opponentId, attackerCard.attack, true
    );
  }
}

// --- Attack all common cards (1 per turn) ---
export function attackAll(state: GameState, playerId: 'player1' | 'player2'): GameState {
  const player = state[playerId];
  const opponentId = playerId === 'player1' ? 'player2' : 'player1';
  const opponent = state[opponentId];

  if (player.commonCards.length === 0) return state;

  if (!player.canPlayCards) {
    return addLog(state, `${player.name}は現在行動不能です`);
  }

  if (!player.canDirectAttack) {
    return addLog(state, `このターンは直接攻撃できない`);
  }
  // 1ターン1回の攻撃制限
  if (player.attackedThisTurn) {
    return addLog(state, `攻撃は1ターンに1回のみ`);
  }

  // Mark as attacked
  let baseState: GameState = {
    ...state,
    [playerId]: { ...player, attackedThisTurn: true },
  };
  const updatedPlayer = baseState[playerId];

  // If opponent has common cards, battle them first
  if (opponent.commonCards.length > 0) {
    const battlesCount = Math.min(updatedPlayer.commonCards.length, opponent.commonCards.length);
    let newPlayerCards = [...updatedPlayer.commonCards];
    let newOpponentCards = [...opponent.commonCards];

    for (let i = 0; i < battlesCount; i++) {
      newPlayerCards.shift();
      newOpponentCards.shift();
    }

    let newState: GameState = {
      ...baseState,
      [playerId]: { ...baseState[playerId], commonCards: newPlayerCards, commonGraveyard: [...baseState[playerId].commonGraveyard, ...Array(battlesCount).fill('Uni')] },
      [opponentId]: { ...opponent, commonCards: newOpponentCards, commonGraveyard: [...opponent.commonGraveyard, ...Array(battlesCount).fill('Uni')] },
    };
    newState = addLog(newState, `バトル！ ${battlesCount}体が相打ち → ユニ軍残り${newPlayerCards.length}体 / 相手残り${newOpponentCards.length}体`);

    // Remaining attackers deal damage
    if (newPlayerCards.length > 0) {
      const totalDamage = newPlayerCards.reduce((sum, c) => sum + c.attack, 0);
      const oppLifeBefore = newState[opponentId].life;
      newState = applyDamage(newState, opponentId, totalDamage, true);
      const oppLifeAfter = newState[opponentId].life;
      newState = addLog(newState, `残りのUniが直接攻撃！ 相手LP ${oppLifeBefore} → ${oppLifeAfter} (${oppLifeBefore - oppLifeAfter}ダメージ)`);
    }

    return newState;
  }

  // No opponent cards — direct attack
  const totalDamage = updatedPlayer.commonCards.reduce((sum, c) => sum + c.attack, 0);
  const oppLifeBefore = opponent.life;
  let newState = applyDamage(baseState, opponentId, totalDamage, true);
  const oppLifeAfter = newState[opponentId].life;
  newState = addLog(newState, `Uniで直接攻撃！ 相手LP ${oppLifeBefore} → ${oppLifeAfter} (${oppLifeBefore - oppLifeAfter}ダメージ)`);
  return newState;
}

// --- End turn ---
export function endTurn(state: GameState): GameState {
  const currentPlayer = state.currentPlayer;
  const nextPlayer = currentPlayer === 'player1' ? 'player2' : 'player1';
  const nextTurn = currentPlayer === 'player2' ? state.turn + 1 : state.turn;

  // Check effects for the next player starting their turn
  const nextPlayerState = state[nextPlayer];

  // Check if Overdose (O) prevents playing
  const overdoseEffect = nextPlayerState.appliedEffects.find(e => e.card === 'O');
  const canPlayCards = !overdoseEffect;

  // Check if Lock (L) prevents summoning
  const lockEffect = nextPlayerState.appliedEffects.find(e => e.card === 'L');
  const canSummon = !lockEffect;

  // Check Void (V) — reduce cost
  const voidEffect = nextPlayerState.appliedEffects.find(e => e.card === 'V');
  const costThisTurn = voidEffect ? 2 : GAME_CONSTANTS.COST_PER_TURN;

  // Now decay applied effects for the next player
  let newAppliedEffects = nextPlayerState.appliedEffects
    .map(e => {
      if (e.turnsRemaining === -1) return e; // Permanent until triggered
      return { ...e, turnsRemaining: e.turnsRemaining - 1 };
    })
    .filter(e => (e.turnsRemaining !== 0));

  // Remove processed one-turn status effects
  newAppliedEffects = newAppliedEffects.filter(e => e.card !== 'O' && e.card !== 'L' && e.card !== 'V');

  // First draw cards for the next player
  let newState: GameState = {
    ...state,
    currentPlayer: nextPlayer,
    phase: 'main',
    turn: nextTurn,
    [nextPlayer]: {
      ...nextPlayerState,
      cost: costThisTurn,
      summonedThisTurn: false,
      attackedThisTurn: false,
      canPlayCards,
      canSummon,
      canDirectAttack: true,
      effectCardsUsedThisTurn: 0,
      appliedEffects: newAppliedEffects,
      xrayRevealed: false, // Reset X-Ray at start of turn
    },
    // Reset current player's per-turn flags
    [currentPlayer]: {
      ...state[currentPlayer],
      canDirectAttack: true,
    },
  };

  // Draw cards for next player
  newState = drawCards(newState, nextPlayer, GAME_CONSTANTS.DRAW_PER_TURN);

  newState = addLog(newState, `ターン${nextTurn} — ${newState[nextPlayer].name}のターン開始`);

  return newState;
}

// Utility Functions
export function isGameOver(state: GameState): boolean {
  return state.status !== 'playing';
}

export function getWinner(state: GameState): 'player1' | 'player2' | null {
  if (state.status === 'player1-win') return 'player1';
  if (state.status === 'player2-win') return 'player2';
  return null;
}

export function canPlayerAct(state: GameState, playerId: 'player1' | 'player2'): boolean {
  if (state.currentPlayer !== playerId) return false;
  if (isGameOver(state)) return false;
  return true;
}

export function canUseEffect(state: GameState, playerId: 'player1' | 'player2', card: CardLetter): boolean {
  const player = state[playerId];
  if (!player.canPlayCards) return false;
  if (player.effectCardsUsedThisTurn >= GAME_CONSTANTS.MAX_EFFECT_CARDS_PER_TURN) return false;
  const costNeeded = card === 'Y' ? 2 : 1;
  if (player.cost < costNeeded) return false;
  if (card === 'Z' && player.zeroUsed) return false;
  return true;
}

export function canSummonCard(state: GameState, playerId: 'player1' | 'player2'): boolean {
  const player = state[playerId];
  if (!player.canPlayCards) return false;
  if (!player.canSummon) return false;
  if (player.summonedThisTurn) return false;
  if (player.commonCards.length >= GAME_CONSTANTS.MAX_COMMON_CARDS) return false;
  return true;
}

export function getAvailableCards(state: GameState, playerId: 'player1' | 'player2'): CardLetter[] {
  const player = state[playerId];
  return player.hand.filter(card => canUseEffect(state, playerId, card));
}
