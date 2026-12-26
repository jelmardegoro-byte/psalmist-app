<template>
  <q-page>
    <div class="screen-container">
      <div class="screen-header">
        <div>
          <h1 class="screen-title">Set List Builder</h1>
          <p class="screen-subtitle">Filter your library and arrange songs, keys, and capos for service.</p>
        </div>
      </div>

      <div class="builder-grid q-mt-md">
        <div class="dark-panel filter-panel">
          <div class="panel-heading">
            <h2>Song Library</h2>
            <q-btn
              v-if="hasActiveFilters"
              flat
              dense
              no-caps
              size="sm"
              color="secondary"
              label="Clear filters"
              @click="clearFilters"
            />
          </div>

          <div class="filter-fields">
            <q-input
              v-model="search"
              filled
              dark
              dense
              clearable
              label="Search title, artist, or lyrics"
            >
              <template #prepend><q-icon name="search" /></template>
            </q-input>
            <q-select
              v-model="theme"
              :options="['All', ...store.themes]"
              filled
              dark
              dense
              label="Theme"
            />
            <div class="row q-col-gutter-sm">
              <div class="col-6">
                <q-select
                  v-model="keyFilter"
                  :options="['All', ...keys]"
                  filled
                  dark
                  dense
                  label="Key"
                />
              </div>
              <div class="col-6">
                <q-select
                  v-model="timeSignature"
                  :options="['All', '4/4', '3/4', '6/8', '2/4', '12/8']"
                  filled
                  dark
                  dense
                  label="Time Sig."
                />
              </div>
            </div>
            <q-select
              v-model="tempoFilter"
              :options="tempoOptions"
              emit-value
              map-options
              filled
              dark
              dense
              label="Tempo"
            />
          </div>

          <div class="results-count">
            Showing {{ filteredSongs.length }} of {{ store.songs.length }} songs
          </div>

          <div v-if="filteredSongs.length" class="song-results">
            <button
              v-for="song in filteredSongs"
              :key="song.id"
              type="button"
              class="song-result"
              @click="addSong(song)"
            >
              <span class="song-info">
                <b>{{ song.title }}</b>
                <small>{{ song.artist || 'Unknown Artist' }} · {{ song.originalKey }} · {{ song.bpm }} BPM</small>
                <span
                  v-if="!songHasLyrics(song) || !songHasChords(song)"
                  class="row items-center q-gutter-xs q-mt-xs"
                >
                  <q-badge
                    v-if="!songHasLyrics(song)"
                    color="grey-8"
                    text-color="amber-3"
                    label="No lyrics"
                  />
                  <q-badge
                    v-if="!songHasChords(song)"
                    color="grey-8"
                    text-color="amber-3"
                    label="No chords"
                  />
                </span>
              </span>
              <span class="song-add">
                <q-badge
                  v-if="entryCount(song.id) > 0"
                  color="secondary"
                  text-color="dark"
                  :label="`${entryCount(song.id)} in list`"
                />
                <q-icon name="add_circle" size="22px" color="primary" />
              </span>
            </button>
          </div>
          <div v-else class="empty-results">
            No songs match these filters.
          </div>
        </div>

        <div class="dark-panel setlist-panel">
          <div class="panel-heading">
            <h2>Set List ({{ entries.length }} {{ entries.length === 1 ? 'song' : 'songs' }})</h2>
            <q-btn
              v-if="entries.length"
              flat
              dense
              no-caps
              color="negative"
              icon="delete_sweep"
              label="Clear"
              @click="clearSetList"
            />
          </div>

          <div class="row q-col-gutter-sm q-mb-md">
            <div class="col-12 col-sm-5">
              <q-input v-model="title" filled dark dense label="Set List Title" />
            </div>
            <div class="col-12 col-sm-3">
              <q-input v-model="serviceDate" filled dark dense type="date" label="Service Date" />
            </div>
            <div class="col-12 col-sm-4">
              <q-select
                v-model="serviceType"
                :options="['Sunday Worship', 'Prayer Meeting', 'Youth Service', 'Special Service', 'Rehearsal']"
                filled
                dark
                dense
                label="Service Type"
              />
            </div>
          </div>

          <div v-if="!entries.length" class="empty-state">
            <q-icon name="playlist_add" size="34px" color="secondary" />
            <p class="q-ma-none">Click any song on the left to add it to this set list.</p>
          </div>

          <div
            v-for="(entry, index) in entries"
            :key="`${entry.songId}-${index}`"
            class="setlist-row"
          >
            <b class="order">{{ index + 1 }}</b>
            <div class="entry-name">
              <b>{{ songById(entry.songId)?.title || 'Unknown Song' }}</b>
              <small>{{ songById(entry.songId)?.artist }}</small>
            </div>
            <q-select v-model="entry.selectedKey" :options="keys" filled dark dense label="Key" />
            <q-select
              v-model="entry.capo"
              :options="[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]"
              filled
              dark
              dense
              label="Capo"
            />
            <div class="entry-actions">
              <q-btn
                flat
                round
                dense
                icon="keyboard_arrow_up"
                :disable="index === 0"
                aria-label="Move up"
                @click="moveEntry(index, -1)"
              />
              <q-btn
                flat
                round
                dense
                icon="keyboard_arrow_down"
                :disable="index === entries.length - 1"
                aria-label="Move down"
                @click="moveEntry(index, 1)"
              />
              <q-btn
                flat
                round
                dense
                color="negative"
                icon="close"
                aria-label="Remove song"
                @click="removeEntry(index)"
              />
            </div>
          </div>

          <div class="action-row">
            <q-btn
              outline
              no-caps
              color="secondary"
              icon="visibility"
              label="Preview Set List"
              :disable="!entries.length"
              @click="previewOpen = true"
            />
            <span class="share-btn-wrap">
              <q-btn
                outline
                no-caps
                color="secondary"
                icon="share"
                label="Share"
                :disable="!editingSetListId || !entries.length"
                @click="shareDialogOpen = true"
              />
              <q-tooltip v-if="!editingSetListId">Save the set list first to share it</q-tooltip>
            </span>
            <q-btn
              color="positive"
              no-caps
              icon="save"
              :label="editingSetListId ? 'Update Set List' : 'Save Set List'"
              :disable="!entries.length || !title.trim()"
              @click="saveSetList"
            />
          </div>
        </div>
      </div>
    </div>

    <q-dialog v-model="previewOpen">
      <q-card class="dark-dialog-card preview-dialog" dark>
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="text-h6">{{ title || 'Set List Preview' }}</div>
            <div class="preview-meta">{{ serviceType }} · {{ serviceDate }}</div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup aria-label="Close" />
        </q-card-section>
        <q-separator dark />
        <q-card-section class="scroll" style="max-height: 60vh">
          <ol class="preview-list">
            <li v-for="(entry, index) in entries" :key="`${entry.songId}-${index}`" class="preview-item">
              <div>
                <strong>{{ songById(entry.songId)?.title || 'Unknown Song' }}</strong>
                <div class="preview-sub">
                  Key {{ entry.selectedKey }}
                  <span v-if="entry.capo > 0"> · Capo {{ entry.capo }}</span>
                  <span v-if="songById(entry.songId)?.bpm"> · {{ songById(entry.songId)?.bpm }} BPM</span>
                </div>
              </div>
              <q-btn
                flat
                dense
                round
                color="info"
                icon="music_note"
                aria-label="Open chord sheet"
                @click="
                  router.push({
                    path: '/chord-sheet',
                    query: { songId: entry.songId, key: entry.selectedKey, capo: String(entry.capo) },
                  })
                "
              >
                <q-tooltip>Open chord sheet</q-tooltip>
              </q-btn>
            </li>
          </ol>
        </q-card-section>
        <q-separator dark />
        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat no-caps label="Close" v-close-popup />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <ShareSetListDialog v-model="shareDialogOpen" :set-list="shareableSetList" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { SetList, SetListSong, Song } from '@/models/worship';
