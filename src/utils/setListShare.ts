import type { SetList, SharedSetList, Song } from '@/models/worship';
import { resolveLyricSections } from '@/utils/songLyrics';

/**
 * Builds a denormalized, publicly-viewable snapshot of a set list:
 * the ordered lineup plus each song's lyric/chord sections so viewers
 * don't need access to the private songs collection.
 */
export function buildSharedSetListSnapshot(setList: SetList, songs: Song[]): SharedSetList {
  const songsById = new Map(songs.map((song) => [song.id, song]));

  const entries = [...setList.songs].sort((a, b) => a.order - b.order);

  return {
    title: setList.title,
    serviceDate: setList.serviceDate,
    serviceType: setList.serviceType,
    sharedAt: Date.now(),
    songs: entries.map((entry) => {
      const song = songsById.get(entry.songId);
      return {
        songId: entry.songId,
        title: song?.title ?? 'Unknown Song',
        artist: song?.artist ?? '',
        selectedKey: entry.selectedKey || song?.originalKey || '',
        capo: entry.capo ?? 0,
        bpm: song?.bpm ?? 0,
        sections: (song ? resolveLyricSections(song) : [])
          .slice()
          .sort((a, b) => a.order - b.order)
          .map((section) => ({
            label: section.sectionLabel?.trim() || section.type,
            lines: section.content
              .map((line) => ({
                chords: line.chords.trimEnd(),
                lyrics: line.lyrics.trimEnd(),
              }))
              .filter((line) => line.chords || line.lyrics),
          }))
          .filter((section) => section.lines.length > 0),
      };
    }),
  };
}
