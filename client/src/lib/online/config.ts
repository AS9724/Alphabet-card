import type { FirebaseOptions } from 'firebase/app';

/**
 * Firebase project used for online matches. These values are public by design:
 * what a visitor may read or write is decided by firebase/database.rules.json.
 */
const project: FirebaseOptions = {
  apiKey: 'AIzaSyDMuJIRc9_OHWANMVFgXqSt07WrjwRP3QY',
  authDomain: 'tamagoma-a8986.firebaseapp.com',
  projectId: 'tamagoma-a8986',
  appId: '1:243687716769:web:263b8346912c21c7defde0',
  databaseURL: 'https://tamagoma-a8986-default-rtdb.asia-southeast1.firebasedatabase.app',
};

/** The online button stays hidden until the project's login, database and rules are set up */
const projectReady = false;

/** VITE_FIREBASE_EMULATOR=1 plays against the local emulator instead */
export const useEmulator = import.meta.env.VITE_FIREBASE_EMULATOR === '1';

export const firebaseConfig: FirebaseOptions | null = useEmulator
  ? { apiKey: 'demo', projectId: 'demo-cards', databaseURL: 'http://127.0.0.1:9000/?ns=demo-cards-default-rtdb' }
  : projectReady ? project : null;

export const onlineAvailable = firebaseConfig !== null;
