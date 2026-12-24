import type { MapThemeId } from '../types/board';

/**
 * Exact mind map branch palette sampled via REA from Miro's live board
 * (miro-actual-board.png: Business Plan Mind Map).
 */
export const MIRO_BRANCH_COLORS = [
  '#86B8FF', // Sky blue
  '#AAA3FF', // Periwinkle purple
  '#8FD14F', // Fresh green
  '#68DDBC', // Mint teal
  '#FFDD34', // Miro canary yellow
  '#FEA75D', // Warm orange
  '#E598B2', // Dusty rose pink
  '#FF8A7A', // Coral red
  '#7BD4F8', // Aqua
  '#F093F5', // Orchid magenta
] as const;

export const MIRO_NODE_PALETTE = [
  '#2C2E33', // Miro charcoal root
  '#FFFFFF', // White
  '#FFDD34', // Yellow
  '#FEA75D', // Orange
  '#FF8A7A', // Coral
  '#E598B2', // Rose
  '#F093F5', // Orchid
  '#AAA3FF', // Periwinkle
  '#86B8FF', // Sky blue
  '#7BD4F8', // Aqua
  '#68DDBC', // Mint teal
  '#8FD14F', // Fresh green
  '#4262FF', // Miro blue
  '#8C9BAE', // Slate
  '#E6E8EE', // Cloud gray
  '#1F2329', // Ink black
] as const;

export const MIRO_TEXT_COLORS = [
  '#1F2329',
  '#FFFFFF',
  '#4262FF',
  '#6D5BD0',
  '#D9485F',
  '#C86B00',
  '#1E7E5A',
  '#5A6270',
] as const;

export const MIRO_STICKY_COLORS = [
  '#FFF275', // Classic canary sticky
  '#FFE066', // Warm yellow
  '#FFB3C6', // Pink
  '#C4B5FD', // Lavender
  '#99C2FF', // Sky blue
  '#8CE99A', // Mint green
  '#FFCC99', // Peach
  '#FFFFFF', // Crisp white
] as const;

export const MIRO_PEN_COLORS = [
  '#1F2329',
  '#4262FF',
  '#E03131',
  '#2F9E44',
  '#F08C00',
  '#7950F2',
  '#0C8599',
  '#E64980',
] as const;

export const MIRO_SHAPE_FILLS = [
  '#FFFFFF',
  '#FFF9DB',
  '#E8ECFF',
  '#F3F0FF',
  '#E6FCF5',
  '#EBFBEE',
  '#FFF0F6',
  '#FFE8CC',
  '#2C2E33',
  'transparent',
] as const;

export const BOARD_EMOJIS = [
  '🎉', '🧠', '💡', '🚀', '🎯', '📌', '⚡', '🗺️',
  '📊', '🎨', '🧩', '🌿', '🔥', '⭐', '🛠️', '📚',
];

export const NODE_MARKER_EMOJIS = [
  '✅', '⭐', '🔥', '⚡', '🎯', '💡', '❓', '⚠️',
  '🚀', '📌', '💰', '👥', '📈', '🕒', '🔒', '❤️',
];

export const ZOOM_PRESETS = [0.5, 0.7, 1, 1.5, 2, 4] as const;

export const MAP_THEME_META: Record<
  MapThemeId,
  {
    label: string;
    description: string;
    swatch: string[];
    defaultShape: 'pill' | 'rounded' | 'rect' | 'none';
    defaultLine: 'curved' | 'angled';
  }
> = {
  vibrant: {
    label: 'Vibrant Pills',
    description: 'Dark root with color-filled pill branches',
    swatch: ['#2C2E33', '#86B8FF', '#AAA3FF', '#8FD14F'],
    defaultShape: 'pill',
    defaultLine: 'curved',
  },
  outlined: {
    label: 'Outlined Cards',
    description: 'White nodes with crisp colored borders',
    swatch: ['#AAA3FF', '#FF8A7A', '#68DDBC', '#86B8FF'],
    defaultShape: 'rounded',
    defaultLine: 'angled',
  },
  minimal: {
    label: 'Minimal Lines',
    description: 'Clean text-only branches with flowing curves',
    swatch: ['#4262FF', '#F59F00', '#AAA3FF', '#F06595'],
    defaultShape: 'none',
    defaultLine: 'curved',
  },
  monochrome: {
    label: 'Monochrome Blue',
    description: 'Focused single-hue Miro blue hierarchy',
    swatch: ['#2C3E8F', '#4262FF', '#86B8FF', '#D0E0FF'],
    defaultShape: 'pill',
    defaultLine: 'angled',
  },
};

export const ROOT_DEFAULT_COLOR = '#2C2E33';
export const MIN_ZOOM = 0.1;
export const MAX_ZOOM = 4.0;
