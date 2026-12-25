import { LOOKS } from '@/components/ambient'

export const patterns = {
  Tiles: LOOKS.dawn.clear,
  Rain: LOOKS.dusk.rain,
  Cipher: LOOKS.night.fog,
  Storm: LOOKS.day.storm,
  Snow: LOOKS.dusk.snow,
  Threads: { ...LOOKS.dusk.wind, color: '#f26eae' },
  Brush: LOOKS.day.wind,
  Code: { ...LOOKS.late.rain, chars: '01' },
  Cloud: { ...LOOKS.dawn.cloud, render: 'glyphs', chars: '·:°oO', color: '#e5a05a' },
}
export type Pattern = keyof typeof patterns
export const animated = Object.keys(patterns) as Pattern[]
export const textures = ['Per paragraph', ...animated, 'Plain'] as const
export type Choice = typeof textures[number]

export const colors = {
  Auto: undefined, Blue: '#697cff', Rose: '#ff78ac', Plum: '#b889ff', Green: '#34ce95', Gold: '#f8b445', Ink: null,
}

// The picker sets the first letter. Rain keeps falling as the material changes.
export function sequence(choice: Choice, order: Pattern[]) {
  if (choice === 'Plain') return []
  if (choice === 'Per paragraph') return order
  if (choice === 'Rain') return ['Rain', 'Cipher', 'Tiles', 'Code'] as const
  return [choice, ...order.filter(p => p !== choice)]
}

export const fieldPatterns = Object.fromEntries(animated.map(name => {
  const look = patterns[name]
  return [name, {
    ...look, color: look.color ?? undefined, inline: true, rest: look.render === 'cipher' ? 0.34 : 0.48,
    rain: look.motion === 'trickle', breathe: look.motion === 'breathe',
  }]
}))
