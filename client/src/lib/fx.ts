/**
 * Battle effects: everything that flies, bursts or shakes.
 * Works on the real cards (found by data-fx / data-uni) plus an overlay layer,
 * and never touches the game state: Game.tsx dispatches between the steps.
 */
import { CARD_DEFINITIONS, CardLetter, PlayerState } from './gameTypes';
import { playSound, SoundName } from './sound';

/** What to call the other player: AI, or 相手 online */
let foeName = 'AI';
export function setFoeName(name: string): void {
  foeName = name;
}

export type PlayerId = 'player1' | 'player2';
type Zone = 'panel' | 'field' | 'hand' | 'deck' | 'grave';
interface Point { x: number; y: number }

const INK = '#141414';
const PAPER = '#fffdf6';
const RED = '#dc2626';

/** Where each card lands, in which colour, how hard and with which sound */
interface CardFx { side: 'self' | 'foe' | 'both'; zone: Zone; color: string; sound: SoundName; power: number }
const fx = (side: CardFx['side'], zone: Zone, color: string, sound: SoundName, power = 1): CardFx =>
  ({ side, zone, color, sound, power });

const CARD_FX: Record<CardLetter, CardFx> = {
  A: fx('foe', 'panel', RED, 'hit', 2),
  B: fx('self', 'panel', '#2563eb', 'shield'),
  C: fx('self', 'hand', '#0891b2', 'magic'),
  D: fx('self', 'deck', '#0891b2', 'draw'),
  E: fx('foe', 'hand', '#7c3aed', 'crack'),
  F: fx('foe', 'field', '#0891b2', 'dash'),
  G: fx('self', 'field', '#b45309', 'shield'),
  H: fx('self', 'panel', '#059669', 'heal'),
  I: fx('self', 'field', INK, 'magic', 2),
  J: fx('self', 'hand', '#db2777', 'magic'),
  K: fx('foe', 'field', RED, 'hit', 2),
  L: fx('foe', 'field', '#7c3aed', 'curse'),
  M: fx('self', 'hand', '#0891b2', 'magic'),
  N: fx('foe', 'panel', '#7c3aed', 'hit', 3),
  O: fx('foe', 'panel', '#ea580c', 'bigHit', 4),
  P: fx('self', 'panel', '#7c3aed', 'shield'),
  Q: fx('self', 'deck', '#ca8a04', 'draw'),
  R: fx('self', 'grave', '#059669', 'magic'),
  S: fx('foe', 'grave', '#7c3aed', 'magic'),
  T: fx('self', 'deck', '#0891b2', 'magic', 2),
  U: fx('self', 'panel', '#047857', 'shield'),
  V: fx('foe', 'panel', '#4c1d95', 'curse'),
  W: fx('self', 'field', '#7c3aed', 'magic'),
  X: fx('foe', 'hand', '#ca8a04', 'magic'),
  Y: fx('both', 'field', '#facc15', 'bigHit', 4),
  Z: fx('foe', 'panel', INK, 'bigHit', 5),
};

/* ── Helpers ── */
let layer: HTMLElement | null = null;
let canvas: HTMLCanvasElement | null = null;

const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const foeOf = (p: PlayerId): PlayerId => (p === 'player1' ? 'player2' : 'player1');
const zoneEl = (p: PlayerId, zone: Zone) => document.querySelector<HTMLElement>(`[data-fx="${p}-${zone}"]`);
const uniEl = (id: string) => document.querySelector<HTMLElement>(`[data-uni="${id}"]`);
const uniImage = `${import.meta.env.BASE_URL}uni.webp`;

function centerOf(el: Element | null): Point {
  if (!el) return { x: innerWidth / 2, y: innerHeight / 2 };
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
}

function add(className: string, text = '', parent: HTMLElement | null = layer): HTMLElement {
  const el = document.createElement('div');
  el.className = className;
  el.textContent = text;
  parent?.appendChild(el);
  return el;
}

/** Overlay element that plays one animation and removes itself */
function flash(el: HTMLElement, frames: Keyframe[], options: KeyframeAnimationOptions): void {
  const done = () => el.remove();
  el.animate(frames, { fill: 'both', ...options }).finished.then(done, done);
}

