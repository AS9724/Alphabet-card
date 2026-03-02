import React, { useState } from 'react';
import { CardLetter, CARD_DEFINITIONS } from '@/lib/gameTypes';
import { cn } from '@/lib/utils';

interface CardProps {
  letter: CardLetter;
  faceUp?: boolean;
  selected?: boolean;
  onClick?: () => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Card({
  letter,
  faceUp = true,
  selected = false,
  onClick,
  className,
  size = 'md',
}: CardProps) {
  const [isFlipped, setIsFlipped] = useState(!faceUp);
  const cardDef = CARD_DEFINITIONS[letter];

  const sizeClasses = {
    sm: 'w-16 h-24',
    md: 'w-24 h-32',
    lg: 'w-32 h-44',
  };

  const handleClick = () => {
    setIsFlipped(!isFlipped);
    onClick?.();
  };

  return (
    <div
      onClick={handleClick}
      className={cn(
        'card-container',
        sizeClasses[size],
        'cursor-pointer hover:shadow-lg transition-all duration-300',
        selected && 'ring-2 ring-accent animate-pulse-glow',
        className
      )}
      style={{
        perspective: '1000px',
      }}
    >
      {isFlipped ? (
        // Back of card
        <div className="card-back">
          <div className="text-center">
            <div className="text-2xl font-bold text-accent">ACG</div>
            <div className="text-xs text-muted-foreground mt-1">Alphabet</div>
          </div>
        </div>
      ) : (
        // Front of card
        <div className="card-front flex flex-col items-center justify-center p-2">
          <div className="card-letter text-accent">{letter}</div>
          <div className="text-xs font-semibold text-center text-foreground mt-1">
            {cardDef.name}
          </div>
          <div className="text-xs text-muted-foreground mt-2">Cost: {cardDef.cost}</div>
        </div>
      )}
    </div>
  );
}

interface CardGridProps {
  cards: CardLetter[];
  selectedCards?: CardLetter[];
  onCardClick?: (card: CardLetter) => void;
  className?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function CardGrid({
  cards,
  selectedCards = [],
  onCardClick,
  className,
  size = 'md',
}: CardGridProps) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {cards.map((card) => (
        <Card
          key={card}
          letter={card}
          faceUp={true}
          selected={selectedCards.includes(card)}
          onClick={() => onCardClick?.(card)}
          size={size}
        />
      ))}
    </div>
  );
}
