<template>
  <q-dialog v-model="isOpen" @hide="resetState">
    <q-card class="import-card dark-dialog-card" dark>
      <q-card-section class="row items-center justify-between">
        <div>
          <div class="text-h6">Import Songs from Excel</div>
          <div class="text-caption text-grey-4">
            Upload an .xlsx, .xls, or .csv file to add multiple songs at once
          </div>
        </div>
        <q-btn flat round dense icon="close" v-close-popup aria-label="Close" />
      </q-card-section>

      <q-separator dark />

      <q-card-section class="q-gutter-md scroll import-body">
        <div class="upload-row">
          <q-file
            v-model="selectedFile"
            filled
            dark
            dense
            clearable
            accept=".xlsx,.xls,.csv"
            label="Select Excel or CSV file"
            :loading="parsing"
            @update:model-value="handleFileChange"
          >
            <template #prepend>
              <q-icon name="upload_file" />
            </template>
          </q-file>

          <q-btn
            outline
            color="secondary"
            icon="download"
            label="Download Template"
            no-caps
            @click="downloadSongTemplate"
          />
        </div>

        <q-banner v-if="parseError" rounded class="bg-negative text-white">
          <template #avatar>
            <q-icon name="error" />
          </template>
          {{ parseError }}
        </q-banner>

        <template v-if="parsedRows.length">
          <div class="summary-bar">
            <div class="summary-badges">
              <q-badge color="positive" :label="`${readyCount} ready`" />
              <q-badge
                v-if="duplicateCount"
                color="warning"
                text-color="dark"
                :label="`${duplicateCount} duplicate${duplicateCount === 1 ? '' : 's'}`"
              />
              <q-badge
                v-if="errorCount"
                color="negative"
                :label="`${errorCount} error${errorCount === 1 ? '' : 's'}`"
              />
              <span v-if="sheetName" class="text-caption text-grey-4">
                Sheet: {{ sheetName }}
              </span>
            </div>

            <div v-if="importableCount > 0" class="import-summary">
              <q-chip color="positive" label="`${importableCount} ready`" />
              <q-chip
                v-if="duplicateCount"
                color="warning"
              >
                {duplicateCount} duplicate{s duplicateCount !== 1 ? 's' : ''}
              </q-chip>
            </div>

            <q-select
              v-if="duplicateCount"
              v-model="duplicateMode"
              :options="duplicateOptions"
              emit-value
              map-options
              filled
              dark
              dense
              label="Duplicates"
              class="duplicate-select"
            />
          </div>

          <q-table
            class="preview-table"
            :rows="parsedRows"
            :columns="previewColumns"
            row-key="rowNumber"
            flat
            dark
            dense
            :pagination="{ rowsPerPage: 8 }"
          >
            <template #body-cell-status="props">
              <q-td :props="props">
                <q-badge
                  :color="statusColor(props.row.status)"
                  :text-color="props.row.status === 'duplicate' ? 'dark' : 'white'"
                  :label="props.row.status"
                />
              </q-td>
            </template>

            <template #body-cell-notes="props">
              <q-td :props="props">
                <span v-if="props.row.errors.length" class="text-negative text-caption">
                  {{ props.row.errors.join('; ') }}
                </span>
                <span v-else-if="props.row.warnings.length" class="text-warning text-caption">
                  {{ props.row.warnings.join('; ') }}
                </span>
                <span
                  v-else-if="props.row.status === 'duplicate'"
                  class="text-caption"
                  :class="props.row.duplicateChanged ? 'text-warning' : 'text-grey-4'"
                >
                  {{ props.row.duplicateNote || 'Matches existing song in library' }}
                </span>
                <span v-else class="text-grey-5 text-caption">OK</span>
              </q-td>
            </template>
          </q-table>
        </template>

        <div v-else-if="!parseError" class="guide-box">
          <div class="text-subtitle2 q-mb-xs">Supported Columns</div>
          <p class="text-caption text-grey-4 q-ma-none">
            <strong>Title</strong> (required), <strong>Artist</strong>, <strong>Original Key</strong>,
            <strong>Capo</strong>, <strong>BPM</strong>, <strong>Time Signature</strong>,
            <strong>Themes</strong> (comma-separated), and <strong>Sections</strong>
            (use <code>[Verse]</code>, <code>[Chorus]</code>, etc. with chords above lyrics).
          </p>
        </div>
      </q-card-section>

      <q-separator dark />

      <q-card-actions align="right" class="q-pa-md">
        <q-btn flat label="Cancel" no-caps v-close-popup />
        <q-btn
          color="primary"
          :label="importButtonLabel"
          no-caps
          :disable="importableCount === 0 || parsing"
          @click="confirmImport"
        />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { useQuasar } from 'quasar';
import type { QTableColumn } from 'quasar';
import { useWorshipStore } from '@/stores/worship';
import {
  downloadSongTemplate,
  parseSongsFromExcel,
  type DuplicateMode,
  type ParsedSongRow,
} from '@/utils/songExcel';

const props = defineProps<{
  modelValue: boolean;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: boolean];
}>();