import { useWorshipStore } from '@/stores/worship';
import { semitoneDifference } from '@/utils/chords';
import { darkDialog } from '@/utils/darkDialog';
import { songHasChords, songHasLyrics } from '@/utils/songLyrics';
import { matchesSongQuery } from '@/utils/songSearch';
import ShareSetListDialog from '@/components/ShareSetListDialog.vue';

const $q = useQuasar();
const route = useRoute();
const router = useRouter();
const store = useWorshipStore();

const theme = ref('All');
const timeSignature = ref('All');
const keyFilter = ref('All');
const tempoFilter = ref<'all' | 'slow' | 'medium' | 'fast'>('all');
const search = ref('');

const tempoOptions = [
  { label: 'All Tempos', value: 'all' },
  { label: 'Slow (< 75 BPM)', value: 'slow' },
  { label: 'Medium (75–105 BPM)', value: 'medium' },
  { label: 'Fast (> 105 BPM)', value: 'fast' },
];

const title = ref('Sunday Worship');
const serviceDate = ref(new Date().toISOString().slice(0, 10));
const serviceType = ref('Sunday Worship');
const entries = ref<SetListSong[]>([]);
const previewOpen = ref(false);
const editingSetListId = ref<string | null>(null);
const editingCreatedAt = ref<string | null>(null);
const shareDialogOpen = ref(false);

