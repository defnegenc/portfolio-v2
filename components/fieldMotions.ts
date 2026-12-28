/* The canvases behind the secret words.

   Each one is a small simulation on the field's own grid, in square cells.
   Every frame it fills three numbers per cell and the engine paints them with
   the same tiles, sizes and paper as everything else:

     v     how strongly the cell is lit, 0..1 (size and opacity of the tile)
     hue   where it sits in the rainbow, in turns
     lit   how close it is to white, 0..1 */

export type SecretMotion = 'puddle' | 'foil' | 'aurora'
/** Ways to glisten, on /suns to choose from. No word opens them yet. */
export type GlistenMotion = 'glisten' | 'sheen' | 'rays' | 'stardust' | 'strands'

export type Pointer = {
  /** on the field right now */
  on: boolean
  x: number; y: number
  /** where it went since the last frame: x, y pairs, at most a cell apart */
  path: number[]
  /** it was asked for by name, so it should run without waiting for the cursor */
  alone: boolean
  /** the part of the field that is on screen, in cells */
  view: { x: number; y: number; w: number; h: number }
}

export type Sim = {
  v: Float32Array; hue: Float32Array; lit: Float32Array
  /** it is light falling on the sun's breathing field, so it turns tiles white */
  shines?: boolean
  /** how far the light goes to white: 1 all the way, less for a lighter tint of the color */
  glare?: number
  /** a surface that is there before the cursor comes: how much each cell faces the light, 0..1. Only drawn in the whole rainbow */
  folds?: Float32Array
  /** how far apart the colors split in the whole rainbow, like oil on water */
  oil?: number
  /** how much of the light is the cursor's own, 0..1. Only that part goes through the rainbow, where the rest is one color. All of it when left out */
  mine?: Float32Array
  step: (dt: number, t: number, p: Pointer) => void
}

export type Maker = (w: number, h: number) => Sim

const clamp = (x: number, a = 0, b = 1) => x < a ? a : x > b ? b : x
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt)
const TAU = Math.PI * 2

// smooth 3D value noise, 0..1
const HASH = (() => {
  const a = new Float32Array(4096)
  let s = 1234567
  for (let i = 0; i < a.length; i++) { s = (s * 1664525 + 1013904223) >>> 0; a[i] = s / 4294967296 }
  return a
})()
const hash = (x: number, y: number, z: number) => HASH[(x * 73 + y * 1021 + z * 2467) & 4095]
function noise(x: number, y: number, z = 0) {
  const x0 = Math.floor(x), y0 = Math.floor(y), z0 = Math.floor(z)
  let fx = x - x0, fy = y - y0, fz = z - z0
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz)
  let out = 0
  for (let k = 0; k < 2; k++) {
    const a = hash(x0, y0, z0 + k), b = hash(x0 + 1, y0, z0 + k), c = hash(x0, y0 + 1, z0 + k), d = hash(x0 + 1, y0 + 1, z0 + k)
    out += (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) * (k ? fz : 1 - fz)
  }
  return out
}

const blank = (n: number) => ({ v: new Float32Array(n), hue: new Float32Array(n), lit: new Float32Array(n) })
// a short band gets smaller effects, so the shape of each one still fits
const scaleOf = (h: number) => clamp(h / 50, 0.5, 1.3)

// ── Puddle ──────────────────────────────────────────────────────────────
/* Still water, seen from above. Asked for by name, drops fall on it by
   themselves. The cursor leaves a wake either way, and without the name the
   drops only fall around the cursor. */
