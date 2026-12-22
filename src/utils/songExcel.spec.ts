import { describe, expect, it } from 'vitest';
import * as XLSX from 'xlsx';
import type { Song } from '@/models/worship';
import { parseSongsFromExcel } from '@/utils/songExcel';

function workbookToFile(sheets: { name: string; rows: Record<string, unknown>[] }[]): File {
  const workbook = XLSX.utils.book_new();
  for (const sheet of sheets) {
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(sheet.rows), sheet.name);
  }
  const buffer = XLSX.write(workbook, { type: 'array', bookType: 'xlsx' }) as ArrayBuffer;
  return { arrayBuffer: () => Promise.resolve(buffer) } as unknown as File;
}

function makeSong(id: string, title: string, overrides: Partial<Song> = {}): Song {
  return {
    id,
    title,
    artist: 'Artist',
    originalKey: 'G',
    capo: 0,
    bpm: 76,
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

describe('parseSongsFromExcel', () => {
  it('parses a single-sheet workbook with sections, chords, and themes', async () => {
    const file = workbookToFile([
      {
        name: 'Songs',
        rows: [
          {
            Title: 'Goodness of God',
            Artist: 'Bethel Music',
            'Original Key': 'g',
            Capo: 2,
            BPM: 76,
            'Time Signature': '4/4',
            Themes: 'Worship, Praise',
            Sections: '[Verse]\nG   C\nI love You Lord\n\n[Chorus]\nAm  D\nSing it out',
          },
        ],
      },
    ]);

    const result = await parseSongsFromExcel(file, []);
    expect(result.sheetName).toBe('Songs');
    expect(result.rows).toHaveLength(1);

    const row = result.rows[0];
    expect(row?.status).toBe('ready');
    const song = row?.song;
    if (!song) throw new Error('Expected a parsed song');
    expect(song.title).toBe('Goodness of God');
    expect(song.originalKey).toBe('G');
    expect(song.capo).toBe(2);
    expect(song.bpm).toBe(76);
    expect(song.themes).toEqual(['Worship', 'Praise']);
    expect(song.sections).toHaveLength(2);
    expect(song.sections[0]?.type).toBe('Verse');
    expect(song.sections[0]?.content[0]).toEqual({
      chords: 'G   C',
      lyrics: 'I love You Lord',
    });
    expect(song.sections[1]?.type).toBe('Chorus');
  });

  it('marks rows missing a title as errors', async () => {
    const file = workbookToFile([
      { name: 'Songs', rows: [{ Artist: 'Nobody', BPM: 72 }] },
    ]);

    const result = await parseSongsFromExcel(file, []);
    const row = result.rows[0];
    expect(row?.status).toBe('error');
    expect(row?.errors).toContain('Missing required Title');
    expect(row?.song).toBeNull();
  });

  it('normalizes key aliases and defaults unknown keys to C with a warning', async () => {
    const file = workbookToFile([
      {
        name: 'Songs',
        rows: [
          { Title: 'Sharp Song', 'Original Key': 'c#' },
          { Title: 'Weird Key', 'Original Key': 'zz' },
        ],
      },
    ]);

    const result = await parseSongsFromExcel(file, []);
    expect(result.rows[0]?.song?.originalKey).toBe('Db');
    expect(result.rows[1]?.song?.originalKey).toBe('C');
    expect(result.rows[1]?.warnings.some((w) => w.includes('Unknown key'))).toBe(true);
  });

  it('clamps out-of-range BPM values with a warning', async () => {
    const file = workbookToFile([
      { name: 'Songs', rows: [{ Title: 'Way Too Fast', BPM: 999 }] },
    ]);

    const result = await parseSongsFromExcel(file, []);
    expect(result.rows[0]?.song?.bpm).toBe(300);
    expect(result.rows[0]?.warnings.some((w) => w.includes('clamped to 300'))).toBe(true);
  });

  it('flags duplicates against the existing library case-insensitively', async () => {
    const existing = [
      makeSong('song-existing', 'goodness of god', { artist: 'bethel music' }),
    ];
    const file = workbookToFile([
      {
        name: 'Songs',
        rows: [{ Title: 'Goodness of God', Artist: 'Bethel Music' }],
      },
    ]);

    const result = await parseSongsFromExcel(file, existing);
    expect(result.rows[0]?.status).toBe('duplicate');
    expect(result.rows[0]?.duplicateOfId).toBe('song-existing');
  });

  it('notes when a duplicate has identical content', async () => {
    const existing = [
      makeSong('song-existing', 'Goodness of God', {
        artist: 'Bethel Music',
        originalKey: 'G',
        bpm: 76,
      }),
    ];
    const file = workbookToFile([
      {
        name: 'Songs',
        rows: [
          {
            Title: 'Goodness of God',
            Artist: 'Bethel Music',
            'Original Key': 'G',
            BPM: 76,
            'Time Signature': '4/4',
            Sections: '[Verse]\nG\nSome lyric',
          },
        ],
      },
    ]);

    const result = await parseSongsFromExcel(file, existing);
    const row = result.rows[0];
    expect(row?.status).toBe('duplicate');
    expect(row?.duplicateChanged).toBe(false);
    expect(row?.duplicateNote).toBe('Same content as the existing song');
  });

  it('describes content differences for changed duplicates', async () => {
    const existing = [
      makeSong('song-existing', 'Goodness of God', {
        artist: 'Bethel Music',
        originalKey: 'G',
        bpm: 76,
      }),
    ];
    const file = workbookToFile([
      {
        name: 'Songs',
        rows: [
          {
            Title: 'Goodness of God',
            Artist: 'Bethel Music',
            'Original Key': 'D',
            BPM: 82,
            'Time Signature': '4/4',
            Sections: '[Verse]\nD\nSome lyric',
          },
        ],
      },
    ]);

    const result = await parseSongsFromExcel(file, existing);
    const row = result.rows[0];
    expect(row?.status).toBe('duplicate');
    expect(row?.duplicateChanged).toBe(true);
    expect(row?.duplicateNote).toContain('key G→D');
    expect(row?.duplicateNote).toContain('BPM 76→82');
    expect(row?.duplicateNote).toContain('chords changed');
  });

  it('links lyric_sections and chord_charts tabs by song_id', async () => {
    const file = workbookToFile([
      {
        name: 'songs',
        rows: [{ song_id: 's1', title: 'Linked Song', artist: 'Artist', original_key: 'G', bpm: 70 }],
      },
      {
        name: 'lyric_sections',
        rows: [
          {
            song_id: 's1',
            section_order: 1,
            section_type: 'Verse',
            section_label: 'Verse 1',
            chords: 'G\nC',
            lyrics: 'line one\nline two',
          },
        ],
      },
      {
        name: 'chord_charts',
        rows: [
          {
            song_id: 's1',
            chart_order: 1,
            section: 'Intro',
            chart_key: 'G',
            chord_count: 4,
            chords_resolved: 'G | C | D | G',
            chords_sheet_notation: '1 | 4 | 5 | 1',
          },
        ],
      },
    ]);

    const result = await parseSongsFromExcel(file, []);
    const song = result.rows[0]?.song;
    if (!song) throw new Error('Expected a parsed song');

    expect(song.sections[0]).toMatchObject({ type: 'Verse', sectionLabel: 'Verse 1' });
    expect(song.sections[0]?.content).toEqual([
      { chords: 'G', lyrics: 'line one' },
      { chords: 'C', lyrics: 'line two' },
    ]);
    expect(song.chordCharts?.[0]).toMatchObject({
      section: 'Intro',
      chartKey: 'G',
      chordCount: 4,
      chordsResolved: 'G | C | D | G',
      chordsSheetNotation: '1 | 4 | 5 | 1',
    });
  });
});
