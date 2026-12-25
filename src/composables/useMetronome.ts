import { onBeforeUnmount, ref } from 'vue';

/**
 * Parses the numerator from a time signature like "4/4", "3/4", or "6/8".
 */
export function parseBeatsPerMeasure(timeSignature?: string): number {
  const match = timeSignature?.trim().match(/^(\d+)\s*\/\s*\d+$/);
  const beats = match ? Number(match[1]) : 4;
  return Number.isFinite(beats) && beats >= 2 && beats <= 12 ? beats : 4;
}

/**
 * Lightweight Web Audio metronome with accented downbeat and tap-tempo support.
 */
export function useMetronome(initialBpm = 76) {
  const isPlaying = ref(false);
  const bpm = ref(initialBpm);
  const beatsPerMeasure = ref(4);
  const currentBeat = ref(0);

  let audioCtx: AudioContext | null = null;
  let timerId: ReturnType<typeof setInterval> | null = null;
  let tapTimestamps: number[] = [];

  function playClick(isDownbeat: boolean): void {
    if (typeof window === 'undefined') return;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    if (!audioCtx) {
      audioCtx = new AudioCtx();
    }
    if (audioCtx.state === 'suspended') {
      void audioCtx.resume().catch(() => undefined);
    }

    const now = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(isDownbeat ? 1100 : 780, now);

    gain.gain.setValueAtTime(isDownbeat ? 0.24 : 0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  function tick(): void {
    const nextBeat = (currentBeat.value % beatsPerMeasure.value) + 1;
    currentBeat.value = nextBeat;
    playClick(nextBeat === 1);
  }

  function restartInterval(): void {
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
    const intervalMs = Math.round(60_000 / Math.min(220, Math.max(40, bpm.value || 76)));
    timerId = setInterval(tick, intervalMs);
  }

  function start(nextBpm?: number, timeSignature?: string): void {
    if (typeof nextBpm === 'number' && Number.isFinite(nextBpm) && nextBpm > 0) {
      bpm.value = Math.min(220, Math.max(40, Math.round(nextBpm)));
    }
    if (timeSignature) {
      beatsPerMeasure.value = parseBeatsPerMeasure(timeSignature);
    }
    isPlaying.value = true;
    currentBeat.value = 0;
    tick();
    restartInterval();
  }

  function stop(): void {
    isPlaying.value = false;
    currentBeat.value = 0;
    if (timerId !== null) {
      clearInterval(timerId);
      timerId = null;
    }
  }

  function toggle(nextBpm?: number, timeSignature?: string): void {
    if (isPlaying.value) stop();
    else start(nextBpm, timeSignature);
  }

  function setTempo(nextBpm: number, timeSignature?: string): void {
    bpm.value = Math.min(220, Math.max(40, Math.round(nextBpm || 76)));
    if (timeSignature) {
      beatsPerMeasure.value = parseBeatsPerMeasure(timeSignature);
    }
    if (isPlaying.value) {
      restartInterval();
    }
  }

  function tap(): void {
    const now = Date.now();
    const last = tapTimestamps[tapTimestamps.length - 1];
    if (last && now - last > 2000) {
      tapTimestamps = [];
    }
    tapTimestamps.push(now);
    if (tapTimestamps.length > 5) {
      tapTimestamps = tapTimestamps.slice(-5);
    }
    if (tapTimestamps.length >= 2) {
      const intervals: number[] = [];
      for (let i = 1; i < tapTimestamps.length; i += 1) {
        intervals.push(tapTimestamps[i]! - tapTimestamps[i - 1]!);
      }
      const avgMs = intervals.reduce((sum, v) => sum + v, 0) / intervals.length;
      if (avgMs > 0) {
        setTempo(60_000 / avgMs);
      }
    }
  }

  onBeforeUnmount(() => {
    stop();
    if (audioCtx) {
      void audioCtx.close().catch(() => undefined);
      audioCtx = null;
    }
  });

  return {
    isPlaying,
    bpm,
    beatsPerMeasure,
    currentBeat,
    start,
    stop,
    toggle,
    setTempo,
    tap,
  };
}
