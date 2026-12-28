import { associations, clears, colorNames, hours, layouts, lights, replies, resets, shapes, type Canvas } from './associations'
import cssColors from './css-colors.json'
import { fieldPatterns } from './patterns'

/** What a word does: put a canvas behind the letter (in its own color or characters), color it, shape it, or turn the page dark. */
export type Effect = { scene: Canvas | 'color' | 'format' | 'lights'; /** turns the page's lights on or off, on its own or along with a canvas */ light?: boolean; ink?: string; chars?: string; color?: string; format?: string
  /** 2.5 in 2.5x bigger */
  times?: number }

/** Fire and blood have a color of their own, and water, foil, slices and pink flowers have one with a rainbow at the cursor, which wins over one named earlier. In blue fire it doesn't. */
export const ownColor = (parts: { word: string; scene?: string; ink?: string; chars?: string; color?: string }[], i: number) =>
  (!!parts[i].ink || !!fieldPatterns[parts[i].scene!]?.spectrum) && !parts[i].chars && !(parts[i - 2]?.color && /^\s+$/.test(parts[i - 1].word))

const effects = new Map<string, Effect>()
function add(words: string, effect: Effect) {
  for (const word of words.split('|')) for (const form of [word, word + 's']) if (form === word || !effects.has(form)) effects.set(form, effect)
}
for (const [scene, ink, words] of associations) add(words, { scene, ...(ink && { ink }) })
for (const [format, words] of Object.entries(shapes)) add(words, { scene: 'format', format })
for (const [format, words] of Object.entries(layouts)) add(words, { scene: 'format', format })
// a traffic light wears its own color, and the other words about speed are gray
add('red light', { scene: 'format', format: 'stop', ink: '#e03a3a' })
add('green light', { scene: 'format', format: 'go', ink: '#3fae49' })
add(resets, { scene: 'format', format: 'reset' })
add(clears, { scene: 'format', format: 'clear' })
for (const [name, words] of Object.entries(lights)) add(words, { scene: 'lights', light: name === 'light' })
for (const [name, words] of Object.entries(hours)) for (const word of words.split('|')) for (const form of [word, word + 's']) effects.set(form, { ...effects.get(form)!, light: name === 'light' })
for (const [chars, ink, words] of replies) for (const word of words.split('|')) effects.set(word, { scene: 'Code', chars, ink })

const palette: Record<string, string> = { ...cssColors, ...colorNames }
// CSS runs these names together. In a sentence the whole name wins over either half.
for (const name of [
  'alice blue', 'antique white', 'blanched almond', 'blue violet', 'cadet blue', 'dim gray', 'dim grey',
  'dodger blue', 'floral white', 'ghost white', 'green yellow', 'indian red', 'lavender blush', 'lawn green',
  'lemon chiffon', 'mint cream', 'misty rose', 'navajo white', 'old lace', 'olive drab', 'orange red',
  'papaya whip', 'peach puff', 'rebecca purple', 'rosy brown', 'saddle brown', 'sandy brown',
  'slate gray', 'slate grey', 'white smoke', 'yellow green',
]) {
  const css = name.replaceAll(' ', '') as keyof typeof cssColors
  palette[name] ??= cssColors[css]
}
// A word that already means a canvas, like snow, stays one
for (const name of Object.keys(palette)) if (effects.has(name)) delete palette[name]

// light, dark and the rest work in front of every color
const shifts: Record<string, [saturation: number, lightness: number]> = {
  light: [1, 0.45], pale: [0.75, 0.6], pastel: [0.85, 0.5], soft: [0.75, 0.35], dark: [1, -0.4], deep: [1.15, -0.28], bright: [1.4, 0.08], neon: [2, 0.05], dusty: [0.45, 0.05],
}
function shift(hex: string, [saturation, lightness]: [number, number]) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255)
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  const s = Math.min(1, (d ? d / (1 - Math.abs(2 * l - 1)) : 0) * saturation)
  const to = lightness > 0 ? l + (1 - l) * lightness : l * (1 + lightness), a = s * Math.min(to, 1 - to)
  return '#' + [0, 8, 4].map(n => {
    const k = (n + h * 2) % 12
    return Math.round(255 * (to - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)))).toString(16).padStart(2, '0')
  }).join('')
}