/* ── Waiting: a tap skips the rest of the running sequence ── */
let skipping = false;
let run = 0;
const pending = new Set<() => void>();

function wait(ms: number): Promise<void> {
  if (skipping) return Promise.resolve();
  return new Promise(resolve => {
    const finish = () => {
      clearTimeout(timer);
      pending.delete(finish);
      resolve();
    };
    const timer = setTimeout(finish, ms);
    pending.add(finish);
  });
}

export function skipFx(): void {
  skipping = true;
  pending.forEach(finish => finish());
}

/** Starts a sequence; the returned check says whether it is still the current one */
export function beginFx(): () => boolean {
  const id = ++run;
  skipping = false;
  return () => id === run;
}

/** Drops the running sequence and everything on the overlay (reset, leaving the page) */
export function clearFx(): void {
  run++;
  skipFx();
  particles.length = 0;
  layer?.querySelectorAll(':scope > div').forEach(el => el.remove());
}

export function mountFx(el: HTMLElement): () => void {
  layer = el;
  canvas = el.querySelector('canvas');
  return () => {
    clearFx();
    layer = canvas = null;
  };
}

/* ── Particles (canvas) ── */
interface Particle {
  kind: 'spike' | 'dot' | 'ring';
  x: number; y: number; vx: number; vy: number;
  size: number; angle: number; spin: number; gravity: number;
  color: string; age: number; life: number;
}
const particles: Particle[] = [];
let frame = 0;
let last = 0;

function draw(now: number): void {
  const g = canvas?.getContext('2d');
  if (!canvas || !g) {
    frame = 0;
    return;
  }
  const ratio = Math.min(devicePixelRatio || 1, 2);
  const width = Math.round(innerWidth * ratio);
  const height = Math.round(innerHeight * ratio);
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width;
    canvas.height = height;
  }
  // The first frame can carry a timestamp from just before the particle was made
  const dt = Math.min(0.04, Math.max(0, now - last) / 1000);
  last = now;
  g.setTransform(ratio, 0, 0, ratio, 0, 0);
  g.clearRect(0, 0, innerWidth, innerHeight);

  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      particles.splice(i, 1);
      continue;
    }
    const t = p.age / p.life;
    g.globalAlpha = 1 - t * t;
    if (p.kind === 'ring') {
      g.strokeStyle = p.color;
      g.lineWidth = 9 * (1 - t) + 0.5;
      g.beginPath();
      g.arc(p.x, p.y, p.size * (1 - (1 - t) ** 3), 0, 7);
      g.stroke();
      continue;
    }
    p.vx *= 1 - 2.4 * dt;
    p.vy = p.vy * (1 - 2.4 * dt) + p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.angle += p.spin * dt;
    g.fillStyle = p.color;
    g.beginPath();
    if (p.kind === 'dot') {
      g.arc(p.x, p.y, p.size * (1 - t), 0, 7);
    } else {
      // A sea urchin spike: long, thin and pointed at both ends
      const cx = Math.cos(p.angle), cy = Math.sin(p.angle);
      g.moveTo(p.x + cx * p.size, p.y + cy * p.size);
      g.lineTo(p.x - cy * 2.4, p.y + cx * 2.4);
      g.lineTo(p.x - cx * p.size * 0.5, p.y - cy * p.size * 0.5);
      g.lineTo(p.x + cy * 2.4, p.y - cx * 2.4);
    }
    g.fill();
  }
  g.globalAlpha = 1;
  frame = particles.length > 0 ? requestAnimationFrame(draw) : 0;
}

function emit(p: Partial<Particle> & Pick<Particle, 'kind' | 'x' | 'y' | 'color' | 'life'>): void {
  particles.push({ vx: 0, vy: 0, size: 4, angle: 0, spin: 0, gravity: 0, age: 0, ...p });
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(draw);
  }
}

function ring(at: Point, color: string, size: number, life = 0.45): void {
  if (!calm()) emit({ kind: 'ring', ...at, color, size, life });
}

