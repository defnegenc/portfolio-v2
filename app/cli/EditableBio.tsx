'use client'

import { startTransition, useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { FieldProps } from '@/components/asciiField'
import { forDark, forLight } from '@/components/color'
import { prompt, useExamples } from '../word2visual/examples'
import { fontNames, paperFont } from './paperFont'
import './paper-fonts.css'
import BlockCaret from './BlockCaret'
import { fieldPatterns } from '../word2visual/patterns'
import { once, passing, spread } from '../word2visual/story'
import { clear, editable, lines, makeDoc, type Doc } from '../word2visual/typing'
import { fallsWith, moves, ownColor, parseStory, cueTint, tintable } from '../word2visual/words'

/** One canvas a word has opened. */
export type Opened = { key: string; word: string; look: FieldProps; scene?: string; /** exaggerated, as in timemaxxing */ max?: boolean }
/** What the words that are switched on add up to. Nothing on means the canvas that was there before. */
export type CanvasState = { flickering?: boolean; alive?: boolean; exposure?: number; tremor?: string; blackout?: boolean; glitch?: string; lit: string[]; opened: Opened[]; /** how often a canvas that plays once was asked for */ take?: number; color?: string; spectrum?: true | 'mixed' | 'red'; hard?: boolean; reverse?: boolean; invert?: boolean; /** what is on the canvas falls */ fall?: boolean; pace: number; light?: boolean; /** how big the pixels are */ zoom: number; /** how far apart the pixels are */ apart: number
  /** how many steps the page was moved. Two to a side is as far as it goes, and one up */
  x: number; y: number }
export type CanvasWords = {
  light: boolean
  apply: (state: CanvasState) => void
  shuffle: () => void
}
type Word = ReturnType<typeof parseStory>[number][number] & { end: number; key: string; /** it has a color of its own, like fire */ own?: boolean; tint?: string }
const tempo: Record<string, (pace: number) => number> = { stop: () => 0, go: () => 1, hard: p => Math.max(8, p), calm: p => p, fast: p => Math.max(p, Math.min(8, (p || 1) * 1.8)), slow: p => Math.min(p || 1, Math.max(0.1, (p || 1) / 1.8)) }
const sizes: Record<string, number> = { big: 2, small: -2, bigger: 1, smaller: -1 }
const within = (least: number, value: number, most: number) => Math.max(least, Math.min(most, value))
// these add up, so each click on one is one more
const toggles = (format?: string) => format === 'reverse' || format === 'invert'
const intensity = (f?: string) => f === 'raise' || f === 'lower'
const treatment = (f?: string) => intensity(f) || f === 'tremor' || f === 'alive' || f === 'flickering'
const adds = (format = '') => intensity(format) || toggles(format) || format === 'fast' || format === 'slow' || format in sizes || format in moves || spread(1, format) !== 1
const works = ({ scene, format }: Partial<Word>) => scene && scene !== 'site' && (scene !== 'format' || treatment(format) || toggles(format) || format === 'dead' || format === 'fall' || format === 'reset' || format === 'rainbow' || format === 'mixed' || format! in tempo || format! in sizes || format === 'clear' || format! in moves || spread(1, format!) !== 1)

// every word with its place in the text
// A maxxing word goes by the name of the word inside it, so what that started carries on.
function rowsOf(text: string, caret?: number): Word[][] {
  let at = 0
  const seen = new Map<string, number>()
  // Complete font commands belong to the paper. Keep Times and Fragment
  // from replacing the open scene when the full name is present.
  const names = Array.from(text.matchAll(fontNames))
  return parseStory(lines(text), true, caret).map(words => {
    const placed = words.map((part, i) => {
      const word = part, name = word.word.slice(0, word.stem).toLowerCase(), n = seen.get(name) ?? 0
      if (word.scene) seen.set(name, n + 1)
      const start = at
      at += word.word.length
      const command = names.some(match => start >= match.index && at <= match.index + match[0].length)
      return { ...word, scene: command ? undefined : word.scene, tint: cueTint(words, i),
        own: ownColor(words, i) || !!fieldPatterns[word.scene!]?.operator || word.scene === 'Warmth' || word.scene === 'Growth' || word.scene === 'Wheat', key: name + '#' + n, end: at }
    })
    at++
    return placed
  })
}
/* Keep deleted words under their own keys for undo and replay. The lights stay
   the way they were left. "Goes hard" only applies while it is still on the page. */
const deleted = (key: string) => /#\d+~\d+$/.test(key), before = (key: string) => key.replace(/(?:maxxing)?(#\d+)~\d+$/, '$1')
const deletedIn = (on: string[]) => [...new Set(on.filter(deleted))].flatMap(key => rowsOf(key.slice(0, key.lastIndexOf('#'))).flat().filter(word => word.scene).slice(0, 1).map(word => ({ ...word, key })))
/* A text-only link follows the same punctuation rules as typing, even before the first scene. */
function everyWord(text: string) {
  return rowsOf(text).flat().filter(word =>
    works(word) && word.format !== 'clear' && !passing(word.word, text, word.end)
  ).map(word => word.key)
}
// "stop the rain" is about the rain, but a canvas asked for later on starts moving again
const stopped = (words: Word[], at: number) => words[at - 2]?.format === 'stop' && (/^\s+(the|this|that|all|all the|all this)\s+$/i.test(words[at - 1].word) || /^\s+$/.test(words[at - 1].word) && /ing$|^rain$/i.test(words[at].word))
// The same bound hue drives both a word and the scene it opens.
const inkOf = (word: Word) => word.color ?? word.tint ?? word.ink ?? (word.scene! in fieldPatterns ? fieldPatterns[word.scene!].color : undefined)

/* Which words count, in order. Reset switches off everything before it. */
function standing(rows: Word[][], active: string[]) {
  const formats = new Map(rows.flat().map(word => [word.key, word.format]))
  let on: string[] = []
  for (const key of active) {
    const format = formats.get(key)
    // Remove the boost before adding up the speeds, so "calm down" restores
    // the original pace, including any slower or faster words around it.
    if (format === 'hard' || format === 'calm' || format === 'go' || format === 'stop') {
      if (deleted(key) && (format === 'hard' || format === 'calm')) continue
      on = on.filter(k => formats.get(k) !== 'hard' && formats.get(k) !== 'calm')
    }
    if (format === 'reset') on = [key]
    else if (adds(format)) on = [...on, key]
    else on = [...on.filter(k => k !== key), key]
  }
  return on
}

function addUp(rows: Word[][], active: string[], taken?: boolean): CanvasState {
  const words = rows.flat(), state: CanvasState = { lit: [], opened: [], pace: 1, zoom: 1, apart: 1, x: 0, y: 0 }
  // sizes and speeds add up, but there is one color and one canvas at a time
  const showing = new Map<string, string>()
  let symbolScale = 1
  let boostInk: string | undefined, bound = false
  for (const key of active) {
    const word = words.find(w => w.key === key && works(w))
    if (!word) continue
    const { scene, format, times } = word, light = taken && deleted(key) ? undefined : word.light
    if (scene === 'lights' && light === undefined) continue
    if (format === 'reset') { showing.set(key, key); continue }
    if (word.symbolScale) symbolScale = word.symbolScale
    const slot = word.color ? 'color' : format === 'rainbow' || format === 'mixed' ? 'spectrum'
      : scene === 'lights' ? 'lights' : !format ? 'canvas' : format === 'hard' ? 'hard'
      : format === 'go' || format === 'stop' ? 'playback' : format === 'fall' ? 'fall' : key
    // Suspend the field without changing the author's theme or the earlier scene.
    if (treatment(format)) continue
    if (format === 'dead') {
      if (!deleted(key)) { state.blackout = true; showing.set('blackout', key) }
      continue
    }
    if (state.blackout) {
      if (word.color === '#000000') continue
      if (slot === 'canvas' || slot === 'color' || slot === 'spectrum' || light === true) {
        delete state.blackout
        showing.delete('blackout')
      }
    }
    // A tear modifies the visible surface without opening a new canvas.
    if (scene === 'Glitch') {
      if (!deleted(key)) { state.glitch = key; showing.set('glitch', key) }
      continue
    }
    if (slot === 'canvas') { delete state.glitch; showing.delete('glitch') }
    showing.set(slot, key)
    if (toggles(format)) {
      if ((times ?? 1) % 2) state[format] = !state[format]
      continue
    }
    if (format === 'fall') { state.fall = true; continue }
    if (word.color) {
      bound = false
      state.color = word.color
      if (state.spectrum === true) { delete state.spectrum; showing.delete('spectrum') }
    }
    else if (format === 'rainbow') { state.spectrum = true; delete state.color; showing.delete('color') }
    else if (format === 'mixed') state.spectrum = 'mixed'
    else if (scene === 'lights') state.light = light
    else if (format && spread(1, format) !== 1) state.apart = spread(state.apart, format, times)
    else if (format) {
      if (format === 'hard') { state.hard = true; boostInk = word.ink }
      if (times && format in tempo) state.pace = within(0.02, (state.pace || 1) * (format === 'fast' ? times : 1 / times), 60)
      else if (times) state.zoom = within(0.7, state.zoom * (format === 'bigger' ? times : 1 / times), 1000)
      else if (format in tempo) state.pace = tempo[format](state.pace)
      else if (format in moves) {
        state.x = within(-2, state.x + (format === 'right' ? 1 : format === 'left' ? -1 : 0), 2)
        state.y = within(-1, state.y + (format === 'down' ? 1 : format === 'up' ? -1 : 0), 8)
      }
      else if (format in sizes) state.zoom = within(0.7, state.zoom * 1.6 ** sizes[format], 1000)
    } else if (scene === 'pixels') { state.opened = []; showing.delete('canvas') }
    else {
      // evening turns the lights off along with its canvas
      if (light !== undefined) { state.light = light; showing.set('lights', key) }
      if (word.tint) {
        if (state.color !== word.tint) showing.delete('color')
        state.color = word.tint
        if (state.spectrum === true) { delete state.spectrum; showing.delete('spectrum') }
      } else if ((bound || word.own) && state.color) { delete state.color; showing.delete('color') }
      bound = !!word.tint
      // blood is always red, also after a rainbow
      if (scene === 'Blood' && state.spectrum) { delete state.spectrum; showing.delete('spectrum') }
      const { inline, ...look } = fieldPatterns[scene!]
      if (!state.pace && !stopped(words, words.indexOf(word))) {
        state.pace = 1
        showing.delete('playback')
      }
      // falling is about one canvas, so the next one stays where it is
      if (state.fall && words[fallsWith(words, words.findIndex(w => w.key === showing.get('fall')))] !== word) {
        delete state.fall
        showing.delete('fall')
      }
      state.opened.push({ key, word: word.word, scene, max: word.max, look: { ...look, color: inkOf(word), rest: Math.min(0.18, look.rest ?? 0.18), repeat: word.chars, goes: times } })
    }
  }
  // Repeat clicks compound the tempo, but apply the loud size only once.
  state.zoom = Math.min(1000, state.zoom * symbolScale)
  if (boostInk) {
    state.color = boostInk
    state.spectrum = 'red'
    showing.delete('color')
    showing.delete('spectrum')
  }
  // A beat on its own, or through the ones and zeros already on the page.
  const last = state.opened.at(-1)
  if (state.hard && (!last || last.scene === 'Code' && !last.look.repeat)) {
    const { inline, ...look } = fieldPatterns.Pulse
    state.opened.push({ key: showing.get('hard')!, word: last?.word ?? '', scene: 'Pulse', max: last?.max, look })
  }
  // Direction belongs to the selected phrase, so it cannot leak into the next scene.
  if (last?.scene === 'TimeBack' || last && words.find(w => w.key === last.key)?.backwards) state.reverse = !state.reverse
  // A step after the selected scene acts on it. Before it, bind only
  // through adjacent modifiers and horizontal whitespace on this line.
  const lastAt = last ? active.lastIndexOf(last.key) : -1
  const prefix = new Set<string>()
  if (last) {
    const row = rows.find(row => row.some(w => w.key === last.key)) ?? []
    for (let i=row.findIndex(w => w.key === last.key)-1; i>=0; i--) {
      const w=row[i]
      if (treatment(w.format)) prefix.add(w.key)
      else if (w.word.toLowerCase()==='cold' && /^[ \t]+$/.test(row[i+1]?.word??'') && row[i+2]?.tint) continue
      else if (/^[ \t]+warm[ \t]+$/i.test(w.word) && row[i+1]?.tint) continue
      else if (!w.color && !/^[ \t]+$/.test(w.word)) {
        // In “hi dim god” the step already belongs to hi.
        if (w.scene && w.scene in fieldPatterns) prefix.clear()
        break
      }
    }
  }
  active.forEach((key,i) => {
    if (deleted(key) || (i<lastAt && !prefix.has(key))) return
    const f=words.find(w=>w.key===key)?.format
    if (!treatment(f)) return
    if (f==='flickering') { state.flickering=true; showing.set(f,key); return }
    if (f==='alive') { state.alive=true; showing.set('alive',key); return }
    if (f==='tremor') state.tremor=key
    else state.exposure=within(-2,(state.exposure??0)+(f==='raise'?1:-1),2)
    showing.set(f==='tremor'?'tremor':key,key)
  })
  state.lit = [...showing.values()]
  return state
}

/** Text that plays on a canvas. Finishing a word switches it on, and clicking it does it again. */
export default function EditableBio({ start, autoFocus, controls, on: sent, taken, reading, upTo, cue, onWrite }: {
  start: string; autoFocus: boolean; controls: CanvasWords
  /** the words that are on to begin with, when the text was written somewhere else. A text to read that doesn't say has all of them on */
  on?: string[]
  /** from a link made when deleting a word took its lights back */
  taken?: boolean
  /** only to be read and played with */
  reading?: boolean
  /** how much of it has been typed so far, while it is played back */
  upTo?: number
  /** The canvas the author was drawing on during a replay. */
  cue?: string
  onWrite?: (text: string, on: string[]) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const [doc, setDoc] = useState(() => makeDoc(start))
  const [started, setStarted] = useState(false)
  const begin = () => setStarted(true)
  const example = useExamples(!reading && !started && !doc.text)
  useEffect(() => { if (autoFocus) root.current!.focus({ preventScroll: true }) }, [autoFocus])
  // the words that are on, in the order they were switched on
  const [already] = useState(() => sent ?? (reading ? everyWord(start) : []))
  const [active, setActive] = useState(already)
  // the ones among them that were deleted
  const [left, setLeft] = useState(() => deletedIn(already))
  // where the caret is, while the word before it may still be growing
  const [growing, setGrowing] = useState<number>()
  const [drawn, setDrawn] = useState(0)
  const [take, setTake] = useState(0)
  const latest = useRef({ doc, controls, onWrite, active, left, state: undefined as CanvasState | undefined })
  Object.assign(latest.current, { doc, controls, onWrite, active, left })
  // Isolation lasts one edit. The black field has its own, longer lifetime.
  const [isolated, isolate] = useState<string>()
  const finished = useRef('')
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)
  // where the writing stopped, until the word before it had its turn
  const due = useRef<number>(undefined)
  // where the last letter was typed, or taken back
  const wrote = useRef<number>(undefined), took = useRef(0)
  // where the last edit was, for a word that is halfway to maxxing
  const edge = useRef<number>(undefined)
  const read = () => rowsOf(latest.current.doc.text, edge.current)
  const everything = () => [...read(), latest.current.left]
  const playing = upTo !== undefined, rows = playing ? rowsOf(doc.text.slice(0, upTo), upTo) : read()
  // while it is played back, a word comes on once the next letter shows that it was finished
  const typing = upTo === doc.text.length ? undefined : upTo
  // The word inside a maxxing one is on from the first m, and grows once the rest is there.
  const grows = new Set(playing ? rowsOf(doc.text).flat().filter(word => word.max).map(word => word.key) : [])
  const typed = playing && rows.flat().filter(word => word.end < (typing ?? Infinity) && !word.part || (word.part || word.max) && grows.has(word.key)).map(word => word.key)
  /* Each word gets its turn as it is typed, even when another one was clicked
     later. What was sent, in the order it was left in, comes back at the end. */
  const turns = typed ? [...active.filter(deleted), ...typed.filter(key => active.includes(key))] : active
  if (typed && cue && turns.includes(cue)) turns.push(cue)
  // A finished example plays through the same parser as a word you wrote.
  const known = example ? rowsOf(example) : [...rows, left]
  const on = example ? known.flat().map(word => word.key) : standing(known, turns)
  const state = addUp(known, on, taken)
  const alone = playing
    ? rows.flat().find(w => w.format === 'dead' && state.blackout && state.lit.includes(w.key) && upTo - w.end <= 1)?.key
    : isolated
  useLayoutEffect(() => {
    if (!alone || reading) return
    const editor = root.current!
    const events = new AbortController()
    const options = { capture: true, signal: events.signal }
    // Keep focus and the browser's selection through the entire dismissal click.
    window.addEventListener('pointerdown', e => {
      e.preventDefault()
      e.stopImmediatePropagation()
    }, options)
    window.addEventListener('click', e => {
      e.preventDefault()
      e.stopImmediatePropagation()
      isolate(undefined)
      editor.focus({ preventScroll: true })
    }, options)
    window.addEventListener('keydown', e => {
      if (['Escape', 'Tab', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Home', 'End', 'Delete', 'Backspace'].includes(e.key)) isolate(undefined)
    }, options)
    return () => events.abort()
  }, [alone, reading])
  latest.current.state = state
  const summary = JSON.stringify({ ...state, take })
  // while it is played back, each word that is reached gets to play
  const reached = playing ? state.opened.at(-1) : undefined
  useEffect(() => { if (once(reached?.scene)) setTake(n => n + 1) }, [reached?.key])   // eslint-disable-line react-hooks/exhaustive-deps

  const applied = useRef(JSON.stringify({ ...addUp(rows, [], taken), take: 0 }))
  useEffect(() => {
    if (summary === applied.current) return
    applied.current = summary
    latest.current.controls.apply(JSON.parse(summary))
  }, [summary])
  // never urgent, or fifty letters in a row without a rest are too many updates for React, and it drops one
  useEffect(() => { startTransition(() => latest.current.onWrite?.(doc.text, active)) }, [doc, active])

  // Ordinary deletions leave their effects playing. Clear starts a fresh canvas,
  // with the previous effects kept only as long as this edit is in the history.
  const cleared = useRef(new WeakMap<Doc, { active: string[]; left: Word[] }>())
  function clearPage() {
    const { active, left } = latest.current
    clear(root.current!)
    cleared.current.set(latest.current.doc, { active, left })
    setActive([])
    setLeft([])
  }

  function play(word: Word, typed = false) {
    const state = latest.current.state!
    const lamps = (on: string[]) => on.filter(key => everything().flat().some(word => word.key === key && word.light !== undefined))
    if (word.format === 'clear') { if (!typed || word.word.includes(' ')) clearPage(); return }
    if (word.scene === 'pixels') { setActive(on => [...lamps(on), word.key]); latest.current.controls.shuffle(); return }
    if (typed && passing(word.word, latest.current.doc.text, word.end)) return
    if (word.format === 'dead' && !reading) {
      if (typed && took.current) return
      isolate(word.key)
      finished.current = word.key + word.end
    }
    const lit = state.lit.includes(word.key), more = lit && adds(word.format)
    // writing on after a word that was clicked a few times leaves it at that
    if (typed && more) return
    // the canvas is already playing, and only grows
    const grows = typed && lit && word.max
    if (!grows && (word.format === 'hard' && once(state.opened.at(-1)?.scene) || !word.format && !word.color && word.scene !== 'lights' && (once(word.scene) || lit && !typed && word.scene !== 'Glitch'))) setTake(n => n + 1)
    setActive(on => more ? [...on, word.key] : [...on.filter(key => key !== word.key), word.key])
  }
  function playAt(end: number) {
    const word = read().flat().find(word => word.end === end && works(word) && !word.part)
    // once is enough: the space after a word doesn't do it a second time
    if (word && finished.current !== word.key + word.end) play(word, true)
    finished.current = word ? word.key + word.end : ''
  }

  // a word gets its color and its canvas together, so one never comes without the other
  useEffect(() => {
    if (growing !== undefined || due.current === undefined) return
    const end = due.current
    due.current = undefined
    // going back to a word that is on already doesn't do it again
    const word = took.current ? read().flat().find(word => word.end === end) : undefined
    if (!word || !latest.current.active.includes(word.key)) playAt(end)
  }, [growing])   // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => clearTimeout(pause.current), [])
  function rest(end: number) {
    clearTimeout(pause.current)
    due.current = end
    pause.current = setTimeout(() => setGrowing(undefined), 260)
  }

  function keep(next: string, typing?: number, back?: boolean) {
    const { doc, active, left } = latest.current
    const were = read().flat()
    let at = 0
    while (at < next.length && next[at] === doc.text[at]) at++
    edge.current = typing ?? at
    const now = rowsOf(next, edge.current).flat(), are = new Set(now.map(word => word.key))
    const names = new Map<string, string>(), gone: Word[] = []
    // Shortening “time travel” to “time trave” leaves a complete forward
    // cue. Keep its place in the playback order, including on undo.
    for (const word of were) {
      if (!active.includes(word.key) || are.has(word.key) || !(word.scene === 'TimeBack' || word.scene === 'Time')) continue
      const cue = now.find(w => (w.scene === 'Time' || w.scene === 'TimeBack') && w.end - w.word.length === word.end - word.word.length)
      if (cue) names.set(word.key, cue.key)
    }
    // undoing a deletion gives the word its place back
    if (back) for (const { key } of left) { if (are.has(before(key)) && !were.some(word => word.key === before(key))) names.set(key, before(key)) }
    // undoing the word itself, or writing on until sea is season, doesn't leave anything
    else if (typing === undefined || next.length < doc.text.length) for (const word of were) {
      if (!word.scene || names.has(word.key) || are.has(word.key) || !active.includes(word.key)) continue
      const key = (word.max ? word.key.replace(/(?=#\d+$)/, 'maxxing') : word.key) + '~' + (left.filter(other => before(other.key) === word.key).length + 1)
      names.set(word.key, key)
      gone.push({ ...word, key })
    }
    if (!names.size) return
    setLeft([...left.filter(word => !names.has(word.key)), ...gone])
    const renamed = new Set(names.values())
    setActive(active.filter(key => !renamed.has(key)).map(key => names.get(key) ?? key))
  }
  useLayoutEffect(() => editable(root.current!, () => latest.current.doc, (next, typing, back) => {
    begin()
    isolate(undefined)
    const restore = back && cleared.current.get(latest.current.doc)
    if (restore || cleared.current.has(next)) edge.current = undefined
    if (restore) { setActive(restore.active); setLeft(restore.left) }
    else if (cleared.current.has(next)) { setActive([]); setLeft([]) }
    else keep(next.text, typing, back)
    // a few letters that were typed by mistake and taken back are still part of writing the word
    const before = latest.current.doc.text, last = wrote.current
    const fixed = typing === undefined && !back && last && took.current < 3 && next.text === before.slice(0, last - 1) + before.slice(last) ? last - 1 : undefined
    wrote.current = typing ?? fixed
    // Enter finishes a pending word just like a space, even before the typing pause.
    if (fixed === undefined && typing === undefined) {
      const end = due.current
      const lineBreak = end !== undefined && !back && next.text === before.slice(0, end) + '\n' + before.slice(end)
      if (!lineBreak) due.current = undefined
    }
    latest.current.doc = next
    // a word that was deleted can be written again
    if (finished.current && !read().flat().some(word => word.key + word.end === finished.current)) finished.current = ''
    setDoc(next)
    setGrowing(typing ?? fixed)
    took.current = fixed === undefined ? 0 : took.current + 1
    if (fixed !== undefined) rest(fixed)
  }, (end, added, follows) => {
    if (latest.current.state?.opened.at(-1)?.scene === 'Lamps')
      for (const ch of added) if (/\p{L}/u.test(ch)) root.current?.closest('main')?.dispatchEvent(new Event('lamp-letter'))
    // a space finishes a word, and a letter finishes a mark like ( that opens one. # may still become a color.
    // What was there before stays as it was
    if (follows && (/^[^\p{L}\p{N}]$/u.test(added) || /[^\p{L}\p{N}\s#]\p{L}$/u.test(latest.current.doc.text.slice(0, end)))) playAt(end - 1)
    rest(end)
  }, () => setDrawn(n => n + 1), '', (end, value) => {
    if (/^dead$/i.test(value) && read().flat().some(w => w.end === end && w.format === 'dead')) {
      took.current = 0
      playAt(end)
    }
  }), [drawn])   // eslint-disable-line react-hooks/exhaustive-deps

  return <><div key={drawn} ref={root} className="lab-story bio-page" style={{ fontFamily: paperFont(doc.text.slice(0, upTo)) }} data-story contentEditable={!reading} suppressContentEditableWarning
    onPointerDown={begin} onKeyDown={begin} onCompositionStart={() => { begin(); isolate(undefined) }}
    aria-placeholder={reading ? undefined : prompt} data-example={example || undefined}
    role={reading ? undefined : 'textbox'} aria-multiline={reading ? undefined : true} aria-label={reading ? undefined : 'Editable text'} spellCheck={false}>
    {rows.map((row, i) => <p key={doc.ids[i]}>
      {row.length > 1 || row[0].word ? row.flatMap((word, k): ReactNode[] => {
        if (!works(word) || reading && word.format === 'clear') return [word.word]
        // the same element before and after it lights up, so the caret stays where it is
        if (word.part || word.end === (playing ? typing : growing)) return [<span key={k}>{word.word}</span>]
        const ink = treatment(word.format) && state.lit.includes(word.key)
          ? state.color ?? state.opened.at(-1)?.look.color
          : state.opened.at(-1)?.key === word.key && state.color && !state.spectrum && tintable(word)
          ? state.color : inkOf(word)
        return [<span key={k} role="button" className="word-action" data-alone={alone === word.key || undefined} data-picture={word.scene} data-quiet={word.scene === 'format' || word.scene === 'lights' || undefined} data-key={word.key} aria-pressed={state.lit.includes(word.key)}
          style={{ '--word-color': ink ? controls.light ? forLight(ink) : forDark(ink) : 'var(--ink)', ...(word.scene === 'format' && ink && { '--quiet': 'var(--word-color)' }) } as CSSProperties}
          onClick={() => play(word)}>{word.word}</span>]
      }) : !playing && <br />}
      {playing && i === rows.length - 1 && <span className="replay-caret" />}
    </p>)}
  </div>
    {!reading && <BlockCaret key={'caret ' + drawn} root={root} />}
    {!reading && doc.text && <button className="clear-page" onMouseDown={event => event.preventDefault()} onClick={clearPage}>clear</button>}
  </>
}