const $q = useQuasar();
const store = useWorshipStore();

const selectedFile = ref<File | null>(null);
const parsing = ref(false);
const parseError = ref('');
const sheetName = ref('');
const parsedRows = ref<ParsedSongRow[]>([]);
const duplicateMode = ref<DuplicateMode>('skip');

const isOpen = computed({
  get: () => props.modelValue,
  set: (value: boolean) => emit('update:modelValue', value),
});

const duplicateOptions: { label: string; value: DuplicateMode }[] = [
  { label: 'Skip duplicates', value: 'skip' },
  { label: 'Update existing', value: 'overwrite' },
  { label: 'Import as new', value: 'keep' },
];

const previewColumns: QTableColumn[] = [
  { name: 'rowNumber', label: 'Row', field: 'rowNumber', align: 'left', sortable: true },
  { name: 'status', label: 'Status', field: 'status', align: 'left', sortable: true },
  { name: 'title', label: 'Title', field: 'title', align: 'left', sortable: true },
  { name: 'artist', label: 'Artist', field: 'artist', align: 'left' },
  { name: 'originalKey', label: 'Key', field: 'originalKey', align: 'left' },
  { name: 'bpm', label: 'BPM', field: 'bpm', align: 'left' },
  { name: 'sectionCount', label: 'Sections', field: 'sectionCount', align: 'left' },
  { name: 'notes', label: 'Notes', field: 'rowNumber', align: 'left' },
];

const readyCount = computed(
  () => parsedRows.value.filter((row) => row.status === 'ready').length,
);

const duplicateCount = computed(
  () => parsedRows.value.filter((row) => row.status === 'duplicate').length,
);

const errorCount = computed(
  () => parsedRows.value.filter((row) => row.status === 'error').length,
);

const importableCount = computed(() => {
  if (duplicateMode.value === 'skip') return readyCount.value;
  return readyCount.value + duplicateCount.value;
});

const importButtonLabel = computed(() => {
  if (importableCount.value === 0) return 'Import Songs';
  return `Import ${importableCount.value} ${importableCount.value === 1 ? 'Song' : 'Songs'}`;
});

function statusColor(status: ParsedSongRow['status']): string {
  if (status === 'ready') return 'positive';
  if (status === 'duplicate') return 'warning';
  return 'negative';
}

async function handleFileChange(file: File | null): Promise<void> {
  parseError.value = '';
  parsedRows.value = [];
  sheetName.value = '';

  if (!file) return;

  parsing.value = true;
  try {
    const result = await parseSongsFromExcel(file, store.songs);
    sheetName.value = result.sheetName;
    parsedRows.value = result.rows;

    if (!result.rows.length) {
      parseError.value = 'No song rows were found in the first worksheet.';
    }
  } catch (err) {
    parseError.value =
      err instanceof Error ? err.message : 'Failed to parse the selected Excel file.';
  } finally {
    parsing.value = false;
  }
}

function confirmImport(): void {
  const result = store.importSongs(parsedRows.value, duplicateMode.value);
  const parts: string[] = [];
  if (result.added) parts.push(`${result.added} added`);
  if (result.updated) parts.push(`${result.updated} updated`);
  if (result.skipped) parts.push(`${result.skipped} skipped`);

  $q.notify({
    type: 'positive',
    message: parts.length ? `Import complete: ${parts.join(', ')}` : 'No songs imported',
  });
  isOpen.value = false;
}

function resetState(): void {
  selectedFile.value = null;
  parsing.value = false;
  parseError.value = '';
  sheetName.value = '';
  parsedRows.value = [];
  duplicateMode.value = 'skip';
}
</script>

<style scoped>
.import-card {
  width: min(920px, 95vw);
  max-width: min(920px, 95vw) !important;
}

.import-body {
  max-height: 72vh;
}

.upload-row {
  display: grid;
  grid-template-columns: minmax(0, 1fr) auto;
  gap: 12px;
  align-items: center;
}

.summary-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex-wrap: wrap;
}

.summary-badges {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.duplicate-select {
  min-width: 190px;
}

.preview-table {
  background: rgba(7, 29, 48, 0.55);
  border: 1px solid #214561;
  border-radius: 10px;
  transition: box-shadow 0.15s ease;
}

.preview-table:hover {
  box-shadow: 0 2px 8px rgba(0, 0, 0, 0.2);
}

.guide-box {
  background: rgba(7, 29, 48, 0.55);
  border: 1px dashed #214561;
  border-radius: 10px;
  padding: 14px;
  transition: background 0.15s ease;
}

.guide-box:hover {
  background: rgba(7, 29, 48, 0.65);
}

.import-summary {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: 8px;
  flex-wrap: wrap;
}

.import-summary q-chip {
  transition: transform 0.1s ease, box-shadow 0.1s ease;
}

.import-summary q-chip:hover {
  transform: translateY(-2px);
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.15);
}

@media (max-width: 640px) {
  .upload-row {
    grid-template-columns: minmax(0, 1fr);
  }
}
</style>