function burst(at: Point, color: string, count: number, speed: number, kind: 'spike' | 'dot' = 'spike', gravity = 500): void {
  if (calm()) return;
  for (let i = 0; i < count; i++) {
    const angle = ((i + Math.random()) / count) * Math.PI * 2;
    const v = speed * (0.35 + Math.random() * 0.75);
    emit({
      kind, ...at, color, angle, gravity,
      vx: Math.cos(angle) * v, vy: Math.sin(angle) * v,
      spin: (Math.random() - 0.5) * 9,
      size: kind === 'spike' ? 9 + Math.random() * 13 : 3 + Math.random() * 4,
      life: 0.45 + Math.random() * 0.4,
    });
  }
}

function shake(power: number): void {
  if (calm()) return;
  const board = document.querySelector('.board');
  const frames = Array.from({ length: 7 }, (_, i) => {
    const d = power * 3.2 * (1 - i / 6) * (i % 2 ? 1 : -1);
    return { transform: `translate(${d}px, ${d * 0.6}px)` };
  });
  board?.animate([...frames, { transform: 'none' }], { duration: 180 + power * 50 });
}

function screenFlash(color: string, opacity: number, duration = 260): void {
  if (calm()) return;
  const el = add('fx-flash');
  el.style.background = color;
  flash(el, [{ opacity }, { opacity: 0 }], { duration, easing: 'ease-out' });
}

/** Big word over a player's area: BLOCK!, UNDEAD!, ... */
export function callout(player: PlayerId, text: string, color: string): void {
  const el = add('fx-callout', text);
  const at = centerOf(zoneEl(player, 'field'));
  el.style.cssText = `left:${at.x}px;top:${at.y}px;color:${color}`;
  const base = 'translate(-50%, -50%)';
  flash(el, [
    { transform: `${base} scale(2.2) rotate(-6deg)`, opacity: 0 },
    { transform: `${base} scale(1) rotate(-6deg)`, opacity: 1, offset: 0.14 },
    { transform: `${base} scale(1) rotate(-6deg)`, opacity: 1, offset: 0.78 },
    { transform: `${base} translateY(-14px) rotate(-6deg)`, opacity: 0 },
  ], { duration: 1200, easing: 'ease-out' });
}

/* ── Using a card: it leaves the hand, shows its face, then dives at its target ── */
export async function castCard(card: CardLetter, by: PlayerId, source: Element | null, copied: CardLetter | null): Promise<void> {
  if (!layer) return;
  const id = run;
  const def = CARD_DEFINITIONS[card];
  const effect = CARD_FX[card === 'C' && copied ? copied : card];
  const still = calm();
  const start = centerOf(source);
  const middle = { x: innerWidth / 2, y: innerHeight * 0.42 };

  const dim = add('fx-dim');
  dim.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 180, fill: 'both' });
  const caption = add('fx-caption');
  add('fx-caption-who', by === 'player1' ? 'あなたのカード' : `${foeName}のカード`, caption);
  add('fx-caption-name', def.name, caption);
  add('fx-caption-desc', def.description, caption);
  caption.animate([{ opacity: 0 }, { opacity: 0, offset: 0.4 }, { opacity: 1 }], { duration: still ? 1 : 380, fill: 'both' });

  const holder = add('fx-card');
  holder.style.setProperty('--fx', effect.color);
  const inner = add('fx-card-inner', '', holder);
  add('fx-card-face', card, inner);
  add('fx-card-face fx-card-face--back', '✦', inner);

  const at = (p: Point, scale: number, turn = 0) =>
    `translate(${p.x}px, ${p.y}px) translate(-50%, -50%) rotate(${turn}deg) scale(${scale})`;
  playSound('cast');
  holder.style.transform = at(middle, 1);
  if (!still) {
    holder.animate(
      [{ transform: at(start, 0.4, by === 'player1' ? -8 : 8) }, { transform: at(middle, 1.08), offset: 0.8 }, { transform: at(middle, 1) }],
      { duration: 380, easing: 'cubic-bezier(.2,.8,.3,1)', fill: 'both' });
    // The AI's card is only turned over on its way in
    inner.animate([{ transform: `rotateY(${by === 'player1' ? 360 : 180}deg)` }, { transform: 'rotateY(0deg)' }], { duration: 400, easing: 'ease-out', fill: 'both' });
  }
  await wait(320);
  ring(middle, effect.color, 170, 0.6);
  burst(middle, effect.color, 18, 330, 'dot', 0);
  // The player has just read this card in the menu; the AI's card is news
  await wait(by === 'player1' ? 480 : 1000);
  if (id !== run) return;

  const targetSide = effect.side === 'self' ? by : foeOf(by);
  const target = effect.side === 'both' ? centerOf(document.querySelector('.center-divider')) : centerOf(zoneEl(targetSide, effect.zone));
  caption.remove();
  flash(dim, [{ opacity: 1 }, { opacity: 0 }], { duration: 240 });
  if (!still && !skipping) {
    playSound('dash');
    const back = { x: middle.x + (middle.x - target.x) * 0.12, y: middle.y + (middle.y - target.y) * 0.12 };
    holder.animate(
      [{ transform: at(middle, 1) }, { transform: at(back, 1.1, -6), offset: 0.35, easing: 'cubic-bezier(.7,0,1,.6)' }, { transform: at(target, 0.22, 14) }],
      { duration: 340, fill: 'both' });
    for (let i = 1; i <= 7; i++) {
      setTimeout(() => {
        const t = (i / 7) ** 2;
        burst({ x: back.x + (target.x - back.x) * t, y: back.y + (target.y - back.y) * t }, effect.color, 4, 90, 'dot', 0);
      }, 120 + i * 28);
    }
    await wait(330);
    if (id !== run) return;
  }
  holder.remove();

  playSound(effect.sound);
  ring(target, effect.color, 60 + effect.power * 28);
  burst(target, effect.color, 8 + effect.power * 7, 180 + effect.power * 75, effect.power > 1 ? 'spike' : 'dot', effect.power > 1 ? 500 : -120);
  if (effect.power > 1) shake(effect.power);
  if (effect.power > 3) screenFlash(effect.color, 0.5, 380);
}

