/**
 * Game Type Definitions
 * Alphabet Card Game - Core Data Structures
 */

// Card Types
export type CardLetter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G' | 'H' | 'I' | 'J' |
  'K' | 'L' | 'M' | 'N' | 'O' | 'P' | 'Q' | 'R' | 'S' | 'T' |
  'U' | 'V' | 'W' | 'X' | 'Y' | 'Z';

export interface Card {
  letter: CardLetter;
  name: string;
  description: string;
  cost: number; // Cost to use as effect card
}

export interface Uni {
  id: string;
  attack: number;
  defense: number;
  originLetter: CardLetter; // Added to prevent duplicates when returned to deck
}

export interface EffectCard extends Card {
  effect: (gameState: GameState, targetPlayer: 'self' | 'opponent') => void;
}

/**
 * Applied effects that persist across turns or until triggered.
 * Each effect has a source card letter and an optional duration.
 */
export interface AppliedEffect {
  card: CardLetter;
  /** How many turns remaining. -1 = until triggered (e.g. Undead, Block) */
  turnsRemaining: number;
}

// Player State
export interface PlayerState {
  id: string;
  name: string;
  life: number;
  hand: CardLetter[]; // Cards in hand
  deck: CardLetter[]; // Cards remaining in deck
  graveyard: CardLetter[]; // Used cards
  unis: Uni[]; // Cards on field (max 5)
  effectCards: CardLetter[]; // Active effect card letters on field (legacy, kept for compat)
  appliedEffects: AppliedEffect[]; // Persistent effects with duration tracking
  cost: number; // Current cost pool
  maxCost: number; // Max cost per turn (3)
  isAI: boolean;
  summonedThisTurn: boolean; // Whether player already summoned a common card this turn
  attackedThisTurn: boolean; // Whether player already attacked this turn (1 attack per turn)
  canPlayCards: boolean; // Whether player can play cards (false after Overdose)
  canSummon: boolean; // Whether player can summon (false after Lock)
  canDirectAttack: boolean; // Whether player can attack directly (false after Infinity)
  effectCardsUsedThisTurn: number; // Number of effect cards used this turn
  zeroUsed: boolean; // Whether Z (Zero) has been used by this player
  commonGraveyard: CardLetter[]; // Original card letters of summoned cards that were destroyed/sacrificed
  xrayRevealed: boolean; // Whether this player can see the opponent's hand/deck
  lastPlayedEffect: CardLetter | null;
  cardsPlayedThisTurn: CardLetter[];
  cardsPlayedLastTurn: CardLetter[];
}

// Game State
export type GamePhase = 'draw' | 'main' | 'summon' | 'battle' | 'end';
export type GameStatus = 'playing' | 'player1-win' | 'player2-win' | 'dead';

export interface GameState {
  player1: PlayerState;
  player2: PlayerState;
  currentPlayer: 'player1' | 'player2';
  phase: GamePhase;
  turn: number;
  status: GameStatus;
  log: GameLog[];
  selectedCard: CardLetter | null;
  selectedTarget: string | null; // Common card ID or player
  selectionState: {
    type: 'QUEST' | 'COUNTER' | 'JOKER_SELECT' | 'MIRROR_SELECT';
    playerId: 'player1' | 'player2';
    cards?: CardLetter[]; // Current hand or drawn cards to select from
    pendingAction?: any;   // Action to resolve after selection
  } | null;
  matchStats: {
    player1: PlayerMatchStats;
    player2: PlayerMatchStats;
  };
}

export interface PlayerMatchStats {
  summonsUsed: number;
  effectsUsed: number;
  minLife: number;
}

// Game Log
export interface GameLog {
  turn: number;
  player: 'player1' | 'player2';
  action: string;
  card?: CardLetter;
  timestamp: number;
}

