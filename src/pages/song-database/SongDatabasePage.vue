<template>
  <q-page>
    <div class="screen-container">
      <div class="screen-header">
        <div>
          <h1 class="screen-title">Song Library</h1>
          <p class="screen-subtitle">
            {{ filteredSongs.length }} of {{ store.songs.length }}
            {{ store.songs.length === 1 ? 'song' : 'songs' }}
          </p>
        </div>
        <div class="header-actions">
          <q-btn
            outline
            color="secondary"
            icon="download"
            label="Export Excel"
            no-caps
            :disable="!filteredSongs.length"
            @click="exportSongs"
          />
          <q-btn
            outline
            color="secondary"
            icon="upload_file"
            label="Import Excel"
            no-caps
            @click="importOpen = true"
          />
          <q-btn color="primary" icon="add" label="Add Song" no-caps @click="openCreate" />
        </div>
      </div>

      <div class="toolbar dark-panel q-mt-md">
        <q-input
          ref="searchInputRef"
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
          v-model="themeFilter"
          :options="['All', ...store.themes]"
          filled
          dark
          dense
          label="Theme"
        />
        <q-select
          v-model="keyFilter"
          :options="['All', ...keys]"
          filled
          dark
          dense
          label="Key"
        />
        <q-input
          v-model="bpmFilter"
          filled
          dark
          dense
          clearable
          label="BPM"
          placeholder="e.g. 76 or 75-105"
        />
      </div>

      <div v-if="selectedSongs.length" class="bulk-bar dark-panel q-mt-md" role="region" aria-label="Bulk actions">
        <div class="bulk-info">
          <q-icon name="check_circle" color="secondary" size="20px" />
          <span class="bulk-count">
            {{ selectedSongs.length }} {{ selectedSongs.length === 1 ? 'song' : 'songs' }} selected
          </span>
        </div>
        <div class="bulk-actions">
          <q-btn
            flat
            dense
            no-caps
            size="sm"
            color="grey-4"
            label="Clear"
            @click="selectedSongs = []"
          />
          <q-btn
            outline
            dense
            no-caps
            size="sm"
            color="secondary"
            icon="download"
            label="Export Selected"
            @click="exportSelected"
          />
          <q-btn
            unelevated
            dense
            no-caps
            size="sm"
            color="negative"
            icon="delete_sweep"
            label="Delete Selected"
            @click="confirmBulkDelete"
          />
        </div>
      </div>

      <template v-if="filteredSongs.length">
        <q-table
          class="song-table desktop-table dark-panel q-mt-md"
          :rows="filteredSongs"
          :columns="columns"
          row-key="id"
          flat
          dark
          :pagination="{ rowsPerPage: 15 }"
          @row-click="handleRowClick"
        >
          <template #body-cell-select="props">
            <q-td :props="props" @click.stop>
              <q-checkbox
                :model-value="isSongSelected(props.row)"
                color="secondary"
                dense
                :aria-label="`Select ${props.row.title}`"
                @update:model-value="(checked) => toggleSongSelection(props.row, checked)"
              />
            </q-td>
          </template>
          <template #body-cell-themes="props">
            <q-td :props="props">
              <div class="theme-chips">
                <q-badge
                  v-for="theme in props.row.themes.slice(0, 2)"
                  :key="theme"
                  outline
                  color="secondary"
                  :label="theme"
                />
                <q-badge
                  v-if="props.row.themes.length > 2"
                  color="grey-8"
                  text-color="grey-3"
                  :label="`+${props.row.themes.length - 2}`"
                >
                  <q-tooltip>{{ props.row.themes.join(', ') }}</q-tooltip>
                </q-badge>
              </div>
            </q-td>
          </template>
          <template #body-cell-content="props">
            <q-td :props="props">
              <div class="theme-chips">
                <q-badge
                  :color="songHasLyrics(props.row) ? 'positive' : 'grey-7'"
                  :label="songHasLyrics(props.row) ? 'Lyrics' : 'No lyrics'"
                />
                <q-badge
                  :color="songHasChords(props.row) ? 'positive' : 'grey-7'"
                  :label="songHasChords(props.row) ? 'Chords' : 'No chords'"
                />
              </div>
            </q-td>
          </template>
          <template #body-cell-actions="props">
            <q-td :props="props" @click.stop>
              <div class="row-actions">
                <q-btn
                  flat
                  round
                  dense
                  color="secondary"
                  icon="visibility"
                  aria-label="View song details"
                  @click="openDetail(props.row)"
                >
                  <q-tooltip>Song details</q-tooltip>
                </q-btn>
                <q-btn
                  flat
                  round
                  dense
                  color="info"
                  icon="music_note"
                  aria-label="Open chord sheet"
                  @click="router.push({ path: '/chord-sheet', query: { songId: props.row.id } })"
                >
                  <q-tooltip>Open chord sheet</q-tooltip>
                </q-btn>
                <q-btn
                  flat
                  round
                  dense
                  icon="edit"
                  aria-label="Edit song"
                  @click="openEdit(props.row)"
                >
                  <q-tooltip>Edit</q-tooltip>
                </q-btn>
                <q-btn
                  flat
                  round
                  dense
                  color="negative"
                  icon="delete"
                  aria-label="Delete song"
                  @click="confirmDelete(props.row)"
                >
                  <q-tooltip>Delete</q-tooltip>
                </q-btn>
              </div>
            </q-td>
          </template>
        </q-table>

        <div class="mobile-song-list q-mt-md">
          <article
            v-for="song in filteredSongs"
            :key="song.id"
            class="mobile-song-card dark-panel"
            @click="openDetail(song)"
          >
            <div class="mobile-song-top">
              <q-checkbox
                :model-value="isSongSelected(song)"
                color="secondary"
                dense
                :aria-label="`Select ${song.title}`"
                @click.stop
                @update:model-value="(checked) => toggleSongSelection(song, checked)"
              />
              <div class="mobile-song-copy">
                <h2 class="mobile-song-title">{{ song.title }}</h2>
                <p class="mobile-song-artist">{{ song.artist || 'Unknown Artist' }}</p>
              </div>
              <span class="mobile-song-key">
                {{ song.originalKey }} · {{ song.bpm }} BPM
                <template v-if="songUsageMap.get(song.id)">
                  · {{ formatSongUsage(songUsageMap.get(song.id)) }}
                </template>
              </span>
            </div>

            <div class="mobile-song-bottom" @click.stop>
              <div class="theme-chips content-status-chips">
                <q-badge
                  :color="songHasLyrics(song) ? 'positive' : 'grey-7'"
                  :label="songHasLyrics(song) ? 'Lyrics' : 'No lyrics'"
                />
                <q-badge
                  :color="songHasChords(song) ? 'positive' : 'grey-7'"
                  :label="songHasChords(song) ? 'Chords' : 'No chords'"
                />
              </div>
              <div class="theme-chips">
                <q-badge
                  v-for="theme in song.themes.slice(0, 3)"
                  :key="theme"
                  outline
                  color="secondary"
                  :label="theme"
                />
              </div>
              <div class="row-actions">
                <q-btn
                  flat
                  round
                  dense
                  color="info"
                  icon="music_note"
                  aria-label="Open chord sheet"
                  @click="router.push({ path: '/chord-sheet', query: { songId: song.id } })"
                />
                <q-btn
                  flat
                  round
                  dense
                  icon="edit"
                  aria-label="Edit song"
                  @click="openEdit(song)"
                />
                <q-btn
                  flat
                  round
                  dense
                  color="negative"
                  icon="delete"
                  aria-label="Delete song"
                  @click="confirmDelete(song)"
                />
              </div>
            </div>
          </article>
        </div>
      </template>

      <div v-else class="dark-panel empty-panel q-mt-md">
        <q-icon name="search_off" size="36px" color="secondary" />
        <p class="q-ma-none">No songs match your current filters.</p>
        <q-btn
          v-if="search || themeFilter !== 'All' || keyFilter !== 'All' || bpmFilter"
          outline
          color="secondary"
          label="Clear filters"
          no-caps
          @click="
            search = '';
            themeFilter = 'All';
            keyFilter = 'All';
            bpmFilter = '';
          "
        />
      </div>
    </div>

    <q-dialog v-model="editorOpen">
      <q-card class="editor-card dark-dialog-card" dark>
        <q-card-section class="row items-center justify-between q-pb-sm">
          <div>
            <div class="text-h6">{{ editingId ? 'Edit Song' : 'Add Song' }}</div>
            <div v-if="draft.title" class="text-caption text-grey-4">
              {{ draft.title }}<span v-if="draft.artist"> — {{ draft.artist }}</span>
            </div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup aria-label="Close" />
        </q-card-section>

        <q-tabs
          v-model="editorTab"
          dense
          align="left"
          active-color="secondary"
          indicator-color="secondary"
          class="editor-tabs q-px-md"
        >
          <q-tab name="details" icon="tune" label="Details" no-caps />
          <q-tab
            name="sections"
            icon="format_list_bulleted"
            :label="`Sections (${draft.sections.length})`"
            no-caps
          />
          <q-tab
            name="charts"
            icon="music_note"
            :label="`Chord Charts (${draft.chordCharts?.length ?? 0})`"
            no-caps
          />
        </q-tabs>

        <q-separator dark />

        <q-card-section class="scroll editor-body q-pa-none">
          <q-tab-panels v-model="editorTab" animated class="bg-transparent">
            <q-tab-panel name="details" class="q-gutter-md">
              <div class="row q-col-gutter-sm">
                <div class="col-12 col-sm-7">
                  <q-input
                    v-model="draft.title"
                    filled
                    dark
                    dense
                    label="Song Title *"
                    :rules="[(v) => !!v?.trim() || 'Title is required']"
                  />
                </div>
                <div class="col-12 col-sm-5">
                  <q-input v-model="draft.artist" filled dark dense label="Artist" />
                </div>
              </div>

              <div class="row q-col-gutter-sm">
                <div class="col-6 col-sm-3">
                  <q-select
                    v-model="draft.originalKey"
                    :options="keys"
                    filled
                    dark
                    dense
                    label="Original Key"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model.number="draft.capo"
                    filled
                    dark
                    dense
                    type="number"
                    min="0"
                    max="12"
                    label="Capo"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-input
                    v-model.number="draft.bpm"
                    filled
                    dark
                    dense
                    type="number"
                    step="any"
                    min="20"
                    max="300"
                    label="BPM"
                  />
                </div>
                <div class="col-6 col-sm-3">
                  <q-select
                    v-model="draft.timeSignature"
                    :options="['4/4', '3/4', '6/8', '2/4', '12/8']"
                    filled
                    dark
                    dense
                    label="Time Sig."
                  />
                </div>
              </div>

              <div class="row q-col-gutter-sm">
                <div class="col-12 col-sm-3">
                  <q-select
                    v-model="draft.vocalRole"
                    :options="vocalRoles"
                    filled
                    dark
                    dense
                    use-input
                    clearable
                    new-value-mode="add-unique"
                    label="Vocal Role"
                  />
                </div>
                <div class="col-4 col-sm-3">
                  <q-select
                    v-model="draft.startIntensity"
                    :options="intensityLevels"
                    filled
                    dark
                    dense
                    use-input
                    clearable
                    new-value-mode="add-unique"
                    label="Start Intensity"
                  />
                </div>
                <div class="col-4 col-sm-3">
                  <q-select
                    v-model="draft.bridgeIntensity"
                    :options="intensityLevels"
                    filled
                    dark
                    dense
                    use-input
                    clearable
                    new-value-mode="add-unique"
                    label="Bridge Intensity"
                  />
                </div>
                <div class="col-4 col-sm-3">
                  <q-select
                    v-model="draft.endIntensity"
                    :options="intensityLevels"
                    filled
                    dark
                    dense
                    use-input
                    clearable
                    new-value-mode="add-unique"
                    label="End Intensity"
                  />
                </div>
              </div>

              <q-select
                v-model="draft.themes"
                :options="store.themes"
                filled
                dark
                dense
                multiple
                use-chips
                use-input
                new-value-mode="add-unique"
                label="Themes"
              />

              <q-input
                v-model="draft.lyricsRaw"
                filled
                dark
                dense
                type="textarea"
                :rows="5"
                label="Raw Lyrics"
                hint="Optional full lyrics text (auto-populated on Excel import)"
              />
            </q-tab-panel>

            <q-tab-panel name="sections" class="q-gutter-sm">
              <div class="row items-center justify-between q-mb-sm">
                <span class="text-subtitle2 text-grey-3">
                  Arrange song sections and lyrics
                </span>
                <div class="row items-center q-gutter-sm">
                  <q-checkbox
                    v-model="showInlineChords"
                    label="Inline Chords"
                    dark
                    dense
                  />
                  <q-btn
                    size="sm"
                    color="primary"
                    icon="add"
                    label="Add Section"
                    no-caps
                    @click="addSection"
                  />
                </div>
              </div>

              <div v-for="(section, sIndex) in draft.sections" :key="section.id" class="section-box">
                <div class="section-box-header">
                  <div class="section-title-inputs">
                    <q-select
                      v-model="section.type"
                      :options="sectionTypes"
                      filled
                      dark
                      dense
                      label="Section"
                      class="section-type-select"
                    />
                    <q-input
                      v-model="section.sectionLabel"
                      filled
                      dark
                      dense
                      label="Section Label"
                      class="section-label-input"
                    />
                  </div>
                  <div class="section-controls">
                    <q-btn
                      flat
                      dense
                      size="sm"
                      icon="add"
                      label="Line"
                      no-caps
                      color="info"
                      @click="addLine(section)"
                    />
                    <q-btn
                      flat
                      dense
                      round
                      icon="keyboard_arrow_up"
                      :disable="sIndex === 0"
                      aria-label="Move section up"
                      @click="moveSection(sIndex, -1)"
                    />
                    <q-btn
                      flat
                      dense
                      round
                      icon="keyboard_arrow_down"
                      :disable="sIndex === draft.sections.length - 1"
                      aria-label="Move section down"
                      @click="moveSection(sIndex, 1)"
                    />
                    <q-btn
                      flat
                      dense
                      round
                      color="negative"
                      icon="delete"
                      :disable="draft.sections.length <= 1"
                      aria-label="Remove section"
                      @click="removeSection(sIndex)"
                    />
                  </div>
                </div>

                <div
                  v-for="(line, lIndex) in section.content"
                  :key="lIndex"
                  class="line-row"
                  :class="{ 'line-row--lyrics-only': !showInlineChords }"
                >
                  <q-input
                    v-if="showInlineChords"
                    v-model="line.chords"
                    filled
                    dark
                    dense
                    label="Chords"
                    input-class="mono-input"
                  />
                  <q-input v-model="line.lyrics" filled dark dense label="Lyrics" />
                  <q-btn
                    flat
                    dense
                    round
                    color="negative"
                    icon="close"
                    :disable="section.content.length <= 1"
                    aria-label="Remove line"
                    @click="section.content.splice(lIndex, 1)"
                  />
                </div>
              </div>
            </q-tab-panel>

            <q-tab-panel name="charts" class="q-gutter-sm">
              <div class="row items-center justify-between q-mb-sm">
                <span class="text-subtitle2 text-grey-3">
                  Section chord progressions &amp; Nashville number degrees
                </span>
                <q-btn
                  size="sm"
                  color="secondary"
                  icon="add"
                  label="Add Chart"
                  no-caps
                  @click="addChordChart"
                />
              </div>

              <div v-if="!(draft.chordCharts?.length)" class="empty-charts-box">
                <q-icon name="queue_music" size="28px" color="secondary" />
                <span>No chord charts added yet. Click "Add Chart" to create one.</span>
              </div>

              <div
                v-for="(chart, cIndex) in draft.chordCharts ?? []"
                :key="chart.id"
                class="section-box"
              >
                <div class="row q-col-gutter-sm items-center">
                  <div class="col-6 col-sm-3">
                    <q-input v-model="chart.section" filled dark dense label="Section" />
                  </div>
                  <div class="col-3 col-sm-2">
                    <q-input v-model="chart.chartKey" filled dark dense label="Key" />
                  </div>
                  <div class="col-3 col-sm-2">
                    <q-input
                      v-model.number="chart.chordCount"
                      filled
                      dark
                      dense
                      type="number"
                      min="0"
                      label="Chords"
                    />
                  </div>
                  <div class="col-10 col-sm-4">
                    <q-input
                      v-model="chart.chordsResolved"
                      filled
                      dark
                      dense
                      label="Chords (e.g. G# | C# | Fm)"
                      input-class="mono-input"
                    />
                  </div>
                  <div class="col-2 col-sm-1 text-right">
                    <q-btn
                      flat
                      dense
                      round
                      color="negative"
                      icon="delete"
                      aria-label="Remove chord chart"
                      @click="removeChordChart(cIndex)"
                    />
                  </div>
                  <div class="col-12">
                    <q-input
                      v-model="chart.chordsSheetNotation"
                      filled
                      dark
                      dense
                      label="Degrees / Sheet Notation (e.g. 1 | 4 | 6 [m])"
                      input-class="mono-input"
                    />
                  </div>
                </div>
              </div>
            </q-tab-panel>
          </q-tab-panels>
        </q-card-section>

        <q-separator dark />

        <q-card-actions align="right" class="q-pa-md">
          <q-btn flat label="Cancel" no-caps v-close-popup />
          <q-btn color="primary" label="Save Song" no-caps :disable="!draft.title.trim()" @click="save" />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <q-dialog v-model="detailOpen">
      <q-card v-if="detailSong" class="editor-card dark-dialog-card" dark>
        <q-card-section class="row items-center justify-between">
          <div>
            <div class="text-h6">{{ detailSong.title }}</div>
            <div class="text-caption text-grey-4">
              {{ detailSong.artist || 'Unknown Artist' }} · Key {{ detailSong.originalKey }}
              <span v-if="detailSong.capo"> · Capo {{ detailSong.capo }}</span>
              · {{ detailSong.bpm }} BPM · {{ detailSong.timeSignature }}
            </div>
          </div>
          <q-btn flat round dense icon="close" v-close-popup aria-label="Close" />
        </q-card-section>

        <q-separator dark />

        <q-card-section class="q-gutter-md scroll editor-body">
          <div class="detail-meta-grid">
            <div class="detail-chip">
              <span class="detail-label">Vocal Role</span>
              <span>{{ detailSong.vocalRole || '—' }}</span>
            </div>
            <div class="detail-chip">
              <span class="detail-label">Start Intensity</span>
              <span>{{ detailSong.startIntensity || '—' }}</span>
            </div>
            <div class="detail-chip">
              <span class="detail-label">Bridge Intensity</span>
              <span>{{ detailSong.bridgeIntensity || '—' }}</span>
            </div>
            <div class="detail-chip">
              <span class="detail-label">End Intensity</span>
              <span>{{ detailSong.endIntensity || '—' }}</span>
            </div>
          </div>

          <div v-if="detailSong.themes.length" class="theme-chips">
            <q-badge
              v-for="theme in detailSong.themes"
              :key="theme"
              outline
              color="secondary"
              :label="theme"
            />
          </div>

          <div v-if="detailSong.chordCharts?.length" class="section-editor">
            <b>Chord Charts ({{ detailSong.chordCharts.length }})</b>
            <div v-for="chart in detailSong.chordCharts" :key="chart.id" class="section-box">
              <div class="row items-center justify-between q-mb-xs">
                <strong>{{ chart.section || `Chart ${chart.chartOrder}` }}</strong>
                <span class="text-caption text-grey-4">
                  Key {{ chart.chartKey || detailSong.originalKey }} · {{ chart.chordCount }} chords
                </span>
              </div>
              <div v-if="chart.chordsResolved" class="mono-block">
                {{ chart.chordsResolved }}
              </div>
              <pre v-if="chart.chordsSheetNotation" class="mono-pre">{{ chart.chordsSheetNotation }}</pre>
            </div>
          </div>

          <div v-if="detailSections.length" class="section-editor">
            <b>Lyric Sections ({{ detailSections.length }})</b>
            <div v-for="section in detailSections" :key="section.id" class="section-box">
              <div class="text-subtitle2 text-secondary q-mb-xs">
                {{ section.sectionLabel || section.type }}
              </div>
              <div v-for="(line, idx) in section.content" :key="idx" class="q-mb-xs">
                <div v-if="line.chords" class="mono-block text-info">{{ line.chords }}</div>
                <div>{{ line.lyrics }}</div>
              </div>
            </div>
          </div>

          <div v-if="detailSong.lyricsRaw" class="section-editor">
            <b>Raw Lyrics</b>
            <pre class="mono-pre">{{ detailSong.lyricsRaw }}</pre>
          </div>
        </q-card-section>

        <q-separator dark />

        <q-card-actions align="right" class="q-pa-md">
          <q-btn
            flat
            color="info"
            icon="music_note"
            label="Open Chord Sheet"
            no-caps
            @click="router.push({ path: '/chord-sheet', query: { songId: detailSong.id } })"
          />
          <q-btn
            color="primary"
            icon="edit"
            label="Edit Song"
            no-caps
            @click="
              detailOpen = false;
              openEdit(detailSong);
            "
          />
        </q-card-actions>
      </q-card>
    </q-dialog>

    <SongImportDialog v-model="importOpen" />
  </q-page>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import { QInput, useQuasar } from 'quasar';
