export type UserRole = 'su' | 'admin' | 'leader' | 'member';
export type UserStatus = 'pending' | 'active' | 'suspended';
export type SubscriptionPlan = 'free' | 'trial' | 'pro';
export type SubscriptionStatus = 'none' | 'trialing' | 'active' | 'expired' | 'canceled';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  subscriptionPlan: SubscriptionPlan;
  subscriptionStatus: SubscriptionStatus;
  subscriptionExpiresAt?: string;
  photoURL?: string;
  createdAt?: string;
  updatedAt?: string;
  lastLoginAt?: string;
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

export interface SharedSetListLine {
  chords: string;
  lyrics: string;
}

export interface SharedSetListSection {
  label: string;
  lines: SharedSetListLine[];
}

export interface SharedSetListSong {
  songId: string;
  title: string;
  artist: string;
  selectedKey: string;
  capo: number;
  bpm: number;
  sections: SharedSetListSection[];
}

/** Denormalized, publicly-readable snapshot of a set list (stored in sharedSetLists/{setListId}). */
export interface SharedSetList {
  title: string;
  serviceDate: string;
  serviceType: string;
  songs: SharedSetListSong[];
  sharedAt: number;
}
