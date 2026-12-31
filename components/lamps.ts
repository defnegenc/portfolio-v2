// A ray owns whole tiles. Every tile in the same shaft gets the same ink
// and opacity. Only its age changes that opacity.
const inks = ['#ff548b', '#5fe4ff', '#ffb654', '#a38aff', '#60efbf', '#ff658f', '#90adff', '#ffda70']
const landings = [0.36, 0.49, 1.45, 0.29, 0.63, 1.28, 0.41, 0.82]
type Ray = { at: number; right: boolean; color: string; reach: number }

export function createLamps(canvas: HTMLCanvasElement) {
  const room = canvas.closest('main')
  const rays: Ray[] = []
  let count = 0,
    last = 0
  function strike() {
    const i = count++
    last = performance.now()
    rays.push({
      at: last,
      right: !!(i % 2),
      color: inks[i % inks.length],
      reach: landings[i % landings.length],
    })
    if (rays.length > 48) rays.shift()
  }
  room?.addEventListener('lamp-letter', strike)
  canvas.dataset.lamps = 'on'
  strike()

  const air = document.createElement('canvas')
  let signature = ''
  function draw(ctx: CanvasRenderingContext2D, w: number, h: number, s: number, still: boolean) {
    const now = performance.now()
    const id = [w, h, s, canvas.width, canvas.height].join('/')
    if (id !== signature) {
      signature = id
      air.width = canvas.width
      air.height = canvas.height
      const a = air.getContext('2d')!
      a.scale(air.width / w, air.height / h)
      a.fillStyle = '#090711'
      a.fillRect(0, 0, w, h)
      a.fillStyle = '#9554dc'
      for (let y = 0; y < h; y += s)
        for (let x = 0; x < w; x += s) {
          const mist = Math.sin((x / w) * 6.3 + (y / h) * 3.4) * Math.cos((y / h) * 7.1 - (x / w) * 1.9)
          a.globalAlpha = 0.085 + 0.046 * mist + 0.045 * (1 - y / h)
          a.fillRect(x, y, s * 0.79, s * 0.79)
        }
    }
    ctx.save()
    ctx.globalAlpha = 1
    ctx.drawImage(air, 0, 0, w, h)
    // The writing hides the middle on wide screens. Give the rays enough
    // depth to reappear on the far side, and cover each step of a shallow diagonal.
    function beam(right: boolean, reach: number, ink: string, power: number) {
      const rise = reach * h
      const slope = w / rise
      ctx.fillStyle = ink
      ctx.globalAlpha = power * (still ? 0.52 : 0.94)
      for (let y = 0; y < h; y += s) {
        const center = (y + s * 0.5) * slope
        const radius = s * Math.max(1.2, slope * 0.72) + center * (w > 700 ? 0.058 : 0.073)
        if (center - radius > w) break
        const lo = Math.max(0, Math.ceil((center - radius) / s - 0.5)),
          hi = Math.min(Math.floor(w / s), Math.floor((center + radius) / s - 0.5))
        for (let j = lo; j <= hi; j++) {
          const x = right ? Math.floor((w - 0.01) / s) * s - j * s : j * s
          ctx.fillRect(x, y, s * 0.8, s * 0.8)
        }
      }
    }
    while (rays.length && now - rays[0].at >= 2000) rays.shift()
    if (rays.length) {
      for (const ray of rays) {
        const t = Math.max(0, (now - ray.at) / 2000)
        beam(ray.right, ray.reach, ray.color, (1 - t) ** 1.25)
      }
    } else {
      // Derive idle time from the last actual letter, never from frame count.
      const phase = still ? 0 : Math.max(0, now - last - 2000) / 3550
      const n = Math.floor(phase),
        t = phase - n
      beam(
        !!((count + n) % 2),
        still ? 0.46 : 0.25 + 1.12 * t * t * (3 - 2 * t),
        inks[(count + n) % inks.length],
        still ? 0.53 : 0.63 * Math.sin(Math.PI * t),
      )
    }
    ctx.restore()
  }
  return {
    draw,
    dispose() {
      room?.removeEventListener('lamp-letter', strike)
      delete canvas.dataset.lamps
    },
  }
}
