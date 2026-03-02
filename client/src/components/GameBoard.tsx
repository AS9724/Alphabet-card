import React from 'react';
import { GameState } from '@/lib/gameTypes';
import { Card } from './Card';
import { cn } from '@/lib/utils';

interface GameBoardProps {
  state: GameState;
  className?: string;
}

export function GameBoard({ state, className }: GameBoardProps) {
  const { player1, player2, currentPlayer } = state;

  return (
    <div className={cn('game-board', className)}>
      {/* Opponent Field (Player 2) */}
      <div className="player-field">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
            Opponent
          </h3>
          <div className="text-2xl font-bold text-foreground mt-1">
            {player2.life}
            <span className="text-sm text-muted-foreground ml-2">HP</span>
          </div>
        </div>

        {/* Opponent Common Cards */}
        <div className="mb-4">
          <p className="text-xs text-muted-foreground mb-2">Common Cards ({player2.commonCards.length}/5)</p>
          <div className="flex flex-wrap gap-2">
            {player2.commonCards.map((card) => (
              <div
                key={card.id}
                className="w-16 h-20 bg-card/50 border border-border rounded flex items-center justify-center"
              >
                <div className="text-center">
                  <div className="text-lg font-bold text-accent">{card.attack}</div>
                  <div className="text-xs text-muted-foreground">ATK</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Opponent Hand Size */}
        <div>
          <p className="text-xs text-muted-foreground">Hand: {player2.hand.length} cards</p>
        </div>
      </div>

      {/* Center Info */}
      <div className="player-field flex flex-col items-center justify-center">
        <div className="text-center">
          <h2 className="text-2xl font-bold text-foreground mb-4">
            {currentPlayer === 'player1' ? "Your Turn" : "Opponent's Turn"}
          </h2>

          <div className="bg-card/50 rounded-lg p-4 mb-4 border border-border">
            <p className="text-sm text-muted-foreground">Turn {state.turn}</p>
            <p className="text-lg font-semibold text-foreground mt-1">
              Phase: {state.phase.toUpperCase()}
            </p>
          </div>

          <div className="text-sm text-muted-foreground">
            <p>Cost: {player1.cost}/{player1.maxCost}</p>
          </div>
        </div>
      </div>

      {/* Your Field (Player 1) */}
      <div className="player-field">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-accent uppercase tracking-wide">
            Your Field
          </h3>
          <div className="text-2xl font-bold text-foreground mt-1">
            {player1.life}
            <span className="text-sm text-muted-foreground ml-2">HP</span>
          </div>
        </div>

        {/* Your Common Cards */}
        <div className="mb-4">
          <p className="text-xs text-muted-foreground mb-2">Common Cards ({player1.commonCards.length}/5)</p>
          <div className="flex flex-wrap gap-2">
            {player1.commonCards.map((card) => (
              <div
                key={card.id}
                className="w-16 h-20 bg-card/50 border border-accent/50 rounded flex items-center justify-center hover:border-accent transition-colors"
              >
                <div className="text-center">
                  <div className="text-lg font-bold text-accent">{card.attack}</div>
                  <div className="text-xs text-muted-foreground">ATK</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Your Hand */}
        <div>
          <p className="text-xs text-muted-foreground mb-2">Hand ({player1.hand.length}/7)</p>
          <div className="flex flex-wrap gap-1">
            {player1.hand.map((card) => (
              <Card key={card} letter={card} faceUp={true} size="sm" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
