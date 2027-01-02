/* The canvases behind the secret words.

   Each one is a small simulation on the field's own grid, in square cells.
   Every frame it fills three numbers per cell and the engine paints them with
   the same tiles, sizes and paper as everything else:

     v     how strongly the cell is lit, 0..1 (size and opacity of the tile).
           Below 0 it is left empty, so the paper shows
     hue   where it sits in the rainbow, in turns
     lit   how close it is to white, 0..1 */

export type SecretMotion = 'puddle' | 'foil' | 'aurora'
/** Patterns that cast light on the breathing tiles. */
export type GlistenMotion = 'machine' | 'silicon' | 'circuit' | 'feel' | 'soul' | 'alloy' | 'createPrint' | 'wheat' | 'grass' | 'cumulus' | 'growth' | 'creativity' | 'imagination' | 'glisten' | 'sheen' | 'rays' | 'godRays' | 'feather' | 'passing' | 'moon' | 'day' | 'warmth' | 'fluffy' | 'dopamine' | 'dream' | 'idea' | 'infinity' | 'fog' | 'disco' | 'stardust' | 'wishes' | 'space' | 'strands' | 'sound' | 'music' | 'voice' | 'waves' | 'beach' | 'air' | 'updraft' | 'breath' | 'originality' | 'explosion' | 'mirror' | 'trippy' | 'matrix' | 'lavaLamp' | 'kaleidoscope' | 'dizzy' | 'drunk' | 'metal' | 'dewy' | 'juicy' | 'human' | 'pulse' | 'love' | 'texts' | 'feed' | 'doomscroll' | 'broken' | 'overload' | 'insanity' | 'sanity' | 'club' | 'typing' | 'writer' | 'mosaic'

export type Pointer = {
  /** Height of one displayed glyph row in field cells. */
  rowHeight?: number
  /** on the field right now */
  on: boolean
  x: number; y: number
  /** where it went since the last frame: x, y pairs, at most a cell apart */
  path: number[]
  /** Smoothed pointer speed in CSS pixels per second, independent of playback pace. */
  speed?: number
  pace?: number
  strike?: boolean
  hard?: boolean
  basement?: boolean
  reduced?: boolean
  lightMode?: boolean
  noise?: (x: number, y: number) => number
  reverse?: boolean
  /** the visitor asked their device for less motion, for a canvas that slows down where others stop */
  gentle?: boolean
  /** How much larger than usual to draw, for a maxxing word. Moves smoothly from 1. */
  grow?: number
  /** How much closer the field is seen, when `view` is only the part of it that shows. */
  close?: number
  /** it was asked for by name, so it should run without waiting for the cursor */
  alone: boolean
  /** the part of the field that is on screen, in cells */
  view: { x: number; y: number; w: number; h: number }
  cover?: { x: number; y: number; w: number; h: number }
}

export type Sim = {
  afterimage?: number
  symbols?: Map<number, string>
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
  /** where that light sits in the whole rainbow, in turns, when it isn't `hue` split by `oil` */
  wheel?: Float32Array
  /** it is stronger near the cursor in one color too, where otherwise only a rainbow is */
  gathers?: boolean
  /** Seconds before a one-shot simulation settles and waits for input. */
  duration?: number
  splash?: (x: number, y: number, r: number, amp: number) => void
  step: (dt: number, t: number, p: Pointer) => void
}

export type Maker = (w: number, h: number, brushes?: Maker[]) => Sim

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
  return { ...o, oil: 3, mine, splash: press, step(dt, t, p) {
    awake = p.path.length ? 12 : Math.max(0, awake - dt)
    // a long sweep is shared out along its length, so it never floods the field
    const wake = 0.05 / (1 + p.path.length / 14)
    for (let k = 0; k < p.path.length; k += 2) press(p.path[k], p.path[k + 1], Math.max(1.5, 1.9 * S), wake, true)
    if ((p.on || p.alone) && (wait -= dt) < 0) {
      const { view } = p
      // a small canvas gets fewer drops, or the rings would fill it
      wait = (0.45 + Math.random() * 0.75) * clamp(6500 / (view.w * view.h * (p.close ?? 1) ** 2), 1, 3.5)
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
  const curtain = (zone: number) => {
    let base = new Float32Array(w).fill(h * 0.75), e = new Float32Array(w)
    let base2 = new Float32Array(w), e2 = new Float32Array(w)
    return (dt: number, t: number, p: Pointer, top: number, bottom: number, region: (x: number, y: number) => number) => {
      const span = bottom - top, fit = !!p.cover
      const tall = span * (fit ? 0.32 : 0.75)
      const reach = fit ? Math.min(13, Math.max(4, span * 0.25), w * 0.15) : 13
      const bend = fit ? Math.min(1, span / 34) : 1
      const pull = (x: number, y: number, much: number) => {
        if (region(x, y) !== zone) return
        y = top + span * (fit ? 0.52 + clamp((y - top) / span) * 0.24 : 0.58 + clamp(y / h) * 0.36)
        for (let c = Math.max(0, Math.floor(x - reach * 2)); c <= Math.min(w - 1, x + reach * 2); c++) {
          const f = Math.exp(-((c - x) ** 2) / (reach * reach))
          base[c] += (y - base[c]) * (e[c] < 0.03 ? 1 : f * much)
          if (f > e[c]) e[c] += (f - e[c]) * much
        }
      }
      for (let k = 0; k < p.path.length; k += 2) pull(p.path[k], p.path[k + 1], 0.14)
      if (p.on) pull(p.x, p.y, ease(6, dt))
      const fade = Math.exp(-dt / 6), mix = Math.min(0.4, dt * 9)
      for (let c = 0; c < w; c++) {
        const a = Math.max(0, c - 1), b = Math.min(w - 1, c + 1), all = e[a] + e[b] + e[c] * 2 + 1e-6
        e2[c] = (e[c] + ((e[a] + e[b]) / 2 - e[c]) * mix) * fade
        base2[c] = base[c] + ((e[a] * base[a] + e[b] * base[b] + (e[c] * 2 + 1e-6) * base[c]) / all - base[c]) * mix
      }
      ;[e, e2] = [e2, e]; [base, base2] = [base2, base]
      for (let x = 0; x < w; x++) {
        const n1 = noise(x * 0.05, t * 0.16), n2 = noise(x * 0.2 - t * 0.3, t * 0.25 + 40)
        const len = tall * (0.45 + 1.1 * n1), ray = 0.5 + 0.95 * n2
        const wave = 2 * Math.sin(x * 0.07 + t * 0.4) + Math.sin(x * 0.16 - t * 0.55)
        for (let y = top; y < bottom; y++) {
          const fx = clamp(x + 3 * bend * Math.sin(y * 0.09 + t * 0.35 + x * 0.03), 0, w - 1), f0 = fx | 0, f1 = Math.min(w - 1, f0 + 1), ff = fx - f0
          const en = e[f0] + (e[f1] - e[f0]) * ff
          if (en < 0.02) continue
          const up = base[f0] + (base[f1] - base[f0]) * ff + wave * bend - y
          const i = y * w + x
          const value = Math.min(0.95, Math.sqrt(en) * ray * (up < 0 ? Math.exp(up * 0.45 / bend) : Math.exp(-up / len)))
          if (value <= o.v[i]) continue
          o.v[i] = value
          // the colour climbs with the rays and drifts along the cloth
          o.hue[i] = clamp(up / tall, -0.1, 1.6) * 0.45 + x * 0.005 + n1 * 0.2 + t * 0.015
        }
      }
    }
  }
  // Keep separate traces above and below the paper. Wide side margins
  // still have the full height for their rays.
  const upper = curtain(-1), sides = curtain(0), lower = curtain(1)
  return { ...o, step(dt, t, p) {
    o.v.fill(0)
    const sheet = p.cover
    const end = Math.min(h, Math.floor(p.view.h))
    const above = sheet ? Math.min(end, Math.floor(sheet.y)) : 0
    const below = sheet ? Math.max(0, Math.ceil(sheet.y + sheet.h)) : end
    const wide = !sheet || sheet.w < w * 0.6
    const region = (x: number, y: number) => {
      if (!sheet || (wide && (x < sheet.x || x >= sheet.x + sheet.w))) return 0
      if (y < sheet.y + sheet.h / 2) return above >= 3 ? -1 : 0
      return end - below >= 3 ? 1 : 0
    }
    if (above >= 3) upper(dt, t, p, 0, above, region)
    if (end - below >= 3) lower(dt, t, p, below, end, region)
    if (wide || above < 3 || end - below < 3) sides(dt, t, p, 0, sheet ? end : h, region)
  } }
}

// ── Glistening ──────────────────────────────────────────────────────────
/* Four quiet ways to shine. Each runs slowly by itself and answers the cursor
   by growing brighter around it, never by speeding up. */

/** A small four-pointed light, shared between cells so it can glide. `arm` is how far its points reach. */
function glint(o: Omit<Sim, 'step'>, w: number, h: number, x: number, y: number, bright: number, arm: number, hue: number, G = 1) {
  const n = Math.ceil(arm * G + G), x0 = Math.floor(x), y0 = Math.floor(y)
  for (let r = Math.max(0, y0 - n); r <= Math.min(h - 1, y0 + n); r++) for (let c = Math.max(0, x0 - n); c <= Math.min(w - 1, x0 + n); c++) {
    const ax = Math.abs(c - x) / G, ay = Math.abs(r - y) / G
    const point = Math.max(clamp(1 - ax) * clamp(1 - ay / (arm + 1)), clamp(1 - ay) * clamp(1 - ax / (arm + 1)))
    const v = bright * point ** 1.25, i = r * w + c
    if (v > o.lit[i]) { o.lit[i] = v; o.v[i] = Math.max(o.v[i], v); o.hue[i] = hue }
  }
}

/** Larger lights need more room, so most of them make way as they grow. `rank` is 0..1, and the lowest stay. */
const crowd = (rank: number, G: number) => G === 1 ? 1 : clamp((1 / G - rank) * 14 + 0.5)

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
    const a = hand(p, dt), G = p.grow ?? 1, R = 24 * S * G ** 0.4
    const near = (x: number, y: number) => a.here * Math.exp(-((x - a.x) ** 2 + ((y - a.y) * 1.25) ** 2) / (R * R))
    // it gathers in slow pools, the way it does on a lake
    const pool = (x: number, y: number) => clamp(noise(x * 0.028 / G ** 0.4 + t * 0.03, y * 0.05 / G ** 0.4, t * 0.05) * 2.2 - 0.62)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const g = clamp(pool(x, y) * 0.4 + near(x, y))
      o.v[i] = g * 0.6; o.lit[i] = g * 0.16; o.hue[i] = 0.07 * Math.sin(x * 0.03 + y * 0.05 + t * 0.12)
    }
    for (const d of dots) {
      const s = 0.5 + 0.5 * Math.sin(d.at + t * TAU / d.every), room = crowd(d.tint + 0.5, G)
      if (!room) continue
      const much = clamp(0.12 * G ** 0.7 + pool(d.x, d.y) * 0.8 + near(d.x, d.y) * 1.2)
      const b = s * s * s * much * room
      if (b > 0.06) glint(o, w, h, d.x, d.y, b, (d.arm + (G > 1 ? 1 : 0)) * s, d.tint * 0.14, G ** 0.8)
    }
  } }
}

// A field of small lights. Each star has its own period and a fixed color.
const starField = (w: number, h: number, colors: number[]) => {
  const o = blank(w * h)
  const stars = Array.from({ length: Math.ceil(w * h / 7) }, () => ({
    x: Math.floor(Math.random() * w), y: Math.floor(Math.random() * h),
    phase: Math.random() * TAU, speed: 1.6 + Math.random() * 3.5,
    hue: colors[Math.floor(Math.random() * colors.length)], size: Math.random() ** 8,
  }))
  function put(x: number, y: number, value: number, hue: number, light = 0) {
    x = Math.round(x); y = Math.round(y)
    const i = y * w + x
    if (x < 0 || x >= w || y < 0 || y >= h || value <= o.v[i]) return
    o.v[i] = value; o.hue[i] = hue; o.lit[i] = light
  }
  function star(x: number, y: number, value: number, hue: number, size: number) {
    put(x, y, value, hue, (0.28 + 0.7 * size) * value)
    const reach = size * value ** 3 * 4
    for (let j = 1; j <= reach; j++) {
      const glow = value * (1 - j / (reach + 1))
      put(x, y + j, glow, hue); put(x, y - j, glow, hue)
      put(x + j, y, glow * 0.85, hue); put(x - j, y, glow * 0.85, hue)
    }
  }
  return { o, stars, put, star }
}

// A traveling sheen catches the facets in turn. A stroke leaves them glowing.
const wishes: Maker = (w, h) => {
  const { o, stars, star } = starField(w, h, [0.98, 0.04, 0.095, 0.12])
  const wake = new Float32Array(w * h)
  let last = -1
  return { ...o, step(dt, t, p) {
    if (last === t) return
    last = t
    const clock = t * (p.gentle ? 0.3 : 1)
    o.v.fill(0); o.lit.fill(0)
    const fade = Math.exp(-dt * 2.3)
    for (let i = 0; i < wake.length; i++) wake[i] *= fade
    const touch = (x: number, y: number) => {
      for (let r = Math.max(0, Math.floor(y - 8)); r <= Math.min(h - 1, y + 8); r++)
        for (let c = Math.max(0, Math.floor(x - 8)); c <= Math.min(w - 1, x + 8); c++) {
          const i = r * w + c
          wake[i] = Math.max(wake[i], 1 - ((r - y) ** 2 + (c - x) ** 2) / 64)
        }
    }
    for (let k = 0; k < p.path.length; k += 2) touch(p.path[k], p.path[k + 1])
    if (p.on) touch(p.x, p.y)
    for (const s of stars) {
      const pulse = 0.5 + 0.5 * Math.cos(clock * s.speed + s.phase)
      const hot = wake[s.y * w + s.x]
      const crest = 0.5 + 0.5 * Math.cos(s.y * 0.19 + s.x * 0.12 + 1.6 * clock + Math.sin(s.x * 0.18))
      const v = clamp(0.21 + pulse ** 2 * (0.49 + 0.8 * crest ** 2) + hot * (0.4 + pulse))
      star(s.x, s.y, v, s.hue, 1.35 * s.size + hot * 0.65)
    }
  } }
}

// A sweep sets off a trail of expanding, tilted orbits.
const space: Maker = (w, h) => {
  const { o, stars, star, put } = starField(w, h, [0.5, 0.59, 0.72, 0.87, 0.055, 0.12])
  const rings: { x: number; y: number; born: number; tilt: number }[] = []
  let last = -1
  return { ...o, step(dt, t, p) {
    if (last === t) return
    last = t
    const clock = t * (p.gentle ? 0.3 : 1)
    o.v.fill(0); o.lit.fill(0)
    for (const s of stars) {
      const pulse = 0.5 + 0.5 * Math.cos(clock * s.speed + s.phase)
      const swath = Math.cos(s.x * 0.17 + s.y * 0.15 + 2 * Math.sin(0.09 * s.y + clock * 0.5))
      star(s.x, s.y, clamp(0.22 + pulse ** 2 * (0.49 + 0.52 * swath + s.size * 0.62)), s.hue, s.size)
    }
    function orbit(x: number, y: number, r: number, tilt: number, head: number, hue: number, glow: number) {
      const a = Math.cos(tilt), b = Math.sin(tilt)
      for (let i = 0; i < r * 8; i++) {
        const f = i / (r * 8), angle = head - TAU * f
        const u = r * Math.cos(angle), v = r * 0.42 * Math.sin(angle)
        const px = x + a * u - b * v, py = y + b * u + a * v
        put(px, py, glow * (1 - 0.68 * f), hue, 0.52 * (1 - f))
        if (!i) star(px, py, glow * 1.16, hue, 0.84)
      }
    }
    const add = (x: number, y: number) => {
      const last = rings.at(-1)
      if (last && clock - last.born < 0.38 && Math.hypot(last.x - x, last.y - y) < 9) return
      if (rings.length === 5) rings.shift()
      rings.push({ x, y, born: clock, tilt: clock * 2 })
    }
    for (let k = 0; k < p.path.length; k += 2) add(p.path[k], p.path[k + 1])
    if (p.on) add(p.x, p.y)
    for (const ring of rings) {
      const age = clock - ring.born
      if (age > 1.6) continue
      orbit(ring.x, ring.y, 4 + age * 12, ring.tilt + age, age * 5, 0.51 + ring.born * 0.24, clamp(1.5 - age))
    }
  } }
}

// Satin: one broad band of light glides over soft folds. The cursor holds it.
const sheen: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const lean = 0.55, span = w + h * lean, narrow = clamp(span * 0.14, 10, 34)
  let at = -1, mine = 0.14
  return { ...o, shines: true, glare: 0.55, step(dt, t, p) {
    const a = hand(p, dt), G = p.grow ?? 1, wide = narrow * G
    // by itself it crosses, leaves, and takes its time coming back
    if (p.alone) mine = (mine + dt / 12) % 1
    const own = (mine * 1.3 - 0.15) * span, want = a.x + a.y * lean
    if (at < 0 && p.on) at = want
    const k = a.here * a.here * (3 - 2 * a.here), to = own + (want - own) * k
    at = a.here > 0.02 ? at + (to - at) * ease(2.4, dt) : own
    if (p.on || a.here > 0.5) mine = clamp((at / span + 0.15) / 1.3, 0, 0.999)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x + y * lean + (noise(x * 0.018 / G, y * 0.026 / G, t * 0.05) - 0.5) * wide * 1.7
      const d = (u - at) / wide
      const fold = 0.5 + 0.5 * Math.sin(u * 0.3 / G + noise(x * 0.03 / G, y * 0.02 / G, 7) * 6)
      const band = Math.exp(-d * d) + 0.42 * Math.exp(-((d - 2.1) ** 2) * 2.4) + 0.24 * Math.exp(-((d + 2) ** 2) * 3)
      o.v[i] = 0.9 * clamp(band * (0.6 + 0.4 * fold))
      // the crest of each fold catches it, the valley stays in color
      o.lit[i] = 0.92 * band * band * (0.22 + 0.78 * fold * fold)
      o.hue[i] = clamp(d, -2, 2) * 0.04
    }
  } }
}

// BASEMENT. Each head makes one turn in four beats. Depth opens the
// cone as it swings forward, with no floor or pool of light in view.
const basementBeat = 2.4
function basementLights(o: ReturnType<typeof blank>, w: number, h: number, sheet: Pointer['cover'], a: { x: number; here: number }, beat: number) {
  function spots(left: number, right: number, top: number, offset: number) {
    const span = right - left, height = h - top
    if (span < 2 || height < 2) return
    const center = left + span / 2
    const pull = a.here * clamp(1 - Math.abs(a.x - center) / span) * (a.x - center) * 0.6
    for (let lamp = 0; lamp < 3; lamp++) {
      const angle = beat * TAU / 4 + offset + lamp * TAU / 3
      const depth = 0.5 + 0.5 * Math.sin(angle)
      const source = left + span * (0.12 + lamp * 0.38)
      const aim = center + span * 0.55 * Math.cos(angle) + pull
      const flare = (0.5 + 0.5 * Math.cos(beat * TAU - lamp * TAU / 3)) ** 3
      const power = 0.66 + depth * 0.19 + flare * 0.32
      for (let y = Math.max(0, Math.floor(top)); y < h; y++) {
        const down = (y - top) / height
        const axis = source + (aim - source) * down
        const width = 0.8 + span * (0.025 + down * (0.085 + 0.12 * depth))
        for (let x = Math.max(0, Math.floor(axis - 2 * width)); x < Math.min(w, axis + 2 * width); x++) {
          const i = y * w + x, d = (x - axis) / width
          const core = clamp(1 - d * d) ** 2
          const haze = clamp(1 - d * d * 0.25) ** 2
          o.v[i] = clamp(o.v[i] + power * (0.64 * core + 0.42 * haze))
          o.lit[i] = clamp(o.lit[i] + power * (0.65 * core + 0.09 * haze))
        }
      }
    }
  }
  // Mount the lights beside a tall sheet or just below a short one.
  if (sheet && sheet.h > h * 0.55) {
    spots(0, sheet.x, 0, 0)
    spots(sheet.x + sheet.w, w, 0, Math.PI)
  } else spots(0, w, sheet ? Math.max(0, sheet.y + sheet.h) : 0, 0)
}

// Light through a high window: long soft shafts that sway. They stay put, and the one you stand in brightens.
const sunlight = (prismatic: boolean): Maker => (w, h) => {
  const o = blank(w * h), hand = follow()
  // One fixed ceiling mount. Every lamp turns through the same angle, with
  // a narrower colored beam between each pair of gold ones.
  const count = Math.round(24 * Math.max(1, h / w))
  const cx = (w - 1) / 2, cy = -0.5 - h * 0.04
  const bearing = (x: number, y: number) => Math.atan2(x - cx, y - cy) * count / TAU
  let mount: { angles: Float32Array; glow: Float32Array } | undefined
  function rotate(elapsed: number, a: { x: number; y: number; here: number }) {
    if (!mount) {
      mount = { angles: new Float32Array(w * h), glow: new Float32Array(w * h) }
      for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        mount.angles[i] = bearing(x, y)
        // Merge into warm light where individual beams are narrower than a tile.
        const spacing = Math.hypot(x - cx, y - cy) * TAU / count
        mount.glow[i] = clamp((4 - spacing) / 2.5)
      }
    }
    const { angles, glow } = mount
    const spin = elapsed * 0.24
    const color = clamp((elapsed - 1.4) / 3.8)
    const cursor = bearing(a.x, a.y)
    for (let i = 0; i < angles.length; i++) {
      const turn = angles[i] - spin
      const d = Math.abs(turn - Math.round(turn))
      const gold = glow[i] + (1 - glow[i]) * clamp(1 - (d / 0.34) ** 2) ** 2
      const prism = (1 - glow[i]) * color * clamp(1 - ((0.5 - d) / 0.24) ** 2) ** 2
      // The cursor brightens a shaft without displacing its origin.
      const power = 1 + a.here * 0.45 * clamp(1 - (angles[i] - cursor) ** 2)
      o.v[i] = clamp((gold + 0.86 * prism) * power)
      o.lit[i] = clamp((0.89 * gold + 0.22 * prism) * power)
      o.hue[i] = prism > gold ? (0.54 + Math.floor(turn) * 4 / count) % 1 : 0.11
    }
  }
  let from = w * 0.5, start: number | undefined
  return { ...o, shines: true, glare: 0.55, step(dt, t, p) {
    const a = hand(p, dt, 3.5)
    start = p.hard ? start ?? t : undefined
    const elapsed = t - (start ?? t), G = p.grow ?? 1
    if (p.hard && !p.basement) return rotate(elapsed, a)
    const rest = w * (0.5 + 0.12 * Math.sin(t * 0.11)), top = -h * 0.42
    from += (rest + (a.x - rest) * a.here * 0.12 - from) * ease(1.2, dt)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const dy = y - top, turn = (x - from) / dy
      const n1 = noise(turn * 4.2 / G + 30, t * 0.07), n2 = noise(turn * 11 / G + 60 - t * 0.05, t * 0.11)
      const shaft = clamp(n1 * 1.55 + n2 * 0.8 - 0.72) * Math.exp(-turn * turn * 0.75)
      const down = y / h
      // brighter along the shaft the cursor is standing in
      const near = a.here * Math.exp(-(((x - a.x) / ((w * 0.09 + 6) * G ** 0.5)) ** 2))
      o.v[i] = 0.95 * clamp(shaft * (1.25 - 0.85 * down) * (0.85 + near * 0.6) + near * 0.16 * (1 - down * 0.5))
      o.lit[i] = clamp(shaft * (1.15 - 0.95 * down) * (0.8 + near * 0.5) + near * 0.12 * (1 - down))
      if (prismatic) {
        // Narrow shafts catch a hint of the spectrum through the white-gold light.
        const beam = (0.5 + 0.5 * Math.cos(37 * turn / G + 0.6 * Math.sin(t * 2.1 + turn * 6))) ** 5
        const veil = beam * (1 - down * 0.72)
        o.v[i] = clamp(o.v[i] * 0.78 + veil * 0.88)
        o.lit[i] = clamp(o.lit[i] * 0.64 + veil * 0.88)
        o.hue[i] = 0.12 + turn * 1.16
      } else {
        o.hue[i] = clamp(turn, -1.5, 1.5) * 0.07 + down * 0.05
      }
      if (p.hard) {
        o.v[i] *= 0.23
        o.lit[i] *= 0.16
        o.hue[i] = 0.11
      }
    }
    if (p.basement) basementLights(o, w, h, p.cover, a, elapsed / 8 * basementBeat)
  } }
}

const rays = sunlight(false), godRays = sunlight(true)

// A cloud of light disperses quickly, then hangs in the air. The same
// particles keep rising after the pressure wave has passed.
const feather: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const dust = Array.from({ length: clamp(Math.round(w * h / 19), 120, 1100) }, (_, j) => {
    const angle = TAU * hash(j, 1, 13), r = Math.sqrt(hash(j, 2, 13))
    return {
      dx: Math.cos(angle) * r, dy: Math.sin(angle) * r,
      phase: hash(j, 3, 13), speed: 0.035 + hash(j, 4, 13) * 0.056,
      tint: hash(j, 5, 13) - 0.5, size: hash(j, 6, 13),
    }
  })
  return { ...o, shines: true, step(dt, t, p) {
    const { view } = p, a = hand(p, dt), size = Math.min(view.w, view.h), G = p.grow ?? 1
    const age = p.gentle ? 1.6 : Math.abs(t)
    const spread = 1 - 0.86 * Math.exp(-age * 5.6)
    const flash = Math.exp(-age * 3.6)
    const cx = view.x + view.w * 0.5, cy = view.y + view.h * 0.72
    const radius = size * (0.12 + 0.16 * spread)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const d = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius)
      const haze = flash / (1 + d * d * 3)
      o.v[i] = haze
      o.lit[i] = haze * 0.94
      o.hue[i] = 0.05
    }
    for (const m of dust) {
      const room = crowd(m.tint + 0.5, G)
      if (!room) continue
      // A few distant specks are already in the air when the light blooms.
      const far = m.size < 0.32
      const start = far ? m.phase : 0.72 + m.dy * spread * 0.38
      const height = start - (p.gentle ? 0 : t) * m.speed
      const y = view.y + view.h * (height - Math.floor(height))
      const x = cx + view.w * (m.dx * (far ? 0.55 : 0.45 * spread) + 0.024 * Math.sin(age * 1.3 + m.phase * TAU))
      const lift = a.here / (1 + ((x - a.x) ** 2 + (y - a.y) ** 2) / (size * size * 0.035))
      const twinkle = (0.5 + 0.5 * Math.cos(m.phase * TAU + age * (1.4 + m.size * 2))) ** 3
      const power = clamp(0.12 + 0.28 * m.size + 0.59 * twinkle + 0.48 * lift + (far ? 0 : flash))
      const arm = m.size > 0.84 ? 0.45 + 2.6 * twinkle : 0.22
      glint(o, w, h, x, y - lift * size * 0.075, power * room, arm, m.tint * 0.21, G ** 0.8)
    }
  } }
}

// Two parallel tracks. Horizontal contact changes the rate of passage.
const passing: Maker = (w, h) => {
  const field = blank(w * h),
    { v, lit, hue } = field
  const grain = Float32Array.from(v, (_, i) => hash(i % w, (i / w) | 0, 5))
  // Seed successive gaps in distance, so a change in speed cannot skip a pass.
  const starts: number[] = []
  let period = 0,
    travel = 0,
    speed = 0.307
  for (let i = 0; i < 48; i++) {
    starts.push(period)
    period += 0.735 + 0.34 * hash(i, 9, 201)
  }
  const profile = [1, 0.55, 0.27, 0.14, 0.065, 0]
  const wrap = (x: number) => x - Math.floor(x)
  function ink(x: number, y: number, r: number, a: number, color: number, shine: number) {
    const span = r * 2.25
    for (let j = Math.max(0, Math.ceil(y - span)); j <= Math.min(h - 1, y + span); j++)
      for (let k = Math.max(0, Math.ceil(x - span)); k <= Math.min(w - 1, x + span); k++) {
        const i = j * w + k,
          d = ((x - k) ** 2 + (y - j) ** 2) / (r * r)
        const strength = (a / (1 + 1.75 * d)) * (0.8 + 0.32 * grain[i])
        if (strength > v[i]) {
          v[i] = clamp(strength)
          lit[i] = clamp(shine * strength * strength)
          hue[i] = color
        }
      }
  }
  return {
    ...field,
    step(dt, t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view,
        S = Math.min(W, H)
      if (!S) return
      const quiet = p.gentle || p.reduced,
        on = p.on && !quiet
      if (quiet) dt = 0

      const px = clamp((p.x - X + 0.5) / W)
      const target = on ? 0.18 + 0.51 * px : 0.307
      speed += (target - speed) * (1 - Math.exp(-dt * (on ? 13 : 5)))
      travel += dt * speed
      const x = travel * (p.reverse ? -1 : 1)
      v.fill(0)
      lit.fill(0)
      hue.fill(0)
      // Layer the velocity field, with quiet space along each line.
      for (let i = 0; i < 164; i++) {
        const z = hash(i, 4, 83),
          u = wrap(hash(i, 1, 6) + x * (0.28 + 1.11 * z))
        const y = Y + H * hash(i, 2, 7),
          len = Math.ceil(z * z * S * 0.145)
        if (Math.abs(Math.abs((y - Y) / H - 0.5) - 0.277) < 0.065) continue
        for (let j = 0; j <= len; j++)
          ink(X + W * u - j, y, 0.85, (0.14 + 0.59 * z * z) * (0.87 + 0.13 * Math.cos(j * 0.85)), 0.42 + 0.35 * z, 0.2)
      }
      // Identical square ends and fixed rows. Only the two boundary cells
      // have fractional coverage as a segment moves across the grid.
      const grow = p.grow ?? 1,
        radius = Math.ceil(4 * grow)
      for (let n = 0; n < starts.length; n++) {
        const progress = quiet ? (n === 0 ? 0.43 : n === 1 ? 0.88 : 2) : wrap((travel - starts[n]) / period) * period
        if ((!quiet && travel < starts[n]) || progress > 1.326) continue
        const lane = n % 2,
          tone = lane ? 0.19 : 0.7
        // A tall sheet leaves only the top and bottom margins for a full pass.
        let y = Y + H * (lane ? 0.777 : 0.223)
        if (p.cover && p.cover.h > H * 0.65) {
          const edge = lane ? Y + H - p.cover.y - p.cover.h : p.cover.y - Y
          if (edge > 0 && edge < H * 0.275) y = lane ? Y + H - edge / 2 : Y + edge / 2
        }
        const row = Math.round(y - 0.5)
        const center = p.reverse ? 1.163 - progress : progress - 0.163
        for (let k = 0; k < w; k++) {
          const distance = Math.abs((k + 0.5 - X) / W - center)
          const coverage = clamp((0.163 - distance) * W + 0.5)
          if (!coverage) continue
          for (let j = Math.max(0, row - radius); j <= Math.min(h - 1, row + radius); j++) {
            const i = j * w + k,
              d = Math.abs(j - row),
              value = coverage * profile[Math.round(d / grow)]
            if (value > v[i]) {
              v[i] = value
              lit[i] = value * 0.68
              hue[i] = tone
            }
          }
        }
      }
    },
  }
}

// Fluffy • loose down carried by the slightest movement of air.
const feel: Maker = (w,h) => {
 const o=blank(w*h), a=new Float32Array(w*h), b=a.slice(), speed=a.slice()
 let now=a, next=b
 return {...o,step(dt,t,p){
 const S=Math.min(p.view.w,p.view.h), R=Math.max(4,S*.091), q=p.reduced||p.gentle
 const time=Math.min(1,dt*60)
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
 const i=y*w+x, d=Math.hypot(x-p.x,y-p.y)/R
 const contact=p.on?Math.exp(-d*d*1.6):0
 const force=.24*(now[i-1]+now[i+1]+now[i-w]+now[i+w]-4*now[i])-.019*now[i]
 speed[i]=(speed[i]+time*(force+contact*.15))*Math.exp(-time*.061)
 next[i]=q?contact:now[i]+time*speed[i]
 const dx=now[i+1]-now[i-1],dy=now[i+w]-now[i-w]
 const tilt=dx*.7+dy*.72, shiver=Math.abs(speed[i])*3
 const grain=hash(x,y,81), silk=.5+.5*Math.cos(.68*x+.48*y+.8*Math.sin(y*.15)+3*tilt)
 const light=clamp((.65*Math.abs(tilt)+shiver+.075*Math.abs(next[i])+.22*contact)*(.23+silk*.78+.32*grain))
 o.v[i]=.085+.033*grain+.025*silk+.85*light
 o.lit[i]=.12+.8*clamp(light*1.3+tilt*.24)
 o.hue[i]=-.025+.08*tilt
 }
 const tmp=now;now=next;next=tmp
 }}
}

