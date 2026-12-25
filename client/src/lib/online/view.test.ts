import { describe, expect, it } from 'vitest';
import { gameReducer, type GameAction } from '../gameEngine';
import { createOnlineState, mirrorAction, mirrorState } from './view';

describe('mirrored view', () => {
  it('mirroring twice gives the same state back', () => {
    const s = createOnlineState();
    expect(mirrorState(mirrorState(s))).toEqual(s);
    expect(mirrorState({ ...s, status: 'player1-win' }).status).toBe('player2-win');
  });

  it('the rules give the same result from either side', () => {
    const s = createOnlineState();
    s.player1.hand = ['A', 'Q'];
    const actions: GameAction[] = [
      { type: 'USE_EFFECT_CARD', playerId: 'player1', card: 'A' },
      { type: 'USE_EFFECT_CARD', playerId: 'player1', card: 'Q' },
    ];
    let direct = s;
    let mirrored = mirrorState(s);
    for (const action of actions) {
      direct = gameReducer(direct, action);
      mirrored = gameReducer(mirrored, mirrorAction(action));
    }
    // Counting turns depends on who is player1, so the rules must run on the shared view
    direct = { ...direct, selectionState: null, currentPlayer: 'player2' };
    expect(gameReducer(direct, { type: 'END_TURN' }).turn).toBe(2);
    direct = { ...direct, currentPlayer: 'player1', selectionState: mirrorState(mirrored).selectionState };
    const strip = (x: typeof s) => ({ ...x, log: x.log.map(l => ({ ...l, timestamp: 0 })) });
    expect(strip(mirrorState(mirrored))).toEqual(strip(direct));
    expect(mirrored.selectionState?.playerId).toBe('player2');
  });
});
