import { useEffect, useRef, useState } from 'react';
import { playSound, unlockSound } from '@/lib/sound';

const SIZE = 104;
const GRAVITY = 1150;

/** Something to do while waiting: keep the Uni in the air by tapping it */
export default function UniToy() {
  const area = useRef<HTMLDivElement>(null);
  const uni = useRef<HTMLButtonElement>(null);
  const body = useRef({ x: 0, y: 0, vx: 0, vy: 0, angle: 0, spin: 0, squash: 0 });
  const [count, setCount] = useState(0);
  const [best, setBest] = useState(0);

  useEffect(() => {
    const box = area.current!;
    const b = body.current;
    b.x = (box.clientWidth - SIZE) / 2;
    b.y = box.clientHeight - SIZE;
    let last = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      // The page may already have moved on to the match
      if (!uni.current) return;
      const dt = Math.min(0.03, Math.max(0, now - last) / 1000);
      last = now;
      const right = box.clientWidth - SIZE;
      const floor = box.clientHeight - SIZE;
      b.vy += GRAVITY * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += b.spin * dt;
      b.squash *= 1 - 9 * dt;
      if (b.x < 0 || b.x > right) {
        b.x = Math.min(Math.max(b.x, 0), right);
        b.vx *= -0.8;
      }
      if (b.y < 0) {
        b.y = 0;
        b.vy = Math.abs(b.vy) * 0.4;
      }
      if (b.y > floor) {
        b.y = floor;
        if (b.vy > 140) {
          b.squash = Math.min(0.3, b.vy / 2200);
          b.vy *= -0.35;
          setCount(0);
        } else {
          b.vy = 0;
        }
        b.vx *= 0.8;
        // Rolls back onto its feet
        b.angle -= Math.round(b.angle / 360) * 360;
        b.angle *= 0.85;
        b.spin = 0;
      }
      uni.current.style.transform =
        `translate(${b.x}px, ${b.y}px) rotate(${b.angle}deg) scale(${1 + b.squash}, ${1 - b.squash})`;
      frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, []);

  /** Hitting it on the left sends it to the right, like a ball */
  const kick = (clientX?: number) => {
    unlockSound();
    playSound('summon');
    const b = body.current;
    const middle = area.current!.getBoundingClientRect().left + b.x + SIZE / 2;
    const side = clientX === undefined ? Math.random() - 0.5 : (middle - clientX) / SIZE;
    b.vy = -560;
    b.vx = side * 420 + (Math.random() - 0.5) * 60;
    b.spin = side * 520;
    b.squash = -0.2;
    setCount(count + 1);
    setBest(Math.max(best, count + 1));
  };

  return (
    <div className="uni-toy">
      <div ref={area} className="uni-toy-area">
        <span className="uni-toy-count" aria-hidden="true">{count > 0 ? count : ''}</span>
        <button
          ref={uni}
          type="button"
          className="uni-toy-uni"
          aria-label="Uniを打ち上げる"
          onPointerDown={e => kick(e.clientX)}
          onKeyDown={e => {
            if (e.key !== 'Enter' && e.key !== ' ') return;
            e.preventDefault();
            if (!e.repeat) kick();
          }}
        >
          <img src={`${import.meta.env.BASE_URL}uni.webp`} alt="" draggable={false} />
        </button>
      </div>
      <p>Uniをタップして、落とさずに続けよう　最高 {best}回</p>
    </div>
  );
}
