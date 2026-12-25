/**
 * The game screen always shows "me" as player1. On the wire, player1 is whoever
 * moves first, so one of the two players sees everything mirrored.
 */
import { createInitialGameState, GameLog, GameState } from '../gameTypes';
import { gameReducer, type GameAction } from '../gameEngine';

type PlayerId = 'player1' | 'player2';
const other = (id: PlayerId): PlayerId => (id === 'player1' ? 'player2' : 'player1');

export function mirrorLog(log: GameLog[]): GameLog[] {
  return log.map(entry => ({ ...entry, player: other(entry.player) }));
}

export function mirrorState(state: GameState): GameState {
  return {
    ...state,
    player1: state.player2,
    player2: state.player1,
    currentPlayer: other(state.currentPlayer),
    status: state.status === 'player1-win' ? 'player2-win' : state.status === 'player2-win' ? 'player1-win' : state.status,
    log: mirrorLog(state.log),
    selectionState: state.selectionState && { ...state.selectionState, playerId: other(state.selectionState.playerId) },
    matchStats: { player1: state.matchStats.player2, player2: state.matchStats.player1 },
  };
}

export function mirrorAction(action: GameAction): GameAction {
  if ('playerId' in action) return { ...action, playerId: other(action.playerId) };
  if ('attackerPlayerId' in action) return { ...action, attackerPlayerId: other(action.attackerPlayerId) };
  return action;
}

export interface RemoteMove {
  /** null when moves were missed while offline: just show the new state */
  action: GameAction | null;
  state: GameState;
  news: GameLog[];
}

export interface MatchInfo {
  connected: boolean;
  foeOnline: boolean;
  foeLeft: boolean;
  foeWantsRematch: boolean;
  rejected: boolean;
}

/** What the game screen needs from an opponent, wherever they are */
export interface Match {
  foeName: string;
  /** Called with my view of the board at the start of every game (and after a reload) */
  onStart: (state: GameState) => void;
  subscribeInfo: (listener: () => void) => () => void;
  getInfo: () => MatchInfo;
  play: (action: GameAction, state: GameState) => GameState;
  receiveWith: (receiver: (move: RemoteMove) => void) => () => void;
  rematch: () => void;
  leave: () => void;
}

export const FRESH_INFO: MatchInfo = { connected: true, foeOnline: true, foeLeft: false, foeWantsRematch: false, rejected: false };

/** Names in random matches; the same person keeps the same one */
const NAMES = ['やく', 'ぶつ', 'らん', 'よう'];
export function nameFor(id: string): string {
  let sum = 0;
  for (const c of id) sum = (sum * 31 + c.charCodeAt(0)) >>> 0;
  return NAMES[sum % NAMES.length];
}

/**
 * Applies an action given as player1 sees it. The rules always run on the shared
 * view: they count turns by who moves first. null when the action is not allowed.
 */
export function playShared(action: GameAction, view: GameState, iAmFirst: boolean):
  { action: GameAction; shared: GameState; view: GameState; news: GameLog[] } | null {
  const before = iAmFirst ? view : mirrorState(view);
  const sent = iAmFirst ? action : mirrorAction(action);
  const shared = gameReducer(before, sent);
  if (shared === before) return null;
  return { action: sent, shared, view: iAmFirst ? shared : mirrorState(shared), news: shared.log.slice(before.log.length) };
}

export function createOnlineState(): GameState {
  const state = createInitialGameState();
  return {
    ...state,
    player1: { ...state.player1, name: '先攻' },
    player2: { ...state.player2, name: '後攻', isAI: false },
  };
}
