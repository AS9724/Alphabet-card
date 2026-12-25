/**
 * Wins in random matches: ranking/<uid> = { name, wins, at }.
 * Uses a login of its own that this browser keeps (matches use one per tab), and
 * only stays connected while reading or writing: connections are limited.
 */
import { initializeApp } from 'firebase/app';
import { browserLocalPersistence, connectAuthEmulator, initializeAuth, signInAnonymously } from 'firebase/auth';
import {
  connectDatabaseEmulator, Database, get, getDatabase, goOffline, goOnline, limitToLast, orderByChild, query, ref,
  runTransaction, serverTimestamp,
} from 'firebase/database';
import { firebaseConfig, useEmulator } from './config';
import { loadName, shownName } from './names';
import { nameFor } from './view';

export interface RankingRow {
  id: string;
  rank: number;
  name: string;
  wins: number;
  mine: boolean;
}

let login: Promise<{ db: Database; uid: string }> | null = null;
let active = 0;

async function connected<T>(work: (db: Database, uid: string) => Promise<T>): Promise<T> {
  login ??= (async () => {
    const app = initializeApp(firebaseConfig!, 'ranking');
    const auth = initializeAuth(app, { persistence: browserLocalPersistence });
    const db = getDatabase(app);
    if (useEmulator) {
      connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
      connectDatabaseEmulator(db, '127.0.0.1', 9000);
    }
    await auth.authStateReady();
    return { db, uid: (auth.currentUser ?? (await signInAnonymously(auth)).user).uid };
  })();
  const { db, uid } = await login.catch(error => {
    login = null;
    throw error;
  });
  active++;
  goOnline(db);
  try {
    return await work(db, uid);
  } finally {
    if (--active === 0) goOffline(db);
  }
}

/** Adds a win and returns the new total */
export function recordWin(): Promise<number> {
  return connected(async (db, uid) => {
    const name = loadName() || nameFor(uid);
    const result = await runTransaction(ref(db, `ranking/${uid}`), row =>
      ({ name, wins: (row?.wins ?? 0) + 1, at: serverTimestamp() }), { applyLocally: false });
    return result.snapshot.val().wins;
  });
}

export function loadRanking(): Promise<RankingRow[]> {
  return connected(async (db, uid) => {
    // A changed name shows up in the ranking right away
    const name = loadName();
    if (name) {
      await runTransaction(ref(db, `ranking/${uid}`), row =>
        (row && row.name !== name ? { ...row, name } : row === null ? null : undefined), { applyLocally: false }).catch(() => {});
    }
    const snapshot = await get(query(ref(db, 'ranking'), orderByChild('wins'), limitToLast(50)));
    const rows: RankingRow[] = [];
    snapshot.forEach(child => {
      const { name: raw, wins } = child.val();
      rows.push({ id: child.key, rank: 0, name: shownName(raw) ?? nameFor(child.key), wins, mine: child.key === uid });
    });
    rows.reverse();
    rows.forEach((row, i) => {
      row.rank = i > 0 && rows[i - 1].wins === row.wins ? rows[i - 1].rank : i + 1;
    });
    return rows;
  });
}
