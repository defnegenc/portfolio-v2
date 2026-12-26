'use client'

import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type RefObject, type ReactNode } from 'react'
import type { FieldProps } from '@/components/asciiField'
import { forDark, forLight } from '@/components/color'
import BlockCaret from './BlockCaret'
import { borrows, fieldPatterns } from '../word2visual/patterns'
import { passing, shade } from '../word2visual/story'
import { editable, lines, makeDoc, placeCaret, splice } from '../word2visual/typing'
import { layouts, outlines } from '../word2visual/associations'
import { parseStory } from '../word2visual/words'

/** One canvas a word has opened. */
export type Opened = { key: string; word: string; look: FieldProps; row: number; /** its own color, for when there was none before it */ own?: string }
/** What the words that are switched on add up to. Nothing on means the canvas that was there before. */
export type Picture = { key: string; row: number; state: CanvasState }
export type CanvasState = { /** one for every paragraph, where each has its own */ each?: CanvasState[]; /** one for every word, where each word has its own */ pictures?: Picture[]; lit: string[];  opened: Opened[]; color?: string; pace: number; light?: boolean; size: number; times: number; flip?: boolean; /** the shape of the canvas */ cut?: string
  /** where the canvases were last sent, and how many steps that makes in all */
  side?: 'both' | 'up' | 'down' | 'left' | 'right'; x: number; y: number }
export type CanvasWords = {
  light: boolean
  apply: (state: CanvasState) => void
  shuffle: () => void
  /** changes when the canvas is changed some other way, which switches every word off */
  reset?: unknown
  /** the city in the text, and a way to go to another one */
  place?: string
  travel?: () => void
  /** turns the page's lights on or off for good, for a word that says what a click will do */
  lights?: (on: boolean) => void
}
type Word = ReturnType<typeof parseStory>[number][number] & { end: number; key: string; row: number; cut?: string }
const own: Record<string, Word['scene']> = { heart: 'Love', star: 'Night' }
const tempo: Record<string, (pace: number) => number> = { stop: () => 0, go: () => 1, fast: p => Math.min(8, (p || 1) * 1.8), slow: p => (p || 1) / 1.8 }
const sizes: Record<string, number> = { big: 2, small: -2, bigger: 1, smaller: -1 }
const works = ({ scene, format }: Partial<Word>) => scene && scene !== 'site' && (scene !== 'format' || format === 'reset' || format! in tempo || format! in sizes || format! in layouts || format! in outlines)

// every word with its place in the text
function rowsOf(text: string, arranging = false, many = false, shaping = false, place?: string): Word[][] {
  let at = 0
  const seen = new Map<string, number>()
  return parseStory(lines(text), arranging, shaping, place).map((words, row) => {
    const placed = words.map(part => {
      // only several canvases can be flipped or put in rows
      const word = !many && ['flip', 'rows', 'columns'].includes(part.format!) ? { word: part.word, occurrence: 0, use: 0 } : part
      const name = word.word.toLowerCase(), n = seen.get(name) ?? 0
      if (word.scene) seen.set(name, n + 1)
      return { ...word, row, key: name + '#' + n, end: at += word.word.length }
    })
    at++
    return placed
  })
}
const inkOf = (word: Word) => word.color ?? (word.scene! in fieldPatterns && !borrows.has(word.scene!) ? word.ink ?? shade(word.scene!, fieldPatterns[word.scene!].color!, word.use) : undefined)

/* Which words count, in order. Reset goes back to the ones the page opened with,
   and '-word' is one of those that has been clicked off since. */
function standing(rows: Word[][], active: string[], begin: string[]) {
  let on: string[] = []
  for (const key of active) {
    if (rows.flat().some(word => word.key === key && word.format === 'reset')) on = [...begin, key]
    else if (key[0] === '-') on = on.filter(k => k !== key.slice(1))
    else on = [...on.filter(k => k !== key), key]
  }
  return on
}

