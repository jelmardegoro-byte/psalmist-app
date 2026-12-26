<template>
  <q-page>
    <div class="screen-container projector-console">
      <section class="console-toolbar">
        <div class="toolbar-title-group">
          <span class="toolbar-kicker">LIVE WORSHIP PROJECTION</span>
          <h1 class="screen-title">Lyrics Projector</h1>
          <p class="toolbar-subtitle">Choose a song, then send each slide to the screen.</p>
        </div>

        <div class="toolbar-actions">
          <q-btn
            color="primary"
            icon="open_in_new"
            label="Open Projector Display"
            no-caps
            unelevated
            :href="shareUrl"
            target="_blank"
            rel="noopener"
            @click="syncState"
          />

          <q-btn
            outline
            color="amber-4"
            icon="qr_code_2"
            label="Share Live View"
            no-caps
            @click="openShareQrDialog"
          />

          <q-btn
            :color="projectorState.cleared ? 'warning' : 'grey-8'"
            :text-color="projectorState.cleared ? 'dark' : 'white'"
            icon="visibility_off"
            label="Clear Lyrics"
            no-caps
            unelevated
            @click="toggleClear"
          >
            <q-tooltip>Clear lyrics · C</q-tooltip>
          </q-btn>

          <q-btn
            :color="projectorState.blackout ? 'negative' : 'grey-8'"
            icon="tv_off"
            label="Blackout Screen"
            no-caps
            unelevated
            @click="toggleBlackout"
          >
            <q-tooltip>Blackout screen · B</q-tooltip>
          </q-btn>
        </div>
      </section>

      <div class="console-grid">
        <!-- Left column: Songs or Scripture -->
        <section class="panel search-panel">
          <div class="panel-header">
            <q-btn-toggle
              v-model="sourceMode"
              dense
              no-caps
              unelevated
              class="source-mode-toggle"
              toggle-color="primary"
              color="grey-9"
              text-color="grey-4"
              :options="[
                { label: 'Songs', value: 'songs', icon: 'library_music' },
                { label: 'Scripture', value: 'scripture', icon: 'menu_book' },
                { label: 'Slides', value: 'custom', icon: 'campaign' },
              ]"
            />
            <span v-if="sourceMode === 'songs'" class="shortcut-hint">Press / to search</span>
          </div>

          <template v-if="sourceMode === 'songs'">
            <q-input
              ref="searchInputRef"
              v-model="searchQuery"
              outlined
              dense
              dark
              clearable
              placeholder="Type song title, artist, or lyrics..."
              class="q-mb-sm"
            >
              <template #prepend>
                <q-icon name="search" />
              </template>
            </q-input>

          <div class="setlist-loader">
            <q-select
              v-model="selectedSetListId"
              outlined
              dense
              dark
              clearable
              emit-value
              map-options
              :options="setListOptions"
              label="Load Set List Lineup"
              class="full-width"
              @update:model-value="loadSetListQueue"
            />
          </div>

          <div v-if="queueSongs.length && !searchQuery.trim()" class="queue-section">
            <div class="sub-label">
              <span>CURRENT LINEUP ({{ queueSongs.length }})</span>
              <q-btn
                flat
                dense
                no-caps
                size="xs"
                color="grey-4"
                label="Clear"
                @click="queueSongIds = []"
              />
            </div>
            <div class="song-results">
              <div
                v-for="song in queueSongs"
                :key="`q-${song.id}`"
                class="song-result-item"
                :class="{ active: selectedSong?.id === song.id }"
                @click="selectSong(song, false)"
              >
                <div class="song-result-copy">
                  <div class="song-result-title">{{ song.title }}</div>
                  <div class="song-result-artist">{{ song.artist || 'Unknown artist' }}</div>
                  <q-badge
                    v-if="!songHasLyrics(song)"
                    color="grey-8"
                    text-color="amber-3"
                    label="No lyrics"
                    class="q-mt-xs"
                  />
                </div>
                <q-btn
                  size="sm"
                  color="primary"
                  icon="play_arrow"
                  label="Go Live"
                  no-caps
                  dense
                  unelevated
                  @click.stop="selectSong(song, true)"
                />
              </div>
            </div>
          </div>

          <div class="sub-label">
            <span>
              {{
                searchQuery.trim()
                  ? `SEARCH RESULTS (${filteredSongs.length})`
                  : `ALL SONGS (${filteredSongs.length})`
              }}
            </span>
          </div>

          <div class="song-results song-results--scroll">
            <div
              v-for="song in filteredSongs"
              :key="song.id"
              class="song-result-item"
              :class="{ active: selectedSong?.id === song.id }"
              @click="selectSong(song, false)"
            >
              <div class="song-result-copy">
                <div class="song-result-title">{{ song.title }}</div>
                <div class="song-result-artist">{{ song.artist || 'Unknown artist' }}</div>
                <q-badge
                  v-if="!songHasLyrics(song)"
                  color="grey-8"
                  text-color="amber-3"
                  label="No lyrics"
                  class="q-mt-xs"
                />
                <div v-if="getLyricMatchSnippet(song)" class="song-lyric-match">
                  “{{ getLyricMatchSnippet(song) }}”
                </div>
              </div>
              <div class="song-result-btns">
                <q-btn
                  flat
                  round
                  dense
                  size="sm"
                  color="grey-4"
                  icon="playlist_add"
                  aria-label="Add to lineup"
                  @click.stop="addToQueue(song.id)"
                >
                  <q-tooltip>Add to lineup</q-tooltip>
                </q-btn>
                <q-btn
                  size="sm"
                  color="primary"
                  icon="play_arrow"
                  label="Go Live"
                  no-caps
                  dense
                  unelevated
                  @click.stop="selectSong(song, true)"
                />
              </div>
            </div>

            <div v-if="!filteredSongs.length" class="empty-hint">
              No songs or lyrics matched "{{ searchQuery }}".
            </div>
          </div>
          </template>

          <template v-else-if="sourceMode === 'scripture'">
            <div class="sub-label">
              <span>OFFLINE BIBLE LOOKUP</span>
              <q-btn-toggle
                v-model="bibleTranslation"
                dense
                no-caps
                unelevated
                size="sm"
                toggle-color="primary"
                color="grey-9"
                text-color="grey-4"
                :options="[
                  { label: 'KJV', value: 'KJV' },
                  { label: 'BSB', value: 'BSB' },
                ]"
                @update:model-value="onTranslationChange"
              />
            </div>
            <div class="scripture-lookup-row q-mb-sm">
              <q-input
                v-model="scriptureQuery"
                outlined
                dense
                dark
                clearable
                placeholder="e.g. John 3:16"
                class="scripture-query-input"
                @keyup.enter="lookupScripture(true)"
              >
                <template #prepend>
                  <q-icon name="menu_book" />
                </template>
              </q-input>
              <q-btn
                color="primary"
                label="Go Live"
                icon="play_arrow"
                no-caps
                unelevated
                :loading="scriptureLoading"
                @click="lookupScripture(true)"
              />
            </div>

            <div v-if="scriptureError" class="text-caption text-amber-4 q-mb-sm">
              {{ scriptureError }}
            </div>

            <div class="sub-label q-mt-md">
              <span>CUSTOM PASTE (ANY VERSION)</span>
            </div>
            <div class="scripture-custom-form">
              <div class="scripture-meta-row">
                <q-input
                  v-model="customRef"
                  outlined
                  dense
                  dark
                  label="Reference"
                  placeholder="e.g. John 3:16"
                />
                <q-input
                  v-model="customTranslation"
                  outlined
                  dense
                  dark
                  label="Version"
                  placeholder="NIV, ESV, MBB..."
                />
              </div>
              <q-input
                v-model="customVerseText"
                outlined
                dense
                dark
                type="textarea"
                :rows="4"
                label="Paste verse text"
                placeholder="Paste any Bible translation or language here..."
              />
              <div class="row justify-end q-gutter-xs">
                <q-btn
                  outline
                  no-caps
                  dense
                  color="grey-3"
                  label="Preview Slides"
                  @click="loadCustomScripture(false)"
                />
                <q-btn
                  unelevated
                  no-caps
                  dense
                  color="primary"
                  icon="play_arrow"
                  label="Go Live"
                  @click="loadCustomScripture(true)"
                />
              </div>
            </div>
          </template>

          <template v-else>
            <div class="sub-label">
              <span>POWERPOINT / MAC KEYNOTE (PDF OR IMAGES)</span>
            </div>
            <input
              ref="deckFileInputRef"
              type="file"
              accept="application/pdf,.pdf,image/*"
              multiple
              class="hidden"
              @change="handleDeckUpload"
            />
            <div class="row items-center q-gutter-xs q-mb-xs">
              <q-btn
                outline
                no-caps
                color="secondary"
                icon="upload_file"
                label="Upload Slides (PDF or PNG/JPG)"
                :loading="uploadingDeck"
                class="col"
                @click="triggerDeckUpload"
              />
              <q-btn
                v-if="announcementDeck.length"
                flat
                dense
                no-caps
                color="negative"
                icon="delete_outline"
                label="Clear"
                aria-label="Remove uploaded slides"
                @click="clearUploadedDeck"
              />
            </div>
            <div class="text-caption text-grey-5 q-mb-md">
              In PowerPoint or Mac Keynote, export as <b>PDF</b> or <b>Images</b>, then upload here.
            </div>

            <div class="sub-label">
              <span>ANNOUNCEMENT / CUSTOM SLIDES</span>
            </div>
            <div class="scripture-custom-form">
              <div class="scripture-meta-row">
                <q-input
                  v-model="announcementTitle"
                  outlined
                  dense
                  dark
                  label="Slide Title"
                  placeholder="e.g. Welcome to MFC!"
                />
                <q-input
                  v-model="announcementSubtitle"
                  outlined
                  dense
                  dark
                  label="Label"
                  placeholder="Announcement"
                />
              </div>
              <q-input
                v-model="announcementBody"
                outlined
                dense
                dark
                type="textarea"
                :rows="6"
                label="Slide content"
                placeholder="Type your announcement, giving info, or sermon points.&#10;&#10;Leave a blank line to start a new slide."
              />
              <div class="row justify-end q-gutter-xs">
                <q-btn
                  outline
                  no-caps
                  dense
                  color="grey-3"
                  label="Preview Slides"
                  @click="loadAnnouncementSlides(false)"
                />
                <q-btn
                  unelevated
                  no-caps
                  dense
                  color="primary"
                  icon="play_arrow"
                  label="Go Live"
                  @click="loadAnnouncementSlides(true)"
                />
              </div>
            </div>
          </template>
        </section>

        <!-- Right column: Live Preview + Slides -->
        <section class="panel stage-panel">
          <div class="preview-header">
            <div
              class="live-indicator"
              :class="{
                offline: !projectorState.slide || projectorState.cleared || projectorState.blackout,
              }"
            >
              <span class="live-dot" />
              <span>
                {{
                  projectorState.blackout
                    ? 'BLACKOUT'
                    : projectorState.cleared
                      ? 'SCREEN CLEARED'
                      : projectorState.slide
                        ? 'LIVE ON PROJECTOR'
                        : 'STANDBY'
                }}
              </span>
            </div>

            <div class="preview-controls">
              <q-btn-group unelevated>
                <q-btn
                  dense
                  no-caps
                  color="grey-9"
                  icon="text_decrease"
                  aria-label="Decrease font size"
                  @click="adjustFontScale(-0.1)"
                />
                <q-btn
                  dense
                  no-caps
                  color="grey-9"
                  icon="text_increase"
                  aria-label="Increase font size"
                  @click="adjustFontScale(0.1)"
                />
              </q-btn-group>

              <q-select
                v-model="maxLinesPerSlide"
                outlined
                dense
                dark
                emit-value
                map-options
                :options="linesPerSlideOptions"
                class="lines-select"
              />

              <q-select
                v-model="projectorState.theme"
                outlined
                dense
                dark
                emit-value
                map-options
                :options="themeOptions"
                class="theme-select"
                popup-content-style="background: #0d2c46; border: 1px solid #214561; border-radius: 10px; max-height: 360px;"
                @update:model-value="syncState"
              >
                <template #option="scope">
                  <q-item v-bind="scope.itemProps" dense class="q-py-xs">
                    <q-item-section avatar style="min-width: 30px">
                      <span
                        class="theme-swatch"
                        :style="{ background: scope.opt.background }"
                      />
                    </q-item-section>
                    <q-item-section>
                      <q-item-label>{{ scope.opt.label }}</q-item-label>
                    </q-item-section>
                    <q-item-section v-if="scope.opt.motion" side>
                      <q-badge
                        color="info"
                        text-color="dark"
                        label="Motion"
                        class="text-weight-bold"
                        style="font-size: 0.65rem; padding: 2px 6px"
                      />
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>

              <q-select
                v-model="projectorState.overlay"
                outlined
                dense
                dark
                emit-value
                map-options
                :options="overlayOptions"
                class="overlay-select"
                popup-content-style="background: #0d2c46; border: 1px solid #214561; border-radius: 10px;"
                @update:model-value="syncState"
              >
                <template #option="scope">
                  <q-item v-bind="scope.itemProps" dense class="q-py-xs">
                    <q-item-section avatar style="min-width: 28px">
                      <q-icon :name="scope.opt.icon" size="18px" color="info" />
                    </q-item-section>
                    <q-item-section>
                      <q-item-label>{{ scope.opt.label }}</q-item-label>
                    </q-item-section>
                  </q-item>
                </template>
              </q-select>

              <input
                ref="bgFileInputRef"
                type="file"
                accept="image/*"
                class="hidden"
                @change="handleBgUpload"
              />
              <q-btn-group unelevated class="bg-upload-group">
                <q-btn
                  dense
                  no-caps
                  :outline="!projectorState.customBackgroundUrl"
                  :color="projectorState.customBackgroundUrl ? 'primary' : 'grey-4'"
                  icon="image"
                  :label="projectorState.customBackgroundUrl ? 'Custom Bg' : 'Background'"
                  :loading="uploadingBg"
                  class="q-px-sm"
                  aria-label="Upload custom background image"
                  @click="triggerBgUpload"
                >
                  <q-tooltip>Upload custom background image</q-tooltip>
                </q-btn>
                <q-btn
                  v-if="projectorState.customBackgroundUrl"
                  dense
                  no-caps
                  color="grey-9"
                  icon="close"
                  aria-label="Clear custom background image"
                  @click="clearCustomBackground"
                >
                  <q-tooltip>Remove custom background</q-tooltip>
                </q-btn>
              </q-btn-group>

              <q-toggle
                v-model="projectorState.showSongTitle"
                dense
                dark
                label="Title"
                @update:model-value="syncState"
              />

              <q-btn-dropdown
                unelevated
                dense
                no-caps
                :color="timerActive ? 'amber-7' : 'grey-9'"
                text-color="white"
                icon="timer"
                :label="timerButtonLabel"
                class="timer-dropdown"
                content-style="background: #0d2c46; border: 1px solid #214561; border-radius: 8px;"
              >
                <q-list dense dark style="min-width: 180px">
                  <q-item
                    v-for="minutes in timerPresets"
                    :key="minutes"
                    clickable
                    v-close-popup
                    @click="startTimer(minutes)"
                  >
                    <q-item-section avatar style="min-width: 30px">
                      <q-icon name="hourglass_empty" size="18px" />
                    </q-item-section>
                    <q-item-section>
                      {{ minutes }} minute{{ minutes === 1 ? '' : 's' }}
                    </q-item-section>
                  </q-item>
                  <q-separator dark />
                  <q-item clickable v-close-popup :disable="!timerActive" @click="clearTimer">
                    <q-item-section avatar style="min-width: 30px">
                      <q-icon name="timer_off" size="18px" />
                    </q-item-section>
                    <q-item-section>Clear timer</q-item-section>
                  </q-item>
                </q-list>
              </q-btn-dropdown>
            </div>
          </div>

          <div
            class="live-preview-box"
            :class="[
              previewMotionClass,
              {
                'is-blackout': projectorState.blackout,
                'is-light-theme': previewIsLight,
                'has-custom-bg': Boolean(projectorState.customBackgroundUrl) && !projectorState.blackout,
              },
            ]"
            :style="previewBgStyle"
          >
            <template v-if="!projectorState.blackout">
              <ProjectorOverlayLayer
                :overlay="projectorState.overlay"
                :is-light="previewIsLight"
              />
              <img
                v-if="projectorState.slide && !projectorState.cleared && projectorState.slide.imageUrl"
                :src="projectorState.slide.imageUrl"
                :alt="projectorState.slide.songTitle || 'Presentation slide'"
                class="preview-slide-img"
              />
              <div v-else-if="projectorState.slide && !projectorState.cleared" class="preview-slide">
                <div v-if="projectorState.showSongTitle" class="preview-slide-meta">
                  {{ projectorState.slide.songTitle }} · {{ projectorState.slide.sectionLabel }}
                </div>
                <div class="preview-lines">
                  <p v-for="(line, idx) in projectorState.slide.lines" :key="idx">
                    {{ line }}
                  </p>
                </div>
              </div>
              <div v-else class="preview-standby">
                {{
                  projectorState.cleared
                    ? 'Lyrics Cleared (Background Only)'
                    : 'Select a song or slide to project'
                }}
              </div>
            </template>
            <div v-else class="preview-standby">Screen Blackout Active</div>
            <div v-if="timerActive && !projectorState.blackout" class="preview-timer">
              {{ timerLabel }}
            </div>
          </div>

          <div class="slide-nav-bar">
            <div class="selected-song-heading">
              <template v-if="activeDeckTitle">
                <strong>{{ activeDeckTitle }}</strong>
                <span class="text-grey-4">
                  · {{ slides.length }} {{ slides.length === 1 ? 'slide' : 'slides' }}</span
                >
              </template>
              <template v-else-if="sourceMode === 'scripture'">
                <span class="text-grey-4">
                  {{
                    sourceMode === 'scripture'
                      ? 'No scripture passage loaded'
                      : sourceMode === 'custom'
                        ? 'No custom slides loaded'
                        : 'Select a song to project'
                  }}
                </span>
              </template>
            </div>

            <div class="nav-buttons">
              <q-btn
                outline
                no-caps
                color="grey-3"
                icon="chevron_left"
                label="Prev (←)"
                :disable="!canGoPrev"
                @click="goPrevSlide"
              />
              <q-btn
                color="primary"
                unelevated
                no-caps
                icon-right="chevron_right"
                label="Next (→)"
                :disable="!canGoNext"
                @click="goNextSlide"
              />
            </div>
          </div>

          <div v-if="slides.length" class="slides-grid">
            <button
              v-for="(slide, index) in slides"
              :key="slide.sectionId"
              type="button"
              class="slide-card"
              :class="{ 'is-live': isSlideLive(slide) }"
              @click="projectSlide(slide)"
            >
              <div class="slide-card-top">
                <span class="slide-card-badge">{{ index + 1 }}. {{ slide.sectionLabel }}</span>
                <span v-if="isSlideLive(slide)" class="slide-live-tag">LIVE</span>
              </div>
              <img
                v-if="slide.imageUrl"
                :src="slide.imageUrl"
                :alt="slide.sectionLabel"
                class="slide-card-thumb"
              />
              <div v-else class="slide-card-lyrics">
                <div v-for="(line, lIdx) in slide.lines" :key="lIdx">{{ line }}</div>
              </div>
            </button>
          </div>

          <div v-else-if="sourceMode === 'songs' && selectedSong" class="empty-hint q-mt-md">
            This song has no lyric sections yet. Add lyrics in the Song Database to project it.
          </div>
          <div v-else-if="sourceMode === 'scripture'" class="empty-hint q-mt-md">
            Look up a KJV reference or paste any translation to generate scripture slides.
          </div>
          <div v-else-if="sourceMode === 'custom'" class="empty-hint q-mt-md">
            Enter a title and announcement text on the left, then click Preview Slides or Go Live.
          </div>
        </section>
      </div>
    </div>

    <q-dialog v-model="shareQrDialogOpen">
      <q-card class="dark-dialog-card qr-dialog-card">
        <q-card-section class="row items-center justify-between q-pb-sm">
          <div>
            <div class="text-subtitle1 text-weight-bold">Share Live Lyrics</div>
            <div class="text-caption text-grey-4">
              Scan with any phone to follow live slides in real time
            </div>
          </div>
          <q-btn v-close-popup flat round dense icon="close" aria-label="Close dialog" />
        </q-card-section>

        <q-card-section class="column items-center q-pt-sm q-pb-md">
          <div class="qr-frame">
            <svg
              v-if="qrSvgData"
              :viewBox="qrSvgData.viewBox"
              class="qr-image"
              shape-rendering="crispEdges"
              role="img"
              aria-label="QR code for live lyrics"
            >
              <path :d="qrSvgData.path" fill="#071d30" />
            </svg>
            <span v-else class="text-caption text-negative">Could not generate QR code.</span>
          </div>

          <div class="qr-url-box q-mt-md">
            {{ shareUrl }}
          </div>

          <div v-if="shareSyncError" class="text-caption text-amber-4 text-center q-mt-xs">
            {{ shareSyncError }}
          </div>
          <div v-else class="text-caption text-grey-5 text-center q-mt-xs">
            Requires internet on viewer devices to receive live updates.
          </div>
        </q-card-section>

        <q-card-actions align="right" class="q-px-md q-pb-md">
          <q-btn v-close-popup flat no-caps color="grey-4" label="Close" />
          <q-btn
            unelevated
            no-caps
            color="primary"
            icon="content_copy"
            label="Copy Link"
            @click="copyShareUrl"
          />
        </q-card-actions>
      </q-card>
    </q-dialog>
  </q-page>
