import * as XLSX from 'xlsx';
import type { ChordChart, ChordLine, Song, SongSection } from '@/models/worship';

export type DuplicateMode = 'skip' | 'overwrite' | 'keep';

export interface ParsedSongRow {
  rowNumber: number;
  title: string;
  artist: string;
  originalKey: string;
  bpm: number;
  themes: string[];
  sectionCount: number;
  status: 'ready' | 'duplicate' | 'error';
  errors: string[];
  warnings: string[];
  duplicateOfId?: string;
  duplicateChanged?: boolean;
  duplicateNote?: string;
  song: Song | null;
}

export interface ExcelImportResult {
  rows: ParsedSongRow[];
  sheetName: string;
}

const VALID_KEYS = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const KEY_ALIASES: Record<string, string> = {
  'c#': 'Db',
  'db': 'Db',
  'd#': 'Eb',
  'eb': 'Eb',
  'gb': 'F#',
  'f#': 'F#',
  'g#': 'Ab',
  'ab': 'Ab',
  'a#': 'Bb',
  'bb': 'Bb',
  'cb': 'B',
  'fb': 'E',
};

const VALID_TIME_SIGNATURES = ['4/4', '3/4', '6/8', '2/4', '12/8'];

const SECTION_TYPES: SongSection['type'][] = [
  'Intro',
  'Verse',
  'Pre-Chorus',
  'Chorus',
  'Bridge',
  'Interlude',
  'Instrumental',
  'Outro',
  'Ending',
];

const CHORD_TOKEN_RE = /^[A-G](?:#|b)?(?:maj|min|m|dim|aug|sus|add)?\d*(?:\/[A-G](?:#|b)?)?$/;

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[\s_-]+/g, '');
}

function cellToString(value: unknown): string {
  if (typeof value === 'string') return value.trim();
  if (typeof value === 'number' || typeof value === 'boolean') return String(value).trim();
  if (value instanceof Date) return value.toISOString();
  return '';
}

function getCellString(row: Record<string, unknown>, aliases: string[]): string {
  for (const [key, value] of Object.entries(row)) {
    if (aliases.includes(normalizeHeader(key))) {
      return cellToString(value);
    }
  }
  return '';
}

function normalizeKey(raw: string): { value: string; warning?: string } {
  if (!raw) return { value: 'C' };
  const cleaned = raw.trim();
  const exact = VALID_KEYS.find((k) => k.toLowerCase() === cleaned.toLowerCase());
  if (exact) return { value: exact };
  const alias = KEY_ALIASES[cleaned.toLowerCase()];
  if (alias) return { value: alias };
  return { value: 'C', warning: `Unknown key "${cleaned}", defaulted to C` };
}

function parseNumber(
  raw: string,
  fallback: number,
  min: number,
  max: number,
  label: string,
  allowDecimals = false,
): { value: number; warning?: string } {
  if (!raw) return { value: fallback };
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return { value: fallback, warning: `Invalid ${label} "${raw}", defaulted to ${fallback}` };
  }
  const normalized = allowDecimals ? Math.round(parsed * 100) / 100 : Math.round(parsed);
  const clamped = Math.min(max, Math.max(min, normalized));
  if (clamped !== normalized) {
    return { value: clamped, warning: `${label} ${parsed} clamped to ${clamped}` };
  }
  return { value: clamped };
}

function normalizeTimeSignature(raw: string): { value: string; warning?: string } {
  if (!raw) return { value: '4/4' };
  const cleaned = raw.trim();
  if (VALID_TIME_SIGNATURES.includes(cleaned)) return { value: cleaned };
  return { value: '4/4', warning: `Unsupported time signature "${cleaned}", defaulted to 4/4` };
}

function parseThemes(raw: string): string[] {
  if (!raw) return [];
  return raw
    .split(/[,;|]/)
    .map((item) => item.trim())
    .filter(Boolean);
}

