import type { Song } from '@/models/worship';

export type ProjectorTheme =
  | 'midnight'
  | 'obsidian'
  | 'warm-dark'
  | 'cathedral-gold'
  | 'emerald-grace'
  | 'royal-purple'
  | 'sunset-amber'
  | 'clean-light';

export interface ProjectorSlide {
  songId: string;
  songTitle: string;
  artist: string;
  sectionId: string;
  sectionLabel: string;
  lines: string[];
}

export interface ProjectorState {
  slide: ProjectorSlide | null;
  cleared: boolean;
  blackout: boolean;
  fontSizeScale: number;
  theme: ProjectorTheme;
  customBackgroundUrl?: string | null;
  showSongTitle: boolean;
  timerEndsAt: number | null;
  updatedAt: number;
}

const CHANNEL_NAME = 'psalmist-projector';
const STORAGE_KEY = 'psalmist_projector_state_v1';
const SESSION_ID_KEY = 'psalmist_projector_session_id_v1';

function scopedKey(key: string, scopeId?: string): string {
  return scopeId ? `${key}:${encodeURIComponent(scopeId)}` : key;
}

export function getStoredProjectorSessionId(userId?: string): string {
  try {
    return localStorage.getItem(scopedKey(SESSION_ID_KEY, userId))?.trim() ?? '';
  } catch {
    return '';
  }
}

export function getOrCreateProjectorSessionId(userId?: string): string {
  try {
    const key = scopedKey(SESSION_ID_KEY, userId);
    const existing = getStoredProjectorSessionId(userId);
    if (existing) return existing;
    const created = Math.random().toString(36).slice(2, 10);
    localStorage.setItem(key, created);
    if (userId) {
      localStorage.removeItem(scopedKey(SESSION_ID_KEY, userId));
      localStorage.removeItem(scopedKey(STORAGE_KEY, userId));
    }
    return created;
  } catch {
    return Math.random().toString(36).slice(2, 10);
  }
}

export const DEFAULT_PROJECTOR_STATE: ProjectorState = {
  slide: null,
  cleared: false,
  blackout: false,
  fontSizeScale: 1,
  theme: 'midnight',
  customBackgroundUrl: null,
  showSongTitle: true,
  timerEndsAt: null,
  updatedAt: 0,
};

/**
 * Formats a remaining-time duration (ms) as M:SS or H:MM:SS for projector displays.
 */
export function formatTimerRemaining(ms: number): string {
  const totalSeconds = Math.max(0, Math.ceil(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function chunkSectionLines(
  song: Song,
  sectionId: string,
  baseLabel: string,
  lines: string[],
  maxLinesPerSlide: number,
): ProjectorSlide[] {
  if (maxLinesPerSlide <= 0 || lines.length <= maxLinesPerSlide) {
    return [
      {
        songId: song.id,
        songTitle: song.title,
        artist: song.artist,
        sectionId,
        sectionLabel: baseLabel,
        lines,
      },
    ];
  }

  const totalChunks = Math.ceil(lines.length / maxLinesPerSlide);
  const result: ProjectorSlide[] = [];
  for (let i = 0; i < totalChunks; i += 1) {
    const slice = lines.slice(i * maxLinesPerSlide, (i + 1) * maxLinesPerSlide);
    result.push({
      songId: song.id,
      songTitle: song.title,
      artist: song.artist,
      sectionId: `${sectionId}__${i + 1}`,
      sectionLabel: `${baseLabel} (${i + 1}/${totalChunks})`,
      lines: slice,
    });
  }
  return result;
}

/**
 * Extracts clean lyric-only slides from a Song, splitting long sections into readable slides.
 */
export function buildSongSlides(song: Song, maxLinesPerSlide = 4): ProjectorSlide[] {
  const sortedSections = [...song.sections].sort((a, b) => a.order - b.order);
  const slides: ProjectorSlide[] = [];

  for (const section of sortedSections) {
    const lines = section.content
      .map((line) => line.lyrics.trim())
      .filter((text) => text.length > 0);
    if (!lines.length) continue;

    const baseLabel = section.sectionLabel?.trim() || section.type;
    slides.push(...chunkSectionLines(song, section.id, baseLabel, lines, maxLinesPerSlide));
  }

  if (!slides.length && song.lyricsRaw?.trim()) {
    const blocks = song.lyricsRaw
      .split(/\r?\n\s*\r?\n/)
      .map((block) =>
        block
          .split(/\r?\n/)
          .map((line) => line.trim())
          .filter(Boolean),
      )
      .filter((lines) => lines.length > 0);

    blocks.forEach((lines, index) => {
      const first = lines[0] ?? '';
      const isHeader = /^\[.*\]$/.test(first);
      const sectionLabel = isHeader ? first.slice(1, -1).trim() : `Slide ${index + 1}`;
      const bodyLines = isHeader ? lines.slice(1) : lines;
      if (!bodyLines.length) return;
      slides.push(
        ...chunkSectionLines(song, `raw-${index + 1}`, sectionLabel, bodyLines, maxLinesPerSlide),
      );
    });
  }

  return slides;
}

export function loadProjectorState(sessionId?: string): ProjectorState {
  try {
    const raw = localStorage.getItem(scopedKey(STORAGE_KEY, sessionId));
    if (!raw) return { ...DEFAULT_PROJECTOR_STATE };
    const parsed = JSON.parse(raw) as Partial<ProjectorState>;
    return {
      ...DEFAULT_PROJECTOR_STATE,
      ...parsed,
    };
  } catch {
    return { ...DEFAULT_PROJECTOR_STATE };
  }
}

export function publishProjectorState(state: ProjectorState, sessionId?: string): void {
  const payload: ProjectorState = JSON.parse(
    JSON.stringify({
      ...state,
      updatedAt: Date.now(),
    }),
  ) as ProjectorState;

  try {
    localStorage.setItem(scopedKey(STORAGE_KEY, sessionId), JSON.stringify(payload));
  } catch {
    // Ignore storage quota errors
  }

  if (typeof BroadcastChannel !== 'undefined') {
    const channel = new BroadcastChannel(scopedKey(CHANNEL_NAME, sessionId));
    channel.postMessage(payload);
    channel.close();
  }
}

export function subscribeToProjectorState(
  onUpdate: (state: ProjectorState) => void,
  sessionId?: string,
): () => void {
  let channel: BroadcastChannel | null = null;

  if (typeof BroadcastChannel !== 'undefined') {
    channel = new BroadcastChannel(scopedKey(CHANNEL_NAME, sessionId));
    channel.onmessage = (event: MessageEvent<ProjectorState>) => {
      if (event.data) onUpdate(event.data);
    };
  }

  const handleStorage = (event: StorageEvent) => {
    if (event.key !== scopedKey(STORAGE_KEY, sessionId) || !event.newValue) return;
    try {
      onUpdate(JSON.parse(event.newValue) as ProjectorState);
    } catch {
      // Ignore malformed JSON
    }
  };

  window.addEventListener('storage', handleStorage);

  return () => {
    channel?.close();
    window.removeEventListener('storage', handleStorage);
  };
}
