<template>
  <q-page>
    <div class="screen-container">
      <div class="screen-header">
        <div>
          <h1 class="screen-title">Chord Sheet</h1>
          <p class="screen-subtitle">
            Transpose keys, view capo shifts, and follow clean lyrics and chords.
          </p>
        </div>
        <div v-if="song" class="size-controls" aria-label="Text size">
          <q-btn
            flat
            dense
            round
            icon="text_decrease"
            :disable="fontSize <= 13"
            aria-label="Decrease text size"
            @click="fontSize = Math.max(13, fontSize - 1)"
          />
          <span class="size-label">{{ fontSize }}px</span>
          <q-btn
            flat
            dense
            round
            icon="text_increase"
            :disable="fontSize >= 22"
            aria-label="Increase text size"
            @click="fontSize = Math.min(22, fontSize + 1)"
          />
          <q-btn
            dense
            no-caps
            unelevated
            :color="autoScroll.isScrolling.value ? 'primary' : 'grey-9'"
            :icon="autoScroll.isScrolling.value ? 'pause' : 'play_arrow'"
            :label="autoScroll.isScrolling.value ? 'Scrolling' : 'Auto-scroll'"
            class="q-ml-sm"
            @click="autoScroll.toggle()"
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
          >
            <q-tooltip>Auto-scroll speed</q-tooltip>
          </q-btn>
          <q-btn
            dense
            no-caps
            unelevated
            :color="metronome.isPlaying.value ? 'primary' : 'grey-9'"
            class="q-ml-xs metronome-btn"
            @click="metronome.toggle(metronome.bpm.value, song.timeSignature)"
          >
            <span
              class="beat-dot"
              :class="{
                active: metronome.isPlaying.value,
                accent: metronome.isPlaying.value && metronome.currentBeat.value === 1,
              }"
            />
            <span>{{ metronome.bpm.value }} BPM</span>
            <q-tooltip>Toggle metronome ({{ song.timeSignature }})</q-tooltip>
          </q-btn>
          <q-btn
            flat
            dense
            no-caps
            size="sm"
            color="grey-4"
            label="Tap"
            aria-label="Tap tempo"
            @click="metronome.tap()"
          >
            <q-tooltip>Tap tempo</q-tooltip>
          </q-btn>
          <q-btn
            dense
            no-caps
            unelevated
            color="secondary"
            text-color="dark"
            icon="print"
            label="Print"
            class="print-btn q-ml-xs"
            @click="printSheet"
          />
        </div>
      </div>

      <div v-if="!store.songs.length" class="dark-panel empty-panel q-mt-md">
        <q-icon name="library_music" size="40px" color="secondary" />
        <p class="q-ma-none">Your song library is empty. Add a song to view its chord sheet.</p>
        <q-btn color="primary" icon="add" label="Go to Song Library" no-caps @click="router.push('/songs')" />
      </div>

      <template v-else>
        <div class="controls dark-panel q-mt-md">
          <q-select
            v-model="selectedSongId"
            :options="filteredSongOptions"
            emit-value
            map-options
            use-input
            fill-input
            hide-selected
            input-debounce="0"
            options-dense
            filled
            dark
            dense
            label="Song"
            @filter="filterSongOptions"
          >
            <template #option="scope">
              <q-item v-bind="scope.itemProps">
                <q-item-section>
                  <q-item-label>{{ scope.opt.label }}</q-item-label>
                </q-item-section>
                <q-item-section
                  v-if="!scope.opt.hasLyrics || !scope.opt.hasChords"
                  side
                >
                  <div class="row items-center q-gutter-xs no-wrap">
                    <q-badge
                      v-if="!scope.opt.hasLyrics"
                      color="grey-8"
                      text-color="amber-3"
                      label="No lyrics"
                    />
                    <q-badge
                      v-if="!scope.opt.hasChords"
                      color="grey-8"
                      text-color="amber-3"
                      label="No chords"
                    />
                  </div>
                </q-item-section>
              </q-item>
            </template>
          </q-select>

          <div class="key-stepper">
            <q-btn
              flat
              dense
              round
              icon="remove"
              aria-label="Transpose down one semitone"
              @click="stepKey(-1)"
            />
            <q-select
              v-model="selectedKey"
              :options="keyOptions"
              filled
              dark
              dense
              label="Key"
              class="key-select"
            />
            <q-btn
              flat
              dense
              round
              icon="add"
              aria-label="Transpose up one semitone"
              @click="stepKey(1)"
            />
          </div>

          <q-select
            v-model="selectedCapo"
            :options="capoOptions"
            emit-value
            map-options
            filled
            dark
            dense
            label="Capo"
          />

          <div class="toggles">
            <q-checkbox v-model="showChords" label="Chords" dark dense />
            <q-checkbox v-model="showLyrics" label="Lyrics" dark dense />
            <q-checkbox v-model="showChordChart" label="Chord Chart" dark dense />
            <q-checkbox v-model="twoColumnStage" label="2-Col" dark dense class="stage-col-toggle" />
            <q-btn-toggle
              v-if="showChords && hasChartDegrees"
              v-model="chordViewMode"
              dense
              no-caps
              unelevated
              size="sm"
              toggle-color="primary"
              color="grey-9"
              text-color="grey-4"
              :options="[
                { label: 'Both', value: 'both' },
                { label: 'Chords', value: 'chords' },
                { label: 'Numbers', value: 'numbers' },
              ]"
            />
            <q-btn
              v-if="isTransposed"
              flat
              dense
              no-caps
              color="secondary"
              icon="restart_alt"
              label="Reset"
              @click="resetKey"
            />
          </div>
        </div>

        <div
          v-if="song"
          class="sheet-workspace q-mt-md"
          :class="{ 'sheet-workspace--with-chart': showChordChart }"
        >
          <aside v-if="showChordChart" class="chord-chart-panel dark-panel">
            <div class="chord-chart-title">
              <span>CHORD CHART</span>
              <span class="chord-chart-key-pill">Key {{ playKey }}</span>
            </div>
            <div v-if="selectedCapo > 0" class="capo-shift-banner">
              <q-icon name="swap_horiz" size="16px" color="secondary" />
              <span>
                Sounding <strong>{{ soundingKey }}</strong> · Capo {{ selectedCapo }} →
                <strong>{{ playKey }}</strong>
              </span>
            </div>
            <table class="chord-chart-table">
              <thead>
                <tr>
                  <th>Number</th>
                  <th>Bass</th>
                  <th>Under</th>
                </tr>
              </thead>
              <tbody>
                <tr v-for="row in chordChartRows" :key="row.number">
                  <td class="col-num">{{ row.number }}</td>
                  <td class="col-bass">{{ row.bass }}</td>
                  <td class="col-under">{{ row.underChord || '—' }}</td>
                </tr>
              </tbody>
            </table>
          </aside>

          <div class="sheet dark-panel">
            <div class="sheet-heading">
              <div>
                <h2>{{ song.title }}</h2>
                <p class="artist-line">
                  {{ song.artist || 'Unknown Artist' }}
                  <span class="dot">·</span>
                  {{ song.bpm }} BPM
                  <span class="dot">·</span>
                  {{ song.timeSignature }}
                  <span class="dot">·</span>
                  <span>Orig: {{ song.originalKey }}</span>
                  <span v-if="song.vocalRole" class="dot">·</span>
                  <span v-if="song.vocalRole">{{ song.vocalRole }}</span>
                </p>
                <div
                  v-if="song.startIntensity || song.bridgeIntensity || song.endIntensity"
                  class="intensity-pills q-mt-xs"
                >
                  <q-badge
                    v-if="song.startIntensity"
                    outline
                    color="secondary"
                    :label="`Start: ${song.startIntensity}`"
                  />
                  <q-badge
                    v-if="song.bridgeIntensity"
                    outline
                    color="secondary"
                    :label="`Bridge: ${song.bridgeIntensity}`"
                  />
                  <q-badge
                    v-if="song.endIntensity"
                    outline
                    color="secondary"
                    :label="`End: ${song.endIntensity}`"
                  />
                </div>
              </div>
              <div class="key-badge">
                <strong>Key {{ playKey }}</strong>
                <span v-if="selectedCapo > 0">
                  Capo {{ selectedCapo }} · Sound {{ soundingKey }}
                </span>
                <span v-else>No Capo</span>
              </div>
            </div>

            <div v-if="!showChords && !showLyrics" class="empty-panel q-mt-md">
              <p class="q-ma-none">Enable Chords or Lyrics above to display the sheet.</p>
            </div>

            <template v-else>
              <div v-if="showChords && unmappedChordCharts.length" class="intro-charts">
                <div
                  v-for="chart in unmappedChordCharts"
                  :key="chart.id"
                  class="chart-card"
                  :class="sectionToneClass(chart.section)"
                >
                  <div class="chart-card-header">
                    <strong>{{ chart.section || `Chart ${chart.chartOrder}` }}</strong>
                    <span>Key {{ playKey }}</span>
                  </div>
                  <div v-if="chartCells(chart).length" class="chord-cells">
                    <div
                      v-for="(cell, idx) in chartCells(chart)"
                      :key="idx"
                      class="chord-cell"
                    >
                      <span
                        v-if="showNumbers && cell.degree"
                        class="cell-degree"
                        :class="{ 'cell-degree--primary': !showLetterChords }"
                        :style="!showLetterChords ? { fontSize: `${fontSize}px` } : undefined"
                      >
                        {{ cell.degree }}
                      </span>
                      <span
                        v-if="showLetterChords"
                        class="cell-chord"
                        :style="{ fontSize: `${fontSize}px` }"
                      >
                        {{ cell.chord }}
                      </span>
                    </div>
                  </div>
                  <div
                    v-else-if="showLetterChords && chart.chordsResolved"
                    class="chords"
                    :style="{ fontSize: `${fontSize}px` }"
                  >
                    {{ transposeText(chart.chordsResolved, chart.chartKey) }}
                  </div>
                </div>
              </div>

              <div class="sheet-sections" :class="{ 'sheet-sections--two-col': twoColumnStage }">
                <section
                  v-for="section in sortedSections"
                  :key="section.id"
                  class="song-section"
                >
                <div class="section-heading-row">
                  <h3>{{ section.sectionLabel || section.type }}</h3>
                  <span v-if="showChords && chartForSection(section)" class="section-key-tag">
                    Key {{ playKey }}
                  </span>
                </div>

                <div
                  v-if="showChords && chartForSection(section)"
                  class="inline-section-chart"
                  :class="sectionToneClass(section.type)"
                >
                  <div
                    v-if="chartCells(chartForSection(section)!).length"
                    class="chord-cells"
                  >
                    <div
                      v-for="(cell, idx) in chartCells(chartForSection(section)!)"
                      :key="idx"
                      class="chord-cell"
                    >
                      <span
                        v-if="showNumbers && cell.degree"
                        class="cell-degree"
                        :class="{ 'cell-degree--primary': !showLetterChords }"
                        :style="!showLetterChords ? { fontSize: `${fontSize}px` } : undefined"
                      >
                        {{ cell.degree }}
                      </span>
                      <span
                        v-if="showLetterChords"
                        class="cell-chord"
                        :style="{ fontSize: `${fontSize}px` }"
                      >
                        {{ cell.chord }}
                      </span>
                    </div>
                  </div>
                  <template v-else>
                    <div
                      v-if="showLetterChords && chartForSection(section)?.chordsResolved"
                      class="chords"
                      :style="{ fontSize: `${fontSize}px` }"
                    >
                      {{
                        transposeText(
                          chartForSection(section)?.chordsResolved ?? '',
                          chartForSection(section)?.chartKey,
                        )
                      }}
                    </div>
                    <div
                      v-if="showNumbers && chartForSection(section)?.chordsSheetNotation"
                      class="chart-degrees"
                      :style="{ fontSize: `${Math.max(12, fontSize - 2)}px` }"
                    >
                      {{ chartForSection(section)?.chordsSheetNotation }}
                    </div>
                  </template>
                </div>

                <div
                  v-for="(line, index) in section.content"
                  :key="index"
                  class="chord-line"
                  :style="{ fontSize: `${fontSize}px` }"
                >
                  <div v-if="showChords && showLetterChords && line.chords" class="chords">
                    {{ transposeText(line.chords) }}
                  </div>
                  <div v-if="showLyrics" class="lyrics">{{ line.lyrics }}</div>
                </div>
                </section>
              </div>
            </template>
          </div>
        </div>
      </template>
    </div>
  </q-page>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useAutoScroll } from '@/composables/useAutoScroll';
