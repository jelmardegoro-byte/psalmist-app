import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getFirestore,
  initializeFirestore,
  onSnapshot,
  persistentLocalCache,
  persistentMultipleTabManager,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type { SetList, SharedSetList, Song, User } from '@/models/worship';
import type { ProjectorState } from '@/services/projectorSync';
import { firebaseApp, firebaseAuth, isBootstrapSuperUserEmail } from '@/services/firebaseAuth';

function createFirestoreDb() {
  if (!firebaseApp) return null;
  try {
    return initializeFirestore(firebaseApp, {
      localCache: persistentLocalCache({
        tabManager: persistentMultipleTabManager(),
      }),
    });
  } catch {
    return getFirestore(firebaseApp);
  }
}

const db = createFirestoreDb();

const SONGS_COLLECTION = 'songs';
const SETLISTS_COLLECTION = 'setLists';
const USERS_COLLECTION = 'users';
const PROJECTOR_SESSIONS_COLLECTION = 'projectorSessions';
const SHARED_SETLISTS_COLLECTION = 'sharedSetLists';

export type UserAccessPatch = Partial<
  Pick<
    User,
    'role' | 'status' | 'subscriptionPlan' | 'subscriptionStatus' | 'subscriptionExpiresAt'
  >
>;

function normalizeFirestoreUser(id: string, data: Partial<User>): User {
  const email = data.email ?? '';
  const isBootstrapSu = isBootstrapSuperUserEmail(email);
  return {
    id,
    name: data.name || email || 'Worship Team Member',
    email,
    role: isBootstrapSu ? 'su' : (data.role ?? 'member'),
    status: isBootstrapSu ? 'active' : (data.status ?? 'pending'),
    subscriptionPlan: data.subscriptionPlan ?? (isBootstrapSu ? 'pro' : 'free'),
    subscriptionStatus: data.subscriptionStatus ?? (isBootstrapSu ? 'active' : 'none'),
    ...(data.subscriptionExpiresAt ? { subscriptionExpiresAt: data.subscriptionExpiresAt } : {}),
    ...(data.photoURL ? { photoURL: data.photoURL } : {}),
    ...(data.createdAt ? { createdAt: data.createdAt } : {}),
    ...(data.updatedAt ? { updatedAt: data.updatedAt } : {}),
    ...(data.lastLoginAt ? { lastLoginAt: data.lastLoginAt } : {}),
  };
}

/**
 * Ensures a user profile exists in Firestore and returns the authoritative role/status/subscription.
 */
export async function ensureFirestoreUserProfile(authUser: User): Promise<User> {
  if (!db) return authUser;

  const userRef = doc(db, USERS_COLLECTION, authUser.id);
  const now = new Date().toISOString();
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    const existing = normalizeFirestoreUser(authUser.id, snap.data());
    const merged: User = {
      ...existing,
      name: authUser.name || existing.name,
      email: authUser.email || existing.email,
      ...(authUser.photoURL ? { photoURL: authUser.photoURL } : {}),
      lastLoginAt: now,
      updatedAt: now,
    };
    await setDoc(userRef, merged, { merge: true });
    return merged;
  }

  const created: User = {
    ...authUser,
    createdAt: now,
    updatedAt: now,
    lastLoginAt: now,
  };
  await setDoc(userRef, created);
  return created;
}

export function subscribeToFirestoreUser(
  userId: string,
  onData: (user: User | null) => void,
  onError: (error: Error) => void,
): () => void {
  if (!db) return () => undefined;

  return onSnapshot(
    doc(db, USERS_COLLECTION, userId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(normalizeFirestoreUser(snapshot.id, snapshot.data()));
    },
    (error) => onError(error),
  );
}

export function subscribeToFirestoreUsers(
  onData: (users: User[]) => void,
  onError: (error: Error) => void,
): () => void {
  if (!db) return () => undefined;

  return onSnapshot(
    collection(db, USERS_COLLECTION),
    (snapshot) => {
      const users = snapshot.docs.map((item) =>
        normalizeFirestoreUser(item.id, item.data()),
      );
      users.sort((a, b) => {
        if (a.status === 'pending' && b.status !== 'pending') return -1;
        if (a.status !== 'pending' && b.status === 'pending') return 1;
        return a.name.localeCompare(b.name);
      });
      onData(users);
    },
    (error) => onError(error),
  );
}

