'use client'

import { useEffect, useRef, useState } from 'react'
import { startField, type Colors, type FieldProps } from './asciiField'
export type { CanvasApi, Render, Motion, Hover, Shape } from './asciiField'

export default function AsciiCanvas({ pace, reverse, fall, invert, take, max, flickering, alive, exposure, tremor, glitch, inText, hand, ...props }: FieldProps & { flickering?: boolean; alive?: boolean; exposure?: number; tremor?: string; glitch?: string; /** exaggerated, as in timemaxxing. It carries on from where it is */ max?: boolean; hand?: { current: { x: number; y: number } | null }; pace?: number; reverse?: boolean; /** what is on it falls */ fall?: boolean; invert?: boolean; /** a new number plays what only plays once again */ take?: number; /** inside a paragraph, where only a span may go */ inText?: boolean }) {
  const { inline, operator, monster, lamps, rain, chars, trailMode, breathe, lightMode, color, render, motion, hover, shape, displace, exact, accent, hues, spectrum, hard, crisp, message, repeat, letter, rest, zoom = 1, apart = 1, apiRef, cover, region } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /* A browser can drop a canvas's drawing context (memory pressure, a tab
     left in the background, a phone locking), which leaves the field blank
     until a reload. When that happens the canvas is replaced with a fresh one
     and everything is set up again. */
  const [gen, setGen] = useState(0)

  const field = useRef<ReturnType<typeof startField>>(undefined), colors = useRef<Colors>({})
  colors.current = { color, lightMode, displace, exact, accent, hues, spectrum, hard }
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const next = field.current = startField(canvas, () => setGen(g => g + 1), {
      ...colors.current, inline, operator, monster, lamps, rain, chars, trailMode, breathe, render, motion, hover, shape, crisp, message, repeat, letter, rest, zoom, apart, apiRef, cover, region,
    })
    if (hand?.current) next?.setMouse(hand.current.x, hand.current.y, performance.now())
    return next
  }, [hand, inline, operator, monster, lamps, rain, chars, trailMode, breathe, render, motion, hover, shape, crisp, message, repeat, letter, rest, zoom, apart, apiRef, cover, region, gen])
  // a new color is only a new color, so what is on the canvas carries on
  useEffect(() => { field.current?.recolor({ color, lightMode, displace, exact, accent, hues, spectrum, hard }) }, [color, lightMode, displace, exact, accent, hues, spectrum, hard])

  const Container = inline || inText ? 'span' : 'div'
  return (
    <Container style={{ display: 'block', width: '100%', height: '100%' }}>
      <canvas key={gen} ref={canvasRef} data-glitch={glitch} data-flickering={flickering || undefined} data-alive={alive || undefined} data-exposure={exposure} data-tremor={tremor} data-pace={pace} data-reverse={reverse} data-fall={fall || undefined} data-take={take} data-goes={props.goes} data-max={max || undefined} style={{ display: 'block', width: '100%', height: '100%', touchAction: glitch ? 'pinch-zoom' : undefined, cursor: motion === 'wheat' || motion === 'grass' || motion === 'cumulus' || motion === 'growth' || motion === 'originality' ? 'none' : undefined, filter: invert ? 'invert(1)' : undefined }} />
    </Container>
  )
}
