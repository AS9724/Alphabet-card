/**
 * AI Logic
 * Decides one action at a time from the actual current state, so every
 * decision takes drawn cards, triggered effects, etc. into account.
 */

import { GameState, PlayerState, CardLetter, GAME_CONSTANTS, CARD_DEFINITIONS } from './gameTypes';
import { canAttack, canUseEffect, canSummonCard, GameAction } from './gameEngine';

type PlayerId = 'player1' | 'player2';

/** Safety cap: cost-refunding cards (M, T) could otherwise chain endlessly */
const MAX_EFFECTS_PER_TURN = 8;
const NEGATIVE_SELF_DAMAGE = 500;

/** How much the AI wants to keep a card (low = summon / return it first) */
const CARD_VALUE: Record<CardLetter, number> = {
  Z: 100, J: 95, O: 90, I: 85, U: 80,
  A: 70, N: 65, D: 60, H: 55,
  P: 50, B: 50, K: 45, E: 45,
  C: 40, M: 40, L: 35, V: 35,
  G: 30, F: 30, Y: 30, S: 25, R: 25,
  Q: 20, T: 20, W: 15, X: 10,
};

/**
 * Next action for the AI, or null when it is not the AI's move.
 */
export function getNextAIAction(state: GameState, aiId: PlayerId = 'player2'): GameAction | null {
  if (state.status !== 'playing') return null;
  if (state.selectionState) {
    return state.selectionState.playerId === aiId ? getSelectionAction(state, aiId) : null;
  }
  if (state.currentPlayer !== aiId) return null;

  const ai = state[aiId];

  if (ai.effectCardsUsedThisTurn < MAX_EFFECTS_PER_TURN) {
    const usable = (card: CardLetter) => ai.hand.includes(card) && canUseEffect(state, aiId, card);
    const card = getLethalCard(state, aiId) ?? getStrategicCards(state, aiId).find(usable);
    if (card) return { type: 'USE_EFFECT_CARD', playerId: aiId, card };
  }

  if (canSummonCard(state, aiId) && ai.hand.length > 0) {
    return { type: 'SUMMON_UNI', playerId: aiId, card: leastValuable(ai.hand) };
  }

  if (canAttack(state, aiId)) {
    return { type: 'ATTACK_ALL', playerId: aiId };
  }

  return { type: 'END_TURN' };
}

/** Damage an effect card would deal to `target` */
function getEffectDamage(card: CardLetter, target: PlayerState): number {
  const halved = target.appliedEffects.some(e => e.card === 'P') ? 0.5 : 1;
  switch (card) {
    case 'A': return 1000 * halved;
    case 'N': return 1500 * halved;
    case 'O': return 2000 * halved;
    case 'Z': return Math.ceil(target.life / 2);
    default: return 0;
  }
}

/** Damage the Uni attack would deal, after blockers, Block and Protect */
function getAttackDamage(state: GameState, aiId: PlayerId): number {
  const ai = state[aiId];
  const opponent = state[aiId === 'player1' ? 'player2' : 'player1'];
  if (!canAttack(state, aiId) || !ai.canDirectAttack) return 0;
  if (opponent.appliedEffects.some(e => e.card === 'B')) return 0;
  const halved = opponent.appliedEffects.some(e => e.card === 'P') ? 0.5 : 1;
  return Math.max(0, ai.unis.length - opponent.unis.length) * GAME_CONSTANTS.UNI_ATTACK * halved;
}

/** If the damage available this turn wins the game, the next card to play for it */
function getLethalCard(state: GameState, aiId: PlayerId): CardLetter | null {
  const ai = state[aiId];
  const opponent = state[aiId === 'player1' ? 'player2' : 'player1'];

  // Z cannot finish anyone off, so only flat damage counts
  const damageCards = ai.hand
    .filter(c => ['A', 'N', 'O'].includes(c) && canUseEffect(state, aiId, c))
    .filter(c => c !== 'N' || ai.life > NEGATIVE_SELF_DAMAGE || getEffectDamage('N', opponent) >= opponent.life)
    .sort((a, b) => getEffectDamage(b, opponent) - getEffectDamage(a, opponent));

  let total = getAttackDamage(state, aiId);
  let cost = ai.cost;
  for (const card of damageCards) {
    if (cost < CARD_DEFINITIONS[card].cost) break;
    total += getEffectDamage(card, opponent);
    cost -= CARD_DEFINITIONS[card].cost;
  }
  return total >= opponent.life ? damageCards[0] ?? null : null;
}