import { useMetronome } from '@/composables/useMetronome';
import type { ChordChart, SongSection } from '@/models/worship';
import { useWorshipStore } from '@/stores/worship';
import { buildChordChartRows, semitoneDifference, shiftKey, transposeChord } from '@/utils/chords';
import { resolveLyricSections, songHasChords, songHasLyrics } from '@/utils/songLyrics';

const route = useRoute();
const router = useRouter();
const store = useWorshipStore();

const keys = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'];
const keyOptions = ['Use Source', ...keys];
const capoOptions = [
  { label: 'No Capo', value: 0 },
  ...Array.from({ length: 12 }, (_, idx) => ({
    label: `Capo ${idx + 1}`,
    value: idx + 1,
  })),
];

const initialSongId =
  typeof route.query.songId === 'string' && store.songs.some((s) => s.id === route.query.songId)
    ? route.query.songId
    : store.songs[0]?.id || '';

const selectedSongId = ref(initialSongId);
const song = computed(() => store.songs.find((item) => item.id === selectedSongId.value));
const initialKey =
  typeof route.query.key === 'string' && keys.includes(route.query.key)
    ? route.query.key
    : 'Use Source';
const initialCapo =
  typeof route.query.capo === 'string' && Number.isFinite(Number(route.query.capo))
    ? Math.min(12, Math.max(0, Math.round(Number(route.query.capo))))
    : song.value?.capo || 0;
