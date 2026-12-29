/**
 * 跨遊戲 Google 登入層（僅使用 Firebase Auth 取得 UID 與身分；雲端存檔與排行榜使用既有 Vercel 後端資料庫）。
 * Cross-game Google Sign-In layer (Firebase Auth ONLY for UID/identity; cloud saves & leaderboards use the existing Vercel backend DB).
 */

import { getApps, initializeApp, type FirebaseApp } from 'firebase/app';
import {
  deleteUser as fbDeleteUser,
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  updateProfile,
  type Auth,
  type User,
} from 'firebase/auth';
import type { GameId } from './gameCatalog';

export interface AuthUser {
  readonly uid: string;
  readonly displayName: string;
  readonly email: string | null;
  readonly photoURL: string | null;
}

export type AuthStatus = 'unconfigured' | 'signed_out' | 'signing_in' | 'signed_in';

export interface AuthState {
  readonly status: AuthStatus;
  readonly user: AuthUser | null;
  readonly error: string | null;
}

export interface FirebaseEnvConfig {
  readonly apiKey: string;
  readonly authDomain: string;
  readonly projectId: string;
  readonly storageBucket?: string;
  readonly messagingSenderId?: string;
  readonly appId: string;
}

const AUTH_CACHE_KEY = 'endchi.auth.user.v1';

function readFirebaseConfig(): FirebaseEnvConfig | null {
  const env = import.meta.env as Record<string, string | undefined>;
  const apiKey = env['VITE_FIREBASE_API_KEY']?.trim() ?? '';
  const authDomain = env['VITE_FIREBASE_AUTH_DOMAIN']?.trim() ?? '';
  const projectId = env['VITE_FIREBASE_PROJECT_ID']?.trim() ?? '';
  const appId = env['VITE_FIREBASE_APP_ID']?.trim() ?? '';
  if (apiKey === '' || authDomain === '' || projectId === '' || appId === '') {
    return null;
  }

  return {
    apiKey,
    authDomain,
    projectId,
    storageBucket: env['VITE_FIREBASE_STORAGE_BUCKET']?.trim() || undefined,
    messagingSenderId: env['VITE_FIREBASE_MESSAGING_SENDER_ID']?.trim() || undefined,
    appId,
  };
}

function loadCachedUser(): AuthUser | null {
  try {
    const raw = window.localStorage.getItem(AUTH_CACHE_KEY);
    if (raw === null) return null;
    const parsed = JSON.parse(raw) as Partial<AuthUser>;
    if (typeof parsed.uid !== 'string' || typeof parsed.displayName !== 'string') return null;

    return {
      uid: parsed.uid,
      displayName: parsed.displayName,
      email: typeof parsed.email === 'string' ? parsed.email : null,
      photoURL: typeof parsed.photoURL === 'string' ? parsed.photoURL : null,
    };
  } catch {
    return null;
  }
}

function saveCachedUser(user: AuthUser | null): void {
  try {
    if (user === null) window.localStorage.removeItem(AUTH_CACHE_KEY);
    else window.localStorage.setItem(AUTH_CACHE_KEY, JSON.stringify(user));
  } catch {
    // Ignore storage errors in private mode.
  }
}

function mapUser(fbUser: User): AuthUser {
  return {
    uid: fbUser.uid,
    displayName: fbUser.displayName ?? fbUser.email ?? '玩家',
    email: fbUser.email,
    photoURL: fbUser.photoURL,
  };
}

const firebaseConfig = readFirebaseConfig();
const cached = typeof window !== 'undefined' ? loadCachedUser() : null;

let state: AuthState =
  firebaseConfig === null
    ? { status: 'unconfigured', user: null, error: null }
    : cached !== null
      ? { status: 'signed_in', user: cached, error: null }
      : { status: 'signed_out', user: null, error: null };

const listeners = new Set<(next: AuthState) => void>();

function emit(next: AuthState): void {
  state = next;
  saveCachedUser(next.user);
  for (const listener of listeners) listener(next);
}

