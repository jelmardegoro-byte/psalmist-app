import { describe, expect, it } from 'vitest';
import type { Song } from '@/models/worship';
import { buildSongSlides, formatTimerRemaining } from '@/services/projectorSync';

function makeSong(lines: string[], overrides: Partial<Song> = {}): Song {
  return {
    id: 'song-1',
    title: 'Song Title',
    artist: 'Artist',
    originalKey: 'G',
    capo: 0,
    bpm: 76,
    timeSignature: '4/4',
    themes: [],
    sections: [
      {
        id: 'sec-1',
        type: 'Verse',
        order: 1,
        content: lines.map((lyric) => ({ lyrics: lyric, chords: '' })),
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('formatTimerRemaining', () => {
  it('formats under an hour as M:SS', () => {
    expect(formatTimerRemaining(0)).toBe('0:00');
    expect(formatTimerRemaining(59_000)).toBe('0:59');
    expect(formatTimerRemaining(5 * 60_000)).toBe('5:00');
    expect(formatTimerRemaining(5 * 60_000 + 3_000)).toBe('5:03');
  });

  it('rounds up partial seconds', () => {
    expect(formatTimerRemaining(1_500)).toBe('0:02');
  });

  it('formats an hour or more as H:MM:SS', () => {
    expect(formatTimerRemaining(3_661_000)).toBe('1:01:01');
  });

  it('never returns negative time', () => {
    expect(formatTimerRemaining(-5_000)).toBe('0:00');
  });
});

describe('buildSongSlides', () => {
  it('splits long sections into chunks of the configured size', () => {
    const song = makeSong(['l1', 'l2', 'l3', 'l4', 'l5']);
    const slides = buildSongSlides(song, 2);
    expect(slides.length).toBe(3);
    expect(slides[0]?.lines).toEqual(['l1', 'l2']);
    expect(slides[2]?.lines).toEqual(['l5']);
    expect(slides[2]?.sectionLabel).toContain('3/3');
  });

  it('keeps a short section on a single slide', () => {
    const slides = buildSongSlides(makeSong(['l1', 'l2']), 4);
    expect(slides.length).toBe(1);
    expect(slides[0]?.lines).toEqual(['l1', 'l2']);
    expect(slides[0]?.sectionLabel).toBe('Verse');
  });

  it('returns no slides when a song has no lyrics', () => {
    const emptySong = makeSong([], {
      sections: [
        { id: 'sec-1', type: 'Verse', order: 1, content: [{ lyrics: '   ', chords: '' }] },
      ],
    });
    expect(buildSongSlides(emptySong, 4)).toEqual([]);
  });
});
