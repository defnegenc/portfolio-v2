import { useEffect, useRef, useState } from 'react'
import { player, score } from './gestures'
import type { Shared } from './share'
import { useKeys } from './keys'
import { lines } from './typing'
import { parseStory } from './words'

/* A poem that was sent types itself out again. Canvas strokes keep their timing.
   The typing rhythm is made up, quick within a word, with a breath after a
   sentence and a longer one between paragraphs. A word that changes the canvas
   gets a rest, long enough to see what it did. */
const LONGEST = 60_000
function rhythm(text: string) {
  let at = 500, end = 0, i = 0, before = ''
  const played = new Set<number>()
  for (const line of parseStory(lines(text), true)) {
    for (const { word, scene } of line) { end += word.length; if (scene) played.add(end) }
    end++
  }
  const times = Array.from(text, char => {
    // the letter after a word is what switches it on
    if (played.has(i - before.length)) at += 700
    at += 40 + Math.random() * 45 + (/[.!?…]/.test(before) && char === ' ' ? 420 : /[,;:]/.test(before) ? 160 : before === '\n' ? 550 : 0)
    i += char.length; before = char
    return at
  })
  return times.map(time => time * Math.min(1, LONGEST / at))
}

/** How much of the text is there so far, or undefined once it is all there. It starts by itself, unless someone prefers less motion. */
export function useReplay(shared?: Shared) {
  const on = !!shared, text = shared?.text ?? ''
  const [pick, setPick] = useState(-1)
  const [upTo, setUpTo] = useState<number | undefined>(() => on && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : undefined)
  const page = useRef<HTMLElement>(null), playing = upTo !== undefined
  const still = useRef(playing)
  still.current = playing
  // each time it starts over
  const [take, setTake] = useState(0), { heard, key, listen, mute } = useKeys(page)
  const play = () => { setTake(take => take + 1); setPick(-1); setUpTo(0) }, skip = () => setUpTo(undefined)
  // it is heard from here on, and once it is over there is only something to hear from the start
  const listenIn = async () => { await listen(); if (key.current && page.current && !still.current) play() }
  useEffect(() => {
    if (!playing) return
    // whole characters, so an emoji is never cut in half
    let end = 0
    const chars = Array.from(text), times = rhythm(text), ends = chars.map(char => end += char.length)
    // Old board picks encoded square numbers as pointer coordinates. Ignore them
    // without renumbering the other selections in a shared poem.
    const strokes = shared?.strokes?.filter(([, , pick]) => !/^chesss?#/i.test(shared.on?.[pick] ?? ''))
    const cues = score(text, times, ends, strokes ?? [])
    const hand = cues.length ? player(page.current!, cues, setPick, shared?.on) : undefined
    const finish = Math.max(times.at(-1) ?? 0, cues.at(-1)?.end ?? 0) + 1200
    let frame = 0, n = 0, start = 0, last = 0
    const step = (now: number) => {
      frame = requestAnimationFrame(step)
      // it waits while nobody is looking, and still gets there on a computer that is very slow
      if (!start) start = now
      else start += Math.max(0, now - last - 500)
      last = now
      const was = n
      while (n < times.length && times[n] <= now - start) n++
      if (n !== was) { setUpTo(ends[n - 1]); key.current?.(chars[n - 1]) }
      if (was !== n && page.current?.querySelector('canvas[data-lamps]')) {
        for (let i = was; i < n; i++) if (/\p{L}/u.test(chars[i])) page.current.dispatchEvent(new Event('lamp-letter'))
      }
      hand?.step(now - start)
      if (now - start > finish) skip()
    }
    frame = requestAnimationFrame(step)
    // Leave the canvas playable while the text is still arriving.
    const events = new AbortController(), options = { signal: events.signal, capture: true }
    window.addEventListener('click', event => {
      if ((event.target as Element).closest('nav, [data-controls], canvas')) return
      event.preventDefault(); event.stopPropagation(); skip()
    }, options)
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('dialog[open]')) skip() }, options)
    return () => { cancelAnimationFrame(frame); hand?.stop(); events.abort() }
  }, [playing, take, text, key, shared])
  // the page scrolls along with the writing
  useEffect(() => { if (playing) page.current?.querySelector('.replay-caret')?.scrollIntoView({ block: 'nearest' }) }, [playing, upTo])
  // one press is heard right away, so it is clear what was switched on
  const sound = { on: heard, press: heard ? mute : on ? listenIn : async () => { await listen(); key.current?.('a') } }
  return { upTo, cue: playing ? shared?.on?.[pick] : undefined, page, sound, again: { playing, press: playing ? skip : play } }
}
