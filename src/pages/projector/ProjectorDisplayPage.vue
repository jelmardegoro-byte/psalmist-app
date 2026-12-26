<template>
  <div
    ref="stageRef"
    class="projector-stage"
    :class="[
      `theme--${state.theme}`,
      {
        'is-blackout': state.blackout,
        'has-custom-bg': Boolean(state.customBackgroundUrl) && !state.blackout,
        'cursor-hidden': !controlsVisible,
      },
    ]"
    :style="stageBgStyle"
    @mousemove="revealControls"
    @dblclick="toggleFullscreen"
  >
    <template v-if="!state.blackout">
      <div v-if="state.slide && !state.cleared" ref="slideContainerRef" class="slide-container">
        <div v-if="state.showSongTitle" class="slide-header">
          <span class="slide-song-title">{{ state.slide.songTitle }}</span>
          <span class="slide-section-pill">{{ state.slide.sectionLabel }}</span>
        </div>

        <div class="lyrics-block" :style="lyricsStyle">
          <p
            v-for="(line, index) in state.slide.lines"
            :key="`${state.slide.sectionId}-${index}`"
            class="lyric-line"
          >
            {{ line }}
          </p>
        </div>
      </div>

      <div v-else class="standby-mark">
        <img src="~@/assets/church-logo.png" alt="" class="standby-logo" />
        <p v-if="remoteError" class="remote-error-note">{{ remoteError }}</p>
      </div>
    </template>

    <div v-if="showTimer && !state.blackout" class="projector-timer" aria-label="Countdown timer">
      {{ timerLabel }}
    </div>

    <div v-show="controlsVisible" class="floating-controls">
      <q-btn
        round
        dense
        unelevated
        color="dark"
        text-color="white"
        :icon="isFullscreen ? 'fullscreen_exit' : 'fullscreen'"
        aria-label="Toggle fullscreen"
        @click.stop="toggleFullscreen"
      >
        <q-tooltip>Toggle Fullscreen (F)</q-tooltip>
      </q-btn>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { subscribeToFirestoreProjectorState } from '@/services/firestoreRepository';
import {
  DEFAULT_PROJECTOR_STATE,
  formatTimerRemaining,
  loadProjectorState,
  subscribeToProjectorState,
  type ProjectorState,
} from '@/services/projectorSync';

const route = useRoute();
const sessionId = computed(() => {
  const raw = route.query.session;
  return typeof raw === 'string' ? raw.trim().replace(/[\\/]+$/, '') : '';
});

const stageRef = ref<HTMLElement | null>(null);
const slideContainerRef = ref<HTMLElement | null>(null);
const state = ref<ProjectorState>({ ...DEFAULT_PROJECTOR_STATE });
const isFullscreen = ref(false);
const controlsVisible = ref(true);
const fitMultiplier = ref(1);
const remoteError = ref('');
const nowTick = ref(Date.now());

let hideTimer: ReturnType<typeof setTimeout> | null = null;
let timerTick: ReturnType<typeof setInterval> | null = null;
let unsubscribe: (() => void) | null = null;
let unsubscribeRemote: (() => void) | null = null;
let resizeObserver: ResizeObserver | null = null;

const lyricsStyle = computed(() => ({
  '--font-scale': String((state.value.fontSizeScale || 1) * fitMultiplier.value),
}));

const stageBgStyle = computed(() => {
  const url = state.value.customBackgroundUrl;
  if (!url || state.value.blackout) return undefined;
  return {
    backgroundImage: `linear-gradient(rgba(5, 11, 22, 0.45), rgba(5, 11, 22, 0.55)), url("${url}")`,
    backgroundSize: 'cover',
    backgroundPosition: 'center',
  };
});

const timerRemainingMs = computed(() => {
  const endsAt = state.value.timerEndsAt;
  if (typeof endsAt !== 'number' || !Number.isFinite(endsAt)) return 0;
  return Math.max(0, endsAt - nowTick.value);
});
const showTimer = computed(() => timerRemainingMs.value > 0);
const timerLabel = computed(() => formatTimerRemaining(timerRemainingMs.value));

async function fitSlideToViewport(): Promise<void> {
  fitMultiplier.value = 1;
  await nextTick();

  const stage = stageRef.value;
  const container = slideContainerRef.value;
  if (!stage || !container) return;

  const style = window.getComputedStyle(stage);
  const padY = parseFloat(style.paddingTop) + parseFloat(style.paddingBottom);
  const padX = parseFloat(style.paddingLeft) + parseFloat(style.paddingRight);
  const maxHeight = stage.clientHeight - padY;
  const maxWidth = stage.clientWidth - padX;

  if (maxHeight <= 0 || maxWidth <= 0) return;

  let low = 0.35;
  let high = 1;
  if (container.scrollHeight <= maxHeight && container.scrollWidth <= maxWidth) {
    return;
  }

  for (let i = 0; i < 8; i += 1) {
    const mid = (low + high) / 2;
    fitMultiplier.value = mid;
    await nextTick();
    if (container.scrollHeight <= maxHeight && container.scrollWidth <= maxWidth) {
      low = mid;
    } else {
      high = mid;
    }
  }
  fitMultiplier.value = Number(low.toFixed(3));
}

