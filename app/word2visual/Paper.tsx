'use client'

import { useRef, useState } from 'react'
import AsciiCanvas from '@/components/AsciiCanvas'
import type { FieldProps } from '@/components/asciiField'
import { rainIn, strong } from '@/components/color'
import EditableBio, { type CanvasState } from '../cli/EditableBio'
import '../cli/lab.css'
import About from './About'
import Back from './Back'
import type { Mode } from './Canvas'
import Controls from './Controls'
import { exportPaper } from './export'
import { fieldPatterns } from './patterns'
import { once } from './story'
import { useGestures } from './gestures'
import { useReplay } from './replay'
import Send from './Send'
import { linkTo, type Shared } from './share'
import { useSystemLight } from './system'
import css from './drop.module.css'

const none: CanvasState = { lit: [], opened: [], pace: 1, zoom: 1, apart: 1, x: 0, y: 0 }
const { inline, color: _, ...quiet } = fieldPatterns.Quiet
// before a word has said anything: barely darker than the paper, or lighter than the night
const blank = { light: '#d3cec2', dark: '#3b3934' }
const initial = { ...quiet, rest: 0.3 }
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet' && name !== 'Petals').map(([, { inline, ...look }]) => ({ ...look, rest: Math.min(0.18, look.rest ?? 0.18) }))

/* A sheet of paper with the canvas all around it. What is written on the sheet changes the canvas. */
export default function Paper({ embedded, shared, submit }: Mode & { /** it is written to be sent to me */ submit?: { another: () => void } }) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>(initial)
  // the visitor's own theme, or the one it was sent in, until a word sets the lights
  const system = useSystemLight(), bare = shared ? shared.light ?? true : system
  const [text, setText] = useState(shared?.text ?? '')
  const sheet = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null), now = useRef<{ text: string; on: string[] }>(null)
  const { upTo, cue, page, again, sound } = useReplay(shared)
  const gestures = useGestures(page, text, !shared, state.opened.at(-1)?.key)
  const light = state.light ?? bare, last = state.opened.at(-1), look = last?.look ?? base
  const color = state.color ?? (state.spectrum === 'mixed' ? '#697cff' : look.color), empty = color ? undefined : blank[light ? 'light' : 'dark']

  // a link remembers the words that were deleted, but nobody sends those to me by accident
  const made = (): [Shared, 'light' | 'dark'] => {
    const { text, on: all } = now.current!, on = submit ? all.filter(key => !/~\d+$/.test(key)) : all
    return [{ text, on, stays: true, strokes: gestures(on) }, bare ? 'light' : 'dark']
  }

  // The field restarts on a new word, but a resting hand sends no new move.
  // Keep live input outside the canvas so replay samples never replace it.
  const hand = useRef<{ x: number; y: number } | null>(null)
  const keepHover = ['trippy', 'dizzy', 'drunk', 'kaleidoscope'].includes(look.motion ?? '')

  return <main ref={page} className={css.page} data-mode="paper" data-shared={shared && ''} data-theme={light ? 'light' : 'dark'}>
    <div ref={behind} className={css.behind}
      onPointerMove={e => { if (e.isPrimary && e.pointerType !== 'touch') hand.current = { x: e.clientX, y: e.clientY } }}
      onPointerLeave={() => { hand.current = null }}>
      {/* a canvas that keeps going starts over when its word is clicked again. One that plays once does so by itself */}
      <AsciiCanvas hand={keepHover ? hand : undefined} cover={look.motion === 'mirror' || look.motion === 'love' || look.motion === 'texts' || look.motion === 'feed' || look.motion === 'broken' || look.motion === 'overload' || look.motion === 'typing' || look.motion === 'rays' || look.motion === 'pulse' ? sheet : undefined} key={once(last?.scene) ? undefined : state.take} {...look} hard={state.hard} zoom={state.zoom} apart={state.apart} color={color ?? empty} exact={!!state.color || !!empty}
        accent={look.hover === 'mono' ? strong(color!, light) : undefined} {...last?.scene === 'Rain' && rainIn(color!, light)} spectrum={state.spectrum || (state.color ? undefined : look.spectrum)} lightMode={light} pace={state.pace} take={state.take} />
    </div>
    {/* two steps to the edge of the window, and never over the top of it */}
    <div ref={sheet} className={css.sheetOfPaper} style={{ translate: `calc(max(0px, 50vw - 50% - 16px) * ${state.x / 2}) max(0px - var(--air), ${state.y * 60}px)` }}>
      <EditableBio start={shared?.text ?? ''} autoFocus={!embedded && !shared} reading={!!shared} taken={shared && shared.light !== undefined && !shared.stays} upTo={upTo} cue={cue} on={shared?.on} ask={submit && 'Write a poem, a journal entry or anything else. Words like rain or night change the canvas.'}
        onWrite={(text, on) => { now.current = { text, on }; setText(text); if (!text) setBase(initial) }}
        controls={{ light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]) }} />
      <footer className={css.foot}>
        {submit && !shared && <Send text={text} entry={made} another={submit.another} />}
        {!embedded && <Back sent={!!shared} />}
        {/* only before anything is written, since it would be left behind */}
        {!submit && !shared && !text && <a className={css.other} href="/submit">submit writing</a>}
        <Controls again={shared && again} sound={sound} link={() => linkTo(...made())}
          saves={!shared && !submit && text.trim() ? { picture: () => exportPaper(sheet.current!, behind.current!.querySelector('canvas')!) } : undefined} />
        <About embedded={embedded} submit={!!submit} />
      </footer>
    </div>
  </main>
}
