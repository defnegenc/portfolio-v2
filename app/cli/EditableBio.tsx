'use client'

import { startTransition, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { FieldProps } from '@/components/asciiField'
import { forDark, forLight } from '@/components/color'
import type { Sky } from '@/components/ambient'
import BlockCaret from './BlockCaret'
import { offerAt, sceneLook } from './offers'
import { borrows, fieldPatterns } from '../word2visual/patterns'
import { once, passing, shade, spread } from '../word2visual/story'
import { clear, editable, lines, makeDoc, placeCaret, splice } from '../word2visual/typing'
import { layouts } from '../word2visual/associations'
import { leads, ownColor, parseStory, type Cities } from '../word2visual/words'

/** One canvas a word has opened. */
export type Opened = { key: string; word: string; look: FieldProps; scene?: string; /** its own color, for when there was none before it */ own?: string }
/** What the words that are switched on add up to. Nothing on means the canvas that was there before. */
export type CanvasState = { lit: string[]; opened: Opened[]; /** how often a canvas that plays once was asked for */ take?: number; color?: string; /** every color at once, instead of one */ rainbow?: boolean; pace: number; light?: boolean; size: number; times: number; /** how far apart the pixels are */ apart: number
  /** how many steps the page was moved */
  x: number; y: number }
export type CanvasWords = {
  light: boolean
  apply: (state: CanvasState) => void
  shuffle: () => void
  /** changes when the canvas is changed some other way, which switches every word off */
  reset?: unknown
  /** the city the canvas is in, the one on offer, and a way to go there */
  here?: string
  place?: string
  travel?: () => void
  /** turns the page's lights on or off for good, for a word that says what a click will do */
  lights?: (on: boolean) => void
  /** changes the weather itself, for the word that offers it */
  setSky?: (sky: Sky) => void
  /** a canvas picked before the writing started */
  scene?: string
  /** a color picked before the writing started */
  tint?: string
}
type Word = ReturnType<typeof parseStory>[number][number] & { end: number; key: string; /** it has a color of its own, like fire */ own?: boolean }
const tempo: Record<string, (pace: number) => number> = { stop: () => 0, go: () => 1, fast: p => Math.min(8, (p || 1) * 1.8), slow: p => (p || 1) / 1.8 }
const sizes: Record<string, number> = { big: 2, small: -2, bigger: 1, smaller: -1 }
const works = ({ scene, format }: Partial<Word>) => scene && scene !== 'site' && (scene !== 'format' || format === 'reset' || format === 'rainbow' || format! in tempo || format! in sizes || format === 'clear' || format! in layouts || spread(1, format!) !== 1)

// every word with its place in the text
function rowsOf(text: string, arranging = false, cities?: Cities): Word[][] {
  let at = 0
  const seen = new Map<string, number>()
  return parseStory(lines(text), arranging, cities).map(words => {
    const placed = words.map((part, i) => {
      const word = part, name = word.word.toLowerCase(), n = seen.get(name) ?? 0
      if (word.scene) seen.set(name, n + 1)
      return { ...word, own: ownColor(words, i), key: name + '#' + n, end: at += word.word.length }
    })
    at++
    return placed
  })
}
/* A deleted word leaves the page the way it made it, until another word changes
   that. It is kept under a key of its own, dark#0~1, so writing it again counts again. */
const deleted = (key: string) => /#\d+~\d+$/.test(key), before = (key: string) => key.replace(/~\d+$/, '')
const deletedIn = (on: string[]) => on.filter(deleted).flatMap(key => rowsOf(key.slice(0, key.lastIndexOf('#')), true).flat().filter(word => word.scene).slice(0, 1).map(word => ({ ...word, key })))
// "stop the rain" is about the rain, but a canvas asked for later on starts moving again
const stopped = (words: Word[], at: number) => words[at - 2]?.format === 'stop' && (/^\s+(the|this|that|all|all the|all this)\s+$/i.test(words[at - 1].word) || /^\s+$/.test(words[at - 1].word) && /ing$|^rain$/i.test(words[at].word))
const inkOf = (word: Word) => word.color ?? (word.scene === 'format' ? word.ink : word.scene! in fieldPatterns && !borrows.has(word.scene!) ? word.ink ?? shade(word.scene!, fieldPatterns[word.scene!].color!, word.use) : undefined)

/* Which words count, in order. Reset goes back to the ones the page opened with,
   and '-word' is one of those that has been clicked off since. */
function standing(rows: Word[][], active: string[], begin: string[]) {
  let on: string[] = []
  for (const key of active) {
    const words = rows.flat(), format = words.find(word => word.key === key)?.format
    if (format === 'reset') on = [...begin, key]
    // clearing the canvas leaves the lights as they are
    else if (format === 'clear') on = [...on.filter(k => words.find(word => word.key === k)?.light !== undefined), key]
    else if (key[0] === '-') on = on.filter(k => k !== key.slice(1))
    else on = [...on.filter(k => k !== key), key]
  }
  return on
}

function addUp(rows: Word[][], active: string[], start: Word[] = []): CanvasState {
  const words = rows.flat(), state: CanvasState = { lit: [], opened: [], pace: 1, size: 0, times: 1, apart: 1, x: 0, y: 0 }
  const isReset = active.some(key => words.some(w => w.key === key && w.format === 'reset'))
  // sizes and speeds add up, but there is one color and one canvas at a time
  const showing = new Map<string, string>()
  for (const key of active) {
    // what the page opened with comes back even if its words are gone
    const word = words.find(w => w.key === key && works(w)) ?? (isReset ? start.find(w => w.key === key) : undefined)
    if (!word) continue
    const { scene, format, times } = word
    if (format === 'reset') { showing.set(key, key); continue }
    if (format === 'clear') {
      // an empty canvas in the color of the page, to draw on
      const { inline, color, ...look } = fieldPatterns.Brush
      showing.set('canvas', key)
      state.opened.push({ key, word: word.word, look: { ...look, rest: 0.18, rain: false } })
      continue
    }
    showing.set(word.color || format === 'rainbow' ? 'color' : scene === 'lights' ? 'lights' : !format ? 'canvas' : key, key)
    if (word.color) { state.color = word.color; delete state.rainbow }
    else if (format === 'rainbow') { state.rainbow = true; delete state.color }
    else if (scene === 'lights') state.light = word.light
    else if (format && spread(1, format) !== 1) state.apart = spread(state.apart, format, times)
    else if (format) {
      if (times && format in tempo) state.pace = Math.min(60, (state.pace || 1) * (format === 'fast' ? times : 1 / times))
      else if (times) state.times *= format === 'bigger' ? times : 1 / times
      else if (format in tempo) state.pace = tempo[format](state.pace)
      else if (format in layouts) {
        state.x += format === 'right' ? 1 : format === 'left' ? -1 : 0
        state.y += format === 'down' ? 1 : format === 'up' ? -1 : 0
      }
      else if (format in sizes) state.size += sizes[format]
    } else if (scene === 'pixels') { state.opened = []; showing.delete('canvas') }
    else {
      // evening turns the lights off along with its canvas
      if (word.light !== undefined) { state.light = word.light; showing.set('lights', key) }
      if (word.own && state.color) { delete state.color; showing.delete('color') }
      const { inline, ...look } = fieldPatterns[scene!]
      if (!state.pace && !stopped(words, words.indexOf(word))) {
        state.pace = 1
        for (const on of showing.keys()) if (words.find(w => w.key === on)?.format === 'stop') showing.delete(on)
      }
      state.opened.push({ key, word: word.word, scene, own: fieldPatterns[scene!].color, look: { ...look, color: inkOf(word) ?? state.opened.at(-1)?.look.color, rest: 0.18, repeat: word.chars, goes: times } })
    }
  }
  state.lit = [...showing.values()]
  return state
}

/** Text that plays on a canvas. Finishing a word switches it on, clicking it switches it off and on again. */
export default function EditableBio({ start, caret, controls, begin = [], arranging, on: already, example = start, reading, upTo, onWrite }: {
  start: string; caret?: number; controls: CanvasWords; begin?: string[]
  /** the page can be moved around, and cleared */
  arranging?: boolean
  /** the words that are on to begin with, when the text was written somewhere else */
  on?: string[]
  /** what the page opened with, which is what a reset goes back to */
  example?: string
  /** only to be read and played with */
  reading?: boolean
  /** how much of it has been typed so far, while it is played back */
  upTo?: number
  onWrite?: (text: string, on: string[]) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState(() => makeDoc(start))
  // the words that are on, in the order they were switched on
  const [active, setActive] = useState(already ?? begin)
  // the ones among them that were deleted
  const [left, setLeft] = useState(() => deletedIn(already ?? []))
  // the color picked from the word that offers them, which has moved on to the next one
  const [picked, setPicked] = useState(controls.tint)
  // the canvas picked the same way, which shows until a word opens another
  const [made, setMade] = useState(controls.scene)
  // where the caret is, while the word before it may still be growing
  const [growing, setGrowing] = useState<number>()
  const [drawn, setDrawn] = useState(0)
  const [take, setTake] = useState(0)
  const latest = useRef({ doc, controls, onWrite, active, left })
  latest.current = { doc, controls, onWrite, active, left }
  const finished = useRef('')
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)
  const rowsIn = (text: string) => {
    const { here, place } = latest.current.controls
    return rowsOf(text, arranging, here && place ? { here, place } : undefined)
  }
  const read = () => rowsIn(latest.current.doc.text)
  const everything = () => [...read(), latest.current.left]
  const playing = upTo !== undefined, rows = playing ? rowsOf(doc.text.slice(0, upTo), arranging) : read()
  const [opening] = useState(() => rowsOf(example, arranging).flat())
  // while it is played back, a word comes on once the next letter shows that it was finished
  const typing = upTo === doc.text.length ? undefined : upTo
  const typed = playing && rows.flat().filter(word => word.end < (typing ?? Infinity)).map(word => word.key)
  /* Each word gets its turn as it is typed, even when another one was clicked
     later. What was sent, in the order it was left in, comes back at the end. */
  const turns = typed ? [...active.filter(deleted), ...typed.filter(key => active.includes(key)), ...active.filter(key => key[0] === '-' && typed.includes(key.slice(1)))] : active
  const known = [...rows, left], on = standing(known, turns, begin), sum = addUp(known, on, opening)
  const withPicks = (state: CanvasState): CanvasState => ({ ...state, ...picked && { color: state.color ?? picked },
    ...made && !state.opened.length && { opened: [{ key: 'made', word: made, scene: made, look: sceneLook(made) }] } })
  const state = known.flat().some(word => word.format === 'reset' && on.includes(word.key)) ? sum : withPicks(sum)
  const summary = JSON.stringify({ ...state, take })
  // while it is played back, each word that is reached gets to play
  const reached = playing ? state.opened.at(-1) : undefined
  useEffect(() => { if (once(reached?.scene)) setTake(n => n + 1) }, [reached?.key])   // eslint-disable-line react-hooks/exhaustive-deps

  const applied = useRef(JSON.stringify({ ...withPicks(addUp(rows, [])), take: 0 }))
  useEffect(() => {
    if (summary === applied.current) return
    applied.current = summary
    latest.current.controls.apply(JSON.parse(summary))
  }, [summary])
  // never urgent, or fifty letters in a row without a rest are too many updates for React, and it drops one
  useEffect(() => { startTransition(() => latest.current.onWrite?.(doc.text, active)) }, [doc, active])
  const reset = useRef(controls.reset), forecast = useRef(false)
  useEffect(() => {
    if (reset.current !== controls.reset) {
      setActive([])
      // weather picked in the text keeps the color, as it does before the writing starts
      if (!forecast.current) setPicked(undefined)
      setMade(undefined)
    }
    forecast.current = false
    reset.current = controls.reset
  }, [controls.reset])

  const swap = (at: number, from: string, to: string) => setDoc(doc => splice(doc, at, at + from.length, to))
  // another city, in the same spots
  const cities = useRef({ here: controls.here, place: controls.place })
  useLayoutEffect(() => {
    const was = cities.current, now = cities.current = { here: controls.here, place: controls.place }
    for (const name of ['here', 'place'] as const) {
      const from = was[name], to = now[name], lead = leads[name]
      if (from && to && from !== to) setDoc(doc => {
        const at = doc.text.indexOf(lead + from) + lead.length
        return at < lead.length ? doc : splice(doc, at, at + from.length, to)
      })
    }
  }, [controls.here, controls.place])

  // the word that offers the lights says what a click will do, whatever switched them last
  useLayoutEffect(() => {
    if (!latest.current.controls.lights) return
    const offered = latest.current.doc.text.match(/turn the pixels \p{L}+, or go (?=(dark|light)\b)/u), to = controls.light ? 'dark' : 'light'
    if (offered && offered[1] !== to) swap(offered.index! + offered[0].length, offered[1], to)
  }, [controls.light])

  function play(word: Word, typed = false) {
    if (word.scene === 'place') { if (!typed) latest.current.controls.travel?.(); return }
    const lamps = (on: string[]) => on.filter(key => everything().flat().some(word => word.key === key && word.light !== undefined))
    if (arranging && word.format === 'clear') { if (!typed || word.word.includes(' ')) clear(root.current!); return }
    if (word.scene === 'pixels') { setActive(on => [...lamps(on), word.key]); latest.current.controls.shuffle(); return }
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
    const again = once(word.scene) && !word.format && !word.color
    if (again) setTake(n => n + 1)
    const start = word.end - word.word.length
    const offer = !typed && !lit && latest.current.controls.setSky ? offerAt(latest.current.doc.text.slice(0, start), word.word) : undefined
    if (offer) {
      if (offer.sky) { forecast.current = true; latest.current.controls.setSky!(offer.sky) }
      else if (offer.scene) {
        // one canvas at a time
        setActive(on => on.filter(key => !everything().flat().some(other => other.key === key && !other.color && other.scene! in fieldPatterns)))
        setMade(offer.scene)
      } else {
        // one color at a time
        setActive(on => on.filter(key => !everything().flat().some(other => other.key === key && other.color)))
        setPicked(word.color)
      }
      swap(start, word.word, offer.next)
      return
    }
    setActive(on => {
      const rest = on.filter(key => key !== word.key && key !== '-' + word.key)
      if (!lit || typed || again) return [...rest, word.key]
      // still on without being asked for, so it came with a reset
      return standing(everything(), rest, begin).includes(word.key) ? [...rest, '-' + word.key] : rest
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
  function keep(next: string, typing?: number, back?: boolean) {
    const { doc, active, left } = latest.current
    const were = rowsIn(doc.text).flat(), are = new Set(rowsIn(next).flat().map(word => word.key))
    const names = new Map<string, string>(), gone: Word[] = []
    // undoing a deletion gives the word its place back
    if (back) for (const { key } of left) { if (are.has(before(key)) && !were.some(word => word.key === before(key))) names.set(key, before(key)) }
    // undoing the word itself, or writing on until sea is season, doesn't leave anything
    else if (typing === undefined || next.length < doc.text.length) for (const word of were) {
      if (!word.scene || are.has(word.key) || !active.includes(word.key)) continue
      const key = word.key + '~' + (left.filter(other => before(other.key) === word.key).length + 1)
      names.set(word.key, key)
      gone.push({ ...word, key })
    }
    if (!names.size) return
    setLeft([...left.filter(word => !names.has(word.key)), ...gone])
    setActive(active.map(key => names.get(key) ?? key).filter((key, i, all) => all.lastIndexOf(key) === i))
  }
  useLayoutEffect(() => editable(root.current!, () => latest.current.doc, (next, typing, back) => {
    keep(next.text, typing, back)
    latest.current.doc = next
    // a word that was deleted can be written again
    if (finished.current && !read().flat().some(word => word.key + word.end === finished.current)) finished.current = ''
    setDoc(next)
    setGrowing(typing)
  }, (end, added, follows) => {
    clearTimeout(pause.current)
    // a space finishes a word, and a letter finishes a mark like ( that opens one. # may still become a color.
    // What was there before stays as it was
    if (follows && (/^[^\p{L}\p{N}]$/u.test(added) || /[^\p{L}\p{N}\s#]\p{L}$/u.test(latest.current.doc.text.slice(0, end)))) playAt(end - 1)
    pause.current = setTimeout(() => { setGrowing(undefined); playAt(end) }, 260)
  }, () => setDrawn(n => n + 1), ''), [drawn])   // eslint-disable-line react-hooks/exhaustive-deps

  return <><div key={drawn} ref={root} className="lab-story bio-page" data-story contentEditable={!reading} suppressContentEditableWarning
    role={reading ? undefined : 'textbox'} aria-multiline={reading ? undefined : true} aria-label={reading ? undefined : 'Editable text'} spellCheck={false}>
    {rows.map((row, i) => <p key={doc.ids[i]}>
      {row.length > 1 || row[0].word ? row.flatMap((word, k): ReactNode[] => {
        if (!works(word) || reading && word.format === 'clear') return [word.word]
        // the same element before and after it lights up, so the caret stays where it is
        if (word.end === (playing ? typing : growing)) return [<span key={k}>{word.word}</span>]
        const ink = inkOf(word)
        return [<span key={k} role="button" className="word-action" data-picture={word.scene} data-quiet={word.scene === 'format' || word.scene === 'lights' || word.scene === 'place' || undefined} data-key={word.key} aria-pressed={state.lit.includes(word.key)}
          style={{ '--word-color': ink ? controls.light ? forLight(ink) : forDark(ink) : borrows.has(word.scene!) ? 'var(--award)' : 'var(--ink)', ...(word.scene === 'format' && ink && { '--quiet': 'var(--word-color)' }) } as CSSProperties}
          onClick={() => play(word)}>{word.word}</span>]
      }) : !playing && <br />}
      {playing && i === rows.length - 1 && <span className="replay-caret" />}
    </p>)}
  </div>
    {!reading && <BlockCaret key={'caret ' + drawn} root={root} />}
  </>
}
