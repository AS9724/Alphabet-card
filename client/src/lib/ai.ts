/**
 * AI Logic
 * Opponent AI decision making with strategic evaluation
 * Uses the new game engine API
 */

import { GameState, PlayerState, CardLetter, GAME_CONSTANTS, CARD_DEFINITIONS } from './gameTypes';
import { canUseEffect, canSummonCard, GameAction } from './gameEngine';

export interface AIDecision {
  actions: GameAction[];
}

/**
 * Generate a full AI turn sequence (multiple actions).
 * AI will: use effect cards, summon a common card, then attack.
 */
export function getAITurnActions(gameState: GameState): GameAction[] {
  const actions: GameAction[] = [];
  let simState = { ...gameState };
  const aiId = 'player2' as const;
  const opponentId = 'player1' as const;

  // Calculate total potential damage this turn
  const calculateTotalDamage = (state: GameState) => {
    let total = 0;
    // Uni attacks (if hasn't attacked yet)
    if (!state[aiId].attackedThisTurn && state[aiId].canDirectAttack) {
      total += state[aiId].commonCards.length * GAME_CONSTANTS.COMMON_CARD_ATTACK;
    }
    // Effect damage in hand (considering cost)
    let tempCost = state[aiId].cost;
    const hand = [...state[aiId].hand];
    const damageCards = hand.filter(c => ['A', 'N', 'O', 'Z'].includes(c));
    damageCards.sort((a, b) => getEstimatedDamage(b, state[opponentId].life) - getEstimatedDamage(a, state[opponentId].life));

    for (const card of damageCards) {
      if (card === 'Z' && state[aiId].zeroUsed) continue;
      const cost = card === 'Y' ? 2 : 1; // Y is not damage card here but keeping logic
      if (tempCost >= 1) {
        total += getEstimatedDamage(card, state[opponentId].life);
        tempCost -= 1;
      }
    }
    return total;
  };

  const totalPotentialDamage = calculateTotalDamage(simState);
  const isLethal = totalPotentialDamage >= simState[opponentId].life;

  // --- Phase 1: Use effect cards ---
  const ai = simState[aiId];
  let effectsUsed = 0;
  const maxEffects = 15; // increased limit since cost is the only real barrier

  // Priority 1: Multi-card Lethal sequence
  if (isLethal) {
    const damageCards = ai.hand.filter(c => ['A', 'N', 'O', 'Z'].includes(c));
    damageCards.sort((a, b) => getEstimatedDamage(b, simState[opponentId].life) - getEstimatedDamage(a, simState[opponentId].life));

    for (const card of damageCards) {
      if (effectsUsed >= maxEffects) break;
      if (canUseEffectSimulated(simState, aiId, card)) {
        actions.push({ type: 'USE_EFFECT_CARD', playerId: aiId, card });
        effectsUsed++;
        // Update simulated cost/hand for remaining lethal loop
        simState = simulateEffectUsage(simState, aiId, card);
      }
    }
  }

  // Priority 2: Strategic cards (if not already winning via lethal)
  const strategy = getStrategicCards(simState);
  for (const card of strategy) {
    if (effectsUsed >= maxEffects) break;
    if (canUseEffectSimulated(simState, aiId, card)) {
      actions.push({ type: 'USE_EFFECT_CARD', playerId: aiId, card });
      effectsUsed++;
      simState = simulateEffectUsage(simState, aiId, card);
    }
  }

  // --- Phase 2: Summon a common card ---
  if (canSummonCard(simState, aiId) && simState[aiId].hand.length > 0) {
    const summonCandidate = pickLeastValuableCard(simState[aiId].hand, simState);
    if (summonCandidate) {
      actions.push({ type: 'SUMMON_COMMON_CARD', playerId: aiId, card: summonCandidate });
      simState = {
        ...simState,
        [aiId]: {
          ...simState[aiId],
          commonCards: [...simState[aiId].commonCards, { id: 'sim', attack: 1000, defense: 1000, originLetter: summonCandidate }]
        }
      };
    }
  }

  // --- Phase 3: Attack ---
  // ALWAYS attack if we have cards, unless explicitly blocked
  if (simState[aiId].commonCards.length > 0 && simState[aiId].canDirectAttack && !simState[aiId].attackedThisTurn) {
    actions.push({ type: 'ATTACK_ALL', playerId: aiId });
  }

  // --- Phase 4: End turn ---
  actions.push({ type: 'END_TURN' });

  return actions;
}

function simulateEffectUsage(state: GameState, playerId: 'player1' | 'player2', card: CardLetter): GameState {
  const cost = card === 'Y' ? 2 : 1;
  return {
    ...state,
    [playerId]: {
      ...state[playerId],
      hand: state[playerId].hand.filter((c, i) => i !== state[playerId].hand.indexOf(card)),
      cost: Math.max(0, state[playerId].cost - cost),
      zeroUsed: state[playerId].zeroUsed || card === 'Z',
      cardsPlayedThisTurn: [...(state[playerId].cardsPlayedThisTurn || []), card],
    }
  };
}

