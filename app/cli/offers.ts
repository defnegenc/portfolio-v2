import { GREEN, type Sky } from '@/components/ambient'

/* The two words in the about text that offer something. Clicking one does what
   it says, then it changes to the next one that would do something new. Every one of
   these moves by itself, so a click always shows something. Only the weather is here:
   the canvases words can open are for word2visual. */
export const weather: { word: string; sky: Sky }[] = [
  { word: 'sunny', sky: 'clear' }, { word: 'rain', sky: 'rain' }, { word: 'snow', sky: 'snow' },
  { word: 'stormy', sky: 'storm' }, { word: 'foggy', sky: 'fog' },
]
export const colors = [
  { word: 'mint', hex: '#8CC7B0' }, { word: 'pink', hex: '#FF79B0' },
  { word: 'blue', hex: '#7FA8F5' }, { word: 'gold', hex: '#FCCD5C' },
  { word: 'sage', hex: GREEN }, { word: 'plum', hex: '#CB99FF' },
]
