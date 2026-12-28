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
import { linkTo } from './share'
import { useSystemLight } from './system'
import { MoveTip, TypeTip, useTips } from './Tips'
import css from './drop.module.css'

const example = (light: boolean) => `Make it rain. Make it snow. Add lightning. Set it on fire.
Make it shimmer. Slice it. Crumple it like foil.
Find your cursor in the mirror. Fall in love.
Take a breath. Give sound a voice. Make waves and music.
Play a note. Dance faster.
Make it 2x bigger, 3x smaller.
Turn it pink. Turn ${light ? 'off' : 'on'} the lights. Say congratulations.
Move left, right, up or down.
Now reset. Or clear the page and write your own.`
const none: CanvasState = { lit: [], opened: [], pace: 1, zoom: 1, apart: 1, x: 0, y: 0 }
const { inline, color: _, ...quiet } = fieldPatterns.Quiet
// before a word has said anything: barely darker than the paper, or lighter than the night
const blank = { light: '#d3cec2', dark: '#3b3934' }
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet' && name !== 'Petals').map(([, { inline, ...look }]) => ({ ...look, rest: Math.min(0.18, look.rest ?? 0.18) }))

/* A sheet of paper with the canvas all around it. What is written on the sheet changes the canvas. */
export default function Paper({ embedded, shared }: Mode) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>({ ...quiet, rest: 0.3 })
  // there is something to save once anything was written or clicked
  const [used, setUsed] = useState(false)
  // the visitor's own theme, or the one it was sent in, until a word sets the lights
  const system = useSystemLight(), bare = shared ? shared.light ?? true : system
  const [start, setStart] = useState(shared?.text ?? example(bare)), [text, setText] = useState(start)
  // the example offers the other theme, also when the device switches before anything was written
  if (!shared && !used && start !== example(bare)) setStart(example(bare))
  const sheet = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null), now = useRef<{ text: string; on: string[] }>(null)
  const { upTo, cue, page, again, sound } = useReplay(shared)
  const gestures = useGestures(page, text, !shared, state.opened.at(-1)?.key)
  const { tip, close } = useTips(!shared, used, text, behind)
  const light = state.light ?? bare, last = state.opened.at(-1), look = last?.look ?? base
  const color = state.color ?? (state.spectrum === 'mixed' ? '#697cff' : look.color), empty = color ? undefined : blank[light ? 'light' : 'dark']

  return <main ref={page} className={css.page} data-mode="paper" data-shared={shared && ''} data-theme={light ? 'light' : 'dark'}>
    <div ref={behind} className={css.behind}>
      {/* a canvas that keeps going starts over when its word is clicked again. One that plays once does so by itself */}
      <AsciiCanvas cover={look.motion === 'mirror' || look.motion === 'love' || look.motion === 'rays' || look.motion === 'pulse' ? sheet : undefined} key={once(last?.scene) ? undefined : state.take} {...look} hard={state.hard} zoom={state.zoom} apart={state.apart} color={color ?? empty} exact={!!state.color || !!empty}
        accent={look.hover === 'mono' ? strong(color!, light) : undefined} {...last?.scene === 'Rain' && rainIn(color!, light)} spectrum={state.spectrum || (state.color ? undefined : look.spectrum)} lightMode={light} pace={state.pace} take={state.take} />
    </div>
    {/* two steps to the edge of the window, and never over the top of it */}
    <div ref={sheet} className={css.sheetOfPaper} style={{ translate: `calc(max(0px, 50vw - 50% - 16px) * ${state.x / 2}) max(0px - var(--air), ${state.y * 60}px)` }}>
      <EditableBio key={start} start={start} reading={!!shared} old={shared && shared.light === undefined} upTo={upTo} cue={cue} on={shared?.on}
        onWrite={(text, on) => { if (text !== start || on.length) setUsed(true); now.current = { text, on }; setText(text) }}
        controls={{ light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]) }} />
      {!shared && <TypeTip open={tip === 'type'} close={close} />}
      <footer className={css.foot}>
        {!embedded && <Back sent={!!shared} />}
        <Controls again={shared && again} sound={sound} link={() => linkTo({ ...now.current!, strokes: gestures(now.current!.on) }, bare ? 'light' : 'dark')}
          saves={used && !shared && text.trim() ? { picture: () => exportPaper(sheet.current!, behind.current!.querySelector('canvas')!) } : undefined} />
        <About embedded={embedded} />
      </footer>
    </div>
    {!shared && <MoveTip open={tip === 'move'} close={close} />}
  </main>
}