/** 取得目前登入狀態。 / Returns current auth state. */
export function getAuthState(): AuthState {
  return state;
}

/** 取得目前用於排行榜與後端存檔的 Google UID（未登入時回 null）。 / Current Google UID or null. */
export function getAuthUid(): string | null {
  return state.user?.uid ?? null;
}

/** 訂閱登入狀態變化。 / Subscribes to auth state changes. */
export function subscribeAuth(listener: (next: AuthState) => void): () => void {
  listeners.add(listener);

  return (): void => {
    listeners.delete(listener);
  };
}

/** 目前是否已設定 Firebase 環境變數。 / Whether Firebase env vars are configured. */
export function isFirebaseConfigured(): boolean {
  return firebaseConfig !== null;
}

let sdkApp: FirebaseApp | null = null;
let sdkAuth: Auth | null = null;
let authListenerAttached = false;

function ensureFirebaseAuth(): Auth | null {
  if (firebaseConfig === null) return null;
  if (sdkAuth !== null) return sdkAuth;
  const existing = getApps();
  sdkApp = existing.length > 0 ? existing[0] ?? initializeApp(firebaseConfig) : initializeApp(firebaseConfig);
  sdkAuth = getAuth(sdkApp);

  if (!authListenerAttached) {
    authListenerAttached = true;
    onAuthStateChanged(sdkAuth, (fbUser) => {
      if (fbUser === null) {
        emit({ status: 'signed_out', user: null, error: null });
      } else {
        emit({ status: 'signed_in', user: mapUser(fbUser), error: null });
      }
    });
  }

  return sdkAuth;
}

/** 取得 Firebase ID Token（供既有後端 API 驗證身分）。 / Returns current Firebase ID token for backend verification. */
export async function getAuthIdToken(): Promise<string | null> {
  const user = sdkAuth?.currentUser;
  if (user === null || user === undefined) return null;
  try {
    return await user.getIdToken();
  } catch {
    return null;
  }
}

/** 啟動 Google 登入（彈出視窗）。 / Starts Google Sign-In via popup. */
export async function signInWithGoogle(): Promise<AuthUser | null> {
  const auth = ensureFirebaseAuth();
  if (auth === null) {
    emit({
      status: 'unconfigured',
      user: null,
      error: '尚未設定 VITE_FIREBASE_* 環境變數，請參考 .env.example。',
    });

    return null;
  }
  emit({ ...state, status: 'signing_in', error: null });

  try {
    const provider = new GoogleAuthProvider();
    provider.setCustomParameters({ prompt: 'select_account' });
    const cred = await signInWithPopup(auth, provider);
    const user = mapUser(cred.user);
    emit({ status: 'signed_in', user, error: null });

    return user;
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Google 登入失敗。';
    emit({ status: 'signed_out', user: null, error: message });

    return null;
  }
}

/** 登出 Google 帳號。 / Signs out the current Google user. */
export async function signOutUser(): Promise<void> {
  if (sdkAuth !== null) {
    await signOut(sdkAuth);
  }
  emit({
    status: firebaseConfig === null ? 'unconfigured' : 'signed_out',
    user: null,
    error: null,
  });
}

function nicknameUnits(text: string): number {
  let units = 0;
  for (const ch of text) {
    units += ch.charCodeAt(0) > 0x7f ? 2 : 1;
  }

  return units;
}

