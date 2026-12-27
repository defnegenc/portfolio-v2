'use client'

import { useRef, useState } from 'react'
import AsciiCanvas from '@/components/AsciiCanvas'
import type { FieldProps } from '@/components/asciiField'
import EditableBio, { type CanvasState } from '../cli/EditableBio'
import '../cli/lab.css'
import Back from './Back'
import type { Mode } from './Canvas'
import Foot from './Foot'
import { exportPaper } from './export'
import { fieldPatterns } from './patterns'
import { useReplay } from './replay'
import { linkTo } from './share'
import { undo } from './typing'
import css from './drop.module.css'

const example = `Make it rain. Make it rain faster. Strike it with lightning.
Make it snow instead, or fill it with words. Set it on fire.
Make it shimmer. Slice it. Crumple it like foil. Add a fish.
Make it 2x bigger, then 3x smaller. Make it loud, then calm.
Turn it pink. Turn off the lights. Say congratulations.
Move this page left, right, up or down.
Okay, now reset. Or clear the page and write your own.`
const none: CanvasState = { lit: [], opened: [], pace: 1, size: 0, times: 1, apart: 1, x: 0, y: 0 }
const { inline, ...quiet } = fieldPatterns.Quiet
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet').map(([, { inline, ...look }]) => ({ ...look, rest: 0.18 }))

/* A sheet of paper with the canvas all around it. What is written on the sheet changes the canvas. */
export default function Paper({ embedded, shared }: Mode) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>({ ...quiet, rest: 0.3 })
  // there is something to save once anything was written or clicked, and something to undo once it was all cleared
  const [used, setUsed] = useState(false), [text, setText] = useState(shared?.text ?? example)
  const sheet = useRef<HTMLDivElement>(null), behind = useRef<HTMLDivElement>(null), now = useRef<{ text: string; on: string[] }>(null)
  const { upTo, page, again, sound } = useReplay(shared?.text ?? '', !!shared)
  const light = state.light ?? true, last = state.opened.at(-1), look = last ? { ...last.look, color: last.look.color ?? last.own } : base
  // whether it started from the example, whose rain comes back with a reset
  const begun = shared ? !!shared.begun : true

  return <main ref={page} className={css.page} data-mode="paper" data-shared={shared && ''} data-theme={light ? 'light' : 'dark'}>
    <div ref={behind} className={css.behind}>
      <AsciiCanvas {...look} zoom={Math.max(0.7, 1.6 ** state.size * state.times)} apart={state.apart} color={state.color ?? look.color} exact={!!state.color} spectrum={state.rainbow} lightMode={light} pace={state.pace} take={state.take} />
    </div>
    {!shared && !embedded && <Back />}
    {/* as far as the edge of the window, and never over the top of it */}
    <div ref={sheet} className={css.sheetOfPaper} style={{ translate: `clamp(50% - 50vw + 16px, ${state.x * 120}px, 50vw - 50% - 16px) ${Math.max(-1, state.y) * 60}px` }}>
      <EditableBio arranging start={shared?.text ?? example} reading={!!shared} upTo={upTo} example={begun ? example : undefined}
        begin={begun ? ['rain#0'] : []} on={shared?.on}
        onWrite={(text, on) => { if (now.current && (now.current.text !== text || now.current.on !== on)) setUsed(true); now.current = { text, on }; setText(text) }}
        controls={{ light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]) }} />
      {!text && <button className={css.undo} onClick={() => undo(sheet.current!.querySelector('.bio-page')!)}>undo</button>}
    </div>
    <Foot home={!embedded && !!shared} again={shared && again} sound={sound} link={() => linkTo({ ...now.current!, begun })}
      saves={used && !shared && text.trim() ? { Picture: () => exportPaper(sheet.current!, behind.current!.querySelector('canvas')!) } : undefined} />
  </main>
}