const soul: Maker = (w,h) => {
 const o=blank(w*h)
 let dx=0,dy=0,join=0,side=0
 return {...o,step(dt,time,p){
 const {x:X,y:Y,w:W,h:H}=p.view,S=Math.min(W,H)
 if(!S)return
 const quiet=p.gentle||p.reduced,t=quiet?0:time
 const breath=.5-.5*Math.cos(1.72*t+.25*Math.sin(t))
 const wide=W>H*.8
 const span=wide?H:W, depth=wide?W:H
 const px=wide?p.y-Y:p.x-X,py=wide?p.x-X:p.y-Y
 const band=wide?Math.max(3,(depth-span*.98)*.24):H*.15
 const D=Math.min(S,band*4)
 const cx=span*.5+S*.022*Math.sin(t),cy=band-D*.024*breath
 const bottom=py>depth*.5
 const reach=p.on?clamp(1.35-Math.abs((bottom?depth-py:py)-cy)/D*2.6):0
 const easing=quiet?1:1-Math.exp(-dt*(reach?7:3.6))
 dx+=(reach*(px-cx)*.84-dx)*easing
 dy+=(reach*((bottom?depth-py:py)-cy)*.58-dy)*easing
 join+=(reach-join)*easing
 side+=((bottom?reach:0)-side)*easing
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=y*w+x,grain=hash(x,y,37)
 const xx=wide?y-Y:x-X, yy=wide?x-X:y-Y
 const echo=yy>depth*.5
 const u=(xx-cx)/S,v=((echo?depth-yy:yy)-cy)/D
 const col=hash(wide?y:x,4,59)
 const pull=echo?side:1-side
 const a=u-dx/S*pull*(.84+.16*col+.4*v),b=v-dy/D*pull
 // Keep the high point upright in either exposed margin. Only the loose
 // threads below it lag behind when the moving light leaves its imprint.
 const across=wide?b:a,down=wide?a:b
 const drag=wide?dy/D:dx/S
 const fall=clamp((down+.05)/.205)
 const offset=fall*fall*(.053*Math.sin(2.1*t-11*down)+.45*drag*pull)
 const c=across+offset+.008*Math.sin(21*down+t)
 const head=Math.exp(-((c+.006)**2/.00078+(down+.097)**2/.00086))
 const collar=Math.exp(-((down+.016)**2)/.001)
 const width=.016+.040*collar+.016*Math.sin(fall*Math.PI)+.005*breath
 const taper=Math.exp(-((down-.003)**2)/(down<.003?.0011:.012))
 const fiber=hash(wide?y:x,37,98)
 const filament=.5+.5*Math.cos(232*c+1.6*Math.sin(15*down+1.35*t)+fiber*3)
 const veil=Math.exp(-(c*c)/(width*width))*taper
 const spark=.5+.5*Math.sin(down*45+t*2.8+fiber*11)
 const gap=Math.min(1,Math.abs(dx)/(.127*S))
 const ghost=Math.exp(-u*u/.0018-v*v/.008)*(.23+.37*col)*gap
 const aura=Math.exp(-across*across/.016-down*down/.025)
 const home=Math.exp(-u*u/.04-v*v/.023)
 const fire=head*1.29+veil*(.24+.74*filament+.36*spark+.25*grain)+ghost
 const strength=echo?.14+.86*side:1-.75*side
 const warmth=strength*(.19*aura+.105*home+.92*fire)
 const reflection=echo?.23*home*(.3+col)*(.5+breath*.5):0
 o.v[i]=clamp(.235+.105*grain+.032*Math.sin(15*u+3*v+.55*t)+warmth+reflection)
 o.lit[i]=clamp(.05+strength*(.35*aura+.93*fire))
 o.hue[i]=0
 }
 }}
}

const alloy: Maker = (w,h) => {
 const o=blank(w*h)
 let dx=0,dy=0,join=0,side=0
 return {...o,step(dt,time,p){
 const {x:X,y:Y,w:W,h:H}=p.view,S=Math.min(W,H)
 if(!S)return
 const quiet=p.gentle||p.reduced,t=quiet?0:time
 const breath=.5-.5*Math.cos(1.72*t+.25*Math.sin(t))
 const wide=W>H*.8
 const span=wide?H:W, depth=wide?W:H
 const px=wide?p.y-Y:p.x-X,py=wide?p.x-X:p.y-Y
 const band=wide?Math.max(3,(depth-span*.98)*.24):H*.15
 const D=Math.min(S,band*4)
 const cx=span*.5+S*.022*Math.sin(t),cy=band-D*.024*breath
 const bottom=py>depth*.5
 const reach=p.on?clamp(1.35-Math.abs((bottom?depth-py:py)-cy)/D*2.6):0
 const easing=quiet?1:1-Math.exp(-dt*(reach?7:3.6))
 dx+=(reach*(px-cx)*.84-dx)*easing
 dy+=(reach*((bottom?depth-py:py)-cy)*.58-dy)*easing
 join+=(reach-join)*easing
 side+=((bottom?reach:0)-side)*easing
 for(let y=0;y<h;y++)for(let x=0;x<w;x++){
 const i=y*w+x,grain=hash(x,y,37)
 const xx=wide?y-Y:x-X, yy=wide?x-X:y-Y
 const echo=yy>depth*.5
 const u=(xx-cx)/S,v=((echo?depth-yy:yy)-cy)/D
 const col=hash(wide?y:x,4,59)
 const pull=echo?side:1-side
 const a=u-dx/S*pull*(.84+.16*col+.4*v),b=v-dy/D*pull
 const c=a+.018*Math.sin(24*b+1.3*t)+.14*b
 const rise=.5+.5*Math.sin(35*b+t*3+12*col)
 const z=b+.062*(col-.5)+.016*Math.sin(55*a+t)
 const light=Math.exp(-c*c/(.001+.005*col+.001*breath)-z*z/(.004+col*.011))
 const strand=.5+.5*Math.cos(181*c+1.8*Math.sin(b*12+t))
 const gap=Math.min(1,Math.abs(dx)/(.127*S))
 const ghost=Math.exp(-u*u/.0018-v*v/.008)*(.29+.43*col)*gap
 const aura=Math.exp(-a*a/.031-b*b/.023)
 const home=Math.exp(-u*u/.04-v*v/.023)
 const fire=light*(.26+strand*.5+.48*rise+.58*grain)*(.26+col)+ghost
 const strength=echo?.14+.86*side:1-.75*side
 const warmth=strength*(.24*aura+.125*home+.92*fire)
 const reflection=echo?.23*home*(.3+col)*(.5+breath*.5):0
 o.v[i]=clamp(.235+.105*grain+.032*Math.sin(15*u+3*v+.55*t)+warmth+reflection)
 o.lit[i]=clamp(.05+strength*(.35*aura+.93*fire))
 o.hue[i]=0
 }
 }}
}

const fluffy: Maker = (w, h) => {
  const field = blank(w * h),
    { v, lit, hue } = field
  const down = Array.from({ length: Math.min(71, Math.round(w * 0.51 + 19)) }, (_, i) => {
    const rand = (k: number) => hash(i, 158, k)
    return {
      x: 0.118 + 0.764 * rand(0),
      y: rand(1),
      phase: 6.28 * rand(2),
      speed: 0.04 + 0.046 * rand(3),
      weight: 0.24 + 0.76 * rand(4) ** 2,
      dx: 0,
      dy: 0,
      vx: 0,
      vy: 0,
    }
  })
  let prev: { x: number; y: number } | null = null,
    age = 0
  return {
    ...field,
    step(dt, t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view,
        S = Math.min(W, H)
      if (!S) return
      const quiet = p.gentle || p.reduced,
        on = p.on && !quiet
      age = quiet ? 1 : age + dt
      const sx = prev ? (p.x - prev.x) / S : 0,
        sy = prev ? (p.y - prev.y) / S : 0
      v.fill(-1)
      lit.fill(0)
      hue.fill(0)
      for (const q of down) {
        const a = q.phase + age * (0.82 + 0.42 * q.weight)
        const f = q.y - age * q.speed + 0.026 * Math.sin(a * 1.55)
        const height = f - Math.floor(f)
        const x = X + W * q.x + S * (0.073 * Math.sin(a) + 0.051 * Math.cos(height * 7 + age * 0.7))
        const y = Y + height * H
        const ux = (x - p.x) / S + q.dx,
          uy = (y - p.y) / S + q.dy
        const range = on ? Math.exp(-23 * (ux * ux + uy * uy)) : 0
        if (quiet) q.dx = q.dy = q.vx = q.vy = 0
        q.vx += range * clamp(sx * 2.7, -0.38, 0.38)
        q.vy += range * (clamp(sy * 2, -0.26, 0.26) - Math.min(0.21, Math.hypot(sx, sy) * 1.4))
        const steps = Math.ceil(dt * 80)
        for (let l = 0; l < steps; l++) {
          const d = dt / steps
          q.vx += d * (range * ux * 11 - 3 * q.vx - 3.2 * q.dx)
          q.vy += d * (range * (uy * 6 - 0.72) - 3 * q.vy - 3.2 * q.dy)
          q.dx += q.vx * d
          q.dy += q.vy * d
        }
        const cx = x + q.dx * S - 0.5,
          cy = y + q.dy * S - 0.5
        const angle = 0.88 * Math.sin(a * 1.22) + q.vx,
          co = Math.cos(angle),
          si = Math.sin(angle)
        const r = 0.65 + q.weight * 1.1,
          alpha = clamp(Math.min(height, 1 - height) * 12)
        for (let j = Math.max(0, Math.floor(cy - 4)); j <= Math.min(h - 1, cy + 4); j++)
          for (let i = Math.max(0, Math.floor(cx - 4)); i <= Math.min(w - 1, cx + 4); i++) {
            const u = ((i - cx) * co + (j - cy) * si) / r,
              b = ((j - cy) * co - (i - cx) * si - 0.62 * u * u) / (0.52 + 0.24 * q.weight)
            const value = alpha * (0.83 + 0.16 * Math.sin(2 * a)) * (0.47 + 0.52 * q.weight) * Math.exp(-u * u - b * b)
            const n = j * w + i
            if (value > 0.048 && value > v[n]) {
              v[n] = value
              lit[n] = 0.68 + 0.29 * value
              hue[n] = -0.055 + 0.06 * q.weight
            }
          }
      }
      prev = on ? { x: p.x, y: p.y } : null
    },
  }
}

// Dopamine • a playful, repeated rush. The same points come back down.
const dopamine: Maker = (w, h) => {
  const field = blank(w * h),
    { v, lit, hue } = field
  const points = Array.from({ length: Math.min(93, Math.ceil(w * 0.94) + 15) }, (_, i) => {
    const f = (n: number) => hash(i, 74, n)
    return {
      home: 0.23 + 0.27 * (i % 3) + 0.24 * (f(0) - 0.5),
      base: 0.69 + 0.2 * f(1),
      peak: 0.089 + 0.19 * f(2),
      lag: 0.145 * (i % 3) + 0.125 * f(3),
      phase: 6.28 * f(4),
      span: 0.84 + 0.39 * f(5),
      power: 0.48 + 0.51 * f(6),
      dye: 0.038 * f(7) - 0.021,
      lift: 0,
      v: 0,
      sway: 0,
      vx: 0,
    }
  })
  const smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x))
  // Launch fast in three successive groups, brake at the crest,
  // fall under gravity, and turn around without resting at the base.
  function rise(a: number) {
    if (a < 0.39) return 0.64 * (a / 0.39) ** 2
    if (a < 0.61) return 1 - 0.36 * ((0.61 - a) / 0.22) ** 2
    const down = (a - 0.61) / 0.93
    return 1 - down * down * (2.35 - 1.35 * down)
  }
  let last: { x: number; y: number } | null = null
  return {
    ...field,
    step(dt, t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view
      const quiet = p.reduced || p.gentle,
        on = p.on && !quiet
      if (!W || !H) return
      if (quiet) t = 0.33
      const vx = last ? p.x - last.x : 0,
        vy = last ? p.y - last.y : 0
      v.fill(-1)
      lit.fill(0)
      hue.fill(0)
      for (const q of points) {
        const time = t * (1.01 + 0.07 * q.power) + 0.415 - q.lag
        const a = time < 0 ? 0 : time % 1.54
        const altitude = rise(a)
        const x0 = q.home + 0.056 * Math.sin(q.phase + 2.8 * altitude) + 0.023 * Math.cos(q.phase + 2 * t)
        const y0 =
          q.base +
          (q.peak - q.base) * altitude +
          0.012 * Math.sin(q.phase + 2.5 * t) +
          0.012 * Math.sin(t * 23 + q.phase) * (1 - altitude) * smooth(a * 1.35)
        const u = X + x0 * W - 0.5,
          y = Y + (y0 - q.lift) * H - 0.5
        const f = clamp(((p.x - u) * vx + (p.y - y) * vy) / (vx * vx + vy * vy + 0.0001))
        const dx = (u - p.x + vx * f) / W,
          dy = (y - p.y + vy * f) / H
        const proximity = on ? Math.exp(-34 * (dx * dx + dy * dy * 1.42)) : 0
        const target = proximity * Math.min(0.28 * q.span, Math.max(0, y0 - 0.055))
        if (quiet) q.lift = q.v = q.sway = q.vx = 0
        const steps = Math.ceil(dt * 90)
        for (let l = 0; l < steps; l++) {
          const d = dt / steps
          q.v += ((target - q.lift) * (target > q.lift ? 148 : 33) - q.v * 7.4) * d
          q.lift += q.v * d
          q.vx += ((0.33 * dx * proximity - q.sway) * 82 - 7 * q.vx) * d
          q.sway += q.vx * d
        }
        const x = u + q.sway * W
        const b = Y + Math.max(0.048 + 0.035 * q.power, y0 - q.lift) * H - 0.5
        const energy = clamp(0.22 + Math.abs(q.v) + 0.43 * altitude + 0.43 * proximity)
        const size = q.span * (0.59 + 0.32 * energy) * Math.min(1.18, 0.83 + W / 340)
        for (let j = Math.max(0, Math.floor(b - 2)); j <= Math.min(h - 1, b + 2); j++)
          for (let i = Math.max(0, Math.floor(x - 2)); i <= Math.min(w - 1, x + 2); i++) {
            const n = j * w + i,
              d = ((i - x) ** 2 + (j - b) ** 2) / (size * size)
            const val = q.power * (0.85 + 0.42 * energy) * Math.exp(-d * 1.08)
            if (val > 0.063 && val > v[n]) {
              v[n] = clamp(val)
              hue[n] = q.dye
              lit[n] = 0.14 * energy * val
            }
          }
      }
      last = on ? { x: p.x, y: p.y } : null
    },
  }
}

// Each tap schedules a small mosaic. A cell can only appear after a
// neighbour has arrived. Holding or revisiting opens a second set of cells.
const createPrint: Maker = (w, h) => {
  const out = blank(w*h), { v, hue, lit } = out
  const { min, max, floor, round, hypot, abs } = Math
  const palette = [.94, .012, .07, .136, .23, .38, .47, .535, .62, .735, .81, .88]
  const ground = new Float32Array(w*h)
  for (let i = 0; i < ground.length; i++) ground[i] = .21 + .13*hash(i%w, floor(i/w), 3)
  type Print = { x: number; y: number; start: number; second: number; id: number; order: Uint8Array }
  const prints: Print[] = []
  let time = 0, serial = 0, held = 0, px = 0, py = 0, down = false
  let current: Print | undefined
  function begin(x: number, y: number) {
    const id = serial++
    const order = new Uint8Array(23*23)
    const centre = 11*23 + 11
    order[centre] = 1
    // Walk the frontier in discrete beats. The coarser pattern leaves
    // small windows of the original grid between adjacent patches.
    for (let beat = 1; beat < 23; beat++) {
      for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
        const k = centre + j*23+i
        if (order[k] || abs(i)+abs(j) > 16) continue
        if (order[k-1] !== beat && order[k+1] !== beat && order[k-23] !== beat && order[k+23] !== beat) continue
        const group = hash(i>>1,j>>1,id+13)
        if (abs(i)+abs(j) > 2 && (group < .19 || hash(i,j,id) < .1)) continue
        order[k] = beat + 1 + (group > .82 ? 1 : 0)
      }
    }
    const a = { x, y, id, start: time, second: Infinity, order }
    if (prints.length >= 24) prints.shift()
    prints.push(a)
    return a
  }
  function touch(u: number, r: number) {
    if (current && hypot(u-current.x, r-current.y) < 12) return
    const nearby = prints.find(a => hypot(u-a.x,r-a.y) < 9 && time-a.start < 3 && (down || a.second === Infinity))
    current = nearby || begin(round(u),round(r))
    if (nearby) nearby.second = min(nearby.second, time)
    held = 0
  }
  function visit(u: number, r: number) {
    if (down && (round(u) !== round(px) || round(r) !== round(py))) held = 0
    const n = down ? min(180, floor(hypot(u-px,r-py)/2)+1) : 1
    for (let j = 1; j <= n; j++) touch(px+(u-px)*j/n, py+(r-py)*j/n)
    px = u
    py = r
    down = true
  }
  return { ...out, step(dt, _, p) {
    const still = p.reduced || p.gentle
    time += dt
    for (let i = 0; i < p.path.length; i += 2) visit(p.path[i], p.path[i+1])
    if (p.on) {
      visit(p.x,p.y)
      held += dt
      if (current && held > .56) current.second = min(current.second, time)
    } else {
      down = false
      current = undefined
    }
    v.set(ground)
    hue.fill(-1)
    lit.fill(0)
    while (prints.length && time-prints[0].start > 4.1) prints.shift()
    for (const a of prints) {
      const beat = still ? 32 : floor((time-a.start)*16)
      const extra = still && Number.isFinite(a.second) ? 32 : floor((time-a.second)*16)
      for (let j = -10; j <= 10; j++) for (let i = -10; i <= 10; i++) {
        const u = a.x+i, r = a.y+j
        if (u < 0 || u >= w || r < 0 || r >= h) continue
        const step = a.order[(j+11)*23+i+11]
        if (!step || step > 18) continue
        const age = step <= 10 ? beat+2-step : min(beat+2-step, extra+11-step)
        if (age < 0) continue
        const q = hash(i,j,a.id+1)
        const group = hash(i>>1,j>>1,a.id+17)
        if (beat > 53 + floor(group*10)) continue
        const k = r*w+u
        const tone = (a.id*5 + 48 + floor((i+2*j)/3) + floor(group*4) + (q < .13 ? 5 : 0))%12
        v[k] = .83 + q*.17
        hue[k] = palette[tone]
        lit[k] = age < 2 ? .77 : q < .12 ? .41 : .04
      }
    }
  } }
}

// A thought gathers, catches, and slips free.
const idea: Maker = (w, h) => {
  const out = blank(w * h),
    { v, lit, hue } = out,
    { cos, sin, min, max, hypot, exp, abs } = Math,
    s = min(w, h)
  let t = 0,
    x = 0.52 * w,
    y = 0.26 * h,
    still = 0,
    held = false,
    load = 0,
    spent = false,
    last: { x: number; y: number } | null = null,
    flight: { x: number; y: number; age: number; dir: number } | null = null
  const dust = Array.from({ length: Math.floor(w * h * 0.066) }, (_, i) => ({
    a: hash(i, 0, 3),
    b: hash(i, 7, 1),
    z: hash(i, 2, 8),
    q: hash(i, 9, 3),
    f: 0,
  }))
  function point(u: number, b: number, a: number, c = 0.116, l = 0.4) {
    const i = Math.round(u),
      j = Math.round(b),
      k = j * w + i
    if (i < 0 || i >= w || j < 0 || j >= h || a <= v[k]) return
    v[k] = a
    lit[k] = l
    hue[k] = c
  }
  function flare(u: number, b: number, p: number) {
    const r = s * (0.09 + 0.15 * p)
    for (let j = max(0, Math.floor(b - r)); j < min(h, b + r); j++)
      for (let i = max(0, Math.floor(u - r * 1.5)); i < min(w, u + r * 1.5); i++) {
        const dx = abs(u - i),
          dy = abs(j - b),
          d = hypot(dx, dy),
          q = d / r
        const beam = exp((-dy * dy) / 0.65 - (2.5 * dx) / r) + exp((-dx * dx) / 0.67 - (3.3 * dy) / r)
        const a = p * (0.85 * beam + 0.5 * exp(-q * 5) + 0.39 * exp(-q * q * 17) * hash(i, j, 7))
        if (a > 0.039) point(i, j, a, 0.066 + 0.073 * clamp(1 - q * 3), clamp(1 - q * 3))
      }
  }
  return {
    ...out,
    step(dt, _, p) {
      const calm = p.gentle || p.reduced
      t += dt * (calm ? 0.36 : 1)
      v.fill(-1)
      lit.fill(0)
      hue.fill(0)
      const on = p.on && (held || abs(p.y / h - 0.5) > 0.06 || abs(p.x / w - 0.5) > 0.21)
      if (on) {
        if (!held) {
          x = p.x
          y = p.y
          still = 0
          spent = false
        }
        if (last && hypot(last.x - p.x, last.y - p.y) > 0.012 * s) {
          still = 0
          spent = false
        } else still += dt
        x += (p.x - x) * (1 - exp(-dt * 21))
        y += (p.y - y) * (1 - exp(-dt * 21))
        last = { x: p.x, y: p.y }
      }
      if (!spent && !flight && held && (!on || still > 0.36) && load > 0.36) {
        flight = { x, y, age: 0, dir: x > w * 0.5 ? -1 : 1 }
        spent = true
        load = 0
      }
      held = on
      if (!on) last = null
      load += ((on && !spent ? 1 : 0) - load) * (1 - exp(-dt * 6))
      for (const m of dust) {
        const u = m.a * w + s * 0.017 * sin(1.3 * t + m.q * 18),
          b = m.b * h - s * 0.013 * sin(t + m.a * 14)
        const dx = u - x,
          dy = b - y,
          r = hypot(dx, dy) / s
        const k = clamp((0.49 - r) * 6)
        const was = m.f
        m.f += (load * k - m.f) * (1 - exp(-dt * (calm ? 3 : 8)))
        const f = m.f * (0.66 + 0.335 * m.z),
          bend = 0.34 * f * (1 - f)
        const a = (0.085 + 0.43 * m.z ** 4) * (0.76 + 0.24 * sin(t * 2 + 25 * m.b)) + f * 0.58
        const c = m.q < 0.18 ? 0.64 : 0.075 + 0.055 * m.q
        const drift = min(0.38, (max(0, m.f - was) / max(0.01, dt)) * 0.09) + f * 0.08
        for (let n = 0; n < 6; n++) {
          const r = f - (drift * n) / 5
          point(u - r * dx - bend * dy, b - r * dy + bend * dx, a * (1 - n / 6), c, 0.46)
        }
      }
      if (!on && !flight) flare(w * 0.52, h * 0.255, 0.33)
      if (load > 0.06) flare(x, y, 0.28 + 0.82 * load)
      if (flight) {
        const g = flight
        g.age += dt * (calm ? 0.59 : 1)
        const curve = (u: number): [number, number] => [
          g.x + g.dir * s * (0.405 * u + 0.075 * sin(u * 5)),
          g.y - (g.y + s * 0.15) * u * u,
        ]
        for (let i = 0; i < s * 3; i++) {
          const delay = hash(i, 11, 6) * 0.66,
            u = (g.age - delay) / 1.55
          if (u < 0) continue
          const [a, b] = curve(u),
            noise = hash(i, 2, 9) - 0.5
          point(
            a + noise * delay * s * 0.32,
            b + delay * s * (hash(i, 8, 5) - 0.5) * 0.13,
            (1 - delay * 1.43) * (0.3 + 0.87 * hash(i, 42, 1)),
            0.05 + 0.09 * hash(i, 7, 1),
            0.52,
          )
        }
        flare(...curve(g.age / 1.55), 1.12)
        if (g.age > 2.22) flight = null
      }
    },
  }
}

// Infinity • successive tilted thresholds share one moving horizon.
const infinity: Maker = (w, h) => {
  const f = blank(w * h), { v, lit, hue } = f, hand = follow()
  let clock = 0, age = 0
  function glow(x: number, y: number, r: number, strength: number, tint: number) {
    const m = r * 1.9
    for (let j = Math.max(0, Math.floor(y - m)); j < Math.min(h, y + m); j++)
      for (let k = Math.max(0, Math.floor(x - m)); k < Math.min(w, x + m); k++) {
        const a = strength * Math.exp(-((x - k) ** 2 + (y - j) ** 2) / (r * r)), i = j * w + k
        if (a > v[i]) { v[i] = clamp(a); lit[i] = clamp((a - .38) * 1.53); hue[i] = tint }
      }
  }
  return {
    ...f,
    step(dt, _t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view, quiet = p.gentle || p.reduced
      age = quiet ? 4.35 : age + dt
      clock = quiet ? 4.35 : clock + (p.reverse ? -dt : dt)
      const q = hand(quiet ? { ...p, on: false } : p, dt, 8)
      const cx = X + W * (.48 + .11 * Math.sin(clock * .67)), cy = Y + H * (.27 + .073 * Math.sin(clock * .81))
      const fx = cx + (q.x - cx) * q.here * .78, fy = cy + (q.y - cy) * q.here * .81
      const lean = (fx - X - W * .5) / W
      v.fill(-1); lit.fill(0)
      glow(fx, fy, 3.6, .31, .087)
      glow(fx, fy, .78, .92, .14)
      // Logarithmic spacing keeps the speed of approach proportional to size.
      for (let i = 0; i < 19; i++) {
        const depth = (i + clock * 2.4) % 19
        const z = depth < 0 ? depth + 19 : depth, d = Math.exp((z - 15.7) * .231)
        const born = clamp(z * .47) * clamp((19 - z) * 1.8) * clamp(age * 3.5 - z * .07)
        if (born <= 0) continue
        const pull = 1 - Math.exp(-d * 2.2)
        const drift = clock * .66 + z * .24
        const x = fx + pull * (X + W * .5 - fx + .092 * W * Math.sin(drift))
        const y = fy + pull * (Y + H * .5 - fy + .105 * H * Math.cos(drift))
        const a = d * W * .54, b = d * H * .51
        const angle = (1.2 + lean * 2.25) * Math.sin(.21 * z - clock * .32) + clock * .21 + .045 * z
        const c = Math.cos(angle), s = Math.sin(angle)
        const phase = (clock * .95 - z * .121 + 8) % 4
        const key = phase < 0 ? phase + 4 : phase
        const corners = [[-a, -b], [a, -b], [a, b], [-a, b]]
        for (let face = 0; face < 4; face++) {
          const [u, r] = corners[face], [l, k] = corners[(face + 1) % 4]
          const count = Math.ceil(1.5 * Math.hypot(l - u, k - r))
          for (let j = 0; j < count; j++) {
            const mix = j / count, dx = u + (l - u) * mix, dy = r + (k - r) * mix
            const px = x + c * dx - s * dy, py = y + s * dx + c * dy
            if (px < -5 || px > w + 5 || py < -5 || py > h + 5) continue
            const dist = Math.abs(face + mix - key)
            const sheen = Math.exp(-Math.pow(Math.min(dist, 4 - dist) * 5, 2))
            const fac = .5 + .5 * Math.cos(1.57 * (face + mix) + clock * .91 - z * .47)
            const power = (.398 + .34 * fac * fac + .65 * sheen) * born
            const tint = .096 + .095 * Math.sin(z * .44 - clock * .25) + .16 * (1 - fac) + .39 * Math.pow(1 - fac, 3)
            glow(px, py, .60 + .2 * d, power, tint)
            if (j % 3 === 0) glow(px, py, 2.1, power * .30, tint)
          }
        }
      }
      for (let i = 0; i < v.length; i++)if (v[i] < .054) v[i] = -1
    }
  }
}

// Lift a patch of vapor without erasing the field underneath.
const cumulus: Maker = (w, h) => {
  const f = blank(w * h), { v, lit } = f
  const lift = new Float32Array(w * h), carry = new Float32Array(w * h)
  let lastX = 0, touching = false
  return {
    ...f,
    step(dt, time, p) {
      const { x: X, y: Y, w: W, h: H } = p.view
      const t = p.gentle || p.reduced ? 0 : time
      const scale = Math.min(W, H * .84), radius = scale * .32
      // A sweep folds the leading edge over itself. On release both offsets unwind.
      const dx = touching && p.on ? clamp((p.x - lastX) / scale, -.12, .12) : 0
      lastX = p.x
      touching = p.on
      const path = p.path
      const active = p.on && !p.gentle && !p.reduced
      for (let n = 0; n < path.length && active; n += 6) {
        const x = path[n], y = path[n + 1]
        for (let r = Math.max(0, Math.floor(y - radius)); r < Math.min(h, y + radius); r++)
          for (let c = Math.max(0, Math.floor(x - radius)); c < Math.min(w, x + radius); c++) {
            const q = clamp(1 - ((c - x) ** 2 + (r - y) ** 2) / (radius * radius))
            lift[r * w + c] = Math.max(lift[r * w + c], q * q)
          }
      }
      const relax = Math.exp(-dt * 1.45)
      const drift = Math.sin(t * .19) * .13
      // Let the banks flank the tall desktop sheet and frame the shorter phone sheet.
      const wide = clamp((W / H - .73) * 1.6)
      const topX = W * (.585 + .22 * wide), bottomX = W * (.24 - .065 * wide)
      const topY = H * (.243 + .105 * wide), bottomY = H * (.929 - .102 * wide)
      for (let j = 0; j < h; j++) for (let k = 0; k < w; k++) {
        const i = j * w + k
        const reach = active ? clamp(1 - ((k - p.x) ** 2 + (j - p.y) ** 2) / (radius * radius)) : 0
        lift[i] = Math.max(reach * reach, lift[i] * relax)
        carry[i] = clamp(carry[i] * relax + dx * reach * 1.5, -.16, .16)
        f.hue[i] = 0
        const lower = j > Y + H / 2
        const x = (k - X - (lower ? bottomX : topX)) / scale - drift * (lower ? -.65 : 1) - carry[i]
        const y = (j - Y - (lower ? bottomY : topY)) / scale + lift[i] * .116
        const a = noise(x * 6, y * 7, t * .26) - .5
        const b = noise(x * 19, y * 23, t * .42) - .5
        const c = hash(k, j, 4)
        const u = x + .084 * a, z = y + .106 * a + .044 * b
        const crown = (lower ? .074 : .135) + .034 * Math.sin(t * .74 + (lower ? 3 : 0))
        const d = Math.min(
          Math.sqrt(u * u + (z + crown) ** 2) - .145,
          Math.sqrt((u + .158) ** 2 + (z + .055) ** 2) - .094,
          Math.sqrt((u - .182) ** 2 + (z + .092) ** 2) - (lower ? .175 : .127),
          Math.sqrt(((u + .31) * .47) ** 2 + (z + .012) ** 2) - .052,
          Math.sqrt(((u - .368) * .61) ** 2 + (z + .038) ** 2) - .086)
        const edge = Math.max(d, y - .034 + .061 * a + .024 * b)
        const body = clamp(.52 - edge * 14 + (c - .5) * .31)
        v[i] = .12 + .08 * c + body * (.57 + .37 * b + .24 * c - .14 * a)
        lit[i] = body * clamp(.45 + a + .65 * b - z * 1.6)
      }
      if (!p.on) return
      const px = Math.round(p.x), py = Math.round(p.y)
      for (let y = -1; y <= 6; y++) for (let x = -1; x <= 5; x++) {
        if (px + x < 0 || px + x >= w || py + y < 0 || py + y >= h) continue
        const edge = cursorEdge(x / 5, y / 5), i = (py + y) * w + px + x
        if (edge < .04) { v[i] = 1; f.hue[i] = -2 }
        else if (edge < .19) v[i] = -1
      }
    },
  }
}

// Fog • a clearing drifts with the low bank, then closes from the edges.
const fog: Maker = (w, h) => {
  const f = blank(w * h), { v, lit, hue } = f
  const track: { x: number, y: number, at: number }[] = []
  const puff = (x: number) => Math.exp(-x * x)
  let age = 0
  return {
    ...f,
    step(dt, _t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view, scale = Math.min(82, H)
      const still = p.gentle || p.reduced
      age = still ? 0 : age + dt
      if (still) track.length = 0
      while (track.length && age - track[0].at > 2.8) track.shift()
      const prev = track.at(-1)
      if (p.on && !still && (!prev || Math.hypot(p.x - prev.x, p.y - prev.y) > 2 || age - prev.at > .09))
        track.push({ x: p.x, y: p.y, at: age })
      const gap = new Float32Array(w * h), bank = new Float32Array(w * h)
      for (const q of track) {
        const elapsed = age - q.at, r = Math.min(12, W * .20) * Math.exp(-elapsed * .62)
        const u = q.x + elapsed * 2.7, z = q.y - elapsed * 1.3, s = clamp(1 - elapsed * .46)
        for (let j = Math.max(0, Math.floor(z - r * 1.6)); j < Math.min(h, z + r * 1.6); j++)
          for (let k = Math.max(0, Math.floor(u - r * 1.6)); k < Math.min(w, u + r * 1.6); k++) {
            const i = j * w + k, d = Math.hypot((j - z) * 1.16, (k - u) * .91) / r
            gap[i] = Math.max(gap[i], s * clamp(1.24 - d * .87))
            bank[i] = Math.max(bank[i], s * puff((d - 1.22) * 4))
          }
      }
      for (let j = 0; j < h; j++)for (let k = 0; k < w; k++) {
        const i = j * w + k, x = (k - X) / scale, y = (j - Y) / H
        const a = x - age * .046, b = x + age * .022
        const curl = noise(a * 4, y * 6, age * .063) - .5
        const z = y + .14 * curl + .033 * (noise(a * 9, y * 13) - .5)
        const top = puff((z - .24 - .087 * Math.sin(5 * a + 2)) / .16)
        const far = puff((z - .71 - .13 * Math.cos(b * 6)) / .225)
        const silk = noise(3 * a, z * 19, age * .16)
        const haze = (top * .88 + far) * (.28 + .48 * silk + .52 * curl) + .14 * noise(b * 5, y * 9, age * .08)
        const value = clamp(.048 + .65 * haze + .11 * bank[i]) * (1 - gap[i] * (.77 + .23 * silk))
        v[i] = value < .018 ? -1 : value
        lit[i] = clamp(.28 + value * .86); hue[i] = .552 + .07 * silk
      }
    }
  }
}