</template>

<script setup lang="ts">
import { create as createQrCode } from 'qrcode';
import { QInput, Notify } from 'quasar';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { Song } from '@/models/worship';
import {
  type BibleTranslation,
  buildCustomScriptureSlides,
  buildScriptureSlides,
  lookupBibleReference,
  preloadBible,
} from '@/services/bibleProjection';
import { isFirebaseConfigured } from '@/services/firebaseAuth';
import { publishFirestoreProjectorState } from '@/services/firestoreRepository';
import {
  buildSongSlides,
  formatTimerRemaining,
  getOrCreateProjectorSessionId,
  loadProjectorState,
  publishProjectorState,
  type ProjectorSlide,
  type ProjectorState,
} from '@/services/projectorSync';
import {
  getProjectorTheme,
  PROJECTOR_OVERLAYS,
  PROJECTOR_THEMES,
} from '@/services/projectorThemes';
import ProjectorOverlayLayer from '@/components/projector/ProjectorOverlayLayer.vue';
import { useWorshipStore } from '@/stores/worship';
import { compressBackgroundImage } from '@/utils/imageBackground';
import { importSlideDeckFiles } from '@/utils/slideDeckImport';
import { songHasLyrics } from '@/utils/songLyrics';
import { matchesSongQuery } from '@/utils/songSearch';