function revealControls(): void {
  controlsVisible.value = true;
  if (hideTimer) clearTimeout(hideTimer);
  hideTimer = setTimeout(() => {
    controlsVisible.value = false;
  }, 2400);
}

async function toggleFullscreen(): Promise<void> {
  if (!document.fullscreenElement) {
    await stageRef.value?.requestFullscreen?.().catch(() => undefined);
  } else {
    await document.exitFullscreen?.().catch(() => undefined);
  }
}

function handleFullscreenChange(): void {
  isFullscreen.value = Boolean(document.fullscreenElement);
}

function handleKeydown(event: KeyboardEvent): void {
  if (event.key === 'f' || event.key === 'F') {
    event.preventDefault();
    void toggleFullscreen();
  }
}

watch(
  () => [
    state.value.slide?.songId,
    state.value.slide?.sectionId,
    state.value.slide?.lines.length,
    state.value.fontSizeScale,
    state.value.showSongTitle,
    state.value.cleared,
    state.value.blackout,
  ],
  () => {
    void fitSlideToViewport();
  },
);

onMounted(() => {
  const applyIncomingState = (next: ProjectorState) => {
    if ((next.updatedAt || 0) >= (state.value.updatedAt || 0)) {
      state.value = next;
      remoteError.value = '';
    }
  };

  if (sessionId.value) {
    const localCached = loadProjectorState(sessionId.value);
    if (localCached.slide || localCached.cleared || localCached.blackout) {
      state.value = localCached;
    }

    unsubscribe = subscribeToProjectorState(applyIncomingState, sessionId.value);
    unsubscribeRemote = subscribeToFirestoreProjectorState(
      sessionId.value,
      (next) => {
        if (!next) {
          if (!state.value.slide && !state.value.cleared && !state.value.blackout) {
            remoteError.value = 'Waiting for host to go live…';
          }
          return;
        }
        applyIncomingState(next);
      },
      (err) => {
        if (!state.value.slide) {
          remoteError.value = /permission/i.test(err.message)
            ? 'Live session blocked by Firestore rules — deploy updated firestore.rules.'
            : 'Unable to connect to live session.';
        }
      },
    );
  } else {
    state.value = loadProjectorState();
    unsubscribe = subscribeToProjectorState((next) => {
      state.value = next;
    });
  }
  revealControls();
  void fitSlideToViewport();
  if (stageRef.value && typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(() => {
      void fitSlideToViewport();
    });
    resizeObserver.observe(stageRef.value);
  }
  document.addEventListener('fullscreenchange', handleFullscreenChange);
  window.addEventListener('keydown', handleKeydown);
  timerTick = setInterval(() => {
    nowTick.value = Date.now();
  }, 500);
});

