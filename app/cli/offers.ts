import { GREEN, type Sky } from '@/components/ambient'
import type { FieldProps } from '@/components/asciiField'
import { similarHue } from '@/components/color'
import { fieldPatterns } from '../word2visual/patterns'

/* The two words in the about text that offer something. Clicking one does what
   it says, then it changes to the next one that would do something new. Every one of
   these moves by itself, so a click always shows something. */
type Make = { word: string; /** changes the weather */ sky?: Sky; /** or opens a canvas from word2visual, in the color that is there */ scene?: string }
export const makes: Make[] = [
  { word: 'sunny', sky: 'clear' }, { word: 'sparkle', scene: 'Glisten' }, { word: 'rain', sky: 'rain' },
  { word: 'ripple', scene: 'Puddle' }, { word: 'snow', sky: 'snow' }, { word: 'festive', scene: 'Confetti' },
  { word: 'stormy', sky: 'storm' }, { word: 'shimmer', scene: 'Sheen' }, { word: 'foggy', sky: 'fog' },
  { word: 'starry', scene: 'Stardust' },
]
export function sceneLook(scene: string): FieldProps {
  const { inline, color, ...look } = fieldPatterns[scene]
  return { ...look, rest: 0.18 }
}
export const colors = [
  { word: 'mint', hex: '#8CC7B0' }, { word: 'pink', hex: '#FF79B0' },
  { word: 'blue', hex: '#7FA8F5' }, { word: 'gold', hex: '#FCCD5C' },
  { word: 'sage', hex: GREEN }, { word: 'plum', hex: '#CB99FF' },
]

/** While the text is being written, only the spots that had them offer them. The same word anywhere else is the writer's own. */
export function offerAt(before: string, word: string): { sky?: Sky; scene?: string; next: string } | undefined {
  const is = (option: { word: string }) => option.word === word.toLowerCase()
  if (/Try to go to [^,]+, make it $/.test(before)) {
    const at = makes.findIndex(is)
    if (at >= 0) return { ...makes[at], next: makes[(at + 1) % makes.length].word }
  }
  if (before.endsWith('turn the pixels ')) {
    const at = colors.findIndex(is)
    const next = [...colors.slice(at + 1), ...colors.slice(0, at)].find(option => !similarHue(option.hex, colors[at]?.hex ?? option.hex))
    if (next) return { next: next.word }
  }
}