const route = useRoute();
const router = useRouter();
const store = useWorshipStore();

const searchInputRef = ref<InstanceType<typeof QInput> | null>(null);
const bgFileInputRef = ref<HTMLInputElement | null>(null);
const uploadingBg = ref(false);
const deckFileInputRef = ref<HTMLInputElement | null>(null);
const uploadingDeck = ref(false);
const sourceMode = ref<'songs' | 'scripture' | 'custom'>('songs');
const searchQuery = ref('');
const selectedSetListId = ref<string | null>(null);
const queueSongIds = ref<string[]>([]);
const selectedSongId = ref<string | null>(null);
const maxLinesPerSlide = ref<number>(4);

const bibleTranslation = ref<BibleTranslation>('KJV');
const scriptureQuery = ref('');
const scriptureLoading = ref(false);
const scriptureError = ref('');
const scriptureEntry = ref<{
  reference: string;
  translation: string;
  verses: { number?: number; text: string }[];
} | null>(null);
const customRef = ref('');
const customTranslation = ref('NIV');
const customVerseText = ref('');
const announcementTitle = ref('');
const announcementSubtitle = ref('Announcement');
const announcementBody = ref('');
const announcementDeck = ref<ProjectorSlide[]>([]);
const sessionId = getOrCreateProjectorSessionId(store.user?.id);
const projectorState = ref<ProjectorState>(loadProjectorState(sessionId));
const shareQrDialogOpen = ref(false);
const shareSyncError = ref('');
const timerPresets = [1, 3, 5, 10, 15];
const nowTick = ref(Date.now());
let hasNotifiedCloudSyncError = false;
let shareHeartbeat: ReturnType<typeof setInterval> | null = null;
let timerTick: ReturnType<typeof setInterval> | null = null;

