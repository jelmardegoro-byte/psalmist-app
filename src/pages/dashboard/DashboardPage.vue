<template>
  <q-page>
    <div class="screen-container">
      <section class="hero-card">
        <div class="hero-main">
          <div class="logo-halo">
            <img class="welcome-logo" src="~@/assets/church-logo.png" alt="" />
          </div>
          <div class="hero-copy">
            <div class="hero-pills">
              <span class="welcome-pill">
                <span class="pill-dot" aria-hidden="true" />
                <span>PRAISE &amp; WORSHIP</span>
              </span>
              <span v-if="store.cloudSyncActive" class="sync-pill">
                <q-icon name="cloud_done" size="13px" />
                <span>Synced</span>
              </span>
            </div>
            <h1 class="screen-title">Welcome, {{ displayName }}</h1>
            <p class="welcome-copy">Everything your team needs to prepare for worship.</p>
          </div>
        </div>
      </section>

      <div v-if="expiryWarning" class="expiry-banner" role="status">
        <q-icon name="event_busy" size="20px" />
        <span>{{ expiryWarning }}</span>
      </div>

      <section v-if="latestSetList" class="latest-card">
        <div class="latest-info">
          <span class="latest-kicker">LATEST SET LIST</span>
          <div class="latest-title">{{ latestSetList.title }}</div>
          <div class="latest-meta">
            {{ latestSetList.serviceType }} · {{ latestSetList.serviceDate }} ·
            {{ latestSetList.songs.length }}
            {{ latestSetList.songs.length === 1 ? 'song' : 'songs' }}
          </div>
        </div>
        <div class="row q-gutter-sm">
          <q-btn
            outline
            color="primary"
            icon="present_to_all"
            label="Project"
            no-caps
            @click="router.push({ path: '/project', query: { setListId: latestSetList.id } })"
          />
          <q-btn
            color="primary"
            icon="play_arrow"
            label="Open"
            no-caps
            unelevated
            @click="router.push({ path: '/setlists', query: { setListId: latestSetList.id } })"
          />
        </div>
      </section>

      <section v-if="recentSongs.length" class="recent-card dark-panel">
        <div class="recent-heading">
          <span class="recent-kicker">RECENTLY USED SONGS</span>
          <q-btn
            flat
            dense
            no-caps
            size="sm"
            color="secondary"
            label="Song Library"
            icon-right="arrow_forward"
            @click="router.push('/songs')"
          />
        </div>
        <div class="recent-list">
          <button
            v-for="song in recentSongs"
            :key="song.songId"
            type="button"
            class="recent-song"
            :title="song.artist || song.title"
            @click="
              router.push({
                path: '/chord-sheet',
                query: { songId: song.songId, key: song.key, capo: String(song.capo) },
              })
            "
          >
            <span class="recent-song-title">{{ song.title }}</span>
            <span class="recent-song-meta">Key {{ song.key }}</span>
          </button>
        </div>
      </section>

      <div class="menu-grid">
        <button
          v-for="item in menu"
          :key="item.label"
          type="button"
          class="menu-button"
          @click="router.push(item.to)"
        >
          <span class="menu-icon" :class="`menu-icon--${item.accent}`">
            <q-icon :name="item.icon" size="26px" />
          </span>
          <span class="menu-copy">
            <span class="menu-top">
              <span class="menu-label">{{ item.label }}</span>
              <span v-if="item.badge" class="menu-badge">{{ item.badge }}</span>
            </span>
            <span class="menu-description">{{ item.description }}</span>
          </span>
          <q-icon class="menu-arrow" name="arrow_forward" size="20px" />
        </button>
      </div>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { useRouter } from 'vue-router';
import { useWorshipStore } from '@/stores/worship';

const router = useRouter();
const store = useWorshipStore();

const displayName = computed(() => store.user?.name || 'Worship Team');
const latestSetList = computed(() => store.setLists[0] ?? null);

const expiryWarning = computed(() => {
  const days = store.subscriptionDaysLeft;
  if (days === null || days > 14) return '';
  if (days <= 0) {
    return 'Your subscription expires today. Contact your Super User administrator to renew.';
  }
  return `Your subscription expires in ${days} ${days === 1 ? 'day' : 'days'}. Contact your Super User administrator to renew.`;
});

