import type { SetList, Song, User } from '@/models/worship';

const SONGS_KEY = 'worship-songs';
const SETLISTS_KEY = 'worship-setlists';
const USER_PROFILE_KEY = 'worship-user-profile';

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key);
    return value ? (JSON.parse(value) as T) : fallback;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

export const songRepository = {
  list: () => read<Song[]>(SONGS_KEY, seedSongs()),
  saveAll: (songs: Song[]) => write(SONGS_KEY, songs),
};

export const setListRepository = {
  list: () => read<SetList[]>(SETLISTS_KEY, []),
  saveAll: (setLists: SetList[]) => write(SETLISTS_KEY, setLists),
};

export const userProfileRepository = {
  get: (userId: string): User | null => {
    const cached = read<User | null>(USER_PROFILE_KEY, null);
    return cached && cached.id === userId ? cached : null;
  },
  save: (user: User): void => write(USER_PROFILE_KEY, user),
  clear: (): void => {
    try {
      localStorage.removeItem(USER_PROFILE_KEY);
    } catch {
      // ignore storage errors
    }
  },
};

function seedSongs(): Song[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'song-1',
      title: 'How Great Is Our God',
      artist: 'Chris Tomlin',
      originalKey: 'G',
      capo: 0,
      bpm: 76,
      timeSignature: '4/4',
      themes: ['Worship', 'Praise'],
      createdAt: now,
      updatedAt: now,
      sections: [
        { id: 'song-1-verse', type: 'Verse', order: 1, content: [
          { lyrics: 'The splendor of a King, clothed in majesty', chords: 'G        C' },
          { lyrics: 'Let all the earth rejoice, all the earth rejoice', chords: 'Em       C' },
        ] },
        { id: 'song-1-chorus', type: 'Chorus', order: 2, content: [
          { lyrics: 'How great is our God, sing with me', chords: 'G  D/F# Em C' },
          { lyrics: 'How great is our God, and all will see', chords: 'G  D/F# Em C' },
        ] },
      ],
    },
    {
      id: 'song-2',
      title: 'Goodness of God',
      artist: 'Bethel Music',
      originalKey: 'D',
      capo: 0,
      bpm: 63,
      timeSignature: '4/4',
      themes: ['Goodness', 'Thanksgiving'],
      createdAt: now,
      updatedAt: now,
      sections: [
        { id: 'song-2-verse', type: 'Verse', order: 1, content: [
          { lyrics: 'I love You Lord, for Your mercy never fails me', chords: 'D            G' },
          { lyrics: 'All my days, I have been held in Your hands', chords: 'Bm       A' },
        ] },
        { id: 'song-2-chorus', type: 'Chorus', order: 2, content: [
          { lyrics: 'All my life You have been faithful', chords: 'G     D/F#' },
          { lyrics: 'All my life You have been so, so good', chords: 'Em7   A' },
        ] },
      ],
    },
  ];
}