const selectedKey = ref(initialKey);
const selectedCapo = ref(initialCapo);
const showChords = ref(true);
const showLyrics = ref(true);
const showChordChart = ref(true);
const twoColumnStage = ref(false);
const chordViewMode = ref<'both' | 'chords' | 'numbers'>('both');
const showLetterChords = computed(() => chordViewMode.value !== 'numbers');
const showNumbers = computed(() => chordViewMode.value !== 'chords');
const fontSize = ref(16);
const autoScroll = useAutoScroll();
const metronome = useMetronome(song.value?.bpm || 76);
const speedLabel = computed(() =>
  autoScroll.speed.value === 'slow'
    ? 'Slow'
    : autoScroll.speed.value === 'fast'
      ? 'Fast'
      : 'Med',
);

watch(
  () => song.value?.id,
  () => {
    autoScroll.stop();
    metronome.stop();
    if (song.value?.bpm) {
      metronome.setTempo(song.value.bpm, song.value.timeSignature);
    }
  },
);

const soundingKey = computed(() => {
  if (!song.value) return 'C';
  return selectedKey.value === 'Use Source' ? song.value.originalKey : selectedKey.value;
});

const playKey = computed(() => {
  const base = soundingKey.value;
  if (selectedCapo.value <= 0) return base;
  return shiftKey(base, -selectedCapo.value, base.includes('b'));
});

