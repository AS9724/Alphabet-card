import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { GameState, createInitialGameState } from '@/lib/gameTypes';
import { gameReducer, GameAction } from '@/lib/gameEngine';

/** SHOW_STATE replaces the board: online, the rules have already been applied */
type ProviderAction = GameAction | { type: 'SHOW_STATE'; state: GameState };

interface GameContextType {
  state: GameState;
  dispatch: (action: ProviderAction) => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

const reducer = (state: GameState, action: ProviderAction): GameState =>
  action.type === 'SHOW_STATE' ? action.state : gameReducer(state, action);

export function GameProvider({ children, initial }: { children: ReactNode; initial?: GameState }) {
  const [state, dispatch] = useReducer(reducer, initial, start => start ?? createInitialGameState());

  return (
    <GameContext.Provider value={{ state, dispatch }}>
      {children}
    </GameContext.Provider>
  );
}

export function useGame() {
  const context = useContext(GameContext);
  if (!context) {
    throw new Error('useGame must be used within GameProvider');
  }
  return context;
}