// Card Definitions
export const CARD_DEFINITIONS: Record<CardLetter, Card> = {
  A: {
    letter: 'A',
    name: 'Attack',
    description: '相手プレイヤーに1000ダメージを与える。',
    cost: 1,
  },
  B: {
    letter: 'B',
    name: 'Block',
    description: '次の相手の攻撃を1回無効にする。',
    cost: 1,
  },
  C: {
    letter: 'C',
    name: 'Copy',
    description: '直前に使用された相手のエフェクト効果をコピーして発動する。',
    cost: 1,
  },
  D: {
    letter: 'D',
    name: 'Draw',
    description: 'デッキからカードを2枚引く。',
    cost: 1,
  },
  E: {
    letter: 'E',
    name: 'Erase',
    description: '相手の手札からランダムに1枚捨てさせる。',
    cost: 1,
  },
  F: {
    letter: 'F',
    name: 'Force',
    description: '相手の場のウニ1枚をデッキに戻す。',
    cost: 1,
  },
  G: {
    letter: 'G',
    name: 'Guard',
    description: '自分のウニ1枚を相手の効果から守る。',
    cost: 1,
  },
  H: {
    letter: 'H',
    name: 'Heal',
    description: '自分のライフを1000回復する。',
    cost: 1,
  },
  I: {
    letter: 'I',
    name: 'Infinity',
    description: '場を最大5枚までウニで埋める。このターン直接攻撃不可。コストを2消費。',
    cost: 2,
  },
  J: {
    letter: 'J',
    name: 'Joker',
    description: 'A～Zのカードから1枚を選んで手札に加える。',
    cost: 1,
  },
  K: {
    letter: 'K',
    name: 'Knockout',
    description: '相手のウニ1枚を破壊する。',
    cost: 1,
  },
  L: {
    letter: 'L',
    name: 'Lock',
    description: '相手は次のターン、ウニを召喚できない。',
    cost: 1,
  },
  M: {
    letter: 'M',
    name: 'Mirror',
    description: '直前の相手ターンに使用されたカードから1枚手札に加える。コストを1回復する。',
    cost: 1,
  },
  N: {
    letter: 'N',
    name: 'Negative',
    description: '相手に1500ダメージ、自分に500ダメージ。',
    cost: 1,
  },
  O: {
    letter: 'O',
    name: 'Overdose',
    description: '相手に2000ダメージ。次ターン行動不能。',
    cost: 1,
  },
  P: {
    letter: 'P',
    name: 'Protect',
    description: '次のターンまで受けるダメージを半減する。',
    cost: 1,
  },
  Q: {
    letter: 'Q',
    name: 'Quest',
    description: '3枚引き、手札から2枚をデッキの底に戻す。',
    cost: 1,
  },
  R: {
    letter: 'R',
    name: 'Recall',
    description: '自分の墓地からエフェクトカード1枚を手札に戻す。',
    cost: 1,
  },
  S: {
    letter: 'S',
    name: 'Steal',
    description: '相手の墓地からエフェクトカード1枚を手札に加える。',
    cost: 1,
  },
  T: {
    letter: 'T',
    name: 'Time Machine',
    description: 'コスト2回復。手札をすべてデッキに戻し、同数引き直す。',
    cost: 1,
  },
  U: {
    letter: 'U',
    name: 'Undead',
    description: 'ライフ0時、500で復活する（1回のみ）。',
    cost: 1,
  },
  V: {
    letter: 'V',
    name: 'Void',
    description: '次ターンの相手コストを2に減らす。',
    cost: 1,
  },
  W: {
    letter: 'W',
    name: 'Warp',
    description: '倒された相手のウニ1枚を自分の場に召喚する。',
    cost: 1,
  },
  X: {
    letter: 'X',
    name: 'X-Ray',
    description: '相手の手札と山札の一番上を確認する。',
    cost: 1,
  },
  Y: {
    letter: 'Y',
    name: 'Yellow',
    description: 'コスト2消費。場のすべてのカードを墓地に送る。',
    cost: 2,
  },
  Z: {
    letter: 'Z',
    name: 'Zero',
    description: '相手のLPを半分削る。1度しか使えない。コストを2消費。',
    cost: 2,
  },
};

// Game Constants
export const GAME_CONSTANTS = {
  INITIAL_LIFE: 10000,
  INITIAL_COST: 3,
  COST_PER_TURN: 3,
  MAX_HAND_SIZE: 7,
  MAX_UNI_SLOTS: 5,
  UNI_ATTACK: 1000,
  UNI_DEFENSE: 1000,
  DRAW_PER_TURN: 2,
  QUEST_RETURN: 2,
};

// Utility Functions
export function getAllCardLetters(): CardLetter[] {
  return Object.keys(CARD_DEFINITIONS) as CardLetter[];
}

/** Unbiased Fisher–Yates shuffle (returns a new array) */
export function shuffle<T>(items: T[]): T[] {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

export function createInitialDeck(): CardLetter[] {
  return shuffle(getAllCardLetters());
}

export function createInitialPlayerState(id: string, name: string, isAI: boolean = false): PlayerState {
  const deck = createInitialDeck();
  const hand: CardLetter[] = [];

  // Draw initial cards (5 cards for opening hand)
  for (let i = 0; i < 5 && deck.length > 0; i++) {
    const card = deck.pop();
    if (card) hand.push(card);
  }
  return {
    id,
    name,
    life: GAME_CONSTANTS.INITIAL_LIFE,
    hand,
    deck,
    graveyard: [],
    unis: [],
    effectCards: [],
    appliedEffects: [],
    cost: GAME_CONSTANTS.INITIAL_COST,
    maxCost: GAME_CONSTANTS.INITIAL_COST,
    isAI,
    summonedThisTurn: false,
    attackedThisTurn: false,
    canPlayCards: true,
    canSummon: true,
    canDirectAttack: true,
    effectCardsUsedThisTurn: 0,
    zeroUsed: false,
    commonGraveyard: [],
    xrayRevealed: false,
    lastPlayedEffect: null,
    cardsPlayedThisTurn: [],
    cardsPlayedLastTurn: [],
  };
}

export function createInitialGameState(): GameState {
  const player1 = createInitialPlayerState('player1', 'Player 1', false);
  const player2 = createInitialPlayerState('player2', 'AI', true);

  return {
    player1,
    player2,
    currentPlayer: 'player1',
    phase: 'main',
    turn: 1,
    status: 'playing',
    log: [],
    selectedCard: null,
    selectedTarget: null,
    selectionState: null,
    matchStats: {
      player1: { summonsUsed: 0, effectsUsed: 0, minLife: GAME_CONSTANTS.INITIAL_LIFE },
      player2: { summonsUsed: 0, effectsUsed: 0, minLife: GAME_CONSTANTS.INITIAL_LIFE },
    },
  };
}
