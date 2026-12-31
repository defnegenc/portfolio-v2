import { useEffect, useRef, type RefObject } from 'react'
import { MAX_POINTS, MAX_STROKES, type Stroke } from './share'

// Positions are fractions of the canvas. Only events over the art enter the
// link. A move over the writing, a button or another letter ends the stroke.
const unit = (n: number) => Math.round(Math.min(1, Math.max(0, n)) * 1023)
// Reserve a quarter of the coordinate range for each side of the paper.
// A desktop sweep then fits in a narrow phone margin instead of disappearing.
function paperEdges(page: HTMLElement, canvas: HTMLCanvasElement) {
  const sheet = page.querySelector('.bio-page')?.parentElement?.getBoundingClientRect()
  if (!sheet) return
  const rect = canvas.getBoundingClientRect()
  return [(sheet.left - rect.left) / rect.width, (sheet.right - rect.left) / rect.width]
}
function project(x: number, from: number[], to: number[]) {
  const i = x < from[0] ? 0 : x > from[1] ? 2 : 1
  const a = from[i - 1] ?? 0, b = to[i - 1] ?? 0
  return b + (x - a) / Math.max(0.001, (from[i] ?? 1) - a) * ((to[i] ?? 1) - b)
}
const margins = [0.25, 0.75]

type Draft = { persistent?: boolean; at: number; row: number; key?: string; points: number[] }
export function useGestures(page: RefObject<HTMLElement | null>, text: string, enabled: boolean, key?: string, persistent = false) {
  const strokes = useRef<Draft[]>([])
  const previous = useRef('')
  useEffect(() => {
    const root = page.current
    if (!enabled || !root) return
    const saved = strokes.current
    // Replacing the sample or clearing the page also forgets its drawing.
    const old = previous.current
    if (!text.startsWith(old)) {
      let same = 0
      while (same < text.length && text[same] === old[same]) same++
      while (saved.length && saved.at(-1)!.at > same) saved.pop()
    }
    previous.current = text
    if (!text.trim()) return
    let current: Draft | undefined, last = 0
    let count = saved.reduce((n, s) => n + s.points.length, 0)
    const end = () => { current = undefined }
    const move = (event: PointerEvent) => {
      const canvas = event.target
      if (!event.isPrimary || !(canvas instanceof HTMLCanvasElement)) return
      if (canvas.dataset.chess) return
      const elapsed = event.timeStamp - last
      if (current && elapsed < 33 && current.points.length > 1) return
      const rect = canvas.getBoundingClientRect()
      if (!rect.width || !rect.height) return
      const rawX = (event.clientX - rect.left) / rect.width
      const edges = paperEdges(root, canvas)
      const x = unit(edges ? project(rawX, edges, margins) : rawX)
      const y = unit((event.clientY - rect.top) / rect.height)
      if (!current || elapsed > 1000) {
        const row = canvas.closest('article p')
        const index = row ? Array.from(row.parentElement!.children).indexOf(row) : -1
        current = { persistent, at: text.length, row: index, key, points: [] }
        saved.push(current)
      }
      // One integer per sample. Top bits are the delay in 10 ms ticks.
      const delay = current.points.length ? Math.max(1, Math.round(elapsed / 10)) : 0
      current.points.push((delay << 20) | (x << 10) | y)
      last = event.timeStamp
      count++
      while (saved.length > MAX_STROKES || count > MAX_POINTS) {
        if (saved.length === 1) { saved[0].points.shift(); count-- }
        else count -= saved.shift()!.points.length
      }
    }
    const events = new AbortController(), options = { capture: true, signal: events.signal }
    // A rank or file may move to another margin on replay. Record board addresses.
    root.addEventListener('chess-pick', e => {
      const square = (e as CustomEvent<number>).detail
      if (!Number.isInteger(square) || square < 0 || square > 64) return
      end()
      saved.push({ persistent: true, at: text.length, row: -1, key, points: [(1023 << 10) | (900 + square)] })
      count++
      while (saved.length > MAX_STROKES || count > MAX_POINTS) count -= saved.shift()!.points.length
    }, options)
    root.addEventListener('pointerdown', move, options)
    root.addEventListener('pointermove', move, options)
    root.addEventListener('pointerout', end, options)
    root.addEventListener('pointercancel', end, options)
    root.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') end() }, options)
    return () => events.abort()
  }, [page, text, enabled, key, persistent])

  return (on?: string[]): Stroke[] | undefined => {
    const saved = strokes.current.filter(s => s.points.length > 1 || s.persistent && s.points.length === 1)
    return saved.length ? saved.map(s => [s.at, s.row, s.key && on ? on.indexOf(s.key) : -1, s.points]) : undefined
  }
}