// Dream • descending veils. Only the inner crease refracts colour.
const dream: Maker = (w, h) => {
  const field = blank(w * h),
    { v, hue, lit } = field
  const mist = Float32Array.from(v, (_, i) => hash(i % w, (i / w) | 0, 75))
  const bell = (x: number) => Math.exp(-x * x)
  let mx = 0,
    my = 0,
    wind = 0,
    whirl = 0,
    prev: { x: number; y: number } | null = null
  return {
    ...field,
    step(dt, t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view,
        S = Math.min(W, H)
      if (!S) return
      const quiet = p.gentle || p.reduced,
        on = p.on && !quiet
      if (quiet) {
        t = 2
        wind = whirl = 0
      }
      if (on) {
        const vel = prev ? clamp((p.x - prev.x - 0.52 * (p.y - prev.y)) / S, -0.18, 0.18) : 0
        whirl = clamp(whirl + vel * 2, -1.3, 1.3)
        const grip = prev ? 1 - Math.exp(-dt * 8) : 1
        mx += (p.x - mx) * grip
        my += (p.y - my) * grip
      }
      wind += ((on ? 1 : 0) - wind) * (1 - Math.exp(-dt * (on ? 6 : 1.7)))
      whirl *= Math.exp(-dt * 1.62)
      prev = on ? { x: p.x, y: p.y } : null
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const n = y * w + x,
            g = mist[n],
            u = (x + 0.5 - X) / W,
            b = (y + 0.5 - Y) / H
          const dx = (x - mx) / S,
            dy = (y - my) / S
          const hand = wind * Math.exp(-13 * (dx * dx + dy * dy))
          const twist = hand * (0.37 * whirl)
          const U = u + ((dx * (Math.cos(twist) - 1) - dy * Math.sin(twist)) * S) / W
          const B = b + ((dy * (Math.cos(twist) - 1) + dx * Math.sin(twist)) * S) / H
          const depth = B - t * 0.032
          const slope = U + 0.53 * depth + 0.1 * Math.sin(6 * depth + 0.15 * t)
          const silk = bell(Math.sin(4.5 * slope - 0.23 * t) / 0.59)
          let light = 0.016 + 0.065 * silk,
            dye = 0.116,
            pearl = 0.87
          for (let k = 0; k < 2; k++) {
            const dir = k ? 1 : -1,
              cx = (k ? 0.32 : 0.66) + 0.062 * Math.cos(depth * 4 + t * 0.2 + k)
            const cy = (k ? 0.695 : 0.122) + 0.021 * t
            const a = ((U - cx) * W) / S,
              c = ((((B - cy + 3.75) % 1.5) - 0.75) * H) / S
            const r = Math.hypot(a, c),
              ang = Math.atan2(c, a)
            const arc = dir * ang + 13 * r - 0.38 * t + 1.25 * k
            const bend = Math.sin(arc * 0.5),
              shear = 0.5 + 0.5 * Math.sin(ang * 2 + 0.4 * t)
            const veil = bell(bend / (0.24 + 0.23 * shear))
            const thread = bell((bend + 0.0) / 0.081)
            const envelope = bell(r / 0.404) * (1 - Math.exp(-28 * r))
            const value =
              envelope *
              (0.29 * veil +
                0.42 * thread +
                0.24 * bell(Math.sin((arc + 0.82 + 0.17 * Math.sin(19 * r + t * 0.42)) * 0.5) / 0.085) +
                0.16 * bell(Math.sin((arc - 0.61) * 0.5) / 0.103))
            const prism = bell(Math.sin((arc - 0.38) * 0.5) / 0.192) * envelope
            if (value > 0.04 && prism > 0.085) {
              dye = 0.116 + 0.625 * prism + 0.17 * Math.sin(r * 13 + ang + t * 0.23) * prism
              pearl = 1 - clamp(prism * 1.26)
            }
            light += value * (1 + 2.85 * hand * hand)
          }
          v[n] = light < 0.029 + 0.069 * g ? -1 : clamp(light * (0.61 + 0.54 * g))
          lit[n] = clamp(pearl * 0.83 + 0.08 * g)
          hue[n] = dye
        }
    },
  }
}

// Love • keep the original emergence, then diffuse its heat through
// uneven layers. Each tile cools where it was touched.
const warmth: Maker = (w, h) => {
  const field = blank(w * h),
    { v, hue, lit } = field
  const grain = Float32Array.from(v, (_, i) => hash(i % w, Math.floor(i / w), 51))
  const sq = (x: number) => x * x,
    bell = (x: number) => Math.exp(-x * x),
    smooth = (x: number) => ((x = clamp(x)), x * x * (3 - 2 * x))
  const residual = new Float32Array(v.length)
  let age = 0
  return {
    ...field,
    step(dt, t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view
      if (!W || !H) return
      const still = p.reduced || p.gentle,
        active = p.on && !still
      age = still ? 5 : age + dt
      const mix = smooth((age - 0.54) / 0.81)
      // On a tall sheet the center is hidden. Project the two halves into
      // the margins, using the same coordinates for the hand and the heat.
      const sheet = p.cover
      const left = sheet && sheet.h > H * 0.65 ? (sheet.x - X) / W : 0
      const right = sheet && sheet.h > H * 0.65 ? (sheet.x + sheet.w - X) / W : 0
      const across = (x: number) =>
        left > 0 && x <= left ? (x * 0.5) / left : right > 0 && right < 1 && x >= right ? 0.5 + ((x - right) * 0.5) / (1 - right) : right > left ? 0.5 : x
      const px = across((p.x + 0.5 - X) / W),
        py = (p.y + 0.5 - Y) / H
      const aspect = Math.min(1.58, H / W)
      for (let j = 0; j < h; j++) {
        const y = 2 * ((j + 0.5 - Y) / H - 0.5),
          d = Math.abs(y),
          sign = y > 0 ? 1 : -1
        const delay = d * (sign < 0 ? 1.26 : 1.59),
          a = age - delay
        const part = 0.075 + 0.925 * smooth((a + 0.2) / 1.17)
        const end = 1 - smooth((d - 0.62) / 0.4)
        const width = (0.022 + 0.099 * part) * (0.28 + 0.72 * Math.sin(Math.PI * clamp(d))) + 0.008
        const center = 0.5 + 0.105 * y + 0.065 * Math.sin(5 * y - 0.47 * age) * d
        const front = 0.1 + 0.9 * smooth((a + 0.5) / 0.95)
        const stream = still ? 2 : age - 2 * d
        for (let i = 0; i < w; i++) {
          const n = j * w + i,
            g = grain[n],
            x = across((i + 0.5 - X) / W) - center,
            z = x / width
          const edge = Math.abs(x) - width
          const rim = bell(edge / (0.012 + 1.1 / W))
          const folds = bell((edge - 0.056 - 0.018 * Math.sin(7 * d + z * 0.5)) / 0.04) + 0.38 * bell((edge - 0.132) / 0.048)
          const silk = 0.5 + 0.5 * Math.cos(17 * z + 3 * Math.sin(stream * 1.7 + z * 3) + y * 4)
          const heat = bell(z * 1.24)
          const filaments = bell((z - 0.35 * Math.sin(2.4 * stream + sign)) / 0.19) * sq(0.5 + 0.5 * Math.cos(5.6 * stream + sign))
          const source = bell((d - 0.22) / 0.24)
          const ember = heat * (0.27 + 0.2 * silk + 0.41 * source) + 0.42 * filaments
          let light = (ember + 0.55 * rim + 0.32 * folds + 0.11 * bell(edge / 0.155)) * front * end
          let tint = -0.026 * rim + 0.002 * heat + 0.128 * filaments + 0.04 * source * heat
          let shine = 0.04 * rim + 0.13 * heat * source + 0.18 * filaments
          if (mix > 0) {
            const fx = across((i + 0.5 - X) / W),
              fy = (j + 0.5 - Y) / H
            const dx = fx - px,
              dy = (fy - py) * aspect
            const contact = active ? Math.exp(-(dx * dx + dy * dy) / 0.019) : 0
            const touch = (residual[n] = still ? 0 : residual[n] + (contact - residual[n]) * (1 - Math.exp(-dt * (contact > residual[n] ? 12 : 2.9))))
            // A brush diffuses the nearby light sideways without moving the source.
            const xx = (fx - 0.5) * 2 - dy * touch * 0.68
            const yy = y + dx * touch * 0.68
            const r = Math.hypot(xx, yy),
              theta = Math.atan2(yy, xx)
            const phase = still ? age : t,
              lag = phase - 2.45 * r
            const swirl = theta - 0.83 * r + 0.19 * Math.sin(lag * 0.75 + theta)
            const fold =
              0.44 * Math.sin(3 * swirl + 0.52 * lag) +
              0.27 * Math.cos(5 * swirl - 0.47 * lag) +
              0.23 * Math.sin(2 * swirl + 0.7) +
              0.16 * Math.cos(7 * swirl + 0.24 * lag)
            const reach = 0.7 + 0.34 * fold + 0.09 * Math.sin(theta - 0.4 * phase)
            const diffusion = 1 - smooth((r - reach * 0.48) / (0.52 * reach + 0.14))
            const ripple = r + 0.13 * fold + 0.054 * Math.cos(4 * theta + 2 * r - 0.43 * phase)
            const layers = 0.5 + 0.5 * Math.sin(ripple * 23 - 3.35 * phase + Math.sin(theta * 3 + lag))
            const thread = bell(Math.sin(4 * swirl + 0.55 * lag + fold * 1.9) / 0.33)
            const fire = thread * layers * layers * smooth((fold + 0.4) / 0.9)
            const core = bell((r - 0.2) / 0.32)
            const scatter = (0.46 + 0.31 * fold + 0.17 * layers + 0.13 * thread + 0.37 * fire + 0.2 * core) * diffusion
            const shineThrough = touch * (0.16 + 0.38 * layers) * (0.23 + 0.77 * diffusion)
            const margin = 1 - smooth((Math.max(Math.abs(xx), Math.abs(yy)) - 0.78) / 0.26)
            const spill = (scatter + shineThrough) * smooth((age - 0.23 - r * 0.69) / 0.58) * margin
            light += (spill - light) * mix
            tint += mix * (0.004 + 0.12 * fire + 0.043 * core - 0.029 * (1 - layers) + 0.055 * touch - tint)
            shine += mix * (0.025 + 0.18 * fire + 0.075 * core + 0.15 * touch - shine)
          }
          v[n] = light < 0.009 + 0.096 * g ? -1 : clamp(light * (0.74 + 0.44 * g))
          hue[n] = tint
          lit[n] = clamp(shine * v[n])
        }
      }
    },
  }
}

// A crescent crossing the sky casts a single long shadow.
const moon: Maker = (w, h) => {
  const field = blank(w * h),
    { v, lit, hue } = field
  const grain = Float32Array.from(v, (_, i) => hash(i % w, Math.floor(i / w), 73))
  const smooth = (x: number) => {
    x = clamp(x)
    return x * x * (3 - 2 * x)
  }
  const sq = (x: number) => x * x
  let phase = 0.22,
    offset = 0
  return {
    ...field,
    step(dt, t, p) {
      const { y: Y, h: H } = p.view
      let { x: X, w: W } = p.view
      if (!W || !H) return
      const hand = clamp((p.x + 0.5 - X) / W)
      // Keep the full pointer range, even when a tall sheet would hide the
      // house. Frame the scene in the wider margin in that case.
      if (p.cover && p.cover.h > H * 0.65 && p.cover.y + p.cover.h > Y + H * 0.68) {
        const left = p.cover.x - X, right = X + W - p.cover.x - p.cover.w
        if (Math.max(left, right) > 0) {
          if (right > left) X = p.cover.x + p.cover.w
          W = Math.max(left, right)
        }
      }
      const quiet = p.reduced || p.gentle
      const free = 0.5 - 0.35 * Math.cos(t * 0.43 + 0.62)
      if (quiet) phase = 0.2
      else if (p.on) {
        phase = 0.1 + 0.8 * hand
        offset = phase - free
      } else {
        offset *= Math.exp(-dt * 2.2)
        phase = free + offset
      }
      const a = (phase - 0.1) / 0.8,
        high = Math.sin(a * Math.PI),
        tilt = Math.cos(a * Math.PI)
      const S = Math.min(W, H),
        horizon = Y + 0.365 * H
      const sx = X + phase * W,
        sy = Y + (0.275 - 0.148 * high) * H
      const r = Math.max(2.5, S * 0.072),
        cx = Math.round(X + (W - 1) * 0.5),
        cy = Y + 0.819 * H
      const unit = Math.max(0.79, Math.min(W / 56, H / 81))
      const dx = (tilt * 2.15 + ((cx - sx) / W) * 0.51) * S * 0.171,
        dy = H * (0.112 + 0.047 * high)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            g = grain[i],
            u = (x - X) / W
          const d = (y - horizon) / H,
            rr = (sq(x - sx) + sq(y - sy)) / (r * r)
          const glare = 1 / (1 + 0.33 * rr),
            haze = Math.exp(-Math.abs(d) * 18)
          let value,
            white = 0,
            color = 0.18 + 0.1 * g
          if (d <= 0) {
            const star = g > 0.989 ? 0.68 + 0.23 * Math.cos((quiet ? 0 : t) * 1.5 + 53 * x + y) : 0
            const disk = smooth((1.17 - rr + 0.27 * (g - 0.5)) * 2.8)
            const shade = smooth((1 - (sq(x - sx - 0.56 * r) + sq(y - sy + 0.25 * r)) / (r * r)) * 2.4)
            const moon = disk * (1 - 0.88 * shade)
            value = (0.027 + 0.17 * haze + 0.49 * glare) * (0.57 + 0.71 * g) + star * (1 - disk) + moon * 0.89
            white = moon * 0.89 + star * 0.63
            color = 0.21 + 0.27 * glare
          } else {
            const ridge = 0.5 + 0.5 * Math.sin(u * 11 + d * 9 + Math.sin(u * 21 - d * 7))
            const pool = Math.exp(-sq((x - sx + tilt * d * W * 0.91) / (0.285 * W)))
            value = (0.09 + 0.145 * ridge + 0.13 * haze + 0.35 * pool + 0.36 * smooth((d - 0.2) * 7)) * (0.66 + 0.42 * g)
            color = 0.19 + 0.32 * pool + 0.055 * g + 0.13 * d
            const q = (x - cx) / unit,
              z = (cy - y) / unit
            // Sweep the gable profile across the ground away from the moon.
            const f = (y - cy) / dy
            if (f >= 0 && f < 1.16) {
              const cross = Math.abs((x - cx - f * dx) / unit)
              const edge = Math.min(6, 5.9 - (f - 0.6) * 12)
              value *= 1 - 0.95 * smooth(edge + 0.7 - cross) * smooth((1.08 - f) * 9)
            }
            const roof = 12.8 - Math.abs(q) * 0.92
            if (z >= 0 && z <= roof && Math.abs(q) < 6.25) {
              value = 0.018 + 0.12 * clamp((-q * tilt) / 4)
              if (Math.abs(q) > 5.2 && z < 6.7) value = 0.61
              if (z > roof - 1.6) {
                value = 0.81 + 0.16 * tilt * Math.sign(-q)
                white = 0.43 + 0.28 * tilt * Math.sign(-q)
              }
              if (
                Math.abs(x - cx) <= Math.max(2, Math.round(2 * unit)) &&
                x !== cx &&
                Math.abs(y - Math.round(cy - 4.2 * unit)) <= Math.max(2, Math.round(2 * unit)) &&
                y !== Math.round(cy - 4.2 * unit)
              ) {
                value = 1
                white = 0.98
                color = 0.04
              }
            }
            if (q > 2.5 && q < 4.5 && z > roof && z < 12.3) {
              value = z > 11.5 ? 0.86 : 0.02
              white = 0
            }
          }
          v[i] = clamp(value)
          lit[i] = clamp(white)
          hue[i] = color
        }
    },
  }
}

// A bevelled pointer turns like a mirror. The reflected pattern travels
// in the opposite direction, farther for the more distant reflections.
const disco: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  let centerY: number | undefined
  const shards = Array.from({ length: 96 }, (_, j) => ({
    x: hash(j, 1, 19), y: hash(j, 2, 19), hue: hash(j, 3, 19),
    depth: hash(j, 4, 19), phase: hash(j, 5, 19) * TAU,
  }))
  return { ...o, shines: true, step(dt, t, p) {
    const a = hand(p, dt, 18), { view, cover } = p
    const time = p.gentle ? 0 : t
    const idle = 0.5 + 0.23 * Math.sin(time * 0.83)
    const u = idle + (clamp((a.x - view.x) / view.w) - idle) * a.here
    const v = 0.21 + (clamp((a.y - view.y) / view.h) - 0.21) * a.here
    const scale = Math.min(view.w, view.h)
    const G = p.grow ?? 1
    // the arrow has to fit beside the paper
    const size = Math.max(3, Math.min(scale * 0.36, view.h * 0.32)) * Math.min(1.7, G)
    const cx = clamp(view.x + u * view.w, view.x + size * 0.34, view.x + view.w - size * 0.34)
    let cy = view.y + v * view.h
    if (cover && cx > cover.x - size * 0.25 && cx < cover.x + cover.w + size * 0.25) {
      cy = cy < cover.y + cover.h * 0.5 ? Math.min(cy, cover.y - size * 0.54) : Math.max(cy, cover.y + cover.h + size * 0.54)
    }
    // Glide past the sheet when the hand crosses from one margin to another.
    cy = clamp(cy, view.y + size * 0.52, view.y + view.h - size * 0.52)
    centerY = centerY === undefined || p.gentle ? cy : centerY + (cy - centerY) * ease(20, dt)
    cy = centerY
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)
    for (const m of shards) {
      const depth = 0.4 + 0.68 * m.depth
      const across = m.x - (u - 0.5) * depth
      const down = m.y - (v - 0.5) * depth * 0.46
      const px = view.x + (across - Math.floor(across)) * view.w
      const py = view.y + (down - Math.floor(down)) * view.h
      const shine = 0.5 + 0.5 * Math.cos(m.phase + time * 1.6 + u * 4)
      const span = Math.max(1.2, scale * (0.018 + 0.033 * m.depth)) * G
      const tilt = 0.68 * Math.sin(m.phase + u)
      const r = Math.ceil(span * 1.7)
      for (let y = Math.max(0, Math.floor(py) - r); y <= Math.min(h - 1, py + r); y++) {
        for (let x = Math.max(0, Math.floor(px) - r); x <= Math.min(w - 1, px + r); x++) {
          const dx = (x - px) / span, dy = (y - py) / span
          const along = dx + dy * tilt, cross = dy - dx * tilt
          const d = Math.abs(along) * 0.72 + Math.abs(cross) * 1.65
          const power = clamp(1.5 - d) * (0.25 + 0.75 * shine)
          const i = y * w + x
          if (power <= o.v[i]) continue
          o.v[i] = power
          o.lit[i] = power * clamp(0.8 - d) * shine
          o.hue[i] = m.hue + along * 0.11
        }
      }
    }
    const pad = Math.ceil(size * 0.6) + 2
    for (let y = Math.max(0, Math.floor(cy) - pad); y <= Math.min(h - 1, cy + pad); y++) {
      for (let x = Math.max(0, Math.floor(cx) - pad); x <= Math.min(w - 1, cx + pad); x++) {
        const r = (x - cx) / size + 0.31, row = (y - cy) / size + 0.5
        const edge = cursorEdge(r, row) * size
        if (edge > 1.6) continue
        const i = y * w + x
        // A near-white silver ridge, darker facets and a thin split spectrum.
        const split = r - row * 0.44
        const face = split < 0 ? row - r * 1.7 : row + r * 0.94
        const silver = 0.5 + 0.5 * Math.cos(12 * face - 6 * u + 2 * v)
        const ridge = clamp(1 - Math.abs(split) * size)
        const rim = clamp(1.1 - Math.abs(edge))
        const bevel = clamp(1 - Math.abs(edge + size * 0.082) * 0.88)
        const inside = clamp(0.6 - edge)
        const chrome = 0.23 + 0.69 * silver
        o.v[i] = clamp(inside * (chrome + bevel * 0.55) + rim)
        o.lit[i] = clamp(inside * (chrome ** 1.4 * (1 - bevel * 0.93) + ridge * 0.8) + rim)
        o.hue[i] = 0.59 + bevel * (face * 0.66 + u * 0.5)
      }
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
    const a = hand(p, dt), { view } = p, G = p.grow ?? 1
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
      const step = p.reverse ? -dt : dt
      m.age += dt; m.y -= m.up * step; m.x += Math.sin(m.sway + t * 0.7) * 0.9 * step
      const b = Math.sin(Math.min(1, m.age / m.life) * Math.PI)
      const room = crowd(m.tint + 0.5, G)
      if (b > 0.05 && room) glint(o, w, h, m.x, m.y, b * m.bright * room, m.arm * b, m.tint * 0.2, G ** 0.8)
      return m.age < m.life && m.y > -2 && m.y < h + 2
    })
  } }
}

// ── Strands ─────────────────────────────────────────────────────────────
// Loose threads lying across the field. They lie still until the cursor comes, then they sway slowly and gather toward it.
const strands: Maker = (w, h) => {
  const o = blank(w * h), mine = new Float32Array(w * h), wheel = new Float32Array(w * h)
  const hand = follow(), many = clamp(Math.round(h / 10), 3, 10), gap = h / many, soft = clamp(gap * 0.16, 0.9, 1.7)
  let t = 0
  return { ...o, mine, wheel, gathers: true, step(dt, _, p) {
    const a = hand(p, dt, 3), R = 26 * scaleOf(h)
    t += (p.reverse ? -dt : dt) * a.here
    o.v.fill(0); o.lit.fill(0)
    for (let k = 0; k < many; k++) for (let x = 0; x < w; x++) {
      let y = (k + 0.5) * gap + gap * (0.85 * Math.sin(x * 0.021 + k * 1.7 + t * 0.22) + 0.4 * Math.sin(x * 0.049 - k * 2.9 - t * 0.16))
      const near = a.here * Math.exp(-(((x - a.x) / R) ** 2) - ((y - a.y) / (gap * 2.2)) ** 2)
      y += (a.y - y) * near * 0.6
      // the light along a thread wanders, so no two are equally bright
      const bright = 0.6 + 0.38 * noise(x * 0.02 - t * 0.12, k * 7.3, t * 0.06) + near * 0.25
      for (let r = Math.max(0, Math.ceil(y - soft * 2.5)); r <= Math.min(h - 1, y + soft * 2.5); r++) {
        const v = bright * Math.exp(-(((r - y) / soft) ** 2)), i = r * w + x
        if (v > o.v[i]) {
          o.v[i] = v; o.lit[i] = v * v * 0.25; o.hue[i] = 0.05 * Math.sin(k * 2.1)
          // each thread runs through the colors, a step ahead of the one above it
          mine[i] = clamp(1.7 * a.here * Math.exp(-(((x - a.x) ** 2 + (r - a.y) ** 2) / (R * R * 1.6))))
          wheel[i] = (x - a.x) / R * 0.3 + k * 0.17
        }
      }
    }
  } }
}

// Echoes. A bright pressure front followed by a softer one. A second
// source under the cursor sends ripples across the first.
const sound: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  return { ...o, shines: true, glare: 0.7, step(dt, t, p) {
    const a = hand(p, dt, 4), { view } = p
    const gap = clamp(Math.min(view.w, view.h) * 0.25, 11, 26)
    const cx = view.x + view.w * (0.5 + 0.07 * Math.cos(t * 0.34))
    const cy = view.y + view.h * (0.5 + 0.09 * Math.sin(t * 0.43))
    // The homepage exposes only a strip of the field. Include one extra
    // cell on each side for the renderer to align to the grid.
    const left = Math.max(0, Math.floor(view.x) - 1), right = Math.min(w, Math.ceil(view.x + view.w) + 1)
    const top = Math.max(0, Math.floor(view.y) - 1), bottom = Math.min(h, Math.ceil(view.y + view.h) + 1)
    for (let y = top; y < bottom; y++) for (let x = left; x < right; x++) {
      const i = y * w + x
      const r = Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) / gap
      const air = noise(x / gap, y / gap, t * 0.26)
      const phase = TAU * (r - t * 0.34 + 0.16 * air)
      const crest = 0.5 + 0.5 * Math.cos(phase), echo = 0.5 + 0.5 * Math.cos(phase + 1.65)
      const crest4 = (crest * crest) ** 2, echo4 = (echo * echo) ** 2
      const crest8 = crest4 * crest4, echo8 = echo4 * echo4
      let pulse = 0
      if (a.here > 0.01) {
        const d = Math.sqrt((x - a.x) ** 2 + (y - a.y) ** 2) / gap
        const wave = 0.5 + 0.5 * Math.cos(TAU * (d - t * 0.52))
        pulse = a.here * wave * (wave * wave) ** 2 / (1 + d * d * 0.4)
      }
      const shine = 0.45 + 0.55 * air
      o.v[i] = clamp((0.48 * crest ** 2 + 0.55 * crest8 * crest4 + 0.42 * echo8 * echo * echo) * shine + pulse)
      o.lit[i] = clamp((0.92 * crest8 * crest8 + 0.28 * echo8 * echo4 * echo * echo) * shine + pulse * 0.85)
      o.hue[i] = 0.13 * Math.sin(phase * 0.5 + air * 3) + 0.06 * Math.sin(phase) + pulse * 0.2
    }
  } }
}

// A hand parts the chimes. Each touch sends a pair of reflections along
// that strand, so a sweep lingers at the pitches and heights it crossed.
const music: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const gap = clamp(w / 20, 3, 6)
  const strings = Array.from({ length: Math.ceil(w / gap) }, (_, k) => ({
    x: (k + 0.2 + hash(k, 3, 1) * 0.6) * gap,
    phase: hash(k, 1, 5) * TAU, tint: (hash(k, 6, 7) - 0.5) * 0.24,
    speed: 0.46 + 0.32 * hash(k, 7, 3),
    up: new Float32Array(h), down: new Float32Array(h),
    bend: new Float32Array(h), velocity: new Float32Array(h), glow: new Float32Array(h),
  }))
  let lastX: number | undefined
  return { ...o, shines: true, glare: 0.84, step(dt, t, p) {
    const a = hand(p, dt, 16), { view } = p
    const sweep = clamp((p.x - (lastX ?? p.path[0] ?? p.x)) / gap, -1, 1)
    lastX = p.on ? p.x : undefined
    const span = clamp(view.h * 0.54, 16, 50)
    const fade = Math.exp(-dt * 1.16), attack = ease(15, dt)
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)
    for (const s of strings) {
      const x0 = s.x + 0.9 * Math.sin(s.phase + t * 0.47)
      const center = view.y + view.h / 2 + span * 0.32 * Math.sin(s.phase + t * 0.28)
      const rhythm = t * 1.1 + s.x * 0.16 + s.phase
      const hue = s.tint + 0.055 * Math.sin(rhythm * 0.45)
      const sway = (y: number) => x0 + gap * 0.32 * Math.sin((y - center) / span * 2 + t * 0.52 + s.phase)

      // Shift each reflection towards its end, interpolating between rows.
      const travel = Math.min(1, dt * span * s.speed)
      for (let y = 0; y < h; y++) {
        const r = h - y - 1
        s.up[y] = fade * (s.up[y] * (1 - travel) + (s.up[y + 1] ?? 0) * travel)
        s.down[r] = fade * (s.down[r] * (1 - travel) + (s.down[r - 1] ?? 0) * travel)
      }
      // Use the whole gesture, including strings crossed between frames.
      const radius = span * 0.14
      let closest = 1, pluck = 0
      for (let j = 0; j < p.path.length; j += 2) {
        const py = p.path[j + 1], dx = (p.path[j] - sway(py)) / gap
        if (Math.abs(dx) >= 1) continue
        if (Math.abs(dx) < closest) { closest = Math.abs(dx); pluck = py }
        for (let y = Math.max(0, Math.ceil(py - radius)); y <= Math.min(h - 1, py + radius); y++) {
          const weight = (1 - dx * dx) * (1 - ((y - py) / radius) ** 2)
          const strike = weight * weight
          s.up[y] = Math.max(s.up[y], strike)
          s.down[y] = Math.max(s.down[y], strike)
        }
      }

      // The hand carries a string briefly in the direction of the stroke.
      // Couple neighbouring rows so a pluck travels past the point of contact.
      const spring = 8 + s.speed * 10, damping = Math.exp(-spring * 0.72 * dt)
      const impulse = sweep * gap * 1.7 * (1 - closest * closest) ** 2
      for (let y = 0; y < h; y++) {
        const stretch = (s.bend[y - 1] ?? 0) + (s.bend[y + 1] ?? 0) - 2 * s.bend[y]
        s.velocity[y] += 540 * dt * stretch
        if (impulse) s.velocity[y] += impulse * Math.exp(-(((y - pluck) / (2 * radius)) ** 2))
      }
      for (let y = 0; y < h; y++) {
        const z = (y - center) / span, rest = sway(y)
        const reach = (rest - a.x) / gap, dy = (y - a.y) / span
        const near = a.here * Math.exp(-reach * reach * 0.32 - dy * dy * 11)
        // The middle bows out first. A little overshoot as the hand lets go.
        const target = gap * 0.65 * reach * near
        s.velocity[y] = damping * s.velocity[y] + (target - s.bend[y]) * spring * spring * dt
        s.bend[y] += s.velocity[y] * dt
        const cx = rest + s.bend[y]
        const shimmer = Math.min(1, Math.abs(s.velocity[y]) / (gap * 7))
        const reflection = Math.max(s.up[y], s.down[y]) * (0.9 + 0.12 * shimmer)
        s.glow[y] += (Math.max(reflection, near * 0.74) - s.glow[y]) * attack
        const glow = s.glow[y] + 0.07 * shimmer
        const bead = 0.5 + 0.5 * Math.cos(z * TAU)
        const pulse = (0.5 + 0.5 * Math.cos(rhythm + z * 2.4)) ** 3
        const light = (0.32 + 0.8 * pulse) * (0.19 + 0.81 * bead ** 4)
        // A small colour split between the two directions of travel.
        const tint = hue + 0.075 * (s.down[y] - s.up[y]) + glow * 0.035 * Math.sin(s.phase + z * 5)
        for (let x = Math.max(0, Math.ceil(cx - gap)); x <= Math.min(w - 1, cx + gap); x++) {
          const i = y * w + x, dx = (x - cx) ** 2
          const thread = 1 / (1 + dx * 1.8), halo = 1 / (1 + dx * 0.24)
          const v = (light * (thread * 0.64 + halo * 0.5) + glow * (thread * 0.72 + halo * 0.46)) * clamp(gap - Math.abs(x - cx))
          o.hue[i] += (tint - o.hue[i]) * v / (v + o.v[i] + 0.0001)
          o.v[i] = clamp(o.v[i] + v)
          o.lit[i] = clamp(o.lit[i] + thread * (light * (0.16 + 0.34 * bead ** 12) + glow * (0.44 + 0.5 * glow * bead)))
        }
      }
    }
  } }
}

// Soft chalk stays where it was drawn. Neighbouring grains have slightly
// different lifetimes, so a long stroke dissolves all along its length.
const voice: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const dust = Float32Array.from({ length: w * h }, () => Math.random())
  const ink = new Float32Array(w * h), born = new Float32Array(w * h)
  const life = Float32Array.from(dust, (_, i) => 1.4 + 2.5 * Math.random() + noise(i % w * 0.24, Math.floor(i / w) * 0.24))
  const remaining = (i: number, age: number) => age >= 1 ? 0 : ink[i] * (1 - age * age * (3 - 2 * age))
  let width = 5
  return { ...o, shines: true, glare: 0.76, step(dt, t, p) {
    const a = hand(p, dt, 12), size = scaleOf(p.view.h)
    const target = 3 + 2.1 / (1 + (p.speed ?? 0) / 650)
    for (let k = 0; k < p.path.length; k += 2) {
      const cx = p.path[k], cy = p.path[k + 1]
      const r = size * (width + (target - width) * (k + 2) / p.path.length)
      for (let y = Math.max(0, Math.ceil(cy - r)); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, Math.ceil(cx - r)); x <= Math.min(w - 1, cx + r); x++) {
        const i = y * w + x, d = ((x - cx) ** 2 + (y - cy) ** 2) / (r * r)
        const strength = (1 - d) * (0.64 + dust[i] * 0.66)
        if (strength > remaining(i, (t - born[i]) / life[i])) { ink[i] = strength; born[i] = t }
      }
    }
    if (p.path.length) width = target
    const span = 16 * size
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x / span, v = y / span
      const drift = noise(u - t * 0.18, v * 1.6, t * 0.22)
      const mottled = noise(u * 2.3, v * 2 + drift * 2, t * 0.3)
      const haze = clamp((drift - 0.47) * 1.55 + (mottled - 0.5) * 0.7)
      const warm = a.here / (1 + ((x - a.x) ** 2 + (y - a.y) ** 2) / (span * span * 0.14))
      o.v[i] = (haze * 0.86 + warm * 0.56) * (0.36 + dust[i] * 0.55)
      o.lit[i] = haze * dust[i] ** 5 * 0.92 + warm * 0.2
      o.hue[i] = (mottled - 0.5) * 0.35 + 0.12 * (drift - 0.5)
      if (!ink[i]) continue
      const age = (t - born[i]) / life[i]
      if (age >= 1) { ink[i] = 0; continue }
      const strength = remaining(i, age)
      o.v[i] = Math.max(o.v[i], clamp(strength))
      o.lit[i] = Math.max(o.lit[i], strength * (0.26 + 0.45 * dust[i]))
      o.hue[i] += (0.1 * Math.sin(born[i] * 2) - 0.19 * age - o.hue[i]) * clamp(strength * 1.6)
    }
  } }
}