const shareUrl = computed(() => {
  const resolved = router.resolve({
    path: '/projector',
    query: { session: sessionId },
  });
  return typeof window === 'undefined'
    ? resolved.href
    : new URL(resolved.href, window.location.origin).toString();
});

const qrSvgData = computed(() => {
  try {
    const qr = createQrCode(shareUrl.value, { errorCorrectionLevel: 'M' });
    const size = qr.modules.size;
    const margin = 2;
    let path = '';
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        if (qr.modules.data[y * size + x]) {
          path += `M${x + margin},${y + margin}h1v1h-1z`;
        }
      }
    }
    return {
      viewBox: `0 0 ${size + margin * 2} ${size + margin * 2}`,
      path,
    };
  } catch {
    return null;
  }
});

const linesPerSlideOptions = [
  { label: '4 lines / slide', value: 4 },
  { label: '6 lines / slide', value: 6 },
  { label: '8 lines / slide', value: 8 },
  { label: 'Full section', value: 0 },
];

const themeOptions = PROJECTOR_THEMES;
const overlayOptions = PROJECTOR_OVERLAYS;

const setListOptions = computed(() =>
  store.setLists.map((item) => ({
    label: `${item.title} (${item.serviceDate})`,
    value: item.id,
  })),
);

const queueSongs = computed(() =>
  queueSongIds.value
    .map((id) => store.songs.find((song) => song.id === id))
    .filter((song): song is Song => Boolean(song)),
);

