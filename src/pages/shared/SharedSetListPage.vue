<template>
  <q-layout view="hHh lpr fFf" class="shared-layout">
    <q-page-container>
      <q-page class="shared-page">
        <div class="shared-container">
      <header class="shared-header">
        <div class="shared-header-top">
          <span class="shared-kicker">SHARED SET LIST</span>
          <div v-if="setList && setList.songs.length" class="shared-header-actions print-btn">
            <q-btn
              flat
              dense
              no-caps
              size="sm"
              color="grey-4"
              :icon="allExpanded ? 'unfold_less' : 'unfold_more'"
              :label="allExpanded ? 'Collapse' : 'Expand All'"
              @click="toggleAllSongs"
            />
            <q-btn
              dense
              no-caps
              unelevated
              size="sm"
              :color="autoScroll.isScrolling.value ? 'primary' : 'grey-9'"
              :icon="autoScroll.isScrolling.value ? 'pause' : 'play_arrow'"
              :label="autoScroll.isScrolling.value ? 'Scrolling' : 'Auto-scroll'"
              @click="toggleAutoScroll"
            />
            <q-btn
              flat
              dense
              no-caps
              size="sm"
              color="grey-4"
              :label="speedLabel"
              aria-label="Cycle auto-scroll speed"
              @click="autoScroll.cycleSpeed()"
            />
            <q-btn
              flat
              dense
              no-caps
              size="sm"
              color="secondary"
              icon="print"
              label="Print"
              @click="printList"
            />
          </div>
        </div>
        <template v-if="setList">
          <h1 class="shared-title">{{ setList.title }}</h1>
          <p class="shared-meta">
            {{ setList.serviceType }} · {{ setList.serviceDate }} ·
            {{ setList.songs.length }} {{ setList.songs.length === 1 ? 'song' : 'songs' }}
          </p>
        </template>
        <p v-else class="shared-meta">Psalmist App</p>
      </header>

      <div v-if="loading" class="shared-state">
        <q-spinner-dots color="primary" size="36px" />
      </div>

      <div v-else-if="loadError" class="shared-state">
        <q-icon name="cloud_off" size="34px" color="amber-4" />
        <p>{{ loadError }}</p>
        <q-btn outline no-caps color="secondary" label="Try Again" @click="subscribe" />
      </div>

      <div v-else-if="!setList" class="shared-state">
        <q-icon name="link_off" size="34px" color="secondary" />
        <p>This set list link is no longer shared.</p>
      </div>

      <template v-else>
        <div v-if="!setList.songs.length" class="shared-state">
          <q-icon name="playlist_remove" size="34px" color="secondary" />
          <p>This set list is empty.</p>
        </div>

        <article
          v-for="(song, idx) in setList.songs"
          :key="`${song.songId}-${idx}`"
          class="song-card"
        >
          <button
            type="button"
            class="song-card-head"
            :aria-expanded="isExpanded(idx)"
            @click="toggle(idx)"
          >
            <span class="song-order">{{ idx + 1 }}</span>
            <span class="song-copy">
              <strong>{{ song.title }}</strong>
              <small v-if="song.artist">{{ song.artist }}</small>
            </span>
            <span class="song-chips">
              <span v-if="song.selectedKey" class="chip chip--key">Key {{ song.selectedKey }}</span>
              <span v-if="song.capo > 0" class="chip">Capo {{ song.capo }}</span>
              <span v-if="song.bpm" class="chip">{{ song.bpm }} BPM</span>
            </span>
            <q-icon :name="isExpanded(idx) ? 'expand_less' : 'expand_more'" size="20px" />
          </button>

          <div v-if="isExpanded(idx)" class="song-body">
            <template v-if="song.sections.length">
              <div v-for="(section, sIdx) in song.sections" :key="sIdx" class="song-section">
                <div class="section-label">{{ section.label }}</div>
                <div v-for="(line, lIdx) in section.lines" :key="lIdx" class="song-line">
                  <div v-if="line.chords" class="line-chords">{{ line.chords }}</div>
                  <div v-if="line.lyrics" class="line-lyrics">{{ line.lyrics }}</div>
                </div>
              </div>
            </template>
            <p v-else class="no-lyrics">No lyrics included for this song.</p>
          </div>
        </article>

        <footer class="shared-footer">Shared from Psalmist App</footer>
      </template>
        </div>
      </q-page>
    </q-page-container>
  </q-layout>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useAutoScroll } from '@/composables/useAutoScroll';
