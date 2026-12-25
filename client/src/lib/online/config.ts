import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase project used for online matches. These values are public by design:
 * what a visitor may read or write is decided by firebase/database.rules.json.
 * While this is null, the online button stays hidden.
 */
const project: FirebaseOptions | null = null;

/** VITE_FIREBASE_EMULATOR=1 plays against the local emulator instead */
export const useEmulator = import.meta.env.VITE_FIREBASE_EMULATOR === '1';

export const firebaseConfig: FirebaseOptions | null = useEmulator
  ? { apiKey: 'demo', projectId: 'demo-cards', databaseURL: 'http://127.0.0.1:9000/?ns=demo-cards-default-rtdb' }
  : project;

export const onlineAvailable = firebaseConfig !== null;
