import { defineStore } from 'pinia';
import { Notify } from 'quasar';
import { computed, ref } from 'vue';
import type { SetList, Song, User } from '@/models/worship';
import type { DuplicateMode, ParsedSongRow } from '@/utils/songExcel';
import { setListRepository, songRepository } from '@/services/localRepository';
import {
  completeGoogleRedirectSignIn,
  signInWithGoogle,
  signOutFromFirebase,
  subscribeToFirebaseUser,
} from '@/services/firebaseAuth';
import {
  deleteFirestoreSetList,
  deleteFirestoreSong,
  subscribeToFirestoreSetLists,
  subscribeToFirestoreSongs,
  upsertFirestoreSetList,
  upsertFirestoreSong,
  upsertFirestoreSongsBatch,
} from '@/services/firestoreRepository';

const DEFAULT_THEMES = [
  'Goodness',
  'Worship',
  'Praise',
  'Faith',
  'Surrender',
  'Thanksgiving',
  'Salvation',
  'Grace',
  'Hope',
  'Love',
  'Holy Spirit',
  'Healing',
  'Victory',
  'Prayer',
];

export const useWorshipStore = defineStore('worship', () => {
  const user = ref<User | null>(null);
  const authReady = ref(false);
  const songs = ref<Song[]>(songRepository.list());
  const setLists = ref<SetList[]>(setListRepository.list());
  const themes = computed(() => {
    const seen = new Set(DEFAULT_THEMES.map((item) => item.toLowerCase()));
    const custom: string[] = [];
    for (const song of songs.value) {
      for (const theme of song.themes) {
        const trimmed = theme.trim();
        const key = trimmed.toLowerCase();
        if (trimmed && !seen.has(key)) {
          seen.add(key);
          custom.push(trimmed);
        }
      }
    }
    return [...DEFAULT_THEMES, ...custom.sort((a, b) => a.localeCompare(b))];
  });

  let authInitialization: Promise<void> | null = null;
  let unsubscribeSongs: (() => void) | null = null;
  let unsubscribeSetLists: (() => void) | null = null;
  let initialSongsSyncDone = false;
  let initialSetListsSyncDone = false;
  const cloudSyncActive = ref(false);

  function notifySyncFailure(message: string): void {
    Notify.create({
      type: 'warning',
      message,
      timeout: 3500,
    });
  }

  function stopCloudSync(): void {
    unsubscribeSongs?.();
    unsubscribeSetLists?.();
    unsubscribeSongs = null;
    unsubscribeSetLists = null;
    initialSongsSyncDone = false;
    initialSetListsSyncDone = false;
    cloudSyncActive.value = false;
  }

  function startCloudSync(): void {
    if (cloudSyncActive.value) return;
    cloudSyncActive.value = true;

    unsubscribeSongs = subscribeToFirestoreSongs(
      (cloudSongs) => {
        if (!initialSongsSyncDone && !cloudSongs.length && songs.value.length) {
          initialSongsSyncDone = true;
          void upsertFirestoreSongsBatch(songs.value).catch((err) => {
            console.warn('Could not seed Firestore songs:', err);
          });
          return;
        }
        initialSongsSyncDone = true;
        songs.value = cloudSongs;
        songRepository.saveAll(cloudSongs);
      },
      (err) => {
        console.warn('Firestore songs sync unavailable, using local storage:', err);
        stopCloudSync();
      },
    );

    unsubscribeSetLists = subscribeToFirestoreSetLists(
      (cloudSetLists) => {
        if (!initialSetListsSyncDone && !cloudSetLists.length && setLists.value.length) {
          initialSetListsSyncDone = true;
          for (const setList of setLists.value) {
            void upsertFirestoreSetList(setList).catch((err) => {
              console.warn('Could not seed Firestore set list:', err);
            });
          }
          return;
        }
        initialSetListsSyncDone = true;
        setLists.value = cloudSetLists;
        setListRepository.saveAll(cloudSetLists);
      },
      (err) => {
        console.warn('Firestore set lists sync unavailable, using local storage:', err);
        stopCloudSync();
      },
    );
  }

  function initializeAuth(): Promise<void> {
    if (!authInitialization) {
      authInitialization = new Promise((resolve) => {
        void completeGoogleRedirectSignIn().catch(() => undefined);
        subscribeToFirebaseUser(
          (firebaseUser) => {
            user.value = firebaseUser;
            authReady.value = true;
            if (firebaseUser) startCloudSync();
            else stopCloudSync();
            resolve();
          },
          () => {
            user.value = null;
            authReady.value = true;
            stopCloudSync();
            resolve();
          },
        );
      });
    }
    return authInitialization;
  }

  async function loginWithGoogle(): Promise<boolean> {
    const signedInUser = await signInWithGoogle();
    if (!signedInUser) return false;
    user.value = signedInUser;
    return true;
  }

  async function logout(): Promise<void> {
    stopCloudSync();
    await signOutFromFirebase();
    user.value = null;
  }

  function saveSong(song: Song): void {
    const index = songs.value.findIndex((item) => item.id === song.id);
    if (index >= 0) songs.value[index] = song;
    else songs.value.push(song);
    songRepository.saveAll(songs.value);
    if (user.value) {
      void upsertFirestoreSong(song).catch((err) => {
        console.warn('Song sync failed:', err);
        notifySyncFailure('Saved locally, but cloud sync failed.');
      });
    }
  }

  function importSongs(
    rows: ParsedSongRow[],
    duplicateMode: DuplicateMode,
  ): { added: number; updated: number; skipped: number } {
    let added = 0;
    let updated = 0;
    let skipped = 0;
    const syncedSongs: Song[] = [];

    for (const row of rows) {
      if (row.status === 'error' || !row.song) {
        skipped += 1;
        continue;
      }

      if (row.status === 'duplicate' && row.duplicateOfId) {
        if (duplicateMode === 'skip') {
          skipped += 1;
          continue;
        }
        if (duplicateMode === 'overwrite') {
          const existingIndex = songs.value.findIndex((item) => item.id === row.duplicateOfId);
          if (existingIndex >= 0) {
            const existing = songs.value[existingIndex]!;
            const mergedSong: Song = {
              ...row.song,
              id: existing.id,
              createdAt: existing.createdAt,
            };
            songs.value[existingIndex] = mergedSong;
            syncedSongs.push(mergedSong);
            updated += 1;
            continue;
          }
        }
      }

      const existingIds = new Set(songs.value.map((item) => item.id));
      const newSong: Song = existingIds.has(row.song.id)
        ? {
            ...row.song,
            id: `song-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          }
        : row.song;
      songs.value.push(newSong);
      syncedSongs.push(newSong);
      added += 1;
    }

    if (added > 0 || updated > 0) {
      songRepository.saveAll(songs.value);
      if (user.value) {
        void upsertFirestoreSongsBatch(syncedSongs).catch((err) => {
          console.warn('Batch song sync failed:', err);
          notifySyncFailure('Imported locally, but cloud sync failed.');
        });
      }
    }

    return { added, updated, skipped };
  }

  function deleteSong(songId: string): void {
    songs.value = songs.value.filter((song) => song.id !== songId);
    songRepository.saveAll(songs.value);
    if (user.value) {
      void deleteFirestoreSong(songId).catch((err) => {
        console.warn('Song delete sync failed:', err);
        notifySyncFailure('Deleted locally, but cloud sync failed.');
      });
    }
  }

  function saveSetList(setList: SetList): void {
    const index = setLists.value.findIndex((item) => item.id === setList.id);
    if (index >= 0) setLists.value[index] = setList;
    else setLists.value.unshift(setList);
    setListRepository.saveAll(setLists.value);
    if (user.value) {
      void upsertFirestoreSetList(setList).catch((err) => {
        console.warn('Set list sync failed:', err);
        notifySyncFailure('Saved locally, but cloud sync failed.');
      });
    }
  }

  function deleteSetList(setListId: string): void {
    setLists.value = setLists.value.filter((item) => item.id !== setListId);
    setListRepository.saveAll(setLists.value);
    if (user.value) {
      void deleteFirestoreSetList(setListId).catch((err) => {
        console.warn('Set list delete sync failed:', err);
        notifySyncFailure('Deleted locally, but cloud sync failed.');
      });
    }
  }

  return {
    user,
    authReady,
    cloudSyncActive,
    songs,
    setLists,
    themes,
    initializeAuth,
    loginWithGoogle,
    logout,
    saveSong,
    importSongs,
    deleteSong,
    saveSetList,
    deleteSetList,
  };
});