function matchSectionType(header: string): SongSection['type'] | null {
  const cleaned = header
    .replace(/^\[|\]$/g, '')
    .replace(/:$/, '')
    .replace(/\s+\d+$/, '')
    .trim()
    .toLowerCase();

  for (const type of SECTION_TYPES) {
    if (type.toLowerCase() === cleaned) return type;
  }
  if (cleaned === 'prechorus') return 'Pre-Chorus';
  return null;
}

function isChordLine(line: string): boolean {
  const tokens = line.trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return false;
  return tokens.every((token) => CHORD_TOKEN_RE.test(token));
}

function parseBlockLines(lines: string[]): ChordLine[] {
  const content: ChordLine[] = [];
  let index = 0;

  while (index < lines.length) {
    const current = lines[index] ?? '';
    if (!current.trim()) {
      index += 1;
      continue;
    }

    const next = lines[index + 1];
    if (isChordLine(current) && next !== undefined && next.trim() && !isChordLine(next)) {
      content.push({ chords: current.trimEnd(), lyrics: next.trim() });
      index += 2;
    } else if (isChordLine(current)) {
      content.push({ chords: current.trimEnd(), lyrics: '' });
      index += 1;
    } else {
      content.push({ chords: '', lyrics: current.trim() });
      index += 1;
    }
  }

  return content.length ? content : [{ lyrics: '', chords: '' }];
}

function parseSectionsText(rawText: string, songId: string): SongSection[] {
  const lines = rawText.split(/\r?\n/);
  const buckets: { type: SongSection['type']; label: string; lines: string[] }[] = [];
  let current: { type: SongSection['type']; label: string; lines: string[] } | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    const isBracketOrColonHeader = /^\[.+\]$/.test(trimmed) || /^[A-Za-z-\s]+\d*:$/.test(trimmed);
    const matchedType = isBracketOrColonHeader ? matchSectionType(trimmed) : null;

    if (matchedType) {
      const rawLabel = trimmed.replace(/^\[|\]$/g, '').replace(/:$/, '').trim();
      current = { type: matchedType, label: rawLabel, lines: [] };
      buckets.push(current);
      continue;
    }

    if (!trimmed && !current) continue;
    if (!current) {
      current = { type: 'Verse', label: 'Verse', lines: [] };
      buckets.push(current);
    }
    current.lines.push(line);
  }

  return buckets
    .map((bucket, idx) => ({
      id: `${songId}-sec-${idx + 1}`,
      type: bucket.type,
      ...(bucket.label && bucket.label !== bucket.type ? { sectionLabel: bucket.label } : {}),
      order: idx + 1,
      content: parseBlockLines(bucket.lines),
    }))
    .filter((section) => section.content.some((line) => line.lyrics || line.chords));
}

function parseSectionsFromRow(row: Record<string, unknown>, songId: string): SongSection[] {
  const combined = getCellString(row, ['sections', 'lyrics', 'chordsheet', 'content']);
  if (combined) {
    const parsed = parseSectionsText(combined, songId);
    if (parsed.length) return parsed;
  }

  const sections: SongSection[] = [];
  for (const type of SECTION_TYPES) {
    const colValue = getCellString(row, [normalizeHeader(type)]);
    if (colValue) {
      sections.push({
        id: `${songId}-sec-${sections.length + 1}`,
        type,
        order: sections.length + 1,
        content: parseBlockLines(colValue.split(/\r?\n/)),
      });
    }
  }

  if (sections.length) return sections;

  return [
    {
      id: `${songId}-sec-1`,
      type: 'Verse',
      order: 1,
      content: [{ lyrics: '', chords: '' }],
    },
  ];
}

function findDuplicate(title: string, artist: string, existingSongs: Song[]): Song | undefined {
  const normTitle = title.trim().toLowerCase();
  const normArtist = artist.trim().toLowerCase();
  return existingSongs.find((song) => {
    const sameTitle = song.title.trim().toLowerCase() === normTitle;
    if (!sameTitle) return false;
    if (!normArtist || !song.artist.trim()) return true;
    return song.artist.trim().toLowerCase() === normArtist;
  });
}

const DIFF_EMPTY = '—';

