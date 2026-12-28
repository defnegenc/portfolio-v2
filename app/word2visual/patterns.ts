import { LOOKS } from '@/components/ambient'
import type { FieldProps } from '@/components/asciiField'
import { secretLook } from '@/components/secretWords'

type Look = Omit<FieldProps, 'color'> & { color?: string | null }

// weather and light move by themselves, and the rest wait for the cursor
const own = { render: 'tiles', breathe: false, rain: true, rest: 0.18 } as const

const patterns: Record<string, Look> = {
  // before a word has said anything
  Quiet: { color: '#8f8c84', render: 'tiles', motion: 'breathe' },
  Tiles: LOOKS.dawn.clear,
  // the characters the homepage rains in
  Rain: { ...LOOKS.dusk.rain, chars: '▓▒░', rest: 0.18 },
  // the rain in red
  Blood: { ...LOOKS.dusk.rain, chars: '▓▒░', rest: 0.18, color: '#d0213a' },
  // one calm color, and every color in the ripples the cursor makes
  Puddle: { ...secretLook('puddle'), color: '#6FD7E8', spectrum: 'lit' },
  // the same: a rainbow only on the folds under the cursor
  Foil: { ...secretLook('foil'), color: '#F2B26B', spectrum: 'lit' },
  Aurora: { ...secretLook('aurora'), color: '#64c9c0' },
  Glisten: { ...own, motion: 'glisten', color: '#7FA8F5' },
  Sheen: { ...own, motion: 'sheen', color: '#F08AA8' },
  Rays: { ...own, motion: 'rays', color: '#F5B83D' },
  Stardust: { ...own, motion: 'stardust', color: '#B9A6F5' },
  Sound: { ...own, motion: 'sound', color: '#7CB9CE' },
  Music: { ...own, motion: 'music', color: '#A393D0' },
  Voice: { ...own, motion: 'voice', color: '#D596AC' },
  Waves: { ...own, motion: 'waves', color: '#70BABD' },
  Breath: { ...own, motion: 'breath', color: '#DCB391' },
  Slices: { ...own, motion: 'breathe', breathe: true, shape: 'slices', color: '#F26A4B' },
  Cipher: LOOKS.night.fog,
  // the alphabet, shuffling
  Letters: { ...LOOKS.late.fog, chars: 'abcdefghijklmnopqrstuvwxyz' },
  Storm: LOOKS.day.storm,
  Snow: LOOKS.night.snow,
  Threads: { ...own, rain: false, hover: 'mono', motion: 'strands', color: '#f26eae' },
  Brush: LOOKS.day.wind,
  Mirror: { ...own, motion: 'mirror', color: '#8CAFC6' },
  Metal: { ...own, motion: 'metal', color: '#ACB6C0' },
  Love: { ...own, motion: 'love', color: '#D26080' },
  // paper in the colors of the homepage, over quiet tiles
  Confetti: { render: 'tiles', motion: 'confetti', color: '#F2B26B', hues: '#F26A4B,#F5C04B,#7FA8F5,#F08AA8,#93B573,#B9A6F5', rest: 0.2 },
  // numbers that light up here and there. They never fall, that's the rain
  Code: { ...LOOKS.late.rain, motion: 'brush', shape: 'twinkle', chars: '01', rest: 0.42 },
  Sunset: LOOKS.dusk.clear,
  Night: LOOKS.night.clear,
  Cloud: { ...LOOKS.dawn.cloud, render: 'glyphs', chars: '·:°oO', color: '#e5a05a' },
}
// Keep silver neutral and let the other metals reflect their own color.
const plain = ['Rain', 'Snow', 'Metal']
// these are every color at once, whatever word opened them. Only a color named with or after them wins
const shiny = ['Slices', 'Threads']
export const fieldPatterns: Record<string, FieldProps> = Object.fromEntries(Object.entries(patterns).map(([name, look]) => [name, {
  rest: look.render === 'cipher' ? 0.34 : 0.48,
  rain: look.motion !== 'breathe' && look.motion !== 'confetti', breathe: look.motion === 'breathe',
  // what the cursor lights up goes through a rainbow
  ...look, hover: plain.includes(name) ? 'mono' : 'rainbow', ...(shiny.includes(name) && { spectrum: true }), color: look.color ?? undefined, inline: true,
}]))