const recentSongs = computed(() => {
  const songsById = new Map(store.songs.map((song) => [song.id, song]));
  const orderedSetLists = store.setLists
    .slice()
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const seen = new Set<string>();
  const result = [];
  for (const setList of orderedSetLists) {
    const orderedEntries = setList.songs.slice().sort((a, b) => a.order - b.order);
    for (const entry of orderedEntries) {
      if (seen.has(entry.songId)) continue;
      const song = songsById.get(entry.songId);
      if (!song) continue;
      seen.add(entry.songId);
      result.push({
        songId: song.id,
        title: song.title,
        artist: song.artist,
        key: entry.selectedKey || song.originalKey,
        capo: entry.capo,
      });
      if (result.length >= 6) return result;
    }
  }
  return result;
});

const menu = computed(() => [
  {
    label: 'Chord sheets',
    description: 'View lyrics, chords, and transpose keys',
    icon: 'music_note',
    to: '/chord-sheet',
    accent: 'blue',
    badge: `${store.songs.length} ${store.songs.length === 1 ? 'song' : 'songs'}`,
  },
  {
    label: 'Song library',
    description: 'Browse, import, and edit your songs',
    icon: 'library_music',
    to: '/songs',
    accent: 'gold',
    badge: `${store.songs.length} total`,
  },
  {
    label: 'Build a set list',
    description: 'Arrange songs, keys, and capos for a service',
    icon: 'playlist_add',
    to: '/setlists',
    accent: 'teal',
    badge: '',
  },
  {
    label: 'Set list history',
    description: 'Review, duplicate, and reuse past services',
    icon: 'history',
    to: '/history',
    accent: 'indigo',
    badge: `${store.setLists.length} saved`,
  },
]);
</script>

<style scoped>
.hero-card {
  padding: 22px 24px;
  margin-bottom: 18px;
  border-radius: 18px;
  background:
    radial-gradient(circle at 100% 0%, rgba(195, 163, 91, 0.14), transparent 45%),
    radial-gradient(circle at 0% 0%, rgba(8, 127, 189, 0.2), transparent 55%),
    #0d2c46;
  border: 1px solid rgba(255, 255, 255, 0.09);
  box-shadow: 0 14px 36px rgba(0, 0, 0, 0.24);
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 20px;
  flex-wrap: wrap;
}

.hero-main {
  display: flex;
  align-items: center;
  gap: 16px;
  min-width: 0;
}

.hero-copy {
  min-width: 0;
}

.hero-copy .screen-title {
  text-wrap: balance;
}

.hero-pills {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 8px;
}

.logo-halo {
  width: 72px;
  height: 72px;
  padding: 3px;
  border-radius: 50%;
  flex: none;
  background: linear-gradient(145deg, rgba(195, 163, 91, 0.72), rgba(8, 127, 189, 0.4));
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.3);
}

.welcome-logo {
  width: 100%;
  height: 100%;
  border-radius: 50%;
  object-fit: cover;
  display: block;
}

.welcome-pill,
.sync-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.7rem;
  font-weight: 700;
}

.welcome-pill {
  background: rgba(195, 163, 91, 0.12);
  border: 1px solid rgba(195, 163, 91, 0.28);
  color: #dfc37d;
  letter-spacing: 0.12em;
}

.sync-pill {
  background: rgba(74, 222, 128, 0.1);
  border: 1px solid rgba(74, 222, 128, 0.3);
  color: #86efac;
  letter-spacing: 0.02em;
}

.pill-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: #c3a35b;
}

.welcome-copy {
  margin: 6px 0 0;
  color: #b8c8d4;
  font-size: 0.92rem;
}

.latest-card {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 16px 20px;
  margin-bottom: 18px;
  border-radius: 14px;
  background: rgba(13, 44, 70, 0.78);
  border: 1px solid rgba(195, 163, 91, 0.32);
}

.latest-kicker {
  display: block;
  font-size: 0.68rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #dfc37d;
  margin-bottom: 2px;
}

