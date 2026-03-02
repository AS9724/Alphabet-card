import React, { createContext, useContext, useReducer, ReactNode } from 'react';
import { GameState, createInitialGameState } from '@/lib/gameTypes';
import { gameReducer, GameAction } from '@/lib/gameEngine';

interface GameContextType {
  state: GameState;
  dispatch: (action: GameAction) => void;
}

const GameContext = createContext<GameContextType | undefined>(undefined);

export function GameProvider({ children }: { children: ReactNode }) {
  const [state, dispatch] = useReducer(gameReducer, createInitialGameState());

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
