import { defineStore } from 'pinia';
import { Notify } from 'quasar';
import { computed, ref } from 'vue';
import type { SetList, Song, User } from '@/models/worship';
import type { DuplicateMode, ParsedSongRow } from '@/utils/songExcel';
import {
  setListRepository,
  songRepository,
  userProfileRepository,
} from '@/services/localRepository';
import {
  completeGoogleRedirectSignIn,
  formatFirebaseAuthError,
  signInWithGoogle,
  signOutFromFirebase,
  subscribeToFirebaseUser,
} from '@/services/firebaseAuth';
import {
  deleteFirestoreSetList,
  deleteFirestoreSong,
  deleteFirestoreUser,
  ensureFirestoreUserProfile,
  subscribeToFirestoreSetLists,
  subscribeToFirestoreSongs,
  subscribeToFirestoreUser,
  subscribeToFirestoreUsers,
  updateFirestoreUser,
  upsertFirestoreSetList,
  upsertFirestoreSong,
  upsertFirestoreSongsBatch,
  type UserAccessPatch,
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
  const users = ref<User[]>([]);
  const usersSyncError = ref('');
  const authInitializationError = ref('');
  const authReady = ref(false);

  /**
   * True when the member's subscription is expired/canceled or past its expiry date.
   * Super users bypass subscription checks.
   */
  function isSubscriptionLapsed(member: User): boolean {
    if (member.role === 'su') return false;
    if (member.subscriptionStatus === 'expired' || member.subscriptionStatus === 'canceled') {
      return true;
    }
    if (!member.subscriptionExpiresAt) return false;
    const expiresAt = Date.parse(member.subscriptionExpiresAt);
    return Number.isFinite(expiresAt) && expiresAt < Date.now();
  }

  const isSuperUser = computed(() => user.value?.role === 'su');
  const subscriptionLapsed = computed(() => {
    const member = user.value;
    return Boolean(member && isSubscriptionLapsed(member));
  });
  const subscriptionDaysLeft = computed<number | null>(() => {
    const member = user.value;
    if (!member || member.role === 'su' || !member.subscriptionExpiresAt) return null;
    const expiresAt = Date.parse(member.subscriptionExpiresAt);
    if (!Number.isFinite(expiresAt)) return null;
    return Math.floor((expiresAt - Date.now()) / 86_400_000);
  });
  const hasActiveAccess = computed(() => {
    const member = user.value;
    if (!member) return false;
    if (member.role === 'su') return true;
    return member.status === 'active' && !isSubscriptionLapsed(member);
  });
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
  let unsubscribeUserProfile: (() => void) | null = null;
  let unsubscribeUsersList: (() => void) | null = null;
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

  function stopUserProfileSync(): void {
    unsubscribeUserProfile?.();
    unsubscribeUserProfile = null;
  }

  function stopUsersListSync(): void {
    unsubscribeUsersList?.();
    unsubscribeUsersList = null;
    users.value = [];
  }

  function startUsersListSync(): void {
    if (unsubscribeUsersList) return;
    usersSyncError.value = '';
    unsubscribeUsersList = subscribeToFirestoreUsers(
      (cloudUsers) => {
        usersSyncError.value = '';
        users.value = cloudUsers;
      },
      (err) => {
        console.warn('Firestore users sync unavailable:', err);
        usersSyncError.value = err.message || 'Could not load users from Firestore.';
        stopUsersListSync();
      },
    );
  }

  function applyUserState(nextUser: User | null): void {
    user.value = nextUser;
    const canUseWorkspace = nextUser
      ? nextUser.role === 'su' || (nextUser.status === 'active' && !isSubscriptionLapsed(nextUser))
      : false;
    if (canUseWorkspace) {
      startCloudSync();
    } else {
      stopCloudSync();
    }

    if (nextUser?.role === 'su') {
      startUsersListSync();
    } else {
      stopUsersListSync();
    }
  }

  function startUserProfileSync(userId: string): void {
    stopUserProfileSync();
    unsubscribeUserProfile = subscribeToFirestoreUser(
      userId,
      (profile) => {
        if (profile && user.value?.id === profile.id) {
          userProfileRepository.save(profile);
          applyUserState(profile);
        }
      },
      (err) => {
        console.warn('Firestore user profile listener unavailable:', err);
      },
    );
  }

  async function syncUserProfileWithTimeout(authUser: User): Promise<void> {
    let settled = false;
    const cachedUser = userProfileRepository.get(authUser.id);
    const fallbackUser =
      cachedUser && (authUser.role !== 'su' || cachedUser.role === 'su') ? cachedUser : authUser;

    const profilePromise = ensureFirestoreUserProfile(authUser)
      .then((profile) => {
        settled = true;
        userProfileRepository.save(profile);
        applyUserState(profile);
        startUserProfileSync(profile.id);
      })
      .catch((err) => {
        settled = true;
        console.warn('Could not sync user profile from Firestore:', err);
        applyUserState(fallbackUser);
        startUserProfileSync(authUser.id);
      });

    const timeoutPromise = new Promise<void>((done) => {
      window.setTimeout(() => {
        if (!settled) {
          applyUserState(fallbackUser);
          startUserProfileSync(authUser.id);
        }
        done();
      }, 2500);
    });

    await Promise.race([profilePromise, timeoutPromise]);
  }

  function initializeAuth(): Promise<void> {
    if (!authInitialization) {
      authInitialization = (async () => {
        let redirectedUser: User | null = null;
        try {
          redirectedUser = await completeGoogleRedirectSignIn();
        } catch (error) {
          authInitializationError.value = formatFirebaseAuthError(error);
        }

        if (redirectedUser) {
          await syncUserProfileWithTimeout(redirectedUser);
        }

        await new Promise<void>((resolve) => {
          let resolved = false;
          const resolveReady = () => {
            authReady.value = true;
            if (!resolved) {
              resolved = true;
              resolve();
            }
          };

          subscribeToFirebaseUser(
            (firebaseUser) => {
              if (!firebaseUser) {
                if (redirectedUser && user.value?.id === redirectedUser.id) {
                  resolveReady();
                  return;
                }
                stopUserProfileSync();
                userProfileRepository.clear();
                applyUserState(null);
                resolveReady();
                return;
              }

              if (user.value?.id === firebaseUser.id) {
                resolveReady();
                return;
              }

              void syncUserProfileWithTimeout(firebaseUser).finally(resolveReady);
            },
            () => {
              stopUserProfileSync();
              userProfileRepository.clear();
              applyUserState(null);
              resolveReady();
            },
          );
        });
      })();
    }
    return authInitialization;
  }

  async function loginWithGoogle(): Promise<boolean> {
    authInitializationError.value = '';
    const signedInUser = await signInWithGoogle();
    if (!signedInUser) return false;
    await syncUserProfileWithTimeout(signedInUser);
    return true;
  }

  async function logout(): Promise<void> {
    stopUserProfileSync();
    stopUsersListSync();
    stopCloudSync();
    userProfileRepository.clear();
    await signOutFromFirebase();
    user.value = null;
  }

  async function updateUserAccess(userId: string, patch: UserAccessPatch): Promise<void> {
    await updateFirestoreUser(userId, patch);
    const index = users.value.findIndex((item) => item.id === userId);
    if (index >= 0) {
      users.value[index] = {
        ...users.value[index]!,
        ...patch,
        updatedAt: new Date().toISOString(),
      };
    }
    if (user.value?.id === userId) {
      applyUserState({
        ...user.value,
        ...patch,
      });
    }
  }

  async function removeUserProfile(userId: string): Promise<void> {
    await deleteFirestoreUser(userId);
    users.value = users.value.filter((item) => item.id !== userId);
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
    users,
    usersSyncError,
    authInitializationError,
    authReady,
    isSuperUser,
    subscriptionLapsed,
    subscriptionDaysLeft,
    hasActiveAccess,
    cloudSyncActive,
    songs,
    setLists,
    themes,
    initializeAuth,
    loginWithGoogle,
    logout,
    updateUserAccess,
    removeUserProfile,
    saveSong,
    importSongs,
    deleteSong,
    saveSetList,
    deleteSetList,
  };
});