/** 更改帳戶暱稱（最長 32 字元／16 中文字，套用至 Firebase 個人檔案、本機與後端該帳戶所有記錄）。 / Updates account nickname across profile & backend. */
export async function updateUserNickname(rawName: string): Promise<{ ok: boolean; error?: string }> {
  const user = state.user;
  if (user === null) return { ok: false, error: '尚未登入 Google 帳號。' };
  const name = rawName.trim();
  if (name === '') return { ok: false, error: '暱稱不可為空白。' };
  if (nicknameUnits(name) > 32) return { ok: false, error: '暱稱最長 32 個字元（或 16 個中文字）。' };

  try {
    if (sdkAuth?.currentUser !== null && sdkAuth?.currentUser !== undefined) {
      await updateProfile(sdkAuth.currentUser, { displayName: name });
    }
  } catch {
    // Keep updating local/backend even if provider profile update is unavailable.
  }

  emit({ status: 'signed_in', user: { ...user, displayName: name }, error: null });

  try {
    const token = await getAuthIdToken();
    await fetch(`${apiBase()}/api/account`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-Id': user.uid,
        ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ uid: user.uid, displayName: name }),
    });
  } catch {
    // Backend endpoint optional until deployed.
  }

  return { ok: true };
}

/** 刪除帳戶（清除後端資料、本機快取並刪除／登出 Firebase 帳號）。 / Deletes the account & local cached data. */
export async function deleteUserAccount(): Promise<{ ok: boolean; error?: string }> {
  const user = state.user;
  if (user === null) return { ok: false, error: '尚未登入 Google 帳號。' };

  try {
    const token = await getAuthIdToken();
    await fetch(`${apiBase()}/api/account?uid=${encodeURIComponent(user.uid)}`, {
      method: 'DELETE',
      headers: {
        'X-Player-Id': user.uid,
        ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
      },
    });
  } catch {
    // Ignore offline/missing backend route.
  }

  try {
    if (sdkAuth?.currentUser !== null && sdkAuth?.currentUser !== undefined) {
      await fbDeleteUser(sdkAuth.currentUser);
    }
  } catch {
    if (sdkAuth !== null) await signOut(sdkAuth);
  }

  // 清除所有本機遊戲存檔與快取（Merge / Citybloxx / Idle Endchi / Auth）
  try {
    window.localStorage.clear();
  } catch {
    // Ignore storage errors in private mode.
  }

  emit({
    status: firebaseConfig === null ? 'unconfigured' : 'signed_out',
    user: null,
    error: null,
  });

  return { ok: true };
}

function apiBase(): string {
  const env = import.meta.env as Record<string, string | undefined>;

  return (env['VITE_API_BASE_URL'] ?? '').replace(/\/+$/, '');
}

/**
 * 將單一遊戲進度保存至既有 Vercel 後端 API（使用 Google UID 與 ID Token 驗證）。
 * Saves one game's progress to the existing Vercel backend API using the Google UID & ID token.
 */
export async function saveCloudProgress(gameId: GameId, payload: unknown): Promise<boolean> {
  const user = state.user;
  if (user === null) return false;
  try {
    const token = await getAuthIdToken();
    const res = await fetch(`${apiBase()}/api/save?game=${encodeURIComponent(gameId)}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Player-Id': user.uid,
        ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: JSON.stringify({ uid: user.uid, data: payload, updatedAt: Date.now() }),
    });

    return res.ok;
  } catch {
    return false;
  }
}

/**
 * 從既有 Vercel 後端 API 讀取單一遊戲進度。
 * Loads one game's saved progress from the existing Vercel backend API.
 */
export async function loadCloudProgress<T>(gameId: GameId): Promise<T | null> {
  const user = state.user;
  if (user === null) return null;
  try {
    const token = await getAuthIdToken();
    const res = await fetch(
      `${apiBase()}/api/save?game=${encodeURIComponent(gameId)}&uid=${encodeURIComponent(user.uid)}`,
      {
        headers: {
          'X-Player-Id': user.uid,
          ...(token !== null ? { Authorization: `Bearer ${token}` } : {}),
        },
      },
    );
    if (!res.ok) return null;
    const json = (await res.json()) as { data?: T };

    return json.data ?? null;
  } catch {
    return null;
  }
}

/** 啟動時背景同步登入狀態（不阻塞首屏）。 / Softly initializes auth listener without blocking first paint. */
export function initAuthListener(): void {
  if (firebaseConfig === null) return;
  ensureFirebaseAuth();
}