import type { SharedSetList } from '@/models/worship';
import { isFirebaseConfigured } from '@/services/firebaseAuth';
import { subscribeToSharedSetList } from '@/services/firestoreRepository';

const route = useRoute();

const shareId = computed(() => {
  const raw = route.params.shareId;
  return typeof raw === 'string' ? raw.trim() : '';
});

const setList = ref<SharedSetList | null>(null);
const loading = ref(true);
const loadError = ref('');
const expandedIndexes = ref<number[]>([]);
const autoScroll = useAutoScroll();
const speedLabel = computed(() =>
  autoScroll.speed.value === 'slow'
    ? 'Slow'
    : autoScroll.speed.value === 'fast'
      ? 'Fast'
      : 'Med',
);
const allExpanded = computed(
  () => Boolean(setList.value?.songs.length) && expandedIndexes.value.length === setList.value!.songs.length,
);

let unsubscribe: (() => void) | null = null;

function subscribe(): void {
  unsubscribe?.();
  unsubscribe = null;
  setList.value = null;
  loadError.value = '';
  loading.value = true;
  expandedIndexes.value = [];

  if (!isFirebaseConfigured) {
    loading.value = false;
    loadError.value = 'Sharing is unavailable because Firebase is not configured.';
    return;
  }

  if (!shareId.value) {
    loading.value = false;
    return;
  }

  unsubscribe = subscribeToSharedSetList(
    shareId.value,
    (next) => {
      loadError.value = '';
      setList.value = next;
      loading.value = false;
    },
    () => {
      loading.value = false;
      loadError.value =
        'Unable to load the shared set list. Check your connection and try again.';
    },
  );
}

function isExpanded(index: number): boolean {
  return expandedIndexes.value.includes(index);
}

function toggle(index: number): void {
  const position = expandedIndexes.value.indexOf(index);
  if (position >= 0) expandedIndexes.value.splice(position, 1);
  else expandedIndexes.value.push(index);
}

function toggleAllSongs(): void {
  const current = setList.value;
  if (!current) return;
  if (allExpanded.value) {
    expandedIndexes.value = [];
    autoScroll.stop();
  } else {
    expandedIndexes.value = current.songs.map((_, idx) => idx);
  }
}

function toggleAutoScroll(): void {
  const current = setList.value;
  if (!autoScroll.isScrolling.value && current && expandedIndexes.value.length === 0) {
    expandedIndexes.value = current.songs.map((_, idx) => idx);
  }
  autoScroll.toggle();
}

function printList(): void {
  const current = setList.value;
  if (!current) return;
  expandedIndexes.value = current.songs.map((_, idx) => idx);
  void nextTick(() => window.print());
}

onMounted(subscribe);
watch(shareId, subscribe);
onBeforeUnmount(() => unsubscribe?.());
</script>

<style scoped>
.shared-page {
  min-height: 100vh;
  background:
    radial-gradient(circle at 85% 0%, rgba(195, 163, 91, 0.12), transparent 45%),
    radial-gradient(circle at 0% 0%, rgba(8, 127, 189, 0.16), transparent 55%),
    #071d30;
  color: #f4f8fb;
  padding: 28px 16px 48px;
}

.shared-container {
  width: min(760px, 100%);
  margin: 0 auto;
}

.shared-header {
  margin-bottom: 20px;
}

.shared-header-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 10px;
  margin-bottom: 4px;
}

.shared-header-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 4px;
}

.shared-kicker {
  display: block;
  font-size: 0.7rem;
  font-weight: 700;
  letter-spacing: 0.14em;
  color: #dfc37d;
  margin-bottom: 4px;
}

.shared-title {
  margin: 0;
  font-size: clamp(1.5rem, 3.4vw, 2.1rem);
  font-weight: 800;
  line-height: 1.15;
}

