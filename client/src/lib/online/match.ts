/**
 * Online matches over Firebase Realtime Database.
 *
 * rooms/<key> holds the two players and the latest move. The player whose turn it
 * is runs the rules locally and sends the resulting state, so random effects are
 * decided once. Who may write what is enforced by firebase/database.rules.json.
 */
import { initializeApp } from 'firebase/app';
import { browserSessionPersistence, connectAuthEmulator, initializeAuth, signInAnonymously } from 'firebase/auth';
import {
  connectDatabaseEmulator, Database, DatabaseReference, get, getDatabase, goOffline, goOnline,
  onDisconnect, onValue, ref, remove, runTransaction, serverTimestamp, set, Unsubscribe,
} from 'firebase/database';
import type { GameLog, GameState } from '../gameTypes';
import { gameReducer, type GameAction } from '../gameEngine';
import { firebaseConfig, useEmulator } from './config';
import { createOnlineState, mirrorAction, mirrorLog, mirrorState } from './view';

const WAITING_FRESH_MS = 20_000;
const QUEUE_STEP_MS = 6_000;
/** A room both players have vanished from is free again after this long */
const ABANDONED_MS = 60_000;
const ROOM_MAX_AGE_MS = 3 * 60 * 60 * 1000;

interface WireMove {
  seq: number;
  /** uid of the sender, of the player moving first, and of who may send next ('' = game over) */
  by: string;
  first: string;
  turn: string;
  data: string;
}

export interface RemoteMove {
  /** null when moves were missed while offline: just show the new state */
  action: GameAction | null;
  state: GameState;
  news: GameLog[];
}

export interface MatchInfo {
  connected: boolean;
  foeOnline: boolean;
  foeLeft: boolean;
  foeWantsRematch: boolean;
  rejected: boolean;
}

/* ── Connection, shared by the lobby and the match ── */
let connection: Promise<{ db: Database; uid: string }> | null = null;

function connect(): Promise<{ db: Database; uid: string }> {
  if (!connection) {
    connection = (async () => {
      const app = initializeApp(firebaseConfig!);
      // Per tab, so that two tabs are two players; a reload keeps the same player
      const auth = initializeAuth(app, { persistence: browserSessionPersistence });
      const db = getDatabase(app);
      if (useEmulator) {
        connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
        connectDatabaseEmulator(db, '127.0.0.1', 9000);
      }
      await auth.authStateReady();
      const user = auth.currentUser ?? (await signInAnonymously(auth)).user;
      return { db, uid: user.uid };
    })().catch(error => {
      connection = null;
      throw error;
    });
  }
  return connection.then(c => {
    goOnline(c.db);
    return c;
  });
}

/** Frees one of the limited simultaneous connections */
export async function disconnect(): Promise<void> {
  const c = await connection?.catch(() => null);
  if (c) goOffline(c.db);
}

/** Same word, same room: ignores width, case and spaces */
export function wordToRoom(word: string): string {
  const plain = word.normalize('NFKC').toLowerCase().replace(/\s/g, '');
  return `w-${encodeURIComponent(plain).replace(/\./g, '%2E')}`;
}

export class RoomFullError extends Error {}
export class MatchGoneError extends Error {}

/* ── The running match, remembered per tab so that a reload can return to it ── */
const RESUME_KEY = 'alphabet-card-room';

export function savedRoom(): string | null {
  try {
    return sessionStorage.getItem(RESUME_KEY);
  } catch {
    return null;
  }
}

function saveRoom(key: string | null): void {
  try {
    if (key) sessionStorage.setItem(RESUME_KEY, key);
    else sessionStorage.removeItem(RESUME_KEY);
  } catch {
    // Without storage a reload simply ends the match
  }
}

/* ── A match in one room ── */
export class OnlineMatch {
  info: MatchInfo = { connected: true, foeOnline: true, foeLeft: false, foeWantsRematch: false, rejected: false };
  /** Called with my view of the board at the start of every game (and after a reload) */
  onStart: (state: GameState) => void = () => {};
  private foe = '';
  private seq = -1;
  private first = '';
  private over = false;
  private closed = false;
  private backlog: RemoteMove[] = [];
  private receiver: ((move: RemoteMove) => void) | null = null;
  private infoListeners = new Set<() => void>();
  private stops: Unsubscribe[] = [];

  constructor(
    private db: Database,
    private room: DatabaseReference,
    private uid: string,
    private isHost: boolean,
  ) {}

  private child(path: string): DatabaseReference {
    return ref(this.db, `rooms/${this.room.key}/${path}`);
  }

  private listen(target: DatabaseReference, callback: (value: any) => void): void {
    this.stops.push(onValue(target, snapshot => callback(snapshot.val()), () => this.update({ rejected: true })));
  }

  private update(change: Partial<MatchInfo>): void {
    this.info = { ...this.info, ...change };
    this.infoListeners.forEach(listener => listener());
  }

  subscribeInfo = (listener: () => void): (() => void) => {
    this.infoListeners.add(listener);
    return () => this.infoListeners.delete(listener);
  };
  getInfo = (): MatchInfo => this.info;

