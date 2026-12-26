import type { ProjectorSlide } from '@/services/projectorSync';

interface BibleBook {
  abbrev: string;
  name: string;
  chapters: string[][];
}

export interface ScriptureLookupResult {
  reference: string;
  translation: string;
  verses: { number: number; text: string }[];
}

const BOOK_ALIASES: Record<string, string> = {
  gen: 'Genesis',
  ex: 'Exodus',
  exod: 'Exodus',
  lev: 'Leviticus',
  num: 'Numbers',
  deut: 'Deuteronomy',
  josh: 'Joshua',
  judg: 'Judges',
  '1sam': '1 Samuel',
  '2sam': '2 Samuel',
  '1kgs': '1 Kings',
  '2kgs': '2 Kings',
  '1chr': '1 Chronicles',
  '2chr': '2 Chronicles',
  neh: 'Nehemiah',
  est: 'Esther',
  ps: 'Psalms',
  psa: 'Psalms',
  psalm: 'Psalms',
  prov: 'Proverbs',
  eccl: 'Ecclesiastes',
  song: 'Song of Solomon',
  sos: 'Song of Solomon',
  isa: 'Isaiah',
  jer: 'Jeremiah',
  lam: 'Lamentations',
  ezek: 'Ezekiel',
  dan: 'Daniel',
  hos: 'Hosea',
  obad: 'Obadiah',
  mic: 'Micah',
  nah: 'Nahum',
  hab: 'Habakkuk',
  zeph: 'Zephaniah',
  hag: 'Haggai',
  zech: 'Zechariah',
  mal: 'Malachi',
  matt: 'Matthew',
  mt: 'Matthew',
  mk: 'Mark',
  lk: 'Luke',
  jn: 'John',
  rom: 'Romans',
  '1cor': '1 Corinthians',
  '2cor': '2 Corinthians',
  gal: 'Galatians',
  eph: 'Ephesians',
  phil: 'Philippians',
  col: 'Colossians',
  '1thess': '1 Thessalonians',
  '2thess': '2 Thessalonians',
  '1tim': '1 Timothy',
  '2tim': '2 Timothy',
  tit: 'Titus',
  phlm: 'Philemon',
  heb: 'Hebrews',
  jas: 'James',
  '1pet': '1 Peter',
  '2pet': '2 Peter',
  '1jn': '1 John',
  '2jn': '2 John',
  '3jn': '3 John',
  rev: 'Revelation',
};

export type BibleTranslation = 'KJV' | 'BSB';

const TRANSLATION_FILES: Record<BibleTranslation, { url: string; cacheKey: string }> = {
  KJV: { url: '/bible/kjv.json', cacheKey: 'kjv-v1' },
  BSB: { url: '/bible/bsb.json', cacheKey: 'bsb-v1' },
};

const bibleCache = new Map<BibleTranslation, BibleBook[]>();
const biblePromises = new Map<BibleTranslation, Promise<BibleBook[]>>();

const BIBLE_DB_NAME = 'psalmist-bible';
const BIBLE_STORE_NAME = 'bible';

