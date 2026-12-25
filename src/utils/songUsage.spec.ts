import { describe, expect, it } from 'vitest';
import type { SetList } from '@/models/worship';
import { buildSongUsageMap, formatSongUsage } from './songUsage';

function makeSetList(id: string, serviceDate: string, songIds: string[]): SetList {
  return {
    id,
    title: `Set ${id}`,
    serviceType: 'Sunday Worship',
    serviceDate,
    songs: songIds.map((songId, index) => ({
      songId,
      order: index + 1,
      selectedKey: 'G',
      capo: 0,
    })),
    createdAt: serviceDate,
    updatedAt: serviceDate,
  };
}

describe('buildSongUsageMap', () => {
  it('counts unique set list appearances and tracks latest date', () => {
    const map = buildSongUsageMap([
      makeSetList('1', '2026-10-05', ['s1', 's2', 's1']),
      makeSetList('2', '2026-12-20', ['s1', 's3']),
    ]);

    expect(map.get('s1')).toEqual({ count: 2, lastUsedDate: '2026-12-20' });
    expect(map.get('s2')).toEqual({ count: 1, lastUsedDate: '2026-10-05' });
    expect(map.get('s3')).toEqual({ count: 1, lastUsedDate: '2026-12-20' });
    expect(map.get('missing')).toBeUndefined();
  });
});

describe('formatSongUsage', () => {
  it('formats month, year, and count', () => {
    expect(formatSongUsage({ count: 4, lastUsedDate: '2026-12-18' })).toBe('Dec 2026 · 4×');
  });

  it('returns an em-dash when unused', () => {
    expect(formatSongUsage(undefined)).toBe('—');
    expect(formatSongUsage({ count: 0, lastUsedDate: '' })).toBe('—');
  });
});