import type { QTableColumn } from 'quasar';
import type { ChordChart, SetList, Song, SongSection } from '@/models/worship';
import { useWorshipStore } from '@/stores/worship';
import { exportSongsToExcel } from '@/utils/songExcel';
import { darkDialog } from '@/utils/darkDialog';
import { songHasChords, songHasLyrics } from '@/utils/songLyrics';
import { buildSongUsageMap, formatSongUsage } from '@/utils/songUsage';
import { matchesSongQuery, matchesSongKey, matchesSongBpm } from '@/utils/songSearch';
import { resolveLyricSections } from '@/utils/songLyrics';
import SongImportDialog from '@/components/SongImportDialog.vue';

const $q = useQuasar();
const router = useRouter();
const store = useWorshipStore();

const searchInputRef = ref<InstanceType<typeof QInput> | null>(null);
const selectedSongs = ref<Song[]>([]);
const search = ref('');
const themeFilter = ref('All');
const keyFilter = ref('All');
const bpmFilter = ref('');
const editorOpen = ref(false);
const editorTab = ref<'details' | 'sections' | 'charts'>('details');
const showInlineChords = ref(false);
const detailOpen = ref(false);
const detailSong = ref<Song | null>(null);
const detailSections = computed(() => (detailSong.value ? resolveLyricSections(detailSong.value) : []));
const importOpen = ref(false);
const editingId = ref('');

