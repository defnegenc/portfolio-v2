import type { Motion } from './asciiField'

/* What maxxing does to each canvas, as in timemaxxing.

   camera   the simulation carries on untouched and is seen from closer up, so
            nothing starts over. `at` is the point that stays where it is, in
            fractions of the field. `lanes` looks closer at each margin beside
            the paper instead, for what only happens there.
   own      the simulation draws itself larger (`grow` on its pointer), for
            shapes that have to stay whole, clear of the paper or in place.
   cells    the tiles or characters themselves grow, where those are the picture.

   Four to five times is the aim. The lower ones clip, or turn into one flat
   color, any larger. `phone` is for a field with much less room. */
export type Maxxing = { how: 'camera' | 'own' | 'cells'; scale: number; phone?: number; speed?: number; at?: [x: number, y: number]; lanes?: true; /** what happens at random has to happen in the part that is seen */ window?: true }

const camera = (scale: number, rest: Omit<Maxxing, 'how' | 'scale'> = {}): Maxxing => ({ how: 'camera', scale, ...rest })
const own = (scale: number, rest: Omit<Maxxing, 'how' | 'scale'> = {}): Maxxing => ({ how: 'own', scale, ...rest })

export const MAXXING: Record<Motion | 'confetti', Maxxing> = {
  // light and specks, the same everywhere on the field
  silicon: camera(2), circuit: camera(2), feel: own(1.5), soul: own(1.5), alloy: own(1.5), creativity: camera(1.55, { at: [0.5, 0.24] }), imagination: camera(1.8, { at: [0.5, 0.21] }),
  glisten: own(4.5), wishes: camera(3), space: camera(2), stardust: own(4.5), feather: own(4.5), passing: own(4.5, { phone: 3 }),
  day: camera(1.4), moon: camera(1.4), air: own(4), updraft: own(3), trickle: camera(4.5, { at: [0.5, 0], speed: 0.7 }),
  wheat: camera(2), grass: camera(2), cumulus: camera(1.6), growth: camera(1.65, { at: [.5, .85] }), matrix: camera(4, { at: [0.5, 0] }), strands: camera(4), juicy: camera(4), foil: camera(4),
  // already broad, so four times would be one flat color
  fluffy: camera(2), dopamine: camera(2), dream: camera(2), machine: { how: 'cells', scale: 4, phone: 3 }, createPrint: camera(2), idea: camera(2), infinity: camera(2), fog: camera(2), warmth: camera(2), love: camera(2), lavaLamp: camera(2), breath: camera(2.5), waves: camera(3.2), beach: camera(2.4), trippy: camera(3), music: camera(2.5), voice: camera(2.2), metal: camera(1.9), drunk: camera(2.6),
  sound: camera(2.4), puddle: camera(3, { window: true, speed: 1.3 }), aurora: camera(2.2, { at: [0.5, 0.85] }),
  // these happen beside the paper
  broken: camera(2.4, { lanes: true }), human: camera(1.8, { lanes: true }),
  sheen: own(3), rays: own(1.8), godRays: own(1.8), disco: own(3), kaleidoscope: camera(3.5), dizzy: own(3), originality: own(1.7), explosion: own(1.7), mirror: own(1.7), dewy: own(4), club: own(1.8, { speed: 1.4 }),
  pulse: own(3), typing: own(1.8), writer: own(1.8), mosaic: own(4), insanity: own(3), sanity: own(3), overload: own(2, { speed: 1.3 }),
  texts: own(4), feed: own(4, { speed: 1.6 }),
  // more of it, faster. Size is not what makes it doom
  doomscroll: own(1.3, { speed: 3 }),
  lightning: own(4), confetti: own(4.5), brush: own(2.6),
  geometric: own(1),
  breathe: { how: 'cells', scale: 4.5, phone: 3.4 },
}
/** Numbers and letters drawn with the brush: the characters are the picture. */
export const LARGE_TYPE: Maxxing = { how: 'cells', scale: 4, phone: 3 }
/** The light is cut into strips, and those grow. */
export const LARGE_SLICES: Maxxing = camera(3)
