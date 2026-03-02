/**
 * Card Effects Engine
 * Handles all card effect logic for A-Z cards
 * 
 * Design: Each card has a unique effect that modifies game state
 * Effects are applied immediately when card is used
 */

import { GameState, CardLetter, GAME_CONSTANTS } from './gameTypes';

export interface CardEffectContext {
  gameState: GameState;
  casterPlayer: 'player1' | 'player2';
  card: CardLetter;
}

export type CardEffectResult = Partial<GameState>;

/**
 * Execute a card effect and return the updated game state
 */
export function executeCardEffect(context: CardEffectContext): GameState {
  const { gameState, casterPlayer, card } = context;
  const opponent = casterPlayer === 'player1' ? 'player2' : 'player1';
  const caster = gameState[casterPlayer];
  const opponentPlayer = gameState[opponent];

  // Check if card is in hand
  if (!caster.hand.includes(card)) {
    return gameState;
  }

  // Remove card from hand and add to graveyard
  const newCasterHand = caster.hand.filter(c => c !== card);
  const newCasterGraveyard = [...caster.graveyard, card];

  // Deduct cost
  const newCasterCost = Math.max(0, caster.cost - 1);

  let newState = {
    ...gameState,
    [casterPlayer]: {
      ...caster,
      hand: newCasterHand,
      graveyard: newCasterGraveyard,
      cost: newCasterCost,
    },
  };

  // Apply card-specific effects
  switch (card) {
    case 'A': // Attack - 1000 damage to opponent
      return {
        ...newState,
        [opponent]: {
          ...opponentPlayer,
          life: Math.max(0, opponentPlayer.life - 1000),
        },
      };

    case 'B': // Block - Negate next opponent attack (stored as effect)
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          effectCards: [...newState[casterPlayer].effectCards, card],
        },
      };

    case 'C': // Copy - Copy opponent's last used effect
      const lastOpponentEffect = opponentPlayer.graveyard[opponentPlayer.graveyard.length - 1];
      if (lastOpponentEffect && lastOpponentEffect !== 'Z') {
        // Recursively execute the copied effect
        return executeCardEffect({
          gameState: newState,
          casterPlayer,
          card: lastOpponentEffect as CardLetter,
        });
      }
      return newState;

    case 'D': // Draw - Draw 2 cards
      const dNewHand = [...newState[casterPlayer].hand];
      const dNewDeck = [...newState[casterPlayer].deck];
      for (let i = 0; i < 2 && dNewDeck.length > 0; i++) {
        const drawnCard = dNewDeck.pop();
        if (drawnCard) dNewHand.push(drawnCard);
      }
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          hand: dNewHand.slice(0, GAME_CONSTANTS.MAX_HAND_SIZE),
          deck: dNewDeck,
        },
      };

    case 'E': // Erase - Discard 1 random card from opponent's hand
      if (opponentPlayer.hand.length > 0) {
        const randomIndex = Math.floor(Math.random() * opponentPlayer.hand.length);
        const erasedCard = opponentPlayer.hand[randomIndex];
        const eNewHand = opponentPlayer.hand.filter((_, i) => i !== randomIndex);
        const eNewGraveyard = [...opponentPlayer.graveyard, erasedCard];
        return {
          ...newState,
          [opponent]: {
            ...opponentPlayer,
            hand: eNewHand,
            graveyard: eNewGraveyard,
          },
        };
      }
      return newState;

    case 'F': // Force - Return opponent's common card to deck
      if (opponentPlayer.commonCards.length > 0) {
        const randomCardIndex = Math.floor(Math.random() * opponentPlayer.commonCards.length);
        const fNewCommonCards = opponentPlayer.commonCards.filter((_, i) => i !== randomCardIndex);
        const fNewDeck = [...opponentPlayer.deck];
        return {
          ...newState,
          [opponent]: {
            ...opponentPlayer,
            commonCards: fNewCommonCards,
            deck: fNewDeck,
          },
        };
      }
      return newState;

    case 'G': // Guard - Protect common card from effects (stored as effect)
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          effectCards: [...newState[casterPlayer].effectCards, card],
        },
      };

    case 'H': // Heal - Recover 1000 life
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          life: Math.min(GAME_CONSTANTS.INITIAL_LIFE, newState[casterPlayer].life + 1000),
        },
      };

    case 'I': // Infinity - Summon 5 common cards, can't attack player
      const iNewCommonCards = [];
      for (let i = 0; i < 5; i++) {
        iNewCommonCards.push({
          id: `common-${Date.now()}-${i}`,
          attack: 1000,
          defense: 1000,
        });
      }
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          commonCards: iNewCommonCards,
          effectCards: [...newState[casterPlayer].effectCards, card],
        },
      };

    case 'J': // Joker - Can be used as any other card (already handled in UI)
      return newState;

    case 'K': // Knockout - Destroy opponent's common card
      if (opponentPlayer.commonCards.length > 0) {
        const randomCardIndex = Math.floor(Math.random() * opponentPlayer.commonCards.length);
        const kNewCommonCards = opponentPlayer.commonCards.filter((_, i) => i !== randomCardIndex);
        return {
          ...newState,
          [opponent]: {
            ...opponentPlayer,
            commonCards: kNewCommonCards,
          },
        };
      }
      return newState;

    case 'L': // Lock - Opponent can't summon next turn
      return {
        ...newState,
        [opponent]: {
          ...opponentPlayer,
          effectCards: [...opponentPlayer.effectCards, card],
        },
      };

    case 'M': // Mirror - Reflect opponent's last effect back
      const lastEffect = opponentPlayer.graveyard[opponentPlayer.graveyard.length - 1];
      if (lastEffect && lastEffect !== 'M') {
        return executeCardEffect({
          gameState: newState,
          casterPlayer,
          card: lastEffect as CardLetter,
        });
      }
      return newState;

    case 'N': // Negative - 1500 damage to opponent, 500 to self
      return {
        ...newState,
        [opponent]: {
          ...opponentPlayer,
          life: Math.max(0, opponentPlayer.life - 1500),
        },
        [casterPlayer]: {
          ...newState[casterPlayer],
          life: Math.max(0, newState[casterPlayer].life - 500),
        },
      };

    case 'O': // Overdose - 2000 damage, can't play next turn
      return {
        ...newState,
        [opponent]: {
          ...opponentPlayer,
          life: Math.max(0, opponentPlayer.life - 2000),
        },
        [casterPlayer]: {
          ...newState[casterPlayer],
          effectCards: [...newState[casterPlayer].effectCards, 'O'],
        },
      };

    case 'P': // Protect - Halve damage next turn
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          effectCards: [...newState[casterPlayer].effectCards, card],
        },
      };

    case 'Q': // Quest - Draw 3, return 2 to bottom
      const qNewHand = [...newState[casterPlayer].hand];
      const qNewDeck = [...newState[casterPlayer].deck];
      for (let i = 0; i < 3 && qNewDeck.length > 0; i++) {
        const drawnCard = qNewDeck.pop();
        if (drawnCard) qNewHand.push(drawnCard);
      }
      const toReturn = qNewHand.splice(0, Math.min(2, qNewHand.length));
      const finalDeck = [...qNewDeck, ...toReturn];
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          hand: qNewHand.slice(0, GAME_CONSTANTS.MAX_HAND_SIZE),
          deck: finalDeck,
        },
      };

    case 'R': // Recall - Return effect card from graveyard to hand
      if (newState[casterPlayer].graveyard.length > 0) {
        const randomIndex = Math.floor(Math.random() * newState[casterPlayer].graveyard.length);
        const recalledCard = newState[casterPlayer].graveyard[randomIndex];
        const rNewGraveyard = newState[casterPlayer].graveyard.filter((_, i) => i !== randomIndex);
        const rNewHand = [...newState[casterPlayer].hand, recalledCard];
        return {
          ...newState,
          [casterPlayer]: {
            ...newState[casterPlayer],
            hand: rNewHand.slice(0, GAME_CONSTANTS.MAX_HAND_SIZE),
            graveyard: rNewGraveyard,
          },
        };
      }
      return newState;

    case 'S': // Steal - Take effect card from opponent's graveyard
      if (opponentPlayer.graveyard.length > 0) {
        const randomIndex = Math.floor(Math.random() * opponentPlayer.graveyard.length);
        const stolenCard = opponentPlayer.graveyard[randomIndex];
        const sNewOpponentGraveyard = opponentPlayer.graveyard.filter((_, i) => i !== randomIndex);
        const sNewCasterHand = [...newState[casterPlayer].hand, stolenCard];
        return {
          ...newState,
          [opponent]: {
            ...opponentPlayer,
            graveyard: sNewOpponentGraveyard,
          },
          [casterPlayer]: {
            ...newState[casterPlayer],
            hand: sNewCasterHand.slice(0, GAME_CONSTANTS.MAX_HAND_SIZE),
          },
        };
      }
      return newState;

    case 'T': // Time Machine - Recover 2 cost, shuffle hand back to deck
      const tNewHand = [...newState[casterPlayer].hand];
      const tNewDeck = [...newState[casterPlayer].deck, ...tNewHand].sort(() => Math.random() - 0.5);
      const tDrawCount = tNewHand.length;
      const tFinalHand = [];
      const tFinalDeck = [...tNewDeck];
      for (let i = 0; i < tDrawCount && tFinalDeck.length > 0; i++) {
        const drawnCard = tFinalDeck.pop();
        if (drawnCard) tFinalHand.push(drawnCard);
      }
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          hand: tFinalHand,
          deck: tFinalDeck,
          cost: Math.min(3, newState[casterPlayer].cost + 2),
        },
      };

    case 'U': // Undead - Revive with 500 life when reaching 0
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          effectCards: [...newState[casterPlayer].effectCards, card],
        },
      };

    case 'V': // Void - Reduce opponent's next turn cost to 2
      return {
        ...newState,
        [opponent]: {
          ...opponentPlayer,
          effectCards: [...opponentPlayer.effectCards, card],
        },
      };

    case 'W': // Warp - Steal common card from opponent's graveyard
      // Note: This effect needs special handling for graveyard common cards
      return newState;

    case 'X': // X-Ray - Reveal opponent's hand and next deck card
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          effectCards: [...newState[casterPlayer].effectCards, card],
        },
      };

    case 'Y': // Yellow - Clear all cards from field (cost 2)
      return {
        ...newState,
        [casterPlayer]: {
          ...newState[casterPlayer],
          commonCards: [],
          effectCards: [],
          cost: Math.max(0, newState[casterPlayer].cost - 1), // Already deducted 1, need 1 more
        },
        [opponent]: {
          ...opponentPlayer,
          commonCards: [],
          effectCards: [],
        },
      };

    case 'Z': // Zero - Halve opponent's life (once per game)
      // This effect is limited to once per game
      const zUsedBefore = gameState[casterPlayer].graveyard.includes('Z');
      if (!zUsedBefore) {
        return {
          ...newState,
          [opponent]: {
            ...opponentPlayer,
            life: Math.floor(opponentPlayer.life / 2),
          },
        };
      }
      return newState;

    default:
      return newState;
  }
}