const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const vocalRoles = ['SOPRANO', 'ALTO', 'TENOR', 'ALTO-SOPRANO', 'TENOR-ALTO', 'BASS-TENOR'];
const intensityLevels = ['LOW', 'MID', 'HIGH'];
const sectionTypes: SongSection['type'][] = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Bridge',
  'Interlude',
  'Instrumental',
  'Outro',
  'Ending',
];

const draft = reactive<Song>(emptySong());

const columns: QTableColumn[] = [
  { name: 'select', label: '', field: 'id', align: 'left' },
  { name: 'title', label: 'Title', field: 'title', align: 'left', sortable: true },
  { name: 'artist', label: 'Artist', field: 'artist', align: 'left', sortable: true },
  { name: 'key', label: 'Key', field: 'originalKey', align: 'left', sortable: true },
  { name: 'bpm', label: 'BPM', field: 'bpm', align: 'left', sortable: true },
  { name: 'content', label: 'Content', field: 'id', align: 'left' },
  { name: 'time', label: 'Time', field: 'timeSignature', align: 'left' },
  { name: 'vocalRole', label: 'Vocal', field: (row: Song) => row.vocalRole || '—', align: 'left' },
  {
    name: 'usage',
    label: 'Used',
    field: (row: Song) => formatSongUsage(songUsageMap.value.get(row.id)),
    align: 'left',
    sortable: true,
    sort: (_a: string, _b: string, rowA: Song, rowB: Song) =>
      (songUsageMap.value.get(rowA.id)?.count ?? 0) - (songUsageMap.value.get(rowB.id)?.count ?? 0),
  },
  { name: 'themes', label: 'Themes', field: 'themes', align: 'left' },
  { name: 'actions', label: '', field: 'id', align: 'right' },
];

