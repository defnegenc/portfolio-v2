'use client'

/* Other places for the canvas than behind a first letter. For comparing:
   not linked from anywhere, and not meant to ship. #sides, #text, #line and #margins. */
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import AsciiCanvas from '@/components/AsciiCanvas'
import type { FieldProps } from '@/components/asciiField'
import EditableBio, { type CanvasState, type Picture } from '../cli/EditableBio'
import '../cli/lab.css'
import { cuts } from '../word2visual/cuts'
import { fieldPatterns } from '../word2visual/patterns'
import Modes from '../word2visual/Modes'
import css from './lab.module.css'

const start = 'Make it rain. Make it rain faster. Make it 2.5x bigger.\n'
const end = '\nTurn it pink. Turn off the lights.\nOkay, now reset.'
const places = {
  text: ['In the text', 'Make it rain, and a circle of it opens beside you. It belongs to this part of the story and stays with it, however much you write before or after. Make it faster, or bigger, and only this one changes.\nAdd some snow in the shape of a star, and it opens across from the rain. They take turns like that for as long as you write, so each one has a side to itself and room to be looked at.\nThen a bitter storm in a ring. Try a triangle, a diamond, a square or an oval, and your sentences move out of the way. Bitter is a taste, so it only changes the color.\nNow write about music, and put a heart around it.\nTurn off the lights, or reset.', ['rain#0', 'snow#0', 'star#0', 'bitter#0', 'storm#0', 'ring#0', 'music#0', 'heart#0']],
  line: ['In the line', 'It was a calm night, with some bitter rain and a little snow. Then a storm, 2x bigger.\nWrite about music, or a lover, or a sunset at the end of the day.\nTurn off the lights, or reset.', ['calm#0', 'night#0', 'bitter#0', 'rain#0', 'snow#0', 'storm#0', '2x bigger#0', 'music#0', 'lover#0']],
  margins: ['In the margins', start + 'Add some snow, some music and a lover. Put them all on the left, right, up or down, then split them.' + end, ['rain#0', 'snow#0', 'music#0', 'lover#0']],
  sides: ['Down the sides', 'Make it rain.\nAdd some snow under it. Only this part changes, so make it faster, or bigger.\nPut some music on the right.\nAnd a lover on both sides.\nTurn off the lights, or reset.', ['rain#0', 'snow#0', 'music#0', 'right#0', 'lover#0']],
} as const
type Place = keyof typeof places
const none: CanvasState = { lit: [], opened: [], pace: 1, size: 0, times: 1, x: 0, y: 0 }
const { inline, ...quiet } = fieldPatterns.Quiet
const plain = Object.entries(fieldPatterns).filter(([name]) => name !== 'Quiet').map(([, { inline, ...look }]) => ({ ...look, rest: 0.18 }))

export default function Lab() {
  const [place, setPlace] = useState<Place>('text')
  useEffect(() => {
    const read = () => { const name = location.hash.slice(1); if (name in places) setPlace(name as Place) }
    read()
    addEventListener('hashchange', read)
    return () => removeEventListener('hashchange', read)
  }, [])
  return <Page key={place} place={place} />
}

function Page({ place }: { place: Place }) {
  const [state, setState] = useState(none)
  const [base, setBase] = useState<FieldProps>({ ...quiet, rest: 0.3 })
  const [, text, begin] = places[place]
  const light = state.light ?? true, last = state.opened.at(-1), look = last?.look ?? base
  const canvas = (props: FieldProps = look) => <AsciiCanvas {...props} color={state.color ?? props.color} lightMode={light} pace={state.pace} />
  const words = <EditableBio arranging={place !== 'line'} shaping={place === 'text'} start={text} begin={[...begin]} many={place === 'margins'} each={place === 'sides' ? 'paragraph' : place === 'text' || place === 'line' ? 'word' : undefined}
    picture={place === 'text' ? { place: 'paragraph', draw: (picture, n) => <Circle picture={picture} n={n} light={light} /> } : place === 'line' ? { place: 'word', draw: picture => <Pane picture={picture} light={light} /> } : undefined} controls={{
    light, apply: setState, shuffle: () => setBase(plain[Math.floor(Math.random() * plain.length)]),
  }} />

  return <main className={css.page} data-place={place} data-theme={light ? 'light' : 'dark'}>
    {place === 'sides' && <Sides each={state.each ?? []} base={base} light={light} />}
    <Modes />
    <div className={css.paper}>
      {place === 'margins' && <Margins state={state} light={light} />}
      {words}
    </div>
  </main>
}