const puddle: Maker = (w, h) => {
  const n = w * h, o = blank(n), S = scaleOf(h)
  let a = new Float32Array(n), b = new Float32Array(n), owed = 0, wait = 0
  // the same water with only the cursor's ripples on it, to tell them from the drops
  let own = new Float32Array(n), before = new Float32Array(n), awake = 0
  const mine = new Float32Array(n)
  const press = (x: number, y: number, r: number, amp: number, cursor = false) => {
    for (let yy = Math.max(1, Math.floor(y - r * 2)); yy <= Math.min(h - 2, y + r * 2); yy++) for (let xx = Math.max(1, Math.floor(x - r * 2)); xx <= Math.min(w - 2, x + r * 2); xx++) {
      const g = amp * Math.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (r * r)), i = yy * w + xx
      // both frames, so the water is let go rather than struck
      a[i] -= g; b[i] -= g
      if (cursor) { own[i] -= g; before[i] -= g }
    }
  }
  const ripple = (a: Float32Array, b: Float32Array) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = a[i]
      const l = x ? -1 : 0, r = x < w - 1 ? 1 : 0, u = y ? -w : 0, d = y < h - 1 ? w : 0
      // the corners count too, or the rings come out square
      const near = a[i + l] + a[i + r] + a[i + u] + a[i + d], far = a[i + l + u] + a[i + r + u] + a[i + l + d] + a[i + r + d]
      b[i] = v + (v - b[i]) * 0.984 + (near * 4 + far - 20 * v) * 0.0235 - v * 0.0006
    }
  }
  let first = true
  return { ...o, oil: 3, mine, step(dt, t, p) {
    awake = p.path.length ? 12 : Math.max(0, awake - dt)
    // a long sweep is shared out along its length, so it never floods the field
    const wake = 0.05 / (1 + p.path.length / 14)
    for (let k = 0; k < p.path.length; k += 2) press(p.path[k], p.path[k + 1], Math.max(1.5, 1.9 * S), wake, true)
    if ((p.on || p.alone) && (wait -= dt) < 0) {
      const { view } = p
      // a small canvas gets fewer drops, or the rings would fill it
      wait = (0.45 + Math.random() * 0.75) * clamp(6500 / (view.w * view.h), 1, 3.5)
      let x = p.x, y = p.y
      if (p.alone) {
        // the first one lands in the middle, so asking for it is answered at once
        x = view.x + view.w * (first ? 0.5 : 0.06 + 0.88 * Math.random()); y = view.y + view.h * (first ? 0.5 : 0.12 + 0.76 * Math.random())
        first = false
      } else {
        const g = Math.random() * TAU, r = Math.sqrt(Math.random()) * 26 * S
        x += Math.cos(g) * r * 1.4; y += Math.sin(g) * r * 0.8
      }
      press(x, clamp(y, 3, h - 4), Math.max(1.7, 2 * S), 1.3 + Math.random() * 0.8)
    }
    for (owed = Math.min(5, owed + dt * 90); owed >= 1; owed--) {
      ripple(a, b); [a, b] = [b, a]
      if (awake) { ripple(own, before); [own, before] = [before, own] }
    }
    if (!awake) { own.fill(0); before.fill(0) }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = a[i]
      const gx = (x < w - 1 ? a[i + 1] : v) - (x ? a[i - 1] : v), gy = (y < h - 1 ? a[i + w] : v) - (y ? a[i - w] : v)
      o.v[i] = 0.92 * clamp(Math.hypot(gx, gy) * 7.5 + Math.abs(v) * 2.4 - 0.05)
      o.lit[i] = 0.35 * clamp((gx + gy) * 4 - 0.2)
      o.hue[i] = 0.1 * Math.sin(v * 5 + (gx + gy) * 3 + x * 0.012 + t * 0.15)
      if (!awake) { mine[i] = 0; continue }
      const m = own[i], mx = (x < w - 1 ? own[i + 1] : m) - (x ? own[i - 1] : m), my = (y < h - 1 ? own[i + w] : m) - (y ? own[i - w] : m)
      const ours = Math.hypot(mx, my) * 7.5 + Math.abs(m) * 2.4, drops = Math.hypot(gx - mx, gy - my) * 7.5 + Math.abs(v - m) * 2.4
      mine[i] = clamp(ours * 1.6 / (ours + drops + 0.02) - 0.2)
    }
  } }
}

// ── Foil ────────────────────────────────────────────────────────────────
/* Crumpled foil. Every fold leans its own way, so as the light in your hand
   moves, each one slowly catches it and lets it go. */