function flattenSectionLines(song: Song): { lyrics: string[]; chords: string[] } {
  const lyrics: string[] = [];
  const chords: string[] = [];
  const sections = (song.sections ?? []).slice().sort((a, b) => a.order - b.order);
  for (const section of sections) {
    for (const line of section.content ?? []) {
      lyrics.push((line.lyrics ?? '').trim());
      chords.push((line.chords ?? '').trim());
    }
  }
  return { lyrics, chords };
}

function stringArraysEqual(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

/**
 * Lists human-readable content differences between the existing library song
 * and an incoming duplicate row (empty array = identical content).
 */
export function describeSongDifferences(existing: Song, incoming: Song): string[] {
  const diffs: string[] = [];
  const label = (value: string | undefined) => value || DIFF_EMPTY;

  if (existing.originalKey !== incoming.originalKey) {
    diffs.push(`key ${label(existing.originalKey)}→${label(incoming.originalKey)}`);
  }
  if ((existing.capo ?? 0) !== (incoming.capo ?? 0)) {
    diffs.push(`capo ${existing.capo ?? 0}→${incoming.capo ?? 0}`);
  }
  if ((existing.bpm ?? 0) !== (incoming.bpm ?? 0)) {
    diffs.push(`BPM ${existing.bpm ?? 0}→${incoming.bpm ?? 0}`);
  }
  if (existing.timeSignature !== incoming.timeSignature) {
    diffs.push(`time ${label(existing.timeSignature)}→${label(incoming.timeSignature)}`);
  }

  const existingLines = flattenSectionLines(existing);
  const incomingLines = flattenSectionLines(incoming);
  const lyricsSame = stringArraysEqual(existingLines.lyrics, incomingLines.lyrics);
  const chordsSame = stringArraysEqual(existingLines.chords, incomingLines.chords);
  if (!lyricsSame && !chordsSame) diffs.push('lyrics & chords changed');
  else if (!lyricsSame) diffs.push('lyrics changed');
  else if (!chordsSame) diffs.push('chords changed');

  const chartSignature = (song: Song) =>
    JSON.stringify(
      (song.chordCharts ?? [])
        .slice()
        .sort((a, b) => a.chartOrder - b.chartOrder)
        .map((chart) => [chart.section, chart.chartKey, chart.chordsResolved, chart.chordsSheetNotation]),
    );
  if (chartSignature(existing) !== chartSignature(incoming)) {
    diffs.push('chord charts changed');
  }

  return diffs;
}

function findSheetName(workbook: XLSX.WorkBook, target: string): string | undefined {
  const normalizedTarget = normalizeHeader(target);
  return workbook.SheetNames.find((name) => normalizeHeader(name) === normalizedTarget);
}

function readSheetRows(workbook: XLSX.WorkBook, sheetName?: string): Record<string, unknown>[] {
  if (!sheetName) return [];
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: '' });
}

function normalizeSectionTypeOrDefault(raw: string): SongSection['type'] {
  if (!raw) return 'Verse';
  const matched = matchSectionType(raw);
  if (matched) return matched;
  const lower = raw.trim().toLowerCase();
  if (lower.includes('pre-chorus') || lower.includes('pre chorus')) return 'Pre-Chorus';
  if (lower.includes('chorus')) return 'Chorus';
  if (lower.includes('bridge')) return 'Bridge';
  if (lower.includes('intro')) return 'Intro';
  if (lower.includes('interlude')) return 'Interlude';
  if (lower.includes('instrumental')) return 'Instrumental';
  if (lower.includes('outro') || lower.includes('tag')) return 'Outro';
  if (lower.includes('ending')) return 'Ending';
  return 'Verse';
}

