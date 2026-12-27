'use client'

import { useEffect, useState } from 'react'
import css from './drop.module.css'

/** The way home, and what can be done with the page once there is something on it. */
export default function Foot({ home, saves, link, again, sound }: {
  home: boolean; saves?: Record<string, () => Promise<unknown>>; /** a link to what is on the page */ link?: () => Promise<string>
  /** watch it being typed, for someone who was sent this */ again?: { playing: boolean; press: () => void }
  sound?: { name: string; press: () => void }
}) {
  const [saving, setSaving] = useState('')
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)
  useEffect(() => {
    if (!copied) return
    const id = setTimeout(() => setCopied(false), 2500)
    return () => clearTimeout(id)
  }, [copied])
  async function save(kind: string) {
    setSaving(kind)
    setError('')
    try { await saves![kind]() }
    catch { setError(kind === 'Picture' ? 'Couldn’t save the picture. Try a shorter text.' : 'Couldn’t save it. Check your connection and try again.') }
    finally { setSaving('') }
  }
  async function copy() {
    setError('')
    try { await navigator.clipboard.writeText(await link!()); setCopied(true) }
    catch { setError('Couldn’t copy the link. Try again.') }
  }
  // the caret stays where it is
  const hear = sound && <button onPointerDown={event => event.preventDefault()} onMouseDown={event => event.preventDefault()} onClick={sound.press}>{sound.name}</button>
  if (!home && !saves && !again && !hear) return null
  return <footer className={css.foot}>
    {home && <a href="/">Home</a>}
    {error && <p role="alert">{error}</p>}
    {again && <div><button onClick={again.press}>{again.playing ? 'Skip' : 'Play again'}</button>{hear}<a href="#write">Write your own</a></div>}
    {!again && hear}
    {saves && <div role="group" aria-label="Save"><span>Save</span>
      {Object.keys(saves).map(kind => <button key={kind} disabled={!!saving} aria-busy={saving === kind} onClick={() => save(kind)}>{kind}</button>)}
      {link && <button className={css.link} aria-live="polite" onClick={copy}>{copied ? 'Copied' : 'Copy link'}</button>}
    </div>}
  </footer>
}
