'use client'

import { useEffect, useRef, useState } from 'react'
import { flushSync } from 'react-dom'
import AsciiCanvas from '@/components/AsciiCanvas'
import type { FieldProps } from '@/components/asciiField'
import { rainIn, strong } from '@/components/color'
import EditableBio, { type CanvasState } from '../cli/EditableBio'
import '../cli/lab.css'
import About from './About'
import Back from './Back'
import type { Mode } from './Canvas'
import Controls from './Controls'
import Demo from './Demo'
import { exportPaper } from './export'
import { fieldPatterns } from './patterns'
import { once } from './story'
import { useGestures } from './gestures'
import { useReplay } from './replay'
import { linkTo } from './share'
import css from './drop.module.css'

const example = `Make it rain. Make it rain faster. Strike it with lightning.
Make it snow instead, or fill it with words. Set it on fire.
Make it shimmer. Slice it. Crumple it like foil. Add a fish.
Take a breath. Give sound a voice. Make waves and music.
From a note to a chorus. Dance pianissimo, then fortissimo.
Make it 2x bigger, then 3x smaller. Make it loud, then calm.
Turn it pink. Turn off the lights. Say congratulations.
Move this page left, right, up or down.
Okay, now reset. Or clear the page and write your own.`
const none: CanvasState = { lit: [], opened: [], pace: 1, zoom: 1, apart: 1, x: 0, y: 0 }
const { inline, color: _, ...quiet } = fieldPatterns.Quiet
// before a word has said anything: barely darker than the paper, or lighter than the night
const blank = { light: '#d3cec2', dark: '#3b3934' }
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet').map(([, { inline, ...look }]) => ({ ...look, rest: 0.18 }))

const seen = 'word2visual-demo'

/* A sheet of paper with the canvas all around it. What is written on the sheet changes the canvas. */
export default function Paper({ embedded, shared }: Mode) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>({ ...quiet, rest: 0.3 })
  // there is something to save once anything was written or clicked
  const [used, setUsed] = useState(false), [text, setText] = useState(shared?.text ?? example)
  const sheet = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null), now = useRef<{ text: string; on: string[] }>(null)
  const { upTo, cue, page, again, sound } = useReplay(shared)
  // the demo gets a page of its own, and the one from before it comes back after
  const [demo, setDemo] = useState(false), [paper, setPaper] = useState<{ n: number; text: string; on?: string[] }>({ n: 0, text: shared?.text ?? example, on: shared?.on })
  const gestures = useGestures(page, text, !shared && !demo, state.opened.at(-1)?.key)
  const showing = useRef(false)
  function show() {
    showing.current = true
    page.current!.scrollTop = 0
    setDemo(true); setState(none); setPaper(({ n }) => ({ n: n + 1, text: example }))
  }
  function stop() {
    if (!showing.current) return
    showing.current = false
    try { localStorage.setItem(seen, 'seen') } catch {}
    flushSync(() => { setDemo(false); setState(none); setPaper(({ n }) => ({ n: n + 1, ...now.current! })) })
    page.current!.scrollTop = 0
  }
  // by itself the first time, unless somebody has already started
  useEffect(() => {
    if (shared) return
    try { if (localStorage.getItem(seen)) return } catch { return }
    const id = setTimeout(() => { if (now.current?.text === example && !now.current.on.length && !page.current!.contains(document.activeElement) && !document.querySelector('dialog[open]')) show() }, 900)
    return () => clearTimeout(id)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  const light = state.light ?? true, last = state.opened.at(-1), look = last?.look ?? base
  const color = state.color ?? look.color, empty = color ? undefined : blank[light ? 'light' : 'dark']

  return <main ref={page} className={css.page} data-mode="paper" data-shared={shared && ''} data-theme={light ? 'light' : 'dark'}>
    <div ref={behind} className={css.behind}>
      {/* a canvas that keeps going starts over when its word is clicked again. One that plays once does so by itself */}
      <AsciiCanvas cover={look.motion === 'mirror' ? sheet : undefined} key={once(last?.scene) ? undefined : state.take} {...look} zoom={state.zoom} apart={state.apart} color={color ?? empty} exact={!!state.color || !!empty}
        accent={look.hover === 'mono' ? strong(color!, light) : undefined} {...last?.scene === 'Rain' && rainIn(color!, light)} spectrum={state.rainbow || look.spectrum && !state.color} lightMode={light} pace={state.pace} take={state.take} />
    </div>
    {/* two steps to the edge of the window, and never over the top of it */}
    <div ref={sheet} className={css.sheetOfPaper} style={{ translate: `calc(max(0px, 50vw - 50% - 16px) * ${state.x / 2}) max(0px - var(--air), ${state.y * 60}px)` }}>
      <EditableBio key={paper.n} start={paper.text} reading={!!shared} upTo={upTo} cue={cue} on={paper.on}
        onWrite={(text, on) => { if (showing.current) return; if (now.current && (now.current.text !== text || now.current.on !== on)) setUsed(true); now.current = { text, on }; setText(text) }}
        controls={{ light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]) }} />
      {/* what to do here, until something is written. It is under the writing, which holds still when this goes */}
      {!shared && !demo && text === example && <div className={css.hint}>
        <span className="canvas-hover-hint">Click</span><span className="canvas-touch-hint">Tap</span> a word to apply the effect.<br />Type words to change the canvas.
      </div>}
      <footer className={css.foot}>
        {!embedded && <Back sent={!!shared} />}
        <Controls again={shared && again} sound={sound} link={() => linkTo({ ...now.current!, strokes: gestures(now.current!.on) })}
          saves={used && !shared && text.trim() ? { picture: () => exportPaper(sheet.current!, behind.current!.querySelector('canvas')!) } : undefined} />
        <About embedded={embedded} show={shared ? undefined : show} />
      </footer>
    </div>
    {demo && <Demo page={page} stop={stop} />}
  </main>
}
