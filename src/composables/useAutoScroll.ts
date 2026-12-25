import { onBeforeUnmount, ref } from 'vue';

export type ScrollSpeed = 'slow' | 'medium' | 'fast';

const SPEED_PX_PER_SEC: Record<ScrollSpeed, number> = {
  slow: 18,
  medium: 32,
  fast: 52,
};

/**
 * Provides smooth hands-free vertical auto-scrolling with speed presets.
 */
export function useAutoScroll() {
  const isScrolling = ref(false);
  const speed = ref<ScrollSpeed>('medium');

  let frameId: number | null = null;
  let lastTimestamp = 0;
  let remainderPx = 0;

  function stop(): void {
    isScrolling.value = false;
    if (frameId !== null) {
      cancelAnimationFrame(frameId);
      frameId = null;
    }
    lastTimestamp = 0;
    remainderPx = 0;
  }

  function step(timestamp: number): void {
    if (!isScrolling.value) return;

    if (!lastTimestamp) {
      lastTimestamp = timestamp;
      frameId = requestAnimationFrame(step);
      return;
    }

    const elapsedSec = Math.min(0.1, (timestamp - lastTimestamp) / 1000);
    lastTimestamp = timestamp;
    remainderPx += SPEED_PX_PER_SEC[speed.value] * elapsedSec;

    const wholePx = Math.floor(remainderPx);
    if (wholePx >= 1) {
      remainderPx -= wholePx;
      window.scrollBy(0, wholePx);
    }

    const atBottom =
      window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2;
    if (atBottom) {
      stop();
      return;
    }

    frameId = requestAnimationFrame(step);
  }

  function start(): void {
    if (isScrolling.value || typeof window === 'undefined') return;
    isScrolling.value = true;
    lastTimestamp = 0;
    remainderPx = 0;
    frameId = requestAnimationFrame(step);
  }

  function toggle(): void {
    if (isScrolling.value) stop();
    else start();
  }

  function cycleSpeed(): void {
    const order: ScrollSpeed[] = ['slow', 'medium', 'fast'];
    const nextIdx = (order.indexOf(speed.value) + 1) % order.length;
    speed.value = order[nextIdx]!;
  }

  onBeforeUnmount(stop);

  return {
    isScrolling,
    speed,
    start,
    stop,
    toggle,
    cycleSpeed,
  };
}