/**
 * Check if a card effect has been used before (for one-time effects)
 */
export function hasCardBeenUsed(gameState: GameState, playerId: 'player1' | 'player2', card: CardLetter): boolean {
  return gameState[playerId].graveyard.includes(card);
}

/**
 * Get card effect description
 */
export function getCardEffectDescription(card: CardLetter): string {
  const descriptions: Record<CardLetter, string> = {
    A: 'Deal 1000 damage to opponent',
    B: 'Negate opponent\'s next attack',
    C: 'Copy opponent\'s last used effect',
    D: 'Draw 2 cards',
    E: 'Discard 1 random card from opponent\'s hand',
    F: 'Return opponent\'s common card to deck',
    G: 'Protect common card from effects',
    H: 'Recover 1000 life',
    I: 'Summon 5 common cards, can\'t attack player this turn',
    J: 'Can be used as any other card',
    K: 'Destroy opponent\'s common card',
    L: 'Opponent can\'t summon next turn',
    M: 'Reflect opponent\'s last effect',
    N: 'Deal 1500 damage to opponent, 500 to self',
    O: 'Deal 2000 damage, can\'t play next turn',
    P: 'Halve damage next turn',
    Q: 'Draw 3 cards, return 2 to bottom',
    R: 'Return effect card from graveyard to hand',
    S: 'Steal effect card from opponent\'s graveyard',
    T: 'Recover 2 cost, shuffle hand back to deck',
    U: 'Revive with 500 life when reaching 0',
    V: 'Reduce opponent\'s next turn cost to 2',
    W: 'Steal common card from opponent\'s graveyard',
    X: 'Reveal opponent\'s hand and next deck card',
    Y: 'Clear all cards from field (costs 2)',
    Z: 'Halve opponent\'s life (once per game)',
  };
  return descriptions[card];
}


/**
 * Apply card effect with dispatch (for use in React components)
 */
export function applyCardEffect(gameState: GameState, playerId: 'player1' | 'player2', card: CardLetter, dispatch: any) {
  const context = { gameState, casterPlayer: playerId, card };
  const newState = executeCardEffect(context);
  
  // Dispatch any necessary state updates
  if (newState !== gameState) {
    // State has changed, dispatch updates if needed
  }
}