/** Opens the tiny IndexedDB used to cache offline Bibles for offline use. */
function openBibleDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(BIBLE_DB_NAME, 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(BIBLE_STORE_NAME)) {
          db.createObjectStore(BIBLE_STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function readCachedBible(cacheKey: string): Promise<BibleBook[] | null> {
  const db = await openBibleDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(BIBLE_STORE_NAME, 'readonly');
      const req = tx.objectStore(BIBLE_STORE_NAME).get(cacheKey);
      req.onsuccess = () => {
        const value = req.result as BibleBook[] | undefined;
        resolve(Array.isArray(value) && value.length ? value : null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function writeCachedBible(cacheKey: string, books: BibleBook[]): Promise<void> {
  const db = await openBibleDb();
  if (!db) return;
  await new Promise<void>((resolve) => {
    try {
      const tx = db.transaction(BIBLE_STORE_NAME, 'readwrite');
      tx.objectStore(BIBLE_STORE_NAME).put(books, cacheKey);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
      tx.onabort = () => resolve();
    } catch {
      resolve();
    }
  });
}

/**
 * Lazy-loads the requested offline Bible translation, serving from IndexedDB
 * when available so scripture lookup keeps working offline.
 */
export async function loadBible(translation: BibleTranslation = 'KJV'): Promise<BibleBook[]> {
  const cachedMem = bibleCache.get(translation);
  if (cachedMem) return cachedMem;

  let pending = biblePromises.get(translation);
  if (!pending) {
    const meta = TRANSLATION_FILES[translation];
    pending = (async () => {
      const cached = await readCachedBible(meta.cacheKey);
      if (cached) {
        bibleCache.set(translation, cached);
        return cached;
      }
      const res = await fetch(meta.url);
      if (!res.ok) throw new Error(`Could not load offline ${translation} Bible.`);
      const books = (await res.json()) as BibleBook[];
      bibleCache.set(translation, books);
      void writeCachedBible(meta.cacheKey, books);
      return books;
    })().catch((err) => {
      biblePromises.delete(translation);
      throw err;
    });
    biblePromises.set(translation, pending);
  }
  return pending;
}

/**
 * Warms the offline Bible cache in the background (fetch once, then IndexedDB)
 * so scripture projection stays available when the network drops later.
 */
export function preloadBible(translation: BibleTranslation = 'KJV'): void {
  void loadBible(translation).catch(() => undefined);
}

export function preloadKjvBible(): void {
  preloadBible('KJV');
}

function normalizeBookToken(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function findBook(books: BibleBook[], rawBook: string): BibleBook | undefined {
  const normalized = normalizeBookToken(rawBook);
  if (!normalized) return undefined;

  const aliased = BOOK_ALIASES[normalized];
  if (aliased) {
    const exact = books.find((b) => b.name.toLowerCase() === aliased.toLowerCase());
    if (exact) return exact;
  }

  return (
    books.find((b) => normalizeBookToken(b.name) === normalized) ??
    books.find((b) => b.abbrev.toLowerCase() === normalized) ??
    books.find((b) => normalizeBookToken(b.name).startsWith(normalized))
  );
}

/**
 * Looks up a reference like "John 3:16", "Psalm 23:1-3", or "1 Cor 13:4-7" in KJV or BSB.
 */
export async function lookupBibleReference(
  rawQuery: string,
  translation: BibleTranslation = 'KJV',
): Promise<ScriptureLookupResult> {
  const trimmed = rawQuery.trim();
  const match = trimmed.match(/^(.+?)\s+(\d+)(?::(\d+)(?:\s*-\s*(\d+))?)?$/);
  if (!match) {
    throw new Error('Try a reference like "John 3:16" or "Psalm 23:1-3".');
  }

  const [, rawBook = '', rawChapter = '', rawStartVerse, rawEndVerse] = match;
  const books = await loadBible(translation);
  const book = findBook(books, rawBook);
  if (!book) {
    throw new Error(`Book "${rawBook.trim()}" not found.`);
  }

  const chapterNum = Number(rawChapter);
  const chapterVerses = book.chapters[chapterNum - 1];
  if (!chapterVerses) {
    throw new Error(`${book.name} chapter ${chapterNum} not found.`);
  }

  const startVerse = rawStartVerse ? Number(rawStartVerse) : 1;
  const endVerse = rawEndVerse
    ? Number(rawEndVerse)
    : rawStartVerse
      ? startVerse
      : chapterVerses.length;

  if (startVerse < 1 || endVerse < startVerse || startVerse > chapterVerses.length) {
    throw new Error(`Verse range out of bounds for ${book.name} ${chapterNum}.`);
  }

  const clampedEnd = Math.min(endVerse, chapterVerses.length);
  const verses = chapterVerses.slice(startVerse - 1, clampedEnd).map((text, idx) => ({
    number: startVerse + idx,
    text: text.trim(),
  }));

  const verseSuffix =
    rawStartVerse || clampedEnd < chapterVerses.length
      ? startVerse === clampedEnd
        ? `:${startVerse}`
        : `:${startVerse}-${clampedEnd}`
      : '';

  return {
    reference: `${book.name} ${chapterNum}${verseSuffix}`,
    translation,
    verses,
  };
}

export function lookupKjvReference(rawQuery: string): Promise<ScriptureLookupResult> {
  return lookupBibleReference(rawQuery, 'KJV');
}

function wrapTextToLines(text: string, maxCharsPerLine = 52): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = '';

  for (const word of words) {
    if (!current) {
      current = word;
    } else if (current.length + 1 + word.length <= maxCharsPerLine) {
      current = `${current} ${word}`;
    } else {
      lines.push(current);
      current = word;
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Splits a scripture passage or custom pasted text into readable ProjectorSlide items.
 */
export function buildScriptureSlides(
  reference: string,
  translation: string,
  verses: { number?: number; text: string }[],
  maxLinesPerSlide = 4,
): ProjectorSlide[] {
  const cleanRef = reference.trim() || 'Scripture';
  const cleanTrans = translation.trim() || 'Custom';
  const limit = maxLinesPerSlide > 0 ? maxLinesPerSlide : 6;

  const allLines = verses.flatMap((v) => {
    const prefix = v.number ? `${v.number} ` : '';
    return wrapTextToLines(`${prefix}${v.text.trim()}`);
  });

  if (!allLines.length) return [];

  const totalSlides = Math.ceil(allLines.length / limit);
  const slides: ProjectorSlide[] = [];
  const baseId = `scripture-${cleanRef.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;

  for (let i = 0; i < totalSlides; i += 1) {
    const slice = allLines.slice(i * limit, (i + 1) * limit);
    slides.push({
      songId: baseId,
      songTitle: cleanRef,
      artist: cleanTrans,
      sectionId: `${baseId}__${i + 1}`,
      sectionLabel: totalSlides > 1 ? `${cleanTrans} (${i + 1}/${totalSlides})` : cleanTrans,
      lines: slice,
    });
  }

  return slides;
}

export function buildCustomScriptureSlides(
  reference: string,
  rawText: string,
  translation: string,
  maxLinesPerSlide = 4,
): ProjectorSlide[] {
  const paragraphs = rawText
    .split(/\r?\n+/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((text) => ({ text }));

  return buildScriptureSlides(reference, translation, paragraphs, maxLinesPerSlide);
}