const songUsageMap = computed(() => buildSongUsageMap(store.setLists));

const filteredSongs = computed(() => {
  const query = search.value || '';
  const targetTheme = themeFilter.value.trim().toLowerCase();
  const targetKey = keyFilter.value.trim().toLowerCase();
  const targetBpm = bpmFilter.value.trim();
  return store.songs.filter((song) => {
    const matchesText = matchesSongQuery(song, query);
    const matchesTheme =
      themeFilter.value === 'All' ||
      song.themes.some((item) => item.trim().toLowerCase() === targetTheme);
    const matchesKey = keyFilter.value === 'All' || matchesSongKey(song, targetKey);
    const matchesBpm = bpmFilter.value === '' || matchesSongBpm(song, targetBpm);
    return matchesText && matchesTheme && matchesKey && matchesBpm;
  });
});

function emptySong(): Song {
  const now = new Date().toISOString();
  return {
    id: '',
    title: '',
    artist: '',
    originalKey: 'C',
    capo: 0,
    bpm: 76,
    timeSignature: '4/4',
    vocalRole: '',
    startIntensity: '',
    bridgeIntensity: '',
    endIntensity: '',
    themes: [],
    lyricsRaw: '',
    sections: [],
    chordCharts: [],
    createdAt: now,
    updatedAt: now,
  };
}