const shareableSetList = computed<SetList | null>(() => {
  if (!editingSetListId.value) return null;
  const now = new Date().toISOString();
  return {
    id: editingSetListId.value,
    title: title.value.trim() || 'Untitled Set List',
    serviceDate: serviceDate.value,
    serviceType: serviceType.value,
    songs: entries.value.map((entry) => ({ ...entry })),
    createdAt: editingCreatedAt.value ?? now,
    updatedAt: now,
  };
});

const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];

const hasActiveFilters = computed(
  () =>
    theme.value !== 'All' ||
    timeSignature.value !== 'All' ||
    keyFilter.value !== 'All' ||
    tempoFilter.value !== 'all' ||
    !!search.value.trim(),
);

function matchesTempo(bpm: number): boolean {
  if (tempoFilter.value === 'slow') return bpm < 75;
  if (tempoFilter.value === 'medium') return bpm >= 75 && bpm <= 105;
  if (tempoFilter.value === 'fast') return bpm > 105;
  return true;
}

const filteredSongs = computed(() => {
  const query = search.value || '';
  const targetTheme = theme.value.trim().toLowerCase();
  return store.songs.filter(
    (song) =>
      (theme.value === 'All' ||
        song.themes.some((item) => item.trim().toLowerCase() === targetTheme)) &&
      (timeSignature.value === 'All' || song.timeSignature === timeSignature.value) &&
      (keyFilter.value === 'All' || semitoneDifference(song.originalKey, keyFilter.value) === 0) &&
      matchesTempo(song.bpm) &&
      matchesSongQuery(song, query),
  );
});

onMounted(() => {
  const setListId =
    typeof route.query.setListId === 'string'
      ? route.query.setListId
      : typeof route.query.reuse === 'string'
        ? route.query.reuse
        : null;

  if (setListId) {
    const existing = store.setLists.find((item) => item.id === setListId);
    if (existing) {
      const isReuse = typeof route.query.reuse === 'string';
      editingSetListId.value = isReuse ? null : existing.id;
      editingCreatedAt.value = isReuse ? null : existing.createdAt;
      title.value = isReuse ? `${existing.title} (Reused)` : existing.title;
      serviceDate.value = isReuse ? new Date().toISOString().slice(0, 10) : existing.serviceDate;
      serviceType.value = existing.serviceType;
      entries.value = existing.songs
        .slice()
        .sort((a, b) => a.order - b.order)
        .map((s) => ({ ...s }));
      $q.notify({ type: 'info', message: `Loaded "${existing.title}" into builder` });
    }
  }
});

function clearFilters(): void {
  theme.value = 'All';
  timeSignature.value = 'All';
  keyFilter.value = 'All';
  tempoFilter.value = 'all';
  search.value = '';
}

function songById(id: string): Song | undefined {
  return store.songs.find((song) => song.id === id);
}

function entryCount(songId: string): number {
  return entries.value.filter((entry) => entry.songId === songId).length;
}

function addSong(song: Song): void {
  const duplicate = entries.value.some((entry) => entry.songId === song.id);
  if (duplicate) {
    $q.dialog(
      darkDialog({
        title: 'Duplicate Song',
        message: `"${song.title}" is already in this set list. Add it again?`,
        cancel: true,
      }),
    ).onOk(() => addEntry(song));
    return;
  }
  addEntry(song);
}

function addEntry(song: Song): void {
  entries.value.push({
    songId: song.id,
    order: entries.value.length + 1,
    selectedKey: song.originalKey,
    capo: song.capo,
  });
}

function renumber(): void {
  entries.value.forEach((entry, index) => {
    entry.order = index + 1;
  });
}

function removeEntry(index: number): void {
  entries.value.splice(index, 1);
  renumber();
}

function moveEntry(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= entries.value.length) return;
  const [item] = entries.value.splice(index, 1);
  if (item) entries.value.splice(target, 0, item);
  renumber();
}

function clearSetList(): void {
  if (!entries.value.length) return;
  $q.dialog(
    darkDialog({
      title: 'Clear Set List',
      message: 'Remove all songs from this set list?',
      cancel: true,
    }),
  ).onOk(() => {
    entries.value = [];
  });
}