function canUseEffectSimulated(state: GameState, playerId: 'player1' | 'player2', card: CardLetter): boolean {
  const player = state[playerId];
  if (!player.canPlayCards) return false;
  const costNeeded = card === 'Y' ? 2 : 1;
  if (player.cost < costNeeded) return false;
  if (card === 'Z' && player.zeroUsed) return false;
  return true;
}

function getEstimatedDamage(card: CardLetter, opponentLife: number): number {
  switch (card) {
    case 'A': return 1000;
    case 'N': return 1500;
    case 'O': return 2000;
    case 'Z': return Math.floor(opponentLife / 2);
    default: return 0;
  }
}

function getStrategicCards(state: GameState): CardLetter[] {
  const ai = state.player2;
  const opponent = state.player1;
  const cards: CardLetter[] = [];

  // Critical health → heal/defend
  if (ai.life < 3000) {
    cards.push('H', 'P', 'U', 'B');
  }

  // Low hand → draw
  if (ai.hand.length <= 3) {
    cards.push('D', 'Q');
  }

  // Disrupt opponent
  if (opponent.hand.length > 4) {
    cards.push('E');
  }
  if (opponent.commonCards.length > 0) {
    cards.push('K', 'F');
  }

  // Offensive if healthy OR opponent is low OR we just have extra cost
  if (ai.life > 3000 || opponent.life < 5000 || ai.cost >= 2) {
    cards.push('A', 'N', 'O');
  }

  // Z for big swing
  if (opponent.life > 3000 && !ai.zeroUsed) {
    cards.push('Z');
  }

  // Lock if opponent has few common cards
  if (opponent.commonCards.length < 3) {
    cards.push('L');
  }

  // Void to restrict opponent
  cards.push('V');

  // Use utility cards
  cards.push('S', 'R', 'T', 'X', 'W');

  // Use Copy/Mirror
  if (opponent.lastPlayedEffect) {
    if (['A', 'N', 'O', 'D', 'H', 'Z'].includes(opponent.lastPlayedEffect)) {
      cards.push('C');
    }
  }

  if (opponent.cardsPlayedLastTurn.length > 0) {
    cards.push('M');
  }

  // I (Infinity) if field is empty
  if (ai.commonCards.length === 0) {
    cards.push('I');
  }

  // Filter to cards actually in hand and remove duplicates
  const uniqueCards = Array.from(new Set(cards));
  return uniqueCards.filter(c => ai.hand.includes(c));
}

function pickLeastValuableCard(hand: CardLetter[], state: GameState): CardLetter | null {
  if (hand.length === 0) return null;
  const sorted = [...hand].sort((a, b) => (valueMap[a] || 0) - (valueMap[b] || 0));
  return sorted[0];
}

/**
 * AI Decision for mid-action selections (Quest, Joker, Mirror)
 */
export function getAISelectionAction(gameState: GameState): GameAction | null {
  const { selectionState } = gameState;
  if (!selectionState || selectionState.playerId !== 'player2') return null;

  if (selectionState.type === 'JOKER_SELECT') {
    const cards = Object.keys(CARD_DEFINITIONS) as CardLetter[];
    const sorted = [...cards].sort((a, b) => (valueMap[b] || 0) - (valueMap[a] || 0));
    return { type: 'RESOLVE_SELECTION', selectedCards: [sorted[0]] };
  }

  if (selectionState.type === 'MIRROR_SELECT') {
    const cards = selectionState.cards as CardLetter[];
    const sorted = [...cards].sort((a, b) => (valueMap[b] || 0) - (valueMap[a] || 0));
    return { type: 'RESOLVE_SELECTION', selectedCards: [sorted[0]] };
  }

  if (selectionState.type === 'QUEST') {
    const ai = gameState.player2;
    const hand = selectionState.cards || ai.hand;
    const sorted = [...hand].sort((a, b) => (valueMap[a] || 0) - (valueMap[b] || 0));
    const toReturn = sorted.slice(0, 2);
    return { type: 'RESOLVE_SELECTION', selectedCards: toReturn as CardLetter[] };
  }

  return null;
}

const valueMap: Partial<Record<CardLetter, number>> = {
  'Z': 100, 'O': 90, 'I': 85, 'U': 80,
  'A': 70, 'N': 65, 'D': 60, 'H': 55,
  'P': 50, 'B': 50, 'K': 45, 'E': 45,
  'C': 40, 'M': 40, 'L': 35, 'V': 35,
  'G': 30, 'F': 30, 'S': 25, 'R': 25,
  'Q': 20, 'T': 20, 'W': 15, 'X': 10,
  'J': 95, 'Y': 30,
};

/**
 * Delay AI decision by a random time to make it feel more natural
 */
export function getAIDelayMs(): number {
  return 1500 + Math.random() * 1000;
}
