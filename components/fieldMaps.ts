// Bugs • packets of live binary glyphs snag in adjacent addresses.
export function createBugs() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let last: number | undefined, W: number, H: number
  let packets: { x: number, y: number, angle: number, charge: number, clock: number, phase: number, last: number }[]
  const bits = new Map<number, { glyph: number, opacity: number, tone: number }>()
  const seed = (n: number) => Math.sin(n * 37.91 + 7.57) * .5 + .5
  function step(w: number, h: number, mx: number, my: number, t: number) {
    const still = reduced.matches, dt = Math.min(.068, t - (last ?? t))
    if (w !== W || h !== H) {
      W = w; H = h
      packets = Array.from({ length: Math.max(10, Math.round(w * h / 228)) }, (_, i) => ({
        x: (.08 + .84 * ((i * .618 + .24) % 1)) * w, y: (.07 + .86 * ((i * .382 + .12 + seed(i) * .28) % 1)) * h,
        angle: i % 4, charge: 0, clock: seed(i + 42) * 3, phase: seed(i), last: -1
      }))
    }
    bits.clear(); last = t
    function put(x: number, y: number, glyph: number, opacity: number, tone: number) {
      if (x >= 0 && y >= 0 && x < w && y < h) bits.set(y * w + x, { glyph, opacity, tone })
    }
    for (const [i, b] of packets.entries()) {
      const x = Math.round(b.x), y = Math.round(b.y)
      const dx = x - mx, dy = y - my, r = Math.hypot(dx, dy)
      if (!still) {
        b.clock += dt
        const count = Math.floor(b.clock * 1.57)
        if (count !== b.last) {
          b.last = count
          if (seed(i + count) > .35) b.angle = (b.angle + (seed(i * 3 + count) > .45 ? 1 : 3)) % 4
        }
        b.charge = Math.max(b.charge * Math.exp(-dt * 3), Math.min(1, (12 - r) / 6))
        if (r < 9) b.angle = Math.abs(dx) > Math.abs(dy) ? (dx < 0 ? 2 : 0) : (dy < 0 ? 3 : 1)
        if (x < 3) b.angle = 0
        if (y < 3) b.angle = 1
        if (x > w - 4) b.angle = 2
        if (y > h - 4) b.angle = 3
      }
      const ux = [1, 0, -1, 0][b.angle], uy = [0, 1, 0, -1][b.angle]
      const tick = Math.floor(b.clock * 7)
      const speed = (Math.sin(b.clock * 9) > .1 ? 7 : 1) + b.charge * 15
      if (!still) { b.x += ux * speed * dt; b.y += uy * speed * dt }
      for (let j = 0; j < 5; j++) {
        const offset = Math.round(b.charge * (j % 2 ? 1 : -1) * j)
        const xx = x - j * ux - uy * offset, yy = y - j * uy + ux * offset
        const bad = j === 1 && tick % 6 < 3 || j === 0 && b.charge > .48
        put(xx, yy, bad ? 2 + (tick & 1) : (tick + j + i) & 1, 1 - .075 * j, bad ? .985 : .095 + .072 * b.phase)
        if (j === 1 || j === 2) put(xx - uy, yy + ux, (i + j) & 1, .85, .46)
      }
    }
    // A one-cell dropout makes the moving run legible in dense binary.
    for (const [k, bit] of Array.from(bits)) if (bit.opacity > .74) {
      for (const a of [k - w, k + w, k - 1, k + 1]) if (!bits.has(a)) bits.set(a, { glyph: 0, opacity: 0, tone: 0 })
    }
    // A scan flips neighbouring bits even between moving packets.
    if (!still) for (let j = -6; j <= 6; j++)for (let i = -7; i <= 7; i++) {
      const x = Math.round(mx) + i, y = Math.round(my) + j, key = y * w + x
      if (!bits.has(key) && Math.abs(i) + Math.abs(j) < 8 && ((x * 47 + y * 17) % 13 + 13) % 13 < 2)
        put(x, y, (x + y + Math.floor(t * 5)) & 1, .84, .94)
    }
  }
  return (x: number, y: number, w: number, h: number, mx: number, my: number, t: number) => {
    if (last !== t) step(w, h, mx, my, t)
    return bits.get(y * w + x)
  }
}

