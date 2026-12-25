/**
 * Stand-in opponent for random matches when nobody else is waiting.
 * Plays through the same interface as a person, at a person's pace.
 */
import type { GameAction } from '../gameEngine';
import type { GameState } from '../gameTypes';
import { getNextAIAction } from '../ai';
import {
  createOnlineState, FRESH_INFO, Match, MatchInfo, mirrorLog, mirrorState, nameFor, playShared, RemoteMove,
} from './view';

const between = (min: number, max: number) => min + Math.random() * (max - min);

export class BotMatch implements Match {
  foeName = nameFor(crypto.randomUUID());
  onStart: (state: GameState) => void = () => {};
  private info: MatchInfo = FRESH_INFO;
  private listeners = new Set<() => void>();
  private receiver: ((move: RemoteMove) => void) | null = null;
  private iAmFirst = Math.random() < 0.5;
  private timer: ReturnType<typeof setTimeout> | undefined;

  begin(): void {
    const shared = createOnlineState();
    const view = this.iAmFirst ? shared : mirrorState(shared);
    this.info = FRESH_INFO;
    this.onStart(view);
    this.think(view, between(2500, 5000));
  }

  /** `settle`: time for the board to finish showing the previous move */
  private think(view: GameState, settle: number): void {
    clearTimeout(this.timer);
    const action = getNextAIAction(view);
    if (!action) return;
    // Now and then a longer look at the hand
    const pause = Math.random() < 0.15 ? between(3000, 5500) : between(700, 2600);
    this.timer = setTimeout(() => this.move(action, view), settle + pause);
  }

  private move(action: GameAction, view: GameState): void {
    // Here the bot is player2, and playShared works from either side
    const played = playShared(action, view, this.iAmFirst);
    if (!played) return;
    const next = played.view;
    this.receiver?.({ action, state: next, news: this.iAmFirst ? played.news : mirrorLog(played.news) });
    this.think(next, action.type === 'ATTACK_ALL' ? 3000 : action.type === 'USE_EFFECT_CARD' ? 1900 : 600);
  }

  play(action: GameAction, state: GameState): GameState {
    const played = playShared(action, state, this.iAmFirst);
    if (!played) return state;
    this.think(played.view, 1200);
    return played.view;
  }

  receiveWith(receiver: (move: RemoteMove) => void): () => void {
    this.receiver = receiver;
    return () => {
      if (this.receiver === receiver) this.receiver = null;
    };
  }

  subscribeInfo = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getInfo = (): MatchInfo => this.info;

  rematch(): void {
    this.iAmFirst = !this.iAmFirst;
    this.timer = setTimeout(() => this.begin(), between(1500, 4000));
  }

  leave(): void {
    clearTimeout(this.timer);
    this.info = { ...this.info, foeLeft: true };
    this.listeners.forEach(listener => listener());
  }
}
