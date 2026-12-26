import type { ChordLine, Song, SongSection } from '@/models/worship';

/** True when at least one section contains a non-empty lyric or chord line. */
export function sectionsHaveContent(sections: SongSection[]): boolean {
  return sections.some((section) =>
    section.content.some(
      (line) => line.lyrics.trim().length > 0 || line.chords.trim().length > 0,
    ),
  );
}

/**
 * Fallback for songs that only have raw lyrics saved: splits lyricsRaw into
 * pseudo-sections (blank-line separated blocks, optional [Header] first line).
 */
export function sectionsFromLyricsRaw(lyricsRaw: string, songId: string): SongSection[] {
  const blocks = lyricsRaw
    .split(/\r?\n\s*\r?\n/)
    .map((block) =>
      block
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter(Boolean),
    )
    .filter((lines) => lines.length > 0);

  return blocks.map((lines, index) => {
    const first = lines[0] ?? '';
    const isHeader = /^\[.*\]$/.test(first);
    const label = isHeader ? first.slice(1, -1).trim() : `Verse ${index + 1}`;
    const body = isHeader ? lines.slice(1) : lines;
    const content: ChordLine[] = body.length
      ? body.map((text) => ({ lyrics: text, chords: '' }))
      : [{ lyrics: '', chords: '' }];
    return {
      id: `${songId}-raw-${index + 1}`,
      type: 'Verse',
      sectionLabel: label,
      order: index + 1,
      content,
    };
  });
}

/**
 * Sections to display for a song: real sections when they contain content,
 * otherwise parsed lyricsRaw blocks, otherwise the original array.
 */
export function resolveLyricSections(song: Song): SongSection[] {
  if (sectionsHaveContent(song.sections)) return song.sections;
  if (song.lyricsRaw?.trim()) {
    const parsed = sectionsFromLyricsRaw(song.lyricsRaw, song.id);
    if (parsed.length) return parsed;
  }
  return song.sections;
}

/** Returns true when the song has any lyric text (in sections or lyricsRaw). */
export function songHasLyrics(song: Song): boolean {
  return Boolean(
    song.lyricsRaw?.trim() ||
      song.sections.some((section) => section.content.some((line) => line.lyrics.trim())),
  );
}

/** Returns true when the song has any chord lines or chord charts. */
export function songHasChords(song: Song): boolean {
  return Boolean(
    song.sections.some((section) => section.content.some((line) => line.chords.trim())) ||
      song.chordCharts?.some(
        (chart) => chart.chordsResolved.trim() || chart.chordsSheetNotation.trim(),
      ),
  );
}