/* ── Uni battle ── */
function bigUnis(label: string, side: 'left' | 'right', cutin: HTMLElement): HTMLElement {
  const group = add(`fx-cutin-side fx-cutin-side--${side}`, '', cutin);
  const img = document.createElement('img');
  img.src = uniImage;
  img.alt = '';
  group.appendChild(img);
  add('fx-cutin-count', label, group);
  return group;
}

/** Cut-in: both sides roll in from the edges (you on the left) and crash in the middle */
async function cutIn(yours: number, ais: number): Promise<void> {
  const id = run;
  const cutin = add('fx-cutin');
  cutin.animate([{ transform: 'scaleY(0)' }, { transform: 'scaleY(1)' }], { duration: 140, easing: 'ease-out', fill: 'both' });
  const left = bigUnis(`あなた ${yours}体`, 'left', cutin);
  const right = bigUnis(`${foeName} ${ais}体`, 'right', cutin);
  playSound('dash');

  const charge = (el: HTMLElement, dir: 1 | -1) => {
    const reach = Math.min(innerWidth / 2, 420);
    const options: KeyframeAnimationOptions = { duration: 760, fill: 'both' };
    el.animate([
      { transform: `translateX(${-dir * reach}px)`, easing: 'ease-out' },
      { transform: `translateX(${-dir * 88}px)`, offset: 0.36 },
      { transform: `translateX(${-dir * 108}px)`, offset: 0.74, easing: 'cubic-bezier(.8,0,1,.7)' },
      { transform: `translateX(${-dir * 58}px)` },
    ], options);
    el.querySelector('img')!.animate([
      { transform: `rotate(${-dir * 400}deg)`, easing: 'ease-out' },
      { transform: 'rotate(0deg)', offset: 0.36 },
      { transform: `rotate(${-dir * 26}deg)`, offset: 0.74, easing: 'ease-in' },
      { transform: `rotate(${dir * 120}deg)` },
    ], options);
  };
  charge(left, 1);
  charge(right, -1);
  await wait(560);
  playSound('dash');
  await wait(195);
  if (id !== run) return;

  const middle = centerOf(cutin);
  playSound('clash');
  screenFlash('#fff', 0.85, 300);
  ring(middle, RED, 210, 0.55);
  ring(middle, PAPER, 130, 0.4);
  burst(middle, PAPER, 34, 720);
  burst(middle, RED, 16, 520);
  shake(4);
  const fly = (el: HTMLElement, dir: 1 | -1) => el.animate(
    [{ transform: `translateX(${-dir * 58}px)` }, { transform: `translate(${-dir * 170}px, -46px) rotate(${-dir * 150}deg) scale(.7)`, opacity: 0 }],
    { duration: 340, easing: 'ease-out', fill: 'both' });
  fly(left, 1);
  fly(right, -1);
  await wait(280);
  if (id !== run) return;
  flash(cutin, [{ transform: 'scaleY(1)' }, { transform: 'scaleY(0)' }], { duration: 130, easing: 'ease-in' });
}

