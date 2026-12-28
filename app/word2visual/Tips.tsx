'use client'

import { useCallback, useEffect, useState, type RefObject } from 'react'
import WindowClose from '@/components/WindowClose'
import { TipWindow } from '../cli/LabTips'
import css from './drop.module.css'

const order = ['type', 'move'] as const
type Tip = typeof order[number]
const cookie = (tip: Tip) => `word2visual-tip-${tip}=seen`
const seen = (tip: Tip) => document.cookie.split('; ').includes(cookie(tip))
const remember = (tip: Tip) => { document.cookie = cookie(tip) + '; path=/; max-age=34560000; samesite=lax' }
/** long enough to read one twice */
const READ = 9000

// it waits while nobody is looking, or while they read the note behind the question mark
function later(ms: number, go: () => void) {
  let id = setTimeout(function check() {
    if (document.hidden || document.querySelector('dialog[open]')) id = setTimeout(check, 1000)
    else go()
  }, ms)
  return () => clearTimeout(id)
}

/* Which tip is on the page, on the first visit. One goes when somebody does what it
   says, or once there was time to read it. Closing one skips the rest. None is shown twice. */
export function useTips(on: boolean, used: boolean, text: string, canvas: RefObject<HTMLElement | null>) {
  const [left, setLeft] = useState<Tip[]>([]), [tip, setTip] = useState<Tip>()
  const next = left[0]
  const done = useCallback((tip: Tip) => {
    remember(tip)
    setLeft(left => left.filter(other => other !== tip))
    setTip(now => now === tip ? undefined : now)
  }, [])
  const close = useCallback(() => { order.forEach(remember); setLeft([]); setTip(undefined) }, [])
  useEffect(() => {
    if (!tip) return
    // while the note behind the question mark is open, Escape is for that
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !document.querySelector('dialog[open]')) close() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  }, [tip, close])
  useEffect(() => {
    // a browser without cookies would show them every time
    if (!on || !navigator.cookieEnabled) return
    // Safari forgets a cookie after a week, so each visit renews them
    order.filter(seen).forEach(remember)
    setLeft(order.filter(tip => !seen(tip)))
  }, [on])
  useEffect(() => { if (on && used) done('type') }, [on, used, done])
  // the next one waits for a break in the writing
  useEffect(() => { if (next && !tip) return later(1500, () => { remember(next); setTip(next) }) }, [next, tip, text])
  useEffect(() => { if (tip) return later(READ, () => done(tip)) }, [tip, done])
  useEffect(() => {
    if (tip !== 'move') return
    // half a second of moving, but not in the moment it opens
    const events = new AbortController(), options = { signal: events.signal, passive: true }, opened = Date.now()
    let moves = 0
    const move = () => { if (++moves > 30 && Date.now() - opened > 1500) done('move') }
    canvas.current!.addEventListener('pointermove', move, options)
    canvas.current!.addEventListener('touchmove', move, options)
    return () => events.abort()
  }, [tip, canvas, done])
  return { tip, close }
}

type Props = { open: boolean; close: () => void }
// closing one leaves the caret where it is
const still = (event: React.MouseEvent) => event.preventDefault()
/* A screen reader says them as they open. Only the box that closes them takes a click,
   and since only paragraphs are, they are not in a saved picture either. */
export function TypeTip({ open, close }: Props) {
  return <div role="status" className={css.typeTip} onMouseDown={still}>{open && <TipWindow close={<WindowClose label="Close tips" onClose={close} />}>
    <strong>Type or <span className="canvas-hover-hint">click</span><span className="canvas-touch-hint">tap</span></strong> words<br /> to change the canvas.
  </TipWindow>}</div>
}
export function MoveTip({ open, close }: Props) {
  return <div role="status" className={css.moveTip} onMouseDown={still}>{open && <TipWindow data-moved close={<WindowClose label="Close tips" onClose={close} />}>
    <span className="canvas-hover-hint"><strong>Hover</strong> over the canvas, too!</span>
    <span className="canvas-touch-hint"><strong>Swipe</strong> across the canvas, too!</span>
  </TipWindow>}</div>
}
