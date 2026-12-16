import {
  collection,
  deleteDoc,
  doc,
  getFirestore,
  onSnapshot,
  setDoc,
  writeBatch,
} from 'firebase/firestore';
import type { SetList, Song } from '@/models/worship';
import { firebaseApp } from '@/services/firebaseAuth';

const db = firebaseApp ? getFirestore(firebaseApp) : null;

const SONGS_COLLECTION = 'songs';
const SETLISTS_COLLECTION = 'setLists';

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