export async function updateFirestoreUser(userId: string, patch: UserAccessPatch): Promise<void> {
  if (!db) return;
  const payload: Record<string, unknown> = {
    ...patch,
    updatedAt: new Date().toISOString(),
  };
  if (patch.subscriptionExpiresAt === undefined) {
    delete payload.subscriptionExpiresAt;
  }
  await setDoc(doc(db, USERS_COLLECTION, userId), payload, { merge: true });
}

export async function deleteFirestoreUser(userId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, USERS_COLLECTION, userId));
}

/**
 * Subscribes to the shared Firestore songs collection when Firebase is configured.
 */
export function subscribeToFirestoreSongs(
  onData: (songs: Song[]) => void,
  onError: (error: Error) => void,
): () => void {
  if (!db) return () => undefined;

  return onSnapshot(
    collection(db, SONGS_COLLECTION),
    (snapshot) => {
      const songs = snapshot.docs.map((item) => item.data() as Song);
      songs.sort((a, b) => a.title.localeCompare(b.title));
      onData(songs);
    },
    (error) => onError(error),
  );
}

/**
 * Subscribes to the shared Firestore setLists collection when Firebase is configured.
 */
export function subscribeToFirestoreSetLists(
  onData: (setLists: SetList[]) => void,
  onError: (error: Error) => void,
): () => void {
  if (!db) return () => undefined;

  return onSnapshot(
    collection(db, SETLISTS_COLLECTION),
    (snapshot) => {
      const setLists = snapshot.docs.map((item) => item.data() as SetList);
      setLists.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
      onData(setLists);
    },
    (error) => onError(error),
  );
}

export async function upsertFirestoreSong(song: Song): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, SONGS_COLLECTION, song.id), song);
}

export async function upsertFirestoreSongsBatch(songs: Song[]): Promise<void> {
  if (!db || !songs.length) return;
  const BATCH_LIMIT = 450;
  for (let i = 0; i < songs.length; i += BATCH_LIMIT) {
    const batch = writeBatch(db);
    for (const song of songs.slice(i, i + BATCH_LIMIT)) {
      batch.set(doc(db, SONGS_COLLECTION, song.id), song);
    }
    await batch.commit();
  }
}

export async function deleteFirestoreSong(songId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, SONGS_COLLECTION, songId));
}

export async function upsertFirestoreSetList(setList: SetList): Promise<void> {
  if (!db) return;
  await setDoc(doc(db, SETLISTS_COLLECTION, setList.id), setList);
}

export async function deleteFirestoreSetList(setListId: string): Promise<void> {
  if (!db) return;
  await deleteDoc(doc(db, SETLISTS_COLLECTION, setListId));
}