function buildSectionsFromLyricRows(
  rows: Record<string, unknown>[],
  songId: string,
): SongSection[] {
  const sorted = [...rows].sort((a, b) => {
    const orderA = Number(getCellString(a, ['sectionorder', 'order'])) || 0;
    const orderB = Number(getCellString(b, ['sectionorder', 'order'])) || 0;
    return orderA - orderB;
  });

  return sorted.map((row, idx) => {
    const order = Number(getCellString(row, ['sectionorder', 'order'])) || idx + 1;
    const rawType = getCellString(row, ['sectiontype', 'type']);
    const sectionLabel = getCellString(row, ['sectionlabel', 'label']);
    const lyrics = getCellString(row, ['lyrics', 'content']);
    const chordsRaw = getCellString(row, ['chords']);
    const lyricLines = lyrics.split(/\r?\n/);
    const chordLines = chordsRaw ? chordsRaw.split(/\r?\n/) : [];
    const lineCount = Math.max(lyricLines.length, chordLines.length, 1);
    const lines: ChordLine[] = Array.from({ length: lineCount }, (_, lineIndex) => ({
      chords: (chordLines[lineIndex] ?? '').trimEnd(),
      lyrics: (lyricLines[lineIndex] ?? '').trimEnd(),
    }));

    return {
      id: `${songId}-sec-${order}-${idx}`,
      type: normalizeSectionTypeOrDefault(rawType || sectionLabel),
      ...(sectionLabel ? { sectionLabel } : {}),
      order,
      content: lines,
    };
  });
}

function buildChordChartsFromInlineColumns(
  row: Record<string, unknown>,
  songId: string,
  fallbackKey: string,
): ChordChart[] {
  const charts: ChordChart[] = [];
  for (let i = 1; i <= 12; i += 1) {
    const section = getCellString(row, [`chart${i}section`]);
    const chartKey = getCellString(row, [`chart${i}key`]);
    const chordsResolved = getCellString(row, [`chart${i}chords`]);
    const chordsSheetNotation = getCellString(row, [`chart${i}degrees`, `chart${i}notation`]);

    if (!section && !chordsResolved && !chordsSheetNotation) continue;

    const chordCount = chordsResolved
      ? chordsResolved
          .split('|')
          .map((item) => item.trim())
          .filter(Boolean).length
      : 0;

    charts.push({
      id: `${songId}-chart-${i}`,
      chartOrder: charts.length + 1,
      section,
      chartKey: chartKey || fallbackKey,
      chordCount,
      chordsResolved,
      chordsSheetNotation,
    });
  }
  return charts;
}

function buildChordChartsFromRows(
  rows: Record<string, unknown>[],
  songId: string,
): ChordChart[] {
  const sorted = [...rows].sort((a, b) => {
    const orderA = Number(getCellString(a, ['chartorder', 'order'])) || 0;
    const orderB = Number(getCellString(b, ['chartorder', 'order'])) || 0;
    return orderA - orderB;
  });

  return sorted.map((row, idx) => {
    const chartOrder = Number(getCellString(row, ['chartorder', 'order'])) || idx + 1;
    const chordCountRaw = Number(getCellString(row, ['chordcount', 'count']));
    return {
      id: `${songId}-chart-${chartOrder}-${idx}`,
      chartOrder,
      section: getCellString(row, ['section', 'sectionlabel', 'label']),
      chartKey: getCellString(row, ['chartkey', 'key']),
      chordCount: Number.isFinite(chordCountRaw) ? chordCountRaw : 0,
      chordsResolved: getCellString(row, ['chordsresolved', 'resolved']),
      chordsSheetNotation: getCellString(row, ['chordssheetnotation', 'sheetnotation', 'notation']),
    };
  });
}

/**
 * Parses an Excel (.xlsx, .xls) or CSV file into validated song rows ready for import.
 * Supports both single-sheet workbooks and multi-tab workbooks (songs, lyric_sections, chord_charts).
 */
