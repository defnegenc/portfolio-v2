import { pack } from '@/components/wordHash'
import { associations, clears, colorNames, hours, layouts, lights, replies, resets, shapes } from './associations'
import cssColors from './css-colors.json'
import type { Effect } from './words'

/* Everything the canvas knows. This runs while the site is built, and the page only gets the numbers. */
const effects = new Map<string, Effect>()
function add(words: string, effect: Effect) {
  for (const word of words.split('|')) for (const form of [word, word + 's']) if (form === word || !effects.has(form)) effects.set(form, effect)
}
for (const [scene, ink, words] of associations) add(words, { scene, ...(ink && { ink }) })
effects.set('turing', { scene: 'Turing' })
for (const word of ['silicon', 'silicon chip', 'chip', 'microchip', 'processor', 'transistor']) effects.set(word, { scene: 'Silicon' })
for (const word of ['circuit', 'circuit current', 'current', 'motherboard', 'circuit board', 'wiring']) effects.set(word, { scene: 'Circuit' })
effects.set('voltage', effects.get('electricity')!)
// Exact compounds only. In particular, “time travels” is not a rewind command.
for (const phrase of ['going back in time', 'go back in time', 'time travel']) effects.set(phrase, { scene: 'TimeBack' })
for (const word of ['time machine', 'future']) effects.set(word, { scene: 'Time' })
for (const word of ['monster', 'monsters', 'virus', 'viruses']) effects.set(word, { scene: 'Monster', light: false })
// Keep the other forms of this phrase on their existing scene.
effects.set('fall in love', effects.get('love')!)
effects.set('flaming', effects.get('love')!)
effects.set('fever', effects.get('love')!)
for (const word of ['burn', 'burning', 'burned', 'burnt']) effects.set(word, effects.get('love')!)
// Keep longer phrases such as “outside world” on their existing scenes.
effects.set('day', { scene: 'Day', light: true })
effects.set('outside', effects.get('day')!)
for (const word of ['bug', 'bugs', 'computer bugs']) effects.set(word, { scene: 'Bugs' })
// Keep lost on Cipher and geometric on Threads.
for (const word of ['infinity', 'infinite', 'tunnel', 'frames', 'rectangles']) effects.set(word, { scene: 'Infinity' })
for (const word of ['originality', 'original', 'uniqueness', 'unique', 'uniquely', 'individuality', 'individual', 'special', 'me'])
  effects.set(word, { scene: 'Originality' })
for (const word of ['grass', 'field', 'meadow', 'meadows']) effects.set(word, { scene: 'Grass' })
// List inflections explicitly. The regular plural helper would invent forms like
// "branchs" and "peoniess", or activate unrelated words such as "plants".
for (const [ink, words] of [
  ['#4f9e3a', 'leaf|leafs|leaves|foliage|foliages|basil|basils|vine|vines|ivy|ivies|root|roots|jungle|jungles|forest|forests|tree|trees|branch|branches|seed|seeds|sprout|sprouts|grow|grows|growing|grew|weed|weeds|moss|mosses|fern|ferns|orchard|orchards|nature|natures|botanical|botanicals|spring|springs|springtime|springtimes'],
  ['#e05a8a', 'bouquet|bouquets|peony|peonies|cherry blossom|cherry blossoms|flower|flowers|bloom|blooms|blooming|bloomings|blossom|blossoms'],
  ['#d9702b', 'autumn|autumns|maple|maples'],
]) for (const word of words.split('|')) effects.set(word, { scene: 'Growth', ink })
for (const cue of ['feel', 'feeling', 'feelings', 'felt', 'touch', 'touched', 'touching']) effects.set(cue, { scene: 'Feel' })
for (const cue of ['soul', 'halo']) effects.set(cue, { scene: 'Soul' })
// Override Aurora only for the exact adjective, preserving the other sky words.
effects.set('magnetic', { scene: 'Alloy' })
effects.set('metal', effects.get('aluminium')!)
effects.set('create', { scene: 'Create' })
for (const word of ['genius', 'geniuses']) effects.set(word, { scene: 'Idea' })
for (const word of ['chaos', 'chaotic']) effects.set(word, { scene: 'Insanity' })
for (const word of ['plant', 'growth']) effects.set(word, { scene: 'Growth' })
effects.set('glitches', { scene: 'Glitch' })
effects.set('glitching', effects.get('glitch')!)
for (const word of ['displace', 'displacement', 'float', 'floating']) effects.set(word, { scene: 'Displace' })
effects.set('creativity', { scene: 'Creativity' })
effects.set('imagination', { scene: 'Imagination' })
effects.set('midnight', { scene: 'Moon' })
for (const [format, words] of Object.entries(shapes)) add(words, { scene: 'format', format })
for (const [format, words] of Object.entries(layouts)) add(words, { scene: 'format', format })
// The red lights at BASEMENT NYC last for the duration of the boost.
add('basement|basement nyc', { scene: 'format', format: 'hard', ink: '#ff141c' })
for (const word of ['techno', 'berghain', 'berlin']) effects.set(word, effects.get('basement nyc')!)
effects.set('techno club', effects.get('club')!)
// A traffic light wears its own color.
add('red light', { scene: 'format', format: 'stop', ink: '#e03a3a' })
add('green light', { scene: 'format', format: 'go', ink: '#3fae49' })
effects.set('dead', { scene: 'format', format: 'dead' })
add(resets, { scene: 'format', format: 'reset' })
add(clears, { scene: 'format', format: 'clear' })
for (const [name, words] of Object.entries(lights)) add(words, { scene: 'lights', light: name === 'light' })
effects.set('wash', effects.get('ocean')!)
effects.set('wet', effects.get('puddle')!)
effects.set('sipping', effects.get('puddle')!)
for (const word of ['loud', 'blaring']) effects.set(word, { scene: 'format', format: 'fast', symbolScale: 2 })
effects.set('flickering', { scene: 'format', format: 'flickering' })
for (const word of ['keystroke', 'keystrokes']) effects.set(word, effects.get('typing')!)
effects.set('alive', { scene: 'format', format: 'alive' })
for (const word of ['brighter', 'brighten']) effects.set(word, { scene: 'format', format: 'raise' })
for (const word of ['dim', 'dimmer']) effects.set(word, { scene: 'format', format: 'lower' })
// Override only these exact Sound words. Treat the compound as one impulse.
for (const word of ['shiver', 'tremor', 'shake', 'shaking', 'vibrate', 'vibration', 'vibrating', 'vibe', 'vibe shaking'])
  effects.set(word, { scene: 'format', format: 'tremor' })
for (const [name, words] of Object.entries(hours)) for (const word of words.split('|')) for (const form of [word, word + 's']) effects.set(form, { ...effects.get(form)!, light: name === 'light' })
effects.set('moonlit', effects.get('moonlight')!)
for (const phrase of ['night night', 'good night']) effects.set(phrase, effects.get('night')!)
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

for (const [name, color] of Object.entries(palette)) effects.set(name, { scene: 'color', color })

// Bare nouns select Lamps. Keep “turn on the lights” on the light theme.
// Keep the longer theme commands ahead of the new 'the lights' match.
for (const name of ['lights', 'the lights']) effects.set(name, { scene: 'Lamps' })
for (const end of ['off', 'out', 'on']) effects.set('the lights ' + end, effects.get('lights ' + end)!)

export default pack(effects)