const foil: Maker = (w, h) => {
  const n = w * h, o = blank(n), S = scaleOf(h), gap = 9.5 * Math.max(0.7, S)
  const nx = new Float32Array(n), ny = new Float32Array(n), id = new Float32Array(n), crease = new Float32Array(n), folds = new Float32Array(n)
  const r = (a: number, b: number, c: number) => hash(a + 50, b + 50, c)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const cx = Math.floor(x / gap), cy = Math.floor(y / gap)
    let d1 = 1e9, d2 = 1e9, bx = 0, by = 0
    for (let q = -2; q <= 2; q++) for (let k = -2; k <= 2; k++) {
      const sx = (cx + k + r(cx + k, cy + q, 1)) * gap, sy = (cy + q + r(cx + k, cy + q, 2)) * gap
      const d = Math.hypot(x - sx, y - sy)
      if (d < d1) { d2 = d1; d1 = d; bx = cx + k; by = cy + q } else if (d < d2) d2 = d
    }
    const a = r(bx, by, 3) * TAU, m = Math.sqrt(r(bx, by, 4)) * 0.95
    nx[i] = Math.cos(a) * m; ny[i] = Math.sin(a) * m
    id[i] = r(bx, by, 5)
    crease[i] = Math.exp(-(d2 - d1) * 0.9)
    // lit from the top left, and each fold bends a little from one side to the other
    folds[i] = clamp(0.5 - (nx[i] + ny[i]) * 0.36 + ((x - (bx + 0.5) * gap) * nx[i] + (y - (by + 0.5) * gap) * ny[i]) / gap * 0.22)
  }
  let lx = w / 2, ly = h / 2, pres = 0
  const face = new Float32Array(n), halo = new Float32Array(n), pass = new Float32Array(n), B = Math.max(2, Math.round(4 * S))
  // a running average along rows, then columns
  const spread = (src: Float32Array, out: Float32Array, len: number, lines: number, step: number, line: number) => {
    for (let l = 0; l < lines; l++) {
      let sum = 0
      const at = l * line
      for (let k = 0; k < Math.min(len, B); k++) sum += src[at + k * step]
      for (let k = 0; k < len; k++) {
        if (k + B < len) sum += src[at + (k + B) * step]
        if (k - B - 1 >= 0) sum -= src[at + (k - B - 1) * step]
        out[at + k * step] = sum / (B * 2 + 1)
      }
    }
  }
  return { ...o, folds, oil: 5, step(dt, t, p) {
    if (p.on && pres < 0.02) { lx = p.x; ly = p.y }
    pres += ((p.on ? 1 : 0) - pres) * ease(p.on ? 2.5 : 1, dt)
    if (p.on) { const k = ease(4.5, dt); lx += (p.x - lx) * k; ly += (p.y - ly) * k }
    const R = 42 * S, k = ease(5, dt), sx = Math.sin(t * 0.35) * 0.06, sy = Math.cos(t * 0.28) * 0.06
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const dx = (x - lx) / R + sx, dy = (y - ly) / R + sy, d2 = dx * dx + dy * dy
      if (d2 > 5 || pres < 0.01) { face[i] += -face[i] * k; o.lit[i] += -o.lit[i] * k; continue }
      const fall = Math.exp(-d2 * 1.15) * pres
      const spec = Math.exp(-((dx - nx[i]) ** 2 + (dy - ny[i]) ** 2) * 5.5)
      const v = clamp(fall * (0.44 + 0.85 * spec + crease[i] * 0.12))
      const lit = spec * spec * fall * 0.32
      face[i] += (v - face[i]) * k; o.lit[i] += (lit - o.lit[i]) * k
      // each fold is a shade of the swatch, never a trip round the wheel
      o.hue[i] = 0.085 * Math.sin(((dx * nx[i] + dy * ny[i]) * 0.75 + id[i] + (dx * ny[i] - dy * nx[i]) * 0.35 + t * 0.012) * TAU)
    }
    for (let i = 0; i < n; i++) pass[i] = face[i] * face[i]
    spread(pass, halo, w, h, 1, w); spread(halo, pass, h, w, w, 1)
    spread(pass, halo, w, h, 1, w); spread(halo, pass, h, w, w, 1)
    for (let i = 0; i < n; i++) o.v[i] = Math.min(1, face[i] + pass[i] * 0.95)
  } }
}

// ── Aurora ──────────────────────────────────────────────────────────────
/* The cursor hangs a curtain of light along its path. The hem follows where
   it went, soft rays climb from it, and the whole cloth slowly folds. */
