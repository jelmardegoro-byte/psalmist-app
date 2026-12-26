<template>
  <div
    v-if="activeOverlay !== 'none'"
    class="projector-overlay-layer"
    :class="[`overlay--${activeOverlay}`, { 'is-light': isLight }]"
    aria-hidden="true"
  >
    <template v-if="activeOverlay === 'rays'">
      <span
        v-for="(ray, idx) in RAYS"
        :key="`ray-${idx}`"
        class="overlay-ray"
        :style="ray"
      />
    </template>
    <template v-else>
      <span
        v-for="(item, idx) in particles"
        :key="`${activeOverlay}-${idx}`"
        class="overlay-particle"
        :style="item"
      />
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, type CSSProperties } from 'vue';
import { getProjectorOverlay, type ProjectorOverlayId } from '@/services/projectorThemes';

const props = withDefaults(
  defineProps<{
    overlay?: string | null | undefined;
    isLight?: boolean;
  }>(),
  {
    overlay: 'none',
    isLight: false,
  },
);

const activeOverlay = computed<ProjectorOverlayId>(() => getProjectorOverlay(props.overlay).value);

const PARTICLE_SEEDS = [
  { left: 4, size: 18, duration: 15, delay: -2, opacity: 0.16, drift: 18 },
  { left: 9, size: 34, duration: 21, delay: -9, opacity: 0.12, drift: -22 },
  { left: 14, size: 14, duration: 13, delay: -5, opacity: 0.2, drift: 14 },
  { left: 19, size: 26, duration: 18, delay: -12, opacity: 0.14, drift: -16 },
  { left: 25, size: 42, duration: 24, delay: -4, opacity: 0.1, drift: 24 },
  { left: 31, size: 16, duration: 14, delay: -11, opacity: 0.18, drift: -12 },
  { left: 36, size: 28, duration: 19, delay: -7, opacity: 0.13, drift: 20 },
  { left: 42, size: 12, duration: 12, delay: -3, opacity: 0.22, drift: -15 },
  { left: 47, size: 38, duration: 22, delay: -15, opacity: 0.11, drift: 16 },
  { left: 53, size: 20, duration: 16, delay: -8, opacity: 0.17, drift: -20 },
  { left: 58, size: 30, duration: 20, delay: -1, opacity: 0.13, drift: 22 },
  { left: 64, size: 15, duration: 14, delay: -10, opacity: 0.19, drift: -14 },
  { left: 69, size: 44, duration: 25, delay: -17, opacity: 0.09, drift: 18 },
  { left: 75, size: 22, duration: 17, delay: -6, opacity: 0.15, drift: -18 },
  { left: 80, size: 13, duration: 13, delay: -13, opacity: 0.21, drift: 12 },
  { left: 86, size: 32, duration: 21, delay: -4, opacity: 0.12, drift: -22 },
  { left: 91, size: 19, duration: 15, delay: -11, opacity: 0.17, drift: 15 },
  { left: 96, size: 28, duration: 19, delay: -8, opacity: 0.13, drift: -16 },
];

const RAYS: CSSProperties[] = [
  { left: '10%', width: '24%', animationDuration: '18s', animationDelay: '-2s' },
  { left: '38%', width: '28%', animationDuration: '23s', animationDelay: '-9s' },
  { left: '66%', width: '22%', animationDuration: '20s', animationDelay: '-5s' },
];

const particles = computed<CSSProperties[]>(() => {
  const mode = activeOverlay.value;
  return PARTICLE_SEEDS.map((seed, index) => {
    const sizeScale = mode === 'bokeh' ? 1.7 : mode === 'stars' ? 0.18 : mode === 'dust' ? 0.24 : 1;
    const px = Math.max(2, Math.round(seed.size * sizeScale));
    const topPct = ((index * 37) % 88) + 6;
    return {
      left: `${seed.left}%`,
      ...(mode === 'stars' ? { top: `${topPct}%` } : {}),
      width: `${px}px`,
      height: `${px}px`,
      animationDuration: `${seed.duration}s`,
      animationDelay: `${seed.delay}s`,
      '--p-opacity': String(mode === 'stars' ? Math.min(0.85, seed.opacity * 3.5) : seed.opacity),
      '--p-drift': `${seed.drift}px`,
    };
  });
});
</script>