function newSection(order: number): SongSection {
  return {
    id: `section-${Date.now()}-${order}`,
    type: 'Verse',
    sectionLabel: '',
    order,
    content: [{ lyrics: '', chords: '' }],
  };
}

function addChordChart(): void {
  if (!draft.chordCharts) draft.chordCharts = [];
  const nextOrder = draft.chordCharts.length + 1;
  const chart: ChordChart = {
    id: `chart-${Date.now()}-${nextOrder}`,
    chartOrder: nextOrder,
    section: '',
    chartKey: draft.originalKey || 'C',
    chordCount: 0,
    chordsResolved: '',
    chordsSheetNotation: '',
  };
  draft.chordCharts.push(chart);
}

function removeChordChart(index: number): void {
  if (!draft.chordCharts) return;
  draft.chordCharts.splice(index, 1);
  draft.chordCharts.forEach((chart, idx) => {
    chart.chartOrder = idx + 1;
  });
}

function openDetail(song: Song): void {
  detailSong.value = song;
  detailOpen.value = true;
}

function openCreate(): void {
  Object.assign(draft, emptySong());
  draft.id = `song-${Date.now()}`;
  editingId.value = '';
  draft.sections = [newSection(1)];
  showInlineChords.value = true;
  editorTab.value = 'details';
  editorOpen.value = true;
}