const filteredSongs = computed(() =>
  store.songs
    .filter((song) => matchesSongQuery(song, searchQuery.value))
    .slice()
    .sort((a, b) => a.title.localeCompare(b.title)),
);

const selectedSong = computed(
  () => store.songs.find((song) => song.id === selectedSongId.value) ?? null,
);

const slides = computed(() => {
  if (sourceMode.value === 'scripture') {
    if (!scriptureEntry.value) return [];
    return buildScriptureSlides(
      scriptureEntry.value.reference,
      scriptureEntry.value.translation,
      scriptureEntry.value.verses,
      maxLinesPerSlide.value,
    );
  }
  if (sourceMode.value === 'custom') {
    return announcementDeck.value;
  }
  return selectedSong.value ? buildSongSlides(selectedSong.value, maxLinesPerSlide.value) : [];
});

const activeDeckTitle = computed(() => {
  if (sourceMode.value === 'scripture') {
    return scriptureEntry.value
      ? `${scriptureEntry.value.reference} (${scriptureEntry.value.translation})`
      : '';
  }
  if (sourceMode.value === 'custom') {
    return announcementDeck.value[0]?.songTitle ?? '';
  }
  return selectedSong.value?.title ?? '';
});

const liveSlideIndex = computed(() => {
  const live = projectorState.value.slide;
  const activeDeckId = slides.value[0]?.songId;
  if (!live || !activeDeckId || live.songId !== activeDeckId) return -1;
  return slides.value.findIndex((item) => item.sectionId === live.sectionId);
});

const canGoPrev = computed(() => liveSlideIndex.value > 0);
const canGoNext = computed(
  () => slides.value.length > 0 && liveSlideIndex.value < slides.value.length - 1,
);

const timerRemainingMs = computed(() => {
  const endsAt = projectorState.value.timerEndsAt;
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt)) return 0;
  return Math.max(0, endsAt - nowTick.value);
});
const timerActive = computed(() => timerRemainingMs.value > 0);
const timerLabel = computed(() => formatTimerRemaining(timerRemainingMs.value));
const timerButtonLabel = computed(() => (timerActive.value ? timerLabel.value : 'Timer'));
const activeTheme = computed(() => getProjectorTheme(projectorState.value.theme));
const previewIsLight = computed(
  () =>
    !projectorState.value.blackout &&
    !projectorState.value.customBackgroundUrl &&
    Boolean(activeTheme.value.isLight),
);
const previewMotionClass = computed(() => {
  if (projectorState.value.blackout || projectorState.value.customBackgroundUrl) return '';
  return activeTheme.value.motion ? `projector-motion--${activeTheme.value.motion}` : '';
});
const previewBgStyle = computed(() => {
  if (projectorState.value.blackout) return undefined;
  const url = projectorState.value.customBackgroundUrl;
  if (url) {
    return {
      backgroundImage: `linear-gradient(rgba(5, 11, 22, 0.45), rgba(5, 11, 22, 0.55)), url("${url}")`,
      backgroundSize: 'cover',
      backgroundPosition: 'center',
    };
  }
  return { background: activeTheme.value.background };
});

function triggerBgUpload(): void {
  bgFileInputRef.value?.click();
}

function triggerDeckUpload(): void {
  deckFileInputRef.value?.click();
}

async function handleDeckUpload(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const files = input.files;
  if (!files?.length) return;

  uploadingDeck.value = true;
  try {
    const importedSlides = await importSlideDeckFiles(files);
    if (!importedSlides.length) {
      Notify.create({ type: 'warning', message: 'No slides found in the selected file(s).' });
      return;
    }
    announcementDeck.value = importedSlides;
    projectSlide(importedSlides[0]!);
    Notify.create({
      type: 'positive',
      message: `Loaded ${importedSlides.length} ${importedSlides.length === 1 ? 'slide' : 'slides'}`,
      timeout: 2000,
    });
  } catch (err) {
    Notify.create({
      type: 'negative',
      message: err instanceof Error ? err.message : 'Could not import slides.',
    });
  } finally {
    input.value = '';
    uploadingDeck.value = false;
  }
}

function clearUploadedDeck(): void {
  const activeDeckId = announcementDeck.value[0]?.songId;
  announcementDeck.value = [];
  if (activeDeckId && projectorState.value.slide?.songId === activeDeckId) {
    projectorState.value = {
      ...projectorState.value,
      slide: null,
      cleared: false,
    };
    syncState();
  }
}

async function handleBgUpload(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  input.value = '';
  if (!file) return;

  uploadingBg.value = true;
  try {
    const dataUrl = await compressBackgroundImage(file);
    projectorState.value = {
      ...projectorState.value,
      customBackgroundUrl: dataUrl,
    };
    syncState();
    Notify.create({ type: 'positive', message: 'Background template updated', timeout: 1800 });
  } catch (err) {
    Notify.create({
      type: 'negative',
      message: err instanceof Error ? err.message : 'Could not load background image.',
    });
  } finally {
    uploadingBg.value = false;
  }
}