<style scoped>
.projector-overlay-layer {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
  container-type: size;
}

.overlay-particle {
  position: absolute;
  border-radius: 50%;
  will-change: transform, opacity;
}

/* Bubbles: crisp translucent circles rising gently */
.overlay--bubbles .overlay-particle {
  bottom: -60px;
  background: radial-gradient(
    circle at 35% 35%,
    rgba(255, 255, 255, 0.28),
    rgba(255, 255, 255, 0.1) 65%,
    rgba(255, 255, 255, 0.18) 100%
  );
  animation: overlayRise linear infinite;
}

.overlay--bubbles.is-light .overlay-particle {
  background: radial-gradient(
    circle at 35% 35%,
    rgba(11, 29, 51, 0.14),
    rgba(11, 29, 51, 0.06) 70%,
    rgba(11, 29, 51, 0.12) 100%
  );
}

/* Soft Bokeh: larger blurred glowing orbs */
.overlay--bokeh .overlay-particle {
  bottom: -90px;
  background: radial-gradient(circle, rgba(255, 255, 255, 0.36) 0%, rgba(255, 255, 255, 0) 72%);
  filter: blur(2px);
  animation: overlayRise linear infinite;
}

.overlay--bokeh.is-light .overlay-particle {
  background: radial-gradient(circle, rgba(25, 118, 210, 0.18) 0%, rgba(25, 118, 210, 0) 72%);
}

/* Dust: tiny glowing motes drifting upward */
.overlay--dust .overlay-particle {
  bottom: -20px;
  background: rgba(255, 236, 179, 0.9);
  box-shadow: 0 0 8px rgba(255, 224, 130, 0.65);
  animation: overlayRise linear infinite;
}

.overlay--dust.is-light .overlay-particle {
  background: rgba(180, 130, 30, 0.55);
  box-shadow: 0 0 6px rgba(180, 130, 30, 0.35);
}

/* Starfield: twinkling stars across the canvas */
.overlay--stars .overlay-particle {
  background: #ffffff;
  box-shadow: 0 0 8px rgba(255, 255, 255, 0.75);
  animation: overlayTwinkle ease-in-out infinite;
}

.overlay--stars.is-light .overlay-particle {
  background: #3f5870;
  box-shadow: 0 0 6px rgba(63, 88, 112, 0.35);
}

/* Light Rays: soft diagonal worship beams */
.overlay-ray {
  position: absolute;
  top: -25%;
  height: 150%;
  background: linear-gradient(
    180deg,
    rgba(255, 255, 255, 0.14) 0%,
    rgba(255, 255, 255, 0.04) 55%,
    transparent 100%
  );
  transform-origin: top center;
  filter: blur(12px);
  animation: overlayRaySway ease-in-out infinite;
}

.overlay--rays.is-light .overlay-ray {
  background: linear-gradient(
    180deg,
    rgba(212, 160, 23, 0.16) 0%,
    rgba(212, 160, 23, 0.04) 55%,
    transparent 100%
  );
}

@keyframes overlayRise {
  0% {
    transform: translate3d(0, 0, 0) scale(0.92);
    opacity: 0;
  }
  12% {
    opacity: var(--p-opacity, 0.16);
  }
  85% {
    opacity: var(--p-opacity, 0.16);
  }
  100% {
    transform: translate3d(var(--p-drift, 16px), -120cqh, 0) scale(1.06);
    opacity: 0;
  }
}

@keyframes overlayTwinkle {
  0%,
  100% {
    opacity: 0.15;
    transform: scale(0.85);
  }
  50% {
    opacity: var(--p-opacity, 0.75);
    transform: scale(1.25);
  }
}

@keyframes overlayRaySway {
  0%,
  100% {
    transform: rotate(-18deg) translateX(-4%);
    opacity: 0.45;
  }
  50% {
    transform: rotate(-10deg) translateX(6%);
    opacity: 0.85;
  }
}

@media (prefers-reduced-motion: reduce) {
  .overlay-particle,
  .overlay-ray {
    animation: none;
  }
}
</style>
