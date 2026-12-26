'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import DropCap from './DropCap'
import Paper from './Paper'
import { readLink, type Shared } from './share'
import css from './drop.module.css'

export type Mode = {
  /** what has been written so far, in either mode. Until then each one shows its own example */
  text?: string
  onText: (text?: string) => void
  /** in a window on the homepage */
  embedded: boolean
  /** somebody sent this one, so it is here to be read */
  shared?: Shared
}
const useFirst = typeof window === 'undefined' ? useEffect : useLayoutEffect

/* One text, two places for the canvas: behind the page, or behind the first letters. */
export default function Canvas() {
  // the address is only known in the browser
  const [mode, setMode] = useState<{ name: string; embedded: boolean; shared?: Shared; broken?: boolean }>()
  const [text, setText] = useState<string>()
  useFirst(() => {
    let gone = false
    const read = async () => {
      const address = location.hash, [, name, data] = address.match(/^#?([^=]*)=?(.*)$/)!, embedded = window.parent !== window
      if (!data) return setMode({ name, embedded })
      const next = await readLink(data).then(shared => ({ name, embedded, shared }), () => ({ name, embedded, broken: true }))
      if (!gone && location.hash === address) setMode(next)
    }
    read()
    addEventListener('hashchange', read)
    return () => { gone = true; removeEventListener('hashchange', read) }
  }, [])
  if (!mode || mode.broken) return <main className={css.page} data-theme="light">
    <h1>Word-to-Visual Canvas</h1>
    {mode && <p className={css.broken}>Part of this link is missing. Ask for it again, or <a href="#paper">write your own</a>.</p>}
  </main>
  const View = mode.name === 'drop-cap' ? DropCap : Paper
  return <View key={mode.shared ? location.hash : mode.name} text={mode.shared?.text ?? text} onText={mode.shared ? () => {} : setText} embedded={mode.embedded} shared={mode.shared} />
}