export async function parseSongsFromExcel(
  file: File,
  existingSongs: Song[],
): Promise<ExcelImportResult> {
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: 'array' });
  const songsSheetName = findSheetName(workbook, 'songs') ?? workbook.SheetNames[0];

  if (!songsSheetName) {
    throw new Error('The uploaded workbook contains no sheets.');
  }

  const rawRows = readSheetRows(workbook, songsSheetName);
  const lyricSectionRows = readSheetRows(workbook, findSheetName(workbook, 'lyric_sections'));
  const chordChartRows = readSheetRows(workbook, findSheetName(workbook, 'chord_charts'));

  const sectionsBySongId = new Map<string, Record<string, unknown>[]>();
  for (const row of lyricSectionRows) {
    const sid = getCellString(row, ['songid', 'id']);
    if (!sid) continue;
    const bucket = sectionsBySongId.get(sid) ?? [];
    bucket.push(row);
    sectionsBySongId.set(sid, bucket);
  }

  const chartsBySongId = new Map<string, Record<string, unknown>[]>();
  for (const row of chordChartRows) {
    const sid = getCellString(row, ['songid', 'id']);
    if (!sid) continue;
    const bucket = chartsBySongId.get(sid) ?? [];
    bucket.push(row);
    chartsBySongId.set(sid, bucket);
  }

  const now = new Date().toISOString();
  const baseTimestamp = Date.now();
  const rows: ParsedSongRow[] = [];
  const seenInFile: Song[] = [];

  rawRows.forEach((rawRow, index) => {
    const hasAnyValue = Object.values(rawRow).some((val) => cellToString(val) !== '');
    if (!hasAnyValue) return;

    const rowNumber = index + 2;
    const externalSongId = getCellString(rawRow, ['songid', 'id']);
    const title = getCellString(rawRow, ['title', 'songtitle', 'name', 'song']);
    const artist = getCellString(rawRow, ['artist', 'author', 'composer', 'band']);
    const errors: string[] = [];
    const warnings: string[] = [];

    if (!title) {
      errors.push('Missing required Title');
    }

    const keyResult = normalizeKey(getCellString(rawRow, ['originalkey', 'key', 'songkey']));
    if (keyResult.warning) warnings.push(keyResult.warning);

    const capoResult = parseNumber(getCellString(rawRow, ['capo']), 0, 0, 12, 'Capo');
    if (capoResult.warning) warnings.push(capoResult.warning);

    const bpmResult = parseNumber(getCellString(rawRow, ['bpm', 'tempo']), 76, 20, 300, 'BPM', true);
    if (bpmResult.warning) warnings.push(bpmResult.warning);

    const timeResult = normalizeTimeSignature(
      getCellString(rawRow, ['timesignature', 'timesig', 'time', 'meter']),
    );
    if (timeResult.warning) warnings.push(timeResult.warning);

    const vocalRole = getCellString(rawRow, ['vocalrole']);
    const startIntensity = getCellString(rawRow, ['startintensity']);
    const bridgeIntensity = getCellString(rawRow, ['bridgeintensity']);
    const endIntensity = getCellString(rawRow, ['endintensity']);
    const lyricsRaw = getCellString(rawRow, ['lyricsraw', 'rawlyrics', 'lyrics']);
    const themes = parseThemes(getCellString(rawRow, ['themes', 'theme', 'tags', 'categories']));

    const songId = externalSongId || `song-${baseTimestamp}-${index}`;
    const linkedLyricRows = externalSongId ? sectionsBySongId.get(externalSongId) ?? [] : [];
    const linkedChartRows = externalSongId ? chartsBySongId.get(externalSongId) ?? [] : [];

    let sections: SongSection[];
    if (linkedLyricRows.length) {
      sections = buildSectionsFromLyricRows(linkedLyricRows, songId);
      const hasLinkedChords = sections.some((s) => s.content.some((l) => Boolean(l.chords)));
      if (!hasLinkedChords && lyricsRaw) {
        const parsedFromRaw = parseSectionsText(lyricsRaw, songId);
        if (parsedFromRaw.some((s) => s.content.some((l) => Boolean(l.chords)))) {
          sections = parsedFromRaw;
        }
      }
    } else if (lyricsRaw) {
      sections = parseSectionsText(lyricsRaw, songId);
      if (!sections.length) {
        sections = parseSectionsFromRow(rawRow, songId);
      }
    } else {
      sections = parseSectionsFromRow(rawRow, songId);
    }

    const chordCharts = linkedChartRows.length
      ? buildChordChartsFromRows(linkedChartRows, songId)
      : buildChordChartsFromInlineColumns(rawRow, songId, keyResult.value);

    if (errors.length) {
      rows.push({
        rowNumber,
        title: title || '(Untitled)',
        artist,
        originalKey: keyResult.value,
        bpm: bpmResult.value,
        themes,
        sectionCount: sections.length,
        status: 'error',
        errors,
        warnings,
        song: null,
      });
      return;
    }

    const duplicate = findDuplicate(title, artist, [...existingSongs, ...seenInFile]);
    const song: Song = {
      id: songId,
      title,
      artist,
      originalKey: keyResult.value,
      capo: capoResult.value,
      bpm: bpmResult.value,
      timeSignature: timeResult.value,
      ...(vocalRole ? { vocalRole } : {}),
      ...(startIntensity ? { startIntensity } : {}),
      ...(bridgeIntensity ? { bridgeIntensity } : {}),
      ...(endIntensity ? { endIntensity } : {}),
      themes,
      ...(lyricsRaw ? { lyricsRaw } : {}),
      sections,
      ...(chordCharts.length ? { chordCharts } : {}),
      createdAt: now,
      updatedAt: now,
    };
    const duplicateDifferences = duplicate ? describeSongDifferences(duplicate, song) : [];
    seenInFile.push(song);

    rows.push({
      rowNumber,
      title,
      artist,
      originalKey: song.originalKey,
      bpm: song.bpm,
      themes,
      sectionCount: sections.length,
      status: duplicate ? 'duplicate' : 'ready',
      errors,
      warnings,
      ...(duplicate
        ? {
            duplicateOfId: duplicate.id,
            duplicateChanged: duplicateDifferences.length > 0,
            duplicateNote:
              duplicateDifferences.length > 0
                ? `Different content: ${duplicateDifferences.join(', ')}`
                : 'Same content as the existing song',
          }
        : {}),
      song,
    });
  });

  return { rows, sheetName: songsSheetName };
}

