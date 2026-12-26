export type ProjectorMotionType = 'flow' | 'drift' | 'pulse';

export interface ProjectorThemeOption {
  value: string;
  label: string;
  swatch: string;
  background: string;
  motion?: ProjectorMotionType;
  isLight?: boolean;
}

export const PROJECTOR_THEMES: ProjectorThemeOption[] = [
  // Static themes
  {
    value: 'midnight',
    label: 'Midnight',
    swatch: '#0d2340',
    background:
      'radial-gradient(circle at 20% 20%, rgba(25, 118, 210, 0.28), transparent 46%), radial-gradient(circle at 80% 80%, rgba(212, 160, 23, 0.16), transparent 44%), linear-gradient(160deg, #040912 0%, #091526 55%, #0e2038 100%)',
  },
  {
    value: 'obsidian',
    label: 'Pure Black',
    swatch: '#000000',
    background: '#000000',
  },
  {
    value: 'warm-dark',
    label: 'Warm Dark',
    swatch: '#1d1c24',
    background:
      'radial-gradient(circle at 50% 25%, rgba(212, 160, 23, 0.2), transparent 52%), linear-gradient(170deg, #0c0d12 0%, #171822 100%)',
  },
  {
    value: 'cathedral-gold',
    label: 'Cathedral Gold',
    swatch: '#2a1a2e',
    background:
      'radial-gradient(circle at 50% 15%, rgba(217, 164, 65, 0.28), transparent 52%), radial-gradient(circle at 85% 85%, rgba(120, 45, 60, 0.24), transparent 48%), linear-gradient(160deg, #160d18 0%, #1f1424 55%, #120c14 100%)',
  },
  {
    value: 'emerald-grace',
    label: 'Emerald Grace',
    swatch: '#0b2d30',
    background:
      'radial-gradient(circle at 25% 20%, rgba(26, 158, 130, 0.26), transparent 48%), radial-gradient(circle at 80% 80%, rgba(16, 110, 140, 0.22), transparent 48%), linear-gradient(160deg, #041517 0%, #092629 55%, #061b22 100%)',
  },
  {
    value: 'royal-purple',
    label: 'Royal Purple',
    swatch: '#251447',
    background:
      'radial-gradient(circle at 30% 20%, rgba(140, 82, 255, 0.25), transparent 50%), radial-gradient(circle at 80% 80%, rgba(212, 160, 23, 0.14), transparent 45%), linear-gradient(160deg, #0e071c 0%, #1c1036 55%, #130b24 100%)',
  },
  {
    value: 'sunset-amber',
    label: 'Sunset Amber',
    swatch: '#321b14',
    background:
      'radial-gradient(circle at 75% 20%, rgba(230, 115, 45, 0.24), transparent 50%), radial-gradient(circle at 20% 85%, rgba(180, 60, 60, 0.2), transparent 48%), linear-gradient(160deg, #170d0a 0%, #261611 55%, #140c0a 100%)',
  },
  {
    value: 'clean-light',
    label: 'Clean Light',
    swatch: '#eef3f9',
    background:
      'radial-gradient(circle at 50% 0%, rgba(195, 163, 91, 0.14), transparent 55%), linear-gradient(180deg, #f7f9fc 0%, #e9eff6 100%)',
    isLight: true,
  },

  // 19 FreeShow-style motion backgrounds
  {
    value: 'aurora-flow',
    label: 'Aurora Flow',
    swatch: '#0d4a52',
    motion: 'flow',
    background: 'linear-gradient(135deg, #041322 0%, #0b485b 35%, #126b66 68%, #071b2e 100%)',
  },
  {
    value: 'golden-drift',
    label: 'Golden Drift',
    swatch: '#5a3d16',
    motion: 'drift',
    background: 'linear-gradient(125deg, #140e06 0%, #4b3211 36%, #875d1b 68%, #1a1208 100%)',
  },
  {
    value: 'worship-stream',
    label: 'Worship Stream',
    swatch: '#2d1c59',
    motion: 'flow',
    background: 'linear-gradient(135deg, #0d0720 0%, #271559 38%, #47207a 68%, #110929 100%)',
  },
  {
    value: 'ocean-wave',
    label: 'Ocean Wave',
    swatch: '#0b3c66',
    motion: 'drift',
    background: 'linear-gradient(130deg, #031124 0%, #0a3c6b 38%, #126180 70%, #05182d 100%)',
  },
  {
    value: 'crimson-dawn',
    label: 'Crimson Dawn',
    swatch: '#541b2b',
    motion: 'pulse',
    background: 'linear-gradient(135deg, #17060d 0%, #4d1628 38%, #7c273b 70%, #1c0911 100%)',
  },
  {
    value: 'starlight-mist',
    label: 'Starlight Mist',
    swatch: '#162844',
    motion: 'drift',
    background: 'linear-gradient(140deg, #040812 0%, #142645 40%, #253d63 70%, #081121 100%)',
  },
  {
    value: 'emerald-river',
    label: 'Emerald River',
    swatch: '#0d4736',
    motion: 'flow',
    background: 'linear-gradient(130deg, #03140f 0%, #0b4432 38%, #146e50 70%, #051c15 100%)',
  },
  {
    value: 'amber-embers',
    label: 'Amber Embers',
    swatch: '#592914',
    motion: 'pulse',
    background: 'linear-gradient(135deg, #170a05 0%, #4f2210 38%, #853b16 70%, #1c0c06 100%)',
  },
  {
    value: 'heavenly-violet',
    label: 'Heavenly Violet',
    swatch: '#3c1f5e',
    motion: 'drift',
    background: 'linear-gradient(135deg, #120821 0%, #371b59 38%, #5e2f87 70%, #180b2b 100%)',
  },
  {
    value: 'sunrise-glory',
    label: 'Sunrise Glory',
    swatch: '#4d333c',
    motion: 'flow',
    background: 'linear-gradient(135deg, #0e1933 0%, #352b4f 38%, #7a4235 72%, #17182b 100%)',
  },
  {
    value: 'cobalt-pulse',
    label: 'Cobalt Pulse',
    swatch: '#103b7a',
    motion: 'pulse',
    background: 'linear-gradient(135deg, #041029 0%, #0e3775 38%, #1a58a8 70%, #071738 100%)',
  },
  {
    value: 'desert-sand',
    label: 'Desert Sand',
    swatch: '#4d3c28',
    motion: 'drift',
    background: 'linear-gradient(135deg, #17120c 0%, #453523 38%, #705638 70%, #1c160f 100%)',
  },
  {
    value: 'glacier-drift',
    label: 'Glacier Drift',
    swatch: '#1b475c',
    motion: 'flow',
    background: 'linear-gradient(135deg, #071721 0%, #184257 38%, #286a82 70%, #0a1f2b 100%)',
  },
  {
    value: 'magenta-grace',
    label: 'Magenta Grace',
    swatch: '#571b4a',
    motion: 'pulse',
    background: 'linear-gradient(135deg, #1a0717 0%, #4d1742 38%, #7d2666 70%, #21091d 100%)',
  },
  {
    value: 'forest-canopy',
    label: 'Forest Canopy',
    swatch: '#1a4224',
    motion: 'drift',
    background: 'linear-gradient(135deg, #061409 0%, #163b1f 38%, #245e32 70%, #091c0d 100%)',
  },
  {
    value: 'copper-glow',
    label: 'Copper Glow',
    swatch: '#4f2c1f',
    motion: 'flow',
    background: 'linear-gradient(135deg, #140b08 0%, #47251a 38%, #78412b 70%, #1c0f0a 100%)',
  },
  {
    value: 'twilight-sky',
    label: 'Twilight Sky',
    swatch: '#1d2754',
    motion: 'drift',
    background: 'linear-gradient(135deg, #070b1c 0%, #1a2452 38%, #343c7a 70%, #0a1026 100%)',
  },
  {
    value: 'pearl-shimmer',
    label: 'Pearl Shimmer',
    swatch: '#e8eef5',
    motion: 'pulse',
    background: 'linear-gradient(135deg, #eef3f8 0%, #dce6f2 40%, #f5efe0 72%, #e6edf5 100%)',
    isLight: true,
  },
  {
    value: 'living-water',
    label: 'Living Water',
    swatch: '#0d4f5c',
    motion: 'flow',
    background: 'linear-gradient(135deg, #04181f 0%, #0b4a57 38%, #157785 70%, #062129 100%)',
  },
];

