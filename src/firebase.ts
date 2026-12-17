import {Capacitor} from '@capacitor/core';
import {SocialLogin} from '@capgo/capacitor-social-login';
import {initializeApp} from 'firebase/app';
import {
  GoogleAuthProvider,
  getAuth,
  reauthenticateWithPopup,
  signInWithCredential,
  signInWithPopup,
  type UserCredential,
} from 'firebase/auth';
import {
  doc,
  getDocFromServer,
  getFirestore,
  initializeFirestore,
  memoryLocalCache,
  persistentLocalCache,
  persistentMultipleTabManager,
  type Firestore,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

const app = initializeApp(firebaseConfig);

function isEmbeddedIframe(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function createFirestoreInstance(): Firestore {
  const preferMemoryInIframe = isEmbeddedIframe();
  try {
    return initializeFirestore(
      app,
      {
        experimentalAutoDetectLongPolling: true,
        localCache: preferMemoryInIframe
          ? memoryLocalCache()
          : persistentLocalCache({
              tabManager: persistentMultipleTabManager(),
            }),
      },
      firebaseConfig.firestoreDatabaseId
    );
  } catch {
    try {
      return initializeFirestore(
        app,
        {
          experimentalAutoDetectLongPolling: true,
          localCache: memoryLocalCache(),
        },
        firebaseConfig.firestoreDatabaseId
      );
    } catch {
      return getFirestore(app, firebaseConfig.firestoreDatabaseId);
    }
  }
}

export const db = createFirestoreInstance();
export const auth = getAuth(app);
auth.languageCode = 'id';

export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({prompt: 'select_account'});

export const WORKSPACE_SCOPES = [
  'https://www.googleapis.com/auth/drive.file',
] as const;

export const DRIVE_SCOPES = WORKSPACE_SCOPES;

export const driveGoogleProvider = new GoogleAuthProvider();
for (const scope of WORKSPACE_SCOPES) {
  driveGoogleProvider.addScope(scope);
}
driveGoogleProvider.setCustomParameters({prompt: 'consent select_account'});

export const BOOTSTRAPPED_ADMIN_EMAIL = 'kadwirabuana@gmail.com';
export const FIREBASE_WEB_CLIENT_ID = firebaseConfig.oAuthClientId;

// Strictly in-memory OAuth access token (never stored in localStorage/sessionStorage).
let cachedDriveAccessToken: string | null = null;
const driveTokenListeners = new Set<(token: string | null) => void>();

export function getDriveAccessToken(): string | null {
  return cachedDriveAccessToken;
}

export function setDriveAccessToken(token: string | null): void {
  const normalized = token && token.trim() ? token.trim() : null;
  cachedDriveAccessToken = normalized;
  driveTokenListeners.forEach((listener) => {
    try {
      listener(normalized);
    } catch {
      // Ignore subscriber errors
    }
  });
}

export function clearDriveAccessToken(): void {
  setDriveAccessToken(null);
}

export function subscribeDriveAccessToken(
  listener: (token: string | null) => void
): () => void {
  driveTokenListeners.add(listener);
  listener(cachedDriveAccessToken);
  return () => {
    driveTokenListeners.delete(listener);
  };
}

export function captureDriveTokenFromUserCredential(
  result: UserCredential | null | undefined
): string | null {
  if (!result) return null;
  const credential = GoogleAuthProvider.credentialFromResult(result);
  const token = credential?.accessToken || null;
  if (token) {
    setDriveAccessToken(token);
  }
  return token;
}

let nativeSocialLoginInitialized = false;

async function ensureNativeSocialLoginInitialized(): Promise<void> {
  if (nativeSocialLoginInitialized) return;
  await SocialLogin.initialize({
    google: {
      webClientId: FIREBASE_WEB_CLIENT_ID,
      mode: 'online',
    },
  });
  nativeSocialLoginInitialized = true;
}

export async function signInWithGoogleNative(): Promise<UserCredential> {
  await ensureNativeSocialLoginInitialized();
  const res = await SocialLogin.login({
    provider: 'google',
    options: {
      scopes: ['email', 'profile'],
    },
  });
  if (res.result.responseType !== 'online' || !res.result.idToken) {
    throw new Error('Token identitas Google Android tidak diterima. Pastikan akun Google aktif di perangkat.');
  }
  const credential = GoogleAuthProvider.credential(res.result.idToken);
  const userCred = await signInWithCredential(auth, credential);
  if (res.result.accessToken?.token) {
    setDriveAccessToken(res.result.accessToken.token);
  }
  return userCred;
}

export async function signOutGoogleNative(): Promise<void> {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ensureNativeSocialLoginInitialized();
    await SocialLogin.logout({provider: 'google'});
  } catch {
    // Ignore native logout errors
  }
}

export async function connectGoogleDriveAccount(): Promise<string> {
  if (Capacitor.isNativePlatform()) {
    await ensureNativeSocialLoginInitialized();
    const res = await SocialLogin.login({
      provider: 'google',
      options: {
        scopes: ['email', 'profile', ...DRIVE_SCOPES],
        forceRefreshToken: true,
      },
    });
    if (res.result.responseType === 'online' && res.result.accessToken?.token) {
      setDriveAccessToken(res.result.accessToken.token);
      return res.result.accessToken.token;
    }
    throw new Error(
      'Token akses Google Drive Android tidak diterima. Pastikan izin Google Drive disetujui.'
    );
  }

  const provider = new GoogleAuthProvider();
  for (const scope of DRIVE_SCOPES) {
    provider.addScope(scope);
  }
  const customParams: Record<string, string> = {
    prompt: 'consent',
    include_granted_scopes: 'true',
  };
  if (auth.currentUser?.email) {
    customParams.login_hint = auth.currentUser.email;
  }
  provider.setCustomParameters(customParams);

  const result = auth.currentUser
    ? await reauthenticateWithPopup(auth.currentUser, provider)
    : await signInWithPopup(auth, provider);

  const token = captureDriveTokenFromUserCredential(result);
  if (!token) {
    throw new Error(
      'Token akses Google Drive tidak diterima. Pastikan Anda menyetujui akses Google Drive saat popup muncul.'
    );
  }
  return token;
}

export interface AuthEnvironmentInfo {
  isInIframe: boolean;
  isStandalone: boolean;
  origin: string;
  hostname: string;
}

export function getAuthEnvironmentInfo(): AuthEnvironmentInfo {
  if (typeof window === 'undefined') {
    return {
      isInIframe: false,
      isStandalone: false,
      origin: '',
      hostname: '',
    };
  }

  let isInIframe = false;
  try {
    isInIframe = window.self !== window.top;
  } catch {
    isInIframe = true;
  }

  const win = window as unknown as {
    navigator: Navigator & {standalone?: boolean};
  };
  const isStandalone =
    window.matchMedia('(display-mode: standalone)').matches || win.navigator.standalone === true;

  return {
    isInIframe,
    isStandalone,
    origin: window.location.origin,
    hostname: window.location.hostname,
  };
}

export interface FormattedAuthError {
  code: string;
  message: string;
  domainToAuthorize?: string;
  canTryRedirect: boolean;
}

export function formatFirebaseAuthError(error: unknown): FormattedAuthError {
  const errObj = error as {code?: string; message?: string} | null;
  const code = errObj?.code || '';
  const rawMessage = error instanceof Error ? error.message : String(error || '');
  const env = getAuthEnvironmentInfo();

  if (code === 'auth/unauthorized-domain' || rawMessage.includes('unauthorized-domain')) {
    return {
      code: code || 'auth/unauthorized-domain',
      message: `Domain "${env.hostname || env.origin}" belum terdaftar pada Authorized Domains Firebase Authentication (project ${firebaseConfig.projectId}).`,
      domainToAuthorize: env.hostname || env.origin,
      canTryRedirect: false,
    };
  }

  if (code === 'auth/popup-blocked') {
    return {
      code,
      message:
        'Jendela popup login Google diblokir oleh peramban. Izinkan popup atau gunakan tombol "Masuk Mode Redirect".',
      canTryRedirect: !env.isInIframe,
    };
  }

  if (code === 'auth/popup-closed-by-user' || code === 'auth/cancelled-popup-request') {
    return {
      code,
      message:
        'Jendela login Google tertutup sebelum selesai. Silakan ulangi login.',
      canTryRedirect: !env.isInIframe,
    };
  }

  if (code === 'auth/operation-not-supported-in-this-environment') {
    return {
      code,
      message:
        'Peramban ini tidak mendukung login popup. Coba gunakan "Masuk Mode Redirect" atau buka langsung di browser.',
      canTryRedirect: !env.isInIframe,
    };
  }

  if (code === 'auth/network-request-failed') {
    return {
      code,
      message:
        'Koneksi internet terputus saat menghubungi server Firebase Auth. Periksa jaringan lalu coba lagi.',
      canTryRedirect: false,
    };
  }

  return {
    code: code || 'auth/error',
    message: rawMessage || 'Gagal masuk dengan akun Google. Silakan coba lagi.',
    canTryRedirect: !env.isInIframe,
  };
}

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

export function isFirestoreOfflineError(error: unknown): boolean {
  const errObj = error as {code?: string; message?: string} | null;
  const code = String(errObj?.code || '').toLowerCase();
  const msg = (
    error instanceof Error ? error.message : String(errObj?.message || error || '')
  ).toLowerCase();
  return (
    code === 'unavailable' ||
    code === 'firestore/unavailable' ||
    msg.includes('client is offline') ||
    msg.includes('could not reach cloud firestore backend') ||
    msg.includes('failed to get document because the client is offline')
  );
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
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return;
  }
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      console.warn(
        'Firestore sedang offline atau menunggu koneksi jaringan. Aplikasi tetap berjalan dan akan menyinkronkan ulang otomatis.'
      );
    }
  }
}

void testConnection();