function shatter(at: Point, el?: HTMLElement | null): void {
  playSound('crack');
  ring(at, RED, 54, 0.35);
  burst(at, INK, 16, 340);
  el?.animate(
    [{ transform: 'none', filter: 'brightness(3)' }, { transform: 'scale(1.25) rotate(9deg)', filter: 'none', opacity: 0 }],
    { duration: 230, easing: 'ease-out', fill: 'both' });
}

/**
 * Plays an attack up to the moment the damage lands; the caller then applies it.
 * Cards are matched the way the rules do: first against first, the rest hit the player.
 */
export async function attack(by: PlayerId, attacker: PlayerState, defender: PlayerState): Promise<void> {
  if (!layer) return;
  const id = run;
  const still = calm();
  const pairs = Math.min(attacker.unis.length, defender.unis.length);

  if (pairs > 0) {
    if (still) callout(by, 'BATTLE!', INK);
    else if (by === 'player1') await cutIn(attacker.unis.length, defender.unis.length);
    else await cutIn(defender.unis.length, attacker.unis.length);
    for (let i = 0; i < pairs && !skipping; i++) {
      const a = uniEl(attacker.unis[i].id);
      const d = uniEl(defender.unis[i].id);
      shatter(centerOf(d), d);
      shatter(centerOf(a), a);
      await wait(130);
    }
    await wait(180);
    if (id !== run) return;
  }

  const survivors = attacker.unis.slice(pairs);
  if (survivors.length > 0 && !attacker.canDirectAttack) {
    callout(by, '直接攻撃は不可', '#6b6b6b');
    await wait(500);
  }
  const chargers = attacker.canDirectAttack ? survivors : [];
  if (chargers.length === 0) return;
  if (pairs > 0) {
    callout(by, `残り${chargers.length}体で直接攻撃！`, RED);
    await wait(650);
    if (id !== run) return;
  }
  const goal = centerOf(zoneEl(foeOf(by), 'panel'));
  const away = by === 'player1' ? 1 : -1;
  if (!still && !skipping) {
    playSound('dash');
    chargers.forEach((uni, i) => {
      const el = uniEl(uni.id);
      const from = centerOf(el);
      el?.animate([
        { transform: 'none', zIndex: 6, easing: 'ease-out' },
        { transform: `translateY(${away * 16}px) scale(.9)`, zIndex: 6, offset: 0.32, easing: 'cubic-bezier(.8,0,1,.6)' },
        { transform: `translate(${(goal.x - from.x) * 0.75}px, ${goal.y - from.y + away * 26}px) rotate(${i % 2 ? 14 : -14}deg) scale(1.12)`, zIndex: 6, offset: 0.58, easing: 'ease-out' },
        { transform: 'none', zIndex: 6 },
      ], { duration: 640 });
    });
    await wait(360);
  }
}

/* ── Reactions to what the rules decided ── */
export function hitPlayer(player: PlayerId, damage: number): void {
  const at = centerOf(zoneEl(player, 'panel'));
  const power = Math.min(5, 1 + damage / 1000);
  playSound(damage >= 2000 ? 'bigHit' : 'hit');
  ring(at, RED, 70 + power * 22);
  burst(at, RED, Math.round(8 + power * 6), 260 + power * 70);
  shake(power);
  if (player === 'player1') screenFlash(RED, 0.28 + power * 0.05, 340);
  if (!calm()) {
    zoneEl(player, 'panel')?.animate(
      [{ background: '#fecaca', transform: 'scale(1.03)' }, { background: '#fff', transform: 'none' }],
      { duration: 380, easing: 'ease-out' });
  }
}