// Parallel breakers. The nearest crest determines the wash behind it, while
// the hand displaces the water locally and leaves a short-lived wake.
const beach: Maker = (w, h) => {
  const o = blank(w * h), wake = new Float32Array(w * h)
  const { sin, cos, exp, floor, abs, min, max } = Math
  const sq = (x: number) => x * x
  const grit = new Float32Array(w * h)
  let seed = 4179
  for (let i = 0; i < grit.length; i++) {
    seed = seed * 16807 % 2147483647
    grit[i] = seed / 2147483647
  }

  function stir(x: number, y: number, radius: number, power: number) {
    const x0 = max(0, floor(x - radius)), x1 = min(w - 1, x + radius)
    const y0 = max(0, floor(y - radius)), y1 = min(h - 1, y + radius)
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      const amount = clamp(1 - (sq(i - x) + sq(j - y)) / sq(radius))
      wake[j * w + i] = max(wake[j * w + i], power * amount * amount)
    }
  }

  return { ...o, step(dt, t, p) {
    const { view } = p, s = max(1, min(view.h * 1.16, view.w * 1.25))
    const fade = exp(-dt * 2.4)
    for (let i = 0; i < wake.length; i++) wake[i] *= fade
    for (let i = 0; i < p.path.length; i += 2) stir(p.path[i], p.path[i + 1], s * 0.13, 0.9)
    if (p.on) stir(p.x, p.y, s * 0.157, 1)

    // Resolve the phase from the playback clock so a reversal follows the same ridges.
    if (p.gentle) t *= 0.16
    const phase = t * 0.36
    for (let col = 0; col < w; col++) {
      const x = (col - view.x - view.w * 0.5) / s
      const slope = 0.355 * x + 0.007 * sin(8 * x - t * 0.67)
      for (let row = 0, i = col; row < h; row++, i += w) {
        const y = (row - view.y - view.h * 0.5) / s, along = x - 0.355 * y
        const push = wake[i], z = (y + slope) / 0.233 - phase + 0.32 * push + 0.1
        const index = floor(z + 0.54), offset = index * 2.39996
        const u = along * 9 + 0.9 * t + offset
        const bend = sin(u) + 0.46 * sin(2.47 * u - offset - t * 0.75) + 0.18 * cos(5.4 * u + t)
        const wash = 0.5 + 0.5 * sin(along * 5.8 + offset + t * 0.84 + 0.65 * cos(along * 14 - offset - t * 0.38))
        const lift = 0.5 + 0.5 * cos(offset + 1.38 * t + 4.4 * along + 0.44 * bend)
        const energy = 0.34 + 0.46 * wash + 0.2 * lift
        const d = z - index - 0.085 * sin(offset + t * 0.66) - 0.047 * bend - 0.008 * sin(u * 9 + t * 1.9)
        const g = grit[i], froth = sin(87 * along + 21 * d + offset + t * 1.7)
          + 0.6 * cos(134 * along - 24 * d + t * 2.6) + 0.4 * sin(304 * along + offset - 2.3 * t)
        const edge = d + 0.008 * froth + 0.015 * (g - 0.5)
        // Fade the tail before the next front takes over this cell.
        const envelope = clamp((0.5 - abs(z - index + 0.04)) * 10)
        const crest = exp(-sq(edge / (0.021 + 0.027 * lift)))
        const curl = exp(-sq((edge + 0.092 + 0.028 * bend + 0.022 * wash) / 0.022))
        const lace = exp(-sq((edge + 0.157 + 0.016 * froth + 0.071 * wash) / 0.025))
        const body = exp(-sq((d + 0.071) / (0.085 + 0.07 * lift)))
        const water = exp(-sq((d + 0.14) / 0.22))
        const shimmer = 0.5 + 0.5 * sin(1.82 * t + 5 * g + 21 * along + 12 * y)
        const flecks = clamp((g + 0.26 * shimmer + 0.1 * froth - 1.05) * 5) * exp(-sq((d + 0.08) / 0.24))
        const bubbles = clamp((0.82 * curl + 0.56 * lace) * (0.45 + 0.55 * g) + flecks * 0.83)
        o.lit[i] = clamp(envelope * (crest * (0.99 + 0.29 * g + 0.16 * froth) + bubbles)
          * energy * (0.94 + 0.24 * lift) + push * (0.42 * crest + 0.66 * g ** 5))
        o.v[i] = clamp(envelope * (0.16 * water + 0.53 * body + 0.36 * crest + 0.36 * curl + 0.25 * lace)
          * energy * (0.83 + 0.31 * g) + 0.19 * push)
        o.hue[i] = 0.5 + 0.5 * cos(4 * along + 1.5 * y - offset * 0.63 + t * 0.25)
      }
    }
  } }
}

// Each ridge carries the pull sideways along its own length. The near
// ridges run ahead of the horizon, breaking the reflection into flecks.
const waves: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const maxRows = 32, lift = new Float32Array(w * (maxRows + 1))
  const speed = new Float32Array(lift.length)
  let level = 0
  return { ...o, shines: true, glare: 0.78, step(dt, t, p) {
    const a = hand(p, dt, 10), { view } = p
    // A tempo step also lifts the crests. Smooth in real time so quiet
    // waves settle promptly. Leave the last height intact during a stop.
    if (p.pace) {
      const step = clamp(Math.log(p.pace) / Math.log(1.8), -1.4, 2.5)
      level += (step - level) * ease(11, dt / p.pace)
    }
    const amplitude = 1 + level * 0.56, lightLevel = 1 + level * 0.38
    const rows = clamp(Math.round(view.h / 3), 9, maxRows)
    const span = clamp(view.w, 32, 112)
    const reach = Math.max(4, Math.min(span * 0.19, view.h * 0.3))
    const depth = Math.min(60, view.h)
    // Update all velocities before moving any ridge, keeping both directions symmetric.
    for (let k = 0; k <= rows; k++) {
      const c = clamp(span * (0.12 + 0.13 * k / rows), 5, 24)
      for (let x = 0, j = k * w; x < w; x++, j++) {
        const curve = (x ? lift[j - 1] : 0) + (x + 1 < w ? lift[j + 1] : 0) - 2 * lift[j]
        speed[j] += dt * c * c * curve
      }
    }
    const drag = Math.exp(-dt * 3.3)
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)
    for (let x = 0; x < w; x++) {
      const u = x / span * TAU
      const near = a.here * Math.exp(-(((x - a.x) / reach) ** 2))
      let last = -h
      for (let k = 0; k <= rows; k++) {
        const z = k / rows, j = k * w + x
        const phase = u + z * 6 - t * 0.29
        const tide = 0.12 * Math.sin(phase) + 0.045 * Math.sin(2 * u - z * 5 + t * 0.22)
        const y0 = view.y + view.h * (0.14 + z * z * 0.95 + tide * amplitude * (0.6 + z))
        const dy = (y0 - a.y) / view.h
        const open = near * Math.exp(-dy * dy * 12)
        const target = depth * open * (dy * 1.36 - 0.095)
        speed[j] = drag * (speed[j] + dt * (target - lift[j]) * 16)
        lift[j] += speed[j] * dt
        const crest = y0 + lift[j]
        const fold = 1 / (1 + (crest - last) ** 2)
        last = crest
        const gleam = (0.5 + 0.5 * Math.sin(phase * 3 + t * 1.24 + z * 16)) ** 6
        const foam = clamp(Math.abs(speed[j]) / 14) * hash(x, k, 85) ** 3
        const strength = (0.38 + fold * 0.36 + gleam * 0.34 + open * 0.28 + foam * 0.5) * Math.min(1, z * 6)
        const hue = 0.12 * Math.sin(phase + z * 4) + z * 0.09 - open * 0.08
        for (let y = Math.max(0, Math.ceil(crest - 4)); y <= Math.min(h - 1, crest + 4); y++) {
          const i = y * w + x, d = (y - crest) ** 2
          const light = strength * lightLevel / (1 + 1.2 * d)
          o.hue[i] += (hue - o.hue[i]) * light / (light + o.v[i] + 0.0001)
          o.v[i] = Math.max(o.v[i], clamp(light))
          o.lit[i] = Math.max(o.lit[i], clamp(light * (0.29 + 0.37 * gleam + 0.28 * fold + foam * 0.62)))
        }
      }
    }
  } }
}

// Specks of light trace the air. Cool currents cross the page in loose
// ribbons. In hot air, sparks fan out, cool and fall back through the plume.
const current = (warm: boolean): Maker => (w, h) => {
  const o = blank(w * h), hand = follow(), scale = scaleOf(Math.min(w, h))
  const gentle = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  const count = clamp(Math.round(w * h / (warm ? 90 : 64)), 22, 720)
  const motes = Array.from({ length: count }, (_, i) => ({
    x: hash(i, 4, 7) * w, y: hash(i, 1, 2) * h,
    depth: hash(i, 3, 1), age: hash(i, 9, 6), phase: TAU * hash(i, 6, 3),
  }))
  let last = 0, next = 0, heat = 0
  function stir(x: number, y: number) {
    const m = motes[next++ % Math.ceil(count / 3)]
    m.age = 0.2
    // Sparks meet at a single point before their velocities fan them out.
    m.x = warm ? x : x + Math.cos(m.phase) * scale * 1.8
    m.y = warm ? y : y + Math.sin(m.phase) * scale * 1.8
  }
  return { ...o, step(dt, t, p) {
    const G = p.grow ?? 1, a = hand(p, dt, 7), speed = gentle ? 0.16 : warm ? 0.55 : 0.48
    const step = (t - last) * speed, elapsed = Math.abs(step), clock = t * speed
    last = t
    // A moving hand stirs both fields. Held still in hot air it feeds a plume.
    // Include the final sample even on a short flick or lift.
    const first = warm && p.path.length ? (p.path.length - 2) % 8 : 0
    for (let k = first; k < p.path.length; k += 8) stir(p.path[k], p.path[k + 1])
    if (warm && p.on) {
      heat += elapsed * 21
      while (heat >= 1) { stir(p.x, p.y); heat-- }
    } else heat = 0
    const fade = Math.exp(-elapsed * (warm ? 5.2 : 2.5))
    for (let i = 0; i < o.v.length; i++) {
      o.v[i] *= fade
      o.lit[i] *= fade * fade
      if (warm) o.hue[i] += (-0.045 - o.hue[i]) * (1 - fade)
    }
    const radius = 12 * scale
    for (const m of motes) {
      m.age += elapsed / (warm ? 1.5 + 2.4 * m.depth : 3.2 + 3 * m.depth)
      if (m.age > 1 || m.x < -1 || m.x > w || m.y < -1 || m.y > h) {
        m.age = 0
        m.x = Math.random() * w
        m.y = Math.random() * h
        if (warm) m.y = h - 1 - Math.random() ** 1.6 * h
        else m.x = Math.random() ** 3 * w
      }
      const x = m.x / scale, y = m.y / scale
      const dx = (m.x - a.x) / radius, dy = (m.y - a.y) / radius
      const near = a.here * Math.exp(-(dx * dx + dy * dy))
      const drift = 0.65 + m.depth * 0.65
      let vx, vy
      if (warm) {
        const scatter = Math.sin(m.phase) * (1 - m.age)
        vx = 14 * scatter + 5 * Math.sin(m.phase + clock * 2.2 + y * 0.09)
        vy = (34 * m.age - 26) * drift
        vx += near * (1.6 * clamp(p.x - a.x, -14, 14) + 10 * scatter)
        vy -= near * 9
      } else {
        const bend = x * 0.086 - clock * 0.92 + 1.7 * Math.sin(y * 0.09 + clock * 0.4)
        vx = 22 * drift + 8 * Math.sin(y * 0.13 - clock)
        vy = -3 + 8 * Math.cos(bend) + 4 * Math.sin(y * 0.21 + clock * 0.8)
        // Part the stream around the hand and carry an eddy along with it.
        vx += near * (38 * dx - 60 * dy + 3 * clamp(p.x - a.x, -14, 14))
        vy += near * (38 * dy + 60 * dx + 3 * clamp(p.y - a.y, -14, 14))
      }
      const mx = vx * scale * step, my = vy * scale * step
      const heatLeft = warm ? (1 - m.age ** 2) * (1.2 + 0.55 * Math.sin(m.phase + clock * (6 + m.depth * 7))) : 1
      const light = clamp(Math.min(m.age, 1 - m.age) * 9) * (0.35 + 0.6 * m.depth + 0.55 * near) * heatLeft
      const steps = Math.max(1, Math.ceil(Math.hypot(mx, my) / 0.65))
      for (let k = 1; k <= steps; k++) {
        const px = m.x + mx * k / steps, py = m.y + my * k / steps
        for (let r = Math.floor(py - G + 1); r <= py + G; r++) for (let c = Math.floor(px - G + 1); c <= px + G; c++) {
          if (r < 0 || c < 0 || r >= h || c >= w) continue
          const i = r * w + c
          const amount = clamp(light * Math.max(0, 1 - Math.abs(px - c) / G) * Math.max(0, 1 - Math.abs(py - r) / G) * 1.35)
          if (amount <= o.v[i]) continue
          o.v[i] = amount
          o.lit[i] = warm ? amount ** 2 : amount * 0.58
          o.hue[i] = warm ? 0.085 * amount - 0.04 : (m.depth - 0.5) * 0.07
        }
      }
      m.x += mx; m.y += my
      if (warm && light > 0.86) {
        const flare = clamp((light - 0.86) * 2.5)
        glint(o, w, h, m.x, m.y, flare, flare * m.depth * 1.1, 0.046, G)
      }
    }
    if (warm && p.on) glint(o, w, h, p.x, p.y, 1, 0.25, 0.046, G)
  } }
}

// Thin veils rising at different speeds. Each part billows in its own
// time. Passing through parts the mist, which closes softly behind you.
const breath: Maker = (w, h) => {
  const o = blank(w * h), hand = follow(), trail = new Float32Array(w * h)
  return { ...o, shines: true, glare: 0.8, step(dt, t, p) {
    const a = hand(p, dt, 12), span = clamp(p.view.h * 0.45, 12, 36)
    const fade = Math.exp(-dt * 2.1), radius = span * 0.38
    for (let k = 0; k < p.path.length; k += 4) {
      const px = p.path[k], py = p.path[k + 1]
      for (let y = Math.max(0, Math.ceil(py - radius)); y <= Math.min(h - 1, py + radius); y++) for (let x = Math.max(0, Math.ceil(px - radius)); x <= Math.min(w - 1, px + radius); x++) {
        const i = y * w + x
        trail[i] = Math.max(trail[i], 1 - ((x - px) ** 2 + (y - py) ** 2) / (radius * radius))
      }
    }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x / span, v = y / span + t * 0.17
      const air = noise(u + 13, v, t * 0.23)
      const fold = noise(u * 1.7 + air, v * 1.4, t * 0.33)
      const near = a.here * Math.exp(-((x - a.x) ** 2 + (y - a.y) ** 2) / (radius * radius))
      const lift = trail[i] = Math.max(near, trail[i] * fade)
      const cycle = Math.sin(t * 1.52 + air * 4 + u * 0.6)
      const phase = v * 4.8 + air * 6 + fold * 3 + cycle * 0.7 - lift * 2.8
      const d = Math.cos(phase)
      const rim = 1 / (1 + (1 - d) * 24)
      const silk = 1 / (1 + (1 - Math.cos(phase + 0.85 + 0.4 * cycle)) * 3)
      const light = 0.54 + 0.23 * cycle + 0.36 * fold
      o.v[i] = clamp(light * (0.76 * rim + 0.68 * silk) + lift * 0.56)
      o.lit[i] = clamp(light * (0.74 * rim + 0.23 * silk) + 0.56 * lift)
      o.hue[i] = 0.24 * (fold - 0.5) + 0.09 * cycle - 0.13 * lift
    }
  } }
}

const growth: Maker = (w, h) => {
  const o = blank(w * h), { v, hue, lit } = o
  // A woody tip grows in cells. Each leaf arrives as a single chip on a
  // reached node, on a clock local to that shoot so prolific sprays overlap.
  type Step = { x: number; y: number; tone: number; weight: number; rim: number; at: number; rank: number; glint: boolean }
  const steps: Step[] = []
  function extend(x: number, y: number, at: number, tone: number, weight: number, rim = 0, glint = false) {
    if (x >= 0 && x < w && y >= 0 && y < h) steps.push({ x, y, at, tone, weight, rim, glint, rank: steps.length + 1 })
  }
  const heat = new Float32Array(w * h)
  let n = 0
  const random = () => hash(n++, 32, 17)
  const masks = [
    ['.##', '###', '.#.'],
    ['.##.', '####', '###.'],
    ['..##.', '.####', '#####', '.###.'],
    ['..###.', '.#####', '######', '#####.', '.##...'],
  ]
  function leaf(x: number, y: number, side: number, at: number, size: number, tone: number) {
    const mask = masks[size], tilt = random() - .45
    const catches = random() < .19
    // Keep one timestamp for the stem attachment and every tile in the mask.
    if (mask[mask.length - 1][0] !== '#') extend(x + side, y, at, clamp(tone), .86)
    for (let r = 0; r < mask.length; r++) for (let c = 0; c < mask[r].length; c++) {
      if (mask[r][c] !== '#') continue
      const rim = (r === 0 || c === mask[r].length - 1) ? 1 : .26
      const shade = clamp(tone + .22 * rim - r * .064 + random() * .09)
      extend(x + (c + 1) * side, y + r - mask.length + 1 + Math.round(c * tilt), at,
        shade, .84 + .15 * random(), rim * (catches ? 1 : .44), catches && r === 0)
    }
  }
  function shoot(root: number, base: number, height: number, drift: number, delay: number, span: number, layer: number, fork: boolean) {
    let next = Math.floor(height * (.08 + random() * .32)), side = random() < .5 ? -1 : 1
    const phase = random() * TAU, bare = random() * 8
    const forkAt = Math.floor(height * (.16 + random() * .35))
    const tone = layer * .22 + random() * .48
    const twig = !layer && random() < .55 && height < h * .5
    let tip = Math.round(root), at = delay, nextBud = delay
    const tick = span / Math.max(1, height)
    const beat = .092 + .038 * hash(Math.round(root), base, height)
    for (let j = 0; j < height; j++) {
      const u = j / height, y = base - j
      const target = root + drift * u + Math.sin(phase + u * 5) * u * 2 + (noise(j / 6, root) - .5) * 2
      const x = clamp(Math.round(target), 0, w - 1)
      const bark = -.3 - random() * .6, weight = .58 + .35 * random()
      // A steep side branch may need extra horizontal cells between rows.
      if (j) {
        while (Math.abs(x - tip) > 1) {
          tip += Math.sign(x - tip)
          at += tick * .45
          extend(tip, y + 1, at, bark, weight)
        }
        at += tick
      }
      tip = x
      extend(x, y, at, bark, weight)
      if (fork && j === forkAt) shoot(x, y, Math.floor(height * (.16 + .26 * random())), side * (4 + random() * 11), at + .12, span * .48, 0, false)
      if (twig || j < next || j > height - bare) continue
      const size = Math.floor(clamp(random() * 2.8 + layer * .76 - (u > .91 ? 1 : 0), 0, 3))
      // Variable lag collects nearby nodes into little runs. The leader
      // never waits for a leaf. Keep lower nodes first, including pairs.
      const lag = .125 + .15 * hash(x, Math.floor(j / 13), height)
      nextBud = Math.max(at + lag, nextBud)
      leaf(x, y, side, nextBud, size, tone + .28 * random())
      nextBud += beat
      if (random() < .49) {
        leaf(x, y, -side, nextBud, Math.max(0, size - 1), tone + .23 * random())
        nextBud += beat
      } else if (hash(x, y, 61) < .53) {
        // Independent sampling keeps the original silhouette and branch paths.
        const save = n
        leaf(x, y, -side, nextBud, Math.min(2, size), tone + .24)
        n = save
        nextBud += beat
      }
      next = j + 3 + Math.floor(random() * 6)
      side *= -1
    }
  }
  // Low crossing twigs, a handful of tall leaders, then shorter sunlit sprays.
  for (let i = 0; i < w / 4; i++) {
    const f = .05 + random() * .23
    shoot(random() * w, h - 1, Math.floor(h * f), random() * 22 - 11, 1.3 + random() * 2.8, f * 7, 0, false)
  }
  const count = Math.max(2, Math.round(w / 19))
  // Narrow shoots carry movement up the exposed margins beside the paper.
  if (w > 30) {
    shoot(3, h - 1, Math.floor(h * .69), 1, .91, 4.9, 1, false)
    shoot(w - 5, h - 1, Math.floor(h * .53), -1, 1.72, 4.1, 1, false)
  }
  for (let i = 0; i < count; i++) {
    const f = [.84, .77, .95, .68, .86][i % 5] + random() * .05
    const root = w * (i + .35 + random() * .3) / count
    const drift = (random() - .5) * 13
    const delay = (i === Math.floor(count / 2) ? .38 : .83 + .12 * (i % 4)) + random() * .24
    shoot(root, h - 1, Math.floor(h * f), drift, delay, 5.55 * f + random() * .48, 1, true)
    if (i % 3 === 2) shoot(root, h - 1, Math.floor(h * (f - .11)), drift - 9, delay + .42, 4.45 * f, 0, false)
  }
  for (let i = 0; i < w / 13; i++) {
    const f = .09 + random() * .46
    shoot(random() * w, h - 1, Math.floor(h * f), random() * 18 - 9, (i === 0 ? 0 : .75 + (i % 7) * .32) + random() * .08, f * 8, 2, true)
  }
  function brush(x: number, y: number) {
    for (let r = Math.max(0, Math.floor(y - 10)); r <= Math.min(h - 1, y + 10); r++) {
      for (let c = Math.max(0, Math.floor(x - 10)); c <= Math.min(w - 1, x + 10); c++) {
        const i = r * w + c
        heat[i] = Math.max(heat[i], 1 - ((c - x) ** 2 + (r - y) ** 2) / 100)
      }
    }
  }
  // Append only new geometry, keeping the original depth order at crossings.
  steps.sort((a, b) => a.at - b.at)
  const end = steps.at(-1)?.at ?? 0
  const duration = Math.min(7.6, end)
  if (end > duration) for (const step of steps) step.at *= duration / end
  const rank = new Uint32Array(w * h), grown = blank(w * h)
  const glints = new Float32Array(w * h)
  grown.v.fill(-1)
  glints.fill(-1)
  let cursor = 0
  return { ...o, duration, step(dt, t, p) {
    const time = p.reduced ? duration : t
    if (cursor && steps[cursor - 1].at > time) {
      cursor = 0
      rank.fill(0)
      grown.v.fill(-1)
      glints.fill(-1)
    }
    while (cursor < steps.length && steps[cursor].at <= time) {
      const cell = steps[cursor++], i = cell.y * w + cell.x
      if (rank[i] > cell.rank) continue
      rank[i] = cell.rank
      grown.v[i] = cell.weight
      grown.hue[i] = cell.tone
      grown.lit[i] = cell.rim
      glints[i] = cell.glint ? cell.at : -1
    }
    v.set(grown.v)
    hue.set(grown.hue)
    const decay = Math.exp(-dt * 3.6)
    if (p.on && !p.reduced) for (let k = 0; k < p.path.length; k += 6) brush(p.path[k], p.path[k + 1])
    for (let i = 0; i < heat.length; i++) {
      const rim = grown.lit[i]
      lit[i] = rim * Math.max(heat[i] * 2.55, rim === 1 ? .85 : 0)
      if (!p.reduced && glints[i] >= 0 && time - glints[i] < .18) {
        lit[i] += .7 * clamp(1 - (time - glints[i]) / .18)
      }
      heat[i] *= decay
    }
    if (!p.on) return
    const left = Math.round(p.x), top = Math.round(p.y)
    for (let y = -1; y <= 8; y++) for (let x = -1; x <= 6; x++) {
      if (left + x < 0 || left + x >= w || top + y < 0 || top + y >= h) continue
      const edge = cursorEdge(x / 7, y / 7), i = (top + y) * w + left + x
      if (edge < .04) { v[i] = 1; hue[i] = -2; lit[i] = 0 }
      else if (edge < .16) v[i] = -1
    }
  } }
}

// Roots stay put. A passing hand combs the blades apart and the last few
// cells catch sunlight, with a slower response on the fringe of the stroke.
const grass: Maker = (w, h) => {
  const o = blank(w * h), { v, hue, lit } = o
  // Integrate blade coverage on the grid, before drawing the sharp cursor.
  const previous = blank(w * h)
  let ready = false
  type Blade = {
    x: number; y: number; seed: number; length: number; lean: number; shade: number
    bend: number; heat: number; glow: number
  }
  const blades: Blade[] = []
  for (let y = 0; y < h + 6; y += 2) for (let x = 0; x < w; x += 2) {
    const a = x + (y % 4 ? 1 : 0) + hash(x, y, 3) * 1.45 - .72
    const b = y + Math.floor(hash(x, y, 5) * 2)
    const tuft = noise(a / 12, b / 10)
    // Adjacent tufts comb in the same direction. Keep the paired tips distinct.
    const lay = .93 + 1.3 * (noise(a / 16, b / 12) - .5)
    for (let k = 0; k < 2; k++) {
      const seed = hash(x, y, 8 + k)
      if (k && seed < .18) continue
      blades.push({ x: a + k, y: b, seed, length: Math.floor(2 + tuft * 1.15 + seed * 1.9),
        lean: lay + (k ? 1 : -1) * (.45 + .5 * hash(x, y, 14 + k)),
        shade: .16 + tuft * .53 + seed * .38,
        bend: 0, heat: 0, glow: 0 })
    }
  }
  return { ...o, step(dt, t, p) {
    v.fill(0); lit.fill(0); hue.fill(0)
    const calm = !dt || p.gentle
    for (const blade of blades) {
      const { x, y, length, lean, seed, shade } = blade
      const mid = y - length * .65
      let dx = x - p.x
      const dy = mid - p.y
      let d2 = p.on ? dx * dx + dy * dy : Infinity
      if (!calm && p.on) for (let i = 0; i < p.path.length; i += 6) {
        const a = x - p.path[i], b = mid - p.path[i + 1], d = a * a + b * b
        if (d < d2) { d2 = d; dx = a }
      }
      const touch = clamp(1 - Math.sqrt(d2) / 17)
      const bend = (dx < 0 ? -1 : 1) * clamp(touch * 1.6) * touch
      blade.bend += (bend - blade.bend) * (calm ? 1 : ease(touch ? 31 : 6, dt))
      blade.heat = calm ? touch : Math.max(touch, blade.heat * Math.exp(-dt * (2 + seed)))
      blade.glow += (blade.heat - blade.glow) * (calm ? 1 : ease(5 + 40 * touch * touch, dt))
      const wind = calm ? 0 : .28 * Math.sin(t * .54 - x * .075 + y * .05 + seed * .3)
      const sweep = lean + wind + (length + 2.15) * .94 * blade.bend
      const rise = length * (1 - .36 * Math.abs(blade.bend))
      const steps = Math.max(length, Math.ceil(Math.abs(lean) * 1.6), Math.ceil(Math.abs(blade.bend) * 9))
      for (let j = 0; j <= steps; j++) {
        const u = j / steps
        const c = Math.round(x + sweep * u * u), r = y - Math.round(rise * u)
        if (c < 0 || c >= w || r < 0 || r >= h) continue
        const at = r * w + c
        // Darker roots become visible as the hand combs the tips out of the way.
        const sun = clamp(blade.glow * (1.55 + 1.62 * seed) * u * u)
        const base = shade * (.26 + .72 * u) * (1 - .65 * Math.abs(blade.bend) * (1 - u))
        const value = base + .48 * sun
        if (value < v[at]) continue
        v[at] = value
        hue[at] = sun
        lit[at] = sun * u * u * (.5 + .5 * (calm ? 0 : Math.sin(3.4 * t + seed * 26)))
      }
    }
    // A slow crossing used to switch the winning blade in a single frame.
    // Give wind a longer transition than the much faster parting under a hand.
    if (ready && !calm) {
      const breeze = ease(5, dt), brush = ease(21, dt)
      for (let i = 0; i < v.length; i++) {
        const k = hue[i] || previous.hue[i] > .015 ? brush : breeze
        v[i] = previous.v[i] + k * (v[i] - previous.v[i])
        hue[i] = previous.hue[i] + brush * (hue[i] - previous.hue[i])
        lit[i] = previous.lit[i] + brush * (lit[i] - previous.lit[i])
      }
    }
    previous.v.set(v); previous.hue.set(hue); previous.lit.set(lit)
    ready = true
    if (!p.on) return
    const left = Math.round(p.x), top = Math.round(p.y)
    for (let y = -1; y <= 9; y++) for (let x = -1; x <= 7; x++) {
      if (left + x < 0 || left + x >= w || top + y < 0 || top + y >= h) continue
      const edge = cursorEdge(x / 8, y / 8), i = (top + y) * w + left + x
      if (edge < .045) { v[i] = 1; hue[i] = -1 }
      else if (edge < .16) v[i] = -1
    }
  } }
}

// Signed distance in arrow heights, measured from the tip.
export function cursorEdge(r: number, v: number) {
  const head = Math.max(-r, (r - v * 1.12) * 0.67, v - Math.max(0.8 - r * 0.91, 0.56))
  const stem = Math.max(Math.abs(r - v * 0.44 - 0.02) - 0.093, v + r * 0.44 - 1.17, 0.3 - v)
  return Math.min(head, stem)
}

// Curved silvered glass. A reversed, enlarged pointer swims below the
// surface. The glass bends its edges and scatters the light above it.
const glass = (reflect: boolean): Maker => (w, h) => {
  const o = blank(w * h), hand = follow()
  const frost = Float32Array.from(o.v, (_, i) => hash(i % w, Math.floor(i / w), 51) - 0.5)
  const ripple = Float32Array.from(o.v, (_, i) => noise(i % w * 0.08, Math.floor(i / w) * 0.18) - 0.5)
  return { ...o, shines: true, glare: 0.92, step(dt, t, p) {
    const a = hand(p, dt, 9), { view } = p
    const size = clamp(Math.min(view.w, view.h) * 0.43, 7, 38) * (p.grow ?? 1)
    // Keep the folds broad. Only the image of the hand shrinks to fit
    // the opposite margin, even when the writer moves the paper.
    const sheet = p.cover
    let left = view.x, right = view.x + view.w, top = view.y, bottom = view.y + view.h
    let across = (a.x + 0.5 - left) / view.w
    if (sheet) {
      if (a.y < sheet.y) bottom = sheet.y
      else if (a.y > sheet.y + sheet.h) top = sheet.y + sheet.h
      else {
        const before = sheet.x - left, after = right - sheet.x - sheet.w
        const fromLeft = a.x < sheet.x + sheet.w / 2
        across = fromLeft ? (a.x - left) / Math.max(1, before) : 1 - (right - a.x) / Math.max(1, after)
        const toRight = Math.min(before, after) < 5 ? after > before : fromLeft
        if (toRight) left = sheet.x + sheet.w
        else right = sheet.x
      }
    }
    const scale = Math.max(2, Math.min(size * (0.53 + 0.075 * Math.sin(a.y / size * 2)), (right - left) * 0.98, (bottom - top) * 0.78))
    const pad = scale * 0.43
    const mx = right - pad - clamp(across) * (right - left - 2 * pad) - 0.5
    const my = clamp(a.y, top + scale * 0.56, bottom - scale * 0.56)
    for (let y = 0, i = 0; y < h; y++) {
      const seam = Math.sin(y * 0.12 + t * 0.4) + Math.sin(y * 0.24 - t * 0.22) * 0.35
      for (let x = 0; x < w; x++, i++) {
        const ice = ripple[i] + frost[i] * 0.28
        const u = (x + 0.44 * y) / size + ice * 0.13 + seam * 0.06
        const dx = (x - a.x) / size, dy = (y - a.y) / size
        const mist = a.here / (1 + (dx * dx + dy * dy) * 7)
        const facet = Math.sin(u * 5 + t * 0.19 + mist * 3)
        const silver = 0.5 + 0.5 * Math.cos(4 * u + facet * 1.45 - t * 0.27)
        // Keep the notch and the slanted heel legible through the glass.
        const v = (y - my) / scale + 0.5 + ice * 0.036
        const r = (mx - x) / scale + 0.31 + seam * 0.033 + ice * 0.048
        const edge = reflect ? cursorEdge(r, v) * scale : Infinity
        const reflection = a.here * clamp(0.5 - edge * 0.88)
        const rim = a.here / (1 + (edge * 1.45) ** 2)
        const shine = silver ** 7 * (0.46 + ice * 0.2)
        // A narrow shadow separates the silver edge from passing highlights.
        const shadow = a.here * clamp(1 - Math.max(0, edge) / 3)
        o.v[i] = clamp((0.08 + silver * 0.27 + shine + mist * 0.6) * (1 - shadow) + reflection * (0.52 + 0.24 * silver) + rim)
        o.lit[i] = clamp((shine + mist * (0.54 + frost[i] * 0.46)) * (1 - shadow) + rim * 1.15)
        o.hue[i] = 0.053 * facet * (1 - 0.55 * reflection) - 0.075 * rim
      }
    }
  } }
}