const chordChartRows = computed(() => buildChordChartRows(playKey.value));

const songFilter = ref('');

const songOptions = computed(() =>
  store.songs
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title))
    .map((item) => ({
      label: item.artist ? `${item.title} — ${item.artist}` : item.title,
      value: item.id,
      hasLyrics: songHasLyrics(item),
      hasChords: songHasChords(item),
    })),
);

const filteredSongOptions = computed(() => {
  const query = songFilter.value.trim().toLowerCase();
  if (!query) return songOptions.value;
  return songOptions.value.filter((opt) => opt.label.toLowerCase().includes(query));
});

function filterSongOptions(val: string, update: (fn: () => void) => void): void {
  update(() => {
    songFilter.value = val;
  });
}

const sortedSections = computed(() =>
  song.value
    ? resolveLyricSections(song.value)
        .slice()
        .sort((a, b) => a.order - b.order)
    : [],
);

const sortedChordCharts = computed(() =>
  song.value?.chordCharts
    ? song.value.chordCharts.slice().sort((a, b) => a.chartOrder - b.chartOrder)
    : [],
);

const hasChartDegrees = computed(() =>
  sortedChordCharts.value.some((chart) => Boolean(chart.chordsSheetNotation.trim())),
);

function normalizeSectionKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/\d+$/, '')
    .replace(/[^a-z]/g, '');
}

