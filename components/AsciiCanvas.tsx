'use client'

import { useEffect, useRef, useState } from 'react'
import { startField, type FieldProps } from './asciiField'
export type { CanvasApi, Render, Motion, Hover } from './asciiField'

export default function AsciiCanvas(props: FieldProps) {
  const { inline, rain, chars, trailMode, breathe, lightMode, color, render, motion, hover, message, rest, apiRef, region } = props
  const canvasRef = useRef<HTMLCanvasElement>(null)
  /* A browser can drop a canvas's drawing context (memory pressure, a tab
     left in the background, a phone locking), which leaves the field blank
     until a reload. When that happens the canvas is replaced with a fresh one
     and everything is set up again. */
  const [gen, setGen] = useState(0)

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    return startField(canvas, () => setGen(g => g + 1), {
      inline, rain, chars, trailMode, breathe, lightMode, color, render, motion, hover, message, rest, apiRef, region,
    })
  }, [inline, rain, chars, trailMode, breathe, lightMode, color, render, motion, hover, message, rest, apiRef, region, gen])

  const Container = inline ? 'span' : 'div'
  return (
    <Container style={{ display: 'block', width: '100%', height: '100%' }}>
      <canvas key={gen} ref={canvasRef} style={{ display: 'block', width: '100%', height: '100%' }} />
    </Container>
  )
}
