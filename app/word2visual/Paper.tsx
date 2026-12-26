'use client'

import { useEffect, useRef, useState } from 'react'
import AsciiCanvas from '@/components/AsciiCanvas'
import type { FieldProps } from '@/components/asciiField'
import EditableBio, { type CanvasState } from '../cli/EditableBio'
import '../cli/lab.css'
import type { Mode } from './Canvas'
import Foot from './Foot'
import Modes from './Modes'
import { download, exportPaper } from './export'
import { fieldPatterns } from './patterns'
import { canRecord, startRecording } from './record'
import { linkTo } from './share'
import css from './drop.module.css'

const example = `Make it rain. Make it rain faster. Make it 2.5x bigger.
Make it snow instead, or fill it with words. Move this page left, right, up or down.
Make it sweet, sour or bitter. Make it loud, then calm.
Turn it pink. Turn off the lights. Say congratulations.
Okay, now reset.`
const none: CanvasState = { lit: [], opened: [], pace: 1, size: 0, times: 1, x: 0, y: 0 }
const { inline, ...quiet } = fieldPatterns.Quiet
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet').map(([, { inline, ...look }]) => ({ ...look, rest: 0.18 }))

/* A sheet of paper with the canvas all around it. What is written on the sheet changes the canvas. */
export default function Paper({ text, onText, embedded, shared }: Mode) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>({ ...quiet, rest: 0.3 })
  // there is something to save once anything was written or clicked
  const [used, setUsed] = useState(text !== undefined && !shared)
  const sheet = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null)
  const film = useRef<ReturnType<typeof startRecording>>(null)
  const light = state.light ?? true, last = state.opened.at(-1), look = last ? { ...last.look, color: last.look.color ?? last.own } : base
  const back = () => behind.current?.querySelector('canvas') ?? null

  // whether it started from the example, whose rain comes back with a reset
  const begun = shared ? !!shared.begun : text === undefined, now = useRef({ text: '', on: [] as string[] })

  function touch() {
    if (shared) return
    setUsed(true)
    if (canRecord()) (film.current ??= startRecording(() => sheet.current, back)).touch()
  }
  useEffect(() => {
    const page = sheet.current!, click = (event: Event) => { if ((event.target as Element).closest('[data-picture]')) touch() }
    page.addEventListener('beforeinput', touch)
    page.addEventListener('click', click)
    return () => {
      page.removeEventListener('beforeinput', touch)
      page.removeEventListener('click', click)
      film.current?.stop()
      film.current = null
    }
  }, [])

  return <main className={css.page} data-mode="paper" data-shared={shared && ''} data-theme={light ? 'light' : 'dark'} onPointerMove={() => film.current?.touch()}>
    <h1>Word-to-Visual Canvas</h1>
    <div ref={behind} className={css.behind}>
      <AsciiCanvas {...look} zoom={Math.max(0.7, 1.6 ** state.size * state.times)} color={state.color ?? look.color} lightMode={light} pace={state.pace} />
    </div>
    {!shared && <Modes here="paper" back={!embedded} />}
    {/* as far as the edge of the window, and never over the top of it */}
    <div ref={sheet} className={css.sheetOfPaper} style={{ translate: `clamp(50% - 50vw + 16px, ${state.x * 120}px, 50vw - 50% - 16px) ${Math.max(-1, state.y) * 60}px` }}>
      <EditableBio arranging start={text ?? example} reading={!!shared} example={begun ? example : undefined} caret={text !== undefined && !shared && !embedded ? text.length : undefined}
        begin={begun ? ['rain#0'] : []} on={shared?.on ?? (text === undefined ? undefined : 'all')}
        onWrite={(text, on) => { now.current = { text, on }; onText(text === example ? undefined : text) }}
        controls={{ light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]) }} />
    </div>
    <Foot home={!embedded && !!shared} reading={shared && 'paper'} link={() => linkTo('paper', { ...now.current, begun })} saves={used ? {
      Picture: () => exportPaper(sheet.current!, back()!),
      ...(canRecord() && film.current && { Recording: async () => { const file = await film.current!.save(); download(file, file.name) } }),
    } : undefined} />
  </main>
}