function openEdit(song: Song): void {
  Object.assign(draft, emptySong(), JSON.parse(JSON.stringify(song)) as Song);
  if (!draft.sections.length) {
    draft.sections = [newSection(1)];
  }
  if (!draft.chordCharts) {
    draft.chordCharts = [];
  }
  showInlineChords.value = draft.sections.some((section) =>
    section.content.some((line) => Boolean(line.chords.trim())),
  );
  editingId.value = song.id;
  editorTab.value = 'details';
  editorOpen.value = true;
}

function addSection(): void {
  draft.sections.push(newSection(draft.sections.length + 1));
}

function removeSection(index: number): void {
  if (draft.sections.length <= 1) return;
  draft.sections.splice(index, 1);
  draft.sections.forEach((section, sectionIndex) => {
    section.order = sectionIndex + 1;
  });
}

function addLine(section: SongSection): void {
  section.content.push({ lyrics: '', chords: '' });
}

function moveSection(index: number, delta: number): void {
  const target = index + delta;
  if (target < 0 || target >= draft.sections.length) return;
  const [item] = draft.sections.splice(index, 1);
  if (!item) return;
  draft.sections.splice(target, 0, item);
  draft.sections.forEach((section, sectionIndex) => {
    section.order = sectionIndex + 1;
  });
}