export function healPlayer(player: PlayerId): void {
  const at = centerOf(zoneEl(player, 'panel'));
  playSound('heal');
  for (let i = 0; i < 5; i++) burst({ x: at.x + (i - 2) * 46, y: at.y }, '#059669', 4, 80, 'dot', -260);
}

export function blockHit(player: PlayerId, text: string, zone: Zone): void {
  const at = centerOf(zoneEl(player, zone));
  playSound('block');
  callout(player, text, '#2563eb');
  ring(at, '#2563eb', 130, 0.6);
  ring(at, '#93c5fd', 80, 0.5);
  burst(at, '#2563eb', 18, 380, 'dot', 0);
  shake(1.5);
}

export function reviveFx(player: PlayerId): void {
  const at = centerOf(zoneEl(player, 'panel'));
  playSound('revive');
  callout(player, 'UNDEAD!', '#047857');
  ring(at, '#047857', 190, 0.9);
  burst(at, '#047857', 30, 300, 'dot', -240);
}

export function landUni(id: string, order: number): void {
  setTimeout(() => {
    const el = uniEl(id);
    if (!el) return;
    const r = el.getBoundingClientRect();
    playSound('summon');
    ring(centerOf(el), INK, r.width * 1.05, 0.4);
    burst({ x: r.left + r.width / 2, y: r.bottom - 4 }, '#a8a196', 9, 150, 'dot', 60);
  }, 170 + order * 90);
}

/** Screen position of every Uni, taken before the rules remove some of them */
export function uniPositions(): Map<string, DOMRect> {
  const map = new Map<string, DOMRect>();
  document.querySelectorAll<HTMLElement>('[data-uni]').forEach(el => map.set(el.dataset.uni!, el.getBoundingClientRect()));
  return map;
}

/** A Uni taken off the field by a card: broken, or thrown back into the deck */
export function removeUni(owner: PlayerId, rect: DOMRect | undefined, toDeck: boolean, order: number): void {
  if (!rect || !layer || calm()) return;
  const ghost = add('fx-ghost');
  ghost.style.cssText = `left:${rect.left}px;top:${rect.top}px;width:${rect.width}px;height:${rect.height}px`;
  const img = document.createElement('img');
  img.src = uniImage;
  img.alt = '';
  ghost.appendChild(img);
  const from = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  if (toDeck) {
    const to = centerOf(zoneEl(owner, 'deck'));
    flash(ghost, [
      { transform: 'none' },
      { transform: 'translateY(-22px) rotate(-12deg) scale(1.1)', offset: 0.35 },
      { transform: `translate(${to.x - from.x}px, ${to.y - from.y}px) rotate(-380deg) scale(.3)`, opacity: 0.4 },
    ], { duration: 560, easing: 'ease-in-out' });
    return;
  }
  flash(ghost, [
    { transform: 'none', filter: 'brightness(3)' },
    { transform: 'scale(1.3) rotate(10deg)', opacity: 0 },
  ], { duration: 260, delay: order * 80, easing: 'ease-out' });
  setTimeout(() => shatter(from), order * 80);
}

export function turnBanner(yours: boolean): void {
  playSound(yours ? 'yourTurn' : 'aiTurn');
  const el = add(`fx-turn ${yours ? '' : 'fx-turn--ai'}`, yours ? 'あなたのターン' : `${foeName}のターン`);
  const base = 'translateY(-50%)';
  flash(el, calm()
    ? [{ opacity: 1, transform: base }, { opacity: 1, transform: base }]
    : [
      { transform: `${base} translateX(-100%)`, easing: 'cubic-bezier(.1,.9,.3,1)' },
      { transform: `${base} translateX(0)`, offset: 0.3 },
      { transform: `${base} translateX(0)`, offset: 0.72, easing: 'cubic-bezier(.7,0,.9,.4)' },
      { transform: `${base} translateX(100%)` },
    ], { duration: 950 });
}

export function finishFx(won: boolean): void {
  playSound(won ? 'win' : 'lose');
  if (!won) return;
  ['#ca8a04', RED, '#2563eb', '#059669'].forEach((color, i) =>
    setTimeout(() => burst({ x: innerWidth * (0.2 + i * 0.2), y: innerHeight * 0.32 }, color, 26, 430, 'dot', 420), i * 160));
}