/* A circle, or any other shape, beside the paragraph it came from, each new one on the other side */
function Circle({ picture: { state }, n, light }: { picture: Picture; n: number; light: boolean }) {
  const { look: picked, own } = state.opened[0], look = { ...picked, color: picked.color ?? own }, right = state.side ? state.side === 'right' : n % 2 === 1
  const cut = cuts[state.cut ?? 'circle']
  const size = Math.max(14, Math.max(60, 136 + state.size * 40) * state.times)
  return <span className={css.circle} data-side={right ? 'right' : 'left'} style={{ width: `min(64%, ${size}px)`, marginTop: `calc(9px + ${Math.max(0, state.y)}lh)`,
    // the writing follows the outline
    shapeOutside: `polygon(${cut.map(([x, y]) => `${x * 100}% ${y * 100}%`).join()}) content-box` }}>
    <AsciiCanvas inText {...look} cut={cut} rest={0.45} zoom={Math.max(0.8, size / 170)} color={state.color ?? look.color} lightMode={light} pace={state.pace} />
  </span>
}
/* A little window in the sentence, straight after the word that opened it */
function Pane({ picture: { state }, light }: { picture: Picture; light: boolean }) {
  const { look: picked, own } = state.opened[0], look = { ...picked, color: picked.color ?? own }, height = Math.min(420, Math.max(12, 32 * 1.5 ** state.size * state.times))
  return <span className={css.pane} style={{ height, width: height * 2.6 }}>
    <AsciiCanvas inText {...look} rest={0.45} zoom={Math.max(0.7, height / 46)} color={state.color ?? look.color} lightMode={light} pace={state.pace} />
  </span>
}

/* Every canvas that is on, level with the top of the text: in columns on both
   sides, or all to one side, above or below. Flip sends them across. */
function Margins({ state, light }: { state: CanvasState; light: boolean }) {
  const row = state.side === 'up' || state.side === 'down'
  // a bigger canvas has bigger pixels, not more of them, so it moves just as fast
  const size = Math.max(14, Math.max(80, 170 + state.size * 30) * (row ? 0.8 : 1) * state.times), zoom = Math.max(0.7, size / (row ? 136 : 170)), { opened, flip, side = 'both' } = state
  const other = { up: 'down', down: 'up', left: 'right', right: 'left' }
  const groups = side !== 'both' ? [[flip ? other[side] : side, opened] as const]
    : [0, 1].map(n => [(n === 1) !== !!flip ? 'right' : 'left', opened.filter((_, i) => i % 2 === n)] as const)
  return groups.map(([where, group]) => <div key={where} className={css.margin} data-side={where}>
    {group.map(({ key, look }) => <div key={key} style={{ width: size }}>
      <AsciiCanvas {...look} rest={0.4} zoom={zoom} color={state.color ?? look.color} lightMode={light} pace={state.pace} />
    </div>)}
  </div>)
}

/* The canvas runs down both sides of the page, and changes where the paragraph
   beside it does. A paragraph that asks for nothing goes on with the one above. */
function Sides({ each, base, light }: { each: CanvasState[]; base: FieldProps; light: boolean }) {
  const root = useRef<HTMLDivElement>(null)
  const [spots, setSpots] = useState<{ tops: number[]; end: number }>({ tops: [], end: 0 })
  useLayoutEffect(() => {
    const page = root.current!.parentElement!, paper = page.querySelector(`.${css.paper}`)!
    const measure = () => {
      const from = page.getBoundingClientRect().top - page.scrollTop, rows = Array.from(paper.querySelectorAll('.bio-page > p'), p => p.getBoundingClientRect())
      // a canvas starts halfway between two paragraphs
      setSpots({ tops: rows.map((row, i) => i ? (rows[i - 1].bottom + row.top) / 2 - from : 0), end: Math.max(page.clientHeight, paper.getBoundingClientRect().bottom - from) })
    }
    const watch = new ResizeObserver(measure)
    watch.observe(paper)
    watch.observe(page)
    measure()
    return () => watch.disconnect()
  }, [each.length])
  const bands: { key: string; row: number; look: FieldProps; state: CanvasState }[] = []
  each.forEach((state, row) => {
    const above = bands.at(-1), opened = state.opened.at(-1)
    if (above && !opened && !state.color && !state.size && !state.side && state.times === 1 && state.pace === 1) return
    const look = opened?.look ?? above?.look ?? base
    bands.push({ key: opened?.key ?? 'row' + row, row, state, look: { ...look, color: state.color ?? look.color } })
  })
  return <div ref={root}>{bands.map(({ key, row, look, state }, i) => {
    const top = spots.tops[row], height = (spots.tops[bands[i + 1]?.row] ?? spots.end) - top
    return height > 0 && <Band key={key} top={top} height={height} side={state.side} light={light} pace={state.pace} look={{ ...look, zoom: Math.max(0.7, 1.6 ** state.size * state.times) }} />
  })}</div>
}
function Band({ top, height, side, look, light, pace }: { top: number; height: number; side?: string; look: FieldProps; light: boolean; pace: number }) {
  // the canvas is taller than what shows, so a longer paragraph uncovers more of it instead of starting it over
  const region = useRef<{ x: number; y: number; w: number; h: number } | null>(null), root = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => { region.current = { x: 0, y: 0, w: root.current!.clientWidth, h: height } })
  return <div ref={root} className={css.band} style={{ top, height, ...(side === 'left' && { right: '50%' }), ...(side === 'right' && { left: '50%' }) }}>
    <div style={{ height: Math.ceil(height / 600) * 600 }}><AsciiCanvas {...look} region={region} lightMode={light} pace={pace} /></div>
  </div>
}