function addUp(rows: Word[][], active: string[], many = false, start: Word[] = [], single = !many): CanvasState {
  const words = rows.flat(), state: CanvasState = { lit: [], opened: [], pace: 1, size: 0, times: 1, x: 0, y: 0 }
  const isReset = active.some(key => words.some(w => w.key === key && w.format === 'reset'))
  // sizes and speeds add up, but there is one color and one shape at a time, and one canvas unless there is room for many
  const showing = new Map<string, string>()
  for (const key of active) {
    // what the page opened with comes back even if its words are gone
    const word = words.find(w => w.key === key && works(w)) ?? (isReset ? start.find(w => w.key === key) : undefined)
    if (!word) continue
    const { scene, format, times } = word
    if (format === 'reset') { showing.set(key, key); continue }
    showing.set(word.color ? 'color' : scene === 'lights' ? 'lights' : !format ? single ? 'canvas' : key : format in outlines ? 'shape' : many && format in layouts && format !== 'flip' ? 'layout' : key, key)
    if (word.color) state.color = word.color
    else if (scene === 'lights') state.light = word.light
    else if (format) {
      if (times && format in tempo) state.pace = Math.min(60, (state.pace || 1) * (format === 'fast' ? times : 1 / times))
      else if (times) state.times *= format === 'bigger' ? times : 1 / times
      else if (format in tempo) state.pace = tempo[format](state.pace)
      else if (format in outlines) state.cut = format
      else if (format === 'flip') state.flip = !state.flip
      else if (format in layouts) {
        state.side = format === 'rows' ? 'up' : format === 'columns' ? 'both' : format as CanvasState['side']
        state.x += format === 'right' ? 1 : format === 'left' ? -1 : 0
        state.y += format === 'down' ? 1 : format === 'up' ? -1 : 0
      }
      else if (format in sizes) state.size += sizes[format]
    } else {
      const { inline, ...look } = fieldPatterns[scene!]
      state.opened.push({ key, word: word.word, row: word.row, own: fieldPatterns[scene!].color, look: { ...look, color: inkOf(word) ?? state.opened.at(-1)?.look.color, rest: 0.18, repeat: word.chars } })
    }
  }
  state.lit = [...showing.values()]
  return state
}

/* Every paragraph with a canvas of its own: its words only change that one. The lights are still for the whole page. */
function byParagraph(rows: Word[][], active: string[]): CanvasState {
  const whole = addUp(rows, active, true), each = rows.map(row => addUp([row], active, true, [], true))
  const lights = new Set(rows.flat().filter(word => word.scene === 'lights').map(word => word.key))
  return { ...whole, each, lit: each.flatMap(state => state.lit).filter(key => !lights.has(key) || whole.lit.includes(key)) }
}

/* Every word with a canvas of its own. The words around it change the one they
   belong to: bitter rain is the rain, and so is rain, then faster. */
function byWord(rows: Word[][], active: string[]): CanvasState {
  const parts = rows.flat(), whole = addUp(rows, active, true)
  let sentence = 0, row = 0
  const at = parts.map(part => {
    if (part.row !== row) { row = part.row; sentence++ }
    const mine = sentence
    sentence += part.word.match(/[.!?]+(?=\s|$)/g)?.length ?? 0
    return mine
  })
  const isOn = (part: Word) => works(part) && active.includes(part.key)
  // a shape with nothing to cut yet opens a canvas of its own: a heart is love, in a heart
  const opens = (part: Word) => part.scene !== 'format' && part.scene !== 'lights' && !part.color
  parts.forEach((part, i) => {
    if (isOn(part) && part.format! in outlines && !parts.some((other, n) => isOn(other) && opens(other) && (n < i || at[n] === at[i])))
      parts[i] = { ...part, scene: own[part.format!] ?? 'Tiles', format: undefined, cut: part.format }
  })
  const pictures = parts.flatMap((part, i) => isOn(part) && opens(part) ? [i] : [])
  const words = new Map(pictures.map(i => [i, [parts[i]]]))
  parts.forEach((part, i) => {
    if (!isOn(part) || part.format === 'reset' || !(part.color || part.scene === 'format')) return
    // straight before a picture, with nothing but other changes in between
    let next = i + 1
    while (next < parts.length && !words.has(next) && at[next] === at[i] && (parts[next].color || parts[next].scene === 'format' || /^(?:[\s,]|and)*$/.test(parts[next].word))) next++
    const owner = words.has(next) && at[next] === at[i] ? next
      : pictures.findLast(n => n < i && at[n] === at[i]) ?? pictures.find(n => n > i && at[n] === at[i]) ?? pictures.findLast(n => n < i) ?? pictures[0]
    words.get(owner)?.push(part)
  })
  const drawn = pictures.map(i => ({ key: parts[i].key, row: parts[i].row, state: { cut: parts[i].cut, ...addUp([words.get(i)!], active, true, [], true) } }))
  const page = new Set(parts.filter(part => part.scene === 'lights' || part.format === 'reset').map(part => part.key))
  return { ...whole, pictures: drawn, lit: [...drawn.flatMap(({ state }) => state.lit), ...whole.lit.filter(key => page.has(key))] }
}

