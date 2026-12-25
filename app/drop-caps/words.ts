import cssColors from './css-colors.json'
import { colors, patterns } from './patterns'

const palette: Record<string, string> = {
  ...cssColors,
  pink: colors.Rose, rose: colors.Rose, blue: colors.Blue, green: colors.Green, gold: colors.Gold,
  plum: colors.Plum, ink: '#17171a', mint: '#50dfae', lilac: '#be9cff', peach: '#ffac7e',
  ruby: '#e52656', lavender: '#ae98ff', emerald: '#31c776', amber: '#ffb000', lemon: '#ffeb40',
  mauve: '#c087c1', sky: '#68baff', sage: '#89b78a', scarlet: '#ff3a20', blush: '#ff9cae',
  periwinkle: '#9a9fff', burgundy: '#982449', rust: '#bb501b', mustard: '#d6a617', cream: '#faebbe',
}
const effects = new Map<string, string>()
function aliases(effect: string, words: string) {
  for (const word of words.split('|')) effects.set(word, effect)
}
for (const name of Object.keys(patterns)) effects.set(name.toLowerCase(), name)
aliases('leaves', 'leaf|leaves|vein|veins|foliage')
aliases('birds', 'bird|birds|flock|seagull|seagulls|gull|gulls')
aliases('city', 'an entire city|entire city|city|cities|skyline|buildings|skyscrapers')
aliases('pixels', 'pixel|pixels|shuffle')
aliases('site', 'my website')
aliases('Rain', 'rains|rainy|raining|rainfall|raindrops|drizzle|shower|showers|trickle|downpour')
aliases('Cloud', 'clouds|cloudy|overcast|mist|misty|haze|hazy')
aliases('Tiles', 'tile|square|squares|grid|blocks|clear|breathe|breathing|sunny')
aliases('Cipher', 'ciphers|scramble|scrambled|decrypt|symbols|fog|foggy')
aliases('Code', 'binary|digits|matrix|coding')
aliases('Storm', 'stormy|storms|thunder|lightning|thunderstorm|thunderstorms|bolt|bolts')
aliases('Threads', 'thread|web|geometric|lines|strings|wind|windy')
aliases('Brush', 'brushes|paint|painting|strokes|bristles')
aliases('Snow', 'snowy|snowing|snowfall|snowflake|snowflakes|blizzard|flurries')
const phrases = ['hot pink', 'sky blue', 'navy blue', 'forest green', 'sea green', 'golden yellow', 'royal blue',
  'deep pink', 'mint green', 'lime green', 'midnight blue', 'olive green', 'ice blue', 'rose gold',
  ...['red','blue','pink','cyan','gray','grey','orange','green','purple','yellow'].flatMap(c => ['light ' + c, 'dark ' + c])]
Object.assign(palette, {
  navyblue: palette.navy, goldenyellow: '#ffcf38', mintgreen: palette.mint, iceblue: '#9bdfff',
  rosegold: '#ec9595', lightpurple: '#bc94ff', darkpurple: '#632b98', lightred: '#ff7878',
  lightorange: '#ffb875', darkyellow: '#cda700',
})
// Prefer a whole phrase over matching its last word alone.
const names = [...effects.keys(), ...phrases, ...Object.keys(palette)].sort((a, b) => b.length - a.length)
const keywords = new RegExp('(?<![\\p{L}\\p{N}_])(' + names.join('|') + ')(?![\\p{L}\\p{N}_])', 'giu')

export function parseStory(paragraphs: string[]) {
  return paragraphs.map(text => {
    const counts = new Map<string, number>()
    return text.split(keywords).map((word, i) => {
      const name = word.toLowerCase()
      const scene = i % 2 ? effects.get(name) ?? 'color' : undefined
      const color = scene === 'color' ? palette[name.replaceAll(' ', '')] : undefined
      const id = color ?? scene
      const occurrence = id ? counts.get(id) ?? 0 : 0
      if (id) counts.set(id, occurrence + 1)
      return { word, scene, color, occurrence }
    })
  })
}