function sectionToneClass(name: string): string {
  const key = normalizeSectionKey(name);
  if (key.includes('intro')) return 'tone-intro';
  if (key.includes('verse')) return 'tone-verse';
  if (key.includes('prechorus')) return 'tone-prechorus';
  if (key.includes('chorus')) return 'tone-chorus';
  if (key.includes('bridge')) return 'tone-bridge';
  if (key.includes('instrumental') || key.includes('interlude')) return 'tone-instrumental';
  return 'tone-default';
}

function chartForSection(section: SongSection): ChordChart | undefined {
  const candidates = [section.sectionLabel, section.type].filter(Boolean) as string[];
  for (const candidate of candidates) {
    const exact = sortedChordCharts.value.find(
      (chart) => chart.section.trim().toLowerCase() === candidate.trim().toLowerCase(),
    );
    if (exact) return exact;
  }
  const typeKey = normalizeSectionKey(section.type);
  return sortedChordCharts.value.find((chart) => normalizeSectionKey(chart.section) === typeKey);
}

function chartCells(chart: ChordChart): { chord: string; degree: string }[] {
  const resolved = transposeText(chart.chordsResolved, chart.chartKey);
  if (!resolved.includes('|')) return [];
  const chords = resolved.split('|').map((item) => item.trim()).filter(Boolean);
  const degrees = chart.chordsSheetNotation
    ? chart.chordsSheetNotation.split('|').map((item) => item.trim())
    : [];
  return chords.map((chord, idx) => ({
    chord,
    degree: degrees[idx] ?? '',
  }));
}

const unmappedChordCharts = computed(() => {
  const mappedIds = new Set(
    sortedSections.value
      .map((section) => chartForSection(section)?.id)
      .filter((id): id is string => Boolean(id)),
  );
  return sortedChordCharts.value.filter((chart) => !mappedIds.has(chart.id));
});

const isTransposed = computed(
  () =>
    !!song.value &&
    (selectedKey.value !== 'Use Source' || selectedCapo.value !== song.value.capo),
);

function applyRouteQuery(): void {
  const qSongId = typeof route.query.songId === 'string' ? route.query.songId : '';
  if (qSongId && store.songs.some((s) => s.id === qSongId)) {
    selectedSongId.value = qSongId;
  } else if (!song.value && store.songs.length) {
    selectedSongId.value = store.songs[0]?.id || '';
  }

  if (typeof route.query.key === 'string' && keys.includes(route.query.key)) {
    selectedKey.value = route.query.key;
  } else {
    selectedKey.value = 'Use Source';
  }

  if (typeof route.query.capo === 'string' && Number.isFinite(Number(route.query.capo))) {
    selectedCapo.value = Math.min(12, Math.max(0, Math.round(Number(route.query.capo))));
  } else if (song.value) {
    selectedCapo.value = song.value.capo;
  }
}

watch(() => [route.query.songId, route.query.key, route.query.capo], applyRouteQuery);

watch(
  () => store.songs.length,
  () => {
    if (!song.value && store.songs.length) {
      applyRouteQuery();
    }
  },
);

watch(selectedSongId, () => {
  if (song.value) {
    const matchesRouteSong = route.query.songId === song.value.id;
    selectedKey.value =
      matchesRouteSong && typeof route.query.key === 'string' && keys.includes(route.query.key)
        ? route.query.key
        : 'Use Source';
    selectedCapo.value =
      matchesRouteSong &&
      typeof route.query.capo === 'string' &&
      Number.isFinite(Number(route.query.capo))
        ? Math.min(12, Math.max(0, Math.round(Number(route.query.capo))))
        : song.value.capo;
  }
});

function stepKey(delta: number): void {
  const currentKey = soundingKey.value;
  const idx = keys.indexOf(currentKey);
  const current = idx >= 0 ? idx : 0;
  selectedKey.value = keys[(current + delta + keys.length) % keys.length] ?? 'C';
}

function resetKey(): void {
  if (!song.value) return;
  selectedKey.value = 'Use Source';
  selectedCapo.value = song.value.capo;
}

function transposeText(text: string, sourceKey?: string): string {
  if (!song.value) return text;
  const fromKey = sourceKey?.trim() || song.value.originalKey;
  const preferFlats = playKey.value.includes('b');
  return transposeChord(text, semitoneDifference(fromKey, playKey.value), preferFlats);
}

function printSheet(): void {
  window.print();
}
</script>

