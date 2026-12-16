import type { Song } from '@/models/worship';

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