/** Cards worth playing now, most urgent first (not necessarily in hand) */
function getStrategicCards(state: GameState, aiId: PlayerId): CardLetter[] {
  const ai = state[aiId];
  const opponent = state[aiId === 'player1' ? 'player2' : 'player1'];
  const cards: CardLetter[] = [];
  const has = (p: PlayerState, card: CardLetter) => p.appliedEffects.some(e => e.card === card);

  // Critical health → heal/defend
  if (ai.life < 3000) {
    cards.push('H');
    if (!has(ai, 'P')) cards.push('P');
    if (!has(ai, 'U')) cards.push('U');
    if (!has(ai, 'B')) cards.push('B');
  }

  // Low hand → draw
  if (ai.hand.length <= 3 && ai.deck.length > 0) cards.push('D', 'Q');

  // Disrupt opponent
  if (opponent.hand.length > 4) cards.push('E');
  if (opponent.unis.length > 0) cards.push('K', 'F');

  // Badly behind on board → wipe it
  if (opponent.unis.length - ai.unis.length >= 3) cards.push('Y');

  // Offensive if healthy OR opponent is low OR there is spare cost
  if (ai.life > 3000 || opponent.life < 5000 || ai.cost >= 2) {
    cards.push('A');
    if (ai.life > NEGATIVE_SELF_DAMAGE) cards.push('N');
    cards.push('O');
  }
  if (opponent.life > 3000) cards.push('Z');

  // Restrict the opponent's next turn
  if (opponent.unis.length < 3 && !has(opponent, 'L')) cards.push('L');
  if (!has(opponent, 'V')) cards.push('V');

  // Utility, only when it would actually do something
  cards.push('J');
  if (opponent.graveyard.length > 0) cards.push('S');
  if (ai.graveyard.length > 0) cards.push('R');
  if (ai.hand.length > 1) cards.push('T');
  if (opponent.commonGraveyard.length > 0 && ai.unis.length < GAME_CONSTANTS.MAX_UNI_SLOTS) cards.push('W');

  const copied = opponent.lastPlayedEffect;
  if (copied && ['A', 'N', 'O', 'D', 'H', 'Z'].includes(copied)) {
    const wouldFail = copied === 'Z' && ai.zeroUsed;
    const wouldKillSelf = copied === 'N' && ai.life <= NEGATIVE_SELF_DAMAGE;
    if (!wouldFail && !wouldKillSelf) cards.push('C');
  }
  if (opponent.cardsPlayedLastTurn.length > 0) cards.push('M');

  // Fill an empty field
  if (ai.unis.length === 0) cards.push('I');

  return cards;
}

function leastValuable(cards: CardLetter[]): CardLetter {
  return [...cards].sort((a, b) => CARD_VALUE[a] - CARD_VALUE[b])[0];
}

/** Resolve a pending card selection (Quest, Joker, Mirror) */
function getSelectionAction(state: GameState, aiId: PlayerId): GameAction | null {
  const { selectionState } = state;
  if (!selectionState) return null;
  const ai = state[aiId];

  if (selectionState.type === 'QUEST') {
    const selectedCards = [...ai.hand]
      .sort((a, b) => CARD_VALUE[a] - CARD_VALUE[b])
      .slice(0, GAME_CONSTANTS.QUEST_RETURN);
    return { type: 'RESOLVE_SELECTION', selectedCards };
  }

  const options = selectionState.type === 'JOKER_SELECT'
    ? (Object.keys(CARD_DEFINITIONS) as CardLetter[])
    : selectionState.cards ?? [];
  // Prefer something useful: not another Joker, nor a Zero that is already spent
  const useful = options.filter(c => c !== 'J' && !(c === 'Z' && ai.zeroUsed));
  const best = [...(useful.length > 0 ? useful : options)].sort((a, b) => CARD_VALUE[b] - CARD_VALUE[a])[0];
  return best ? { type: 'RESOLVE_SELECTION', selectedCards: [best] } : null;
}

/**
 * Delay AI decision by a random time to make it feel more natural
 */
export function getAIDelayMs(): number {
  // The card and attack animations add their own time on top
  return 1000 + Math.random() * 700;
}
