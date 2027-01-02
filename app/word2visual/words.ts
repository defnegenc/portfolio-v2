import type { Canvas } from './associations'
import { unpack } from '@/components/wordHash'
import dictionary from './dictionary.packed'
import { fieldPatterns } from './patterns'

/** What a word does: put a canvas behind the letter (in its own color or characters), color it, shape it, or turn the page dark. */
export type Effect = { scene: Canvas | 'color' | 'format' | 'lights'; /** turns the page's lights on or off, on its own or along with a canvas */ light?: boolean; ink?: string; chars?: string; color?: string; format?: string
  /** 2.5 in 2.5x bigger */
  times?: number
  symbolScale?: number
  /** timemaxxing: the canvas of time, exaggerated */
  max?: boolean
  /** timemax, on its way to timemaxxing */
  part?: boolean
  /** how much of a maxxing word is the word itself, 4 in timemaxxing */
  stem?: number
  /** A direction bound to this cue, independent of the page's playback toggle. */
  backwards?: boolean }

/** Fire and blood have a color of their own, and water, foil, slices and pink flowers have one with a rainbow at the cursor, which wins over one named earlier. In blue fire it doesn't. */
export const ownColor = (parts: { word: string; scene?: string; ink?: string; chars?: string; color?: string }[], i: number) =>
  (!!parts[i].ink || !!fieldPatterns[parts[i].scene!]?.spectrum) && !parts[i].chars && !(parts[i - 2]?.color && /^\s+$/.test(parts[i - 1].word))

// Bind only adjacent modifiers on this line, after the dictionary has claimed
// whole phrases (hot pink, light blue, etc.). Cold alone still plays Snow.
type Part = { word: string } & Partial<Effect>
export function tintable(part: Part) {
  const look = fieldPatterns[part.scene!]
  return !!look && !part.chars && !look.lamps && !look.displace &&
    look.spectrum !== true && !['Originality', 'Glitch', 'Code', 'Bugs'].includes(part.scene!)
}
export function cueTint(parts: Part[], i: number) {
  if (!tintable(parts[i])) return
  const gap = parts[i - 1]?.word ?? ''
  const previous = parts[i - 2]
  if (/^[ \t]+$/.test(gap)) {
    if (previous?.format==='raise' || previous?.format==='lower' || previous?.format==='tremor' || previous?.format==='alive' || previous?.format==='flickering')
      return cueTint([...parts.slice(0,i-2),parts[i]],i-2)
    if (previous?.color) return previous.color
    if (previous?.word.toLowerCase() === 'cold') {
      const named = /^[ \t]+$/.test(parts[i - 3]?.word) && parts[i - 4]?.color
      return named || '#697cff'
    }
  }
  if (/(?:^|[ \t])warm[ \t]+$/i.test(gap))
    return (/^[ \t]+warm[ \t]+$/i.test(gap) && previous?.color) || '#ffa500'
}

/** Which canvas a falling word is about: the one right after it, as in falling pink stars, or else the last one before it. */
export function fallsWith(parts: { word: string; scene?: string }[], i: number) {
  const canvas = (part: { word: string; scene?: string }) => part.scene! in fieldPatterns && !/^[^\p{L}\p{N}]+$/u.test(part.word)
  let at = i + 1
  while (parts[at] && !canvas(parts[at]) && (parts[at].scene === 'color' || parts[at].scene === 'format' || /^\s*((the|these|those|all|my|your)\s+)?$/i.test(parts[at].word))) at++
  return parts[at] && canvas(parts[at]) ? at : parts.findLastIndex((part, k) => k < i && canvas(part))
}