const aurora: Maker = (w, h) => {
  const o = blank(w * h)
  let base = new Float32Array(w).fill(h * 0.75), e = new Float32Array(w)
  let base2 = new Float32Array(w), e2 = new Float32Array(w)
  // the hem stays in the lower half, so there is always room above it for the rays
  const tall = h * 0.75, reach = 13, hem = (y: number) => h * 0.58 + clamp(y / h) * h * 0.36
  return { ...o, step(dt, t, p) {
    const pull = (x: number, y: number, much: number) => {
      for (let c = Math.max(0, Math.floor(x - reach * 2)); c <= Math.min(w - 1, x + reach * 2); c++) {
        const f = Math.exp(-((c - x) ** 2) / (reach * reach))
        base[c] += (y - base[c]) * (e[c] < 0.03 ? 1 : f * much)
        if (f > e[c]) e[c] += (f - e[c]) * much
      }
    }
    for (let k = 0; k < p.path.length; k += 2) pull(p.path[k], hem(p.path[k + 1]), 0.14)
    if (p.on) pull(p.x, hem(p.y), ease(6, dt))
    const fade = Math.exp(-dt / 6), mix = Math.min(0.4, dt * 9)
    for (let c = 0; c < w; c++) {
      const a = Math.max(0, c - 1), b = Math.min(w - 1, c + 1), all = e[a] + e[b] + e[c] * 2 + 1e-6
      e2[c] = (e[c] + ((e[a] + e[b]) / 2 - e[c]) * mix) * fade
      base2[c] = base[c] + ((e[a] * base[a] + e[b] * base[b] + (e[c] * 2 + 1e-6) * base[c]) / all - base[c]) * mix
    }
    ;[e, e2] = [e2, e]; [base, base2] = [base2, base]
    o.v.fill(0)
    for (let x = 0; x < w; x++) {
      const n1 = noise(x * 0.05, t * 0.16), n2 = noise(x * 0.2 - t * 0.3, t * 0.25 + 40)
      const len = tall * (0.45 + 1.1 * n1), ray = 0.5 + 0.95 * n2
      const wave = 2 * Math.sin(x * 0.07 + t * 0.4) + Math.sin(x * 0.16 - t * 0.55)
      for (let y = 0; y < h; y++) {
        const fx = clamp(x + 3 * Math.sin(y * 0.09 + t * 0.35 + x * 0.03), 0, w - 1), f0 = fx | 0, f1 = Math.min(w - 1, f0 + 1), ff = fx - f0
        const en = e[f0] + (e[f1] - e[f0]) * ff
        if (en < 0.02) continue
        const up = base[f0] + (base[f1] - base[f0]) * ff + wave - y
        const i = y * w + x
        o.v[i] = Math.min(0.95, Math.sqrt(en) * ray * (up < 0 ? Math.exp(up * 0.45) : Math.exp(-up / len)))
        // the colour climbs with the rays and drifts along the cloth
        o.hue[i] = clamp(up / tall, -0.1, 1.6) * 0.45 + x * 0.005 + n1 * 0.2 + t * 0.015
      }
    }
  } }
}

// ── Glistening ──────────────────────────────────────────────────────────
/* Four quiet ways to shine. Each runs slowly by itself and answers the cursor
   by growing brighter around it, never by speeding up. */

/** A small four-pointed light, shared between cells so it can glide. `arm` is how far its points reach. */
function glint(o: Omit<Sim, 'step'>, w: number, h: number, x: number, y: number, bright: number, arm: number, hue: number) {
  const n = Math.ceil(arm) + 1, x0 = Math.floor(x), y0 = Math.floor(y)
  for (let r = Math.max(0, y0 - n); r <= Math.min(h - 1, y0 + n); r++) for (let c = Math.max(0, x0 - n); c <= Math.min(w - 1, x0 + n); c++) {
    const ax = Math.abs(c - x), ay = Math.abs(r - y)
    const point = Math.max(clamp(1 - ax) * clamp(1 - ay / (arm + 1)), clamp(1 - ay) * clamp(1 - ax / (arm + 1)))
    const v = bright * point ** 1.25, i = r * w + c
    if (v > o.lit[i]) { o.lit[i] = v; o.v[i] = Math.max(o.v[i], v); o.hue[i] = hue }
  }
}

/** The cursor, but steadier, and how present it is. */
function follow() {
  const at = { x: 0, y: 0, here: 0 }
  return (p: Pointer, dt: number, rate = 5) => {
    if (p.on && at.here < 0.02) { at.x = p.x; at.y = p.y }
    if (p.on) { const k = ease(rate, dt); at.x += (p.x - at.x) * k; at.y += (p.y - at.y) * k }
    at.here += ((p.on ? 1 : 0) - at.here) * ease(p.on ? 4 : 1.2, dt)
    return at
  }
}

