import { describe, expect, it } from 'vitest';
import type { SetList, Song } from '@/models/worship';
import { buildSharedSetListSnapshot } from '@/utils/setListShare';

function makeSong(id: string, title: string, overrides: Partial<Song> = {}): Song {
  return {
    id,
    title,
    artist: 'Artist',
    originalKey: 'G',
    capo: 0,
    bpm: 72,
    timeSignature: '4/4',
    themes: [],
    sections: [
      {
        id: `${id}-sec-1`,
        type: 'Verse',
        order: 1,
        content: [{ lyrics: 'Some lyric', chords: 'G' }],
      },
    ],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('buildSharedSetListSnapshot', () => {
  it('orders songs by their set-list order and embeds lyric sections', () => {
    const songs = [makeSong('s1', 'First'), makeSong('s2', 'Second')];
    const setList: SetList = {
      id: 'sl-1',
      title: 'Sunday',
      serviceDate: '2026-12-22',
      serviceType: 'Sunday Worship',
      songs: [
        { songId: 's2', order: 2, selectedKey: 'A', capo: 0 },
        { songId: 's1', order: 1, selectedKey: 'G', capo: 2 },
      ],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const snapshot = buildSharedSetListSnapshot(setList, songs);
    expect(snapshot.title).toBe('Sunday');
    expect(snapshot.songs.map((s) => s.songId)).toEqual(['s1', 's2']);
    expect(snapshot.songs[0]).toMatchObject({ selectedKey: 'G', capo: 2 });
    expect(snapshot.songs[0]?.sections[0]?.label).toBe('Verse');
    expect(snapshot.songs[0]?.sections[0]?.lines[0]).toEqual({
      chords: 'G',
      lyrics: 'Some lyric',
    });
  });

  it('falls back gracefully for unknown song ids', () => {
    const setList: SetList = {
      id: 'sl-2',
      title: 'Midweek',
      serviceDate: '2026-12-24',
      serviceType: 'Prayer Meeting',
      songs: [{ songId: 'missing', order: 1, selectedKey: 'D', capo: 0 }],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const snapshot = buildSharedSetListSnapshot(setList, []);
    expect(snapshot.songs[0]?.title).toBe('Unknown Song');
    expect(snapshot.songs[0]?.sections).toEqual([]);
    expect(snapshot.songs[0]?.selectedKey).toBe('D');
  });

  it('falls back to raw lyrics when a song has only placeholder sections', () => {
    const songs = [
      makeSong('s9', 'Raw Only', {
        sections: [
          { id: 's9-sec-1', type: 'Verse', order: 1, content: [{ lyrics: '  ', chords: '' }] },
        ],
        lyricsRaw: '[Verse]\nAmazing grace\nhow sweet the sound',
      }),
    ];
    const setList: SetList = {
      id: 'sl-9',
      title: 'Raw Lyrics Test',
      serviceDate: '2026-12-27',
      serviceType: 'Sunday Worship',
      songs: [{ songId: 's9', order: 1, selectedKey: 'G', capo: 0 }],
      createdAt: '2026-01-01T00:00:00.000Z',
      updatedAt: '2026-01-01T00:00:00.000Z',
    };

    const snapshot = buildSharedSetListSnapshot(setList, songs);
    expect(snapshot.songs[0]?.sections[0]).toMatchObject({ label: 'Verse' });
    expect(snapshot.songs[0]?.sections[0]?.lines[0]?.lyrics).toBe('Amazing grace');
    expect(snapshot.songs[0]?.sections[0]?.lines[1]?.lyrics).toBe('how sweet the sound');
  });
});
