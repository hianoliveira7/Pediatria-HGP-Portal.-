import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
  onAuthStateChanged,
  User,
} from 'firebase/auth';
import {
  getFirestore,
  doc,
  getDoc,
  getDocFromServer,
  setDoc,
  updateDoc,
  serverTimestamp,
  Timestamp,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';

const INITIAL_ADMIN_EMAIL = 'hianoliveiraft@gmail.com';

const app = getApps().length ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

export function convertFirestoreTimestamps(value: any): any {
  if (value === null || value === undefined) return value;
  if (value instanceof Timestamp || (typeof value === 'object' && typeof value.toDate === 'function')) {
    return value.toDate().toISOString();
  }
  if (Array.isArray(value)) {
    return value.map((item) => convertFirestoreTimestamps(item));
  }
  if (typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = convertFirestoreTimestamps(v);
    }
    return out;
  }
  return value;
}

let inMemoryIdToken: string | null = null;
let isRegistrationInFlight = false;
let cachedCurrentProfile: any = null;

export const getCachedCurrentProfile = () => cachedCurrentProfile;
export const setCachedCurrentProfile = (profile: any) => {
  cachedCurrentProfile = profile;
};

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

export async function markPresenceOffline(useKeepalive = false) {
  const user = auth.currentUser;
  if (!user) return;
  const uid = user.uid;

  if (useKeepalive) {
    const token = inMemoryIdToken;
    if (token && typeof fetch === 'function') {
      try {
        const url = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseConfig.projectId)}/databases/${encodeURIComponent(firebaseConfig.firestoreDatabaseId)}/documents/team_directory/${encodeURIComponent(uid)}?updateMask.fieldPaths=last_seen_at`;
        void fetch(url, {
          method: 'PATCH',
          keepalive: true,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            fields: {
              last_seen_at: { nullValue: null },
            },
          }),
        }).catch(() => {});
      } catch {
        // Best effort on page unload
      }
    }
    void updateDoc(doc(db, 'team_directory', uid), {
      last_seen_at: null,
      updated_at: serverTimestamp(),
    }).catch(() => {});
    return;
  }

  try {
    await updateDoc(doc(db, 'team_directory', uid), {
      last_seen_at: null,
      updated_at: serverTimestamp(),
    });
  } catch {
    // Do not block sign-out if doc doesn't exist or network is offline
  }
}

export const signOutFirebase = async () => {
  await markPresenceOffline(false);
  inMemoryIdToken = null;
  cachedCurrentProfile = null;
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
      cachedCurrentProfile = null;
    }
    callback(user);
  });
};

export async function syncTeamDirectoryEntry(profile: Record<string, any>) {
  if (!profile?.id) return;
  const dirPayload: Record<string, any> = {
    id: profile.id,
    full_name: profile.full_name || 'Profissional',
    role: (profile.role || 'user').toLowerCase() === 'admin' ? 'admin' : 'user',
    is_approved: profile.is_approved === true || (profile.role || '').toLowerCase() === 'admin',
    avatar_url: profile.avatar_url ?? null,
    professional_register: profile.professional_register ?? null,
    specialty: profile.specialty ?? null,
    status: profile.status ?? 'Disponível',
    updated_at: serverTimestamp(),
  };

  const path = `team_directory/${profile.id}`;
  try {
    await setDoc(doc(db, 'team_directory', profile.id), dirPayload, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncFirebaseProfileInFirestore(fullName?: string) {
  const user = auth.currentUser;
  if (!user) {
    const err: any = new Error('Usuário não autenticado.');
    err.status = 401;
    throw err;
  }

  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const displayName = (fullName || user.displayName || normalizedEmail.split('@')[0] || 'Profissional').trim();
  const profilePath = `profiles/${user.uid}`;
  const profileRef = doc(db, 'profiles', user.uid);

  let snap;
  try {
    snap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (snap.exists()) {
    const current = convertFirestoreTimestamps(snap.data());
    const shouldUpgradeAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL && current.role !== 'admin';
    const nextRole = shouldUpgradeAdmin ? 'admin' : current.role;
    const nextApproved = shouldUpgradeAdmin ? true : current.is_approved;

    const updateFields: Record<string, any> = {
      last_seen_at: serverTimestamp(),
    };

    if (shouldUpgradeAdmin) {
      updateFields.role = 'admin';
      updateFields.is_approved = true;
    }

    if (!current.avatar_url && user.photoURL) {
      updateFields.avatar_url = user.photoURL;
    }

    try {
      await updateDoc(profileRef, updateFields);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }

    const updatedSnap = await getDoc(profileRef).catch((error) =>
      handleFirestoreError(error, OperationType.GET, profilePath)
    );
    const merged = convertFirestoreTimestamps(updatedSnap.data());
    cachedCurrentProfile = merged;

    if (merged.is_approved === true || merged.role === 'admin') {
      await syncTeamDirectoryEntry(merged).catch(() => {});
    }

    return merged;
  }

  if (normalizedEmail !== INITIAL_ADMIN_EMAIL) {
    const err: any = new Error(
      'Conta não cadastrada. Preencha a aba "Solicitar Cadastro" para enviar sua solicitação ao Administrador.'
    );
    err.code = 'NOT_REGISTERED';
    err.status = 403;
    throw err;
  }

  const adminPayload = {
    id: user.uid,
    uid: user.uid,
    email: normalizedEmail,
    full_name: displayName,
    role: 'admin',
    is_approved: true,
    avatar_url: user.photoURL || null,
    status: 'Disponível',
    status_updated_at: serverTimestamp(),
    last_seen_at: serverTimestamp(),
    created_at: serverTimestamp(),
  };

  try {
    await setDoc(profileRef, adminPayload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, profilePath);
  }

  const createdSnap = await getDoc(profileRef).catch((error) =>
    handleFirestoreError(error, OperationType.GET, profilePath)
  );
  const createdProfile = convertFirestoreTimestamps(createdSnap.data());
  cachedCurrentProfile = createdProfile;
  await syncTeamDirectoryEntry(createdProfile);
  return createdProfile;
}

export async function registerAccessRequestInFirestore(details: {
  full_name: string;
  professional_register: string;
  phone: string;
  specialty: string;
}) {
  const user = auth.currentUser;
  if (!user) {
    const err: any = new Error('Usuário não autenticado.');
    err.status = 401;
    throw err;
  }

  const normalizedEmail = (user.email || '').trim().toLowerCase();
  const cleanName = details.full_name.trim();
  const cleanRegister = details.professional_register.trim();
  const cleanPhone = details.phone.trim();
  const cleanSpecialty = details.specialty.trim();
  const profilePath = `profiles/${user.uid}`;
  const profileRef = doc(db, 'profiles', user.uid);

  let snap;
  try {
    snap = await getDoc(profileRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, profilePath);
  }

  if (snap.exists()) {
    const current = convertFirestoreTimestamps(snap.data());
    const isInitialAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL;
    const alreadyApproved =
      current.is_approved === true || (current.role || '').toLowerCase() === 'admin' || isInitialAdmin;

    if (alreadyApproved) {
      const updates: Record<string, any> = {
        last_seen_at: serverTimestamp(),
      };
      if (isInitialAdmin && (current.role !== 'admin' || !current.is_approved)) {
        updates.role = 'admin';
        updates.is_approved = true;
      }
      try {
        await updateDoc(profileRef, updates);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, profilePath);
      }
      const fresh = convertFirestoreTimestamps(
        (await getDoc(profileRef).catch((e) => handleFirestoreError(e, OperationType.GET, profilePath))).data()
      );
      cachedCurrentProfile = fresh;
      await syncTeamDirectoryEntry(fresh).catch(() => {});
      return { profile: fresh, alreadyApproved: true };
    }

    try {
      await updateDoc(profileRef, {
        email: normalizedEmail || current.email,
        full_name: cleanName,
        professional_register: cleanRegister,
        phone: cleanPhone,
        specialty: cleanSpecialty,
        avatar_url: current.avatar_url || user.photoURL || null,
        last_seen_at: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, profilePath);
    }

    const fresh = convertFirestoreTimestamps(
      (await getDoc(profileRef).catch((e) => handleFirestoreError(e, OperationType.GET, profilePath))).data()
    );
    return { profile: fresh, alreadyApproved: false };
  }

  const isInitialAdmin = normalizedEmail === INITIAL_ADMIN_EMAIL;
  const payload = {
    id: user.uid,
    uid: user.uid,
    email: normalizedEmail,
    full_name: cleanName,
    professional_register: cleanRegister,
    phone: cleanPhone,
    specialty: cleanSpecialty,
    role: isInitialAdmin ? 'admin' : 'user',
    is_approved: isInitialAdmin,
    avatar_url: user.photoURL || null,
    status: 'Disponível',
    status_updated_at: serverTimestamp(),
    last_seen_at: serverTimestamp(),
    created_at: serverTimestamp(),
  };

  try {
    await setDoc(profileRef, payload);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, profilePath);
  }

  const created = convertFirestoreTimestamps(
    (await getDoc(profileRef).catch((e) => handleFirestoreError(e, OperationType.GET, profilePath))).data()
  );
  if (isInitialAdmin) {
    cachedCurrentProfile = created;
    await syncTeamDirectoryEntry(created);
  }
  return { profile: created, alreadyApproved: isInitialAdmin };
}