const mirror = glass(true), originality = glass(false)

// Fold the two margins together. A hand in either one can steer both.
function foldedAxis(p: Pointer) {
  const { x, y, w, h } = p.view
  const mid = x + w / 2 - 0.5
  const restingX = w * 0.36
  const restingY = y + h * (w < h ? 0.7 : 0.5)
  return {
    mid, x: restingX,
    y: restingY,
    size: clamp(Math.min(w * 0.17, h * 0.28), 5, 36) * (p.grow ?? 1),
  }
}

// A stroke changes how time flows through the color bands. Carry the
// disturbance along the folds so even a still finger keeps splitting them.
const trippy: Maker = (w, h) => {
  const o = blank(w * h)
  let ink = new Float32Array(w * h), next = new Float32Array(w * h)
  return { ...o, oil: 1, step(dt, t, p) {
    const scale = clamp(Math.min(p.view.w, p.view.h) * 0.13, 6, 17)
    const radius = scale * 1.14
    const press = (x: number, y: number) => {
      for (let yy = Math.max(0, Math.ceil(y - radius)); yy <= Math.min(h - 1, y + radius); yy++) {
        for (let xx = Math.max(0, Math.ceil(x - radius)); xx <= Math.min(w - 1, x + radius); xx++) {
          const weight = clamp(1 - ((xx - x) ** 2 + (yy - y) ** 2) / (radius * radius))
          const i = yy * w + xx
          ink[i] = Math.max(ink[i], weight * weight)
        }
      }
    }
    for (let k = 0; k < p.path.length; k += 6) press(p.path[k], p.path[k + 1])
    if (p.on) press(p.x, p.y)
    const drift = p.reduced ? 0 : (p.reverse ? -dt : dt) * scale * 1.85
    const decay = Math.exp(-dt * 0.85)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x / scale, v = y / scale
      const a = Math.sin(v * 1.5 - t * 0.63 + Math.cos(u + t * 0.38))
      const b = Math.cos(u * 1.3 + t * 0.49 + Math.sin(v - t * 0.42))
      // Sample upstream, interpolating between cells at slow speeds.
      const sx = clamp(x - drift * b, 0, w - 1), sy = clamp(y + drift * a, 0, h - 1)
      const ix = Math.floor(sx), iy = Math.floor(sy), j = iy * w + ix
      const right = ix < w - 1 ? 1 : 0, down = iy < h - 1 ? w : 0
      const top = ink[j] + (sx - ix) * (ink[j + right] - ink[j])
      const bottom = ink[j + down] + (sx - ix) * (ink[j + down + right] - ink[j + down])
      next[i] = (top + (sy - iy) * (bottom - top)) * decay
      const wake = Math.sqrt(next[i])
      const slip = wake * (1.55 + 0.84 * Math.sin(t * 2.7 + a - b))
      const lobe = Math.sin(u + a + slip + t * 0.34) + Math.cos(v + b - slip - t * 0.52)
      const fold = Math.sin(lobe * 2.2 - t * 0.7 + b) + Math.cos(a + lobe + slip + t * 0.41)
      const phase = fold * 3.2 + lobe * 1.6 + t * 0.88 + wake * 4
      const wave = 0.5 + 0.5 * Math.sin(phase)
      const lip = 1 / (1 + 24 * (1 - wave))
      o.v[i] = clamp(0.08 + wave * 0.82 + lip * 0.1 + wake * 0.08)
      o.lit[i] = lip * (0.55 + 0.36 * wake) + wave * 0.08
      o.hue[i] = 0.19 * fold + 0.12 * lobe + 0.08 * wave + wake * 0.41
    }
    ;[ink, next] = [next, ink]
  } }
}

// Broken columns of green light. A sweep sends a countercurrent up from
// each crossing. Stay in one place and the falling stream opens around it.
const matrix: Maker = (w, h) => {
  const o = blank(w * h)
  const columns = Array.from({ length: Math.ceil(w / 2) }, (_, k) => ({
    x: k * 2, speed: 7 + 11 * hash(k, 3, 5), period: 31 + 47 * hash(k, 8, 2),
    phase: hash(k, 7, 4), origin: 0, age: Infinity, glow: 0,
  }))
  return { ...o, step(dt, t, p) {
    o.v.fill(0)
    for (const c of columns) {
      let nearest = Infinity, touch = 0
      const cross = (x: number, y: number) => {
        const distance = Math.abs(x - c.x)
        if (distance < nearest) { nearest = distance; touch = y }
      }
      for (let i = 0; i < p.path.length; i += 4) cross(p.path[i], p.path[i + 1])
      if (p.on) cross(p.x, p.y)
      const contact = clamp(1 - nearest / 8)
      if (contact && c.age > 0.35 && (c.glow < 0.3 * contact || Math.abs(c.origin - touch) > 6)) {
        c.age = 0; c.origin = touch
      }
      c.glow += (contact - c.glow) * ease(contact > c.glow ? 14 : 3, dt)
      c.age += dt
      const head = t * c.speed + c.phase * c.period
      const up = c.origin - (p.reverse ? -1 : 1) * c.age * (18 + c.speed)
      for (let y = 0; y < h; y++) {
        const lag = (head - y) / c.period
        const trail = (lag - Math.floor(lag)) * c.period
        const fall = Math.exp(-trail / (c.period * 0.25)) * clamp((c.period - trail) * 0.5)
        const rise = p.reduced ? 0 : clamp(1 - c.age / 2.4) * Math.exp(-Math.abs(y - up) / 6)
        const near = c.glow / (1 + ((y - c.origin) / 5) ** 2)
        const light = clamp(fall * (1 - c.glow) + rise + near)
        // Each passing tip leaves a different broken trail.
        const ink = hash(c.x, y, Math.floor(lag)) > 0.32 ? 1 : 0.26
        const i = y * w + c.x
        o.v[i] = clamp(light * (1.2 * ink + 0.52 * light ** 3) + 0.08 * ink)
        o.lit[i] = clamp(light ** 4 + rise * 0.4)
        o.hue[i] = 0.018 * c.phase + 0.09 * (near + rise)
      }
    }
  } }
}

// Rising wax. Each pool contributes a soft field, so neighboring drops
// share a neck before parting. The hand warms one spot without building up a trail.
const lavaLamp: Maker = (w, h) => {
  const o = blank(w * h), hand = follow(), column = new Float32Array(w)
  return { ...o, step(dt, t, p) {
    const a = hand(p, dt, 5.5), view = p.view
    const size = Math.min(view.w, view.h)
    if (!size) return
    o.v.fill(0)
    function pool(cx: number, cy: number, rx: number, ry: number, amount: number) {
      const left = Math.max(0, Math.floor(cx - 3 * rx)), right = Math.min(w, Math.ceil(cx + 3 * rx))
      for (let x = left; x < right; x++) column[x] = Math.exp(-(((x - cx) / rx) ** 2))
      for (let y = Math.max(0, Math.floor(cy - 3 * ry)); y < Math.min(h, cy + 3 * ry); y++) {
        const weight = amount * Math.exp(-(((y - cy) / ry) ** 2))
        for (let x = left, i = y * w + left; x < right; x++, i++) o.v[i] += column[x] * weight
      }
    }
    const count = Math.ceil(8 * Math.max(view.w, view.h) / size)
    for (let i = 0; i < count; i++) {
      const r = size * (0.105 + 0.044 * Math.cos(i * 2.41))
      const drift = t * 0.24 + i * 8.1
      const cx = view.x + view.w * ((i + 0.5) / count) + r * 0.77 * Math.sin(drift)
      const travel = view.h + 6 * r
      const cy = view.y + view.h + 3 * r - (travel * (i * 0.618 + 0.41) + t * size * (0.058 + 0.016 * Math.sin(i))) % travel
      const stretch = Math.sin(drift * 1.3)
      pool(cx, cy, r * (1 + 0.14 * stretch), r * (1.2 - 0.18 * stretch), 1)
      // A cooler bead draws out the bottom of the drop, then rejoins it.
      pool(cx + 0.35 * r * Math.cos(drift), cy + r * (1.34 + 0.92 * stretch), r * 0.52, r * 0.68, 0.58 * clamp((cy - view.y) / r + 3))
    }
    if (a.here > 0.001) pool(a.x, a.y, size * 0.122, size * 0.149, 0.77 * a.here)
    for (let i = 0; i < o.v.length; i++) {
      const wax = o.v[i]
      const body = clamp((wax - 0.14) / 0.38)
      const heat = clamp((wax - 0.46) / 0.54)
      o.v[i] = 0.055 + 0.79 * body * body * (3 - 2 * body) + 0.155 * heat
      o.lit[i] = 0.045 * heat
      o.hue[i] = heat * 0.99
    }
  } }
}

// Day • the same little house under a moving sun.
const day: Maker = (w, h) => {
  const field = blank(w * h),
    { v, lit, hue } = field
  const grain = Float32Array.from(v, (_, i) => hash(i % w, Math.floor(i / w), 73))
  const smooth = (x: number) => {
    x = clamp(x)
    return x * x * (3 - 2 * x)
  }
  const sq = (x: number) => x * x
  let phase = 0.22,
    offset = 0
  return {
    ...field,
    step(dt, t, p) {
      const { y: Y, h: H } = p.view
      let { x: X, w: W } = p.view
      if (!W || !H) return
      const hand = clamp((p.x + 0.5 - X) / W)
      // Keep the full pointer range, even when a tall sheet would hide the
      // house. Frame the scene in the wider margin in that case.
      if (p.cover && p.cover.h > H * 0.65 && p.cover.y + p.cover.h > Y + H * 0.68) {
        const left = p.cover.x - X,
          right = X + W - p.cover.x - p.cover.w
        if (Math.max(left, right) > 0) {
          if (right > left) X = p.cover.x + p.cover.w
          W = Math.max(left, right)
        }
      }
      const quiet = p.reduced || p.gentle
      const free = 0.5 - 0.35 * Math.cos(t * 0.43 + 0.62)
      if (quiet) phase = 0.2
      else if (p.on) {
        phase = 0.1 + 0.8 * hand
        offset = phase - free
      } else {
        offset *= Math.exp(-dt * 2.2)
        phase = free + offset
      }
      const a = (phase - 0.1) / 0.8,
        high = Math.sin(a * Math.PI),
        tilt = Math.cos(a * Math.PI)
      const S = Math.min(W, H),
        horizon = Y + 0.365 * H
      const sx = X + phase * W,
        sy = Y + (0.275 - 0.148 * high) * H
      const r = Math.max(2.95, S * 0.078),
        cx = Math.round(X + (W - 1) * 0.5),
        cy = Y + 0.819 * H
      const unit = Math.max(0.79, Math.min(W / 56, H / 81))
      const dx = (tilt * 2.15 + ((cx - sx) / W) * 0.51) * S * 0.171,
        dy = H * (0.112 + 0.047 * high)
      for (let y = 0; y < h; y++)
        for (let x = 0; x < w; x++) {
          const i = y * w + x,
            g = grain[i],
            u = (x - X) / W
          const d = (y - horizon) / H,
            rr = (sq(x - sx) + sq(y - sy)) / (r * r)
          const glare = 1 / (1 + 0.33 * rr),
            haze = Math.exp(-Math.abs(d) * 18)
          let value,
            white = 0,
            color = 0.18 + 0.1 * g
          if (d <= 0) {
            const disk = smooth((1.15 - rr) * 3)
            const angle = Math.atan2(y - sy, x - sx)
            const ray = smooth((Math.cos(10 * angle) - 0.62) * 3) * smooth((rr - 1.55) * 2) * smooth((3.16 - rr) * 1.4)
            const sky = (0.035 + 0.108 * haze + 0.04 * g) * (1 - glare)
            value = sky + 0.155 * glare + disk * 0.79 + ray * 0.78
            white = 0.05 * disk
            color = disk > 0.05 ? 0.045 + 0.06 * (1 - rr) : ray > 0.02 || rr < 5 ? 0.061 : 0.53 + 0.031 * g
          } else {
            const ridge = 0.5 + 0.5 * Math.sin(u * 11 + d * 9 + Math.sin(u * 21 - d * 7))
            const pool = Math.exp(-sq((x - sx + tilt * d * W * 0.91) / (0.285 * W)))
            value = (0.09 + 0.11 * ridge + 0.11 * haze + 0.15 * pool + 0.085 * smooth((d - 0.2) * 7)) * (0.65 + 0.41 * g)
            color = 0.235 - 0.116 * pool + 0.037 * g - 0.05 * d
            const q = (x - cx) / unit,
              z = (cy - y) / unit
            // Sweep the gable profile across the ground away from the sun.
            const f = (y - cy) / dy
            if (f >= 0 && f < 1.16) {
              const cross = Math.abs((x - cx - f * dx) / unit)
              const edge = Math.min(6, 5.9 - (f - 0.6) * 12)
              const shade = smooth(edge + 0.7 - cross) * smooth((1.08 - f) * 9)
              value += (0.8 - 0.16 * f - value) * shade
              if (shade > 0.25) {
                color = 0.64 + 0.022 * f
                white = 0.42 * shade
              }
            }
            const roof = 12.8 - Math.abs(q) * 0.92
            if (z >= 0 && z <= roof && Math.abs(q) < 6.25) {
              const side = clamp((-q * tilt) / 4)
              value = 0.74 + 0.2 * side
              color = 0.085
              if (Math.abs(q) > 5.2 && z < 6.7) {
                value = 0.97
                color = 0.024
              }
              if (z > 6.45) {
                value = 0.91 + 0.07 * side
                color = 0.026
              }
              if (z > roof - 1.6) {
                value = 1
                color = 0.012
              }
              if (
                Math.abs(x - cx) <= Math.max(2, Math.round(2 * unit)) &&
                Math.abs(y - Math.round(cy - 4.2 * unit)) <= Math.max(2, Math.round(2 * unit))
              ) {
                value = x === cx || y === Math.round(cy - 4.2 * unit) ? 0.08 : 1
                color = 0.608
                white = 0.2
              }
            }
            if (q > 2.5 && q < 4.5 && z > roof && z < 12.3) {
              value = 0.98
              color = 0.013
            }
          }
          v[i] = clamp(value)
          lit[i] = clamp(white)
          hue[i] = color
        }
    },
  }
}

// Facet • six pairs of mirrors cut the same sliding planes.
const kaleidoscope: Maker = (w, h) => {
  const out = blank(w * h),
    { v, lit, hue } = out
  let tilt = 0,
    depth = 0,
    age = 0
  return {
    ...out,
    step(dt, t, p) {
      const { x: X, y: Y, w: W, h: H } = p.view
      // Fold the visible margins together behind the paper. Keep the hand
      // in viewport coordinates so a sweep still spans the whole instrument.
      const tall = p.cover && p.cover.h > H * 0.65
      const gapX = tall ? p.cover!.w : 0,
        gapY = p.cover && !tall && p.cover.h > H * 0.25 ? p.cover.h : 0
      const S = Math.min(W - gapX, H - gapY)
      if (S <= 0) return
      const still = p.reduced || p.gentle,
        on = p.on && !still
      age = still ? 0 : age + dt
      const ease = 1 - Math.exp(-dt * (on ? 8 : 2.2))
      tilt = still ? 0 : tilt + ((on ? (p.x - X) / W - 0.5 : 0) - tilt) * ease
      depth = still ? 0 : depth + ((on ? (p.y - Y) / H - 0.5 : 0) - depth) * ease
      const cut = 0.34 + 0.04 * Math.sin(age * 0.79) + 0.115 * depth
      const lean = 0.25 * Math.sin(age * 0.61) + tilt * 1.24
      const arc = Math.PI / 6
      for (let i = 0; i < v.length; i++) {
        const lx = (i % w) + 0.5 - X - W * 0.5,
          ly = Math.floor(i / w) + 0.5 - Y - H * 0.5
        const x = (lx - Math.sign(lx) * gapX * 0.5) / S,
          y = (ly - Math.sign(ly) * gapY * 0.5) / S
        const r = Math.hypot(x, y),
          a = Math.abs(((Math.atan2(y, x) + Math.PI * 3 + arc + 0.3 * lean) % (2 * arc)) - arc)
        const u = r * Math.cos(a),
          b = r * Math.sin(a)
        const d = u - cut + lean * b
        const e = Math.abs(d) - (0.092 - 0.58 * b)
        const shade = clamp(0.5 - e * S * 0.63) * clamp(b * S) * clamp((0.224 - Math.abs(d) - b) * S)
        const edge = Math.exp(-Math.abs(e) * S * 1.05)
        const shard =
          Math.exp(-Math.abs(Math.abs(u - 0.457 + 0.09 * depth) - 0.48 * b + 0.04 * lean) * S * 0.8) * clamp((0.105 - b) * S)
        const c =
          shade * (0.32 + 0.47 * clamp(0.45 + d * 6) + 0.16 * Math.cos(49 * b)) +
          0.43 * edge * clamp((0.16 - b) * S) +
          0.62 * shard
        v[i] = c > 0.042 ? clamp(c) : -1
        hue[i] = 0.445 + 0.37 * clamp(b * 8) + 0.15 * lean + (d > 0 ? 0.06 : 0)
        lit[i] = clamp(edge * 0.76 + shard * 0.39 + shade * 0.12)
      }
    },
  }
}

// A barely visible spiral winds up on contact. The two sides have their
// own centers and turn at different speeds. Circle a hand to add momentum.
const dizzy: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  let spin = 0, turn = 0, lastX = 0, lastY = 0, down = false, energy = 0
  return { ...o, oil: 1, step(dt, t, p) {
    const a = hand(p, dt, 6)
    const { mid, x: cx, y: cy, size } = foldedAxis(p)
    const active = p.on || p.path.length > 0
    energy += ((active ? 1 : 0) - energy) * ease(active ? 9 : 1.75, dt)
    if (!down && active) energy = Math.max(energy, 0.4)
    if (p.on && down && !p.reduced) {
      const torque = (lastX - a.x) * (p.y - lastY) - (lastY - a.y) * (p.x - lastX)
      spin = clamp(spin + torque * 4 / (size * size), -3, 3)
    }
    lastX = p.x; lastY = p.y; down = p.on
    spin *= p.reduced ? 0 : Math.exp(-dt * 1.35)
    if (p.alone && !p.reduced) turn += (p.reverse ? -dt : dt) * (0.16 + energy * 2.65 + spin)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const side = x < mid ? -1 : 1
      const dx = (x - mid - side * cx) / size, dy = (y - cy) / size + side * 0.22
      const r = Math.sqrt(dx * dx + dy * dy)
      const angle = Math.atan2(dy, dx)
      const phase = turn * (side < 0 ? 1 : -0.83)
      const px = (x - a.x) / size, py = (y - a.y) / size
      const pull = a.here / (1 + 4 * (px * px + py * py))
      const depth = 9.5 * Math.log1p(r) - 1.6 * pull
      const twist = angle + depth - phase + energy * Math.sin(phase - r * 2) * 0.48
      const ridge = 0.5 + 0.5 * Math.sin(2 * twist)
      const glint = 1 / (1 + 32 * (1 - ridge))
      const sheen = Math.cos(angle + depth * 0.6 + phase + t * 0.39)
      const strength = energy * clamp(r * 6)
      o.v[i] = clamp(0.04 + 0.25 * ridge + strength * (0.38 * ridge + 0.18 * glint + 0.09 * sheen))
      o.lit[i] = strength * glint * (0.72 + 0.23 * sheen)
      o.hue[i] = energy * (0.26 * Math.cos(twist) + 0.16 * sheen + 0.09 * glint + 0.18 * pull)
    }
  } }
}

// Double vision. One image follows the hand, the other overshoots it.
// Both are refracted by the same rolling surface as they come back together.
const drunk: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  let bx = 0, by = 0, vx = 0, vy = 0, down = false
  return { ...o, shines: true, step(dt, t, p) {
    const a = hand(p, dt, 17)
    const size = clamp(Math.min(p.view.w * 0.14, p.view.h * 0.28), 6, 23)
    if (p.reduced || (p.on && !down)) { bx = a.x; by = a.y; vx = vy = 0 }
    down = p.on
    vx += ((a.x - bx) * 42 - vx * 4.2) * dt
    vy += ((a.y - by) * 32 - vy * 3.6) * dt
    bx += vx * dt; by += vy * dt
    const sway = 0.23 * Math.sin(t * 2) + 0.12 * Math.sin(t * 3.4)
    const lean = clamp(vx / size * 0.07, -0.5, 0.5)
    for (let y = 0, i = 0; y < h; y++) {
      const wobble = Math.sin(y / size * 4.5 - t * 2.1)
      const shift = sway + wobble * 0.045
      const row = (y - a.y) / size, lag = (y - by) / size
      for (let x = 0; x < w; x++, i++) {
        const u = (x - a.x) / size, v = (x - bx) / size
        const near = a.here / (1 + u * u + row * row)
        const wave = Math.sin(x / size * 1.9 + t + wobble * 0.32)
        const line = y / size * 10 + wave * 1.6 + near * (lean * u * 12 + shift * 7)
        const liquid = 0.5 + 0.5 * Math.cos(line)
        const first = cursorEdge(0.31 + u - shift * 0.5, row + 0.5 + wave * 0.04) * size
        const second = cursorEdge(0.31 + v + shift + lag * lean, lag + 0.5 - wave * 0.08) * size
        const red = a.here * clamp(0.5 - first), blue = a.here * clamp(0.5 - second)
        const rim = a.here / (1 + Math.min(first * first, second * second))
        const bg = clamp(Math.min(first, second) * 0.45)
        o.v[i] = clamp((0.04 + liquid * 0.68) * (1 - a.here * (1 - bg)) + red + blue + rim)
        o.lit[i] = clamp(0.31 * liquid ** 6 + red * blue * 0.56 + rim * 0.6)
        o.hue[i] = 0.08 * wave + 0.17 * (red - blue)
      }
    }
  } }
}

// Anisotropic highlights along the grain of brushed metal.
const metal: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const grain = Float32Array.from(o.v, (_, i) => noise(i % w * 0.075, Math.floor(i / w) * 1.64) - 0.5)
  return { ...o, shines: true, glare: 0.96, step(dt, t, p) {
    const a = hand(p, dt, 7), { view } = p
    const span = clamp(view.w * 0.43, 12, 64)
    const at = view.x + view.w * (0.5 + 0.25 * Math.sin(t * 0.46))
    const aim = at + (a.x - at) * a.here
    const tilt = (a.y - view.y) / view.h - 0.5
    for (let y = 0, i = 0; y < h; y++) {
      const dy = (y - view.y) / view.h - 0.5
      const slope = dy * (0.54 + tilt * a.here) + 0.24 * dy * dy
      for (let x = 0; x < w; x++, i++) {
        const u = (x - aim) / span + slope + grain[i] * 0.078
        const band = 0.5 + 0.5 * Math.cos(u * 5 + 0.55 * Math.sin(7 * u + t * 0.48))
        const flash = 1 / (1 + (u * 17) ** 2)
        const shine = band ** 8 * 0.57 + flash * a.here * 0.52
        o.v[i] = clamp(0.09 + band * 0.68 + 0.19 * grain[i] + flash * 0.24)
        o.lit[i] = clamp(shine * (0.92 + grain[i] * 0.34) + band * 0.1)
      }
    }
  } }
}

// Paint onto the same moving surface as Puddle. Each bead takes a little
// momentum from the hand, then surface tension draws it back into shape.
const dewy: Maker = (w, h) => {
  const water = puddle(w, h), scale = scaleOf(Math.min(w, h))
  const { v, hue, lit } = water
  const dew: { x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; phase: number }[] = []
  function bead(x: number, y: number, dx: number, dy: number, r: number, ambient = false) {
    if (!ambient) for (const d of dew) {
      if (Math.hypot(d.x - x, d.y - y) >= 0.85 * (r + d.r)) continue
      d.vx = dx; d.vy = dy; d.age = 0
      return
    }
    if (dew.length >= 120) dew.shift()
    const phase = Math.random() * TAU
    dew.push({ x, y, vx: dx + Math.cos(phase) * 3, vy: dy + 3, r, phase,
      age: ambient ? 3 : 0, life: ambient ? Infinity : 3.5 + Math.random() * 2 })
    if (!ambient) water.splash!(x, y, 1.6 * scale, 0.8)
  }
  for (let i = 0; i < w * h / (1250 * scale * scale); i++) {
    bead(hash(i, 3, 1) * w, hash(i, 2, 1) * h, 0, 0, scale * (1.7 + 1.8 * hash(i, 5, 1)), true)
  }
  let lastX = 0, lastY = 0, contact = false
  return { ...water, shines: true, glare: 0.88, step(dt, t, p) {
    for (let k = 0; k < p.path.length; k += 2) {
      const x = p.path[k], y = p.path[k + 1]
      const dx = contact ? x - lastX : 0, dy = contact ? y - lastY : 0
      if (contact && Math.hypot(dx, dy) < 5 * scale) continue
      lastX = x; lastY = y; contact = true
      const carry = Math.min(1.5, 9 * scale / (Math.hypot(dx, dy) || 1))
      bead(x, y, dx * carry, dy * carry, scale * (1.8 + Math.random() * 3))
    }
    if (!p.on) contact = false
    water.step(dt, t, { ...p, on: false, alone: false, path: [] })
    for (let i = 0; i < v.length; i++) {
      lit[i] += 0.3 * v[i]
      v[i] *= 0.89
    }
    for (let k = dew.length - 1; k >= 0; k--) {
      const d = dew[k]
      d.age += dt
      if (d.age >= d.life) { dew.splice(k, 1); continue }
      const drag = Math.exp(-2.2 * dt)
      d.vx *= drag; d.vy *= drag
      d.x += d.vx * dt; d.y += d.vy * dt
      const drift = d.phase + t * 1.4
      const cx = d.x + Math.sin(drift) * d.r * 0.23 * (p.grow ?? 1), cy = d.y + Math.cos(0.8 * drift) * d.r * 0.2 * (p.grow ?? 1)
      const fade = clamp((d.life - d.age) / 1.8)
      const r = d.r * (0.55 + 0.45 * fade) * (1 - 0.34 * Math.exp(-8 * d.age)) * (p.grow ?? 1)
      const stretch = 1 + 0.2 * Math.exp(-1.6 * d.age) * Math.sin(8 * d.age + d.phase)
      const shine = 0.35 + 0.22 * Math.sin(drift)
      const tilt = 0.52 + 0.36 * Math.cos(drift)
      for (let y = Math.max(0, Math.floor(cy - 1.7 * r)); y <= Math.min(h - 1, cy + 1.7 * r); y++) {
        for (let x = Math.max(0, Math.floor(cx - 1.7 * r)); x <= Math.min(w - 1, cx + 1.7 * r); x++) {
          const i = y * w + x, u = (x - cx) / (r * stretch), dy = (y - cy) * stretch / r
          const dist = Math.hypot(u, dy)
          const sky = Math.exp(-((u + shine) ** 2 + (dy + 0.38) ** 2) * 8)
          const rim = Math.exp(-((dist - 0.88) ** 2) * 9 * (p.grow ?? 1))
          const glint = sky + rim * clamp(dy * 0.76 + u * tilt) ** 2 * 0.56
          v[i] = Math.max(v[i], fade * (0.7 * rim + 0.65 * glint))
          lit[i] = Math.max(lit[i], fade * glint)
          hue[i] += fade * (0.18 * rim - 0.12 * sky)
        }
      }
    }
  } }
}

// A thin film clings to the glass. A fast pass pulls a thread, a slow one
// leaves a wider bead. The thickest part creeps down first, stretching the rim.
const juicy: Maker = (w, h) => {
  const o = blank(w * h), s = scaleOf(Math.min(w, h))
  let film = new Float32Array(w * h), next = new Float32Array(w * h)
  const pending = new Float32Array(w * h)
  // Neighbouring strands slip together, with a little more grip between them.
  const slip = Float32Array.from({ length: w }, (_, x) => 0.3 + noise(x / (5 * s), 3) ** 2)
  let tipX = 0, tipY = 0, aimX = 0, aimY = 0, touching = false
  let radius = 2 * s, idle = 0, released = 0
  return { ...o, shines: true, glare: 0.92, step(dt, t, p) {
    // Pull the tip through the honey. It rounds fast turns and keeps moving
    // briefly after lift, but a fresh touch always starts where it landed.
    const n = p.path.length
    if (n) {
      if (!touching) { tipX = p.path[0]; tipY = p.path[1]; radius = 2 * s }
      aimX = p.path[n - 2]; aimY = p.path[n - 1]
    }
    touching = p.on && (touching || n > 0)
    const dx = aimX - tipX, dy = aimY - tipY, span = Math.hypot(dx, dy)
    const drag = ease(10, dt)
    const steps = n || span > 0.12 ? Math.max(1, Math.ceil(span * drag / 0.8)) : 0
    const speed = p.speed ?? 0
    const target = steps ? s * (1.65 + 3.9 / (1 + speed / 420)) : 2 * s
    const strength = 0.48 + 0.52 / (1 + (speed / 1450) ** 2)
    for (let k = 1; k <= steps; k++) {
      const px = tipX + dx * drag * k / steps, py = tipY + dy * drag * k / steps
      // Let honey pool unevenly along a steady pass. Sample the surface at
      // contact so a new pass can differ without making old edges wobble.
      const u = px / (8 * s), v = py / (8 * s)
      const pool = clamp(0.45 + 2.4 * (noise(u, v, t * 0.42) - 0.5))
      const swell = radius * pool * 0.56
      const r = Math.max(1.6, radius * 0.85 + swell)
      const x = px + swell * (noise(u * 0.6, v * 0.6, 17) - 0.5)
      const y = py + swell * 0.46
      for (let row = Math.max(0, Math.ceil(y - r)); row <= Math.min(h - 1, y + r); row++) {
        for (let col = Math.max(0, Math.ceil(x - r)); col <= Math.min(w - 1, x + r); col++) {
          const i = row * w + col, d = ((col - x) ** 2 + (row - y) ** 2) / (r * r)
          pending[i] = Math.max(pending[i], strength * (1 - d * d) - film[i])
        }
      }
    }
    tipX += dx * drag; tipY += dy * drag
    radius += (target - radius) * ease(8, dt)
    idle = n ? 0 : idle + dt
    released += ((!p.on || idle > 0.09 ? 1 : 0) - released) * ease(4, dt)

    // Let the film swell into the stroke over a few beats, even after lift.
    const gather = ease(6, dt)
    for (let i = 0; i < film.length; i++) {
      const added = pending[i] * gather
      film[i] += added
      pending[i] -= added
    }

    // As the hand slows, thicker beads pull away and the thin wake disperses.
    const decay = Math.exp(-dt * (0.15 + 0.38 * clamp((idle - 1.8) / 2)))
    const flow = dt * s * (0.7 + 5.4 * released)
    const spread = dt * (0.1 + 0.14 * released)
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const f = film[i], up = film[i - w] ?? 0, down = film[i + w] ?? 0
      const left = x ? film[i - 1] : f, right = x + 1 < w ? film[i + 1] : f
      const level = (left + right + up + down - 4 * f) * spread
      next[i] = (f + level + flow * slip[x] * (up * up - f * f)) * decay

      // Keep the breathing tiles visible through the centre. A strip of
      // reflected light slides along one edge, with amber on the opposite lip.
      const dx = right - left, dy = down - up
      const slope = dx * (0.6 + 0.16 * Math.sin(t * 1.4 + y * 0.09)) + dy * 0.8
      const edge = Math.sqrt(dx * dx + dy * dy)
      const gleam = clamp(1.95 * slope) ** 1.5
      o.v[i] = clamp(0.08 * f + 1.42 * edge)
      o.lit[i] = 0.78 * gleam + 0.22 * clamp(-slope)
      o.hue[i] = 0.21 * slope + 0.155 * Math.sin(x * 0.11 + y * 0.07 + f * 2 - t * 0.92)
    }
    ;[film, next] = [next, film]
  } }
}

// Two folds of light lean into each other. A stroke draws them together,
// leaving a warm seam that gradually opens up again.
const love: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const trail = new Float32Array(w * h), warmth = new Float32Array(w * h)
  return { ...o, shines: true, glare: 0.78, step(dt, t, p) {
    const a = hand(p, dt, 12), span = clamp(p.view.h * 0.43, 12, 38)
    const time = p.gentle ? 0 : t, radius = span * 0.44
    const fade = Math.exp(-dt * 1.9), gather = ease(0.94, dt), cool = ease(2.4, dt)
    for (let k = 0; k < p.path.length; k += 4) {
      const px = p.path[k], py = p.path[k + 1]
      for (let y = Math.max(0, Math.ceil(py - radius)); y <= Math.min(h - 1, py + radius); y++) {
        for (let x = Math.max(0, Math.ceil(px - radius)); x <= Math.min(w - 1, px + radius); x++) {
          const i = y * w + x
          trail[i] = Math.max(trail[i], 1 - ((x - px) ** 2 + (y - py) ** 2) / (radius * radius))
        }
      }
    }
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const u = x / span, v = y / span
      const d = ((x - a.x) ** 2 + (y - a.y) ** 2) / (radius * radius)
      const pull = Math.max(trail[i], a.here * Math.exp(-d))
      trail[i] *= fade
      const near = p.on ? clamp(1 - d * 1.8) : 0
      warmth[i] += (near - warmth[i]) * (near > warmth[i] ? gather : cool)

      const drift = noise(u * 0.95, v + time * 0.13, time * 0.18)
      const silk = noise(u * 1.6 + drift, v * 1.4 - time * 0.15, time * 0.23)
      const pulse = (0.5 + 0.5 * Math.cos(time * 3.2 - 2 * u + 3 * drift)) ** 4
      const phase = u * 3.3 + v * 3.7 + drift * 5 + silk * 3 - time * 1.18 - pull * 1.65
      const gap = (1.22 + 0.96 * Math.sin(v * 2.8 - u * 2 + time * 0.68 + silk * 4)) * (1 - 0.94 * pull)
      const rose = 1 / (1 + 12 * (1 - Math.cos(phase - gap)))
      const blush = 1 / (1 + 7 * (1 - Math.cos(phase + gap)))
      const together = Math.sqrt(rose * blush)
      const light = 0.63 + silk * 0.38 + pulse * 0.26
      o.v[i] = clamp(light * (rose * 0.82 + blush * 0.68 + together * 0.42) + pull * 0.7)
      o.lit[i] = clamp(light * (rose * 0.37 + blush * 0.24 + together * 0.53) + pull * 0.56) * (1 - warmth[i] ** 2)
      const tint = 0.24 + 0.2 * (rose - blush) + 0.12 * silk
      o.hue[i] = tint + (0.995 - tint) * warmth[i]
    }
  } }
}

