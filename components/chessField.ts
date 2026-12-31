// One board folded around the paper. The addresses stay a8..h1 on resize.
const glyph: Record<string, number[]> = {
  // Seven bits per row, one ink per side.
  p: [0, 0, 28, 28, 8, 8, 28, 62, 0],
  r: [85, 127, 127, 62, 28, 28, 28, 62, 127],
  n: [12, 30, 55, 127, 103, 14, 28, 62, 127],
  b: [8, 28, 54, 46, 28, 8, 28, 62, 127],
  q: [73, 73, 107, 127, 62, 28, 28, 62, 127],
  k: [8, 28, 8, 119, 127, 62, 28, 62, 127],
}
export function chessField(canvas: HTMLCanvasElement, paper: { current: HTMLElement | null }) {
  const pieces = Array.from('rnbqkbnrpppppppp' + ' '.repeat(32) + 'PPPPPPPPRNBQKBNR')
  const kill = new AbortController(),
    opts = { signal: kill.signal }
  const cells = pieces.map(() => ({ x: 0, y: 0 }))
  let unit = 0,
    held = -1,
    hover = -1,
    px = -1,
    py = -1,
    start = 0,
    drop = -1,
    replay = -1
  canvas.dataset.chess = 'on'
  function layout(w: number, h: number) {
    const sheet = paper.current?.getBoundingClientRect(),
      r = canvas.getBoundingClientRect()
    if (!sheet) return
    const top = sheet.top - r.top,
      bottom = sheet.bottom - r.top,
      left = sheet.left - r.left,
      right = sheet.right - r.left
    const across = Math.min(left, w - right, h / 2),
      vertical = Math.min(top, h - bottom, w / 2)
    const side = across > vertical
    unit = Math.max(1, Math.floor((Math.max(across, vertical) - 4) / 4))
    cells.forEach((c, i) => {
      const a = i % 8,
        b = i >> 3
      c.x = side ? (a < 4 ? left - 4 : right + 4) + (a - 4) * unit : Math.floor(w / 2) + (a - 4) * unit
      c.y = side ? Math.floor(h / 2) + (b - 4) * unit : (b < 4 ? top - 4 : bottom + 4) + (b - 4) * unit
    })
  }
  function hit(x: number, y: number) {
    return cells.findIndex((c) => x >= c.x && y >= c.y && x < c.x + unit && y < c.y + unit)
  }
  function act(i: number, live: boolean) {
    if (i < 0 || i >= 64) {
      if (held < 0) return
      held = -1
      i = 64
    } else if (held < 0) {
      if (pieces[i] === ' ') return
      held = i
    } else {
      const j = held
      ;[pieces[i], pieces[j]] = [pieces[j], pieces[i]]
      held = -1
      drop = i
    }
    start = performance.now()
    if (live) canvas.dispatchEvent(new CustomEvent('chess-pick', { bubbles: true, detail: i }))
  }
  function locate(e: PointerEvent) {
    if (!e.isPrimary) return
    const r = canvas.getBoundingClientRect()
    px = e.clientX - r.left
    py = e.clientY - r.top
    replay = -1
    layout(r.width, r.height)
    hover = hit(px, py)
  }
  let down = -1
  canvas.addEventListener('pointermove', locate, opts)
  canvas.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button !== 0 || !e.isPrimary) return
      locate(e)
      down = e.pointerId
      e.preventDefault()
    },
    opts,
  )
  canvas.addEventListener(
    'pointerup',
    (e) => {
      if (e.pointerId !== down || e.button !== 0) return
      down = -1
      locate(e)
      act(hover, true)
    },
    opts,
  )
  function leave() {
    px = py = hover = down = replay = -1
  }
  canvas.addEventListener('pointerleave', leave, opts)
  canvas.addEventListener(
    'pointercancel',
    () => {
      leave()
      act(64, true)
    },
    opts,
  )
  window.addEventListener(
    'keydown',
    (e) => {
      if (e.key === 'Escape') act(64, true)
    },
    opts,
  )
  canvas.addEventListener(
    'chess-replay',
    (e) => {
      const i = (e as CustomEvent<number>).detail
      replay = i < 64 ? i : -1
      act(i, false)
    },
    opts,
  )
  // Cache a fine tiled ground. The piece pixels span several ground cells.
  const bed = document.createElement('canvas')
  let signature = ''
  function draw(ctx: CanvasRenderingContext2D, w: number, h: number, light: boolean, still: boolean) {
    layout(w, h)
    const u = unit
    if (!u) return
    if (replay >= 0) {
      px = cells[replay].x + u / 2
      py = cells[replay].y + u / 2
    }
    hover = hit(px, py)
    const id = [w, h, u, cells[0].x, cells[0].y, cells[63].x, cells[63].y, light, canvas.width].join('/')
    if (id !== signature) {
      signature = id
      bed.width = canvas.width
      bed.height = canvas.height
      const b = bed.getContext('2d')!
      b.scale(bed.width / w, bed.height / h)
      b.fillStyle = light ? '#f4f2ec' : '#111110'
      b.fillRect(0, 0, w, h)
      const m = 13,
        s = u / m
      for (let y = 0; y < h; y += s)
        for (let x = 0; x < w; x += s) {
          b.fillStyle = light ? '#292823' : '#ede7d9'
          b.globalAlpha = 0.075
          b.fillRect(x, y, s * 0.68, s * 0.68)
        }
      b.globalAlpha = 1
      cells.forEach(({ x, y }, i) => {
        const odd = ((i >> 3) + i) % 2
        b.fillStyle = light ? '#ede9df' : '#151513'
        b.fillRect(x, y, u, u)
        b.fillStyle = (light ? ['#d4d0c4', '#86837b'] : ['#aaa79d', '#484742'])[odd]
        for (let a = 0; a < m; a++)
          for (let j = 0; j < m; j++) {
            b.fillRect(x + a * s, y + j * s, s * 0.92, s * 0.92)
          }
        b.globalAlpha = 1
      })
    }
    ctx.save()
    ctx.globalAlpha = 1
    ctx.drawImage(bed, 0, 0, w, h)
    const t = still ? 1 : Math.min(1, (performance.now() - start) / 180)
    function piece(key: string, X: number, Y: number, scale: number) {
      const white = key === key.toUpperCase(),
        rows = glyph[key.toLowerCase()]
      const s = (u * scale) / 13,
        x = X - s * 3.5,
        y = Y - s * 4.5
      for (let k = 0; k < 2; k++) {
        const d = k ? 0 : s * 0.28
        ctx.fillStyle = k ? (white ? '#fff8e5' : '#161615') : white ? '#272623' : '#e5dfd1'
        rows.forEach((row, j) => {
          for (let i = 0; i < 7; i++)
            if (row & (64 >> i))
              ctx.fillRect(x + i * s - d, y + j * s - d, s + d * 2 + 0.15, s + d * 2 + 0.15)
        })
      }
    }
    cells.forEach(({ x, y }, i) => {
      if (i === hover || held === i) {
        ctx.fillStyle = i === hover ? '#efb85bb5' : '#f4d39452'
        ctx.fillRect(x, y, u, u)
        ctx.strokeStyle = i === hover ? '#ffdb91' : '#dba760'
        ctx.lineWidth = 2
        ctx.strokeRect(x + 1, y + 1, u - 2, u - 2)
      }
      if (i !== held && pieces[i] !== ' ')
        piece(pieces[i], x + u / 2, y + u / 2, 1 + (drop === i && held < 0 ? 0.13 * (1 - t) : 0))
    })
    if (held >= 0) {
      const c = cells[held],
        x = px < 0 ? c.x + u / 2 : px,
        y = px < 0 ? c.y + u / 2 : py
      const lift = (0.55 + 0.17 * t) * u
      // Slide the lifted piece along the edge instead of losing it behind the paper.
      const side = cells[0].y === cells[4].y && cells[4].x - cells[3].x > u + 1
      const a = side ? (x < w / 2 ? 0 : 4) : y < h / 2 ? 0 : 32
      const edge = cells[a],
        clamp = (n: number, l: number, r: number) => Math.min(r, Math.max(l, n))
      const Y = clamp(y - lift, edge.y + 0.52 * u, edge.y + (side ? 7.48 : 3.48) * u)
      const offset = Math.max(0, 0.6 * u - Math.abs(Y - y))
      const X = clamp(
        x + (x - edge.x < u ? offset : -offset),
        edge.x + 0.4 * u,
        edge.x + (side ? 3.6 : 7.6) * u,
      )
      piece(pieces[held], X, Y, 1 + 0.25 * t)
    }
    if (px >= 0) {
      ctx.translate(px, py)
      const a = Math.min(2.45, Math.max(1.5, u / 26))
      ctx.scale(px > w - 35 ? -a : a, py > h - 42 ? -a : a)
      // Keep the hotspot at (0,0) and cut the diagonal in two-pixel steps.
      ctx.beginPath()
      ctx.moveTo(0, 0)
      for (let n = 1; n <= 6; n++) {
        ctx.lineTo(n * 2, (n - 1) * 2)
        ctx.lineTo(n * 2, n * 2)
      }
      for (const [x, y] of [
        [8, 12],
        [8, 14],
        [10, 14],
        [10, 18],
        [6, 18],
        [6, 16],
        [4, 16],
        [4, 12],
        [2, 12],
        [2, 14],
        [0, 14],
      ])
        ctx.lineTo(x, y)
      ctx.closePath()
      ctx.fillStyle = held < 0 ? '#fffaf0' : '#ffb444'
      ctx.fill()
      ctx.strokeStyle = '#121210'
      ctx.lineWidth = 1.15
      ctx.stroke()
    }
    ctx.restore()
  }
  return {
    draw,
    dispose() {
      kill.abort()
      delete canvas.dataset.chess
    },
  }
}