function clearCustomBackground(): void {
  projectorState.value = {
    ...projectorState.value,
    customBackgroundUrl: null,
  };
  syncState();
}

function syncState(): void {
  const payload: ProjectorState = {
    ...projectorState.value,
    updatedAt: Date.now(),
  };
  projectorState.value = payload;
  publishProjectorState(payload, sessionId);
  if (!isFirebaseConfigured) {
    reportShareSyncError('Cloud sharing is unavailable because Firebase is not configured.');
    return;
  }

  if (!store.hasActiveAccess) {
    reportShareSyncError(
      store.user
        ? 'Your account does not have active access to publish live slides.'
        : 'Sign in with an active account to publish live slides to other browsers.',
    );
    return;
  }

  void publishFirestoreProjectorState(sessionId, payload)
    .then(() => {
      shareSyncError.value = '';
      hasNotifiedCloudSyncError = false;
    })
    .catch((err: unknown) => {
      const message = err instanceof Error ? err.message : 'Cloud sync failed.';
      const friendly = /permission/i.test(message)
        ? 'Firestore permission denied — check firestore.rules or user status.'
        : 'Could not sync live session to cloud.';
      reportShareSyncError(friendly);
    });
}

function reportShareSyncError(message: string): void {
  shareSyncError.value = message;
  if (hasNotifiedCloudSyncError) return;
  hasNotifiedCloudSyncError = true;
  Notify.create({ type: 'warning', message, timeout: 4000 });
}

function openShareQrDialog(): void {
  shareQrDialogOpen.value = true;
  syncState();
}

async function copyShareUrl(): Promise<void> {
  try {
    await navigator.clipboard.writeText(shareUrl.value);
    Notify.create({ type: 'positive', message: 'Live lyrics link copied', timeout: 1800 });
  } catch {
    Notify.create({ type: 'warning', message: 'Could not copy link automatically.' });
  }
}

function projectSlide(slide: ProjectorSlide): void {
  projectorState.value = {
    ...projectorState.value,
    slide,
    cleared: false,
    blackout: false,
  };
  syncState();
}

async function lookupScripture(goLiveImmediately: boolean): Promise<void> {
  if (!scriptureQuery.value.trim()) {
    scriptureError.value = 'Enter a verse reference like "John 3:16".';
    return;
  }
  scriptureLoading.value = true;
  scriptureError.value = '';
  try {
    const result = await lookupBibleReference(scriptureQuery.value, bibleTranslation.value);
    scriptureEntry.value = {
      reference: result.reference,
      translation: result.translation,
      verses: result.verses,
    };
    const nextSlides = buildScriptureSlides(
      result.reference,
      result.translation,
      result.verses,
      maxLinesPerSlide.value,
    );
    if (goLiveImmediately && nextSlides[0]) {
      projectSlide(nextSlides[0]);
    }
  } catch (err) {
    scriptureError.value = err instanceof Error ? err.message : 'Could not look up reference.';
  } finally {
    scriptureLoading.value = false;
  }
}

function loadCustomScripture(goLiveImmediately: boolean): void {
  const text = customVerseText.value.trim();
  if (!text) {
    Notify.create({ type: 'warning', message: 'Paste verse text first.' });
    return;
  }
  const reference = customRef.value.trim() || 'Scripture';
  const translation = customTranslation.value.trim() || 'Custom';
  const nextSlides = buildCustomScriptureSlides(
    reference,
    text,
    translation,
    maxLinesPerSlide.value,
  );
  scriptureEntry.value = {
    reference,
    translation,
    verses: text
      .split(/\r?\n+/)
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => ({ text: line })),
  };
  if (goLiveImmediately && nextSlides[0]) {
    projectSlide(nextSlides[0]);
  }
}

function loadAnnouncementSlides(goLiveImmediately: boolean): void {
  const body = announcementBody.value.trim();
  if (!body) {
    Notify.create({ type: 'warning', message: 'Enter slide content first.' });
    return;
  }
  const title = announcementTitle.value.trim() || 'Announcement';
  const labelBase = announcementSubtitle.value.trim() || 'Announcement';
  const blocks = body
    .split(/\r?\n\s*\r?\n/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0);

  const deckId = `custom-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'slide'}`;
  const nextSlides: ProjectorSlide[] = blocks.map((lines, index) => ({
    songId: deckId,
    songTitle: title,
    artist: labelBase,
    sectionId: `${deckId}__${index + 1}`,
    sectionLabel: blocks.length > 1 ? `${labelBase} (${index + 1}/${blocks.length})` : labelBase,
    lines,
  }));

  announcementDeck.value = nextSlides;
  if (goLiveImmediately && nextSlides[0]) {
    projectSlide(nextSlides[0]);
  }
}

function selectSong(song: Song, goLiveImmediately: boolean): void {
  selectedSongId.value = song.id;
  if (!goLiveImmediately) return;
  const songSlides = buildSongSlides(song, maxLinesPerSlide.value);
  if (!songSlides.length) {
    Notify.create({ type: 'warning', message: `"${song.title}" has no lyrics to project yet.` });
    return;
  }
  projectSlide(songSlides[0]!);
}

function addToQueue(songId: string): void {
  if (!queueSongIds.value.includes(songId)) {
    queueSongIds.value.push(songId);
    Notify.create({ type: 'positive', message: 'Added to current lineup', timeout: 1500 });
  }
}

function loadSetListQueue(setListId: string | null): void {
  if (!setListId) {
    queueSongIds.value = [];
    return;
  }
  const found = store.setLists.find((item) => item.id === setListId);
  if (!found) return;
  queueSongIds.value = [...found.songs]
    .sort((a, b) => a.order - b.order)
    .map((item) => item.songId);
  const firstSong = queueSongs.value[0];
  if (firstSong) {
    selectedSongId.value = firstSong.id;
  }
}

function isSlideLive(slide: ProjectorSlide): boolean {
  const live = projectorState.value.slide;
  return Boolean(
    live &&
    !projectorState.value.cleared &&
    !projectorState.value.blackout &&
    live.songId === slide.songId &&
    live.sectionId === slide.sectionId,
  );
}