.shared-meta {
  margin: 6px 0 0;
  color: #9fb4c3;
  font-size: 0.92rem;
}

.shared-state {
  display: grid;
  justify-items: center;
  gap: 10px;
  text-align: center;
  color: #9fb4c3;
  padding: 56px 20px;
  border: 1px dashed #355975;
  border-radius: 14px;
  background: rgba(13, 44, 70, 0.55);
}

.shared-state p {
  margin: 0;
}

.song-card {
  background: rgba(13, 44, 70, 0.78);
  border: 1px solid #214561;
  border-radius: 14px;
  margin-bottom: 10px;
  overflow: hidden;
}

.song-card-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 13px 16px;
  background: transparent;
  border: 0;
  color: inherit;
  text-align: left;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
  transition: background 0.15s ease;
}

.song-card-head:hover {
  background: rgba(255, 255, 255, 0.05);
}

.song-card-head:focus-visible {
  outline: 2px solid rgba(195, 163, 91, 0.5);
  outline-offset: -2px;
}

.song-order {
  flex: none;
  width: 28px;
  text-align: center;
  font-weight: 800;
  color: #c3a35b;
}

.song-copy {
  flex: 1;
  min-width: 0;
  display: grid;
  gap: 2px;
}

.song-copy strong {
  font-size: 1rem;
  line-height: 1.25;
}

.song-copy small {
  color: #9fb4c3;
  font-size: 0.8rem;
}

.song-chips {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
  justify-content: flex-end;
}

.chip {
  padding: 2px 9px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  white-space: nowrap;
  color: #b8c8d4;
  background: rgba(255, 255, 255, 0.07);
  border: 1px solid rgba(255, 255, 255, 0.12);
}

.chip--key {
  color: #72c8f0;
  background: rgba(8, 127, 189, 0.14);
  border-color: rgba(114, 200, 240, 0.25);
}

.song-body {
  border-top: 1px solid #214561;
  padding: 14px 16px 16px;
}

.song-section + .song-section {
  margin-top: 16px;
}

.section-label {
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #dfc37d;
  margin-bottom: 8px;
}

.song-line + .song-line {
  margin-top: 8px;
}

.line-chords {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.86rem;
  color: #72c8f0;
  white-space: pre-wrap;
  margin-bottom: 2px;
}

.line-lyrics {
  font-size: 0.95rem;
  line-height: 1.4;
  white-space: pre-wrap;
}

.no-lyrics {
  margin: 0;
  color: #9fb4c3;
  font-size: 0.88rem;
}

.shared-footer {
  text-align: center;
  margin-top: 22px;
  color: #7d93a8;
  font-size: 0.78rem;
  letter-spacing: 0.04em;
}

@media (max-width: 560px) {
  .song-chips {
    display: none;
  }
}

@media print {
  .shared-page {
    background: #ffffff !important;
    color: #000000 !important;
    padding: 0;
    min-height: auto;
  }

  .print-btn {
    display: none !important;
  }

  .shared-kicker,
  .shared-meta,
  .shared-footer {
    color: #444444 !important;
  }

  .shared-title {
    color: #000000 !important;
  }

  .song-card {
    background: transparent !important;
    border: 1px solid #bbbbbb;
    margin-bottom: 12px;
  }

  .song-card-head {
    color: #000000 !important;
    cursor: default;
    break-after: avoid;
  }

  .song-card-head:hover {
    background: transparent !important;
  }

  .song-order {
    color: #000000 !important;
  }

  .song-copy strong {
    color: #000000 !important;
  }

  .song-copy small {
    color: #444444 !important;
  }

  .chip {
    color: #000000 !important;
    background: none !important;
    border-color: #999999 !important;
  }

  .chip--key {
    color: #000000 !important;
  }

  .song-body {
    border-top: 1px solid #cccccc !important;
  }

  .section-label {
    color: #000000 !important;
  }

  .line-chords {
    color: #0000aa !important;
  }

  .line-lyrics {
    color: #000000 !important;
  }

  .no-lyrics {
    color: #444444 !important;
  }
}
</style>
