import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { GameState } from './gameTypes';
import { createLessonState, LESSONS, TutorialMatch } from './tutorial';

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe('tutorial', () => {
  it('can be played to a win, whatever is drawn or summoned', () => {
    for (let round = 0; round < 50; round++) {
      const match = new TutorialMatch();
      let state: GameState = createLessonState();
      match.receiveWith(move => { state = move.state; });
      while (match.getStep() < LESSONS.length) {
        const { action, card, waits } = LESSONS[match.getStep()];
        const before = match.getStep();
        if (waits) vi.runAllTimers();
        else if (action === 'USE_EFFECT_CARD') state = match.play({ type: action, playerId: 'player1', card: card! }, state);
        else if (action === 'SUMMON_UNI') state = match.play({ type: action, playerId: 'player1', card: state.player1.hand[round % 3] }, state);
        else if (action === 'ATTACK_ALL') state = match.play({ type: action, playerId: 'player1' }, state);
        else if (action === 'END_TURN') state = match.play({ type: action }, state);
        else match.next();
        expect(match.getStep()).toBe(before + 1);
      }
      expect(state.status).toBe('player1-win');
    }
  });

  it('ignores anything the lesson does not ask for', () => {
    const match = new TutorialMatch();
    const state = createLessonState();
    expect(match.play({ type: 'END_TURN' }, state)).toBe(state);
    match.next();
    expect(match.play({ type: 'USE_EFFECT_CARD', playerId: 'player1', card: 'H' }, state)).toBe(state);
  });
});
