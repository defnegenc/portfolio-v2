// The same small square grid at any letter size. Each cell is snapped to
// device pixels before drawing so a tiny gull keeps its two distinct wings.
export function startPicture(canvas: HTMLCanvasElement, scene: string, light: boolean, color?: string) {
  const ctx = canvas.getContext('2d')!
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const started = performance.now()
  const size = 48
  let scale = 1, frame = 0, last = -100
  let active = false, pull = 0
  let x = 24, y = 24, tx = x, ty = y
  const wave = (n: number) => 0.5 + 0.5 * Math.sin(n)
  function tile(left: number, top: number, width = 1, height = width) {
    const px = Math.round(left * scale), py = Math.round(top * scale)
    ctx.fillRect(px, py, Math.round((left + width) * scale) - px, Math.round((top + height) * scale) - py)
  }
  // A fixed pixel drawing keeps the ribs connected even at the smallest size.
  // The midrib, upper branches and lower branches follow the reference leaf.
  function leafTexture() {
    // A small indexed sprite lets each branch stay one pixel wide.
    const blade = [
      '233423162134333432',
      '224331026124334234',
      '143221202613242333',
      '602123321602423423',
      '160243333160233242',
      '216012343216014321',
      '232602124320601200',
      '342160232311606666',
      '233316020066660012',
      '421026666600240612',
      '006666012312321602',
      '660060322342416013',
      '210612432212316023',
      '320612342312060234',
      '216023221243060312',
      '160234133220602324',
      '602342334206012432',
      '023123342160232114',
    ]
    const side = blade.length
    const surface = document.createElement('canvas')
    surface.width = surface.height = side
    const pixels = surface.getContext('2d')!
    const image = pixels.createImageData(side, side)
    const palette = light
      ? ['#206041','#2f8141','#459641','#65ad3c','#84bc39','#a0c841','#c5dc50','#eff064','#fffba4']
      : ['#0f3e33','#115733','#1a7038','#26853e','#439937','#63ae3e','#96ce48','#c5ed57','#f6ff97']
    const shades = palette.map((hex, i) => {
      const value = parseInt((color || hex).slice(1), 16)
      return [value >> 16, (value >> 8) & 255, value & 255].map(channel => {
        if (!color) return channel
        const weight = 0.25 + i * 0.15
        return channel * Math.min(1, weight) + (255 - channel) * Math.max(0, weight - 1) * 2
      })
    })
    const cells = Array.from(blade.join(''), (digit, i) => ({
      col: i % side, row: Math.floor(i / side), tone: Number(digit),
    }))
    return (t: number) => {
      for (const [i, cell] of cells.entries()) {
        const { col, row, tone } = cell
        const distance = Math.hypot(col + 0.5 - x * side / size, row + 0.5 - y * side / size)
        const glow = pull * Math.max(0, 1 - distance / 10)
        const pulse = wave(col * 0.58 + row * 0.34 - t * 1.35)
        const warmth = tone >= 4 ? 0.7 * pulse + glow * (2.6 + wave(distance * 1.04 - t * 5)) : 0
        const level = Math.min(8, tone + warmth)
        const lower = Math.floor(level), upper = Math.ceil(level)
        for (let c = 0; c < 3; c++) {
          const from = shades[lower][c]
          image.data[i * 4 + c] = from + (shades[upper][c] - from) * (level - lower)
        }
        image.data[i * 4 + 3] = 255
      }
      pixels.putImageData(image, 0, 0)
      ctx.imageSmoothingEnabled = false
      ctx.drawImage(surface, 0, 0, canvas.width, canvas.height)
    }
  }
  const leaves = scene === 'leaves' ? leafTexture() : null
  const birds = Array.from({ length: 16 }, (_, i) => ({
    x: 4 + i % 4 * 12 + Math.sin(i) * 3,
    y: Math.floor(i / 4) * 11 + 7 + Math.cos(2 * i) * 3,
    vx: 4, vy: 0, phase: i * 2.4,
  }))
  function flock(t: number, dt: number) {
    ctx.fillStyle = color || (light ? '#d14a29' : '#ff9978')
    const cx = 24 + 9 * Math.sin(t * 0.63)
    const cy = 24 + 8 * Math.cos(t * 0.83)
    // Ease toward a moving group centre. Nearby birds match direction
    // but leave space for one another's wings.
    const goalX = cx + (x - cx) * pull
    const goalY = cy + (y - cy) * pull
    for (const bird of birds) {
      const phase = bird.phase + t * 0.63
      const radius = (17 - pull * 10) * (0.7 + 0.45 * Math.sin(bird.phase * 7))
      const dx = goalX + radius * Math.cos(phase) - bird.x
      const dy = goalY + radius * Math.sin(phase * 1.2) - bird.y
      let vx = dx * (0.8 + pull * 2.1) + 3 * Math.sin(phase * 3)
      let vy = dy * (0.8 + pull * 2.1) + 2 * Math.cos(phase * 4)
      let ax = 0, ay = 0, count = 0
      for (const other of birds) {
        if (bird === other) continue
        const u = bird.x - other.x, v = bird.y - other.y
        const dist = Math.hypot(u * 0.76, v)
        if (dist < 14) { ax += other.vx; ay += other.vy; count++ }
        const spacing = Math.max(0, 7.2 - dist)
        vx += u * spacing * 1.2
        vy += v * spacing * 1.2
      }
      if (count) { vx += ax / count * 0.33; vy += ay / count * 0.33 }
      vx += (Math.max(0, 4 - bird.x) - Math.max(0, bird.x - 44)) * 9
      vy += (Math.max(0, 3 - bird.y) - Math.max(0, bird.y - 45)) * 9
      const response = 1 - Math.exp(-dt * 5)
      bird.vx += (vx - bird.vx) * response
      bird.vy += (vy - bird.vy) * response
      if (!reduced) {
        const step = dt * Math.min(1, 42 / Math.hypot(bird.vx, bird.vy))
        bird.x += bird.vx * step
        bird.y += bird.vy * step
      }
      const left = Math.round(bird.x), top = Math.round(bird.y)
      ctx.globalAlpha = Math.min(1, 0.55 + 0.43 * wave(phase) + pull * 0.18)
      const wing = Math.sin(bird.phase + t * (5 + Math.sin(bird.phase)))
      const bank = Math.abs(bird.vx) > 10 ? Math.sign(bird.vx) : 0
      tile(left, top + 1, 1.2)
      for (const dir of [-1, 1]) {
        tile(left + dir, top, 1.2)
        tile(left + dir * 2, top - (wing > -0.3 ? 1 : 0), 1.2)
        tile(left + dir * 3, top + (wing < -0.55 ? 1 : 0) + (bank === dir ? -1 : 0), 1.2)
      }
    }
  }

  // One short row of stepped columns. Only a handful of windows light up.
  function skyline(t: number) {
    const heights = [3, 5, 5, 2, 4, 3, 6, 6, 2]
    const step = size / heights.length
    heights.forEach((height, c) => {
      for (let r = heights.length - height; r < heights.length; r++) {
        const a = (c + 0.5) * step, b = (r + 0.5) * step
        const glow = pull * Math.max(0, 1 - Math.hypot(a - x, b - y) / 10)
        const window = (c + 3 * r) % 10 === 0
        const strength = window ? 0.78 + 0.22 * wave(c + t) : 0.34 + 0.42 * wave(2 * height + t * 0.45)
        ctx.fillStyle = window || glow > 0.6 ? (light ? '#edac00' : '#ffda61') : color || (light ? '#3666ae' : '#92baff')
        ctx.globalAlpha = Math.min(1, strength + glow)
        tile(a - step * 0.39, b - step * 0.39, step * 0.78)
      }
    })
  }
  function draw(now: number) {
    if (!reduced && now - last < 1000 / 30) return
    const dt = Math.min(0.08, (now - last) / 1000)
    last = now
    const t = reduced ? 0 : (now - started) / 1000
    const ease = reduced ? 1 : 1 - Math.exp(-dt * 8)
    pull += (Number(active) - pull) * ease
    x += (tx - x) * ease
    y += (ty - y) * ease
    ctx.globalAlpha = 1
    ctx.fillStyle = light ? '#f4f2ec' : '#282828'
    tile(0, 0, size)
    if (leaves) leaves(t)
    else if (scene === 'birds') flock(t, dt)
    else skyline(t)
  }
  function loop(now: number) {
    if (!document.hidden) draw(now)
    frame = requestAnimationFrame(loop)
  }
  function resize() {
    canvas.width = canvas.height = Math.round(canvas.clientWidth * Math.min(devicePixelRatio, 3))
    scale = canvas.width / size
    last = -100
    draw(performance.now())
  }
  function move(event: PointerEvent) {
    const rect = canvas.getBoundingClientRect()
    tx = (event.clientX - rect.left) * size / rect.width
    ty = (event.clientY - rect.top) * size / rect.height
    active = true
    if (reduced) draw(performance.now())
  }
  function leave() {
    active = false
    if (reduced) draw(performance.now())
  }
  const observer = new ResizeObserver(resize)
  observer.observe(canvas)
  canvas.addEventListener('pointermove', move)
  canvas.addEventListener('pointerdown', move)
  canvas.addEventListener('pointerleave', leave)
  resize()
  if (!reduced) frame = requestAnimationFrame(loop)
  return () => {
    observer.disconnect()
    cancelAnimationFrame(frame)
    canvas.removeEventListener('pointermove', move)
    canvas.removeEventListener('pointerdown', move)
    canvas.removeEventListener('pointerleave', leave)
  }
}
