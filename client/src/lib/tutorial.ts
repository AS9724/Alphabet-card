/**
 * The practice match: a real game against a scripted opponent, one lesson at a time.
 * It speaks the same interface as an online opponent, so the normal game screen shows it.
 */
import { gameReducer, type GameAction } from './gameEngine';
import type { CardLetter, GameState } from './gameTypes';
import { createOnlineState, FRESH_INFO, type Match, type RemoteMove } from './online/view';

export interface Lesson {
  title: string;
  text: string;
  /** What to light up: the first of these that is on screen */
  spot: string[];
  /** The one action that completes it; without one there is a "next" button */
  action?: GameAction['type'];
  card?: CardLetter;
  /** Goes on by itself when the opponent has finished */
  waits?: boolean;
}

const SUMMON_SPOT = ['.action-menu .action-btn--summon', '[data-fx="player1-hand"]'];

export const LESSONS: Lesson[] = [
  {
    title: 'LPを0にすれば勝ち',
    text: '光っているのが相手のLP（体力）です。練習なので3000から始めます。',
    spot: ['[data-fx="player2-panel"]'],
  },
  {
    title: 'カードの効果を使おう',
    text: '「A」のカードを押すと、上に効果が出ます。読んだら「使用する」を押してください。',
    spot: ['.action-menu[data-card="A"] .action-btn--use', '[data-fx="player1-hand"] [aria-label^="A "]'],
    action: 'USE_EFFECT_CARD',
    card: 'A',
  },
  {
    title: '効果にはコストが必要',
    text: '1000ダメージ！ 代わりにコスト●が1つ減りました。次の自分の番で3に戻ります。',
    spot: ['[data-fx="player1-panel"]'],
  },
  {
    title: 'Uniを召喚しよう',
    text: 'カードはUniとしても出せます。1ターン1体まで、コスト不要です。好きなカードを押して「召喚する」を押してください。',
    spot: SUMMON_SPOT,
    action: 'SUMMON_UNI',
  },
  {
    title: 'Uniで攻撃しよう',
    text: '相手の場にUniがいないので、LPに直接1000ダメージを与えられます。「攻撃」を押してください。',
    spot: ['.game-btn--attack'],
    action: 'ATTACK_ALL',
  },
  {
    title: 'ターンを終えよう',
    text: '攻撃は1ターンに1回です。することがなくなったら「ターン終了」を押します。',
    spot: ['.game-btn--end'],
    action: 'END_TURN',
  },
  {
    title: '相手の番です',
    text: '相手が何をするか、見てみましょう。',
    spot: [],
    waits: true,
  },
  {
    title: '相手もUniを召喚',
    text: 'Uni同士は1体ずつ相打ちになります。残ったUniだけが相手のLPに届きます。',
    spot: ['[data-fx="player2-field"]'],
  },
  {
    title: 'もう1体召喚しよう',
    text: '今は1体対1体です。相手より多くなるように、もう1体出しましょう。手札は2枚増えています。',
    spot: SUMMON_SPOT,
    action: 'SUMMON_UNI',
  },
  {
    title: 'とどめの攻撃！',
    text: '1体は相打ち、残りの1体が1000ダメージ。相手のLPは残り1000なので、これで勝ちです。',
    spot: ['.game-btn--attack'],
    action: 'ATTACK_ALL',
  },
];

export function createLessonState(): GameState {
  const state = createOnlineState();
  const hand: CardLetter[] = ['H', 'A', 'D', 'G', 'K'];
  const mine = [...state.player1.hand, ...state.player1.deck];
  return {
    ...state,
    player1: { ...state.player1, hand, deck: mine.filter(card => !hand.includes(card)) },
    player2: { ...state.player2, life: 3000 },
  };
}

export class TutorialMatch implements Match {
  foeName = '練習相手';
  onStart: (state: GameState) => void = () => {};
  private step = 0;
  private listeners = new Set<() => void>();
  private receiver: ((move: RemoteMove) => void) | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;

  subscribeStep = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };
  getStep = (): number => this.step;

  next = (): void => {
    this.step = Math.min(this.step + 1, LESSONS.length);
    this.listeners.forEach(listener => listener());
  };

  allows = (action: GameAction): boolean => {
    const lesson = LESSONS[this.step];
    return !!lesson && lesson.action === action.type
      && (!lesson.card || ('card' in action && action.card === lesson.card));
  };

  play(action: GameAction, state: GameState): GameState {
    if (!this.allows(action)) return state;
    const after = gameReducer(state, action);
    if (after === state) return state;
    this.next();
    if (action.type === 'END_TURN') this.timer = setTimeout(() => this.foeSummons(after), 2600);
    return after;
  }

  private foeSummons(state: GameState): void {
    const after = this.show({ type: 'SUMMON_UNI', playerId: 'player2', card: state.player2.hand[0] }, state);
    this.timer = setTimeout(() => {
      this.show({ type: 'END_TURN' }, after);
      this.next();
    }, 1800);
  }

  private show(action: GameAction, state: GameState): GameState {
    const after = gameReducer(state, action);
    this.receiver?.({ action, state: after, news: after.log.slice(state.log.length) });
    return after;
  }

  receiveWith(receiver: (move: RemoteMove) => void): () => void {
    this.receiver = receiver;
    return () => {
      if (this.receiver === receiver) this.receiver = null;
    };
  }

  subscribeInfo = () => () => {};
  getInfo = () => FRESH_INFO;
  rematch(): void {}
  leave(): void {
    clearTimeout(this.timer);
  }
}