// Long pauses between samples count as a brief hold.
const interval = (point: number) => Math.min(250, (point >>> 20) * 10)

// Insert rests in the typing rhythm. A gesture just after a word waits for
// its following space so the word has actually switched the canvas on.
export function score(text: string, times: number[], ends: number[], strokes: Stroke[]) {
  const cues: { start: number; end: number; row: number; pick: number; points: number[] }[] = []
  let shift = 0, n = 0
  for (const [at, row, pick, points] of strokes) {
    const bound = at + (/\S/.test(text[at - 1]) && /[\s.,!?]/.test(text[at] ?? '') ? 1 : 0)
    while (n < ends.length && ends[n] <= bound) times[n++] += shift
    const start = Math.max(times[n - 1] ?? 0, cues.at(-1)?.end ?? 0) + 180
    const duration = points.reduce((sum, pt, i) => sum + (i ? interval(pt) : 0), 0)
    const end = start + duration + 140
    cues.push({ start, end, row, pick, points })
    shift += end - start + 180
  }
  while (n < times.length) times[n++] += shift
  return cues
}

// Replay through the same field input as a live hand, without generating
// mouse events on the reader's page. Their own hand always has priority.
export function player(page: HTMLElement, cues: ReturnType<typeof score>, choose: (index: number) => void, keys?: string[]) {
  let canvas: HTMLCanvasElement | null = null
  let index = 0, point = 0, next = 0, ready = false, local = false
  const release = () => {
    canvas?.dispatchEvent(new CustomEvent('field-pointer', { detail: null }))
    canvas = null
  }
  const take = (event: PointerEvent) => {
    if (event.target instanceof HTMLCanvasElement) { release(); local = true }
  }
  const leave = (event: PointerEvent) => { if (event.target instanceof HTMLCanvasElement) local = false }
  const events = new AbortController(), options = { capture: true, signal: events.signal }
  page.addEventListener('pointermove', take, options)
  page.addEventListener('pointerdown', take, options)
  page.addEventListener('pointerout', leave, options)
  page.addEventListener('pointercancel', leave, options)
  return {
    step(elapsed: number) {
      const cue = cues[index]
      if (!cue || elapsed < cue.start - 120) return
      if (!ready) {
        ready = true
        choose(cue.pick)
        next = cue.start
      }
      if (elapsed >= next && point < cue.points.length) {
        const target = cue.row < 0 ? page : page.querySelector('article')?.children[cue.row]
        if (!local) canvas = target?.querySelector('canvas') ?? null
        // A slow frame can reach the first point before the editor commits Glitch.
        // Keep the point pending, but never stall playback on a stale link.
        const key = keys?.[cue.pick]
        if (!local && !point && cue.row < 0 && key && /^glitch(?:es|s)?#/i.test(key) &&
          canvas?.dataset.glitch !== key && elapsed < cue.end + 600) return
        const chess = key?.toLowerCase().startsWith('chess#') && cue.points.length === 1 && (cue.points[0] >> 10) === 1023
        if (chess && !local && !canvas?.dataset.chess && elapsed < cue.end + 600) return
        const edges = canvas && cue.row < 0 ? paperEdges(page, canvas) : undefined
        while (point < cue.points.length && elapsed >= next) {
          const value = cue.points[point++]
          const savedX = ((value >>> 10) & 1023) / 1023, y = (value & 1023) / 1023
          const x = edges ? project(savedX, margins, edges) : savedX
          if (chess) canvas?.dispatchEvent(new CustomEvent('chess-replay', { detail: (value & 1023) - 900 }))
          else canvas?.dispatchEvent(new CustomEvent('field-pointer', { detail: { x, y } }))
          if (point < cue.points.length) next += interval(cue.points[point])
        }
      }
      if (elapsed >= cue.end) {
        release()
        index++
        point = 0
        ready = false
        choose(-1)
      }
    },
    stop() { events.abort(); release() },
  }
}
