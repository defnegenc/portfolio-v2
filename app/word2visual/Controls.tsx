'use client'

import { useEffect, useState } from 'react'
import css from './drop.module.css'
import { send, sends } from './share'

/** What can be done with the page. Sound comes last, so it stays in its corner while the rest comes and goes. */
export default function Controls({ saves, link, again, sound }: {
  saves?: Record<string, () => Promise<unknown>>; /** a link to what is on the page */ link?: () => Promise<string>
  /** watch it being typed, for someone who was sent this */ again?: { playing: boolean; press: () => void }
  sound: { on: boolean; press: () => void }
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
    catch { setError(kind === 'picture' ? 'Couldn’t save the picture. Try a shorter text.' : 'Couldn’t save it. Check your connection and try again.') }
    finally { setSaving('') }
  }
  async function copy() {
    setError('')
    try { await navigator.clipboard.writeText(await link!()); setCopied(true) }
    catch { setError('Couldn’t copy the link. Try again.') }
  }
  async function share() {
    setError('')
    try { await send({ url: await link!() }) }
    catch { setError('Couldn’t share the link. Try again.') }
  }
  const kinds = Object.keys(saves ?? {})
  // the caret stays where it is
  const still = (event: React.SyntheticEvent) => event.preventDefault()
  return <div className={css.controls} data-controls role="group" aria-label="Page">
    {again && <>
      <button onClick={again.press}>{again.playing ? 'skip' : 'replay'}</button>
      <a href="#write">write yours</a>
    </>}
    {kinds.map(kind => <button key={kind} aria-label={`save ${kind}`} disabled={!!saving} aria-busy={saving === kind} onClick={() => save(kind)}>save{kinds.length > 1 && ' ' + kind}</button>)}
    {saves && link && (sends() ? <button onClick={share}>share</button> : <button className={css.link} aria-live="polite" onClick={copy}>{copied ? 'copied' : 'copy link'}</button>)}
    <button aria-pressed={sound.on} onMouseDown={still} onClick={sound.press}>sound</button>
    {error && <div role="alert">{error}</div>}
  </div>
}
