'use client'

import { useEffect, useLayoutEffect, useState } from 'react'
import DropCap from './DropCap'
import Paper from './Paper'
import { poem, readLink, type Shared } from './share'
import Submit from './Submit'
import css from './drop.module.css'

const views = { paper: Paper, submit: Submit, 'drop-cap': DropCap }
export type Mode = {
  /** in a window on the homepage */
  embedded: boolean
  /** somebody sent this one, so it is here to be read */
  shared?: Shared
}
const useFirst = typeof window === 'undefined' ? useEffect : useLayoutEffect

/* Where the canvas goes: behind the page, or behind the first letters. The address may hold a poem. */
export default function Canvas({ place, title }: { place: keyof typeof views; title: string }) {
  // the address is only known in the browser
  const [page, setPage] = useState<Mode & { address: string; broken?: boolean }>()
  useFirst(() => {
    let gone = false
    const read = async () => {
      const address = location.hash, [, theme, data] = address.match(poem) ?? [], embedded = window.parent !== window
      if (data === undefined) return setPage({ address: '', embedded })
      const next = await readLink(data).then(shared => ({ address, embedded, shared: theme ? { ...shared, light: theme === 'light' } : shared }), () => ({ address, embedded, broken: true }))
      if (!gone && location.hash === address) setPage(next)
    }
    read()
    addEventListener('hashchange', read)
    return () => { gone = true; removeEventListener('hashchange', read) }
  }, [])
  const View = views[place]
  return <>
    <h1 className={css.title}>{title}</h1>
    {!page || page.broken ? <main className={css.page} data-theme={place === 'drop-cap' ? 'light' : 'system'} suppressHydrationWarning>
      {page && <p className={css.broken}>Part of this link is missing. Ask for it again, or <a href="#write">write your own</a>.</p>}
    </main> : <View key={page.address} embedded={page.embedded} shared={page.shared} />}
  </>
}
