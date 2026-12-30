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
// Exact compounds only. In particular, “time travels” is not a rewind command.
for (const phrase of ['going back in time', 'go back in time', 'time travel']) effects.set(phrase, { scene: 'TimeBack' })
effects.set('time machine', { scene: 'Time' })
// Keep the other forms of this phrase on their existing scene.
effects.set('fall in love', effects.get('love')!)
// Only the standalone word turns the house to daylight.
effects.set('day', { scene: 'Day', light: true })
for (const word of ['bug', 'bugs', 'computer bugs']) effects.set(word, { scene: 'Bugs' })
// Keep lost on Cipher and geometric on Threads.
for (const word of ['infinity', 'infinite', 'tunnel', 'frames', 'rectangles']) effects.set(word, { scene: 'Infinity' })
for (const word of ['originality', 'original', 'uniqueness', 'unique', 'uniquely', 'individuality', 'individual', 'special'])
  effects.set(word, { scene: 'Originality' })
effects.set('glitches', { scene: 'Glitch' })
effects.set('fog', { scene: 'Fog' })
for (const word of ['displace', 'displacement', 'float', 'floating']) effects.set(word, { scene: 'Displace' })
effects.set('midnight', { scene: 'Moon' })
for (const [format, words] of Object.entries(shapes)) add(words, { scene: 'format', format })
for (const [format, words] of Object.entries(layouts)) add(words, { scene: 'format', format })
// The red lights at BASEMENT NYC last for the duration of the boost.
add('basement|basement nyc', { scene: 'format', format: 'hard', ink: '#ff141c' })
// A traffic light wears its own color.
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

for (const [name, color] of Object.entries(palette)) effects.set(name, { scene: 'color', color })

export default pack(effects)