  begin(foe: string): void {
    this.foe = foe;
    const mine = this.child(`online/${this.uid}`);
    this.listen(ref(this.db, '.info/connected'), connected => {
      this.update({ connected });
      if (!connected || this.closed) return;
      onDisconnect(mine).remove().then(() => {
        if (!this.closed) return set(mine, true);
      }).catch(() => {});
    });
    let seenFoe = false;
    this.listen(this.child(`online/${foe}`), online => {
      seenFoe ||= !!online;
      this.update({ foeOnline: !!online || !seenFoe });
    });
    this.listen(this.child('host'), host => {
      if (host === null) this.update({ foeLeft: true });
    });
    this.listen(this.child(`again/${foe}`), seq => {
      this.update({ foeWantsRematch: this.over && seq === this.seq });
      this.startRematch();
    });
    this.listen(this.child(`again/${this.uid}`), seq => {
      this.wantsRematch = seq === this.seq;
      this.startRematch();
    });
    this.listen(this.child('move'), (move: WireMove | null) => {
      if (move) this.receive(move);
      else if (this.isHost && this.seq < 0) this.newGame(Math.random() < 0.5 ? this.uid : foe);
    });
  }

  private wantsRematch = false;

  private receive(move: WireMove): void {
    if (move.seq <= this.seq) return;
    const { action, state, news } = JSON.parse(move.data) as { action: GameAction | null; state: GameState; news: GameLog[] };
    const missed = move.seq !== this.seq + 1;
    const newGame = this.seq < 0 || action === null || move.first !== this.first;
    this.seq = move.seq;
    this.first = move.first;
    this.over = move.turn === '';
    const iAmFirst = move.first === this.uid;
    const view = iAmFirst ? state : mirrorState(state);
    if (newGame) {
      this.start(view);
      return;
    }
    const remote: RemoteMove = {
      action: missed ? null : iAmFirst ? action : mirrorAction(action!),
      state: view,
      news: iAmFirst ? news : mirrorLog(news),
    };
    if (this.receiver) this.receiver(remote);
    else this.backlog.push(remote);
  }

  private start(state: GameState): void {
    this.backlog = [];
    this.wantsRematch = false;
    this.update({ foeWantsRematch: false });
    this.onStart(state);
  }

  private write(action: GameAction | null, state: GameState, news: GameLog[]): void {
    const turn = state.status !== 'playing' ? '' : state.currentPlayer === 'player1' ? this.first : this.first === this.uid ? this.foe : this.uid;
    this.seq++;
    this.over = turn === '';
    const move: WireMove = {
      seq: this.seq, by: this.uid, first: this.first, turn,
      data: JSON.stringify({ action, state: { ...state, log: [] }, news }),
    };
    set(this.child('move'), move).catch(() => !this.closed && !this.info.foeLeft && this.update({ rejected: true }));
  }

  private newGame(first: string): void {
    this.first = first;
    const state = createOnlineState();
    this.write(null, state, []);
    this.start(first === this.uid ? state : mirrorState(state));
  }

  /**
   * Applies my action, sends the result and returns it as I see it. The rules always
   * run on the shared view: they count turns by who moves first.
   */
  play(action: GameAction, state: GameState): GameState {
    const iAmFirst = this.first === this.uid;
    const before = iAmFirst ? state : mirrorState(state);
    const sent = iAmFirst ? action : mirrorAction(action);
    const after = gameReducer(before, sent);
    if (after === before) return state;
    this.write(sent, after, after.log.slice(before.log.length));
    return iAmFirst ? after : mirrorState(after);
  }

  receiveWith(receiver: (move: RemoteMove) => void): () => void {
    this.receiver = receiver;
    this.backlog.splice(0).forEach(receiver);
    return () => {
      if (this.receiver === receiver) this.receiver = null;
    };
  }

  rematch(): void {
    set(this.child(`again/${this.uid}`), this.seq).catch(() => {});
  }

  private startRematch(): void {
    if (!this.isHost || !this.over || !this.wantsRematch || !this.info.foeWantsRematch) return;
    // The other player goes first this time
    this.newGame(this.first === this.uid ? this.foe : this.uid);
  }

  /** Ends the match for both: the room disappears */
  leave(): void {
    if (this.closed) return;
    this.closed = true;
    saveRoom(null);
    this.stops.forEach(stop => stop());
    onDisconnect(this.child(`online/${this.uid}`)).cancel().catch(() => {});
    if (!this.info.foeLeft) remove(this.room).catch(() => {});
    this.update({ foeLeft: true });
  }
}

/* ── Finding an opponent ── */
export interface Search {
  cancel: () => void;
}