onBeforeUnmount(() => {
  unsubscribe?.();
  unsubscribeRemote?.();
  resizeObserver?.disconnect();
  if (hideTimer) clearTimeout(hideTimer);
  if (timerTick) clearInterval(timerTick);
  document.removeEventListener('fullscreenchange', handleFullscreenChange);
  window.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
.projector-stage {
  position: relative;
  width: 100vw;
  height: 100dvh;
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: clamp(24px, 4.5vh, 64px) clamp(28px, 5vw, 80px);
  color: #ffffff;
  user-select: none;
  transition: background 0.25s ease;
}

.projector-stage.cursor-hidden {
  cursor: none;
}

.projector-stage.theme--midnight {
  background:
    radial-gradient(circle at 20% 20%, rgba(25, 118, 210, 0.28), transparent 46%),
    radial-gradient(circle at 80% 80%, rgba(212, 160, 23, 0.16), transparent 44%),
    linear-gradient(160deg, #040912 0%, #091526 55%, #0e2038 100%);
}

.projector-stage.theme--obsidian {
  background: #000000;
}

.projector-stage.theme--warm-dark {
  background:
    radial-gradient(circle at 50% 25%, rgba(212, 160, 23, 0.2), transparent 52%),
    linear-gradient(170deg, #0c0d12 0%, #171822 100%);
}

.projector-stage.theme--cathedral-gold {
  background:
    radial-gradient(circle at 50% 15%, rgba(217, 164, 65, 0.28), transparent 52%),
    radial-gradient(circle at 85% 85%, rgba(120, 45, 60, 0.24), transparent 48%),
    linear-gradient(160deg, #160d18 0%, #1f1424 55%, #120c14 100%);
}

.projector-stage.theme--emerald-grace {
  background:
    radial-gradient(circle at 25% 20%, rgba(26, 158, 130, 0.26), transparent 48%),
    radial-gradient(circle at 80% 80%, rgba(16, 110, 140, 0.22), transparent 48%),
    linear-gradient(160deg, #041517 0%, #092629 55%, #061b22 100%);
}

.projector-stage.theme--royal-purple {
  background:
    radial-gradient(circle at 30% 20%, rgba(140, 82, 255, 0.25), transparent 50%),
    radial-gradient(circle at 80% 80%, rgba(212, 160, 23, 0.14), transparent 45%),
    linear-gradient(160deg, #0e071c 0%, #1c1036 55%, #130b24 100%);
}

.projector-stage.theme--sunset-amber {
  background:
    radial-gradient(circle at 75% 20%, rgba(230, 115, 45, 0.24), transparent 50%),
    radial-gradient(circle at 20% 85%, rgba(180, 60, 60, 0.2), transparent 48%),
    linear-gradient(160deg, #170d0a 0%, #261611 55%, #140c0a 100%);
}

.projector-stage.theme--clean-light {
  background:
    radial-gradient(circle at 50% 0%, rgba(195, 163, 91, 0.14), transparent 55%),
    linear-gradient(180deg, #f7f9fc 0%, #e9eff6 100%);
  color: #0b1d33;
}

.projector-stage.theme--clean-light .lyric-line {
  color: #0b1d33;
  text-shadow: none;
}

.projector-stage.theme--clean-light .slide-song-title {
  color: #3f5870;
}

.projector-stage.theme--clean-light .slide-section-pill {
  color: #0b1d33;
  background: rgba(11, 29, 51, 0.08);
  border-color: rgba(11, 29, 51, 0.16);
}

.projector-stage.is-blackout {
  background: #000000 !important;
}

.projector-stage.has-custom-bg {
  color: #ffffff;
}

.projector-stage.has-custom-bg .lyric-line {
  color: #ffffff;
  text-shadow:
    0 4px 22px rgba(0, 0, 0, 0.85),
    0 1px 4px rgba(0, 0, 0, 0.92);
}

.projector-stage.has-custom-bg .slide-song-title {
  color: #dbe8f5;
}

.projector-stage.has-custom-bg .slide-section-pill {
  color: #ffffff;
  background: rgba(0, 0, 0, 0.4);
  border-color: rgba(255, 255, 255, 0.25);
}

.projector-timer {
  position: absolute;
  top: clamp(18px, 3vh, 36px);
  right: clamp(20px, 3.5vw, 48px);
  z-index: 5;
  padding: 6px 16px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.4);
  border: 1px solid rgba(255, 255, 255, 0.2);
  color: #ffffff;
  font-size: clamp(1.1rem, 2.2vw, 2rem);
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  letter-spacing: 0.04em;
  line-height: 1.2;
}

.projector-stage.theme--clean-light .projector-timer {
  background: rgba(11, 29, 51, 0.08);
  border-color: rgba(11, 29, 51, 0.18);
  color: #0b1d33;
}

.slide-container {
  width: min(1220px, 100%);
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(18px, 3vh, 36px);
}

.slide-header {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  padding: 6px 16px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.08);
  border: 1px solid rgba(255, 255, 255, 0.14);
  font-size: clamp(0.8rem, 1.4vw, 1.05rem);
  color: rgba(255, 255, 255, 0.8);
}

.slide-song-title {
  font-weight: 600;
}

.slide-section-pill {
  padding: 2px 10px;
  border-radius: 999px;
  background: rgba(25, 118, 210, 0.38);
  color: #e3f2fd;
  font-weight: 700;
  text-transform: uppercase;
  font-size: 0.78em;
  letter-spacing: 0.06em;
}

.lyrics-block {
  display: flex;
  flex-direction: column;
  gap: clamp(10px, 1.8vh, 22px);
}

.lyric-line {
  margin: 0;
  font-size: calc(clamp(1.6rem, min(4.2vw, 7.2vh), 4.2rem) * var(--font-scale, 1));
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: -0.01em;
  color: #ffffff;
  overflow-wrap: anywhere;
  text-shadow:
    0 4px 22px rgba(0, 0, 0, 0.72),
    0 1px 4px rgba(0, 0, 0, 0.85);
}

.standby-mark {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
  text-align: center;
}

.remote-error-note {
  margin: 0;
  padding: 6px 12px;
  border-radius: 8px;
  background: rgba(255, 193, 7, 0.14);
  border: 1px solid rgba(255, 193, 7, 0.35);
  color: #ffe082;
  font-size: 0.85rem;
}

.standby-logo {
  width: clamp(96px, 14vw, 160px);
  height: clamp(96px, 14vw, 160px);
  border-radius: 50%;
  object-fit: cover;
  opacity: 0.22;
}

.floating-controls {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 10;
  opacity: 0.88;
}
</style>