// Light on water: tiles take turns, each one slowly brightening and dimming.
const glisten: Maker = (w, h) => {
  const o = blank(w * h), S = scaleOf(h), hand = follow()
  const dots: { x: number; y: number; at: number; every: number; tint: number; arm: number }[] = []
  for (let y = 1; y < h; y += 4) for (let x = 1; x < w; x += 4) if (Math.random() < 0.8) dots.push({
    x: x + Math.floor(Math.random() * 4), y: y + Math.floor(Math.random() * 4), arm: Math.random() < 0.16 ? 2 + Math.random() * 2 : Math.random() * 1.2, at: Math.random() * TAU, every: 3.5 + Math.random() * 4.5, tint: Math.random() - 0.5,
  })
  return { ...o, shines: true, glare: 0.85, step(dt, t, p) {
    const a = hand(p, dt), R = 24 * S
    const near = (x: number, y: number) => a.here * Math.exp(-((x - a.x) ** 2 + ((y - a.y) * 1.25) ** 2) / (R * R))
    // it gathers in slow pools, the way it does on a lake
    const pool = (x: number, y: number) => clamp(noise(x * 0.028 + t * 0.03, y * 0.05, t * 0.05) * 2.2 - 0.62)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const g = clamp(pool(x, y) * 0.4 + near(x, y))
      o.v[i] = g * 0.6; o.lit[i] = g * 0.16; o.hue[i] = 0.07 * Math.sin(x * 0.03 + y * 0.05 + t * 0.12)
    }
    for (const d of dots) {
      const s = 0.5 + 0.5 * Math.sin(d.at + t * TAU / d.every), much = clamp(0.12 + pool(d.x, d.y) * 0.8 + near(d.x, d.y) * 1.2)
      const b = s * s * s * much
      if (b > 0.06) glint(o, w, h, d.x, d.y, b, d.arm * s, d.tint * 0.14)
    }
  } }
}

// Satin: one broad band of light glides over soft folds. The cursor holds it.
const sheen: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const lean = 0.55, span = w + h * lean, wide = clamp(span * 0.14, 10, 34)
  let at = -1, mine = 0.14
  return { ...o, shines: true, glare: 0.55, step(dt, t, p) {
    const a = hand(p, dt)
    // by itself it crosses, leaves, and takes its time coming back
    if (p.alone) mine = (mine + dt / 12) % 1
    const own = (mine * 1.3 - 0.15) * span, want = a.x + a.y * lean
    if (at < 0 && p.on) at = want
    const k = a.here * a.here * (3 - 2 * a.here), to = own + (want - own) * k
    at = a.here > 0.02 ? at + (to - at) * ease(2.4, dt) : own
    if (p.on || a.here > 0.5) mine = clamp((at / span + 0.15) / 1.3, 0, 0.999)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x + y * lean + (noise(x * 0.018, y * 0.026, t * 0.05) - 0.5) * wide * 1.7
      const d = (u - at) / wide
      const fold = 0.5 + 0.5 * Math.sin(u * 0.3 + noise(x * 0.03, y * 0.02, 7) * 6)
      const band = Math.exp(-d * d) + 0.42 * Math.exp(-((d - 2.1) ** 2) * 2.4) + 0.24 * Math.exp(-((d + 2) ** 2) * 3)
      o.v[i] = 0.9 * clamp(band * (0.6 + 0.4 * fold))
      // the crest of each fold catches it, the valley stays in color
      o.lit[i] = 0.92 * band * band * (0.22 + 0.78 * fold * fold)
      o.hue[i] = clamp(d, -2, 2) * 0.04
    }
  } }
}

// Light through a high window: long soft shafts that sway. They stay put, and the one you stand in brightens.
const rays: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  let from = w * 0.5
  return { ...o, shines: true, glare: 0.55, step(dt, t, p) {
    const a = hand(p, dt, 3.5)
    const rest = w * (0.5 + 0.12 * Math.sin(t * 0.11)), top = -h * 0.42
    from += (rest + (a.x - rest) * a.here * 0.12 - from) * ease(1.2, dt)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const dy = y - top, turn = (x - from) / dy
      const n1 = noise(turn * 4.2 + 30, t * 0.07), n2 = noise(turn * 11 + 60 - t * 0.05, t * 0.11)
      const shaft = clamp(n1 * 1.55 + n2 * 0.8 - 0.72) * Math.exp(-turn * turn * 0.75)
      const down = y / h
      // brighter along the shaft the cursor is standing in
      const near = a.here * Math.exp(-(((x - a.x) / (w * 0.09 + 6)) ** 2))
      o.v[i] = 0.95 * clamp(shaft * (1.25 - 0.85 * down) * (0.85 + near * 0.6) + near * 0.16 * (1 - down * 0.5))
      o.lit[i] = clamp(shaft * (1.15 - 0.95 * down) * (0.8 + near * 0.5) + near * 0.12 * (1 - down))
      o.hue[i] = clamp(turn, -1.5, 1.5) * 0.07 + down * 0.05
    }
  } }
}