/** Enters a room as its host or guest; null when `mustExist` and nobody is there */
async function enter(db: Database, uid: string, key: string, now: () => number, mustExist: boolean, resuming: boolean): Promise<{ isHost: boolean } | null> {
  const room = ref(db, `rooms/${key}`);
  for (let attempt = 0; attempt < 4; attempt++) {
    const value = (await get(room)).val();
    const age = value ? now() - value.created : 0;
    const abandoned = value?.guest && !value.online && age > ABANDONED_MS;
    if (resuming) {
      if (value?.host === uid && value.guest) return { isHost: true };
      return value?.guest === uid ? { isHost: false } : null;
    }
    if (!value || abandoned || age > ROOM_MAX_AGE_MS) {
      if (mustExist) return null;
      if (await set(room, { host: uid, created: serverTimestamp() }).then(() => true, () => false)) return { isHost: true };
    } else if (value.host === uid) {
      return { isHost: true };
    } else if (value.guest === uid) {
      return { isHost: false };
    } else if (value.guest) {
      throw new RoomFullError();
    } else if (await set(ref(db, `rooms/${key}/guest`), uid).then(() => true, () => false)) {
      return { isHost: false };
    }
    // Someone else was a moment faster: look again
  }
  throw new RoomFullError();
}

/**
 * Looks for an opponent, in the room of a shared word or (word = null) anyone who is waiting.
 * With `resume`, goes back to that running match instead.
 * onMatch is called once; call cancel() to stop waiting.
 */
export function findOpponent(word: string | null, resume: string | null, onMatch: (match: OnlineMatch) => void, onError: (error: unknown) => void): Search {
  let stopped = false;
  let cleanUp = () => {};
  const fail = (error: unknown) => {
    if (stopped) return;
    stopped = true;
    cleanUp();
    onError(error);
  };

  (async () => {
    const { db, uid } = await connect();
    if (stopped) return;
    let offset = 0;
    const stops: Unsubscribe[] = [onValue(ref(db, '.info/serverTimeOffset'), s => { offset = s.val() ?? 0; })];
    const now = () => Date.now() + offset;
    const queue = ref(db, 'queue');
    let key = resume ?? (word === null ? `r-${crypto.randomUUID()}` : wordToRoom(word));
    let stopGuest: Unsubscribe = () => {};
    let timer: ReturnType<typeof setTimeout> | undefined;
    let waitingAsHost = false;

    const leaveQueue = () => runTransaction(queue, q => (q?.uid === uid ? null : undefined), { applyLocally: false }).catch(() => {});
    const dropRoom = () => {
      if (!waitingAsHost) return;
      waitingAsHost = false;
      const room = ref(db, `rooms/${key}`);
      onDisconnect(room).cancel().catch(() => {});
      remove(room).catch(() => {});
    };
    const stopListening = () => {
      clearTimeout(timer);
      stopGuest();
      stops.forEach(stop => stop());
    };
    cleanUp = () => {
      stopListening();
      if (word === null && !resume) void leaveQueue();
      dropRoom();
    };

    const found = (isHost: boolean, foe: string) => {
      if (stopped) return;
      stopped = true;
      stopListening();
      if (word === null && !resume) void leaveQueue();
      const room = ref(db, `rooms/${key}`);
      if (isHost) onDisconnect(room).cancel().catch(() => {});
      saveRoom(key);
      const match = new OnlineMatch(db, room, uid, isHost);
      onMatch(match);
      match.begin(foe);
    };

    /** true once this player is in the room, playing or waiting for a guest */
    const join = async (mustExist: boolean): Promise<boolean> => {
      const seat = await enter(db, uid, key, now, mustExist, resume !== null);
      if (!seat) return false;
      if (stopped) {
        remove(ref(db, `rooms/${key}`)).catch(() => {});
        return true;
      }
      if (!seat.isHost) {
        found(false, (await get(ref(db, `rooms/${key}/host`))).val());
        return true;
      }
      waitingAsHost = true;
      // An abandoned waiting room must not trap the next player
      await onDisconnect(ref(db, `rooms/${key}`)).remove();
      stopGuest();
      stopGuest = onValue(ref(db, `rooms/${key}/guest`), s => {
        if (s.val()) found(true, s.val());
      }, fail);
      return true;
    };

    // The waiting room is gone after a lost connection (say, a switch to another app): enter again
    let wasConnected = false;
    stops.push(onValue(ref(db, '.info/connected'), s => {
      if (s.val() && wasConnected && !stopped) join(false).catch(fail);
      wasConnected ||= s.val();
    }));

    if (resume) {
      saveRoom(null);
      if (!(await join(true))) throw new MatchGoneError();
      return;
    }
    if (word !== null) {
      await join(false);
      return;
    }

    const step = async () => {
      if (stopped) return;
      let taken: string | null = null;
      await runTransaction(queue, q => {
        const someone = q && q.uid !== uid && q.at > now() - WAITING_FRESH_MS;
        taken = someone ? q.room : null;
        return someone ? null : { uid, room: key, at: serverTimestamp() };
      }, { applyLocally: false });
      if (stopped) return;
      if (taken) {
        const own = key;
        stopGuest();
        dropRoom();
        key = taken;
        const joined = await join(true).catch(() => false);
        if (stopped) return;
        if (!joined) {
          key = own;
          await join(false);
          timer = setTimeout(() => step().catch(fail), 300);
        }
        return;
      }
      timer = setTimeout(() => step().catch(fail), QUEUE_STEP_MS);
    };
    await join(false);
    await step();
  })().catch(fail);

  return {
    cancel: () => {
      if (stopped) return;
      stopped = true;
      cleanUp();
    },
  };
}
