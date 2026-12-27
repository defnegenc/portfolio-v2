import { LOOKS } from '@/components/ambient'
import type { FieldProps } from '@/components/asciiField'
import { secretLook } from '@/components/secretWords'

type Look = Omit<FieldProps, 'color'> & { color?: string | null }

// a canvas a word opens moves by itself. The ones made of light keep to lighter shades of their color, the rest go through a rainbow
const own = { render: 'tiles', hover: 'rainbow', breathe: false, rain: true, rest: 0.18 } as const

const patterns: Record<string, Look> = {
  // before a word has said anything
  Quiet: { color: '#8f8c84', render: 'tiles', motion: 'breathe' },
  Tiles: LOOKS.dawn.clear,
  // the characters the homepage rains in
  Rain: { ...LOOKS.dusk.rain, chars: '▓▒░', rest: 0.18 },
  Puddle: { ...secretLook('puddle'), color: '#6FD7E8' },
  Foil: { ...secretLook('foil'), color: '#F2B26B' },
  Aurora: { ...secretLook('aurora'), color: '#64c9c0' },
  Glisten: { ...own, hover: 'mono', motion: 'glisten', color: '#7FA8F5' },
  Sheen: { ...own, hover: 'mono', motion: 'sheen', color: '#F08AA8' },
  Rays: { ...own, hover: 'mono', motion: 'rays', color: '#F5B83D' },
  Stardust: { ...own, hover: 'mono', motion: 'stardust', color: '#B9A6F5' },
  Slices: { ...own, motion: 'breathe', breathe: true, shape: 'slices', color: '#F26A4B' },
  // these two shuffle by themselves, and only the cursor lights them up
  Cipher: { ...LOOKS.night.fog, rain: false },
  // the alphabet, shuffling
  Letters: { ...LOOKS.late.fog, chars: 'abcdefghijklmnopqrstuvwxyz', rain: false },
  Storm: LOOKS.day.storm,
  Snow: LOOKS.night.snow,
  Threads: { ...LOOKS.dusk.wind, motion: 'geometric', color: '#f26eae' },
  Brush: LOOKS.day.wind,
  // the brush on tiles, with a stroke that goes through pinks and reds
  Love: { render: 'tiles', motion: 'brush', hover: 'rainbow', color: '#b3707f', hues: '#eba6b4,#d4647f,#9e2b42,#cb3a50' },
  // paper in the colors of the homepage, over quiet tiles
  Confetti: { render: 'tiles', motion: 'confetti', hover: 'rainbow', color: '#F2B26B', hues: '#F26A4B,#F5C04B,#7FA8F5,#F08AA8,#93B573,#B9A6F5', rest: 0.2 },
  // numbers that light up here and there. They never fall, that's the rain
  Code: { ...LOOKS.late.rain, motion: 'brush', rain: false, shape: 'twinkle', chars: '01', rest: 0.42 },
  Sunset: LOOKS.dusk.clear,
  Night: LOOKS.night.clear,
  Cloud: { ...LOOKS.dawn.cloud, render: 'glyphs', chars: '·:°oO', color: '#e5a05a' },
}
/** On the page these keep the color the canvas already has. Their own is for a drop cap, which has none before. */
export const borrows = new Set(['Puddle', 'Foil', 'Aurora', 'Glisten', 'Sheen', 'Stardust', 'Slices'])
export const fieldPatterns: Record<string, FieldProps> = Object.fromEntries(Object.entries(patterns).map(([name, look]) => [name, {
  rest: look.render === 'cipher' ? 0.34 : 0.48, // all but the breathing ones and the confetti play by themselves until somebody hovers
  rain: look.motion !== 'breathe' && look.motion !== 'confetti', breathe: look.motion === 'breathe',
  ...look, color: look.color ?? undefined, inline: true,
}]))
