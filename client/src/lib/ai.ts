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
  const ai = simState[aiId];
  const opponent = simState.player1;

  // --- Phase 1: Use effect cards (up to 3) ---
  let effectsUsed = 0;
  const maxEffects = GAME_CONSTANTS.MAX_EFFECT_CARDS_PER_TURN;

  // Priority: Lethal check
  const lethalCards: CardLetter[] = ['Z', 'O', 'A', 'N'];
  for (const card of lethalCards) {
    if (effectsUsed >= maxEffects) break;
    if (ai.hand.includes(card) && canUseEffectSimulated(simState, aiId, card)) {
      const damage = getEstimatedDamage(card, opponent.life);
      if (damage >= opponent.life) {
        actions.push({ type: 'USE_EFFECT_CARD', playerId: aiId, card });
        effectsUsed++;
        break;
      }
    }
  }

  // If no lethal found, use strategic cards
  if (effectsUsed === 0) {
    const strategy = getStrategicCards(simState);
    for (const card of strategy) {
      if (effectsUsed >= maxEffects) break;

      const isJoker = card === 'J';
      const realCard = isJoker ? (strategy.find(c => c !== 'J') || 'A') : card;

      if (ai.hand.includes(card) && canUseEffectSimulated(simState, aiId, card)) {
        actions.push({
          type: 'USE_EFFECT_CARD',
          playerId: aiId,
          card,
          jokerAs: isJoker ? realCard : undefined
        });
        effectsUsed++;

        // Update simulated state
        const effectiveCard = isJoker ? realCard : card;
        simState = {
          ...simState,
          [aiId]: {
            ...simState[aiId],
            hand: simState[aiId].hand.filter(c => c !== card),
            cost: simState[aiId].cost - (effectiveCard === 'Y' ? 2 : 1),
            effectCardsUsedThisTurn: simState[aiId].effectCardsUsedThisTurn + 1,
          },
        };
      }
    }
  }

  // --- Phase 2: Summon a common card (if possible) ---
  if (canSummonCard(simState, aiId) && simState[aiId].hand.length > 0) {
    // Pick the least valuable card to summon
    const handForSummon = [...simState[aiId].hand];
    const summonCandidate = pickLeastValuableCard(handForSummon, simState);
    if (summonCandidate) {
      actions.push({ type: 'SUMMON_COMMON_CARD', playerId: aiId, card: summonCandidate });
    }
  }

  // --- Phase 3: Attack ---
  const aiCards = simState[aiId].commonCards;
  if (aiCards.length > 0 && simState[aiId].canDirectAttack) {
    actions.push({ type: 'ATTACK_ALL', playerId: aiId });
  }

  // --- Phase 4: End turn ---
  actions.push({ type: 'END_TURN' });

  return actions;
}

function canUseEffectSimulated(state: GameState, playerId: 'player1' | 'player2', card: CardLetter): boolean {
  const player = state[playerId];
  if (!player.canPlayCards) return false;
  if (player.effectCardsUsedThisTurn >= GAME_CONSTANTS.MAX_EFFECT_CARDS_PER_TURN) return false;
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

  // Offensive if healthy
  if (ai.life > 5000) {
    cards.push('A', 'N', 'O');
  }

  // Z for big swing when opponent is high
  if (opponent.life > 5000 && !ai.zeroUsed) {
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

  // Use Copy/Mirror if opponent has useful effects
  if (opponent.graveyard.length > 0) {
    const lastCard = opponent.graveyard[opponent.graveyard.length - 1];
    if (['A', 'N', 'O', 'D', 'H', 'Z'].includes(lastCard)) {
      cards.push('C', 'M');
    }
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
 * AI Decision for mid-action selections (Counter, Quest)
 */
export function getAISelectionAction(gameState: GameState): GameAction | null {
  const { selectionState } = gameState;
  if (!selectionState || selectionState.playerId !== 'player2') return null;

  if (selectionState.type === 'COUNTER' && selectionState.pendingAction) {
    const ai = gameState.player2;
    const pendingCard = selectionState.pendingAction.resolvedCard;

    // AI logic for Mirror: Use it if it's a "scary" card and AI has 'M'
    const scaryCards: CardLetter[] = ['Z', 'O', 'N', 'A', 'Y', 'E', 'K', 'V', 'L'];
    const hasMirror = ai.hand.includes('M');

    if (hasMirror && scaryCards.includes(pendingCard)) {
      return { type: 'RESOLVE_SELECTION', selectedCards: [], useCounter: true };
    }

    // Otherwise decline
    return { type: 'RESOLVE_SELECTION', selectedCards: [], useCounter: false };
  }

  if (selectionState.type === 'QUEST') {
    // AI logic for Quest: Just return 2 least valuable cards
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
  return 1500 + Math.random() * 1000; // 1.5-2.5 seconds — slow enough to see
}
