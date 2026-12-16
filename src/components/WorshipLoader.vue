<template>
  <div class="loader-overlay" role="status" aria-live="polite" aria-label="Loading Psalmist App">
    <div class="stage">
      <div class="center-word" aria-hidden="true">WORSHIP</div>
      <div class="ring-tilt" aria-hidden="true">
        <div class="ring-spin">
          <span
            v-for="(char, index) in ringChars"
            :key="index"
            class="ring-char"
            :style="{ '--i': index }"
          >
            {{ char }}
          </span>
        </div>
      </div>
    </div>
    <p class="loader-caption">Psalmist App</p>
  </div>
</template>

<script setup lang="ts">
const ringText = 'MADE TO WORSHIP · MADE TO WORSHIP · ';
const ringChars = Array.from(ringText);
</script>

<style scoped>
.loader-overlay {
  position: fixed;
  inset: 0;
  z-index: 9999;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 28px;
  background: radial-gradient(circle at 50% 45%, rgba(8, 127, 189, 0.16), transparent 62%), #071d30;
}

.stage {
  position: relative;
  width: 340px;
  height: 240px;
  display: grid;
  place-items: center;
  perspective: 900px;
  transform-style: preserve-3d;
}

.center-word {
  position: relative;
  font-size: 3.35rem;
  font-weight: 900;
  letter-spacing: 0.04em;
  line-height: 1;
  color: transparent;
  -webkit-text-stroke: 1.8px #f4f8fb;
  text-shadow: 0 0 24px rgba(114, 200, 240, 0.18);
  transform: translateZ(0);
  user-select: none;
}

.ring-tilt {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  transform-style: preserve-3d;
  transform: rotateZ(-28deg) rotateX(68deg);
  pointer-events: none;
}

.ring-spin {
  position: relative;
  width: 0;
  height: 0;
  transform-style: preserve-3d;
  animation: orbit-spin 10s linear infinite;
}

.ring-char {
  position: absolute;
  left: 0;
  top: 0;
  font-size: 1.15rem;
  font-weight: 800;
  letter-spacing: 0.02em;
  color: #c3a35b;
  text-shadow: 0 2px 10px rgba(7, 29, 48, 0.9);
  transform: translate(-50%, -50%) rotateY(calc(var(--i) * 10deg)) translateZ(134px);
  user-select: none;
}

.loader-caption {
  margin: 0;
  color: #9fb4c3;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

@keyframes orbit-spin {
  from {
    transform: rotateY(0deg);
  }
  to {
    transform: rotateY(360deg);
  }
}

@media (max-width: 480px) {
  .stage {
    transform: scale(0.82);
  }
}

@media (prefers-reduced-motion: reduce) {
  .ring-spin {
    animation: none;
  }
}
</style>