// the words themselves stay out of the page
const known = unpack(dictionary)
/** The words that move the page around. */
export const moves: Record<string, true> = { up: true, down: true, left: true, right: true }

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
const number = '(\\d[\\d,]*(?:\\.\\d+)?|\\.\\d+)', many = number + ' ?(?:x|×|times)', end = '(?![\\p{L}\\p{N}_])'
const sticky = (pattern: string) => new RegExp(pattern, 'iuy')
const starts = sticky('(?<![\\p{L}\\p{N}_])'), ends = sticky(end)
// 2.5x bigger, 5 times faster, enlarge 2x, enlarge by 2x. 2.5x with nothing after it is bigger too
const before = sticky(many + ' '), after = sticky(` (?:it |by |it by )?${many}${end}`), alone = sticky(`${number}[x×]${end}`)
// congrats x2, yay 3x, hooray 5 times: the confetti pops that often
const goes = sticky(` ?(?:[x×] ?(\\d+)|(\\d+) ?(?:[x×]|times))${end}`)
const shifted = sticky(`(${Object.keys(shifts).join('|')})[ -]`)
const hex = sticky('#(?:[\\da-f]{6}|[\\da-f]{3})(?![\\p{L}\\p{N}])')
// every mark but dots and commas. An apostrophe or a hyphen after a letter is part of the word, and emoji stay themselves
const mark = sticky("(?:(?![.,…]|.\\uFE0F|[\\u{10000}-\\u{10FFFF}]|(?<=[\\p{L}\\p{N}])['’-])[\\p{P}\\p{S}]|" +
  '(?<![\\p{L}])\\d+(?:[.,:]\\d+)*(?![\\d.,:]* ?[x×](?![\\p{L}])))+')

// timemaxxing, doom scrollmaxxing. Only a whole suffix counts, so timemaxxings is not a word
const suffix = sticky(`maxxing${end}`), partial = sticky(`m(?:a(?:x(?:x(?:in?)?)?)?)?${end}`)

const scales = ({ format = '' }: Effect) => ['bigger', 'smaller', 'fast', 'slow', 'tighter', 'sparser', 'reverse', 'invert'].includes(format)
function by(effect: Effect, count: string): Effect {
  const times = Number(count.replaceAll(',', ''))
  // Only whole turns count. A pair cancels out, even for counts above the zoom limit.
  if (effect.format === 'reverse' || effect.format === 'invert') return { ...effect, times: Number.isSafeInteger(times) ? times : 1 }
  return { ...effect, times: Math.min(1000, Math.max(0.01, times)) }
}
const bigger: Effect = { scene: 'format', format: 'bigger' }

type Found = { end: number; effect: Effect }
/** The word that starts at this place, if the canvas knows one. A whole phrase wins over the words inside it.
 *  Half of maxxing only counts where the caret is, while it is still being written. */