// Displace • lift square sections of the still-running Quiet field.
// One inverse map per paint. Each destination samples live source grain and phase.
type Block = { x: number, y: number, n: number, seed: number, lift: number }
type Tile = { power: number } & ({ hole: true } | { hole?: false, x: number, y: number, tint: number, alpha: number })
export function createDisplacement() {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let width: number, height: number, last: number | undefined, blocks: Block[], map: Map<number, Tile>
  function arrange(w: number, h: number) {
    width = w; height = h; map = new Map(); blocks = []
    const size = Math.max(5, Math.round(Math.min(w, h * 1.26) * .14))
    function section(x: number, y: number, n: number) {
      if (x >= w || y >= h) return
      const seed = ((x * 71 + y * 373 + n * 17) % 103) / 103
      blocks.push({ x, y, n, seed, lift: 0 })
    }
    for (let y = 0, row = 0; y < h; y += size, row++)
      for (let x = 0, col = 0; x < w; x += size, col++) {
        if ((col * 3 + row * 2) % 5 < 3) section(x, y, size)
        else {
          const k = Math.floor(size / 2)
          for (let a = 0; a < 2; a++)for (let b = 0; b < 2; b++)
            section(x + a * k, y + b * k, k + ((a && b) ? size % 2 : 0))
        }
      }
  }
  function update(w: number, h: number, px: number, py: number, t: number) {
    if (w !== width || h !== height) arrange(w, h)
    const dt = Math.max(0, Math.min(.06, t - (last ?? t - .016)))
    last = t; map.clear()
    const still = reduced.matches
    const radius = Math.max(8, Math.min(w, h * 1.26) * .205)
    const active = []
    for (const b of blocks) {
      const { x, y, n, seed } = b
      const dx = x + n * .5 - px, dy = y + n * .5 - py
      const dist = Math.hypot(dx, dy)
      const near = Math.min(1, Math.max(0, (1.13 - dist / radius) * 1.7))
      b.lift += (near - b.lift) * (1 - Math.exp(-dt * (near > b.lift ? 23 : 13)))
      const k = b.lift
      if (k < .045) continue
      const wave = still ? 0 : Math.sin(t * 5 + seed * 37)
      const side = seed > .5 ? 1 : -1
      const jump = still ? .23 : .76 + .12 * wave
      let ox = Math.round(n * k * jump * (.46 * dx / (dist + 1) + side * .83))
      let oy = Math.round(n * k * jump * (.46 * dy / (dist + 1) + (seed * 11 % 1 > .5 ? .6 : -.6)))
      // Near an edge, kick back into the visible wall instead of losing
      // the leading piece off screen during a hard reversal.
      if (x + ox < 0 || x + ox + n > w) ox = -ox
      if (y + oy < 0 || y + oy + n > h) oy = -oy
      const tint = seed + .05 * wave
      const power = k * (still ? .40 : 1)
      active.push({ x, y, n, ox, oy, tint, power })
      for (let j = y; j < Math.min(h, y + n); j++)for (let i = x; i < Math.min(w, x + n); i++)
        map.set(j * w + i, { hole: true, power })
    }
    // The nearest slab occludes the ones below it. Offset the color planes
    // by whole cells and clip them at the perimeter of each piece.
    active.sort((a, b) => a.power - b.power)
    for (const { x, y, n, ox, oy, tint, power } of active) {
      const split = n >= 8 ? 2 : 1
      for (let j = 0; j < n && y + j < h; j++)for (let i = 0; i < n && x + i < w; i++) {
        const a = x + i + ox, b = y + j + oy
        if (a < 0 || b < 0 || a >= w || b >= h) continue
        const left = i < split, right = i >= n - split
        const edge = left || right || j === 0 || j === n - 1
        const shift = left ? -.29 : right ? .31 : j === 0 ? .13 : j === n - 1 ? -.11 : 0
        map.set(b * w + a, { x: x + i, y: y + j, tint: tint + shift, alpha: power * (edge ? .89 : .64), power })
      }
    }
  }
  return (x: number, y: number, w: number, h: number, dx: number, dy: number, t: number) => {
    if (t !== last) update(w, h, x + .5 - dx, y + .5 - dy, t)
    return map.get(y * w + x)
  }
}
