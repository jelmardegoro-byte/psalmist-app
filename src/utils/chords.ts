const NOTES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const FLAT_NOTES = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];

function noteIndex(note: string): number {
  const normalized = note
    .replace('Cb', 'B')
    .replace('Fb', 'E')
    .replace('E#', 'F')
    .replace('B#', 'C')
    .replace('Eb', 'D#')
    .replace('Db', 'C#')
    .replace('Gb', 'F#')
    .replace('Ab', 'G#')
    .replace('Bb', 'A#');
  return NOTES.indexOf(normalized);
}

export function transposeChord(chord: string, semitones: number, preferFlats = false): string {
  if (!chord || semitones === 0) return chord;
  return chord.replace(
    /(^|[\s|,;([]+)([A-G])(#|b)?([^/\s|,;)\]]*)((?:\/[A-G](?:#|b)?))?(?=$|[\s|,;)\]])/g,
    (
      match,
      prefix: string,
      root: string,
      accidental: string = '',
      quality: string = '',
      slash: string = '',
    ) => {
      const index = noteIndex(root + accidental);
      if (index < 0) return match;
      const transposed = (((index + semitones) % 12) + 12) % 12;
      const newRoot = preferFlats ? FLAT_NOTES[transposed] : NOTES[transposed];
      let newSlash = slash;
      if (slash) {
        const slashRoot = slash.slice(1);
        const slashIndex = noteIndex(slashRoot);
        if (slashIndex >= 0) {
          const slashPitch = (((slashIndex + semitones) % 12) + 12) % 12;
          newSlash = '/' + (preferFlats ? FLAT_NOTES[slashPitch] : NOTES[slashPitch]);
        }
      }
      return `${prefix}${newRoot}${quality}${newSlash}`;
    },
  );
}

export function semitoneDifference(from: string, to: string): number {
  const fromIndex = noteIndex(from);
  const toIndex = noteIndex(to);
  if (fromIndex < 0 || toIndex < 0) return 0;
  return (toIndex - fromIndex + 12) % 12;
}

export function shiftKey(key: string, semitones: number, preferFlats = false): string {
  const index = noteIndex(key);
  if (index < 0) return key;
  const shifted = (((index + semitones) % 12) + 12) % 12;
  return (preferFlats ? FLAT_NOTES[shifted] : NOTES[shifted]) ?? key;
}

export interface ChordChartReferenceRow {
  number: string;
  bass: string;
  underChord: string;
}

const REFERENCE_INTERVALS: { number: string; bass: number; under?: number }[] = [
  { number: '1', bass: 0 },
  { number: '2', bass: 2 },
  { number: '3', bass: 4 },
  { number: '4', bass: 5 },
  { number: '5', bass: 7 },
  { number: '6', bass: 9 },
  { number: '7', bass: 11 },
  { number: '7 over 5', bass: 11, under: 7 },
  { number: '4 over 5', bass: 5, under: 7 },
  { number: '7 flat', bass: 10 },
  { number: '3 over 1', bass: 4, under: 0 },
  { number: '6 flat', bass: 8 },
  { number: '6 flat over 3', bass: 8, under: 4 },
  { number: '5 flat over 2', bass: 6, under: 2 },
];

export function buildChordChartRows(key: string): ChordChartReferenceRow[] {
  const preferFlats = key.includes('b');
  return REFERENCE_INTERVALS.map((item) => ({
    number: item.number,
    bass: shiftKey(key, item.bass, preferFlats),
    underChord: item.under !== undefined ? shiftKey(key, item.under, preferFlats) : '',
  }));
}
