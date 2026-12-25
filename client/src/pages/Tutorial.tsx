import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { useLocation } from 'wouter';
import { GameProvider } from '@/contexts/GameContext';
import { createLessonState, LESSONS, TutorialMatch } from '@/lib/tutorial';
import Game from './Game';

/** For the hand: around the cards, not the whole row */
function bounds(target: Element) {
  const parts = target.matches('.hand-row') && target.children.length > 0 ? Array.from(target.children) : [target];
  const boxes = parts.map(part => part.getBoundingClientRect());
  const left = Math.min(...boxes.map(b => b.left));
  const top = Math.min(...boxes.map(b => b.top));
  return {
    left,
    top,
    width: Math.max(...boxes.map(b => b.right)) - left,
    height: Math.max(...boxes.map(b => b.bottom)) - top,
  };
}

/** Frames the thing to look at or press; it follows the target as the board moves */
function Spotlight({ spot }: { spot: string[] }) {
  const ring = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = requestAnimationFrame(function follow() {
      const target = spot.map(selector => document.querySelector(selector)).find(Boolean);
      const box = target && bounds(target);
      const el = ring.current!;
      el.style.opacity = box ? '1' : '0';
      if (box) {
        el.style.left = `${box.left - 5}px`;
        el.style.top = `${box.top - 5}px`;
        el.style.width = `${box.width + 10}px`;
        el.style.height = `${box.height + 10}px`;
      }
      frame = requestAnimationFrame(follow);
    });
    return () => cancelAnimationFrame(frame);
  }, [spot]);
  return <div ref={ring} className="lesson-ring" aria-hidden="true" />;
}

function LessonBar({ match }: { match: TutorialMatch }) {
  const step = useSyncExternalStore(match.subscribeStep, match.getStep);
  const lesson = LESSONS[step];
  if (!lesson) return <div className="lesson-bar" />;
  return (
    <>
      <Spotlight spot={lesson.spot} />
      <section className="lesson-bar" aria-label="練習の案内">
        <div aria-live="polite">
          <h2><span className="lesson-step">{step + 1}/{LESSONS.length}</span>{lesson.title}</h2>
          <p>{lesson.text}</p>
        </div>
        {!lesson.action && !lesson.waits && <button className="lesson-next" onClick={match.next}>次へ</button>}
      </section>
    </>
  );
}

export default function Tutorial() {
  const [, setLocation] = useLocation();
  const [round, setRound] = useState(0);
  return <Round key={round} onExit={() => setLocation('/')} onPlay={() => setLocation('/game')} onAgain={() => setRound(round + 1)} />;
}

function Round({ onExit, onPlay, onAgain }: { onExit: () => void; onPlay: () => void; onAgain: () => void }) {
  const [match] = useState(() => new TutorialMatch());
  const [initial] = useState(createLessonState);
  useEffect(() => () => match.leave(), [match]);
  return (
    <GameProvider initial={initial}>
      <Game match={match} onExit={onExit} lesson={{ allows: match.allows, bar: <LessonBar match={match} />, onPlay, onAgain }} />
    </GameProvider>
  );
}
