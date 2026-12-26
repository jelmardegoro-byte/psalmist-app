<template>
  <q-page>
    <div class="screen-container">
      <div class="screen-header">
        <div>
          <h1 class="screen-title">Set List History</h1>
          <p class="screen-subtitle">
            {{ filtered.length }} of {{ store.setLists.length }} saved
            {{ store.setLists.length === 1 ? 'set list' : 'set lists' }}
          </p>
        </div>
        <q-btn color="primary" icon="playlist_add" label="New Set List" no-caps @click="router.push('/setlists')" />
      </div>

      <div class="filters dark-panel q-mt-md">
        <q-input v-model="dateFilter" filled dark dense clearable type="date" label="Service Date" />
        <q-select
          v-model="typeFilter"
          :options="['All', 'Sunday Worship', 'Prayer Meeting', 'Youth Service', 'Special Service', 'Rehearsal']"
          filled
          dark
          dense
          label="Service Type"
        />
      </div>

      <div v-if="filtered.length" class="history-grid q-mt-md">
        <article v-for="setList in filtered" :key="setList.id" class="history-card dark-panel">
          <div class="history-heading">
            <div>
              <h2>{{ setList.title }}</h2>
              <p>{{ setList.serviceType }} · {{ setList.serviceDate }}</p>
            </div>
            <q-btn flat round dense icon="more_horiz" aria-label="Set list actions">
              <q-menu dark>
                <q-list style="min-width: 150px">
                  <q-item clickable v-close-popup @click="reuse(setList)">
                    <q-item-section avatar><q-icon name="replay" /></q-item-section>
                    <q-item-section>Reuse</q-item-section>
                  </q-item>
                  <q-item clickable v-close-popup @click="duplicate(setList)">
                    <q-item-section avatar><q-icon name="content_copy" /></q-item-section>
                    <q-item-section>Duplicate</q-item-section>
                  </q-item>
                  <q-item clickable v-close-popup @click="openShare(setList)">
                    <q-item-section avatar><q-icon name="share" /></q-item-section>
                    <q-item-section>Share</q-item-section>
                  </q-item>
                  <q-separator dark />
                  <q-item clickable v-close-popup class="text-negative" @click="confirmDelete(setList)">
                    <q-item-section avatar><q-icon name="delete" color="negative" /></q-item-section>
                    <q-item-section>Delete</q-item-section>
                  </q-item>
                </q-list>
              </q-menu>
            </q-btn>
          </div>

          <ol class="song-list">
            <li
              v-for="(entry, index) in sortedSongs(setList)"
              :key="`${entry.songId}-${index}`"
            >
              <span><b class="song-order">{{ index + 1 }}.</b> {{ songName(entry.songId) }}</span>
              <span class="entry-meta">
                {{ entry.selectedKey }}<template v-if="entry.capo > 0"> · Capo {{ entry.capo }}</template>
                <template v-if="(songUsageMap.get(entry.songId)?.count ?? 0) > 1">
                  · {{ songUsageMap.get(entry.songId)!.count }}×
                </template>
              </span>
            </li>
          </ol>

          <div class="card-actions">
            <q-btn outline no-caps color="secondary" label="Open Details" @click="activeSetList = setList" />
            <q-btn flat no-caps color="secondary" icon="share" label="Share" @click="openShare(setList)" />
            <q-btn flat no-caps color="info" icon="replay" label="Reuse" @click="reuse(setList)" />
          </div>
        </article>
      </div>

      <div v-else class="dark-panel empty-panel q-mt-md">
        <q-icon name="history" size="36px" color="secondary" />
        <p class="q-ma-none">
          {{ store.setLists.length ? 'No saved set lists match your filters.' : 'No saved set lists yet.' }}
        </p>
        <q-btn
          v-if="dateFilter || typeFilter !== 'All'"
          outline
          no-caps
          color="secondary"
          label="Clear filters"
          @click="
            dateFilter = '';
            typeFilter = 'All';
          "
        />
        <q-btn
          v-else
          color="primary"
          no-caps
          icon="playlist_add"
          label="Build Your First Set List"
          @click="router.push('/setlists')"
        />
      </div>
    </div>

    <q-dialog :model-value="!!activeSetList" @update:model-value="(val) => { if (!val) activeSetList = null; }">
      <q-card v-if="activeSetList" class="dark-dialog-card details-dialog" dark>
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="text-h6">{{ activeSetList.title }}</div>
            <div class="details-meta">{{ activeSetList.serviceType }} · {{ activeSetList.serviceDate }}</div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup aria-label="Close" />
        </q-card-section>
        <q-separator dark />
        <q-card-section class="scroll" style="max-height: 60vh">
          <ol class="details-list">
            <li
              v-for="(entry, index) in sortedSongs(activeSetList)"
              :key="`${entry.songId}-${index}`"
              class="details-item"
            >
              <div>
                <strong>{{ index + 1 }}. {{ songName(entry.songId) }}</strong>
                <div class="entry-meta">
                  Key {{ entry.selectedKey }}
                  <span v-if="entry.capo > 0"> · Capo {{ entry.capo }}</span>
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
          <q-btn color="primary" no-caps icon="replay" label="Reuse in Builder" @click="reuse(activeSetList)" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <ShareSetListDialog v-model="shareDialogOpen" :set-list="shareTarget" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useRouter } from 'vue-router';