function wordAt(text: string, at: number, caret?: number): Found | undefined {
  const next = (pattern: RegExp, from = at) => { pattern.lastIndex = from; return pattern.exec(text) }
  const whole = (from: number, fits: (effect: Effect) => unknown = () => true) => known.startingAt(text, from).find(({ end, value }) => fits(value) && next(ends, end))
  if (next(starts)) {
    const here = known.startingAt(text, at)
    for (const { end, value } of here) {
      const max = !!next(suffix, end)
      if (!max && !(next(partial, end) && partial.lastIndex === caret)) continue
      // only a canvas can be exaggerated, not a color or a size
      const honey = text.slice(at, end).toLowerCase() === 'honey', scene = honey ? { scene: 'Juicy' as const } : value
      if (!(scene.scene in fieldPatterns)) continue
      const from = max ? suffix.lastIndex : caret!, much = max && scene.scene === 'Confetti' && next(goes, from)
      return { end: much ? goes.lastIndex : from, effect: { ...scene, ...(max ? { max } : { part: true }), stem: end - at, ...(much && { times: Math.min(10, Math.max(1, Number(much[1] ?? much[2]))) }) } }
    }
    for (const { end, value } of here) {
      const much = value.scene === 'Confetti' && next(goes, end)
      if (much) return { end: goes.lastIndex, effect: { ...value, times: Math.min(10, Math.max(1, Number(much[1] ?? much[2]))) } }
    }
    const first = next(before), scaled = first && whole(before.lastIndex, scales)
    if (scaled) return { end: scaled.end, effect: by(scaled.value, first[1]) }
    for (const { end, value } of here) {
      const much = scales(value) && next(after, end)
      if (much) return { end: after.lastIndex, effect: by(value, much[1]) }
    }
    const much = next(alone)
    if (much) return { end: alone.lastIndex, effect: by(bigger, much[1]) }
    const shade = next(shifted), color = shade && whole(shifted.lastIndex, effect => effect.color)
    if (color) {
      // light blue and dark chocolate are colors of their own, also when CSS runs the name together
      const name = text.slice(at, color.end), css = known.get(name.replaceAll(' ', ''))
      return { end: color.end, effect: known.get(name) ?? (css?.color ? css : { scene: 'color', color: shift(color.value.color!, shifts[shade[1].toLowerCase()]) }) }
    }
    const word = here.find(({ end }) => next(ends, end))
    if (word) return { end: word.end, effect: word.value }
  }
  const sign = next(hex) ?? next(mark)
  return sign ? { end: at + sign[0].length, effect: signOf(sign[0].toLowerCase()) } : undefined
}
function signOf(name: string): Effect {
  const word = known.get(name), much = name.match(new RegExp(`^${number}[x×]$`))
  if (word) return word
  if (much) return by(bigger, much[1])
  if (/^#[\da-f]{3,6}$/.test(name)) return { scene: 'color', color: name.length === 4 ? '#' + [...name.slice(1)].map(c => c + c).join('') : name }
  const chars = name.slice(0, 12)
  return { scene: 'Code', chars, ink: marks[chars[0]] }
}

// Only name motions with a signed clock or velocity. In particular a word
// sharing Rain's drawing (like "lonely") is not necessarily a direction cue.
const travel: Partial<Record<Canvas, RegExp>> = {
  Rain: /^(?:rain|rains|raining|rainfall|raindrops?|drizzle|downpour|waterfalls?|trickle|showers?)$/i,
  Snow: /^(?:snow|snowing|snowfall|snowflakes?|blizzards?|flurries)$/i,
  Matrix: /^matrix$/i,
  Time: /^time(?: passing)?$/i,
  Infinity: /^(?:infinity|infinite|tunnel|frames|rectangles)$/i,
  Dream: /^dream(?:ed)?$/i,
  Feather: /^feathers?$/i,
  Stardust: /^stardust$/i,
  Air: /^(?:air|airflow|air flow)$/i,
  Updraft: /^(?:updraft|updraught|hot air|rising air)$/i,
  Trippy: /^trippy$/i,
  Dizzy: /^(?:dizzy|vertigo)$/i,
}
const falling = new Set(['Rain', 'Snow', 'Matrix', 'Dream'])
const prefix = sticky('(?:reverse|backwards?|in +reverse) +(?:the +)?')
const tail = sticky(` +(in +reverse|backwards?|reverse|up)${end}`)

function directed(text: string, at: number, caret: number | undefined, plain?: Found): Found | undefined {
  starts.lastIndex = at
  if (!starts.test(text)) return plain
  const accepts = (cue: Found | undefined, from: number) => {
    if (!cue || cue.effect.part) return false
    const name = text.slice(from, cue.end).replace(/maxxing$/i, '')
    return travel[cue.effect.scene as Canvas]?.test(name)
  }
  prefix.lastIndex = at
  if (prefix.test(text) && (!plain || plain.effect.format === 'reverse' && !plain.effect.times)) {
    const from = prefix.lastIndex, cue = wordAt(text, from, caret)
    if (cue && accepts(cue, from))
      return { end: cue.end, effect: { ...cue.effect, backwards: true, stem: undefined } }
  }
  if (!plain || !accepts(plain, at)) return plain
  tail.lastIndex = plain.end
  const suffix = tail.exec(text)
  if (!suffix || (suffix[1].toLowerCase() === 'up' && !falling.has(plain.effect.scene))) return plain
  const to = tail.lastIndex
  // "rain reverse time" belongs to Time. Leave numeric reverse counts alone.
  if (/^reverse$/i.test(suffix[1])) {
    after.lastIndex = to
    if (after.test(text)) return plain
    prefix.lastIndex = to - suffix[1].length
    if (prefix.test(text)) {
      const from = prefix.lastIndex
      if (accepts(wordAt(text, from, caret), from)) return plain
    }
  }
  // Retain the active key as a suffix is written or removed. The particles
  // already in flight change velocity without rebuilding the field.
  return { end: to, effect: { ...plain.effect, backwards: true, stem: plain.effect.stem ?? plain.end - at } }
}

// Word2Visual only. Leave single signs, numeric controls and the story reader alone.
const operators: Record<string, Canvas> = {
  sum: 'Sum', add: 'Sum', addition: 'Sum', plus: 'Sum',
  sub: 'Difference', subtract: 'Difference', subtraction: 'Difference', minus: 'Difference',
  multiply: 'Product', multiplication: 'Product', times: 'Product',
  divide: 'Quotient', division: 'Quotient',
  equals: 'Balance', equal: 'Balance', equality: 'Balance',
}
const hot = sticky(`hot${end}`)
const gapAfterHot = sticky('[ \t]+')
const operation = new RegExp('^(?:' + Object.keys(operators).join('|') + ')' + end, 'iu')
function startsAt(text: string, at: number) {
  starts.lastIndex = at
  return starts.test(text)
}

/** The text in pieces: what is between the words, a word, what is between, and so on. */
function split(text: string, caret: number | undefined, paper: boolean) {
  const parts: string[] = [], effects: Effect[] = []
  let from = 0, at = 0
  while (at < text.length) {
    const plain = wordAt(text, at, caret)
    let found = paper ? directed(text, at, caret, plain) : plain
    if (paper && startsAt(text, at)) {
      // Whole phrases like hot pink and hot air win first. Leave hot plain
      // before an existing picture (hot metal, hot heart, hot lava).
      hot.lastIndex = at
      if (!found && hot.test(text)) {
        const to = hot.lastIndex
        gapAfterHot.lastIndex = to
        const following = gapAfterHot.test(text) && wordAt(text, gapAfterHot.lastIndex, caret)
        if (!following || !(following.effect.scene in fieldPatterns))
          found = { end: to, effect: known.get('love')! }
      }
      const match = operation.exec(text.slice(at))
      if (match && (!plain || plain.end <= at + match[0].length)) {
        const name = match[0].toLowerCase()
        if (name !== 'times' || /^[“"‘'(]*times[”"’'),.:;!?]*$/i.test(text.trim()))
          found = { end: at + name.length, effect: { scene: operators[name] } }
      }
    }
    // Keep the preceding food word's own effect (including chocolate as a color).
    if (found?.effect.scene === 'Silicon' && text.slice(at, found.end).toLowerCase() === 'chip'
      && /\b(?:potato|chocolate|tortilla|corn|banana|pita)[ \t-]+$/i.test(text.slice(0, at))) found = undefined
    // Private study. Avoid taking over ordinary phrases like "ocean current".
    if (found?.effect.scene === 'Circuit' && text.slice(at, found.end).toLowerCase() === 'current'
      && !/^current[.!?,]*$/i.test(text.trim())
      && !(effects.at(-1)?.color && /^[ \t]+$/.test(text.slice(from,at)))) found = undefined
    if (!found) { at += text.codePointAt(at)! > 0xffff ? 2 : 1; continue }
    parts.push(text.slice(from, at), text.slice(at, found.end))
    effects.push(found.effect)
    from = at = found.end
  }
  return { parts: [...parts, text.slice(from)], effects }
}

// Gold and honey are canvases on their own, but colors in "gold shimmer" or "rain in honey".
function colorsPicture(parts: string[], i: number) {
  const picture = (word?: string) => {
    if (!word) return false
    if (word.toLowerCase() === 'wheat') return true
    const scene = known.get(word.replace(/maxxing$/i, ''))?.scene
    return scene && scene !== 'Metal' && scene in fieldPatterns
  }
  return (/^\s+$/.test(parts[i + 1]) && picture(parts[i + 2])) ||
    (/^\s+in\s+$/i.test(parts[i - 1]) && picture(parts[i - 2]))
}

/** `caret` is where somebody is writing, counted from the start of the first paragraph. */
export function parseStory(paragraphs: string[], arranging = false, caret = -1) {
  let start = 0
  return paragraphs.map(text => {
    const counts = new Map<string, number>()
    const { parts, effects } = split(text, caret - start, arranging)
    start += text.length + 1
    return parts.map((word, i) => {
      if (i % 2 === 0) return { word, occurrence: 0 }
      let effect = effects[(i - 1) / 2]
      // Keep the existing CSS tint in "wheat plant" and "rain in wheat".
      if (word.toLowerCase() === 'wheat' && !colorsPicture(parts, i)) effect = { scene: 'Wheat' }
      if (word.toLowerCase() === 'honey' && !colorsPicture(parts, i)) effect = { scene: 'Juicy' }
      if (effect.scene === 'Metal' && effect.ink && !effect.max && colorsPicture(parts, i)) effect = { scene: 'color', color: effect.ink }
      if (!arranging && (effect.format! in moves || effect.format === 'dead')) return { word, occurrence: 0 }
      const id = effect.color ?? effect.format ?? effect.scene
      const occurrence = counts.get(id) ?? 0
      counts.set(id, occurrence + 1)
      return { word, ...effect, occurrence }
    }) as ({ word: string; occurrence: number } & Partial<Effect>)[]
  })
}
