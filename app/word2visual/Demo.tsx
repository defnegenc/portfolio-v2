'use client'

import { useEffect, useRef, useState, type RefObject } from 'react'
import css from './drop.module.css'
import { placeCaret } from './typing'

type Box = { x: number; y: number; w: number; h: number }
type Spot = { x: number; y: number }
/** Something on its way to a place that may move itself, as when the page scrolls. */
type Trip<T> = { from: T; to: () => T; start: number; ms: number }

const steps = [
  <><span className="canvas-hover-hint">Click</span><span className="canvas-touch-hint">Tap</span> a word to apply the effect.</>,
  <>Type words to change the canvas.</>,
  <><span className="canvas-hover-hint">Hover over</span><span className="canvas-touch-hint">Swipe across</span> the canvas!</>,
]
const line = 'Give it flowers.'

// a hand, pixel by pixel. X is its outline and o is its inside
const hand = `....XX
...XooX
...XooX
...XooX
...XooX
...XooXXX
...XooXooXXX
...XooXooXooXX
.XXXooXooXooXoX
XooXooooooooooX
XoooooooooooooX
.XooooooooooooX
..XoooooooooooX
..XooooooooooX
...XoooooooooX
...XooooooooX
...XXXXXXXXXX`.split('\n')
const pixels = (kind: string) => hand.flatMap((row, y) => Array.from(row, (pixel, x) => pixel === kind ? `M${x} ${y}h1v1h-1z` : '')).join('')
const outline = pixels('X'), inside = pixels('o')

const ease = (t: number) => t < 0.5 ? 4 * t ** 3 : 1 - (2 - 2 * t) ** 3 / 2
const boxOf = (el: Element, air: number): Box => { const { x, y, width, height } = el.getBoundingClientRect(); return { x: x - air, y: y - air, w: width + 2 * air, h: height + 2 * air } }
const everything = (): Box => ({ x: 0, y: 0, w: innerWidth, h: innerHeight })

/* Shows what the page can do, on the page itself: a word is clicked, a line is
   written and the canvas is hovered over, each one lit while the rest is dark. */
