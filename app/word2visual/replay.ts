import { useEffect, useRef, useState } from 'react'
import { useKeys } from './keys'
import { lines } from './typing'
import { parseStory } from './words'

/* A poem that was sent types itself out again. The link only holds the poem,
   so the rhythm is made up: quick within a word, with a breath after a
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
export function useReplay(text: string, on: boolean) {
  const [upTo, setUpTo] = useState<number | undefined>(() => on && !matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : undefined)
  const page = useRef<HTMLElement>(null), playing = upTo !== undefined
  const still = useRef(playing)
  still.current = playing
  // each time it starts over
  const [take, setTake] = useState(0), { heard, key, listen, mute } = useKeys(page)
  const play = () => { setTake(take => take + 1); setUpTo(0) }, skip = () => setUpTo(undefined)
  // it is heard from here on, and once it is over there is only something to hear from the start
  const listenIn = async () => { await listen(); if (key.current && page.current && !still.current) play() }
  useEffect(() => {
    if (!playing) return
    // whole characters, so an emoji is never cut in half
    const chars = Array.from(text), times = rhythm(text), ends = chars.reduce<number[]>((all, char) => [...all, (all.at(-1) ?? 0) + char.length], [])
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
      if (n === times.length && now - start > times[n - 1] + 1200) skip()
    }
    frame = requestAnimationFrame(step)
    // a click anywhere shows all of it, and does nothing else
    const events = new AbortController(), options = { signal: events.signal, capture: true }
    window.addEventListener('click', event => {
      if ((event.target as Element).closest('nav, [data-controls]')) return
      event.preventDefault(); event.stopPropagation(); skip()
    }, options)
    window.addEventListener('keydown', event => { if (event.key === 'Escape' && !document.querySelector('dialog[open]')) skip() }, options)
    return () => { cancelAnimationFrame(frame); events.abort() }
  }, [playing, take, text, key])
  // the page scrolls along with the writing
  useEffect(() => { if (playing) page.current?.querySelector('.replay-caret')?.scrollIntoView({ block: 'nearest' }) }, [playing, upTo])
  // one press is heard right away, so it is clear what was switched on
  const sound = { on: heard, press: heard ? mute : on ? listenIn : async () => { await listen(); key.current?.('a') } }
  return { upTo, page, sound, again: { playing, press: playing ? skip : play } }
}
