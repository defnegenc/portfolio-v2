import { GREEN } from '@/components/ambient'
import { similarHue } from '@/components/color'

/* The two words in the about text that offer something. Clicking one does what
   it says, then it changes to the next one that would do something new. */
export const weather = [
  { word: 'sunny', sky: 'clear' }, { word: 'rain', sky: 'rain' }, { word: 'snow', sky: 'snow' },
  { word: 'windy', sky: 'wind' }, { word: 'foggy', sky: 'fog' },
] as const
export const colors = [
  { word: 'mint', hex: '#8CC7B0' }, { word: 'pink', hex: '#FF79B0' },
  { word: 'blue', hex: '#7FA8F5' }, { word: 'gold', hex: '#FCCD5C' },
  { word: 'sage', hex: GREEN }, { word: 'plum', hex: '#CB99FF' },
]

/** While the text is being written, only the spots that had them offer them. The same word anywhere else is the writer's own. */
export function offerAt(before: string, word: string) {
  const is = (option: { word: string }) => option.word === word.toLowerCase()
  if (before.endsWith('Try to make it ')) {
    const at = weather.findIndex(is)
    if (at >= 0) return { sky: weather[at].sky, next: weather[(at + 1) % weather.length].word }
  }
  if (before.endsWith('turn the pixels ')) {
    const at = colors.findIndex(is)
    const next = [...colors.slice(at + 1), ...colors.slice(0, at)].find(option => !similarHue(option.hex, colors[at]?.hex ?? option.hex))
    if (next) return { next: next.word }
  }
}