// Numbers and punctuation are written across the canvas, over and over. Dots and commas stay out of it.
const marks: Record<string, string> = {
  '!': '#f26a4b', '?': '#b38cf5', '&': '#f26eae', '$': '#3fae49', '€': '#3fae49', '£': '#3fae49', '₺': '#3fae49', '@': '#697cff', '♥': '#ff4f8b', '♡': '#ff4f8b', '★': '#f8b445', '☆': '#f8b445', '☀': '#f8b445',
}
// 2.5x bigger, 5 times faster, enlarge 2x, enlarge by 2x. 2.5x with nothing after it is bigger too
const scaled = [...effects].filter(([, { format }]) => ['bigger', 'smaller', 'fast', 'slow', 'tighter', 'sparser'].includes(format!)).map(([word]) => word).sort((a, b) => b.length - a.length).join('|')
const many = '(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+) ?(?:x|×|times)'
const amount = new RegExp(`^(?:(${many} (${scaled}))|(${scaled}) (?:it |by |it by )?${many}|(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)[x×])$`)
const amounts = `${many.replace('(', '(?:')} (?:${scaled})|(?:${scaled}) (?:it |by |it by )?${many.replace('(', '(?:')}|(?:\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)[x×]`
// congrats x2, yay 3x, hooray 5 times: the confetti pops that often
const cheers = [...effects].filter(([, { scene }]) => scene === 'Confetti').map(([word]) => word).sort((a, b) => b.length - a.length).join('|')
const goes = `(?:${cheers}) ?(?:[x×] ?\\d+|\\d+ ?(?:[x×]|times))`
const cheering = new RegExp(`^(${cheers}) ?(?:[x×] ?)?(\\d+) ?(?:[x×]|times)?$`)
function effectOf(word: string): Effect {
  const name = word.toLowerCase()
  const known = effects.get(name)
  if (known) return known
  const cheer = name.match(cheering)
  if (cheer) return { ...effects.get(cheer[1])!, times: Math.min(10, Math.max(1, Number(cheer[2]))) }
  const much = name.match(amount)
  if (much) return { ...effects.get(much[3] ?? much[4] ?? 'bigger')!, times: Math.min(1000, Math.max(0.01, Number((much[2] ?? much[5] ?? much[6]).replaceAll(',', '')))) }
  const [first, ...rest] = name.split(/[ -]/)
  const base = palette[name] ?? palette[name.replaceAll(' ', '')]
  if (base) return { scene: 'color', color: base }
  if (rest.length && shifts[first]) return { scene: 'color', color: shift(palette[rest.join(' ')], shifts[first]) }
  if (/^#[\da-f]{3,6}$/.test(name)) return { scene: 'color', color: name.length === 4 ? '#' + [...name.slice(1)].map(c => c + c).join('') : name }
  const chars = name.slice(0, 12)
  return { scene: 'Code', chars, ink: marks[chars[0]] }
}

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
// the longest first, so a whole phrase wins over the words inside it
const any = (words: Iterable<string>) => [...words].sort((a, b) => b.length - a.length).map(escape).join('|')
const colorWords = any(Object.keys(palette))
const keywords = new RegExp(
  `((?<![\\p{L}\\p{N}_])(?:${goes}|${amounts}|(?:${any(Object.keys(shifts))})[ -](?:${colorWords})|${any([...effects.keys(), ...Object.keys(palette)])})(?![\\p{L}\\p{N}_])` +
  '|#(?:[\\da-f]{6}|[\\da-f]{3})(?![\\p{L}\\p{N}])' +
  // every mark but dots and commas. An apostrophe or a hyphen after a letter is part of the word, and emoji stay themselves
  "|(?:(?![.,…]|.\\uFE0F|[\\u{10000}-\\u{10FFFF}]|(?<=[\\p{L}\\p{N}])['’-])[\\p{P}\\p{S}]|" +
  '(?<![\\p{L}])\\d+(?:[.,:]\\d+)*(?![\\d.,:]* ?[x×](?![\\p{L}])))+)', 'giu')

// Gold and honey are canvases on their own, but colors in "gold shimmer" or "rain in honey".
function colorsPicture(parts: string[], i: number) {
  const picture = (word?: string) => {
    if (!word) return false
    const scene = effects.get(word.toLowerCase())?.scene
    return scene && scene !== 'Metal' && scene in fieldPatterns
  }
  return (/^\s+$/.test(parts[i + 1]) && picture(parts[i + 2])) ||
    (/^\s+in\s+$/i.test(parts[i - 1]) && picture(parts[i - 2]))
}

export function parseStory(paragraphs: string[], arranging = false) {
  return paragraphs.map(text => {
    const counts = new Map<string, number>()
    return text.split(keywords).map((word, i, parts) => {
      if (i % 2 === 0) return { word, occurrence: 0 }
      let effect = effectOf(word)
      if (word.toLowerCase() === 'honey' && !colorsPicture(parts, i)) effect = { scene: 'Juicy' }
      if (effect.scene === 'Metal' && effect.ink && colorsPicture(parts, i)) effect = { scene: 'color', color: effect.ink }
      if (!arranging && effect.format! in layouts) return { word, occurrence: 0 }
      const id = effect.color ?? effect.format ?? effect.scene
      const occurrence = counts.get(id) ?? 0
      counts.set(id, occurrence + 1)
      return { word, ...effect, occurrence }
    }) as ({ word: string; occurrence: number } & Partial<Effect>)[]
  })
}