function goPrevSlide(): void {
  if (!canGoPrev.value) return;
  const prev = slides.value[liveSlideIndex.value - 1];
  if (prev) projectSlide(prev);
}

function goNextSlide(): void {
  if (!slides.value.length) return;
  const nextIndex = liveSlideIndex.value < 0 ? 0 : liveSlideIndex.value + 1;
  const next = slides.value[nextIndex];
  if (next) projectSlide(next);
}

function toggleClear(): void {
  projectorState.value = {
    ...projectorState.value,
    cleared: !projectorState.value.cleared,
    blackout: false,
  };
  syncState();
}

function toggleBlackout(): void {
  projectorState.value = {
    ...projectorState.value,
    blackout: !projectorState.value.blackout,
  };
  syncState();
}

function startTimer(minutes: number): void {
  nowTick.value = Date.now();
  projectorState.value = {
    ...projectorState.value,
    timerEndsAt: nowTick.value + minutes * 60_000,
  };
  syncState();
  Notify.create({
    type: 'info',
    message: `Projector timer started · ${minutes} min`,
    timeout: 1800,
  });
}

function clearTimer(): void {
  projectorState.value = {
    ...projectorState.value,
    timerEndsAt: null,
  };
  syncState();
}

function adjustFontScale(delta: number): void {
  const next = Math.min(
    2.2,
    Math.max(0.5, Number((projectorState.value.fontSizeScale + delta).toFixed(2))),
  );
  projectorState.value = {
    ...projectorState.value,
    fontSizeScale: next,
  };
  syncState();
}

function getLyricMatchSnippet(song: Song): string {
  const query = searchQuery.value.trim().toLowerCase();
  if (!query || song.title.toLowerCase().includes(query)) return '';
  for (const section of song.sections) {
    for (const line of section.content) {
      if (line.lyrics.toLowerCase().includes(query)) {
        return line.lyrics.trim();
      }
    }
  }
  return '';
}

function handleKeydown(event: KeyboardEvent): void {
  const target = event.target as HTMLElement | null;
  const isTyping =
    target?.tagName === 'INPUT' || target?.tagName === 'TEXTAREA' || target?.isContentEditable;

  if (event.key === '/' && !isTyping) {
    event.preventDefault();
    searchInputRef.value?.focus();
    return;
  }

  if (isTyping) return;

  if (event.key === 'ArrowRight' || event.key === 'ArrowDown' || event.key === 'PageDown') {
    event.preventDefault();
    goNextSlide();
  } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp' || event.key === 'PageUp') {
    event.preventDefault();
    goPrevSlide();
  } else if (event.key === 'c' || event.key === 'C') {
    event.preventDefault();
    toggleClear();
  } else if (event.key === 'b' || event.key === 'B') {
    event.preventDefault();
    toggleBlackout();
  }
}

function onTranslationChange(): void {
  if (scriptureQuery.value.trim() && scriptureEntry.value) {
    void lookupScripture(false);
  }
}

onMounted(() => {
  preloadBible('KJV');
  preloadBible('BSB');

  const songIdParam = typeof route.query.songId === 'string' ? route.query.songId : '';
  const setListIdParam = typeof route.query.setListId === 'string' ? route.query.setListId : '';

  if (setListIdParam) {
    selectedSetListId.value = setListIdParam;
    loadSetListQueue(setListIdParam);
  }
  if (songIdParam) {
    const song = store.songs.find((item) => item.id === songIdParam);
    if (song) selectSong(song, false);
  } else if (!selectedSongId.value && projectorState.value.slide?.songId) {
    selectedSongId.value = projectorState.value.slide.songId;
  }

  syncState();
  shareHeartbeat = setInterval(syncState, 20_000);
  timerTick = setInterval(() => {
    nowTick.value = Date.now();
  }, 500);
  window.addEventListener('keydown', handleKeydown);
});

onBeforeUnmount(() => {
  if (shareHeartbeat) clearInterval(shareHeartbeat);
  if (timerTick) clearInterval(timerTick);
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.console-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 18px;
}

.toolbar-kicker {
  display: block;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.09em;
  color: #82b1ff;
}

.toolbar-subtitle {
  margin: 3px 0 0;
  color: #96abc0;
  font-size: 0.82rem;
}

.toolbar-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.console-grid {
  display: grid;
  grid-template-columns: minmax(290px, 380px) minmax(0, 1fr);
  gap: 16px;
  align-items: start;
}

.panel {
  min-width: 0;
  padding: 16px;
  border-radius: 16px;
  background: rgba(13, 27, 42, 0.78);
  border: 1px solid rgba(255, 255, 255, 0.1);
}

.panel-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 10px;
}

.panel-title {
  font-weight: 700;
  font-size: 0.96rem;
  color: #f3f7fb;
}

.shortcut-hint {
  font-size: 0.74rem;
  color: #8ea4ba;
}

.setlist-loader {
  margin-bottom: 12px;
}

.sub-label {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  color: #8ea4ba;
  margin: 10px 0 8px;
}

.song-results {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.song-results--scroll {
  max-height: 430px;
  overflow-y: auto;
  padding-right: 4px;
}

.song-result-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  padding: 10px 12px;
  border-radius: 12px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(255, 255, 255, 0.07);
  cursor: pointer;
  transition:
    border-color 0.15s ease,
    background 0.15s ease;
}

.song-result-item:hover {
  background: rgba(255, 255, 255, 0.07);
}

.song-result-item.active {
  border-color: rgba(100, 181, 246, 0.6);
  background: rgba(25, 118, 210, 0.16);
}

.song-result-copy {
  min-width: 0;
}

.song-result-title {
  font-weight: 600;
  color: #f4f7fb;
  font-size: 0.9rem;
}

.song-result-artist {
  font-size: 0.76rem;
  color: #96abc0;
}

.song-lyric-match {
  margin-top: 3px;
  font-size: 0.75rem;
  color: #90caf9;
  font-style: italic;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.song-result-btns {
  display: flex;
  align-items: center;
  gap: 4px;
  flex-shrink: 0;
}

.preview-header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 12px;
}

.live-indicator {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 4px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  font-weight: 700;
  letter-spacing: 0.07em;
  background: rgba(76, 175, 80, 0.18);
  color: #81c784;
  border: 1px solid rgba(129, 199, 132, 0.35);
}

