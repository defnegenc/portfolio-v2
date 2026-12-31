import { cursorEdge as edge } from './fieldMotions'
type Context = CanvasRenderingContext2D
// Save the unmodified surface so persistent marks never feed back into the simulation.
export function createSurface() {
  const source = document.createElement('canvas'),
    s = source.getContext('2d')!
  let owner: HTMLCanvasElement | undefined, last: number | undefined
  function save(ctx: Context, now: number) {
    const c = ctx.canvas
    const dt = Math.min(0.055, (now - (last ?? now - 16)) / 1000)
    last = now
    if (source.width !== c.width || source.height !== c.height) {
      source.width = c.width
      source.height = c.height
    }
    s.globalCompositeOperation = 'copy'
    s.drawImage(c, 0, 0)
    owner = c
    return dt
  }
  function restore(ctx: Context) {
    if (ctx.canvas !== owner) return
    owner = undefined
    ctx.save()
    ctx.resetTransform()
    ctx.globalCompositeOperation = 'copy'
    ctx.drawImage(source, 0, 0)
    ctx.restore()
  }
  return { source, save, restore }
}
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)')
const hash = (j: number, k: number) => {
  const n = Math.sin(j * 78.233 + k * 34.32) * 43758.545
  return n - Math.floor(n)
}
const bound = (n: number, a: number, b: number) => Math.max(a, Math.min(n, b))
export function createFlock() {
  const birds: { x: number; y: number; vx: number; vy: number }[] = [],
    motion = reduced()
  let x: number,
    y: number,
    t = 0
  return (ctx: Context, w: number, h: number, px: number, py: number, dt: number) => {
    const still = motion.matches,
      active = px >= 0 && py >= 0 && px < w && py < h
    const a = active || still ? 1 : 1 - Math.exp(-dt * 7)
    x = (x ?? w / 2) * (1 - a) + (active ? px : w / 2) * a
    y = (y ?? h * 0.21) * (1 - a) + (active ? py : h * 0.21) * a
    t += still ? 0 : dt
    function stamp(X: number, Y: number, unit: number) {
      const step = unit / 8
      for (let j = -1; j <= 10; j++)
        for (let i = -1; i <= 8; i++) {
          const e = edge(i / 8, j / 8) * 8
          if (e > 1.04) continue
          ctx.fillStyle = e > 0.14 ? '#302e46' : '#fff'
          ctx.fillRect(X + i * step - step / 2, Y + j * step - step / 2, step + 0.23, step + 0.23)
        }
    }
    ctx.save()
    for (let j = 0; j < 24; j++) {
      const k = hash(j, 1),
        l = hash(j, 2),
        r = 30 + Math.sqrt(j) * 16
      const u =
        bound(x, 102, w - 102) -
        9 +
        r * Math.cos(j * 2.4) +
        14 * Math.sin(t * (0.59 + k) + l * 29) +
        9 * Math.sin(t + 2 * k)
      const v = bound(y, 94, h - 94) - 6 + 0.83 * r * Math.sin(j * 2.4) + 15 * Math.cos(t * (0.64 + l) + k * 31)
      const b = (birds[j] ??= { x: u, y: v, vx: 0, vy: 0 })
      let fx = u - b.x,
        fy = v - b.y
      for (const n of birds) {
        const dx = b.x - n.x,
          dy = b.y - n.y,
          d = Math.hypot(dx, dy)
        if (d < 29 && d > 0.01) {
          fx += ((dx * (29 - d)) / d) * 1.8
          fy += ((dy * (29 - d)) / d) * 1.8
        }
      }
      const f = 7 + 6 * k,
        drag = Math.exp(-1.53 * f * dt)
      b.vx = b.vx * drag + fx * f * f * dt
      b.vy = b.vy * drag + fy * f * f * dt
      b.x = bound(still ? u : b.x + b.vx * dt, 3, w - 18)
      b.y = bound(still ? v : b.y + b.vy * dt, 3, h - 22)
      const d = Math.hypot(b.x - x + 9, b.y - y)
      if (d > 158) {
        b.x = x - 9 + ((b.x - x + 9) * 158) / d
        b.y = y + ((b.y - y) * 158) / d
      }
      if (d > 28) stamp(b.x, b.y, 15.1 * (0.92 + 0.27 * l))
    }
    const g = ctx.createRadialGradient(x - 5, y + 9, 0, x - 5, y + 9, 24)
    g.addColorStop(0, '#ffbbded9')
    g.addColorStop(1, '#ff007d00')
    ctx.fillStyle = g
    ctx.fillRect(x - 29, y - 15, 48, 48)
    // Anchor the tip at the pointer in CSS pixels, independent of the tile grid.
    ctx.translate(x, y)
    ctx.scale(-1, 1)
    ctx.beginPath()
    ctx.moveTo(0, 0)
    ctx.lineTo(0, 15)
    ctx.lineTo(4, 11.5)
    ctx.lineTo(7.2, 18.5)
    ctx.lineTo(10.4, 17)
    ctx.lineTo(7.2, 10)
    ctx.lineTo(13, 10)
    ctx.closePath()
    ctx.fillStyle = '#ff168f'
    ctx.fill()
    ctx.lineJoin = 'round'
    ctx.lineWidth = 1.3
    ctx.strokeStyle = '#250521'
    ctx.stroke()
    ctx.restore()
  }
}
export function createTears() {
  const patches: number[][][] = [],
    used = new Set<number>(),
    motion = reduced()
  let size = '',
    lastPoint: { x: number; y: number; time: number } | undefined
  function mark(w: number, h: number, px: number, py: number, now: number) {
    if (size !== w + ':' + h) {
      size = w + ':' + h
      patches.length = 0
      used.clear()
      lastPoint = undefined
    }
    const R = Math.min(w * 0.16, h * 0.135),
      unit = R * 0.58,
      quiet = motion.matches
    function stamp(x: number, y: number) {
      const key = Math.floor(x / unit) + 512 * Math.floor(y / unit)
      if (used.has(key) || patches.length >= 96) return
      used.add(key)
      const width = R * (0.65 + 1.03 * hash(key, 17)),
        height = R * (0.28 + 0.71 * hash(key, 5))
      const dir = hash(key, 2) < 0.5 ? -1 : 1,
        rows = [],
        tilt = hash(key, 10) - 0.5
      let top = -height
      for (let j = 0; top < height && j < 13; j++) {
        const seed = key * 79 + j,
          span = width * (0.32 + 0.69 * hash(seed, 4))
        const left = Math.round(x - span + top * tilt + (hash(seed, 3) - 0.5) * width * 0.63)
        const thick = Math.round(height * (0.115 + 0.56 * hash(seed, 1))) + 2
        const move = Math.round(
          (quiet ? 0.29 : 1) * dir * (j % 3 === 1 ? -0.7 : 1) * R * (0.37 + 0.8 * hash(seed, 6)),
        )
        const lift = Math.round((hash(seed, 19) - 0.5) * thick)
        rows.push([left, Math.round(y + top), Math.round(span * 2), thick, move, lift, hash(seed, 7)])
        top += thick
      }
      if (!quiet && hash(key, 15) > 0.58)
        for (let q = 0; q < 4; q++) {
          const d = Math.round(R * 0.24)
          rows.push([
            Math.round(x + dir * (width * 0.4 + q * d * 0.48)),
            Math.round(y + (q - 2) * d),
            d * 2,
            d,
            Math.round(dir * R * 0.62),
            d,
            0.21,
          ])
        }
      patches.push(rows)
    }
    if (px >= 0 && py >= 0 && px < w && py < h) {
      if (lastPoint && now - lastPoint.time < 160) {
        const dx = px - lastPoint.x,
          dy = py - lastPoint.y,
          count = Math.ceil(Math.hypot(dx, dy) / unit)
        if (count < 7)
          for (let j = 1; j < count; j++) stamp(lastPoint.x + (dx * j) / count, lastPoint.y + (dy * j) / count)
      }
      stamp(px, py)
      lastPoint = { x: px, y: py, time: now }
    } else lastPoint = undefined
  }
  function draw(ctx: Context, source: HTMLCanvasElement, w: number, h: number, light: boolean) {
    const quiet = motion.matches
    const sx = source.width / w,
      sy = source.height / h
    ctx.save()
    ctx.imageSmoothingEnabled = false
    for (const rows of patches)
      for (const [x, y, W, H, move, lift, f] of rows) {
        const cut = Math.round(W * (move > 0 ? 0.06 : 0.78)),
          gap = quiet ? 0 : Math.round(W * f * 0.205)
        ctx.fillStyle = light ? '#f3f1ea' : '#0b0b0b'
        ctx.fillRect(x, y, W, H)
        ctx.drawImage(source, (x - move) * sx, (y - lift) * sy, (W * sx) / (1 + 0.55 * f), H * sy, x, y, W, H)
        ctx.fillRect(x + cut, y, gap, H)
        if (!quiet && f > 0.26) {
          ctx.drawImage(
            source,
            (x + move * 0.65) * sx,
            y * sy,
            W * sx,
            3 * sy,
            x - Math.round(move * 0.19),
            y,
            W,
            3,
          )
          ctx.fillStyle = move > 0 ? '#e7295eaa' : '#21c8e4aa'
          ctx.fillRect(x + cut, y, gap + Math.round(W * 0.13), 2)
        }
      }
    ctx.restore()
  }
  return { mark, draw }
}
