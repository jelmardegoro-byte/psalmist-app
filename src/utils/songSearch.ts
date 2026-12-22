import type { Song } from '@/models/worship';

/** Enharmonic key equivalents (e.g., "Db" and "C#" name the same pitch). */
const KEY_ALIASES: Record<string, string[]> = {
  db: ['c#'],
  'c#': ['db'],
  eb: ['d#'],
  'd#': ['eb'],
  'f#': ['gb'],
  gb: ['f#'],
  ab: ['g#'],
  'g#': ['ab'],
  bb: ['a#'],
  'a#': ['bb'],
};

/**
 * Returns true if the song's title, artist, or lyrics match the search query.
 */
export function matchesSongQuery(song: Song, rawQuery: string): boolean {
  const query = rawQuery.trim().toLowerCase();
  if (!query) return true;

  if (song.title.toLowerCase().includes(query)) return true;
  if (song.artist.toLowerCase().includes(query)) return true;
  if (song.lyricsRaw?.toLowerCase().includes(query)) return true;

  return song.sections.some((section) =>
    section.content.some((line) => line.lyrics.toLowerCase().includes(query)),
  );
}

/**
 * Checks if a song matches a key filter (supports exact and partial key matches).
 * Handles enharmonic equivalents (e.g., "Db" matches "C#").
 */
export function matchesSongKey(song: Song, key: string): boolean {
  const targetKey = key.trim().toLowerCase();
  if (!targetKey || targetKey === 'all') return true;

  const songKey = song.originalKey.trim().toLowerCase();
  if (songKey === targetKey) return true;

  return (KEY_ALIASES[songKey] ?? []).includes(targetKey);
}

/**
 * Checks if a song's BPM matches the given range or value.
 */
export function matchesSongBpm(song: Song, bpmQuery: string): boolean {
  if (!bpmQuery) return true;

  const bpm = song.bpm;
  const query = bpmQuery.trim();

  // Exact BPM match
  if (query === String(bpm)) return true;

  // Range queries like "75-105" or ">=80"
  const rangeMatch = query.match(/^(.+?)-(.+?)$/);
  if (rangeMatch) {
    const min = parseFloat(rangeMatch[1] ?? '');
    const max = parseFloat(rangeMatch[2] ?? '');
    if (!isNaN(min) && !isNaN(max)) return bpm >= min && bpm <= max;
  }

  // Minimum threshold like ">=80" or ">"
  const thresholdMatch = query.match(/^(>=|>)(.+)$/);
  if (thresholdMatch) {
    const op = thresholdMatch[1];
    const value = parseFloat(thresholdMatch[2] ?? '');
    if (!isNaN(value)) {
      return op === '>=' ? bpm >= value : bpm > value;
    }
  }

  // Maximum threshold like "<=80" or "<"
  const maxThresholdMatch = query.match(/^(<=|<)(.+)$/);
  if (maxThresholdMatch) {
    const op = maxThresholdMatch[1];
    const value = parseFloat(maxThresholdMatch[2] ?? '');
    if (!isNaN(value)) {
      return op === '<=' ? bpm <= value : bpm < value;
    }
  }

  // Simple numeric query - check if query is contained in BPM string
  return String(bpm).includes(query);
}