/**
 * Generates and downloads a formatted Excel template with example songs and column guidance.
 */
export function downloadSongTemplate(): void {
  const exampleRows = [
    {
      Title: '10,000 Reasons (Bless the Lord)',
      Artist: 'Matt Redman',
      'Original Key': 'G',
      Capo: 0,
      BPM: 73,
      'Time Signature': '4/4',
      Themes: 'Worship, Praise, Thanksgiving',
      Sections:
        '[Chorus]\nC        G      D/F#    Em\nBless the Lord, O my soul, O my soul\nC      G        Dsus4 D\nWorship His holy name\n\n[Verse]\nC          G         D       Em\nThe sun comes up, it is a new day dawning',
    },
    {
      Title: 'Way Maker',
      Artist: 'Sinach',
      'Original Key': 'E',
      Capo: 0,
      BPM: 68,
      'Time Signature': '4/4',
      Themes: 'Faith, Worship, Victory',
      Sections:
        '[Verse]\nA                 E\nYou are here, moving in our midst\nB                 C#m\nI worship You, I worship You',
    },
  ];

  const guideRows = [
    { Column: 'Title', Required: 'Yes', Format: 'Text (e.g. Goodness of God)' },
    { Column: 'Artist', Required: 'No', Format: 'Text (e.g. Bethel Music)' },
    { Column: 'Original Key', Required: 'No', Format: 'C, Db, D, Eb, E, F, F#, G, Ab, A, Bb, B (default: C)' },
    { Column: 'Capo', Required: 'No', Format: 'Number 0-12 (default: 0)' },
    { Column: 'BPM', Required: 'No', Format: 'Number 20-300 (default: 76)' },
    { Column: 'Time Signature', Required: 'No', Format: '4/4, 3/4, 6/8, 2/4, 12/8 (default: 4/4)' },
    { Column: 'Themes', Required: 'No', Format: 'Comma-separated list (e.g. Worship, Praise)' },
    {
      Column: 'Sections',
      Required: 'No',
      Format: 'Use [Verse], [Chorus], [Bridge], etc. Place chord lines directly above lyric lines.',
    },
  ];

  const workbook = XLSX.utils.book_new();
  const songsSheet = XLSX.utils.json_to_sheet(exampleRows);
  songsSheet['!cols'] = [
    { wch: 30 },
    { wch: 18 },
    { wch: 14 },
    { wch: 8 },
    { wch: 8 },
    { wch: 16 },
    { wch: 28 },
    { wch: 52 },
  ];

  const guideSheet = XLSX.utils.json_to_sheet(guideRows);
  guideSheet['!cols'] = [{ wch: 18 }, { wch: 10 }, { wch: 68 }];

  XLSX.utils.book_append_sheet(workbook, songsSheet, 'Songs');
  XLSX.utils.book_append_sheet(workbook, guideSheet, 'Guide');
  XLSX.writeFile(workbook, 'psalmist-song-import-template.xlsx');
}