export async function publishFirestoreProjectorState(
  sessionId: string,
  state: ProjectorState,
): Promise<void> {
  if (!db || !sessionId) return;
  const sanitizedSlide = state.slide
    ? {
        songId: state.slide.songId ?? '',
        songTitle: state.slide.songTitle ?? '',
        artist: state.slide.artist ?? '',
        sectionId: state.slide.sectionId ?? '',
        sectionLabel: state.slide.sectionLabel ?? '',
        lines: Array.isArray(state.slide.lines) ? state.slide.lines : [],
        imageUrl:
          typeof state.slide.imageUrl === 'string' && state.slide.imageUrl.trim()
            ? state.slide.imageUrl
            : null,
      }
    : null;

  const updatedAt = Number(state.updatedAt) || Date.now();
  const timerEndsAt =
    typeof state.timerEndsAt === 'number' && Number.isFinite(state.timerEndsAt)
      ? state.timerEndsAt
      : null;
  const customBackgroundUrl =
    typeof state.customBackgroundUrl === 'string' && state.customBackgroundUrl.trim()
      ? state.customBackgroundUrl
      : null;
  const payload = {
    slide: sanitizedSlide,
    cleared: Boolean(state.cleared),
    blackout: Boolean(state.blackout),
    fontSizeScale: Number(state.fontSizeScale) || 1,
    theme: state.theme ?? 'midnight',
    overlay: state.overlay ?? 'none',
    customBackgroundUrl,
    showSongTitle: Boolean(state.showSongTitle),
    timerEndsAt,
    updatedAt,
  };

  const projectId = firebaseApp?.options.projectId;
  const apiKey = firebaseApp?.options.apiKey;
  const idToken = await firebaseAuth?.currentUser?.getIdToken().catch(() => null);

  if (projectId && apiKey && idToken && typeof fetch !== 'undefined') {
    const endpoint = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(projectId)}/databases/(default)/documents/${PROJECTOR_SESSIONS_COLLECTION}/${encodeURIComponent(sessionId)}?key=${encodeURIComponent(apiKey)}`;
    const response = await fetch(endpoint, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        fields: {
          slide: sanitizedSlide
            ? {
                mapValue: {
                  fields: {
                    songId: { stringValue: sanitizedSlide.songId },
                    songTitle: { stringValue: sanitizedSlide.songTitle },
                    artist: { stringValue: sanitizedSlide.artist },
                    sectionId: { stringValue: sanitizedSlide.sectionId },
                    sectionLabel: { stringValue: sanitizedSlide.sectionLabel },
                    lines: {
                      arrayValue: {
                        values: sanitizedSlide.lines.map((line) => ({ stringValue: String(line) })),
                      },
                    },
                    imageUrl:
                      sanitizedSlide.imageUrl !== null
                        ? { stringValue: sanitizedSlide.imageUrl }
                        : { nullValue: null },
                  },
                },
              }
            : { nullValue: null },
          cleared: { booleanValue: payload.cleared },
          blackout: { booleanValue: payload.blackout },
          fontSizeScale: { doubleValue: payload.fontSizeScale },
          theme: { stringValue: payload.theme },
          overlay: { stringValue: payload.overlay },
          customBackgroundUrl:
            payload.customBackgroundUrl !== null
              ? { stringValue: payload.customBackgroundUrl }
              : { nullValue: null },
          showSongTitle: { booleanValue: payload.showSongTitle },
          timerEndsAt:
            payload.timerEndsAt !== null
              ? { integerValue: String(payload.timerEndsAt) }
              : { nullValue: null },
          updatedAt: { integerValue: String(payload.updatedAt) },
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(
        errorText || `Firestore live sync failed (${response.status}).`,
      );
    }
    return;
  }

  await setDoc(doc(db, PROJECTOR_SESSIONS_COLLECTION, sessionId), payload);
}

export function subscribeToFirestoreProjectorState(
  sessionId: string,
  onData: (state: ProjectorState | null) => void,
  onError?: (error: Error) => void,
): () => void {
  if (!db || !sessionId) return () => undefined;

  return onSnapshot(
    doc(db, PROJECTOR_SESSIONS_COLLECTION, sessionId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(snapshot.data() as ProjectorState);
    },
    (error) => {
      onError?.(error);
    },
  );
}

export async function publishSharedSetList(shareId: string, snapshot: SharedSetList): Promise<void> {
  if (!db || !shareId) return;
  await setDoc(doc(db, SHARED_SETLISTS_COLLECTION, shareId), snapshot);
}

export async function unpublishSharedSetList(shareId: string): Promise<void> {
  if (!db || !shareId) return;
  await deleteDoc(doc(db, SHARED_SETLISTS_COLLECTION, shareId));
}

export function subscribeToSharedSetList(
  shareId: string,
  onData: (setList: SharedSetList | null) => void,
  onError: (error: Error) => void,
): () => void {
  if (!db || !shareId) return () => undefined;

  return onSnapshot(
    doc(db, SHARED_SETLISTS_COLLECTION, shareId),
    (snapshot) => {
      if (!snapshot.exists()) {
        onData(null);
        return;
      }
      onData(snapshot.data() as SharedSetList);
    },
    (error) => onError(error),
  );
}
