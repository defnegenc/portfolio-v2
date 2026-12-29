import { useEffect, useRef, useState, type RefObject } from 'react'

/* The sound of a creamy keyboard: single presses cut from "Mechanical keyboard typing
   sounds" by Reina0613 (freesound.org/s/709460, public domain), without the thud of the
   desk. The file holds them one after another, all as long. The first two are the
   deepest, for the space bar. */
const PRESSES = 14, LONG = 0.17, LETTERS = PRESSES - 2
/* An iPhone on silent mutes a page, unless the page says it plays sound the way a video does.
   It is only said while the keys are on, since it pauses music from other apps. Only Safari knows this. */
const playsLike = (type: 'playback' | 'auto') => {
  const { audioSession } = navigator as Navigator & { audioSession?: { type: string } }
  if (audioSession) audioSession.type = type
}
let context: AudioContext | undefined, presses: Promise<AudioBuffer> | undefined

/* Call it from a click, since a browser is silent until there was one. It gives back what plays a key. */
async function openKeys() {
  playsLike('playback')
  const to = context ??= new AudioContext()
  void to.resume()
  presses ??= fetch('/sounds/keys.wav').then(file => { if (!file.ok) throw new Error('No sound'); return file.arrayBuffer() }).then(data => to.decodeAudioData(data))
  const buffer = await presses.catch(error => { presses = undefined; throw error })
  let last = -1
  return (char: string) => {
    // a phone stops the sound after a call, or while the page is in the background
    if (to.state !== 'running') void to.resume()
    // a letter keeps its own press, except twice in a row
    let n = /\s/.test(char) ? Math.floor(Math.random() * 2) : 2 + char.toLowerCase().codePointAt(0)! % LETTERS
    if (n === last && n > 1) n = 2 + (n - 1) % LETTERS
    last = n
    const key = to.createBufferSource(), volume = to.createGain()
    key.buffer = buffer
    key.playbackRate.value = 0.98 + Math.random() * 0.04
    volume.gain.value = 0.5 + Math.random() * 0.06
    key.connect(volume).connect(to.destination)
    key.start(0, n * LONG, LONG)
  }
}

/** The keys, silent until someone asks for them. Then they are heard for whatever is typed on the page. */
export function useKeys(page: RefObject<HTMLElement | null>) {
  const [heard, setHeard] = useState(false), key = useRef<(char: string) => void>(null)
  // without the sound, everything else still works
  async function listen() { try { key.current = await openKeys(); setHeard(true) } catch {} }
  const mute = () => { key.current = null; setHeard(false); void context?.suspend(); playsLike('auto') }
  useEffect(() => {
    if (!heard) return
    // a key that is held down is only pressed once
    let held = false
    const events = new AbortController(), options = { signal: events.signal, capture: true }
    page.current?.addEventListener('keydown', event => { held = event.repeat }, options)
    page.current?.addEventListener('beforeinput', event => {
      if (!event.isTrusted || held || !/^(insert(Text|CompositionText|Paragraph|LineBreak)|deleteContentBackward)$/.test(event.inputType)) return
      key.current?.(event.data?.at(-1) ?? ' ')
    }, options)
    return () => events.abort()
  }, [heard, page])
  return { heard, key, listen, mute }
}
