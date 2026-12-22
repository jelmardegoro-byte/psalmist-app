import { describe, expect, it } from 'vitest';
import type { Song } from '@/models/worship';
import {
  resolveLyricSections,
  sectionsFromLyricsRaw,
  sectionsHaveContent,
} from '@/utils/songLyrics';

function makeSong(overrides: Partial<Song> = {}): Song {
  return {
    id: 'song-1',
    title: 'Song',
    artist: '',
    originalKey: 'G',
    capo: 0,
    bpm: 72,
    timeSignature: '4/4',
    themes: [],
    sections: [],
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

describe('sectionsHaveContent', () => {
  it('is false for empty or placeholder-only sections', () => {
    expect(sectionsHaveContent([])).toBe(false);
    expect(
      sectionsHaveContent([
        { id: 's', type: 'Verse', order: 1, content: [{ lyrics: '   ', chords: '' }] },
      ]),
    ).toBe(false);
  });

  it('is true when any lyric or chord text exists', () => {
    expect(
      sectionsHaveContent([
        { id: 's', type: 'Verse', order: 1, content: [{ lyrics: 'Hello', chords: '' }] },
      ]),
    ).toBe(true);
    expect(
      sectionsHaveContent([
        { id: 's', type: 'Intro', order: 1, content: [{ lyrics: '', chords: 'G  C' }] },
      ]),
    ).toBe(true);
  });
});

describe('sectionsFromLyricsRaw', () => {
  it('splits blocks on blank lines and uses [Header] as the label', () => {
    const sections = sectionsFromLyricsRaw(
      '[Verse]\nline one\nline two\n\n[Chorus]\nline three',
      'song-1',
    );
    expect(sections).toHaveLength(2);
    expect(sections[0]?.sectionLabel).toBe('Verse');
    expect(sections[0]?.content.map((l) => l.lyrics)).toEqual(['line one', 'line two']);
    expect(sections[1]?.sectionLabel).toBe('Chorus');
    expect(sections[1]?.content[0]?.lyrics).toBe('line three');
  });

  it('labels headerless blocks as Verse N', () => {
    const sections = sectionsFromLyricsRaw('line a\n\nline b', 'song-1');
    expect(sections.map((s) => s.sectionLabel)).toEqual(['Verse 1', 'Verse 2']);
  });

  it('returns rows in order with sequential ids', () => {
    const sections = sectionsFromLyricsRaw('one\n\ntwo', 'song-9');
    expect(sections.map((s) => s.order)).toEqual([1, 2]);
    expect(sections[0]?.id).toBe('song-9-raw-1');
  });
});

describe('resolveLyricSections', () => {
  it('prefers real sections when they have content', () => {
    const song = makeSong({
      sections: [
        { id: 'seed', type: 'Verse', order: 1, content: [{ lyrics: 'Real', chords: '' }] },
      ],
      lyricsRaw: '[Ignored]\nraw text',
    });
    expect(resolveLyricSections(song)).toEqual(song.sections);
  });

  it('falls back to parsed lyricsRaw when sections are placeholders', () => {
    const song = makeSong({
      sections: [
        { id: 'seed', type: 'Verse', order: 1, content: [{ lyrics: '  ', chords: '' }] },
      ],
      lyricsRaw: '[Verse]\nAmazing grace',
    });
    const resolved = resolveLyricSections(song);
    expect(resolved[0]?.sectionLabel).toBe('Verse');
    expect(resolved[0]?.content[0]?.lyrics).toBe('Amazing grace');
  });

  it('keeps the original sections when there is no raw fallback either', () => {
    const song = makeSong({ sections: [] });
    expect(resolveLyricSections(song)).toEqual([]);
  });
});