// Stationary columns of binary. Light runs straight down alternate columns
// on the beat and offbeat, with a longer afterglow behind each bright tip.
const pulse: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  return { ...o, step(dt, t, p) {
    const a = hand(p, dt, 9), view = p.view
    const gap = clamp(view.w / 14, 5, 12) * (p.grow ?? 1)
    const clock = t * (reduced ? 0.42 : p.basement ? basementBeat : 2.1)
    for (let x = 0; x < w; x++) {
      const across = (x - view.x + 0.5 - view.w / 2) / gap
      const lane = Math.round(across), off = Math.abs(lane % 2)
      const distance = (across - lane) * gap
      const reach = a.here / (1 + ((x - a.x) / (gap * 0.65)) ** 2)
      const width = 0.65 + gap * 0.045 + reach * 0.85
      const core = 1 / (1 + (distance / width) ** 2)
      const halo = 1 / (1 + (distance / (width * 2.6)) ** 2)
      const phase = clock - off * 0.5
      const kick = reduced ? 0.35 : (0.5 + 0.5 * Math.cos(TAU * phase)) ** 5
      for (let y = 0; y < h; y++) {
        const i = y * w + x, down = (y - view.y + 0.5) / view.h
        const at = phase - down * 1.12
        const age = at - Math.floor(at + 0.2)
        const head = (age < 0 ? 1 - (age / 0.2) ** 2 : 1 - age / 0.8) / (1 + (age / (reduced ? 0.14 : 0.075)) ** 2)
        const tail = age < 0 ? head : (1 - age / 0.8) ** 2
        const touch = reach / (1 + ((y - a.y) / (gap * 1.3)) ** 2)
        const surge = (reduced ? 0.52 : 1) * (head + tail * 0.6)
        o.v[i] = clamp(core * (0.16 + kick * 0.42 + surge) + halo * (0.32 * surge + touch))
        o.lit[i] = clamp(core * (0.68 * surge + kick * 0.28 + touch))
        o.hue[i] = off * 0.5 - 0.065 + 0.045 * head
      }
    }
    if (p.basement) basementLights(o, w, h, p.cover, a, clock)
  } }
}

// A new shuffle for each reading. The field's older effects share one drawing
// buffer, so weave them through the independent simulations a few beats apart.
const human: Maker = (w, h, brushes = []) => {
  const o = blank(w * h), span = 6
  function shuffle(list: Maker[]) {
    for (let i = list.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1))
      ;[list[i], list[j]] = [list[j], list[i]]
    }
    return list
  }
  const rest = Object.values(SIMS).map(make => make === whirlpool ? openBox : make).filter(make => ![machine, silicon, circuit, createPrint, creativity, imagination, originality, explosion, human, wishes, space, breath, puddle, love, warmth, moon, day, beach, fluffy, dopamine, idea, infinity, fog, dream].includes(make))
  const order = [love, ...shuffle(rest)]
  const limit = 4
  const spacing = Math.max(limit, Math.floor(order.length / Math.max(1, brushes.length)) + 1)
  shuffle(brushes).forEach((make, i) => order.splice(2 + spacing * i, 0, make))
  const quiet = [love, ...shuffle([glisten, voice, stardust, sheen])]
  function margin(p: Pointer) {
    const where = lanes(p, 5, 5)
    return where[Math.floor(Math.random() * where.length)]
  }

  // One inhale, then the first tears. Every drop disturbs the same water.
  const mist = breath(w, h), water = puddle(w, h)
  const tears: { x: number; y: number; end: number; speed: number }[] = []
  let due = 0.95
  function cry(dt: number, t: number, p: Pointer) {
    const gentle = p.gentle
    if (t < 3.6) mist.step(dt, t, p)
    const inhale = clamp(t / 1.35) * clamp((3.6 - t) / 2.25)
    if (t >= due && t < 5.9) {
      const lane = margin(p)
      const rain = clamp((t - 1) / 4)
      tears.push({
        x: Math.floor(lane.x + lane.w * (0.08 + Math.random() * 0.84)),
        y: lane.y, end: lane.y + lane.h * (0.48 + Math.random() * 0.46),
        speed: lane.h * (0.72 + rain * (0.8 + Math.random())),
      })
      due = t + (gentle ? 1 : 0.58 / (1 + 45 * rain ** 3))
    }
    for (let k = tears.length - 1; k >= 0; k--) {
      const drop = tears[k], from = drop.y
      drop.y = Math.min(drop.end, from + drop.speed * dt)
      for (let y = Math.floor(from); y <= drop.y; y++) {
        const i = y * w + drop.x
        o.v[i] = 1; o.hue[i] = 0.59; o.lit[i] = 0.1
      }
      if (drop.y >= drop.end) {
        water.splash!(drop.x, drop.end, 1.9, 1.35)
        tears.splice(k, 1)
      }
    }
    water.step(dt, t, { ...p, alone: false, on: false })
    const tide = clamp((6.9 - t) / 2.4)
    for (let i = 0; i < o.v.length; i++) {
      const haze = mist.v[i] * inhale, ring = water.v[i] * tide
      if (Math.max(haze, ring) <= o.v[i]) continue
      if (ring > haze) {
        o.v[i] = ring; o.lit[i] = water.lit[i] * ring
        o.hue[i] = 0.53 + water.hue[i] * 1.7 + (i % w) / w * 0.28 - t * 0.03
      } else {
        o.v[i] = haze; o.lit[i] = mist.lit[i] * inhale * 0.45
        o.hue[i] = 0.76 + mist.hue[i]
      }
    }
  }

  // Each moving hand draws a different looping stroke in the exposed margins.
  const start = (index: number, p: Pointer) => {
    const lane = margin(p)
    const phase = Math.random() * TAU, bend = Math.random() * TAU
    const fx = 2 + Math.random() * 4, fy = 2 + Math.random() * 4
    const sim = (p.gentle ? quiet : order)[index](w, h)
    const radius = Math.max(8, Math.min(lane.w, lane.h) * 0.65)
    let x = 0, y = 0, age = 0
    return (dt: number, speed: number, p: Pointer) => {
      const elapsed = dt * speed
      const ax = lane.x + lane.w * (0.5 + 0.46 * Math.sin(phase + age * fx))
      const ay = lane.y + lane.h * (0.5 + 0.46 * Math.sin(bend + age * fy))
      if (!age) { x = ax; y = ay }
      const path = [], distance = Math.hypot(ax - x, ay - y)
      const n = Math.max(1, Math.ceil(distance))
      for (let k = 1; k <= n; k++) path.push(x + (ax - x) * k / n, y + (ay - y) * k / n)
      x = ax; y = ay
      age += elapsed
      path.push(...p.path)
      sim.step(elapsed, age, { ...p, on: true, alone: true, x, y, path, speed: distance * 9 / elapsed })
      const strength = clamp(age * 7) * (1 + Math.max(0, speed - 1) * 0.2)
      for (let r = 0, i = 0; r < h; r++) for (let c = 0; c < w; c++, i++) {
        const d = ((c - x) ** 2 + (r - y) ** 2) / (radius * radius)
        const ink = (sim.v[i] + sim.lit[i] * 0.35) * strength * (0.42 + 0.82 / (1 + d))
        if (ink <= o.v[i]) continue
        o.v[i] = Math.min(1, ink)
        o.hue[i] = index === 0 ? 0.96 + sim.hue[i] * 0.15 : phase / TAU + (sim.wheel ?? sim.hue)[i] + age * 0.09
        o.lit[i] = sim.lit[i] * 0.48
      }
    }
  }

  let next = 0, last = 0
  const hands: ReturnType<typeof start>[] = []
  return { ...o, step(dt, t, p) {
    // Bring the opening forward, then let the gestures run at their usual speed.
    if (!p.gentle) {
      t += Math.min(t, 3.8)
      dt = t - last
    }
    if (t === last) return
    last = t
    const elapsed = t - 2.5
    const progress = p.gentle ? 0 : clamp(elapsed / span)
    const rush = progress ** 3
    const beat = p.gentle ? elapsed * 0.65 : elapsed + (order.length - span) * rush
    // Short-lived marks at first. By the end each gesture outlives several
    // others, without having to run the entire collection at once.
    const fade = Math.exp(-dt * (0.35 + 3.85 * (1 - progress) ** 2))
    for (let i = 0; i < o.v.length; i++) o.v[i] *= fade
    if (t < 6.9) cry(dt, t, p)
    const count = p.gentle ? quiet.length : order.length
    // Keep trading one hand at a time after the crescendo.
    const cue = beat < count ? beat : count + (beat - count) * 1.5
    while (next <= cue) {
      if (hands.length === (p.gentle ? 1 : limit)) hands.shift()
      hands.push(start(next++ % count, p))
    }
    for (const draw of hands) draw(dt, p.gentle ? 0.32 : 0.9 + 2.8 * rush, p)
  } }
}

// ── Texts ───────────────────────────────────────────────────────────────
/* Somebody is texting. Messages pop up from the bottom, theirs on the left and
   yours on the right, and push the older ones up. The cursor types too: its
   bubble follows it, and as it moves it keeps sending. */

// lowercase letters in tiles: the row each one starts on, of nine, and its rows from there
const TYPE: Record<string, [number, string]> = {
  a: [2, '.##./...#/.###/#..#/.###'], b: [0, '#.../#.../###./#..#/#..#/#..#/###.'], c: [2, '.###/#.../#.../#.../.###'], d: [0, '...#/...#/.###/#..#/#..#/#..#/.###'],
  e: [2, '.##./#..#/####/#.../.###'], f: [0, '.##/#../###/#../#../#../#..'], g: [2, '.###/#..#/#..#/#..#/.###/...#/.##.'], h: [0, '#.../#.../###./#..#/#..#/#..#/#..#'],
  i: [0, '#/./#/#/#/#/#'], j: [0, '.#/../.#/.#/.#/.#/.#/.#/#.'], k: [0, '#.../#.../#..#/#.#./##../#.#./#..#'], l: [0, '#./#./#./#./#./#./.#'], m: [2, '####./#.#.#/#.#.#/#.#.#/#.#.#'],
  n: [2, '###./#..#/#..#/#..#/#..#'], o: [2, '.##./#..#/#..#/#..#/.##.'], p: [2, '###./#..#/#..#/#..#/###./#.../#...'], r: [2, '#.#/##./#../#../#..'], s: [2, '.###/#.../.##./...#/###.'],
  t: [0, '.#./.#./###/.#./.#./.#./.##'], u: [2, '#..#/#..#/#..#/#..#/.###'], v: [2, '#.#/#.#/#.#/#.#/.#.'], w: [2, '#.#.#/#.#.#/#.#.#/#.#.#/.#.#.'], x: [2, '#.#/#.#/.#./#.#/#.#'], y: [2, '#..#/#..#/#..#/#..#/.###/...#/.##.'], z: [2, '####/...#/.##./#.../####'],
  2: [0, '.##./#..#/...#/..#./.#../#.../####'], 3: [0, '###./...#/...#/.##./...#/...#/###.'], '?': [0, '.##./#..#/...#/..#./.#../..../.#..'], '!': [0, '#/#/#/#/#/./#'], '<': [1, '...#/..#./.#../..#./...#'], ':': [2, '#/./././#'], ')': [0, '#./.#/.#/.#/.#/.#/#.'], '.': [6, '#'], ' ': [2, '..'],
}
// yours start with >
const CHATS = ['wyd|>nm hbu|same lol', 'u up?|>ya|omg hi', 'omw|>k|>hurry!!', 'brb|>k|back|>yay', 'omg|>wut|omg|>tell me', 'ily|>ily2 <3', 'gtg ttyl|>cya :)', 'tysm|>np!!|ur the best', 'wut dee|>wut dee', 'r u ok?|>ya jus tired|gn <3', 'lmk|>k will do', 'lol|>lmao|im crying', 'idk|>idk either|rip',
  // short enough for a narrow margin
  'omg|>wut|lol', 'wyd|>nm|>u?', 'ily|>ily2', 'gn|>gn', 'hi|>hi|omg', 'brb|>k', 'omw|>yay']
const SENT = ['omg', 'lol', 'brb', 'ttyl', 'hi', 'wyd', 'ily', 'idk', 'omw', 'k', '<3', 'tysm', ':)', 'gn']
const wide = (text: string) => [...text].reduce((n, char) => n + TYPE[char][1].split('/')[0].length + 1, -1)
const TALL = 12, DOTS = 10

/** Lights one tile of a picture, if it is on the canvas. */
const plot = (o: Omit<Sim, 'step'>, w: number, h: number) => (x: number, y: number, v: number, lit = 0, hue = 0) => {
  if (x < 0 || y < 0 || x >= w || y >= h) return
  const i = y * w + x
  o.v[i] = v; o.lit[i] = lit; o.hue[i] = hue
}
type Lane = { x: number; y: number; w: number; h: number }
/** Where there is room for a column of things: on both sides of the paper, or above and under it on a phone. */
function lanes({ view: a, cover: b }: Pointer, tall: number, minWidth = 27): Lane[] {
  const all = { x: a.x, y: a.y, w: a.w, h: a.h }
  if (!b) return [all]
  const sides = [{ ...all, w: b.x - a.x }, { ...all, x: b.x + b.w, w: a.x + a.w - b.x - b.w }].filter(lane => lane.w > minWidth)
  if (sides.length) return sides
  const rows = [{ ...all, h: b.y - a.y }, { ...all, y: b.y + b.h, h: a.y + a.h - b.y - b.h }].filter(lane => lane.h > tall)
  return rows.length ? rows : [all]
}

type Put = ReturnType<typeof plot>
/** Writes in tiles, and says where the next letter would go. */
const lettering = (put: Put) => (x: number, top: number, text: string, v: number, hue = 0) => {
  for (const char of text) {
    const [from, rows] = TYPE[char], lines = rows.split('/')
    lines.forEach((line, r) => { for (let c = 0; c < line.length; c++) if (line[c] === '#') put(x + c, top + from + r, v, 0, hue) })
    x += lines[0].length + 1
  }
  return x
}
const bubbles = (put: Put) => {
  const write = lettering(put)
  /** The shape of a bubble, from its bottom corner on the side it was sent from. */
  function shell(x: number, bottom: number, bw: number, bh: number, me: boolean, there: number, hue: number) {
    const left = me ? x - bw : x, top = bottom - bh, fill = (me ? 0.95 : 0.34) * there
    // an empty line around it, so one on top of another still reads
    if (there > 0.6) for (let r = -1; r <= bh; r++) for (let c = -1; c <= bw; c++) put(left + c, top + r, -1)
    for (let r = 0; r < bh; r++) {
      const edge = Math.min(r, bh - 1 - r), cut = edge === 0 ? 2 : edge === 1 ? 1 : 0
      for (let c = 0; c < bw; c++) {
        // the corner it is sent from is square
        const tail = r > bh - 3 && (me ? c >= bw - 2 : c < 2)
        if (tail || c >= cut && c < bw - cut) put(left + c, top + r, fill, 0, hue)
      }
    }
    put(me ? x : x - 1, bottom - 1, fill, 0, hue)
  }
  /** One with something in it. The words are cut out of yours and written on theirs. */
  function bubble(x: number, bottom: number, me: boolean, text: string, dots: number, grown: number, there: number, hue = 0) {
    const full = (dots < 0 ? wide(text) : DOTS) + 6
    const bw = Math.max(4, Math.round(full * grown)), bh = Math.max(4, Math.round(TALL * grown)), left = me ? x - bw : x, top = bottom - bh
    const mark = me ? -1 : there
    shell(x, bottom, bw, bh, me, there, hue)
    if (grown < 1) return
    if (dots >= 0) {
      for (let d = 0; d < 3; d++) {
        const hop = Math.sin(dots * 7 - d * 0.9) > 0.55 ? 1 : 0
        for (let k = 0; k < 4; k++) put(left + 3 + d * 4 + (k & 1), top + 5 + (k >> 1) - hop, mark, 0, hue)
      }
      return
    }
    write(left + 3, top + 2, text, mark, hue)
  }
  return { shell, bubble }
}

const texts: Maker = (w, h) => {
  const o = blank(w * h), tile = plot(o, w, h)
  // Bubbles grow by whole tiles, from the corner they were sent from, so the letters stay sharp
  let k = 1, ox = 0, oy = 0
  const { shell, bubble } = bubbles((x, y, v, lit, hue) => {
    if (k === 1) return tile(x, y, v, lit, hue)
    for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) tile(ox + (x - ox) * k + c, oy + (y - oy) * k + r, v, lit, hue)
  })
  const larger = (much: number, room: number, wide: number) => Math.max(1, Math.floor(Math.min(much, room / wide) + 0.01))
  type Text = { text: string; me: boolean; age: number; /** when the dots turn into words */ typed: number; up: number }
  type Thread = { list: Text[]; next: string[]; wait: number }
  let threads: Thread[] = [], shape = ''
  // every chat gets its turn before one comes back, on either side
  let deck: string[] = []
  const sent: { text: string; x: number; y: number; age: number; hue: number }[] = []
  let went = 0, rested = 0, count = Math.floor(Math.random() * SENT.length), here = 0

  function chat(lane: Lane, thread: Thread, dt: number, alone: boolean, G: number) {
    const { list } = thread, pad = lane.w > 36 ? 4 : 2, room = lane.w - pad * 2 - 1
    const newest = list.at(-1)
    if (alone && (!newest || newest.age > newest.typed) && (thread.wait -= dt) < 0) {
      if (!thread.next.length) {
        const within = (room: number) => (chat: string) => chat.split('|').every(text => wide(text.replace('>', '')) + 6 <= room)
        // short messages leave the most room to grow
        const fits = G > 1.5 && CHATS.some(within(room / 2)) ? within(room / 2) : within(room)
        if (!deck.some(fits)) deck = [...CHATS].sort(() => Math.random() - 0.5)
        const pick = deck.find(fits)
        if (!pick) return
        deck = deck.filter(chat => chat !== pick)
        thread.next = pick.split('|')
      }
      const next = thread.next.shift()!, me = next[0] === '>', text = me ? next.slice(1) : next
      // the first ones come quickly, so there is a conversation right away
      const early = list.length * (TALL + 2) * Math.min(2, G) < lane.h * 0.55
      list.push({ text, me, age: 0, typed: me ? 0 : early ? 0.35 : 0.9 + text.length * 0.05, up: 0 })
      thread.wait = early ? 0.22 : 0.9 + Math.random() * 0.9
    }
    let under = 0
    const sized = (one: Text) => larger(G, room, wide(one.text) + 6)
    for (let n = list.length - 1; n >= 0; n--) {
      const one = list[n], after = list[n + 1]
      one.age += dt
      // two in a row from the same person sit closer
      if (after) under += TALL * sized(after) + (after.me === one.me ? 1 : 3)
      one.up += (under - one.up) * ease(13, dt)
      const bottom = Math.round(lane.y + lane.h - pad - one.up)
      if (bottom < lane.y) { list.splice(0, n + 1); break }
      const typing = one.age < one.typed
      const grown = clamp(0.35 + one.age * 6)
      k = sized(one); ox = Math.round(one.me ? lane.x + lane.w - pad : lane.x + pad); oy = bottom
      bubble(ox, oy, one.me, one.text, typing ? one.age : -1, grown, 1)
    }
    k = 1
  }

  let turns = 0, since = 0
  return { ...o, step(dt, t, p) {
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)
    // behind a first letter there is only room for one bubble, and the letter is what it says
    if (w < 26 || h < 26) {
      here += ((p.on ? 1 : 0) - here) * ease(6, dt)
      since += dt
      if (p.alone && since > (p.on ? 0.7 : 2.6)) { since = 0; turns++ }
      const me = turns % 2 === 0, grown = clamp(0.4 + since * 5)
      shell(me ? w - 2 : 1, h - 2, Math.max(4, Math.round((w - 3) * grown)), Math.max(4, Math.round((h - 3) * grown)), me, 1, here > 0.1 ? turns * 0.19 : 0)
      return
    }
    const where = lanes(p, TALL + 2), now = where.map(lane => lane.h === p.view.h ? 'side' : 'row').join()
    if (now !== shape) { shape = now; threads = where.map((_, n) => ({ list: [], next: [], wait: n * 0.5 })) }
    where.forEach((lane, n) => chat(lane, threads[n], dt, p.alone, p.grow ?? 1))

    // the cursor's own
    const moved = p.path.length / 2
    went += moved; rested = moved ? 0 : rested + dt
    here = p.on ? Math.min(1, here + dt * 8) : 0
    // it stays on its own side of the paper
    const lane = where.find(lane => p.x >= lane.x && p.x < lane.x + lane.w) ?? p.view, x = Math.round(p.x) + 1, y = Math.round(p.y) - 1, hue = count * 0.19
    const room = lane.w - 4, much = (text: string) => larger(Math.min(3, p.grow ?? 1), room, (text ? wide(text) : DOTS) + 6)
    const beside = (text: string) => clamp(x + ((text ? wide(text) : DOTS) + 6) * much(text), lane.x + 18, lane.x + lane.w - 2)
    if (p.on && (went > 46 || went > 5 && rested > 0.45)) {
      const text = SENT[count % SENT.length]
      sent.push({ text, x: Math.round(beside(text)), y, age: 0, hue })
      if (sent.length > 12) sent.shift()
      count++; went = 0; here = 0
    }
    for (let n = sent.length - 1; n >= 0; n--) if ((sent[n].age += dt) > 2.4) sent.splice(n, 1)
    for (const one of sent) {
      k = much(one.text); ox = one.x; oy = Math.round(one.y - one.age * one.age * 3.2 - one.age * 3)
      bubble(ox, oy, true, one.text, -1, clamp(0.5 + one.age * 6), clamp((2.4 - one.age) / 0.7), one.hue)
    }
    if (here && rested < 1.5) {
      k = much(''); ox = Math.round(beside('')); oy = y
      bubble(ox, oy, true, '', t, clamp(0.4 + here), 1, count * 0.19)
    }
    k = 1
  } }
}

// ── Writer ──────────────────────────────────────────────────────────────
// Loose pen exercises. A downstroke presses the nib into the paper and a
// quick upstroke barely grazes it. Fresh ink is stronger than the dry strokes.
const writer: Maker = (w, h) => {
  const o = blank(w * h), ink = new Float32Array(w * h)
  let pool = 0
  function dab(field: Float32Array, x: number, y: number, radius: number, pressure: number) {
    const left = Math.max(0, Math.ceil(x - radius)), right = Math.min(w - 1, x + radius)
    for (let r = Math.max(0, Math.ceil(y - radius)); r <= Math.min(h - 1, y + radius); r++) {
      for (let c = left; c <= right; c++) {
        const i = r * w + c
        const d = Math.sqrt((x - c) ** 2 + (y - r) ** 2)
        field[i] = Math.max(field[i], pressure * clamp(radius - d))
      }
    }
  }
  return { ...o, step(dt, t, p) {
    o.v.fill(0); o.hue.fill(0)
    const G = p.grow ?? 1
    lanes(p, 16, 12).forEach((lane, side) => {
      const rows = clamp(Math.round(lane.h / 29), 1, 6), height = lane.h / rows
      const span = lane.w * 0.86
      const size = Math.min(height * 0.4 * G, span * 0.31 * G ** 0.35)
      for (let row = 0; row < rows; row++) {
        const clock = (p.gentle ? 0 : t * 0.44) + side * 1.6 + rows - row - 0.35
        const cycle = Math.floor(clock / rows), age = clock - cycle * rows
        const seed = row + side * 7 + cycle * 17
        const length = clamp(age * 1.35)
        const opacity = clamp((rows - age) * 1.5) * (1 - 0.52 * age / rows)
        const turns = 3.5 + hash(seed, 2, 1) * 3.5
        const slant = 0.35 + hash(seed, 3, 1) * 0.38
        const steps = Math.ceil((span + turns * size * 4) * 2)
        for (let j = 0; j <= steps * length; j++) {
          const u = j / steps, taper = Math.sin(u * Math.PI)
          const angle = TAU * (turns * (1 - (1 - u) ** 1.6) + seed * 0.37)
          const swing = size * taper * (0.14 + 0.9 * noise(u * 9, seed, 3))
          const loop = Math.sin(angle) * swing
          const x = lane.x + lane.w * 0.07 + u * span - slant * loop - 0.38 * swing * Math.cos(angle)
          const y = lane.y + height * (row + 0.5) + loop + size * ((0.5 - u) * 0.64 + Math.sin(8 * u + seed) * 0.19)
          const weight = 0.5 + 0.5 * Math.cos(angle)
          dab(o.v, x, y, (1.08 + weight * taper * 0.7) * G, opacity * (0.64 + 0.36 * taper))
        }
      }
    })

    for (let i = 0; i < p.path.length; i += 2) {
      const down = i > 0 ? clamp(p.path[i + 1] - p.path[i - 1]) : 0
      dab(ink, p.path[i], p.path[i + 1], (1.24 + down * 0.75) * G, 1)
    }
    pool = p.on && !p.path.length ? Math.min(1, pool + dt * 1.2) : 0
    if (p.on) dab(ink, p.x, p.y, (1.3 + pool * 0.95) * G, 1)
    for (let i = 0; i < ink.length; i++) {
      if (!ink[i]) continue
      o.v[i] = Math.max(o.v[i], ink[i])
      if (ink[i] > 0.22) o.hue[i] = 0.75
      ink[i] = Math.max(0, ink[i] - dt * 0.29)
    }
  } }
}

// Two flaps release luminous pixels. Keep a short history at a fixed rate
// so closing the box retraces every bounce, even at a different frame rate.
const ricochet = (closing: boolean): Maker => (w, h) => {
  const o = blank(w * h), duration = 6
  const rate = 120, count = 114
  let boundsW = 0, boundsH = 0
  const particles = Array.from({ length: count }, (_, i) => {
    const start = 0.85 + 3.3 * Math.sqrt(i / count)
    return { start, hue: (i * 0.618 + 0.55) % 1, path: new Float32Array(2 * (Math.ceil((duration - start) * rate) + 2)) }
  })

  function trace(width: number, height: number, size: number, left: number, top: number, bw: number) {
    boundsW = width; boundsH = height
    const right = Math.max(1, width - 1), floor = Math.max(1, height - 1)
    for (const [i, bit] of particles.entries()) {
      const angle = (hash(i, 2, 112) - 0.28) * 1.62
      const speed = size * (1.12 + 0.68 * hash(i, 0, 112))
      let x = left + bw * (0.32 + 0.36 * hash(i, 1, 112)), y = top
      let vx = speed * Math.sin(angle), vy = -speed * Math.cos(angle), hits = 0
      for (let k = 0; k < bit.path.length; k += 2) {
        bit.path[k] = x; bit.path[k + 1] = y
        vy += size * 0.92 / rate
        x += vx / rate; y += vy / rate
        const side = x < 0 || x > right, end = y < 0 || y > floor
        if (!side && !end) continue
        // Keep the incoming direction legible, but vary the kick and
        // departure angle at each impact. Energy stays bounded.
        const turn = Math.atan2(Math.abs(vy), Math.abs(vx)) + (hash(i, hits, 113) - 0.5) * 0.96
        const tilt = clamp(turn, 0.28, 1.31)
        const kick = size * (1.05 + hash(i, hits++, 114) * 0.95)
        if (side) x = x < 0 ? -x : 2 * right - x
        if (end) y = y < 0 ? -y : 2 * floor - y
        vx = (side ? -1 : 1) * Math.sign(vx) * kick * Math.cos(tilt)
        vy = (end ? -1 : 1) * Math.sign(vy) * kick * Math.sin(tilt)
      }
    }
  }
  function dab(x: number, y: number, radius: number, light: number, hue: number) {
    const reach = radius * 2.7
    for (let row = Math.max(0, Math.ceil(y - reach)); row <= Math.min(h - 1, y + reach); row++) {
      for (let col = Math.max(0, Math.ceil(x - reach)); col <= Math.min(w - 1, x + reach); col++) {
        const i = row * w + col
        const d = ((col - x) ** 2 + (row - y) ** 2) / (radius * radius)
        const v = light * (0.84 / (1 + d ** 2) + 0.42 / (1 + d))
        if (v <= o.v[i]) continue
        o.v[i] = clamp(v)
        o.lit[i] = clamp((v - 0.66) * 1.8)
        o.hue[i] = hue
      }
    }
  }
  return { ...o, duration, step(_, t, p) {
    const time = p.gentle ? 2.6 : clamp(closing ? duration - t : t, 0, duration)
    const { x, y, w: width, h: height } = p.view
    const size = Math.min(width, height), radius = Math.max(0.85, size * 0.016) * (p.grow ?? 1)
    const bw = size * 0.17, bh = bw * 0.72
    const left = size * 0.085, top = height - bh - left
    const u = clamp((time - 0.12) / 0.96)
    const angle = 2.34 * u * u * (3 - 2 * u) + 0.17 * Math.sin(Math.PI * clamp((u - 0.66) / 0.34))
    if (boundsW !== width || boundsH !== height) trace(width, height, size, left, top, bw)
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)

    // Short trails follow the turns without smearing the last seconds.
    for (const bit of particles) {
      if (bit.start > time) break
      const age = (time - bit.start) * rate, frame = Math.floor(age), f = age - frame
      for (let k = 0; k <= Math.min(frame, 5); k++) {
        const j = 2 * (frame - k), path = bit.path
        const dx = path[j] * (1 - f) + path[j + 2] * f
        const dy = path[j + 1] * (1 - f) + path[j + 3] * f
        const edge = Math.min(dx, dy, width - 1 - dx, height - 1 - dy)
        dab(x + dx, y + dy, radius * (1 + 0.68 * clamp(1 - edge / (3 * radius))),
          (k ? 0.62 * (1 - k / 6) : 1) * clamp((time - bit.start) * 8), bit.hue)
      }
    }

    const rim = Math.max(0.72, radius * 0.69 / (p.grow ?? 1) ** 0.5), steps = Math.max(4, Math.ceil(bw * 1.5))
    dab(x + left + bw / 2, y + top, bw * 0.42, 0.12 + u * 0.5, 0.52)
    for (let k = 0; k <= steps; k++) {
      const f = k / steps, xx = x + left + bw * f, yy = y + top + bh * f
      dab(x + left, yy, rim, 0.8, 0.58)
      dab(x + left + bw, yy, rim, 0.8, 0.52)
      dab(xx, y + top + bh, rim, 0.92, 0.58 - f * 0.06)
      dab(xx, y + top, rim * 0.85, 0.65, 0.51)
      const flap = bw * 0.5 * f, hinge = flap * Math.cos(angle), tip = y + top - flap * Math.sin(angle)
      dab(x + left + hinge, tip, rim, 1, 0.55)
      dab(x + left + bw - hinge, tip, rim, 1, 0.55)
    }
  } }
}

// Typing
// Each keystroke strikes a new point in the type. The leading edge is bright,
// followed by a second, softer impression. Movement steers the next strike.
const typing: Maker = (w, h) => {
  const o = blank(w * h)
  const rings: { x: number; y: number; age: number }[] = []
  let index = 0, idle = 0
  return { ...o, step(dt, t, p) {
    const { view } = p, G = p.grow ?? 1, scale = Math.max(6, Math.min(view.w, view.h)) * G ** 0.5
    idle += dt
    if (!rings.length || p.strike || (p.path.length && idle > 0.09) || (p.alone && idle > 0.42)) {
      const x = p.on ? p.x : view.x + view.w * (0.24 + 0.52 * hash(index, 1, 126))
      const y = p.on ? p.y : view.y + view.h * (index % 2 ? 0.73 : 0.27)
      rings.push({ x, y, age: rings.length ? 0 : 0.14 })
      if (rings.length > 7) rings.shift()
      index++
      idle = 0
    }
    o.v.fill(0)
    o.lit.fill(0)
    for (const ring of rings) {
      ring.age += dt
      const radius = scale * ring.age * 0.79, width = Math.max(1.25, scale * 0.047 * G ** 0.5)
      const reach = radius + width * 3, fade = clamp(1 - ring.age / 1.15)
      if (!fade) continue
      for (let y = Math.max(0, Math.floor(ring.y - reach)); y < h && y <= ring.y + reach; y++) {
        for (let x = Math.max(0, Math.floor(ring.x - reach)); x < w && x <= ring.x + reach; x++) {
          const i = y * w + x
          const d = (Math.sqrt((x - ring.x) ** 2 + (y - ring.y) ** 2) - radius) / width
          const press = fade * (1 / (1 + d * d) + 0.48 / (1 + (d + 2.8) ** 2))
          o.v[i] = Math.max(o.v[i], clamp(press * 1.7))
          o.lit[i] = Math.max(o.lit[i], press ** 3)
        }
      }
    }
  } }
}