.live-indicator.offline {
  background: rgba(255, 255, 255, 0.06);
  color: #b0bec5;
  border-color: rgba(255, 255, 255, 0.12);
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.preview-controls {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.lines-select {
  min-width: 138px;
}

.theme-select {
  min-width: 126px;
}

.overlay-select {
  min-width: 122px;
}

.live-preview-box {
  position: relative;
  width: 100%;
  max-width: 100%;
  box-sizing: border-box;
  aspect-ratio: 16 / 7;
  min-height: 170px;
  border-radius: 14px;
  padding: 20px;
  display: flex;
  align-items: center;
  justify-content: center;
  text-align: center;
  border: 1px solid rgba(255, 255, 255, 0.12);
  margin-bottom: 14px;
  overflow: hidden;
}

.preview-timer {
  position: absolute;
  top: 10px;
  right: 12px;
  z-index: 2;
  padding: 3px 10px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.42);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #ffffff;
  font-size: 0.82rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.03em;
  line-height: 1.4;
}

.theme-swatch {
  display: inline-block;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.3);
}

.live-preview-box.is-blackout {
  background: #000000 !important;
}

.live-preview-box.has-custom-bg .preview-slide,
.preview-standby,
.preview-slide-img {
  position: relative;
  z-index: 1;
}

.preview-slide-meta {
  color: #dbe8f5;
}

.live-preview-box.has-custom-bg .preview-lines p,
.live-preview-box.has-custom-bg .preview-standby {
  color: #ffffff;
  text-shadow: 0 2px 10px rgba(0, 0, 0, 0.85);
}

.preview-slide,
.preview-standby,
.preview-slide-img {
  position: relative;
  z-index: 1;
}

.preview-slide-meta {
  font-size: 0.74rem;
  color: #9bb4cc;
  margin-bottom: 8px;
  text-transform: uppercase;
  letter-spacing: 0.06em;
}

.preview-lines p {
  margin: 0 0 4px;
  font-size: 1.15rem;
  font-weight: 700;
  color: #ffffff;
  line-height: 1.3;
  text-shadow: 0 2px 8px rgba(0, 0, 0, 0.45);
}

.preview-standby {
  color: #7d93a8;
  font-size: 0.9rem;
}

.live-preview-box.is-light-theme {
  border-color: rgba(11, 29, 51, 0.16);
}

.live-preview-box.is-light-theme .preview-timer {
  background: rgba(11, 29, 51, 0.08);
  border-color: rgba(11, 29, 51, 0.18);
  color: #0b1d33;
}

.live-preview-box.is-light-theme .preview-slide,
.preview-standby,
.preview-slide-img {
  position: relative;
  z-index: 1;
}

.preview-slide-meta {
  color: #3f5870;
}

.live-preview-box.is-light-theme .preview-lines p {
  color: #0b1d33 !important;
  text-shadow: none;
}

.live-preview-box.is-light-theme .preview-standby {
  color: #4a6278 !important;
  text-shadow: none;
}

.slide-nav-bar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.nav-buttons {
  display: flex;
  gap: 8px;
}

.slides-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(220px, 100%), 1fr));
  gap: 10px;
}

.slide-card {
  min-width: 0;
  width: 100%;
  text-align: left;
  padding: 12px;
  border-radius: 12px;
  border: 1px solid rgba(255, 255, 255, 0.1);
  background: rgba(255, 255, 255, 0.04);
  color: #e6eef6;
  cursor: pointer;
  transition:
    transform 0.12s ease,
    border-color 0.15s ease,
    background 0.15s ease;
}

.slide-card:hover {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(130, 177, 255, 0.4);
}

.slide-card.is-live {
  background: rgba(25, 118, 210, 0.22);
  border-color: #64b5f6;
  box-shadow: 0 0 0 1px rgba(100, 181, 246, 0.35);
}

.slide-card-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 8px;
}

.slide-card-badge {
  font-size: 0.75rem;
  font-weight: 700;
  color: #90caf9;
  text-transform: uppercase;
  letter-spacing: 0.04em;
}

.slide-live-tag {
  padding: 2px 7px;
  border-radius: 999px;
  font-size: 0.66rem;
  font-weight: 700;
  background: #4caf50;
  color: #061409;
}

.slide-card-lyrics {
  font-size: 0.85rem;
  line-height: 1.4;
  color: #e4edf5;
  overflow-wrap: anywhere;
}

.preview-slide-img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
  border-radius: 6px;
}

.slide-card-thumb {
  display: block;
  width: 100%;
  aspect-ratio: 16 / 9;
  object-fit: cover;
  border-radius: 6px;
  background: #000000;
}

.empty-hint {
  padding: 18px;
  text-align: center;
  color: #8ea4ba;
  font-size: 0.88rem;
}

.scripture-lookup-row {
  display: flex;
  align-items: stretch;
  gap: 8px;
}

.scripture-query-input {
  flex: 1;
  min-width: 0;
}

.scripture-custom-form {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.scripture-meta-row {
  display: grid;
  grid-template-columns: minmax(0, 1.4fr) minmax(0, 1fr);
  gap: 8px;
}

.qr-dialog-card {
  width: 100%;
  max-width: 380px;
}

.qr-frame {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 228px;
  height: 228px;
  padding: 10px;
  border-radius: 14px;
  background: #ffffff;
}

.qr-image {
  display: block;
  width: 100%;
  height: 100%;
}

.qr-url-box {
  width: 100%;
  padding: 8px 10px;
  border-radius: 8px;
  background: rgba(7, 29, 48, 0.7);
  border: 1px solid #214561;
  color: #b8c8d4;
  font-size: 0.74rem;
  word-break: break-all;
  text-align: center;
}

@media (max-width: 960px) {
  .console-grid {
    grid-template-columns: minmax(0, 1fr);
  }

  .song-results--scroll {
    max-height: 240px;
  }
}

@media (max-width: 640px) {
  .source-mode-toggle {
    width: 100%;
    display: grid;
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }

  .live-preview-box {
    aspect-ratio: auto;
    min-height: 148px;
    padding: 16px;
  }

  .toolbar-actions {
    width: 100%;
  }

  .toolbar-actions :deep(.q-btn) {
    flex: 1 1 calc(50% - 8px);
  }

  .panel {
    padding: 12px;
  }

  .shortcut-hint {
    display: none;
  }
}
</style>
