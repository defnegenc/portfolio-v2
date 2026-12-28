'use client'

import { useCallback, useEffect, useRef, useState, type RefObject } from 'react'
import { TipWindow } from '../cli/LabTips'
import css from './drop.module.css'

const order = ['type', 'move'] as const
type Tip = typeof order[number]
const seen = (tip: Tip) => 'word2visual-tip-' + tip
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

/* Which tip is on the page, on the first visit. There is nothing to click: one goes
   when somebody does what it says, or once there was time to read it, and never comes back. */
export function useTips(on: boolean, text: string, canvas: RefObject<HTMLElement | null>) {
  const [left, setLeft] = useState<Tip[]>([]), [tip, setTip] = useState<Tip>()
  const start = useRef(text), next = left[0]
  const done = useCallback((tip: Tip) => {
    try { localStorage.setItem(seen(tip), 'seen') } catch {}
    setLeft(left => left.filter(other => other !== tip))
    setTip(now => now === tip ? undefined : now)
  }, [])
  // a browser that can't remember them would show them every time
  useEffect(() => { try { if (on) setLeft(order.filter(tip => !localStorage.getItem(seen(tip)))) } catch {} }, [on])
  useEffect(() => { if (on && text !== start.current) done('type') }, [on, text, done])
  // the next one waits for a break in the writing
  useEffect(() => { if (next && !tip) return later(1500, () => setTip(next)) }, [next, tip, text])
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
  return tip
}

/* A screen reader says them as they open. They are never in the way of a click, and since only paragraphs are, not in a saved picture either. */
export function TypeTip({ open }: { open: boolean }) {
  return <div role="status" className={css.typeTip}>{open && <TipWindow><strong>Type</strong> words to change the canvas.</TipWindow>}</div>
}
export function MoveTip({ open }: { open: boolean }) {
  return <div role="status" className={css.moveTip}>{open && <TipWindow data-moved>
    <span className="canvas-hover-hint"><strong>Hover</strong> over the canvas, too!</span>
    <span className="canvas-touch-hint"><strong>Swipe</strong> across the canvas, too!</span>
  </TipWindow>}</div>
}