const THEME_MAP = new Map(PROJECTOR_THEMES.map((item) => [item.value, item]));

export function getProjectorTheme(themeId: string): ProjectorThemeOption {
  return THEME_MAP.get(themeId) ?? PROJECTOR_THEMES[0]!;
}

export type ProjectorOverlayId = 'none' | 'bubbles' | 'bokeh' | 'stars' | 'rays' | 'dust';

export interface ProjectorOverlayOption {
  value: ProjectorOverlayId;
  label: string;
  icon: string;
}

export const PROJECTOR_OVERLAYS: ProjectorOverlayOption[] = [
  { value: 'none', label: 'No Overlay', icon: 'layers_clear' },
  { value: 'bubbles', label: 'Bubbles', icon: 'bubble_chart' },
  { value: 'bokeh', label: 'Soft Bokeh', icon: 'blur_on' },
  { value: 'stars', label: 'Starfield', icon: 'auto_awesome' },
  { value: 'rays', label: 'Light Rays', icon: 'wb_sunny' },
  { value: 'dust', label: 'Floating Dust', icon: 'grain' },
];

const OVERLAY_MAP = new Map(PROJECTOR_OVERLAYS.map((item) => [item.value, item]));

export function getProjectorOverlay(overlayId?: string | null): ProjectorOverlayOption {
  if (overlayId && OVERLAY_MAP.has(overlayId as ProjectorOverlayId)) {
    return OVERLAY_MAP.get(overlayId as ProjectorOverlayId)!;
  }
  return PROJECTOR_OVERLAYS[0]!;
}
