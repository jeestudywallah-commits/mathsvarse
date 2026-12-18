import { initializeApp } from 'firebase/app';
import {
  createUserWithEmailAndPassword,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { CarDesign, RaceResultSummary } from '../math/carPhysics';
import { SavedBlueprint } from '../math/storage';

const app = initializeApp(firebaseConfig);
const firestoreDatabaseId = (firebaseConfig as { firestoreDatabaseId?: string }).firestoreDatabaseId;
export const db = firestoreDatabaseId ? getFirestore(app, firestoreDatabaseId) : getFirestore(app);
export const auth = getAuth(app);

export const GMAIL_SCOPES = [
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
];

const googleProvider = new GoogleAuthProvider();
GMAIL_SCOPES.forEach((scope) => googleProvider.addScope(scope));

let isSigningIn = false;
let cachedAccessToken: string | null = null;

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

export async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

void testConnection();

export function initAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, (user: User | null) => {
    if (user) {
      if (cachedAccessToken) {
        onAuthSuccess?.(user, cachedAccessToken);
      } else if (!isSigningIn) {
        cachedAccessToken = null;
        onAuthFailure?.();
      }
    } else {
      cachedAccessToken = null;
      onAuthFailure?.();
    }
  });
}

export async function signInWithGoogle(): Promise<{ user: User; accessToken: string | null }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, googleProvider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    cachedAccessToken = credential?.accessToken ?? null;
    return { user: result.user, accessToken: cachedAccessToken };
  } finally {
    isSigningIn = false;
  }
}

export async function signInWithEmail(email: string, pass: string): Promise<User> {
  const result = await signInWithEmailAndPassword(auth, email, pass);
  return result.user;
}

export async function signUpWithEmail(email: string, pass: string): Promise<User> {
  const result = await createUserWithEmailAndPassword(auth, email, pass);
  return result.user;
}

export function getAccessToken(): string | null {
  return cachedAccessToken;
}

export function clearAccessToken(): void {
  cachedAccessToken = null;
}

export async function signOutUser() {
  await signOut(auth);
  cachedAccessToken = null;
}

const sanitizeId = (raw: string) => raw.replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 120) || 'item_1';

export async function syncUserProfileToCloud(
  displayName: string,
  activeDesignName: string,
  totalXp: number
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const path = `users/${uid}`;
  try {
    await setDoc(
      doc(db, 'users', uid),
      {
        ownerId: uid,
        displayName: displayName.slice(0, 80) || 'MathVerse Driver',
        activeDesignName: activeDesignName.slice(0, 64) || '720S GT3X',
        totalXp: Math.max(0, Math.min(10000000, Math.round(totalXp))),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBlueprintToCloud(bp: SavedBlueprint): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const id = sanitizeId(bp.id);
  const path = `users/${uid}/blueprints/${id}`;
  try {
    const d: CarDesign = bp.design;
    await setDoc(doc(db, 'users', uid, 'blueprints', id), {
      ownerId: uid,
      label: bp.label.slice(0, 80) || 'Custom GT3X',
      paintHex: /^#[0-9a-fA-F]{6}$/.test(d.paintHex) ? d.paintHex : '#8b131a',
      wheelRadius: d.wheelRadius,
      bodyLength: d.bodyLength,
      bodyWidth: d.bodyWidth,
      bodyHeight: d.bodyHeight,
      weightReduction: d.weightReduction,
      enginePower: d.enginePower,
      gearRatio: d.gearRatio,
      spoilerAngle: d.spoilerAngle,
      fuelTank: d.fuelTank,
      aeroDragCd: d.aeroDragCd,
      tireGrip: d.tireGrip,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function deleteBlueprintFromCloud(id: string): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const safeId = sanitizeId(id);
  const path = `users/${uid}/blueprints/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'blueprints', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveRaceResultToCloud(
  summary: RaceResultSummary,
  trackId = 'gp'
): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  const raceId = sanitizeId(`race_${Date.now()}`);
  const path = `users/${uid}/races/${raceId}`;
  try {
    await setDoc(doc(db, 'users', uid, 'races', raceId), {
      ownerId: uid,
      playerName: (summary.playerName || 'Driver').slice(0, 80),
      won: Boolean(summary.won),
      playerTimeS: Math.max(1, Math.min(3600, summary.playerTimeS)),
      rivalTimeS: Math.max(1, Math.min(3600, summary.rivalTimeS)),
      playerTopSpeedKmh: Math.max(0, Math.min(800, Math.round(summary.playerTopSpeedKmh))),
      trackId: (trackId || 'gp').slice(0, 24),
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function loadCloudBlueprints(): Promise<SavedBlueprint[]> {
  const uid = auth.currentUser?.uid;
  if (!uid) return [];
  const path = `users/${uid}/blueprints`;
  try {
    const q = query(collection(db, path), where('ownerId', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((docSnap) => {
      const data = docSnap.data();
      return {
        id: docSnap.id,
        label: String(data.label ?? 'Saved Build'),
        savedAt: Date.now(),
        design: {
          name: String(data.label ?? 'Saved Build'),
          paintHex: String(data.paintHex ?? '#8b131a'),
          wheelRadius: Number(data.wheelRadius ?? 0.33),
          bodyLength: Number(data.bodyLength ?? 4.54),
          bodyWidth: Number(data.bodyWidth ?? 2.02),
          bodyHeight: Number(data.bodyHeight ?? 1.1),
          weightReduction: Number(data.weightReduction ?? 210),
          enginePower: Number(data.enginePower ?? 560),
          gearRatio: Number(data.gearRatio ?? 3.75),
          spoilerAngle: Number(data.spoilerAngle ?? 22),
          fuelTank: Number(data.fuelTank ?? 38),
          aeroDragCd: Number(data.aeroDragCd ?? 0.27),
          tireGrip: Number(data.tireGrip ?? 1.42),
        },
      };
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}
