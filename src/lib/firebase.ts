import { initializeApp, getApps } from 'firebase/app';
import { getAuth, GoogleAuthProvider, signInWithPopup, signOut, onAuthStateChanged, User } from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json' with { type: 'json' };

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

let inMemoryIdToken: string | null = null;
let isRegistrationInFlight = false;

export const setRegistrationInFlight = (val: boolean) => {
  isRegistrationInFlight = val;
};

export const getRegistrationInFlight = (): boolean => isRegistrationInFlight;

export const getStoredToken = (): string | null => inMemoryIdToken;

export const setStoredToken = (token: string | null) => {
  inMemoryIdToken = token;
};

export const refreshCurrentIdToken = async (forceRefresh = false): Promise<string | null> => {
  const user = auth.currentUser;
  if (!user) {
    inMemoryIdToken = null;
    return null;
  }
  const token = await user.getIdToken(forceRefresh);
  inMemoryIdToken = token;
  return token;
};

export const signInWithGoogle = async () => {
  const credential = await signInWithPopup(auth, googleAuthProvider);
  const token = await credential.user.getIdToken();
  inMemoryIdToken = token;
  return { user: credential.user, token };
};

export const signOutFirebase = async () => {
  inMemoryIdToken = null;
  await signOut(auth);
};

export const subscribeFirebaseAuth = (callback: (user: User | null) => void) => {
  return onAuthStateChanged(auth, async (user) => {
    if (user) {
      try {
        inMemoryIdToken = await user.getIdToken();
      } catch {
        inMemoryIdToken = null;
      }
    } else {
      inMemoryIdToken = null;
    }
    callback(user);
  });
};