// ── Feed ────────────────────────────────────────────────────────────────
/* Somebody is scrolling. Browser windows pop up from the bottom and flick the
   older ones up. The cursor drags a window of its own, which leaves copies
   behind the way a frozen one does, and scrolls the feed it is over. */

// what the windows show, in tiles
const PICTURES = [
  '.##...##./####.####/#########/#########/.#######./..#####../...###.../....#....',
  '##......./####...../######.../########./#########/########./######.../####...../##.......',
  '.............###.../.............###.../.............###.../......#............/.....###........#../....#####......###./...#######....#####/..#########..######/.##################/###################',
  '#.......#/##.....##/#########/#########/##.###.##/#########/####.####/.#######./..#####..',
  '..#####../.#######./##.###.##/##.###.##/#########/#.#####.#/##.....##/.#######./..#####..',
  '...##.##.../...##.##.../.####.####./.####.####./....###..../.####.####./.####.####./...##.##.../...##.##...',
].map(picture => picture.split('/'))

const windows = (put: Put) => {
  /** One window: a bar with a × and an address in it, a thin frame, and what it shows. */
  function frame(left: number, top: number, ww: number, wh: number, there: number, hue: number, bar = 5) {
    if (there > 0.6) for (let r = -1; r <= wh; r++) for (let c = -1; c <= ww; c++) put(left + c, top + r, -1)
    for (let r = 0; r < wh; r++) for (let c = 0; c < ww; c++) {
      const edge = c === 0 || r === wh - 1 || c === ww - 1
      const cross = bar === 5 && r > 0 && r < 4 && c > 1 && c < 5 && (c - 2 === r - 1 || c - 2 === 3 - r)
      const address = bar === 5 && r > 0 && r < 4 && c > 6 && c < ww - 2
      put(left + c, top + r, r < bar && !cross && !address || edge ? 0.95 * there : -1, 0, hue)
    }
  }
  function show(left: number, top: number, ww: number, tall: number, picture: number, there: number, hue: number, size = 1) {
    for (let r = 0; r < tall; r++) for (let c = 0; c < ww; c++) put(left + c, top + r, 0.3 * there, 0, hue)
    const rows = PICTURES[picture], pw = Math.round(rows[0].length * size), ph = Math.round(rows.length * size)
    const x = left + ((ww - pw) >> 1), y = top + (picture === 2 ? tall - ph : (tall - ph) >> 1)
    for (let r = 0; r < ph; r++) for (let c = 0; c < pw; c++) if (rows[Math.floor(r / ph * rows.length)][Math.floor(c / pw * rows[0].length)] === '#') put(x + c, y + r, there, 0, hue)
  }
  return { frame, show }
}

const feed = (doom: boolean): Maker => (w, h) => {
  const o = blank(w * h), put = plot(o, w, h), { frame, show } = windows(put)
  type Post = { picture: number; hue: number; lines: number[]; w: number; h: number; side: number; age: number; up: number }
  type Thread = { list: Post[]; wait: number }
  let threads: Thread[] = [], shape = '', shown = Math.floor(Math.random() * PICTURES.length)
  const copies: { x: number; y: number; age: number; hue: number; picture: number }[] = []
  let went = 0, rested = 9, here = 0, count = 0, since = 0

  function scroll(lane: Lane, thread: Thread, dt: number, alone: boolean, pushed: number, rapid: boolean, G: number) {
    const { list } = thread, ww = Math.round(clamp(lane.w * 0.64, 23, 36)), gap = 2
    // As large as asked for, as long as a whole window still fits its margin
    const size = clamp(Math.min(G, (lane.w - 4) / ww, lane.h * 0.9 / 23), 1, 9)
    const tall = (post: Post) => size === 1 ? post.h : 7 + Math.round(12 * size) + post.lines.length * 2 + 1
    // moving the cursor over it scrolls it on
    if (alone && (thread.wait -= dt + pushed * 0.018) < 0) {
      const early = list.reduce((n, post) => n + tall(post) + gap, 0) < lane.h * 0.6
      const lines = Array.from({ length: 1 + Math.floor(Math.random() * 3) }, () => 0.45 + Math.random() * 0.55)
      const last = list.at(-1)?.side ?? Math.random()
      // Each window keeps its color as it moves up the page.
      const hue = doom ? (shown * 0.382) % 1 : 0
      list.push({ hue, picture: shown++ % PICTURES.length, lines, w: ww, h: 5 + 1 + 12 + 1 + lines.length * 2 + 1, side: (last + 0.35 + Math.random() * 0.3) % 1, age: 0, up: 0 })
      thread.wait = rapid ? (early ? 0.14 : 0.23 + Math.random() * 0.15) : early ? 0.3 : 1 + Math.random() * 0.9
    }
    let under = 0
    for (let n = list.length - 1; n >= 0; n--) {
      const post = list[n]
      post.age += dt
      if (n < list.length - 1) under += tall(list[n + 1]) + gap
      post.up += (under - post.up) * ease(9, dt)
      const bottom = Math.round(lane.y + lane.h - 3 - post.up)
      if (bottom < lane.y) { list.splice(0, n + 1); break }
      const pw = size === 1 ? post.w : Math.min(lane.w - 4, Math.round(post.w * size))
      const grown = clamp(0.35 + post.age * 5), bw = Math.max(9, Math.round(pw * grown)), bh = Math.max(7, Math.round(tall(post) * grown))
      const left = Math.round(lane.x + 2 + post.side * (lane.w - pw - 4) + (pw - bw) / 2), top = bottom - bh
      // Echo the cursor's trail of windows even before a hand arrives.
      if (rapid && grown === 1) {
        const trail = clamp((under - post.up) / 10)
        const side = post.side < 0.5 ? 1 : -1
        for (let offset = Math.round(3 * trail); offset > 0; offset--) {
          frame(left + side * offset * 2, top + offset * 2, bw, bh, 0.78 - offset * 0.12, post.hue + offset * 0.09)
        }
      }
      frame(left, top, bw, bh, 1, post.hue)
      if (grown < 1) continue
      const picture = Math.round(12 * size)
      show(left + 2, top + 6, bw - 4, picture, post.picture, 1, doom ? post.hue + 0.16 : 0, size)
      post.lines.forEach((long, k) => { for (let c = 0; c < Math.round((bw - 4) * long); c++) put(left + 2 + c, top + 7 + picture + k * 2, 0.6, 0, post.hue) })
    }
  }

  return { ...o, step(dt, t, p) {
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)
    const rapid = doom && !p.gentle
    since += dt
    // behind a first letter there is room for one window, with the letter in it
    if (w < 26 || h < 26) {
      here += ((p.on ? 1 : 0) - here) * ease(6, dt)
      if (p.alone && since > (rapid ? 0.4 : p.on ? 0.7 : 2.6)) { since = 0; count++ }
      const grown = clamp(0.4 + since * 5), ww = Math.round((w - 2) * grown), wh = Math.round((h - 3) * grown)
      frame((w - ww) >> 1, h - 2 - wh, ww, wh, 1, doom || here > 0.1 ? count * 0.19 : 0, 2)
      return
    }
    const where = lanes(p, 26), now = where.map(lane => lane.h === p.view.h ? 'side' : 'row').join()
    if (now !== shape) { shape = now; threads = where.map((_, n) => ({ list: [], wait: n * (rapid ? 0.08 : 0.4) })) }
    const moved = p.path.length / 2, over = where.find(lane => p.x >= lane.x && p.x < lane.x + lane.w && p.y >= lane.y && p.y < lane.y + lane.h)
    where.forEach((lane, n) => scroll(lane, threads[n], dt, p.alone, lane === over ? moved : 0, rapid, p.grow ?? 1))

    // the window in your hand, held by its bar
    const size = Math.min(2, p.grow ?? 1), W = Math.round(21 * size), H = Math.round(19 * size)
    went += moved; rested = moved ? 0 : rested + dt
    here = p.on && rested < 1.2 ? Math.min(1, here + dt * 7) : Math.max(0, here - dt * 5)
    const hue = t * 0.35, x = Math.round(p.x) - Math.round(11 * size), y = Math.round(p.y) - 2, picture = count % PICTURES.length === 2 ? 0 : count % PICTURES.length
    if (p.on && went > 7) {
      copies.push({ x, y, age: 0, hue, picture })
      if (copies.length > 16) copies.shift()
      went = 0
    }
    if (rested > 0.5 && !copies.length && since > 1) { since = 0; count++ }
    for (let n = copies.length - 1; n >= 0; n--) if ((copies[n].age += dt) > 1.1) copies.splice(n, 1)
    // the copies close one after another, the oldest first
    for (const copy of copies) frame(copy.x, copy.y, W, H, clamp((1.1 - copy.age) / 0.25), copy.hue)
    if (p.on && here) {
      const ww = Math.max(9, Math.round(W * (0.4 + 0.6 * here))), wh = Math.max(7, Math.round(H * (0.4 + 0.6 * here)))
      frame(x + ((W - ww) >> 1), y, ww, wh, 1, hue)
      if (here === 1) show(x + 2, y + 6, W - 4, H - 8, picture, 1, hue, size)
    }
  } }
}

// ── Broken ──────────────────────────────────────────────────────────────
/* A sheet of silver glass that gives way under the cursor. It breaks into
   rough pieces of every size, the break runs outward, and the pieces are
   knocked apart so there are gaps between them. Here and there an edge catches
   the light. Left alone, they slide back into one sheet. */
const broken: Maker = (w, h) => {
  const n = w * h, o = blank(n), tiny = w < 26 || h < 26, hand = follow(), S = tiny ? 0.55 : clamp(Math.min(w, h) / 80, 0.75, 1.15)
  type Piece = { hx: number; hy: number; r: number; own: number
    x: number; y: number; vx: number; vy: number; turn: number; spin: number; /** where it is knocked to */ tx: number; ty: number; tt: number
    left: number; /** seconds until the break gets here */ wait: number; flash: number; out: boolean }
  const all: Piece[] = [], at = new Int32Array(n), edge = new Uint8Array(n)
  /* Glass splits along straight lines. Every piece is cut in two again and again,
     mostly across its long side and never quite in the middle, and some stop
     early, so there are slabs next to splinters. */
  let roll = 0
  const luck = () => hash(++roll, 91, 3)
  function cut(cells: number[], size: number) {
    let mx = 0, my = 0, xx = 0, yy = 0, xy = 0
    for (const i of cells) { mx += i % w; my += Math.floor(i / w) }
    mx /= cells.length; my /= cells.length
    if (cells.length < size) {
      for (const i of cells) at[i] = all.length
      all.push({ hx: mx, hy: my, r: 0, own: luck(), x: 0, y: 0, vx: 0, vy: 0, turn: 0, spin: 0, tx: 0, ty: 0, tt: 0, left: 0, wait: 0, flash: 0, out: false })
      return
    }
    for (const i of cells) { const dx = i % w - mx, dy = Math.floor(i / w) - my; xx += dx * dx; yy += dy * dy; xy += dx * dy }
    const long = 0.5 * Math.atan2(2 * xy, xx - yy) + (luck() - 0.5) * 1.5, spread = Math.sqrt(Math.max(xx, yy) / cells.length)
    const nx = Math.cos(long), ny = Math.sin(long), off = (luck() - 0.5) * spread * 1.1, one: number[] = [], two: number[] = []
    for (const i of cells) ((i % w - mx) * nx + (Math.floor(i / w) - my) * ny < off ? one : two).push(i)
    if (!one.length || !two.length) return cut(cells, Infinity)
    // a new limit for each half: a few stay big
    for (const half of [one, two]) cut(half, half.length > 420 * S * S ? size : S * S * (24 + 190 * luck() ** 2))
  }
  cut(Array.from({ length: n }, (_, i) => i), 24)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
    const one = all[at[i]]
    one.r = Math.max(one.r, Math.hypot(x - one.hx, y - one.hy))
    // which sides of the piece this cell is on: left 1, right 2, top 4, bottom 8
    edge[i] = +(x > 0 && at[i - 1] !== at[i]) | +(x < w - 1 && at[i + 1] !== at[i]) << 1 | +(y > 0 && at[i - w] !== at[i]) << 2 | +(y < h - 1 && at[i + w] !== at[i]) << 3
  }

  let still = 0, held = { x: -99, y: -99 }, wait = 0.1, begun = false
  function hit(x: number, y: number, R: number, force: number, stay: number, px = 0, py = 0) {
    for (const one of all) {
      const dx = one.hx - x, dy = one.hy - y, d = Math.hypot(dx, dy)
      if (d > R * (0.7 + 0.6 * one.own)) continue
      one.left = Math.max(one.left, stay * (0.7 + 0.6 * one.own))
      if (one.out) continue
      // small ones fly further than slabs
      const far = force * (1.25 - d / R * 0.8) * clamp(7 / (one.r + 1), 0.7, 1.5) * S
      one.out = true; one.wait = d / 85; one.flash = 0
      one.tx = dx / (d + 1.5) * far + px * far * 0.5; one.ty = dy / (d + 1.5) * far + py * far * 0.5
      one.tt = (hash(one.hx | 0, one.hy | 0, 95) - 0.5) * 0.75 * clamp(6 / (one.r + 1), 0.35, 1.3)
    }
  }
  return { ...o, shines: true, glare: 0.86, step(dt, t, p) {
    const a = hand(p, dt, 8), { view } = p
    if (p.on) {
      const { path } = p, long = path.length
      const gx = long > 2 ? path[long - 2] - path[0] : 0, gy = long > 2 ? path[long - 1] - path[1] : 0, g = Math.hypot(gx, gy) || 1
      for (let k = 0; k < long; k += 8) hit(path[k], path[k + 1], 11 * S, 4.2, 1.5, gx / g, gy / g)
      if (Math.hypot(p.x - held.x, p.y - held.y) > 3) { held = { x: p.x, y: p.y }; still = 0 } else still += dt
      // held, it gives way further out
      hit(p.x, p.y, (10 + 14 * clamp(still / 1.4)) * S, 4.6, 1)
    }
    if (p.alone && !p.on && (wait -= dt) < 0) {
      const where = lanes(p, 20), lane = begun ? where[Math.floor(Math.random() * where.length)] : where.at(-1)!
      hit(lane.x + lane.w * (0.3 + 0.4 * Math.random()), lane.y + lane.h * (begun ? 0.15 + 0.7 * Math.random() : 0.35), (tiny ? 9 : 15) * S, 4.4, 2.4)
      begun = true; wait = 2.6 + Math.random() * 1.8
    }
    for (const one of all) {
      if (!one.out) continue
      if (one.wait > 0) { one.wait -= dt; if (one.wait <= 0) one.flash = 1; else continue }
      one.left -= dt; one.flash *= Math.exp(-dt * 7)
      const gone = one.left > 0, k = gone ? 260 : 26, drag = Math.exp(-dt * (gone ? 17 : 9))
      one.vx = (one.vx + ((gone ? one.tx : 0) - one.x) * k * dt) * drag; one.vy = (one.vy + ((gone ? one.ty : 0) - one.y) * k * dt) * drag; one.spin = (one.spin + ((gone ? one.tt : 0) - one.turn) * k * dt) * drag
      one.x += one.vx * dt; one.y += one.vy * dt; one.turn += one.spin * dt
      if (!gone && Math.hypot(one.x, one.y) < 0.35 && Math.abs(one.turn) < 0.03) { one.out = false; one.x = one.y = one.turn = one.vx = one.vy = one.spin = 0 }
    }
    // A second, darker reflection shows through the gaps. Its streaks run
    // across the break at a different angle from those on the surface.
    const lx = a.here ? a.x : view.x + view.w * (0.5 + 0.4 * Math.sin(t * 0.23)), ly = a.here ? a.y : view.y
    const shift = (lx - view.x + 0.4 * (ly - view.y)) / (38 * S) + t * 0.62
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const one = all[at[i]]
      if (one.out && one.wait <= 0) {
        const echo = 0.5 + 0.5 * Math.sin((x - y * 0.64) / (6 * S) + shift * 1.6)
        o.v[i] = 0.14 + 0.18 * echo + 0.16 * echo ** 8
        o.lit[i] = 0.22 * echo ** 8
        o.hue[i] = 0.04
        continue
      }
      const sheet = 0.5 + 0.5 * Math.sin((x * 0.8 + y * 0.55) / (12 * S) + Math.sin(y * 0.03 + t * 0.2) * 0.7 - shift)
      o.v[i] = 0.21 + sheet * 0.29 + sheet ** 9 * 0.22; o.lit[i] = sheet ** 6 * 0.46; o.hue[i] = (sheet - 0.5) * 0.06
    }
    all.forEach((one, id) => {
      if (!one.out || one.wait > 0) return
      const cx = one.hx + one.x, cy = one.hy + one.y, cos = Math.cos(one.turn), sin = Math.sin(one.turn), r = Math.ceil(one.r) + 1, there = clamp(Math.hypot(one.x, one.y) / 1.5)
      const ax = hash(id, 1, 96) * 2 - 1, ay = hash(id, 2, 97) * 2 - 1, lean = (ax * lx + ay * ly) * 0.05 / S + one.own * TAU + t * 0.25
      // the sides that face the light
      const faces = (lx < cx ? 1 : 2) | (ly < cy ? 4 : 8), bright = one.own > 0.5 ? 1 : 0.15
      for (let y = Math.max(0, Math.floor(cy - r)); y <= Math.min(h - 1, cy + r); y++) for (let x = Math.max(0, Math.floor(cx - r)); x <= Math.min(w - 1, cx + r); x++) {
        const dx = x - cx, dy = y - cy, hx = Math.round(one.hx + dx * cos + dy * sin), hy = Math.round(one.hy - dx * sin + dy * cos)
        if (hx < 0 || hy < 0 || hx >= w || hy >= h) continue
        const j = hy * w + hx
        if (at[j] !== id) continue
        // a flat piece of mirror: a soft band of light lies across it, and moves as the light does
        const face = 0.5 + 0.5 * Math.cos((ax * (hx - one.hx) + ay * (hy - one.hy)) * 0.19 / S + lean), i = y * w + x
        const glint = edge[j] & faces ? bright * there * (0.3 + 0.7 * noise(hx * 0.3, hy * 0.3, t * 0.8)) : 0
        o.v[i] = clamp(0.16 + face * 0.47 + face ** 4 * 0.34 + glint * 0.44 + one.flash * 0.3)
        o.lit[i] = clamp(face ** 4 * 0.62 + glint * 0.84 + one.flash * 0.35)
        o.hue[i] = (one.own - 0.5) * 0.15 + (face - 0.5) * 0.06
      }
    })
  } }
}

// ── Club ────────────────────────────────────────────────────────────────
/* Colored lights hung from the ceiling over a dark floor. Half of them turn one
   way and half the other, so the beams cross, and they strobe in turns: some
   are always on, so the room as a whole never flashes. */
const CLUB = [0.9, 0.62, 0.76, 0.5, 0.84, 0.56]
const club: Maker = (w, h) => {
  const n = w * h, o = blank(n), hand = follow(), LAMPS = 12, cx = (w - 1) / 2, cy = -0.5 - h * 0.05
  const angle = new Float32Array(n), far = new Float32Array(n)
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) { angle[i] = Math.atan2(x - cx, y - cy) / TAU; far[i] = Math.hypot(x - cx, y - cy) }
  const on = [new Float32Array(LAMPS), new Float32Array(LAMPS)]
  return { ...o, shines: true, glare: 0.75, step(dt, t, p) {
    const G = p.grow ?? 1, a = hand(p, dt, 9), beat = t * 1.9, reach = Math.hypot(w / 2, h)
    for (const [side, lamps] of on.entries()) for (let j = 0; j < LAMPS; j++) {
      const at = beat / 2 + j * 5 / LAMPS + side * 0.5, since = at - Math.floor(at)
      lamps[j] = p.gentle ? 0.7 : 0.38 + 0.9 * Math.exp(-since * 2.4) * Math.min(1, since * 18)
    }
    // they swing as they turn, like the ones on a motor
    const spin = [t * 0.032 + 0.018 * Math.sin(t * 0.9), -t * 0.026 + 0.022 * Math.sin(t * 0.7 + 2)]
    for (let i = 0; i < n; i++) {
      let v = 0, lit = 0, hue = 0.7
      for (let side = 0; side < 2; side++) {
        const turn = (angle[i] - spin[side]) * LAMPS, j = Math.round(turn), d = Math.abs(turn - j), id = ((j % LAMPS) + LAMPS) % LAMPS
        // an even beam with a hot middle, and it fades toward the floor
        const beam = clamp(1 - (d / (0.25 * G)) ** 2), power = on[side][id] * (1 - 0.35 * far[i] / reach), one = beam * power
        lit += beam ** 8 * power * 0.62
        if (one > v) { v = one; hue = CLUB[(id * 5 + side * 2) % CLUB.length] }
      }
      // the hand is a spotlight of its own
      const dx = i % w - a.x, dy = Math.floor(i / w) - a.y, spot = a.here * Math.exp(-(dx * dx + dy * dy) / (90 * G * G))
      if (spot > v) hue = CLUB[(Math.floor(beat / 2) % CLUB.length + CLUB.length) % CLUB.length]
      o.v[i] = clamp(Math.max(v, spot)); o.lit[i] = clamp(lit * (1 + a.here * 0.4) + spot * spot * 0.6); o.hue[i] = hue
    }
  } }
}

// ── Overload ────────────────────────────────────────────────────────────
/* Too much of everything. The other canvases take turns behind it, sped up,
   and tear sideways, while windows and messages in every size pile up on top of
   each other and one window leaves a trail of itself. Nothing ever flashes
   across the whole canvas. */
const SHOUTS = ['omg', 'lol', 'wyd', 'u up?', 'hi', 'hurry!!', 'brb', '<3', 'wut', 'hi', 'reply', 'omg omg', '!!!', 'ttyl', 'lmk', 'yay', 'help', 'r u ok?', '?!', 'im crying']
const overload: Maker = (w, h) => {
  const o = blank(w * h), wheel = new Float32Array(w * h), tiny = w < 26 || h < 26
  const plain = plot(o, w, h)
  // everything on top grows by whole tiles, from the point it popped up at
  let own = 0, k = 1, ox = 0, oy = 0
  const put = (x0: number, y0: number, v: number, lit = 0) => {
    for (let r = 0; r < k; r++) for (let c = 0; c < k; c++) {
      const x = k === 1 ? x0 : ox + (x0 - ox) * k + c, y = k === 1 ? y0 : oy + (y0 - oy) * k + r
      plain(x, y, v, lit)
      if (x >= 0 && y >= 0 && x < w && y < h) wheel[y * w + x] = own
    }
  }
  const { shell, bubble } = bubbles(put), { frame, show } = windows(put)
  // made when their turn comes, and never more than two at once
  const turns: Maker[] = [rays, waves, love, glisten, puddle, music, stardust, current(true)].sort(() => Math.random() - 0.5)
  let at = 0, since = 0, now = turns[0](w, h), next: Sim | undefined
  type Item = { window: boolean; text: string; me: boolean; x: number; y: number; age: number; life: number; hue: number; picture: number; w: number; h: number }
  const items: Item[] = []
  let wait = 0.05, busy = 0, count = 0, went = 0
  // a window that is dragged along and leaves copies of itself, and the strips that slipped
  let trail: { x: number; y: number; dx: number; dy: number; left: number; wait: number; w: number; h: number; hue: number; picture: number } | undefined, rest = 0.15
  const strips: { y: number; h: number; off: number; left: number }[] = [], shift = new Int16Array(h)
  function pop(x: number, y: number) {
    const window = count % 5 < 2, text = SHOUTS[Math.floor(Math.random() * SHOUTS.length)]
    const big = Math.random() ** 2.2, ww = 19 + Math.floor(big * 30)
    items.push({ window, text, me: Math.random() < 0.5, x: Math.round(x), y: Math.round(y), age: 0, life: 1.4 + Math.random() * 2, hue: count * 0.381, picture: count % PICTURES.length, w: ww, h: Math.round(ww * 0.66) + 5 })
    count++
  }
  return { ...o, wheel, step(dt, t, p) {
    const slow = p.gentle ? 0.4 : 1
    busy = Math.min(1, busy + dt / 3)
    since += dt * slow
    if (since > 1.1 && !next) next = turns[++at % turns.length](w, h)
    if (since > 1.6) { now = next!; next = undefined; since = 0 }
    const mix = next ? clamp((since - 1.1) / 0.5) : 0, speed = 2.8 * slow, fast = dt * speed
    now.step(fast, t * speed, p); next?.step(fast, t * speed, p)
    if (!p.gentle && Math.random() < dt * (3 + 9 * busy)) strips.push({ y: Math.floor(Math.random() * h), h: 3 + Math.floor(Math.random() * 13), off: Math.round((Math.random() - 0.5) * 34), left: 0.12 + Math.random() * 0.3 })
    shift.fill(0)
    for (let k = strips.length - 1; k >= 0; k--) { const s = strips[k]; if ((s.left -= dt) < 0) strips.splice(k, 1); else shift.fill(s.off, s.y, s.y + s.h) }
    const under = (sim: Sim, i: number) => Math.max(0, sim.v[i]) * 0.75 + sim.lit[i] * 0.4
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const from = y * w + (x + shift[y] + w * 4) % w
      o.v[i] = clamp((under(now, from) * (1 - mix) + (next ? under(next, from) * mix : 0)) * 1.4, 0, 0.85)
      o.lit[i] = 0; wheel[i] = now.hue[from] + t * 0.2 * slow + shift[y] * 0.02
    }
    if (tiny) {
      wait -= dt * slow
      if (wait < 0) { wait = 0.7; count++ }
      own = count * 0.381
      const grown = clamp(0.5 + (0.7 - wait) * 5), ww = Math.round((w - 3) * grown), wh = Math.round((h - 3) * grown)
      if (count % 2) frame((w - ww) >> 1, h - 2 - wh, ww, wh, 1, 0, 2)
      else shell(w - 2, h - 2, ww, wh, count % 4 === 0, 1, 0)
      return
    }
    const where = lanes(p, 26)
    if (p.alone && (wait -= dt * slow) < 0) {
      wait = (0.11 - 0.055 * busy) * (0.6 + Math.random() * 0.8) / slow
      const lane = where[Math.floor(Math.random() * where.length)]
      if (items.length < (p.gentle ? 34 : 90)) pop(lane.x + Math.random() * lane.w, lane.y + lane.h * (0.06 + 0.94 * Math.random()))
    }
    if (p.alone && !p.gentle) {
      if (!trail && (rest -= dt) < 0) {
        const lane = where[Math.floor(Math.random() * where.length)], ww = 24 + Math.floor(Math.random() * 14), right = Math.random() < 0.5 ? 1 : -1
        trail = { x: lane.x + Math.random() * lane.w, y: lane.y + lane.h * Math.random() * 0.5 + 12, dx: right * (3 + Math.random() * 3), dy: 2 + Math.random() * 2.5, left: 9 + Math.floor(Math.random() * 7), wait: 0, w: ww, h: Math.round(ww * 0.66) + 5, hue: Math.random(), picture: count % PICTURES.length }
      }
      if (trail && (trail.wait -= dt) < 0) {
        trail.wait = 0.045
        items.push({ window: true, text: '', me: false, x: Math.round(trail.x), y: Math.round(trail.y), age: 0, life: 1.9, hue: trail.hue += 0.05, picture: trail.picture, w: trail.w, h: trail.h })
        trail.x += trail.dx; trail.y += trail.dy
        if (!--trail.left) { trail = undefined; rest = 1.3 - 0.8 * busy }
      }
    }
    // the cursor only makes it worse
    went += p.path.length / 2
    if (p.on && went > (p.gentle ? 11 : 5)) { went = 0; pop(p.x + 8, p.y + 4); if (items.length > (p.gentle ? 44 : 110)) items.shift() }
    for (let k = items.length - 1; k >= 0; k--) if ((items[k].age += dt * slow) > items[k].life) items.splice(k, 1)
    for (const one of items) {
      own = one.hue
      const grown = Math.min(clamp(0.35 + one.age * 6), clamp((one.life - one.age) * 7, 0.3))
      // they shake a little, each in its own time
      const x = one.x + (p.gentle ? 0 : Math.round(Math.sin(one.age * 24 + one.hue * 9) * (0.8 + busy)))
      k = Math.round(p.grow ?? 1); ox = x; oy = one.y
      if (!one.window) k = Math.max(1, Math.min(k, Math.floor(where[0].w / (wide(one.text) + 6))))
      if (!one.window) { bubble(x + (one.me ? 9 : -9), one.y, one.me, one.text, -1, grown, 1); continue }
      const ww = Math.max(9, Math.round(one.w * grown)), wh = Math.max(7, Math.round(one.h * grown)), left = x - (ww >> 1)
      frame(left, one.y - wh, ww, wh, 1, 0)
      if (grown === 1) show(left + 2, one.y - wh + 6, ww - 4, wh - 8, one.picture, 1, 0)
    }
    k = 1
  } }
}

// ── Pixels ──────────────────────────────────────────────────────────────
// A dithered wave of pixels spreads from the edges of the sheet.
// A stroke sends the rows sliding past one another, then back into register.
const mosaic: Maker = (w, h) => {
  const o = blank(w * h), wake = new Float32Array(w * h)
  const reach = clamp(Math.min(w, h) * 0.16, 3, 17)
  function pull(x: number, y: number) {
    const left = Math.max(0, Math.floor(x - reach)), right = Math.min(w, x + reach)
    for (let r = Math.max(0, Math.floor(y - reach)); r < Math.min(h, y + reach); r++) {
      for (let c = left; c < right; c++) {
        const d = ((x - c) ** 2 + (y - r) ** 2) / (reach * reach)
        wake[r * w + c] = Math.max(wake[r * w + c], 1 - d)
      }
    }
  }
  return { ...o, step(dt, t, p) {
    for (let i = 0; i < p.path.length; i += 6) pull(p.path[i], p.path[i + 1])
    if (p.on) pull(p.x, p.y)
    const paper = p.cover, time = p.gentle ? 0 : t, G = p.grow ?? 1
    const cx = paper ? paper.x + paper.w / 2 : w / 2
    const cy = paper ? paper.y + paper.h / 2 : h / 2
    const fade = Math.exp(-dt * 1.9)
    for (let y = 0, i = 0; y < h; y++) {
      const dy = Math.abs(y + 0.5 - cy) - (paper?.h ?? 0) / 2
      const slide = (hash(Math.floor(y / G), 1, 4) - 0.5) * reach * (p.gentle ? 0 : 3)
      for (let x = 0; x < w; x++, i++) {
        const dx = Math.abs(x + 0.5 - cx) - (paper?.w ?? 0) / 2
        const edge = Math.max(dx, dy)
        const touch = wake[i]
        wake[i] *= fade
        if (paper && edge < 0.5) { o.v[i] = -1; continue }

        const u = x + slide * touch
        const grain = noise(u * 0.11 / G ** 0.6, y * 0.11 / G ** 0.6, time * 0.21)
        const wave = 0.5 + 0.5 * Math.cos(edge * 0.32 / G ** 0.6 - time * 1.6 + grain * 1.4)
        const shade = 0.14 + 0.42 * wave + 0.32 * grain
        const dot = hash(Math.round(u / G), Math.floor(y / G), 3)
        const bright = clamp(0.5 + (shade - dot) * 2.8)
        const streak = clamp((0.5 + 0.5 * Math.sin(u * 0.34 / G + Math.floor(y / G) * 73)) * touch)
        o.v[i] = clamp(0.09 + bright * shade * 0.85 + streak * 0.95)
        o.hue[i] = (grain - 0.5) * 0.42 + 0.24 * streak
        o.lit[i] = 0.22 * bright * wave + streak * 0.75
      }
    }
  } }
}

// Keep the original opening box in Human’s rotation.
const openBox = ricochet(false)

