export interface User {
  id: string;
  name: string;
  email: string;
  role: 'admin' | 'leader' | 'member';
  photoURL?: string;
}

export interface ChordLine {
  lyrics: string;
  chords: string;
}

export interface SongSection {
  id: string;
  type: 'Intro' | 'Verse' | 'Pre-Chorus' | 'Chorus' | 'Bridge' | 'Interlude' | 'Instrumental' | 'Outro' | 'Ending';
  sectionLabel?: string;
  order: number;
  content: ChordLine[];
}

export interface ChordChart {
  id: string;
  chartOrder: number;
  section: string;
  chartKey: string;
  chordCount: number;
  chordsResolved: string;
  chordsSheetNotation: string;
}

export interface Song {
  id: string;
  title: string;
  artist: string;
  originalKey: string;
  capo: number;
  bpm: number;
  timeSignature: string;
  vocalRole?: string;
  startIntensity?: string;
  bridgeIntensity?: string;
  endIntensity?: string;
  themes: string[];
  lyricsRaw?: string;
  sections: SongSection[];
  chordCharts?: ChordChart[];
  createdAt: string;
  updatedAt: string;
}

export interface SetListSong {
  songId: string;
  order: number;
  selectedKey: string;
  capo: number;
}

export interface SetList {
  id: string;
  title: string;
  serviceDate: string;
  serviceType: string;
  songs: SetListSong[];
  createdAt: string;
  updatedAt: string;
}
