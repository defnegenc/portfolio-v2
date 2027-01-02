'use client'

import { useRef, useState } from 'react'
import AsciiCanvas from '@/components/AsciiCanvas'
import type { FieldProps } from '@/components/asciiField'
import { rainIn, strong } from '@/components/color'
import EditableBio, { type CanvasState } from '../cli/EditableBio'
import '../cli/lab.css'
import About from './About'
import type { Mode } from './Canvas'
import Controls from './Controls'
import { exportPaper } from './export'
import { fieldPatterns } from './patterns'
import { once } from './story'
import { useGestures } from './gestures'
import { useKeyboard } from './keyboard'
import { useReplay } from './replay'
import { linkTo } from './share'
import { useSystemLight } from './system'
import css from './drop.module.css'

const none: CanvasState = { lit: [], opened: [], pace: 1, zoom: 1, apart: 1, x: 0, y: 0 }
const { inline, color: _, ...quiet } = fieldPatterns.Quiet
// before a word has said anything: barely darker than the paper, or lighter than the night
const blank = { light: '#d3cec2', dark: '#3b3934' }
const initial = { ...quiet, rest: 0.3 }
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet' && !['Silicon', 'Feel', 'Soul', 'Alloy', 'Create', 'Monster', 'Sum', 'Difference', 'Product', 'Quotient', 'Balance', 'Lamps', 'Imagination', 'Creativity', 'Originality', 'Explosion', 'Glitch', 'Displace'].includes(name) && name !== 'Petals').map(([, { inline, ...look }]) => ({ ...look, rest: Math.min(0.18, look.rest ?? 0.18) }))

// A first impression only. Never put a random cue in the document or its replay.
const openings = ['Dream', 'Moon', 'Beach', 'Waves', 'Sheen']
function opening() {
  // Both have a still pose at rest under reduced motion.
  const pool = matchMedia('(prefers-reduced-motion: reduce)').matches ? ['Dream', 'Moon'] : openings
  const { inline, ...look } = fieldPatterns[pool[Math.floor(Math.random() * pool.length)]]
  return look
}

/* A sheet of paper with the canvas all around it. What is written on the sheet changes the canvas. */
export default function Paper({ embedded, shared }: Mode) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>(() =>
    shared || embedded || location.hash || location.search ? initial : opening()
  )
  // the visitor's own theme, or the one it was sent in, until a word sets the lights
  const system = useSystemLight(), bare = shared ? shared.light ?? true : system
  const [text, setText] = useState(shared?.text ?? '')
  const sheet = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null), now = useRef<{ text: string; on: string[] }>(null)
  const { upTo, cue, page, again, sound } = useReplay(shared)
  const gestures = useGestures(page, text, !shared, state.glitch ?? state.opened.at(-1)?.key, !!state.glitch)
  useKeyboard(page)
  const light = state.light ?? bare, last = state.opened.at(-1), look = last?.look ?? base
  const color = state.color ?? (state.spectrum === 'mixed' ? '#697cff' : look.color), empty = color ? undefined : blank[light ? 'light' : 'dark']

  // The field restarts on a new word, but a resting hand sends no new move.
  // Keep live input outside the canvas so replay samples never replace it.
  const hand = useRef<{ x: number; y: number } | null>(null)
  const keepHover = ['silicon', 'wheat', 'grass', 'matrix', 'lavaLamp', 'trippy', 'dizzy', 'drunk', 'disco', 'kaleidoscope'].includes(look.motion ?? '')

  return <main ref={page} className={css.page} data-mode="paper" data-blackout={state.blackout || undefined} data-shared={shared && ''} data-theme={light ? 'light' : 'dark'}>
    <div ref={behind} className={css.behind}
      onPointerMove={e => { if (e.isPrimary && e.pointerType !== 'touch') hand.current = { x: e.clientX, y: e.clientY } }}
      onPointerLeave={() => { hand.current = null }}>
      {/* a canvas that keeps going starts over when its word is clicked again. One that plays once does so by itself */}
      {!state.blackout && <AsciiCanvas flickering={state.flickering} alive={state.alive} exposure={state.exposure} tremor={state.tremor} glitch={state.glitch} hand={keepHover ? hand : undefined} cover={look.motion === 'aurora' || look.motion === 'creativity' || look.motion === 'imagination' || look.motion === 'originality' || look.motion === 'explosion' || look.motion === 'insanity' || look.motion === 'day' || look.motion === 'kaleidoscope' || look.motion === 'warmth' || look.motion === 'passing' || look.motion === 'moon' || look.motion === 'human' || look.motion === 'mirror' || look.motion === 'disco' || look.motion === 'mosaic' || look.motion === 'texts' || look.motion === 'feed' || look.motion === 'doomscroll' || look.motion === 'broken' || look.motion === 'overload' || look.motion === 'typing' || look.motion === 'writer' || look.motion === 'rays' || look.motion === 'godRays' || look.motion === 'pulse' ? sheet : undefined} key={!last || look.displace ? 'quiet' : once(last.scene) ? undefined : state.take} {...look} rest={look.displace ? initial.rest : look.rest} hard={state.hard} zoom={state.zoom} apart={state.apart} color={color ?? empty} exact={look.motion === 'growth' && color !== fieldPatterns.Growth.color || look.motion === 'fluffy' || look.motion === 'dopamine' || look.motion === 'warmth' || !!state.color || !!empty}
        accent={look.hover === 'mono' ? strong(color!, light) : undefined} {...last?.scene === 'Rain' && rainIn(color!, light)} spectrum={state.spectrum || (state.color ? undefined : look.spectrum)} lightMode={light} pace={state.pace} reverse={!!state.reverse} fall={state.fall} invert={state.invert} take={state.take} max={last?.max} />}
    </div>
    {/* two steps to the edge of the window, and never over the top of it */}
    <div ref={sheet} className={css.sheetOfPaper} style={{ translate: `calc(max(0px, 50vw - 50% - 16px) * ${state.x / 2}) max(0px - var(--air), ${state.y * 60}px)` }}>
      <EditableBio start={shared?.text ?? ''} autoFocus={!embedded && !shared} reading={!!shared} taken={shared && shared.light !== undefined && !shared.stays} upTo={upTo} cue={cue} on={shared?.on}
        onWrite={(text, on) => {
          if (!text && now.current?.text) setBase(initial)
          now.current = { text, on }
          setText(text)
        }}
        controls={{ light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]) }} />
      <footer className={css.foot}>
        <Controls again={shared && again} sound={sound} link={() => linkTo({ ...now.current!, stays: true, strokes: gestures(now.current!.on) }, bare ? 'light' : 'dark')}
          saves={!shared && text.trim() ? { picture: () => exportPaper(sheet.current!, behind.current!.querySelector('canvas')) } : undefined} />
      </footer>
    </div>
    <About embedded={embedded} />
  </main>
}