/** Text that plays on a canvas. Finishing a word switches it on, clicking it switches it off and on again. */
export default function EditableBio({ start, caret, controls, begin = [], many, each, picture, arranging, shaping, on: already, example = start, reading, onWrite, root: outer }: {
  start: string; caret?: number; controls: CanvasWords; begin?: string[]; many?: boolean; each?: 'paragraph' | 'word'
  /** draws the canvas of a word, right after the word or at the start of its paragraph */
  picture?: { place: 'word' | 'paragraph'; draw: (picture: Picture, n: number) => ReactNode }; arranging?: boolean; shaping?: boolean
  /** the words that are on to begin with, or all of them, when the text was written somewhere else */
  on?: string[] | 'all'
  /** what the page opened with, which is what a reset goes back to */
  example?: string
  /** only to be read and played with */
  reading?: boolean
  onWrite?: (text: string, on: string[]) => void; root?: RefObject<HTMLDivElement | null>
}) {
  const own = useRef<HTMLDivElement>(null), root = outer ?? own
  const [doc, setDoc] = useState(() => makeDoc(start))
  // the words that are on, in the order they were switched on
  const [active, setActive] = useState(() => Array.isArray(already) ? already : already ? rowsOf(start, arranging, many || !!each, shaping).flat().filter((word, _, all) => works(word) && word.scene !== 'pixels' && !(passing(word.word) && all.some(other => works(other) && !other.chars && !other.color && other.scene !== 'format' && other.scene !== 'lights'))).map(word => word.key) : begin)
  // where the caret is, while the word before it may still be growing
  const [growing, setGrowing] = useState<number>()
  const [drawn, setDrawn] = useState(0)
  const latest = useRef({ doc, controls, onWrite })
  latest.current = { doc, controls, onWrite }
  const finished = useRef('')
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)
  const read = () => rowsOf(latest.current.doc.text, arranging, many || !!each, shaping, latest.current.controls.place)
  const rows = read(), [opening] = useState(() => rowsOf(example, arranging, many || !!each, shaping).flat())
  const on = standing(rows, active, begin), state = each === 'word' ? byWord(rows, on) : each ? byParagraph(rows, on) : addUp(rows, on, many, opening), summary = JSON.stringify(state)

  const applied = useRef(JSON.stringify(addUp(rows, [])))
  useEffect(() => {
    if (summary === applied.current) return
    applied.current = summary
    latest.current.controls.apply(JSON.parse(summary))
  }, [summary])
  useEffect(() => { latest.current.onWrite?.(doc.text, active) }, [doc, active])
  const reset = useRef(controls.reset)
  useEffect(() => {
    if (reset.current !== controls.reset) setActive([])
    reset.current = controls.reset
  }, [controls.reset])

  const swap = (at: number, from: string, to: string) => setDoc(doc => splice(doc, at, at + from.length, to))
  // another city, in the same spot
  const place = useRef(controls.place)
  useLayoutEffect(() => {
    const from = place.current, to = controls.place
    place.current = to
    if (!from || !to || from === to) return
    const at = latest.current.doc.text.indexOf(from)
    if (at >= 0) swap(at, from, to)
  }, [controls.place])

  function play(word: Word, typed = false) {
    if (word.scene === 'place') { if (!typed) latest.current.controls.travel?.(); return }
    const lamps = (on: string[]) => on.filter(key => read().flat().some(word => word.key === key && word.scene === 'lights'))
    if (word.scene === 'pixels') { if (each === 'word') return; setActive(lamps); latest.current.controls.shuffle(); return }
    if (typed && passing(word.word) && state.opened.length) return
    const lit = state.lit.includes(word.key)
    // go dark says what a click does, so after one it says go light
    if (!typed && !lit && latest.current.controls.lights && /^go (dark|light)$/i.test(word.word)) {
      latest.current.controls.lights(!!word.light)
      const off = lamps(active)
      setActive(on => on.filter(key => !off.includes(key)))
      swap(word.end - word.word.length, word.word, word.word.slice(0, 3) + (word.light ? 'dark' : 'light'))
      return
    }
    setActive(on => {
      const rest = on.filter(key => key !== word.key && key !== '-' + word.key)
      if (!lit || typed) return [...rest, word.key]
      // still on without being asked for, so it came with a reset
      return standing(read(), rest, begin).includes(word.key) ? [...rest, '-' + word.key] : rest
    })
  }
  function playAt(end: number) {
    const word = read().flat().find(word => word.end === end && works(word))
    // once is enough: the space after a word that was switched off leaves it off
    if (word && finished.current !== word.key + word.end) play(word, true)
    finished.current = word ? word.key + word.end : ''
  }

  useLayoutEffect(() => {
    if (caret !== undefined) {
      root.current!.focus({ preventScroll: true })
      placeCaret(root.current!, caret)
    }
    return () => clearTimeout(pause.current)
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  useLayoutEffect(() => editable(root.current!, () => latest.current.doc, (next, typing) => {
    latest.current.doc = next
    setDoc(next)
    setGrowing(typing)
  }, (end, added) => {
    clearTimeout(pause.current)
    // a space finishes a word, and a letter finishes a mark like ( that opens one. # may still become a color
    if (/^[^\p{L}\p{N}]$/u.test(added) || /[^\p{L}\p{N}\s#]\p{L}$/u.test(latest.current.doc.text.slice(0, end))) playAt(end - 1)
    pause.current = setTimeout(() => { setGrowing(undefined); playAt(end) }, 260)
  }, () => setDrawn(n => n + 1), ''), [drawn])   // eslint-disable-line react-hooks/exhaustive-deps

  // not part of the text, so it can't be typed into or counted
  const draw = (each: Picture, n: number) => <span key={'picture ' + each.key} contentEditable={false} aria-hidden style={{ userSelect: 'none' }}>{picture!.draw(each, n)}</span>

  return <><div key={drawn} ref={root} className="lab-story bio-page" data-story contentEditable={!reading} suppressContentEditableWarning
    role={reading ? undefined : 'textbox'} aria-multiline={reading ? undefined : true} aria-label={reading ? undefined : 'Editable text'} spellCheck={false}>
    {rows.map((row, i) => <p key={doc.ids[i]}>
      {picture?.place === 'paragraph' && state.pictures?.map((each, n) => each.row === i && draw(each, n))}
      {row.length > 1 || row[0].word ? row.flatMap((word, k): ReactNode[] => {
        if (!works(word)) return [word.word]
        // the same element before and after it lights up, so the caret stays where it is
        if (word.end === growing) return [<span key={k}>{word.word}</span>]
        const opened = state.pictures?.find(each => each.key === word.key)?.state.opened[0].look.color
        const ink = inkOf(word) ?? opened, n = picture?.place === 'word' ? state.pictures!.findIndex(each => each.key === word.key) : -1
        return [<span key={k} role="button" className="word-action" data-picture={word.scene} data-quiet={word.scene === 'format' && !opened || word.scene === 'lights' || word.scene === 'place' || undefined} data-key={word.key} aria-pressed={state.lit.includes(word.key)}
          style={{ '--word-color': ink ? controls.light ? forLight(ink) : forDark(ink) : borrows.has(word.scene!) ? 'var(--award)' : 'var(--ink)' } as CSSProperties}
          onClick={() => play(word)}>{word.word}</span>, n >= 0 && draw(state.pictures![n], n)]
      }) : <br />}
    </p>)}
  </div>
    {!outer && !reading && <BlockCaret key={'caret ' + drawn} root={root} />}
  </>
}