import { useQuasar } from 'quasar';
import type { SetList, SetListSong } from '@/models/worship';
import { unpublishSharedSetList } from '@/services/firestoreRepository';
import { useWorshipStore } from '@/stores/worship';
import { darkDialog } from '@/utils/darkDialog';
import { buildSongUsageMap } from '@/utils/songUsage';
import ShareSetListDialog from '@/components/ShareSetListDialog.vue';

const $q = useQuasar();
const router = useRouter();
const store = useWorshipStore();

const dateFilter = ref('');
const typeFilter = ref('All');
const activeSetList = ref<SetList | null>(null);
const shareDialogOpen = ref(false);
const shareTarget = ref<SetList | null>(null);
const songUsageMap = computed(() => buildSongUsageMap(store.setLists));

function openShare(setList: SetList): void {
  shareTarget.value = setList;
  shareDialogOpen.value = true;
}

const filtered = computed(() =>
  store.setLists.filter(
    (setList) =>
      (!dateFilter.value || setList.serviceDate === dateFilter.value) &&
      (typeFilter.value === 'All' || setList.serviceType === typeFilter.value),
  ),
);

function sortedSongs(setList: SetList): SetListSong[] {
  return setList.songs.slice().sort((a, b) => a.order - b.order);
}

function songName(id: string): string {
  return store.songs.find((song) => song.id === id)?.title || 'Unknown Song';
}

function duplicate(setList: SetList): void {
  const now = new Date().toISOString();
  store.saveSetList({
    ...(JSON.parse(JSON.stringify(setList)) as SetList),
    id: `setlist-${Date.now()}`,
    title: `${setList.title} (Copy)`,
    createdAt: now,
    updatedAt: now,
  });
  $q.notify({ type: 'positive', message: 'Set list duplicated' });
}

function reuse(setList: SetList): void {
  activeSetList.value = null;
  void router.push({ path: '/setlists', query: { reuse: setList.id } });
}

function confirmDelete(setList: SetList): void {
  $q.dialog(
    darkDialog({
      title: 'Delete Set List',
      message: `Delete "${setList.title}" from history?`,
      cancel: true,
      persistent: true,
    }),
  ).onOk(() => {
    store.deleteSetList(setList.id);
    void unpublishSharedSetList(setList.id).catch(() => undefined);
    $q.notify({ type: 'positive', message: 'Set list deleted' });
  });
}
</script>

<style scoped>
.filters {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  padding: 12px;
}

.history-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(260px, 1fr));
  gap: 16px;
}

.history-card {
  padding: 18px;
  display: flex;
  flex-direction: column;
}

.history-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.history-heading h2 {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 700;
}

.history-heading p {
  color: #9fb4c3;
  margin: 4px 0 12px;
  font-size: 0.88rem;
}

.song-list {
  list-style: none;
  padding-left: 0;
  margin: 0 0 16px;
  flex: 1;
}

.song-order {
  color: #c3a35b;
  margin-right: 4px;
}

.song-list li {
  margin: 7px 0;
  display: flex;
  justify-content: space-between;
  gap: 10px;
}

.entry-meta {
  color: #72c8f0;
  font-size: 0.84rem;
  white-space: nowrap;
}

.card-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}

.details-dialog {
  width: min(520px, 92vw);
}

.details-meta {
  color: #9fb4c3;
  font-size: 0.85rem;
}

.details-list {
  list-style: none;
  margin: 0;
  padding: 0;
}

.details-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 9px 0;
  border-bottom: 1px solid #214561;
}

.details-item:last-child {
  border-bottom: 0;
}

@media (max-width: 700px) {
  .filters,
  .history-grid {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
