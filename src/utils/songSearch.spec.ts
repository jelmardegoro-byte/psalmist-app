import { describe, expect, it } from 'vitest';
import type { Song } from '@/models/worship';
import { matchesSongBpm, matchesSongKey, matchesSongQuery } from '@/utils/songSearch';

function makeSong(overrides: Partial<Song> = {}): Song {
  return {
    id: 'song-1',
    title: 'Goodness of God',
    artist: 'Bethel Music',
    originalKey: 'G',
    capo: 0,
    bpm: 76,
    timeSignature: '4/4',
    themes: ['Worship'],
    sections: [
      {
        id: 'sec-1',
        type: 'Verse',
        order: 1,
        content: [{ lyrics: 'I love You Lord', chords: 'G  C' }],
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('matchesSongQuery', () => {
  it('matches everything for an empty query', () => {
    expect(matchesSongQuery(makeSong(), '')).toBe(true);
    expect(matchesSongQuery(makeSong(), '   ')).toBe(true);
  });

  it('matches by title, artist, and lyric line (case-insensitive)', () => {
    const song = makeSong();
    expect(matchesSongQuery(song, 'goodness')).toBe(true);
    expect(matchesSongQuery(song, 'BETHEL')).toBe(true);
    expect(matchesSongQuery(song, 'love you lord')).toBe(true);
  });

  it('returns false when nothing matches', () => {
    expect(matchesSongQuery(makeSong(), 'zzzz')).toBe(false);
  });
});

describe('matchesSongKey', () => {
  it('matches exact keys case-insensitively', () => {
    expect(matchesSongKey(makeSong({ originalKey: 'G' }), 'g')).toBe(true);
    expect(matchesSongKey(makeSong({ originalKey: 'Bb' }), 'bb')).toBe(true);
  });

  it('matches enharmonic equivalents', () => {
    expect(matchesSongKey(makeSong({ originalKey: 'Db' }), 'C#')).toBe(true);
    expect(matchesSongKey(makeSong({ originalKey: 'F#' }), 'Gb')).toBe(true);
  });

  it('does not match a different key', () => {
    expect(matchesSongKey(makeSong({ originalKey: 'G' }), 'A')).toBe(false);
  });

  it('treats "All" or empty as a pass-through', () => {
    expect(matchesSongKey(makeSong({ originalKey: 'G' }), 'All')).toBe(true);
    expect(matchesSongKey(makeSong({ originalKey: 'G' }), '')).toBe(true);
  });
});

describe('matchesSongBpm', () => {
  const song = makeSong({ bpm: 76 });

  it('passes through for an empty query', () => {
    expect(matchesSongBpm(song, '')).toBe(true);
  });

  it('matches exact numeric value', () => {
    expect(matchesSongBpm(song, '76')).toBe(true);
    expect(matchesSongBpm(song, '100')).toBe(false);
  });

  it('matches a range like "75-105"', () => {
    expect(matchesSongBpm(song, '75-105')).toBe(true);
    expect(matchesSongBpm(song, '80-105')).toBe(false);
  });

  it('supports threshold operators', () => {
    expect(matchesSongBpm(song, '>=76')).toBe(true);
    expect(matchesSongBpm(song, '>76')).toBe(false);
    expect(matchesSongBpm(song, '<=76')).toBe(true);
    expect(matchesSongBpm(song, '<76')).toBe(false);
  });
});
