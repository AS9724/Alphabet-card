/**
 * The game screen always shows "me" as player1. On the wire, player1 is whoever
 * moves first, so one of the two players sees everything mirrored.
 */
import { createInitialGameState, GameLog, GameState } from '../gameTypes';
import type { GameAction } from '../gameEngine';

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

export function createOnlineState(): GameState {
  const state = createInitialGameState();
  return {
    ...state,
    player1: { ...state.player1, name: '先攻' },
    player2: { ...state.player2, name: '後攻', isAI: false },
  };
}