function save(): void {
  draft.title = draft.title.trim();
  draft.artist = (draft.artist ?? '').trim();
  const rawCapo = Number(draft.capo);
  draft.capo = Number.isFinite(rawCapo) ? Math.min(12, Math.max(0, Math.round(rawCapo))) : 0;
  const rawBpm = Number(draft.bpm);
  draft.bpm = Number.isFinite(rawBpm) ? Math.min(300, Math.max(20, Math.round(rawBpm * 100) / 100)) : 76;
  draft.vocalRole = draft.vocalRole || '';
  draft.startIntensity = draft.startIntensity || '';
  draft.bridgeIntensity = draft.bridgeIntensity || '';
  draft.endIntensity = draft.endIntensity || '';
  draft.lyricsRaw = draft.lyricsRaw || '';
  draft.updatedAt = new Date().toISOString();
  store.saveSong(JSON.parse(JSON.stringify(draft)) as Song);
  editorOpen.value = false;
  $q.notify({
    type: 'positive',
    message: editingId.value ? 'Song updated' : 'Song added to library',
  });
}

function exportSongs(): void {
  if (!filteredSongs.value.length) return;
  exportSongsToExcel(filteredSongs.value);
  $q.notify({
    type: 'positive',
    message: `Exported ${filteredSongs.value.length} ${filteredSongs.value.length === 1 ? 'song' : 'songs'} to Excel`,
  });
}

function setListsUsingSong(songId: string): SetList[] {
  return store.setLists.filter((setList) => setList.songs.some((entry) => entry.songId === songId));
}

function usageWarningMessage(setLists: SetList[]): string {
  const titles = setLists.map((setList) => `“${setList.title}”`).join(', ');
  if (setLists.length === 1) {
    return ` It is used in the set list ${titles}.`;
  }
  return ` It is used in ${setLists.length} set lists: ${titles}.`;
}

function confirmDelete(song: Song): void {
  const usingSetLists = setListsUsingSong(song.id);
  $q.dialog(
    darkDialog({
      title: 'Delete Song',
      message:
        `Delete "${song.title}" from your library?` +
        (usingSetLists.length ? usageWarningMessage(usingSetLists) : '') +
        ' This cannot be undone.',
      cancel: true,
      persistent: true,
    }),
  ).onOk(() => {
    store.deleteSong(song.id);
    $q.notify({ type: 'positive', message: 'Song deleted' });
  });
}

function confirmBulkDelete(): void {
  const count = selectedSongs.value.length;
  if (!count) return;

  const affectedSetLists = new Map<string, SetList>();
  for (const song of selectedSongs.value) {
    for (const setList of setListsUsingSong(song.id)) {
      affectedSetLists.set(setList.id, setList);
    }
  }
  const affected = [...affectedSetLists.values()];
  const listMessage = affected.length
    ? ` ${affected.length} set list${affected.length === 1 ? '' : 's'} reference${affected.length === 1 ? 's' : ''} these songs: ${affected
        .map((setList) => `“${setList.title}”`)
        .join(', ')}.`
    : '';

  $q.dialog(
    darkDialog({
      title: `Delete ${count} Song${count === 1 ? '' : 's'}`,
      message: `Delete ${count} selected song${count === 1 ? '' : 's'} from your library?${listMessage} This cannot be undone.`,
      cancel: true,
      persistent: true,
      ok: { label: 'Delete', color: 'negative', unelevated: true },
    }),
  ).onOk(() => {
    for (const song of selectedSongs.value) {
      store.deleteSong(song.id);
    }
    selectedSongs.value = [];
    $q.notify({
      type: 'positive',
      message: `${count} song${count === 1 ? '' : 's'} deleted`,
    });
  });
}

function exportSelected(): void {
  if (!selectedSongs.value.length) return;
  exportSongsToExcel(selectedSongs.value);
  $q.notify({
    type: 'positive',
    message: `Exported ${selectedSongs.value.length} selected ${selectedSongs.value.length === 1 ? 'song' : 'songs'} to Excel`,
  });
}

function handleRowClick(evt: Event, row: Song): void {
  const target = evt.target as HTMLElement | null;
  if (target?.closest('.q-checkbox, .q-checkbox__inner')) return;
  openDetail(row);
}

function toggleSongSelection(song: Song, checked: boolean): void {
  if (checked) {
    if (!selectedSongs.value.some((item) => item.id === song.id)) {
      selectedSongs.value = [...selectedSongs.value, song];
    }
  } else {
    selectedSongs.value = selectedSongs.value.filter((item) => item.id !== song.id);
  }
}