function saveSetList(): void {
  const now = new Date().toISOString();
  const isUpdate = Boolean(editingSetListId.value);
  const setList: SetList = {
    id: editingSetListId.value ?? `setlist-${Date.now()}`,
    title: title.value.trim(),
    serviceDate: serviceDate.value,
    serviceType: serviceType.value,
    songs: JSON.parse(JSON.stringify(entries.value)) as SetListSong[],
    createdAt: editingCreatedAt.value ?? now,
    updatedAt: now,
  };
  editingSetListId.value = setList.id;
  editingCreatedAt.value = setList.createdAt;
  store.saveSetList(setList);
  $q.notify({
    type: 'positive',
    message: isUpdate ? 'Set list updated' : 'Set list saved to history',
    actions: [
      {
        label: 'Share',
        color: 'white',
        handler: () => {
          shareDialogOpen.value = true;
        },
      },
      {
        label: 'View History',
        color: 'white',
        handler: () => {
          void router.push('/history');
        },
      },
    ],
  });
}
</script>

<style scoped>
.builder-grid {
  display: grid;
  grid-template-columns: minmax(290px, 0.85fr) 1.6fr;
  gap: 16px;
  align-items: start;
}

.filter-panel,
.setlist-panel {
  padding: 18px;
}

.panel-heading {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 14px;
}

h2 {
  font-size: 1.1rem;
  font-weight: 700;
  margin: 0;
}

.filter-fields {
  display: grid;
  gap: 10px;
}

.results-count {
  margin-top: 12px;
  font-size: 0.8rem;
  color: #9fb4c3;
}

.song-results {
  max-height: 400px;
  overflow: auto;
  margin-top: 8px;
  scrollbar-width: thin;
  scrollbar-color: #2c587a transparent;
}

.song-result {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 10px;
  border: 0;
  border-bottom: 1px solid #214561;
  background: transparent;
  color: #f4f8fb;
  padding: 11px 8px;
  text-align: left;
  cursor: pointer;
  border-radius: 6px;
  transition: background 0.15s ease;
}

.song-result:hover {
  background: rgba(255, 255, 255, 0.05);
}

.song-info {
  min-width: 0;
}

.song-info b {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.song-info small,
.entry-name small {
  display: block;
  color: #9fb4c3;
}

.song-add {
  display: flex;
  align-items: center;
  gap: 8px;
  flex: none;
}

.empty-results {
  padding: 24px 12px;
  text-align: center;
  color: #9fb4c3;
  font-size: 0.9rem;
}

.empty-state {
  display: grid;
  justify-items: center;
  gap: 8px;
  text-align: center;
  color: #9fb4c3;
  padding: 36px 20px;
  border: 1px dashed #355975;
  border-radius: 10px;
}

.setlist-row {
  display: grid;
  grid-template-columns: 28px 1.4fr 115px 95px auto;
  gap: 8px;
  align-items: center;
  border-bottom: 1px solid #214561;
  padding: 10px 0;
}

.order {
  color: #c3a35b;
  text-align: center;
}

.entry-actions {
  display: flex;
}

.action-row {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  margin-top: 18px;
  flex-wrap: wrap;
}

.share-btn-wrap {
  display: inline-flex;
}

.preview-dialog {
  width: min(520px, 92vw);
}

.preview-meta {
  color: #9fb4c3;
  font-size: 0.85rem;
}

.preview-list {
  margin: 0;
  padding-left: 20px;
}

.preview-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 8px 0;
  border-bottom: 1px solid #214561;
}

.preview-item:last-child {
  border-bottom: 0;
}

.preview-sub {
  color: #72c8f0;
  font-size: 0.82rem;
}

@media (max-width: 900px) {
  .builder-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .song-results {
    max-height: 240px;
  }
}

@media (max-width: 620px) {
  .setlist-row {
    grid-template-columns: 24px minmax(0, 1fr) minmax(0, 1fr);
    row-gap: 10px;
  }

  .setlist-row .order {
    grid-row: 1;
    align-self: center;
  }

  .setlist-row .entry-name {
    grid-column: 2 / -1;
    grid-row: 1;
  }

  /* Key + Capo side-by-side on their own row */
  .setlist-row .entry-name + .q-select {
    grid-column: 2 / 3;
  }

  .setlist-row .entry-name + .q-select + .q-select {
    grid-column: 3 / 4;
  }

  .setlist-row .entry-actions {
    grid-column: 2 / -1;
    justify-content: flex-end;
  }
}
</style>
