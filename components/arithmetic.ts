import { forDark, forLight } from './color'

// Each site holds a little operation. The hand changes local spacing and
// cardinality, with a short memory so a stroke can be read after it passes.
export type Operator = '+' | '−' | '×' | '÷' | '='
export const operatorTones: Record<Operator, string[]> = {
  '+': ['#60e4c4', '#08725f'], '−': ['#ff896c', '#b53320'],
  '×': ['#ffca64', '#995011'], '÷': ['#72c6ff', '#1858a7'], '=': ['#eda4ff', '#853198'],
}

export function arithmetic(op: Operator, zoom = 1, apart = 1) {
  const charge: number[] = []
  let last = performance.now(), t = 0
  return (ctx: CanvasRenderingContext2D, w: number, h: number, light: boolean,
          still: boolean, mx: number, my: number, pace: number, color?: string) => {
    const now = performance.now(), dt = Math.min(.08, (now - last) / 1000)
    last = now
    if (!still) t += dt * pace
    ctx.clearRect(0, 0, w, h)
    const pitch = Math.min(32, Math.max(20, Math.min(w, h) / 19))
    const step = Math.min(Math.min(w, h), Math.max(12, pitch * zoom * apart))
    const cols = Math.ceil(w / step) + 2, rows = Math.ceil(h / step) + 2
    const radius = step * (still ? 2 : 3.5)
    const ink = !color || color === operatorTones[op][0] ? operatorTones[op][+light]
      : light ? forLight(color) : forDark(color)
    const pearl = light ? '#251b24' : '#fff6e6'
    function mark(x: number, y: number, size: number, a: number, gap = 0, tilt = 0) {
      if (size < .36 || a < .015) return
      // Keep the five-dot operator legible on compact grids.
      size = Math.max(.96, size)
      ctx.globalAlpha = Math.min(1, a)
      const dot = (i: number, j: number) => ctx.fillRect(Math.round(x + (i - .5) * size), Math.round(y + (j - .5) * size), size * .89, size * .89)
      for (let i = -2; i <= 2; i++) {
        if (op === '=') { dot(i, -1 + tilt); dot(i, 1 - tilt) }
        else {
          dot(i, op === '×' ? i : 0)
          if (i && op === '+') dot(0, i)
          if (i && op === '×') dot(i, -i)
        }
      }
      if (op === '÷') {
        const side = Math.round(size * 1.2)
        for (const sign of [-1, 1])
          ctx.fillRect(Math.round(x + sign * gap * size - side / 2),
            Math.round(y + sign * (2 + gap) * size - side / 2), side, side)
      }
    }
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const i = r * cols + c, x = (c - .5) * step, y = (r - .5) * step
      const phase = .54 * c + .36 * r - t * .94
      const ripple = Math.cos(phase + Math.sin(.65 * r + t * .38) * 1.8)
      const d = Math.hypot(mx - x, my - y) / radius
      const target = Math.max(0, Math.min(1, 1.34 - d * 1.37))
      const prev = charge[i] || 0
      const q = charge[i] = prev + (target - prev) * (still ? 1 : 1 - Math.exp(-dt * (target > prev ? 19 : 2.9)))
      const base = step * (.045 + .028 * ripple)
      const a = .33 + .19 * ripple + .09 * Math.sin(i * 379.22)
      const s = base + (step * .113 - base) * q
      ctx.fillStyle = q > .84 ? pearl : ink
      if (op === '+') {
        const shift = step * .28 * (1 - q)
        for (const side of [-1, 1]) mark(x + side * shift, y + side * shift * .55, s, a + q)
      } else if (op === '−') {
        // Take away a stroke at a time, leaving a bright cutting edge.
        const cut = Math.max(0, Math.min(1, (0.78 - q) * 4))
        const edge = Math.sin(Math.PI * Math.min(1, q / .78))
        ctx.fillStyle = edge > .91 ? pearl : ink
        mark(x, y, (base * .7 + step * (.052 + edge * .05)) * cut, (.28 + a + edge * .62) * cut)
      } else if (op === '×') {
        const split = Math.min(1, q * 1.45)
        if (split < .1) mark(x, y, base, a)
        else for (const k of [-1, 1]) for (const j of [-1, 1]) {
          ctx.fillStyle = j === k && q > .7 ? pearl : ink
          mark(x + k * step * .248 * split, y + j * step * .248 * split, base + (step * .072 - base) * split, a + q)
        }
      } else if (op === '÷') {
        mark(x, y, base * (1 - q) + step * (.025 + .082 * q), a + .1 + q, 1.38 * q)
      } else {
        const offset = Math.sin(c * 1.67 + t) * step * .34
        mark(x, y + offset * (1 - q), s, a + q, 0, -.38 * ripple * (1 - q))
      }
    }
    ctx.globalAlpha = 1
  }
}