// Silver vapor condenses where the hand lifts it. Only the two wet edges shed colour.
const creativity: Maker = (w, h) => {
  const out = blank(w * h),
    { v, hue, lit } = out,
    { abs, exp, sin, cos, min, max, sqrt, floor } = Math
  const dots = Array.from({ length: Math.ceil(min(w, h) * 4.7) }, (_, i) => ({
    side: i % 2 ? 1 : -1,
    age: hash(i, 2, 4),
    period: 1.35 + 0.47 * hash(i, 76, 22),
    z: hash(i, 17, 3),
    ink: hash(i, 11, 6),
    j: hash(i, 22, 37) - 0.5,
    alive: false,
    root: 0,
    top: 0,
  }))
  let x = 0.5,
    cut = 0,
    t = 0,
    last = false,
    high = 0.5
  const bell = (x: number) => exp(-x * x)
  const ink = new Map<number, string>()
  return {
    ...out,
    symbols: ink,
    step(dt, _, p) {
      const soft = p.reduced || p.gentle,
        on = p.on && (last || abs(p.y / h - 0.5) > 0.055 || abs(p.x / w - 0.5) > 0.21)
      const d = dt * (soft ? 0.45 : 1)
      t += d
      if (on) {
        const target = clamp(p.x / w, 0.276, 0.724)
        if (!last && cut < 0.02) x = target
        x += (target - x) * (1 - exp(-d * 3.5))
        high += (clamp(1 - p.y / h) - high) * (1 - exp(-d * 3))
      }
      cut += ((on ? 1 : 0) - cut) * (1 - exp(-dt * (on ? 4.6 : 3.4)))
      last = on
      const noise = p.noise!
      ink.clear()
      v.fill(-1)
      hue.fill(0)
      lit.fill(0)
      const span = 0.18 * sqrt(cut),
        lift = cut * (0.103 + 0.067 * high)
      const floorAt = (u: number) =>
        0.333 - 0.106 * ((u - 0.48) * 1.8) ** 2 + 0.014 * noise(u * 1.35 + 0.016 * t, 0.2)
      for (let i = 0; i < w; i++) {
        const u = i / w,
          a = u - x,
          r = a / (span + 0.001)
        const up = lift * bell(r * 1.48),
          bend = up * 0.33
        const base = floorAt(u) - up + 0.021 * cut * bell((abs(r) - 1) * 4)
        for (let j = 0; j < h * 0.45; j++) {
          const y = j / h,
            k = w * j + i,
            g = hash(i, j, 13)
          const l = u - 0.09 * cut * r * bell(r) * clamp(y * 5),
            b = y + bend
          const n = noise(l * 1.34 - 0.024 * t, 2.2 * b + 0.022 * t)
          const m = noise(l * 3.7 + n * 0.09 + 0.02 * t, 5.8 * b - 0.031 * t)
          const depth = base - y + 0.013 * n + 0.006 * m
          const veil = clamp(0.49 + depth * 13) * clamp(0.42 + y * 5) * (0.18 + 0.112 * n + 0.089 * m)
          const lip = bell((abs(r) - 1) * 4) * cut
          const silk = bell(depth * 19) * (0.024 + 0.12 * g + 0.41 * lip)
          const shine = (0.23 + 0.58 * lip) * g ** 6 * bell(depth * 11)
          const top = clamp((0.204 - y) * 14) * clamp(depth * 21)
          const floorValue =
            top * (0.126 + 0.015 * sin(u * 13 + y * 23 + t * 0.18) + 0.012 * cos(u * 31 - y * 19 - t * 0.2))
          const light =
            (veil + top * 0.048 * Math.log1p(exp((floorValue - veil) / 0.048)) + silk) * (0.23 + g * 1.32) +
            shine
          if (light > 0.024) {
            v[k] = light
            hue[k] = 0.61 + 0.07 * n + 0.05 * m
            lit[k] = 0.37 + 0.47 * g
          }
        }
      }
      for (const f of dots) {
        f.age += d / f.period
        if (f.age >= 1) {
          f.age %= 1
          f.alive = cut > 0.22 && on
          f.root = x + f.side * span
          f.top = floorAt(f.root) + 0.006
        }
        if (!f.alive) continue
        const u = f.age,
          dir = f.side
        const px =
          f.root +
          (x + dir * span - f.root) * bell(u * 1.65) * cut +
          dir * (0.043 + 0.056 * f.z) * (1 - exp(-u * 8)) +
          0.028 * f.j * (0.36 + u * 1.7)
        const py = f.top + 0.25 * u + 0.55 * u * u
        const i = Math.round(px * w),
          j = Math.round(py * h)
        if (i < 0 || i >= w || j >= h) continue
        const a = (0.73 + 0.74 * f.z) * clamp((1 - u) * 5)
        for (let o = 0; o > -(1 + floor(f.z ** 3 * 3)); o--) {
          const k = (j + o) * w + i,
            power = a / (1 - o * 0.85)
          if (power < v[k]) continue
          v[k] = power
          hue[k] = f.ink
          lit[k] = 0.11 + 0.23 * f.z
          ink.delete(k)
          if (!o && f.z > 0.963) ink.set(k, '+×*'[floor(f.ink * 3)])
        }
      }
    },
  }
}

const imagination: Maker = (w, h) => {
  const out = blank(w * h),
    { v, hue, lit } = out,
    s = Math.min(w, h),
    { sin, cos, PI, exp, abs, hypot } = Math
  let tail: [number, number][] = [],
    turn = 0,
    px = w * 0.5,
    py = h * 0.22
  let t = 0,
    X = w * 0.5,
    Y = h * 0.24,
    press = 0
  function point(x: number, y: number, r: number, a: number, c: number, l = 0.5) {
    for (let j = Math.max(0, Math.floor(y - 2 * r)); j <= Math.min(h - 1, y + 2 * r); j++)
      for (let i = Math.max(0, Math.floor(x - 2 * r)); i <= Math.min(w - 1, x + 2 * r); i++) {
        let b = a * exp(-((x - i) ** 2 + (y - j) ** 2) / (r * r)),
          k = j * w + i
        if (b > 0.025 && b > v[k]) {
          v[k] = b
          hue[k] = c
          lit[k] = l
        }
      }
  }
  function line(x: number, y: number, u: number, z: number, r: number, a: number, c: number) {
    let n = Math.ceil(hypot(u - x, z - y) * 1.45) + 1
    for (let i = 0; i <= n; i++) point(x + ((u - x) * i) / n, y + ((z - y) * i) / n, r, a, c)
  }
  return {
    ...out,
    step(dt, _, p) {
      const calm = p.gentle || p.reduced
      t += dt * (calm ? 0.16 : 1)
      let k = 1 - exp(-dt * (calm ? 3 : 7))
      X += ((p.on ? p.x : w * 0.5) - X) * k
      Y += ((p.on ? p.y : h * 0.24) - Y) * k
      press += ((p.on ? 1 : 0) - press) * k
      v.fill(-1)
      lit.fill(0)
      hue.fill(0)
      // A kite drawn in starlight. Each knot remembers where the previous one was.
      const x = w * 0.5 + 0.72 * (X - w * 0.5) + s * 0.12 * (1 - press) * sin(0.94 * t)
      const y = h * 0.21 + h * 0.052 * Math.tanh(4 * (Y / h - 0.3)) + s * 0.022 * cos(t * 1.54)
      turn += (clamp((x - px) * 2, -0.6, 0.6) + 0.25 * sin(1.7 * t) - turn) * k
      px = x
      py = y
      const R = s * 0.119,
        ang = turn + 0.18,
        c = cos(ang),
        b = sin(ang)
      const pos = (u: number, z: number): [number, number] => [
        x + R * (u * c - z * b),
        y + R * (u * b + z * c),
      ]
      const tip = pos(0, -1),
        left = pos(-0.79, -0.16),
        right = pos(0.79, -0.16),
        keel = pos(0, 1.25),
        mid = pos(0.1 * sin(t), -0.16)
      for (let i = 0; i < 60; i++) {
        let xx = w * hash(i, 0, 16),
          yy = h * hash(i, 1, 34),
          near = exp(-((xx - x) ** 2 + (yy - y) ** 2) / (s * s * 0.055))
        point(
          xx,
          yy,
          0.64 + 0.61 * near,
          0.12 + 0.17 * (0.5 + 0.5 * sin(i + 1.6 * t)) + 0.55 * near,
          0.51 + 0.21 * hash(i, 1, 29),
        )
      }
      for (let j = 0; j < 2; j++) {
        let corner = j ? left : right
        for (let i = 1; i < 8; i++) {
          let f = i / 8
          line(
            ...pos(0, -1 + f * 2.25),
            ...corner,
            0.65,
            0.13 + 0.27 * (0.5 + 0.5 * sin(1.9 * t + i * 0.54 + j * 3)),
            j ? 0.72 : 0.52,
          )
        }
        line(...tip, ...corner, 0.95, 0.97, 0.54)
        line(...corner, ...keel, 0.86, 0.91, 0.69)
        line(...corner, ...mid, 0.7, 0.72, 0.56)
      }
      line(...tip, ...keel, 0.71, 0.95, 0.52)
      for (let P of [tip, left, right, keel, mid]) {
        point(...P, 3, 0.28, 0.62)
        point(...P, 1.05, 1, 0.13)
      }
      let prev = keel
      for (let i = 0; i < 48; i++) {
        let u = i / 48,
          r = s * 0.017
        let a = (tail[i] ??= [prev[0], prev[1] + r])
        let drift = Math.sin(t * 1.83 - i * 0.185) * 0.78 - 0.45
        a[0] += (prev[0] + drift * r - a[0]) * (1 - exp(-dt * 19))
        a[1] += (prev[1] + r * 0.93 - a[1]) * (1 - exp(-dt * 19))
        line(...prev, ...a, 0.72, 0.84 * (1 - u), 0.56 + 0.19 * u)
        if (i % 6 === 3) {
          for (let side of [-1, 1]) line(...a, a[0] + side * s * 0.028, a[1] - r * 0.94, 0.86, 1 - u, 0.116)
          point(...a, 1.18, 1 - u, 0.1)
        }
        prev = a
      }
    },
  }
}

// A column of eleven bits travels with the hand. Each next bit is 1
// exactly when its two diagonal neighbours disagree. Ends wrap together.
const machine: Maker = (w, h) => {
  const out = blank(w*h), { v, hue, lit } = out
  const { floor, round, min, max, abs } = Math
  const written = new Float32Array(w*h).fill(-10)
  for (let i = 0; i < hue.length; i++) hue[i] = hash(i, 5, 4) < .5 ? 0 : 1
  let clock = 0, tape = 32, next = 0, remaining = 0, direction = 1
  let x = -1, y = -1, lastX = -1, lastY = -1, contact = false
  let height = 1.5
  const row = (r: number) => round((r + .5)*height - .5)
  function write(u: number, r: number, first = false) {
    if (first) tape = 32
    else {
      const up = (tape >> 1) | ((tape & 1) << 10)
      const down = ((tape << 1) & 2047) | (tape >> 10)
      tape = up ^ down
    }
    x = u
    y = r
    for (let j = 0; j < 11; j++) {
      const z = row(y+j-5)
      if (z < 0 || z >= h || x < 0 || x >= w) continue
      const i = z*w + x
      hue[i] = (tape >> j) & 1
      written[i] = clock
    }
  }
  function visit(a: number, b: number) {
    const u = min(w-1, max(0, round(a))), r = max(0, floor((b+.5)/height))
    if (contact && u === lastX && r === lastY) return
    if (!contact) {
      direction = u < w/2 ? 1 : -1
      write(u, r, true)
    } else {
      const dx = u-lastX, dy = r-lastY, n = max(abs(dx), abs(dy))
      if (dx) direction = dx > 0 ? 1 : -1
      for (let j = 1; j <= n; j++) write(round(lastX + dx*j/n), round(lastY + dy*j/n))
    }
    lastX = u
    lastY = r
    contact = true
    next = clock + .19
    remaining = 15
  }
  return { ...out, step(dt, _, p) {
    height = p.rowHeight ?? 1.5
    clock += dt
    for (let k = 0; k < p.path.length; k += 2) visit(p.path[k], p.path[k+1])
    if (p.on) visit(p.x, p.y)
    else contact = false
    if (w > 1 && remaining && clock >= next && !p.gentle && !p.reduced && dt) {
      if (x+direction < 0 || x+direction >= w) direction *= -1
      write(x+direction, y)
      remaining--
      next += .073
    }
    for (let i = 0; i < v.length; i++) {
      const age = clock - written[i]
      const ink = clamp((2.45-age)/1.2)
      const base = .43 + .21*hash(i, 8, 1)
      v[i] = base + ((hue[i] ? 1 : .39)-base)*ink
      lit[i] = i%w === x && floor(i/w) >= row(y-5) && floor(i/w) <= row(y+5) && age < .22 ? 2 : ink
    }
  } }
}

// The hand steers the same whirl as the coil gradually unwinds.
const whirlpool: Maker = (w, h) => {
  let cream = false
  const out = blank(w * h),
    { v, lit, hue } = out
  const { exp, sin, cos, min, max, abs, hypot, floor, round } = Math
  const bell = (x: number) => exp(-x * x)
  let t = 0, x = 0, y = 0, started = false
  return {
    ...out,
    shines: true,
    get glare() {
      return cream ? 1 : 0.195
    },
    step(dt, _, p) {
      cream = !!p.lightMode
      const V = p.view, W = V.w, H = V.h
      const S = min(W, H) * min(2, 0.56 * (p.grow ?? 1))
      const calm = p.reduced || p.gentle
      if (!calm) t += dt
      // Keep the eye in the wider exposed margin, clear of the writing.
      const top = (p.cover?.y ?? V.y + H * 0.3) - V.y
      const left = (p.cover?.x ?? V.x) - V.x
      const homeX = V.x + (left > top ? left / 2 : W / 2)
      const homeY = V.y + (left > top ? H / 2 : top / 2)
      const follow = !started || calm ? 1 : 1 - exp(-dt * (p.on ? 4 : 1.9))
      x += ((p.on ? p.x : homeX) - x) * follow
      y += ((p.on ? p.y : homeY) - y) * follow
      started = true
      const X = x, Y = y
      const torque = 7.6 / (1 + 0.24 * t)
      const flow = Math.log1p(0.24 * t) / 0.24
      const stride = max(3.5, S * 0.137)
      v.fill(-1)
      hue.fill(0)
      lit.fill(0)
      // Follow actual strips through the bend, leaving the stretched parts threadbare.
      const pitch = stride * 2.1,
        travel = flow * S * 0.026
      for (let line = floor((-travel - stride) / stride); line * stride + travel < h + stride; line++) {
        const m = hash(line, 8, 1),
          f = hash(line, 9, 4)
        const sy = line * stride + travel
        for (let i = -stride; i < w + stride; i += 0.36) {
          const along = i / pitch + (m - 0.5) * flow * 0.17 + f * 7
          const key = hash(floor(along), line, 7)
          const dx = (i - X) / S,
            dy = (sy - Y) / S,
            r = hypot(dx, dy),
            pull = bell(r / 0.418)
          if (along - floor(along) < (0.15 + 0.2 * key) * (1 - 0.85 * pull)) continue
          const twist = torque * bell(r / 0.317) + 0.1 * pull * sin(10 * r - flow)
          const c = cos(twist),
            s = sin(twist)
          const size = S * (1 - 0.13 * pull)
          const a = X + (dx * c - dy * s) * size
          const b = Y + (dx * s + dy * c) * size
          const bright = 0.21 + 0.16 * f + 0.09 * key + pull * 0.68
          // Colour follows the same tension, twist and release as the moving strips.
          const strain = abs(twist) * r * 3.4
          const heat = clamp(
            0.48 * pull +
              0.15 * Math.sqrt(pull) +
              0.25 * clamp(strain) +
              0.13 * pull * clamp(torque / 6),
          )
          const tone = 0.596 + heat * 0.55
          for (let j = round(b) - 1; j <= round(b) + 1; j++)
            for (let l = round(a) - 1; l <= round(a) + 1; l++) {
              if (l < 0 || j < 0 || l >= w || j >= h) continue
              const k = j * w + l,
                dist = (l - a) ** 2 + (j - b) ** 2
              const amp = bright * exp((-dist / (0.48 + 0.36 * m)) * min(1, 65 / S))
              if (amp < 0.032 || amp <= v[k]) continue
              v[k] = amp
              lit[k] = cream ? 0.055 + 0.06 * key : 0.19 + 0.25 * key + pull * 0.31
              hue[k] = cream && tone > 1 ? 1 + (tone - 1) * 0.64 : tone
            }
        }
      }
    },
  }
}

const explosion: Maker = (w, h) => {
  const out = blank(w * h),
    { v, lit } = out
  let settle = 0
  const pieces = Array.from({ length: 670 }, (_, j) => {
    const a = hash(j, 3, 8),
      b = hash(j, 8, 3),
      c = hash(j, 4, 7),
      k = j % 29
    const angle = (6.283 * (k + hash(k, 2, 9) * 0.79)) / 29 + (a - 0.5) * (0.058 + 0.16 * c)
    const speed = (0.14 + 0.91 * Math.pow(b, 0.67)) * (0.51 + 0.72 * hash(k, 6, 5))
    return { x: Math.cos(angle) * speed, y: Math.sin(angle) * speed, a, b, c, k, ox: 0, oy: 0 }
  })
  function mark(x: number, y: number, r: number, p: number, hot: number) {
    const X = Math.round(x),
      Y = Math.round(y)
    for (let j = Math.max(0, Y - r); j <= Math.min(h - 1, Y + r); j++)
      for (let i = Math.max(0, X - r); i <= Math.min(w - 1, X + r); i++) {
        const k = j * w + i
        if (p > v[k]) {
          v[k] = p
          lit[k] = hot
        }
      }
  }
  return {
    ...out,
    shines: true,
    get afterimage() { return settle },
    step(dt, age, p) {
      const still = p.reduced || p.gentle
      // Keep the single impact at full speed. Give the breaking tiles and
      // falling fragments a longer exit, without freezing the bright front.
      const t = still ? 0.37 : age <= 0.42 ? age : 0.42 + (age - 0.42) / 1.9
      // Let the normal grid emerge beneath the departing front.
      const u = clamp((t - 0.45) / 0.78)
      settle = u * u * (3 - 2 * u)
      v.fill(-1)
      lit.fill(0)
      const V = p.view,
        W = V.w,
        H = V.h,
        R = Math.min(W * 0.51, H * 0.45)
      const cx = V.x + W * 0.5,
        cy = V.y + Math.max(0.19 * H, Math.min(0.28 * H, ((p.cover?.y ?? H * 0.5) - V.y) * 0.58))
      if (t > 7.3) return
      // A single front expands from behind the sheet, then ruptures into tiles.
      if (t < 1.62) {
        const reach = 1.1 * (1 - Math.exp(-6 * t))
        for (let j = 0; j < h; j++)
          for (let i = 0; i < w; i++) {
            const dx = (i - cx) / W,
              dy = (j - cy) / H
            const block = Math.max(2, Math.round(W / 13)),
              bx = Math.floor(i / block),
              by = Math.floor(j / block)
            const k = hash(bx, by, 11),
              grain = hash(i, j, 18)
            const angle = Math.atan2(dy, dx),
              ray = Math.floor((angle + 3.15) * 10)
            const r = Math.hypot(dx, dy) * (0.93 + 0.15 * k + 0.19 * hash(ray, 7, 8))
            const depth = reach - r
            const power = clamp(depth * 11) * clamp((0.42 + 0.52 * k + 0.24 * r + 0.25 * hash(ray, 3, 5) - t) * 5)
            if (power <= 0) continue
            const idx = j * w + i
            const rim = clamp(1 - Math.abs(depth - 0.12) * 5)
            v[idx] = power * (0.4 + 0.22 * grain + 0.38 * k + 0.27 * rim) * (hash(ray, 7, 8) < 0.14 ? 0.26 : 1)
            lit[idx] = power * (0.28 * rim + 0.1 * k)
          }
      }
      // A broken pressure front briefly crosses the denser core.
      const front = R * (1 - Math.exp(-5.3 * t))
      if (t < 0.69)
        for (let k = 0; k < 220; k++) {
          const a = (k * 6.283) / 220,
            r = front * (0.87 + 0.05 * Math.sin(5 * a) + 0.04 * Math.sin(13 * a))
          const power = clamp((0.69 - t) * 2.1) * (0.56 + 0.3 * Math.sin(a * 9 + t))
          if (power > 0.12) mark(cx + r * Math.cos(a), cy + r * Math.sin(a), 0, power, 0.09)
        }
      // Radial splinters carry the eye outward for the first third of a second.
      if (t < 0.39)
        for (let j = 0; j < 14; j++) {
          const a = ((j + 0.55 * hash(j, 7, 2)) * 6.283) / 14
          const length = front * (0.63 + 0.53 * hash(j, 3, 8))
          for (let k = 0; k < length; k++) {
            const r = k / length
            mark(
              cx + Math.cos(a) * k,
              cy + Math.sin(a) * k,
              0,
              (1 - 0.34 * r) * clamp((0.39 - t) * 6),
              0.41 * (1 - r),
            )
          }
        }
      for (const b of pieces) {
        const u = Math.max(0, t - b.c * 0.065),
          q = clamp((u - 0.36) * 1.8)
        const travel = 1.34 * R * (1 - Math.exp(-5.6 * u)) * (1 + 0.12 * u)
        const drift = q * R * (0.12 + 0.092 * b.c) * u * u
        let x = cx + b.x * travel + q * Math.sin(2 * u + b.k) * b.c * 1.6,
          y = cy + b.y * travel + drift
        const life = 0.58 + 4.75 * b.a ** 3
        if (u > life) continue
        const pull = p.on && !still ? q * clamp(1 - Math.hypot(x - p.x, y - p.y) / (R * 0.45)) : 0
        b.ox += (pull * (x - p.x) * 1.12 - b.ox) * (1 - Math.exp(-dt * 8))
        b.oy += (-pull * R * 0.27 - b.oy) * (1 - Math.exp(-dt * 8))
        x += b.ox
        y += b.oy
        const strength = (0.73 + 0.42 * b.c) * clamp((life - u) * 2.6) * (0.79 + 0.21 * Math.exp(-u * 0.76))
        const radius = b.c > 0.81 && u < 0.38 + b.b * 0.55 ? (b.a > 0.62 ? 2 : 1) : 0
        const tail = Math.round((3 + 9 * b.b) * Math.exp(-u * 4))
        for (let j = tail; j >= 0; j--)
          mark(
            x - b.x * j,
            y - b.y * j,
            j ? 0 : radius,
            strength * (1 - (j / (tail + 1)) * 0.67),
            0.7 * (1 - b.b) * Math.exp(-4 * u),
          )
      }
    },
  }
}

// Each itinerary is a list of neighboring native cells. Intersections are
// insulated unless a switch explicitly connects the two itineraries.
const circuit: Maker = (w,h) => {
  const sim: Sim = { ...blank(w*h), step(){} }, {v,lit} = sim
  const mode: string = 'A'
  type Rail = {cells:number[], loop:boolean}
  type Pin = {rail:Rail, i:number}
  type Charge = Pin & {dir:number, steps:number, forks:number, hand:boolean, budget:number}
  const rails:Rail[] = [], pins = new Map<number,Pin[]>(), gates = new Set<number>()
  const base = new Float32Array(w*h), heat = new Float32Array(w*h)
  let seed = 171
  const rand = (n:number) => ((seed = Math.imul(seed,1664525)+1013904223 >>> 0) >>> 8) % n
  function route(points:number[][],loop=false) {
    const cells:number[] = [], rail={cells,loop}
    let [x,y]=points[0]
    function put(){
      const j=x+y*w
      if(x<0 || x>=w || y<0 || y>=h) {cells.push(-1);return}
      const list=pins.get(j) ?? []
      list.push({rail,i:cells.length});pins.set(j,list)
      cells.push(j)
      base[j]=Math.max(base[j],.475+rand(4)*.014)
    }
    put()
    if(loop)points.push(points[0])
    for(const [a,b] of points.slice(1)){
      while(x!==a){x+=Math.sign(a-x);put()}
      while(y!==b){y+=Math.sign(b-y);put()}
    }
    if(loop){const j=cells.pop()!;pins.get(j)?.pop()}
    rails.push(rail)
  }
  function box(x:number,y:number,a:number,b:number){
    route([[x,y],[a,y],[a,b],[x,b]],true)
  }
  for(let y=3;y<h+4;y+=12+rand(5)){
    const x=5+rand(8)
    for(const s of [0,3]){
      const points=[[0,y+s]]
      for(let a=x;a<w;a+=32){
        points.push([a+s,y+s+7],[a+s+13,y+s],[a+s+21,y+s-3],[a+s+26,y+s])
      }
      points.push([Math.max(w-1,points.at(-1)![0]),y+s])
      route(points)
    }
  }
  for(let x=4;x<w;x+=16+rand(6)){
    const points=[[x,0]]
    for(let y=12+rand(10);y<h-10;y+=28+rand(10))points.push([x,y],[x+7,y+9],[x,y+9])
    points.push([x,h-1]);route(points)
  }
  const next = (r:Rail,i:number) => r.loop ? (i+r.cells.length)%r.cells.length : i
  for(const [j,list] of pins){
    if(list.length<2)continue
    if(rand(10)<(mode==='A'?3:mode==='B'?6:7)){
      gates.add(j);base[j]=.82
      for(const {rail,i} of list) for(const d of [-1,1]){
        const k=rail.cells[next(rail,i+d)]
        if(k>=0)base[k]=.61
      }
    }else{
      // An underpass loses one chip on each side of the crossing.
      const {rail,i}=list[0]
      for(const d of [-1,1]){
        const k=rail.cells[next(rail,i+d)]
        if(k>=0 && !gates.has(k))base[k]=.155
      }
    }
  }
  const packets: Charge[]=[]
  function send(pin:Pin,dir:number,hand:boolean,forks:number,budget:number){
    if(packets.length<52)packets.push({...pin,dir,hand,forks,budget,steps:0})
  }
  function mark(j:number,level:number){
    if(j<0 || j>=heat.length)return
    heat[j]=Math.max(heat[j],level)
  }
  function spark(j:number,level:number){
    mark(j,level)
    if(j<0)return
    for(const k of [j-w,j+w,j-1,j+1]){
      if(Math.abs(k%w-j%w)>1)continue
      mark(k,level*(gates.has(j)?.71:.42))
    }
  }
  const spacing=mode==='A'?86:mode==='B'?122:118
  let phase=7
  for(const rail of rails){
    const n=rail.cells.length
    for(;phase<n;phase+=spacing+rand(31)){
      const dir=rand(2)?1:-1
      send({rail,i:phase},dir,false,1,Infinity)
      for(let a=0;a<13;a++)mark(rail.cells[next(rail,phase-a*dir)],1.23*Math.exp(-a/9))
    }
    phase-=n
  }
  let last=-1, gap=0, dx=1,dy=0, px=0,py=0, held=0
  function touch(x:number,y:number){
    const X=Math.round(x), Y=Math.round(y)
    let best=19, j=-1
    for(let b=Math.max(0,Y-4);b<=Math.min(h-1,Y+4);b++)
      for(let a=Math.max(0,X-4);a<=Math.min(w-1,X+4);a++){
        const k=b*w+a,dist=(x-a)**2+(y-b)**2
        if(dist<best && pins.has(k)){j=k;best=dist}
      }
    if(j<0)return
    const mx=x-px,my=y-py, turn=last>=0 && mx*dx+my*dy<-.25
    if(last>=0 && mx*mx+my*my>.12){dx=mx;dy=my}
    px=x;py=y
    const moved=j!==last
    if(moved)held=0
    spark(j,1.13+Math.min(.5,held))
    if(last>=0 && !turn && gap>0)return
    const list=pins.get(j)!
    const pin=list[0], {rail,i}=pin
    const delta=rail.cells[next(rail,i+1)]-j
    const dir=(Math.abs(delta)===1?dx||dy:dy||dx)*Math.sign(delta)<0?-1:1
    send(pin,dir,true,1,65)
    gap=moved?.125:.43
    last=j
  }
  sim.step=(dt,t,p)=>{
    const decay=Math.exp(-dt*(mode==='A'?2.94:mode==='B'?3.25:2.05))
    for(let j=0;j<heat.length;j++)heat[j]*=decay
    if(dt>0){
      gap-=dt;held+=dt
      for(let a=0;a<p.path.length;a+=2)touch(p.path[a],p.path[a+1])
      if(p.on)touch(p.x,p.y)
      else {last=-1;gap=held=0;dx=1;dy=0}
    }
    for(let a=packets.length-1;a>=0;a--){
      const q=packets[a]
      q.steps+=dt*(mode==='A'?34:mode==='B'?25:18)*(q.hand?1.36:1)
      let dead=false
      while(q.steps>=1){
        q.steps--
        const inc=q.dir*(p.reverse?-1:1)
        q.i=next(q.rail,q.i+inc)
        if(q.i<0||q.i>=q.rail.cells.length){
          if(q.hand){dead=true;break}
          q.i=inc>0?0:q.rail.cells.length-1
        }
        const j=q.rail.cells[q.i]
        if(j>=0)mark(j,q.hand?1.48*Math.min(1,q.budget/8):1.23)
        if(--q.budget<=0){dead=true;break}
        if(gates.has(j) && q.forks>0){
          const out=pins.get(j)!.find(s=>s.rail!==q.rail)
          if(out){
            q.rail=out.rail;q.i=out.i;q.forks--
            spark(j,1.52)
          }
        }
      }
      if(dead){packets.splice(a,1);continue}
      spark(q.rail.cells[q.i],q.hand?1.65*Math.min(1,q.budget/8):1.39)
    }
    for(let j=0;j<v.length;j++){
      const e=heat[j]
      v[j]=Math.max(base[j],Math.min(1,e))
      lit[j]=clamp((e-.75)*1.3)
    }
  }
  return sim
}

// Bundles of etched tracks. Each track has one length coordinate through its bends.
// A fingertip reflects a short band along that coordinate, including around corners.
const silicon: Maker = (w, h) => {
  const sim: Sim = { ...blank(w*h), step() {} }
  const {v,lit,hue} = sim
  const track = new Int32Array(w*h), offset = new Int16Array(w*h)
  const runs: number[][] = [[]]
  let seed = 732
  const rand = (n:number) => ((seed = (Math.imul(1664525,seed)+1013904223) >>> 0) >>> 8) % n
  for (let y= -4; y<h;) {
    const height = 11 + 2*rand(5)
    for (let x= -3; x<w;) {
      const width = 10 + 2*rand(7)
      const flip = rand(2), mirror = rand(2), transpose = rand(2)
      const W = (transpose ? height : width)-2, H = (transpose ? width : height)-2
      const kind = rand(5), tint = rand(8)/7, strength = .25+rand(16)/100
      const lines = kind===0 ? Math.floor(H/2)+1 : Math.min(5,Math.floor(Math.min(W,kind===1 ? H-3 : H)/2))
      for (let row=0; row<lines; row++) {
        const cells:number[] = [], id = runs.push(cells)-1
        const base = strength + rand(12)/100
        function put(a:number,b:number,pad=false) {
          const u=mirror ? W-a : a, z=flip ? H-b : b
          const c=x+(transpose?z:u), r=y+(transpose?u:z)
          if (c<0 || c>=w || r<0 || r>=h) return
          const j=r*w+c
          track[j]=id; offset[j]=cells.length; cells.push(j)
          hue[j]=tint
          v[j]=pad ? .65+rand(15)/100 : base+rand(6)/100
        }
        const top=2*row, end=W-2*row
        if (kind===0) {
          for(let a=0;a<=W;a++) put(a,top,a===W || a===0)
        } else {
          const bend=kind===1 ? Math.max(1,end-2) : end
          for(let a=0;a<=bend;a++) put(a,top,a===0 && row%2===0)
          const bottom=kind===1 ? top+4 : H
          for(let b=top+1;b<=bottom;b++) put(bend,b,b===bottom)
          if(kind===1 && bottom>top) for(let a=bend+1;a<=W;a++) put(a,bottom)
        }
      }
      x+=width
    }
    y+=height
  }
  // Short contact arrays occupy the wider spaces between bundles.
  for(let r=1;r<h-2;r++) for(let c=1;c<w-2;c++) {
    const j=r*w+c
    if(track[j]) continue
    let clear=true
    for(let z=-1;z<=2 && clear;z++) for(let a=-1;a<=2;a++)
      if(track[j+z*w+a]) {clear=false; break}
    if(!clear) continue
    const pad=[j,j+1,j+w+1,j+w], id=runs.push(pad)-1
    const tone=rand(3)===0 ? 1 : .12
    for(let i=0;i<4;i++) {
      const k=pad[i]
      track[k]=id; offset[k]=i; hue[k]=tone
      v[k]=i===0 ? .79 : .39
    }
  }
  const heat = new Float32Array(w*h)
  let held=0, lastX=-100, lastY=-100
  function touch(x:number,y:number) {
    if (Math.abs(x-lastX)+Math.abs(y-lastY)>.35) {held=0;lastX=x;lastY=y}
    const sweep=4*Math.min(1,held*3)
    for (let r=Math.max(0,Math.ceil(y-4));r<=Math.min(h-1,y+4);r++)
      for (let c=Math.max(0,Math.ceil(x-4));c<=Math.min(w-1,x+4);c++) {
        const j=r*w+c, id=track[j]
        if (!id) continue
        const weight=1.12-.23*Math.max(Math.abs(c-x),Math.abs(r-y))
        const cells=runs[id], center=offset[j]+(cells.length<=4 ? 0 : (id%3===0?-1:1)*sweep)
        for (let i=Math.max(0,offset[j]-11); i<cells.length && i<=offset[j]+11;i++) {
          const d=Math.abs(i-center), k=cells[i]
          const energy=weight*(.52+.63*Math.max(0,1-d*.19)-.038*d)
          if(energy>heat[k]) heat[k]=energy
        }
      }
  }
  sim.step=(dt,t,p)=>{
    if (dt<=0) return
    const decay=Math.exp(-dt*5.5)
    for(let j=0;j<heat.length;j++) heat[j]*=decay
    held+=dt
    for(let a=0;a<p.path.length;a+=2) touch(p.path[a],p.path[a+1])
    if(p.on) touch(p.x,p.y)
    else {held=0;lastX=lastY=-100}
    for(let j=0;j<heat.length;j++) lit[j]=heat[j]>.009 ? heat[j] : 0
  }
  return sim
}

export const SIMS: Record<SecretMotion | GlistenMotion, Maker> = { machine, silicon, circuit, feel, soul, alloy, createPrint, wheat: grass, grass, cumulus, growth, puddle, foil, aurora, glisten, sheen, rays, godRays, feather, passing, moon, day, warmth, fluffy, dopamine, idea, infinity, fog, dream, disco, stardust, wishes, space, strands, sound, music, voice, waves, beach, air: current(false), updraft: current(true), breath, originality, explosion, mirror, trippy, matrix, lavaLamp, kaleidoscope, dizzy, drunk, metal, dewy, juicy, human, pulse, love, texts, feed: feed(false), doomscroll: feed(true), broken, overload, club, typing, creativity, imagination, insanity: whirlpool, sanity: ricochet(true), writer, mosaic }