.latest-title {
  font-size: 1.02rem;
  font-weight: 700;
  color: #f4f8fb;
}

.latest-meta {
  font-size: 0.83rem;
  color: #9fb4c3;
  margin-top: 2px;
}

.expiry-banner {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 11px 16px;
  margin-bottom: 16px;
  border-radius: 12px;
  background: rgba(255, 152, 0, 0.12);
  border: 1px solid rgba(255, 183, 77, 0.38);
  color: #ffd28a;
  font-size: 0.86rem;
  line-height: 1.4;
}

.recent-card {
  padding: 14px 18px 16px;
  margin-bottom: 16px;
}

.recent-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
}

.recent-kicker {
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.12em;
  color: #dfc37d;
}

.recent-list {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.recent-song {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid #214561;
  color: #f4f8fb;
  cursor: pointer;
  font: inherit;
  transition: background 0.15s ease, border-color 0.15s ease;
  -webkit-tap-highlight-color: transparent;
  max-width: 100%;
}

.recent-song:hover {
  background: rgba(255, 255, 255, 0.09);
  border-color: #45a9d7;
}

.recent-song:active {
  transform: scale(0.98);
}

.recent-song:focus-visible {
  outline: 2px solid rgba(195, 163, 91, 0.6);
  outline-offset: 2px;
}

.recent-song-title {
  font-size: 0.86rem;
  font-weight: 600;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  max-width: 180px;
}

.recent-song-meta {
  flex: none;
  font-size: 0.72rem;
  font-weight: 700;
  color: #72c8f0;
}

.menu-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px;
}

.menu-button {
  min-height: 110px;
  padding: 18px 20px;
  border: 1px solid #214561;
  border-radius: 16px;
  background: #0d2c46;
  color: #f4f8fb;
  display: flex;
  gap: 16px;
  align-items: center;
  text-align: left;
  cursor: pointer;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.04);
  -webkit-tap-highlight-color: transparent;
  transition:
    background 0.16s ease,
    border-color 0.16s ease,
    transform 0.16s ease;
}

@media (hover: hover) {
  .menu-button:hover {
    border-color: #45a9d7;
    background: #103654;
    transform: translateY(-2px);
  }
}

.menu-button:active {
  background: #103654;
  transform: scale(0.99);
}

.menu-icon {
  width: 50px;
  height: 50px;
  flex: none;
  display: grid;
  place-items: center;
  border-radius: 13px;
}

.menu-icon--blue {
  color: #72c8f0;
  background: rgba(8, 127, 189, 0.2);
}

.menu-icon--gold {
  color: #f0d995;
  background: rgba(195, 163, 91, 0.2);
}

.menu-icon--teal {
  color: #5eead4;
  background: rgba(20, 184, 166, 0.18);
}

.menu-icon--indigo {
  color: #a5b4fc;
  background: rgba(99, 102, 241, 0.2);
}

.menu-copy {
  display: grid;
  gap: 4px;
  flex: 1;
  min-width: 0;
}

.menu-top {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.menu-label {
  font-size: 1.04rem;
  font-weight: 700;
}

.menu-badge {
  font-size: 0.72rem;
  font-weight: 600;
  color: #f0d995;
  background: rgba(195, 163, 91, 0.16);
  border: 1px solid rgba(195, 163, 91, 0.35);
  border-radius: 999px;
  padding: 2px 8px;
}

.menu-description {
  color: #b8c8d4;
  font-size: 0.88rem;
  line-height: 1.35;
}

.menu-arrow {
  color: #c3a35b;
  flex: none;
}

@media (max-width: 620px) {
  .hero-card {
    padding: 16px;
    margin-bottom: 14px;
  }

  .hero-main {
    align-items: flex-start;
    gap: 12px;
  }

  .logo-halo {
    width: 54px;
    height: 54px;
  }

  .welcome-copy {
    font-size: 0.86rem;
  }

  .latest-card {
    padding: 14px 16px;
    margin-bottom: 14px;
  }

  .menu-grid {
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }

  .menu-button {
    min-height: 82px;
    padding: 14px 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .menu-button {
    transition: none;
  }
}
</style>
