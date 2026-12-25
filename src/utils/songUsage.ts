import type { SetList } from '@/models/worship';

export interface SongUsageStat {
  count: number;
  lastUsedDate: string;
}

/**
 * Computes usage counts and most recent service date per song from saved set lists.
 */
export function buildSongUsageMap(setLists: SetList[]): Map<string, SongUsageStat> {
  const map = new Map<string, SongUsageStat>();

  for (const setList of setLists) {
    const seenInSet = new Set<string>();
    const date = setList.serviceDate || '';

    for (const item of setList.songs) {
      if (!item.songId || seenInSet.has(item.songId)) continue;
      seenInSet.add(item.songId);

      const existing = map.get(item.songId);
      if (!existing) {
        map.set(item.songId, { count: 1, lastUsedDate: date });
      } else {
        existing.count += 1;
        if (date && (!existing.lastUsedDate || date > existing.lastUsedDate)) {
          existing.lastUsedDate = date;
        }
      }
    }
  }

  return map;
}

const MONTH_NAMES = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Formats a SongUsageStat as a compact label like "Dec 2026 · 4×".
 */
export function formatSongUsage(stat?: SongUsageStat): string {
  if (!stat || stat.count <= 0) return '—';

  const match = stat.lastUsedDate.match(/^(\d{4})-(\d{2})/);
  if (!match) return `${stat.count}×`;

  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthLabel = MONTH_NAMES[monthIdx];
  return monthLabel ? `${monthLabel} ${year} · ${stat.count}×` : `${stat.count}×`;
}
