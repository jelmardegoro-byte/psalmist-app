import { describe, expect, it } from 'vitest';
import {
  buildChordChartRows,
  semitoneDifference,
  shiftKey,
  transposeChord,
} from '@/utils/chords';

describe('transposeChord', () => {
  it('returns the input unchanged for zero semitones or empty input', () => {
    expect(transposeChord('G', 0)).toBe('G');
    expect(transposeChord('', 2)).toBe('');
  });

  it('transposes simple chord lines', () => {
    expect(transposeChord('G  C  D', 2)).toBe('A  D  E');
    expect(transposeChord('G', -2)).toBe('F');
  });

  it('preserves chord qualities and extensions', () => {
    expect(transposeChord('Am7', 2)).toBe('Bm7');
    expect(transposeChord('Dsus4', 2)).toBe('Esus4');
  });

  it('transposes slash chords (both root and bass)', () => {
    expect(transposeChord('D/F#', 2)).toBe('E/G#');
    expect(transposeChord('D/F#', 2, true)).toBe('E/Ab');
  });

  it('uses flats when preferFlats is set', () => {
    expect(transposeChord('C', 1, true)).toBe('Db');
    expect(transposeChord('C', 1)).toBe('C#');
  });

  it('wraps around the octave', () => {
    expect(transposeChord('B', 1)).toBe('C');
    expect(transposeChord('C', -1)).toBe('B');
  });
});

describe('semitoneDifference', () => {
  it('computes upward distance in semitones', () => {
    expect(semitoneDifference('G', 'A')).toBe(2);
    expect(semitoneDifference('C', 'C')).toBe(0);
  });

  it('wraps around the octave', () => {
    expect(semitoneDifference('A', 'G')).toBe(10);
  });

  it('handles enharmonic spellings', () => {
    expect(semitoneDifference('C#', 'Db')).toBe(0);
    expect(semitoneDifference('Gb', 'F#')).toBe(0);
  });

  it('returns 0 for unknown notes', () => {
    expect(semitoneDifference('H', 'C')).toBe(0);
  });
});

describe('shiftKey', () => {
  it('shifts up and down with octave wrap', () => {
    expect(shiftKey('B', 1)).toBe('C');
    expect(shiftKey('C', -1)).toBe('B');
  });

  it('honors preferFlats', () => {
    expect(shiftKey('C', 1, true)).toBe('Db');
    expect(shiftKey('F', 1, true)).toBe('Gb');
  });

  it('returns the original key when unknown', () => {
    expect(shiftKey('H', 3)).toBe('H');
  });
});

describe('buildChordChartRows', () => {
  it('builds the diatonic reference rows for a sharp key', () => {
    const rows = buildChordChartRows('G');
    const byNumber = new Map(rows.map((row) => [row.number, row]));
    expect(byNumber.get('1')?.bass).toBe('G');
    expect(byNumber.get('5')?.bass).toBe('D');
    expect(byNumber.get('7 over 5')).toMatchObject({ bass: 'F#', underChord: 'D' });
  });

  it('uses flats for flat keys', () => {
    const rows = buildChordChartRows('Bb');
    const byNumber = new Map(rows.map((row) => [row.number, row]));
    expect(byNumber.get('1')?.bass).toBe('Bb');
    expect(byNumber.get('3')?.bass).toBe('D');
    expect(byNumber.get('7')?.bass).toBe('A');
  });

  it('leaves underChord empty when there is no slash bass', () => {
    const rows = buildChordChartRows('C');
    expect(rows.find((row) => row.number === '1')?.underChord).toBe('');
  });
});