function formatSectionsForExcel(sections: SongSection[]): string {
  return [...sections]
    .sort((a, b) => a.order - b.order)
    .map((section) => {
      const lines = section.content.flatMap((line) => {
        const pair: string[] = [];
        if (line.chords.trim()) pair.push(line.chords.trimEnd());
        if (line.lyrics.trim()) pair.push(line.lyrics.trim());
        return pair;
      });
      return `[${section.type}]\n${lines.join('\n')}`;
    })
    .join('\n\n');
}

/**
 * Exports the provided songs to a multi-tab Excel (.xlsx) workbook preserving all metadata,
 * lyric sections, and chord charts.
 */
export function exportSongsToExcel(songs: Song[]): void {
  const songRows = songs.map((song) => ({
    song_id: song.id,
    title: song.title,
    artist: song.artist,
    original_key: song.originalKey,
    capo: song.capo,
    bpm: song.bpm,
    time_signature: song.timeSignature,
    vocal_role: song.vocalRole ?? '',
    start_intensity: song.startIntensity ?? '',
    bridge_intensity: song.bridgeIntensity ?? '',
    end_intensity: song.endIntensity ?? '',
    themes: song.themes.join('; '),
    lyrics_raw: song.lyricsRaw || formatSectionsForExcel(song.sections),
  }));

  const lyricSectionRows = songs.flatMap((song) =>
    [...song.sections]
      .sort((a, b) => a.order - b.order)
      .map((section) => ({
        song_id: song.id,
        section_order: section.order,
        section_type: section.type,
        section_label: section.sectionLabel ?? section.type,
        chords: section.content.map((line) => line.chords).join('\n'),
        lyrics: section.content.map((line) => line.lyrics).join('\n'),
      })),
  );

  const chordChartRows = songs.flatMap((song) =>
    (song.chordCharts ?? [])
      .slice()
      .sort((a, b) => a.chartOrder - b.chartOrder)
      .map((chart) => ({
        song_id: song.id,
        chart_order: chart.chartOrder,
        section: chart.section,
        chart_key: chart.chartKey,
        chord_count: chart.chordCount,
        chords_resolved: chart.chordsResolved,
        chords_sheet_notation: chart.chordsSheetNotation,
      })),
  );

  const workbook = XLSX.utils.book_new();
  const songsSheet = XLSX.utils.json_to_sheet(songRows);
  const sectionsSheet = XLSX.utils.json_to_sheet(lyricSectionRows);
  const chartsSheet = XLSX.utils.json_to_sheet(chordChartRows);

  const dateStamp = new Date().toISOString().slice(0, 10);
  XLSX.utils.book_append_sheet(workbook, songsSheet, 'songs');
  XLSX.utils.book_append_sheet(workbook, sectionsSheet, 'lyric_sections');
  XLSX.utils.book_append_sheet(workbook, chartsSheet, 'chord_charts');
  XLSX.writeFile(workbook, `psalmist-songs-${dateStamp}.xlsx`);
}