export default function Demo({ page, stop }: {
  page: RefObject<HTMLElement | null>
  /** puts everything back the way it was, right away */
  stop: () => void
}) {
  const hole = useRef<HTMLDivElement>(null), pointer = useRef<HTMLDivElement>(null), caption = useRef<HTMLDivElement>(null)
  const [step, setStep] = useState(-1), [click, setClick] = useState(0)
  const end = useRef(stop)
  end.current = stop

  useEffect(() => {
    const root = page.current!, story = () => root.querySelector<HTMLElement>('.bio-page')!
    const still = matchMedia('(prefers-reduced-motion: reduce)').matches, touch = matchMedia('(hover: none), (pointer: coarse)').matches
    let frame = 0, last = 0, clock = 0, waiting: { until: number; go: () => void } | undefined
    let light: Trip<Box> = { from: everything(), to: everything, start: 0, ms: 0 }
    let hands: Trip<Spot> = { from: { x: 0, y: 0 }, to: () => ({ x: innerWidth * 0.7, y: innerHeight + 40 }), start: 0, ms: 0 }
    // where the words that go with a step are
    let beside: () => Spot = () => ({ x: 0, y: 0 }), hovering = false

    const far = (trip: Trip<unknown>) => trip.ms ? ease(Math.min(1, (clock - trip.start) / trip.ms)) : 1
    const at = <T extends object>(trip: Trip<T>) => {
      const to = trip.to(), t = far(trip)
      return Object.fromEntries(Object.entries(to).map(([side, value]) => { const from = (trip.from as Record<string, number>)[side]; return [side, from + (value - from) * t] })) as T
    }
    const wait = (ms: number) => new Promise<void>(go => { waiting = { until: clock + ms, go } })
    const shine = (to: () => Box, ms = 850) => { light = { from: at(light), to, start: clock, ms: still ? 0 : ms }; return wait(ms) }
    const reach = (to: () => Spot, ms: number) => { hands = { from: at(hands), to, start: clock, ms: still ? 0 : ms }; return wait(ms) }
    const write = (inputType: string, data?: string) => story().dispatchEvent(new InputEvent('beforeinput', { inputType, data, cancelable: true }))
    const under = (box: () => Box) => () => {
      const { x, y, h } = box(), tall = caption.current!.offsetHeight, below = y + h + 10
      return { x, y: below + tall > innerHeight - 10 ? y - tall - 10 : below }
    }

    function draw(now: number) {
      frame = requestAnimationFrame(draw)
      // it waits while nobody is looking, and keeps its pace on a computer that is slow
      clock += Math.min(1000, last ? now - last : 0)
      last = now
      const lit = at(light), tip = at(hands), words = caption.current!, spot = beside()
      hole.current!.style.translate = `${lit.x}px ${lit.y}px`
      hole.current!.style.width = lit.w + 'px'
      hole.current!.style.height = lit.h + 'px'
      pointer.current!.style.translate = `${tip.x}px ${tip.y}px`
      words.style.translate = `${Math.max(10, Math.min(spot.x, innerWidth - words.offsetWidth - 10))}px ${Math.max(10, spot.y)}px`
      if (hovering) {
        const over = { clientX: tip.x, clientY: tip.y, bubbles: true }, canvas = root.querySelector('canvas')
        canvas?.dispatchEvent(new PointerEvent('pointermove', { ...over, isPrimary: true, pointerType: 'mouse' }))
        canvas?.dispatchEvent(new MouseEvent('mousemove', over))
      }
      if (waiting && clock >= waiting.until) { const { go } = waiting; waiting = undefined; go() }
    }

    async function play() {
      const word = () => story().querySelector<HTMLElement>('[data-picture=Rain]')!, aroundWord = () => boxOf(word(), 6)
      beside = under(aroundWord)
      setStep(0)
      await shine(aroundWord)
      await reach(() => { const { x, y, w, h } = boxOf(word(), 0); return { x: x + w * 0.55, y: y + h * 0.8 } }, 900)
      await wait(150)
      setClick(n => n + 1)
      await wait(120)
      word().click()
      await wait(450)
      await shine(everything)
      await wait(1500)

      const row = () => story().lastElementChild!, aroundRow = () => boxOf(row(), 8)
      // a phone would open its keyboard
      if (!touch) carryOn()
      write('insertParagraph')
      beside = under(aroundRow)
      setStep(1)
      reach(() => ({ x: innerWidth * 0.7, y: innerHeight + 40 }), 500)
      await shine(aroundRow)
      await wait(300)
      for (const letter of line) { write('insertText', letter); await wait(75) }
      await wait(400)
      await shine(everything)
      await wait(1200)

      // the biggest piece of canvas beside the paper or under it. A small phone may have none
      const sheet = () => story().parentElement!.getBoundingClientRect()
      const right = () => ({ x: sheet().right, y: 0, w: innerWidth - sheet().right, h: innerHeight })
      const bottom = () => ({ x: 0, y: sheet().bottom, w: innerWidth, h: innerHeight - sheet().bottom })
      const area = [right, bottom].filter(side => Math.min(side().w, side().h) > 70).sort((a, b) => b().w * b().h - a().w * a().h)[0]
      if (area) {
        const words = caption.current!
        beside = () => area === right ? { x: area().x - words.offsetWidth - 16, y: innerHeight / 2 - words.offsetHeight / 2 } : { x: sheet().left, y: area().y - words.offsetHeight - 12 }
        setStep(2)
        shine(area)
        const spot = (x: number, y: number) => () => { const box = area(); return { x: box.x + box.w * x, y: box.y + box.h * y } }
        await reach(spot(0.3, 0.3), 800)
        hovering = true
        for (const [x, y] of [[0.75, 0.45], [0.25, 0.6], [0.7, 0.75], [0.4, 0.4]]) await reach(spot(x, y), 700)
        await wait(300)
      }
      await shine(everything)
      end.current()
    }

    const events = new AbortController(), options = { signal: events.signal, capture: true }
    // the first thing somebody does themselves ends it, and still counts
    window.addEventListener('click', event => {
      if (!event.isTrusted) return
      const target = event.target as Element, key = target.closest<HTMLElement>('[data-key]')?.dataset.key
      if (!target.closest('nav, [data-controls]')) { event.preventDefault(); event.stopPropagation() }
      const writing = story().contains(target)
      end.current()
      if (key) story().querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`)?.click()
      else if (writing) carryOn()
    }, options)
    window.addEventListener('keydown', event => {
      // undo would take back what the demo wrote
      if (event.isTrusted && (event.metaKey || event.ctrlKey) && /^[zy]$/i.test(event.key)) { event.preventDefault(); event.stopPropagation(); return end.current() }
      if (!event.isTrusted || event.metaKey || event.ctrlKey || event.altKey || (event.target as Element).closest?.('button, a')) return
      if (event.key !== 'Escape' && event.key.length > 1) return
      end.current()
      if (event.key !== 'Escape') carryOn()
    }, options)
    // the caret goes to the end
    function carryOn() {
      story().focus({ preventScroll: true })
      placeCaret(story(), Array.from(story().children, row => row.textContent).join('\n').length)
    }
    frame = requestAnimationFrame(draw)
    play()
    return () => { cancelAnimationFrame(frame); events.abort() }
  }, [page])

  return <div className={css.demo}>
    <div ref={hole} className={css.hole} />
    <div ref={caption} className={css.caption} hidden={step < 0}><span aria-live="polite">{steps[step]}</span><button>skip</button></div>
    <div ref={pointer} className={css.pointer} aria-hidden>
      {click > 0 && <svg key={click} className={css.click} viewBox="-20 -20 40 40" shapeRendering="crispEdges">
        {[0, 45, 90, 135, 180, 225, 270, 315].map(turn => <rect key={turn} x="-1.5" y="-18" width="3" height="8" transform={`rotate(${turn})`} />)}
      </svg>}
      <svg key={'hand' + click} className={css.hand} data-pressed={click > 0 || undefined} viewBox="0 0 16 17" shapeRendering="crispEdges"><path d={outline} /><path d={inside} /></svg>
    </div>
  </div>
}