function isSongSelected(song: Song): boolean {
  return selectedSongs.value.some((item) => item.id === song.id);
}

function handleKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  const isTyping =
    target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;
  if (event.key === '/' && !isTyping) {
    event.preventDefault();
    searchInputRef.value?.focus();
  }
}

onMounted(() => window.addEventListener('keydown', handleKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', handleKeydown));
</script>

<style scoped>
.header-actions {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}

.toolbar {
  display: grid;
  grid-template-columns: 2fr repeat(3, minmax(110px, 1fr));
  gap: 12px;
  padding: 12px;
}

.bulk-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  flex-wrap: wrap;
  padding: 8px 12px;
}

.bulk-info {
  display: flex;
  align-items: center;
  gap: 8px;
}

.bulk-count {
  font-size: 0.86rem;
  font-weight: 700;
  color: #f0d995;
}

.bulk-actions {
  display: flex;
  align-items: center;
  gap: 6px;
  flex-wrap: wrap;
}

.mobile-song-top .q-checkbox {
  flex: none;
  margin-top: 1px;
}

.song-table {
  background: #0d2c46;
}

.song-table :deep(.q-table__middle) {
  overflow-x: auto;
}

.song-table :deep(th),
.song-table :deep(td) {
  padding: 10px 10px;
}

.song-table :deep(td:nth-child(2)),
.song-table :deep(td:nth-child(3)) {
  white-space: normal;
  min-width: 130px;
  max-width: 220px;
}

.mobile-song-list {
  display: none;
}

.mobile-song-card {
  padding: 14px 16px;
  display: grid;
  gap: 10px;
  cursor: pointer;
  -webkit-tap-highlight-color: transparent;
}

.mobile-song-top {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.mobile-song-copy {
  min-width: 0;
}

.mobile-song-title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  line-height: 1.25;
  color: #f4f8fb;
}

.mobile-song-artist {
  margin: 2px 0 0;
  font-size: 0.84rem;
  color: #9fb4c3;
}

.mobile-song-key {
  flex: none;
  font-size: 0.75rem;
  font-weight: 600;
  color: #72c8f0;
  background: rgba(8, 127, 189, 0.14);
  border: 1px solid rgba(114, 200, 240, 0.25);
  border-radius: 999px;
  padding: 3px 9px;
  white-space: nowrap;
}

.mobile-song-bottom {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.song-table :deep(tbody tr) {
  cursor: pointer;
}

.theme-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.content-status-chips {
  flex-basis: 100%;
}

.row-actions {
  display: flex;
  justify-content: flex-end;
  gap: 2px;
  flex-wrap: nowrap;
  white-space: nowrap;
}

.editor-card {
  width: min(920px, 95vw);
  max-width: min(920px, 95vw) !important;
}

.editor-tabs {
  border-bottom: 1px solid #214561;
}

.editor-body {
  max-height: 68vh;
}

.empty-charts-box {
  background: rgba(7, 29, 48, 0.55);
  border: 1px dashed #214561;
  border-radius: 10px;
  padding: 24px;
  text-align: center;
  color: #9fb4c3;
  display: grid;
  justify-items: center;
  gap: 8px;
}

.section-editor {
  border-top: 1px solid #214561;
  padding-top: 14px;
}

.section-box {
  background: rgba(7, 29, 48, 0.55);
  border: 1px solid #214561;
  border-radius: 10px;
  padding: 12px;
  margin-top: 10px;
}

.section-box-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 10px;
  flex-wrap: wrap;
}

.section-title-inputs {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.section-type-select {
  min-width: 150px;
}

.section-label-input {
  min-width: 170px;
}

.detail-meta-grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 8px;
}

.detail-chip {
  background: rgba(7, 29, 48, 0.65);
  border: 1px solid #214561;
  border-radius: 8px;
  padding: 8px 10px;
  display: grid;
  gap: 2px;
}

.detail-label {
  font-size: 0.72rem;
  color: #9fb4c3;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.mono-block {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.88rem;
}

.mono-pre {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-size: 0.85rem;
  white-space: pre-wrap;
  margin: 6px 0 0;
  color: #d6e4ef;
}

.section-controls {
  display: flex;
  align-items: center;
  gap: 4px;
}

.line-row {
  display: grid;
  grid-template-columns: 1fr 1.5fr auto;
  gap: 8px;
  align-items: center;
  margin-top: 8px;
}

.line-row--lyrics-only {
  grid-template-columns: 1fr auto;
}

:deep(.mono-input) {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
}

@media (max-width: 760px) {
  .desktop-table {
    display: none;
  }

  .mobile-song-list {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 10px;
  }
}

@media (max-width: 700px) {
  .toolbar {
    grid-template-columns: minmax(0, 1fr);
  }

  .line-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