<style scoped>
.size-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px;
  max-width: 100%;
  background: #0d2c46;
  border: 1px solid #214561;
  border-radius: 10px;
  padding: 4px 8px;
}

.size-label {
  font-size: 0.82rem;
  color: #9fb4c3;
  min-width: 36px;
  text-align: center;
}

.controls {
  display: grid;
  grid-template-columns: 1.8fr 1.2fr 0.85fr 1.7fr;
  gap: 12px;
  padding: 14px 16px;
  align-items: center;
}

.key-stepper {
  display: flex;
  align-items: center;
  gap: 4px;
}

.key-select {
  flex: 1;
}

.toggles {
  display: flex;
  gap: 10px;
  align-items: center;
  flex-wrap: wrap;
}

.sheet-workspace {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
  align-items: start;
}

.sheet-workspace--with-chart {
  grid-template-columns: 270px minmax(0, 1fr);
}

.chord-chart-panel {
  padding: 16px;
}

.chord-chart-title {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.78rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #dfc37d;
  margin-bottom: 10px;
}

.chord-chart-key-pill {
  font-size: 0.74rem;
  letter-spacing: 0;
  color: #72c8f0;
  background: rgba(8, 127, 189, 0.16);
  border: 1px solid rgba(114, 200, 240, 0.3);
  border-radius: 999px;
  padding: 2px 8px;
}

.capo-shift-banner {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 7px 10px;
  margin-bottom: 10px;
  border-radius: 8px;
  background: rgba(195, 163, 91, 0.12);
  border: 1px solid rgba(195, 163, 91, 0.32);
  color: #f0d995;
  font-size: 0.79rem;
}

.chord-chart-table {
  width: 100%;
  border-collapse: collapse;
  font-size: 0.8rem;
}

.chord-chart-table th {
  text-align: left;
  padding: 6px 8px;
  color: #9fb4c3;
  font-weight: 600;
  border-bottom: 1px solid #214561;
  font-size: 0.72rem;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.chord-chart-table td {
  padding: 5px 8px;
  border-bottom: 1px solid rgba(33, 69, 97, 0.55);
}

.chord-chart-table tbody tr:last-child td {
  border-bottom: 0;
}

.col-num {
  color: #b8c8d4;
}

.col-bass {
  color: #72c8f0;
  font-weight: 700;
}

.col-under {
  color: #dfc37d;
  font-weight: 600;
}

.sheet {
  padding: 24px;
}

.sheet-heading {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  border-bottom: 1px solid #214561;
  padding-bottom: 16px;
}

.sheet-heading h2 {
  margin: 0 0 4px;
  font-size: 1.45rem;
  font-weight: 700;
}

.artist-line {
  margin: 0;
  color: #9fb4c3;
  font-size: 0.9rem;
}

.dot {
  margin: 0 6px;
  opacity: 0.6;
}

.key-badge {
  color: #f0d995;
  background: rgba(195, 163, 91, 0.12);
  border: 1px solid rgba(195, 163, 91, 0.45);
  border-radius: 10px;
  padding: 8px 14px;
  text-align: right;
  white-space: nowrap;
}

.key-badge strong {
  display: block;
  font-size: 1rem;
}

.key-badge span {
  display: block;
  color: #d6e2eb;
  font-size: 0.78rem;
  margin-top: 2px;
}

.song-section {
  margin-top: 24px;
}

.song-section h3 {
  color: #c3a35b;
  font-size: 0.84rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  margin: 0 0 10px;
  text-transform: uppercase;
}

.chord-line {
  margin-bottom: 12px;
  overflow-x: auto;
}

.chords {
  color: #72c8f0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 600;
  white-space: pre;
  min-height: 1.25em;
}

.lyrics {
  white-space: pre-wrap;
  line-height: 1.5;
}

.intensity-pills {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.chart-card {
  background: rgba(7, 29, 48, 0.55);
  border: 1px solid #214561;
  border-left-width: 3px;
  border-radius: 10px;
  padding: 12px;
  margin-bottom: 10px;
}

.chart-card-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  margin-bottom: 8px;
  color: #b8c8d4;
  font-size: 0.85rem;
}

.intro-charts {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 10px;
  margin-top: 18px;
}

.section-heading-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.section-key-tag {
  font-size: 0.74rem;
  color: #9fb4c3;
  background: rgba(8, 127, 189, 0.14);
  border: 1px solid rgba(114, 200, 240, 0.25);
  border-radius: 999px;
  padding: 2px 8px;
}

.inline-section-chart {
  background: rgba(7, 29, 48, 0.55);
  border-left: 3px solid #72c8f0;
  border-radius: 6px;
  padding: 10px 12px;
  margin-bottom: 12px;
}

.chord-cells {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chord-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
  min-width: 48px;
  padding: 5px 10px;
  border-radius: 7px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
}

.cell-degree {
  font-size: 0.72rem;
  color: #dfc37d;
  font-weight: 600;
  line-height: 1.2;
}

.cell-degree--primary {
  color: #8ad4f5;
  font-weight: 700;
}

.cell-chord {
  color: #72c8f0;
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  font-weight: 700;
}

.tone-intro {
  border-left-color: #94a3b8;
}

.tone-verse {
  border-left-color: #d98276;
}

.tone-prechorus {
  border-left-color: #c084fc;
}

.tone-chorus {
  border-left-color: #f0c96d;
}

.tone-bridge {
  border-left-color: #6ee7b7;
}

.tone-instrumental {
  border-left-color: #fb7185;
}

.chart-degrees {
  font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
  color: #dfc37d;
  margin-top: 4px;
}

.metronome-btn {
  gap: 6px;
}

.beat-dot {
  display: inline-block;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.35);
  margin-right: 6px;
  transition: transform 0.08s ease, background 0.08s ease;
}