// Stardust: motes lift slowly off your path, brighten once, and are gone.
const stardust: Maker = (w, h) => {
  const o = blank(w * h), S = scaleOf(h), warm = new Float32Array(w * h)
  type Mote = { arm: number; x: number; y: number; up: number; sway: number; age: number; life: number; bright: number; tint: number }
  let motes: Mote[] = [], due = 0, walked = 0
  const hand = follow()
  const lift = (x: number, y: number, bright: number) => {
    if (motes.length < 700) motes.push({ arm: Math.random() < 0.2 ? 1.5 + Math.random() * 1.5 : Math.random(), x, y, up: 1.2 + Math.random() * 2.4, sway: Math.random() * TAU, age: 0, life: 3 + Math.random() * 3.5, bright, tint: Math.random() - 0.5 })
  }
  return { ...o, shines: true, glare: 0.85, step(dt, t, p) {
    const a = hand(p, dt), { view } = p
    if (p.alone || p.on) for (due += dt * view.w * view.h / 330; due >= 1; due--) lift(view.x + Math.random() * view.w, view.y + Math.random() * view.h, 0.35 + Math.random() * 0.4)
    const off = () => (Math.random() + Math.random() + Math.random() - 1.5) * 11 * S
    for (let k = 0; k < p.path.length; k += 2) if ((walked += 1) % 2 === 0) lift(p.path[k] + off(), p.path[k + 1] + off(), 0.7 + Math.random() * 0.3)
    if (p.on && Math.random() < dt * 14) lift(a.x + off(), a.y + off(), 0.6 + Math.random() * 0.4)
    const cool = Math.exp(-dt * 0.9), R = 13 * S
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const d2 = ((x - a.x) ** 2 + (y - a.y) ** 2) / (R * R)
      const g = d2 < 6 ? a.here * Math.exp(-d2) : 0
      warm[i] = Math.max(warm[i] * cool, g)
      o.v[i] = warm[i] * 0.7; o.lit[i] = warm[i] * 0.3; o.hue[i] = 0.08 * Math.sin(x * 0.04 - y * 0.05 + t * 0.15)
    }
    motes = motes.filter(m => {
      m.age += dt; m.y -= m.up * dt; m.x += Math.sin(m.sway + t * 0.7) * 0.9 * dt
      const b = Math.sin(Math.min(1, m.age / m.life) * Math.PI)
      if (b > 0.05) glint(o, w, h, m.x, m.y, b * m.bright, m.arm * b, m.tint * 0.2)
      return m.age < m.life && m.y > -2
    })
  } }
}

// ── Strands ─────────────────────────────────────────────────────────────
// Loose threads lying across the field. They lie still until the cursor comes, then they sway slowly and gather toward it.
const strands: Maker = (w, h) => {
  const o = blank(w * h), hand = follow(), many = clamp(Math.round(h / 10), 3, 10), gap = h / many, soft = clamp(gap * 0.16, 0.9, 1.7)
  let t = 0
  return { ...o, step(dt, _, p) {
    const a = hand(p, dt, 3), R = 26 * scaleOf(h)
    t += dt * a.here
    o.v.fill(0); o.lit.fill(0)
    for (let k = 0; k < many; k++) for (let x = 0; x < w; x++) {
      let y = (k + 0.5) * gap + gap * (0.85 * Math.sin(x * 0.021 + k * 1.7 + t * 0.22) + 0.4 * Math.sin(x * 0.049 - k * 2.9 - t * 0.16))
      const near = a.here * Math.exp(-(((x - a.x) / R) ** 2) - ((y - a.y) / (gap * 2.2)) ** 2)
      y += (a.y - y) * near * 0.6
      // the light along a thread wanders, so no two are equally bright
      const bright = 0.4 + 0.5 * noise(x * 0.02 - t * 0.12, k * 7.3, t * 0.06) + near * 0.25
      for (let r = Math.max(0, Math.ceil(y - soft * 2.5)); r <= Math.min(h - 1, y + soft * 2.5); r++) {
        const v = bright * Math.exp(-(((r - y) / soft) ** 2)), i = r * w + x
        if (v > o.v[i]) { o.v[i] = v; o.lit[i] = v * v * 0.25; o.hue[i] = 0.05 * Math.sin(k * 2.1) }
      }
    }
  } }
}

export const SIMS: Record<SecretMotion | GlistenMotion, Maker> = { puddle, foil, aurora, glisten, sheen, rays, stardust, strands }
