import { operatorTones } from '@/components/arithmetic'
import { LOOKS } from '@/components/ambient'
import type { FieldProps } from '@/components/asciiField'
import { secretLook } from '@/components/secrets'

type Look = Omit<FieldProps, 'color'> & { color?: string | null }

// weather and light move by themselves, and the rest wait for the cursor
const own = { render: 'tiles', breathe: false, rain: true, rest: 0.18 } as const

const time = { ...own, motion: 'passing', color: '#478dad', rest: 0.055 } as const

const patterns: Record<string, Look> = {
  // before a word has said anything
  Silicon: { ...own, motion: 'silicon', color: '#8faac2', rest: 0, crisp: true },
  Circuit: { ...own, motion: 'circuit', color: '#14c69f', rest: .033, crisp: true },
  Quiet: { color: '#8f8c84', render: 'tiles', motion: 'breathe' },
  Glitch: { render: 'tiles', motion: 'breathe' },
  Originality: { ...own, motion: 'originality', color: '#bb4b82' },
  Explosion: { ...own, motion: 'explosion', color: '#ff2639', rest: 0, crisp: true },
  Displace: { render: 'tiles', motion: 'breathe', displace: true },
  Bugs: { ...LOOKS.late.rain, motion: 'brush', shape: 'twinkle', chars: '01!?', rest: 0.42 },
  Wheat: { ...own, motion: 'wheat', color: '#efb932', rest: 0 },
  Grass: { ...own, motion: 'grass', color: '#629e46', rest: 0 },
  Growth: { ...own, motion: 'growth', crisp: true, color: '#e4484a', rest: 0 },
  Fog: { ...own, motion: 'fog', color: '#478dad', rest: 0.055 },
  Sum: { ...LOOKS.dawn.clear, operator: '+', color: operatorTones['+'][0] },
  Difference: { ...LOOKS.dawn.clear, operator: '−', color: operatorTones['−'][0] },
  Product: { ...LOOKS.dawn.clear, operator: '×', color: operatorTones['×'][0] },
  Quotient: { ...LOOKS.dawn.clear, operator: '÷', color: operatorTones['÷'][0] },
  Balance: { ...LOOKS.dawn.clear, operator: '=', color: operatorTones['='][0] },
  Tiles: LOOKS.dawn.clear,
  // the characters the homepage rains in
  Rain: { ...LOOKS.dusk.rain, chars: '▓▒░', rest: 0.18 },
  // the rain in red
  Blood: { ...LOOKS.dusk.rain, chars: '▓▒░', rest: 0.18, color: '#d0213a' },
  Puddle: { ...secretLook('puddle'), color: '#6FD7E8' },
  Dewy: { ...own, motion: 'dewy', color: '#799e7d' },
  Juicy: { ...own, motion: 'juicy', color: '#b8a17e' },
  Feel: { ...own, motion: 'feel', color: '#ff7298', rest: .05 },
  Soul: { ...own, motion: 'soul', color: '#ffe09a', rest: .05 },
  Alloy: { ...own, motion: 'alloy', color: '#c7ced6', rest: .05 },
  Fluffy: { ...own, motion: 'fluffy', color: '#ffe3dc', rest: 0.055 },
  Create: { ...own, motion: 'createPrint', color: '#a47aff', rest: 0, crisp: true },
  Idea: { ...own, motion: 'idea', color: '#ffe8b5', rest: 0.055 },
  Infinity: { ...own, motion: 'infinity', color: '#ffe8b5', rest: 0.055 },
  Dream: { ...own, motion: 'dream', color: '#ffe8b5', rest: 0.055 },
  Dopamine: { ...own, motion: 'dopamine', color: '#ff64ae', rest: 0.055 },
  Warmth: { ...own, motion: 'warmth', color: '#ff0000', rest: 0.055 },
  Love: { ...own, motion: 'love', color: '#dc5c74', rest: 0.095 },
  Human: { ...own, motion: 'human', color: '#a694d6', rest: 0.1 },
  Foil: { ...secretLook('foil'), color: '#F2B26B' },
  Aurora: { ...secretLook('aurora'), color: '#64c9c0' },
  Glisten: { ...own, motion: 'glisten', color: '#7FA8F5' },
  Sheen: { ...own, motion: 'sheen', color: '#F08AA8' },
  Rays: { ...own, motion: 'rays', color: '#F5B83D' },
  GodRays: { ...own, motion: 'godRays', color: '#FFE4A6' },
  Time: time,
  TimeBack: time,
  Day: { ...own, motion: 'day', color: '#ce5624', rest: 0.055 },
  Moon: { ...own, motion: 'moon', color: '#478dad', rest: 0.055 },
  Feather: { ...own, motion: 'feather', color: '#ffe1bb', rest: 0.055 },
  Disco: { ...own, motion: 'disco', color: '#8195be', rest: 0.08 },
  Wishes: { ...own, motion: 'wishes', color: '#eeb6a2', rest: 0.16 },
  Space: { ...own, motion: 'space', color: '#938edb', rest: 0.14 },
  Stardust: { ...own, motion: 'stardust', color: '#B9A6F5' },
  Sound: { ...own, motion: 'sound', color: '#7CB9CE' },
  Music: { ...own, motion: 'music', color: '#A393D0' },
  Voice: { ...own, motion: 'voice', color: '#D596AC' },
  Beach: { ...own, motion: 'beach', color: '#47bccc', rest: 0.06 },
  Waves: { ...own, motion: 'waves', color: '#70BABD' },
  Air: { ...own, motion: 'air', color: '#78b8ca', rest: 0.045 },
  Updraft: { ...own, motion: 'updraft', color: '#ef9960', rest: 0.055 },
  Breath: { ...own, motion: 'breath', color: '#DCB391' },
  Slices: { ...own, motion: 'breathe', breathe: true, shape: 'slices', color: '#F26A4B' },
  Cipher: LOOKS.night.fog,
  // the alphabet, shuffling
  Letters: { ...LOOKS.late.fog, chars: 'abcdefghijklmnopqrstuvwxyz' },
  // two people texting
  Texts: { ...own, motion: 'texts', color: '#4a8df8', rest: 0.1 },
  // fine rows that pull apart under the cursor
  Mosaic: { ...own, motion: 'mosaic', color: '#697cff', rest: 0.1 },
  Writer: { ...own, motion: 'writer', color: '#41445c', rest: 0.048 },
  // one caret, taking its time
  Typing: { ...own, motion: 'typing', render: 'cipher', chars: 'abcdefghijklmnopqrstuvwxyz!?', color: '#6fae9c', rest: 0.06 },
  // browser windows going by
  Feed: { ...own, motion: 'feed', color: '#9a7bf2', rest: 0.1 },
  Doomscroll: { ...own, motion: 'doomscroll', color: '#e85caa', rest: 0.1 },
  // all of it at once, in every color
  Creativity: { ...own, motion: 'creativity', color: '#ffe8b5', rest: 0.055 },
  Imagination: { ...own, motion: 'imagination', color: '#ffe8b5', rest: 0.055 },
  Insanity: { ...own, motion: 'insanity', color: '#49cde0', spectrum: true, crisp: true, rest: 0 },
  Sanity: { ...own, motion: 'sanity', color: '#49cde0', spectrum: true, crisp: true, rest: 0 },
  Overload: { ...own, motion: 'overload', color: '#f26eae', spectrum: true, rest: 0.1 },
  Storm: LOOKS.day.storm,
  Snow: LOOKS.night.snow,
  // one color, and stronger near the cursor
  Threads: { ...own, rain: false, motion: 'strands', color: '#f26eae' },
  // the same threads for pink flowers, with a rainbow at the cursor
  Petals: { ...own, rain: false, motion: 'strands', color: '#e05a8a' },
  Brush: LOOKS.day.wind,
  Mirror: { ...own, motion: 'mirror', color: '#8CAFC6' },
  // silver glass that breaks under the cursor, and shines where it broke
  Broken: { ...own, motion: 'broken', color: '#8CAFC6' },
  // colored strobes from the ceiling
  Monster: { ...own, monster: true, color: '#ff263d' },
  Lamps: { render: 'tiles', motion: 'breathe', lamps: true, color: '#b183ed' },
  Club: { ...own, motion: 'club', color: '#b04cf0', rest: 0.1 },
  Matrix: { ...own, motion: 'matrix', color: '#38c37d', rest: 0.065 },
  LavaLamp: { ...own, motion: 'lavaLamp', color: '#e62a30', rest: 0.085 },
  Trippy: { ...own, motion: 'trippy', color: '#AA67E8', spectrum: true },
  Kaleidoscope: { ...own, motion: 'kaleidoscope', color: '#ffe8b5', rest: 0.055 },
  Dizzy: { ...own, motion: 'dizzy', color: '#9283D8' },
  Drunk: { ...own, motion: 'drunk', color: '#E46183' },
  Metal: { ...own, motion: 'metal', color: '#ACB6C0' },
  // paper in the colors of the homepage, over quiet tiles
  Confetti: { render: 'tiles', motion: 'confetti', color: '#F2B26B', hues: '#F26A4B,#F5C04B,#7FA8F5,#F08AA8,#93B573,#B9A6F5', rest: 0.2 },
  // numbers that light up here and there. They only fall when a word asks them to
  Pulse: { ...own, render: 'cipher', motion: 'pulse', color: '#537ff5', chars: '01', rest: 0.065 },
  Turing: { ...LOOKS.late.rain, motion: 'machine', chars: '01', crisp: true },
  Code: { ...LOOKS.late.rain, motion: 'brush', shape: 'twinkle', chars: '01', rest: 0.42 },
  Sunset: LOOKS.dusk.clear,
  Night: LOOKS.night.clear,
  Cumulus: { ...own, motion: 'cumulus', color: '#a39bc7', rest: .12, crisp: true },
  Cloud: { ...LOOKS.dawn.cloud, render: 'glyphs', chars: '·:°oO', color: '#e5a05a' },
}
// These stay in shades of one color. Silver is neutral, and the other metals reflect their own.
const plain = ['Silicon', 'Circuit', 'Cumulus', 'Rain', 'Snow', 'Metal', 'Threads']
// these are one calm color until the cursor lights them up in every color. A color named with or after them wins
const shiny = ['Puddle', 'Foil', 'Slices', 'Petals', 'Dizzy']
export const fieldPatterns: Record<string, FieldProps> = Object.fromEntries(Object.entries(patterns).map(([name, look]) => [name, {
  rest: look.render === 'cipher' ? 0.34 : 0.48,
  rain: look.motion !== 'breathe' && look.motion !== 'confetti', breathe: look.motion === 'breathe',
  // what the cursor lights up goes through a rainbow
  ...look, hover: plain.includes(name) ? 'mono' : 'rainbow', ...(shiny.includes(name) && { spectrum: 'lit' as const }), color: look.color ?? undefined, inline: true,
}]))