.beat-dot.active {
  background: #81c784;
}

.beat-dot.accent {
  background: #f0d995;
  transform: scale(1.35);
}

.stage-col-toggle {
  display: none;
}

@media (min-width: 768px) {
  .stage-col-toggle {
    display: inline-flex;
  }

  .sheet-sections--two-col {
    column-count: 2;
    column-gap: 28px;
  }

  .sheet-sections--two-col .song-section {
    break-inside: avoid;
  }
}

@media (max-width: 960px) {
  .controls {
    grid-template-columns: 1fr 1fr;
  }

  .sheet-workspace--with-chart {
    grid-template-columns: 1fr;
  }
}

@media (max-width: 540px) {
  .screen-subtitle {
    display: none;
  }

  .controls {
    grid-template-columns: 1.4fr 1fr;
    gap: 10px;
    padding: 12px;
  }

  .controls > :first-child,
  .toggles {
    grid-column: 1 / -1;
  }

  .sheet {
    padding: 16px;
  }

  .sheet-heading {
    flex-direction: row;
    align-items: flex-start;
    gap: 10px;
  }

  .key-badge {
    padding: 6px 10px;
    text-align: right;
  }
}

@media print {
  .screen-header,
  .controls,
  .print-btn {
    display: none !important;
  }

  .screen-container {
    max-width: none;
    padding: 0;
  }

  .sheet-workspace,
  .sheet-workspace--with-chart {
    display: block;
  }

  .dark-panel,
  .sheet {
    background: #ffffff !important;
    color: #000000 !important;
    border: 0 !important;
    box-shadow: none !important;
    padding: 0 !important;
  }

  .sheet-heading {
    border-bottom: 1px solid #999;
  }

  .sheet-heading h2,
  .artist-line,
  .lyrics,
  .tile-value {
    color: #000000 !important;
  }

  .artist-line,
  .dot {
    color: #444 !important;
  }

  .key-badge {
    color: #000000 !important;
    border-color: #999 !important;
    background: none !important;
  }

  .key-badge span {
    color: #333 !important;
  }

  .song-section {
    break-inside: avoid;
  }

  .song-section h3 {
    color: #000000 !important;
  }

  .chords {
    color: #0000aa !important;
  }

  .chord-chart-panel {
    margin-bottom: 16px;
  }

  .chord-chart-title,
  .chord-chart-key-pill,
  .col-bass,
  .col-under {
    color: #000000 !important;
  }

  .capo-shift-banner,
  .inline-section-chart,
  .chord-cell {
    background: none !important;
    border-color: #999 !important;
    color: #000000 !important;
  }

  .chords,
  .lyrics {
    overflow: visible;
    white-space: pre-wrap;
  }
}
</style>
