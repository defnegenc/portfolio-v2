/* The canvases behind the secret words.

   Each one is a small simulation on the field's own grid, in square cells.
   Every frame it fills three numbers per cell and the engine paints them with
   the same tiles, sizes and paper as everything else:

     v     how strongly the cell is lit, 0..1 (size and opacity of the tile)
     hue   where it sits in the rainbow, in turns
     lit   how close it is to white, 0..1 */

export type SecretMotion = 'puddle' | 'foil' | 'aurora'
/** Patterns that cast light on the breathing tiles. */
export type GlistenMotion = 'glisten' | 'sheen' | 'rays' | 'stardust' | 'strands' | 'sound' | 'music' | 'voice' | 'waves' | 'breath' | 'dance' | 'chorus' | 'mirror' | 'metal' | 'kiss' | 'love'

export type Pointer = {
  /** on the field right now */
  on: boolean
  x: number; y: number
  /** where it went since the last frame: x, y pairs, at most a cell apart */
  path: number[]
  /** Smoothed pointer speed in CSS pixels per second, independent of playback pace. */
  speed?: number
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
  const press = (x: number, y: number, r: number, amp: number) => {
    for (let yy = Math.max(1, Math.floor(y - r * 2)); yy <= Math.min(h - 2, y + r * 2); yy++) for (let xx = Math.max(1, Math.floor(x - r * 2)); xx <= Math.min(w - 2, x + r * 2); xx++) {
      const g = amp * Math.exp(-((xx - x) ** 2 + (yy - y) ** 2) / (r * r)), i = yy * w + xx
      // both frames, so the water is let go rather than struck
      a[i] -= g; b[i] -= g
    }
  }
  let first = true
  return { ...o, step(dt, t, p) {
    // a long sweep is shared out along its length, so it never floods the field
    const wake = 0.05 / (1 + p.path.length / 14)
    for (let k = 0; k < p.path.length; k += 2) press(p.path[k], p.path[k + 1], Math.max(1.5, 1.9 * S), wake)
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
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        const i = y * w + x, v = a[i]
        const l = x ? -1 : 0, r = x < w - 1 ? 1 : 0, u = y ? -w : 0, d = y < h - 1 ? w : 0
        // the corners count too, or the rings come out square
        const near = a[i + l] + a[i + r] + a[i + u] + a[i + d], far = a[i + l + u] + a[i + r + u] + a[i + l + d] + a[i + r + d]
        b[i] = v + (v - b[i]) * 0.984 + (near * 4 + far - 20 * v) * 0.0235 - v * 0.0006
      }
      ;[a, b] = [b, a]
    }
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = y * w + x, v = a[i]
      const gx = (x < w - 1 ? a[i + 1] : v) - (x ? a[i - 1] : v), gy = (y < h - 1 ? a[i + w] : v) - (y ? a[i - w] : v)
      o.v[i] = 0.92 * clamp(Math.hypot(gx, gy) * 7.5 + Math.abs(v) * 2.4 - 0.05)
      o.lit[i] = 0.35 * clamp((gx + gy) * 4 - 0.2)
      o.hue[i] = 0.1 * Math.sin(v * 5 + (gx + gy) * 3 + x * 0.012 + t * 0.15)
    }
  } }
}

// ── Foil ────────────────────────────────────────────────────────────────
/* Crumpled foil. Every fold leans its own way, so as the light in your hand
   moves, each one slowly catches it and lets it go. */
const foil: Maker = (w, h) => {
  const n = w * h, o = blank(n), S = scaleOf(h), gap = 9.5 * Math.max(0.7, S)
  const nx = new Float32Array(n), ny = new Float32Array(n), id = new Float32Array(n), crease = new Float32Array(n)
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
  return { ...o, step(dt, t, p) {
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

// Each ridge carries the pull sideways along its own length. The near
// ridges run ahead of the horizon, breaking the reflection into flecks.
const waves: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const maxRows = 32, lift = new Float32Array(w * (maxRows + 1))
  const speed = new Float32Array(lift.length)
  return { ...o, shines: true, glare: 0.78, step(dt, t, p) {
    const a = hand(p, dt, 10), { view } = p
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
        const y0 = view.y + view.h * (0.14 + z * z * 0.95 + tide * (0.6 + z))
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
          const light = strength / (1 + 1.2 * d)
          o.hue[i] += (hue - o.hue[i]) * light / (light + o.v[i] + 0.0001)
          o.v[i] = Math.max(o.v[i], clamp(light))
          o.lit[i] = Math.max(o.lit[i], clamp(light * (0.29 + 0.37 * gleam + 0.28 * fold + foam * 0.62)))
        }
      }
    }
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

// A little chorus line. The dancers pass a kick down the row, then
// break formation and jump where the pointer has swept past.
const dance: Maker = (w, h) => {
  const o = blank(w * h)
  const cols = Math.max(1, Math.round(w / 16)), rows = Math.max(1, Math.round(h / 16))
  const crowd = Array.from({ length: cols * rows }, (_, i) => ({
    x: Math.floor((i % cols + 0.5) * w / cols),
    y: Math.floor((Math.floor(i / cols) + 0.62) * h / rows),
    tint: hash(i, 7, 2) * 0.46 - 0.23, style: Math.floor(hash(i, 9, 4) * 3), jump: 0,
    delay: hash(i, 8, 7) * 0.16, solo: 1, inside: false,
  }))
  return { ...o, step(dt, t, p) {
    o.v.fill(0); o.lit.fill(0)
    for (const d of crowd) {
      const near = p.on && Math.abs(p.x - d.x) < 8 && Math.abs(p.y - d.y) < 8
      d.jump = near ? 1 : Math.max(0, d.jump - dt * 1.3)
      for (let k = 0; k < p.path.length && d.jump < 1; k += 2) {
        if (Math.abs(p.path[k] - d.x) < 8 && Math.abs(p.path[k + 1] - d.y) < 8) d.jump = 1
      }
      // Crossing a dancer starts a complete little solo, even on a fast pass.
      if (!d.inside && d.jump === 1 && d.solo > 0.65) d.solo = 0
      d.inside = near
      d.solo = Math.min(1, d.solo + dt / (0.56 + d.delay))
      const flourish = Math.sin(Math.PI * d.solo)
      const beat = t * 1.75 - d.x / 55 + d.y / 76 + d.delay
      const side = Math.floor(beat) % 2 ? -1 : 1
      const high = Math.sin((beat - Math.floor(beat)) * Math.PI)
      const kick = high > 0.62
      const turn = d.style === 1 && flourish > 0.48
      const step = d.style === 2 ? Math.round(2 * Math.sin(TAU * d.solo)) : 0
      const x = d.x + step + (kick && !step ? side : 0)
      const hop = d.style === 0 ? 4 * flourish : d.style === 1 ? 2 * flourish : Math.abs(step) * 0.6
      const y = d.y - Math.round(high * (1 + d.jump) + hop)
      const tint = d.tint + d.jump * 0.1
      const dot = (dx: number, dy: number, light = 0) => {
        const c = x + dx, r = y + dy
        if (c < 0 || r < 0 || c >= w || r >= h) return
        const i = r * w + c
        o.v[i] = 0.87 + d.jump * 0.13; o.lit[i] = light + d.jump * 0.16; o.hue[i] = tint
      }
      // One jumps, one spins through profile, one shuffles sideways.
      const profile = turn && flourish < 0.86, half = profile ? 1 : 2
      for (let dy = -3; dy <= 1; dy++) for (let dx = -half; dx <= half; dx++) {
        if ((dy === -3 || dy === 1) && Math.abs(dx) === half) continue
        if (dy === -1 && (!turn && Math.abs(dx) === 1 || profile && dx === (d.solo < 0.5 ? 1 : -1))) continue
        dot(dx, dy, dy === -3 ? 0.34 : 0.05)
      }
      for (const s of [-1, 1]) {
        if (d.style === 1) dot(s * half, -4)
        if (d.style === 2) dot(s, -4)
        if (profile) { dot(2 * s, 0); dot(s, 2); dot(s, 3); continue }
        const up = step ? s === Math.sign(step) : d.jump > 0.25 || (s === side && kick)
        dot(s * 3, -1); dot(s * 4, up ? -2 : 0, 0.26)
        if (up) dot(s * 4, -3, 0.5)
        const foot = kick && (s === side || d.jump > 0.55)
        dot(s, 2); dot(s * (foot ? 2 : 1), foot ? 2 : 3)
        dot(s * (foot ? 3 : 2), foot ? 1 : 3, 0.32)
      }
      if (d.jump > 0.05) glint(o, w, h, x - side * 5, y - 5, d.jump * high, 1.5, tint)
    }
  } }
}

// Three voices share a phrase. The high one follows the hand first.
// The others arrive a little later, separating on a turn and rejoining at rest.
const chorus: Maker = (w, h) => {
  const o = blank(w * h), span = clamp(w * 0.32, 16, 52)
  const voices = [14, 6, 3.2].map((rate, i) => ({ hand: follow(), rate, part: i - 1 }))
  return { ...o, shines: true, glare: 0.7, step(dt, t, p) {
    const { view } = p, height = view.h, center = view.y + height * 0.5
    o.v.fill(0); o.lit.fill(0); o.hue.fill(0)
    for (const { hand, rate, part } of voices) {
      const a = hand(p, dt, rate)
      for (let x = 0; x < w; x++) {
        const u = x / span + t * 0.2, phase = u * TAU + 0.65 * Math.sin(u * 3.5)
        const near = a.here * Math.exp(-(((x - a.x) / (span * 0.58)) ** 2))
        const phrase = 0.5 + 0.5 * Math.cos(phase + part * 0.65)
        const air = noise(u * 3, t * 0.42, part + 5)
        const pitch = 0.5 + 0.5 * Math.sin(x * (2.4 + part * 0.32) + air * 6 + t * (1.5 + part * 0.2))
        const line = part * (0.08 + 0.045 * Math.sin(phase * 0.72 - t)) + (air - 0.5) * 0.13
        const mid = center + line * height * (1 - 0.75 * near) + near * (a.y - center) * 0.91
        const amp = 1.2 + height * (0.035 + phrase ** 2 * (0.12 + 0.17 * air) + near * 0.13)
        const hue = part * 0.135 + 0.055 * Math.sin(phase * 0.5)
        for (let y = Math.max(0, Math.floor(mid - amp * 2)); y <= Math.min(h - 1, mid + amp * 2); y++) {
          const i = y * w + x, d = Math.abs(y - mid), r = d / amp
          const core = 1 / (1 + d * d * 0.5)
          const grain = 0.77 + hash(x, y, part) * 0.32
          const bar = clamp((0.4 + 0.6 * pitch - r) * 3) * grain
          const v = (0.23 * core + bar * (0.2 + pitch * 0.37) + 0.22 * clamp(1 - r * 0.5) ** 2) * (0.8 + near * 0.4)
          o.hue[i] += (hue - o.hue[i]) * v / (v + o.v[i] + 0.0001)
          o.v[i] = clamp(o.v[i] + v * (1 - o.v[i] * 0.7))
          o.lit[i] = clamp(o.lit[i] + (0.37 * core + 0.27 * pitch * bar) * (0.8 + near * 0.3))
        }
      }
    }
  } }
}

// Curved silvered glass. A reversed, enlarged pointer swims below the
// surface. The glass bends its edges and scatters the light above it.
const mirror: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const frost = Float32Array.from(o.v, (_, i) => hash(i % w, Math.floor(i / w), 51) - 0.5)
  const ripple = Float32Array.from(o.v, (_, i) => noise(i % w * 0.08, Math.floor(i / w) * 0.18) - 0.5)
  return { ...o, shines: true, glare: 0.92, step(dt, t, p) {
    const a = hand(p, dt, 9), { view } = p
    const size = clamp(Math.min(view.w, view.h) * 0.43, 7, 38)
    const mx = view.x * 2 + view.w - 1 - a.x
    const scale = size * (1 + 0.22 * Math.sin(a.y / size * 2))
    for (let y = 0, i = 0; y < h; y++) {
      const seam = Math.sin(y * 0.12 + t * 0.4) + Math.sin(y * 0.24 - t * 0.22) * 0.35
      for (let x = 0; x < w; x++, i++) {
        const ice = ripple[i] + frost[i] * 0.28
        const u = (x + 0.44 * y) / size + ice * 0.13 + seam * 0.06
        const dx = (x - a.x) / size, dy = (y - a.y) / size
        const mist = a.here / (1 + (dx * dx + dy * dy) * 7)
        const facet = Math.sin(u * 5 + t * 0.19 + mist * 3)
        const silver = 0.5 + 0.5 * Math.cos(4 * u + facet * 1.45 - t * 0.27)
        // A signed distance to the two sides of the arrowhead and its stem.
        const v = dy + 0.32 + ice * 0.06
        const r = (mx - x) / scale + 0.18 + seam * 0.07 + ice * 0.11
        const edge = Math.min(Math.max(-r, r - v * 0.91, v - 0.83 + r * 0.51),
          Math.max(Math.abs(r - v * 0.41) - 0.084, v - 1, 0.32 - v))
        const reflection = a.here * clamp(0.55 - edge * scale * 0.45)
        const rim = a.here / (1 + (edge * scale) ** 2)
        const shine = silver ** 7 * (0.46 + ice * 0.2)
        o.v[i] = clamp((0.08 + silver * 0.27 + shine + mist * 0.6) * (1 - reflection * 0.94) + rim * 0.91)
        o.lit[i] = clamp((shine + mist * (0.54 + frost[i] * 0.46)) * (1 - reflection) + rim * 1.2)
        o.hue[i] = 0.053 * facet - 0.075 * rim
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

// Two threads begin at the cleft and meet at the tip. Each remembers
// a different amount of the hand's motion, like two ends of one ribbon.
const love: Maker = (w, h) => {
  const o = blank(w * h), hand = follow()
  const ink = new Float32Array(w * h)
  const tails = [-1, 1].map(side => ({ side, x: w / 2, y: h / 2 }))
  return { ...o, shines: true, glare: 0.76, step(dt, t, p) {
    const a = hand(p, dt, 15), { view } = p
    const r = clamp(Math.min(view.w, view.h) * 0.21, 3, 18)
    const beat = (0.5 + 0.5 * Math.cos(t * 4)) ** 8
    const size = r * (1 + beat * 0.095)
    const fade = Math.exp(-dt * 2.6)
    for (let i = 0; i < ink.length; i++) ink[i] *= fade
    for (const tail of tails) {
      const k = ease(tail.side < 0 ? 10 : 5, dt)
      tail.x += ((view.x + view.w / 2) * (1 - a.here) + a.x * a.here - tail.x) * k
      tail.y += ((view.y + view.h / 2) * (1 - a.here) + a.y * a.here - tail.y) * k
      const steps = Math.ceil(r * 6)
      for (let j = 0; j <= steps; j++) {
        const angle = j / steps * Math.PI
        const curl = Math.sin(angle)
        const cx = tail.x + tail.side * size * curl ** 3
        const cy = tail.y - size * (13 * Math.cos(angle) - 5 * Math.cos(2 * angle) - 2 * Math.cos(3 * angle) - Math.cos(4 * angle)) / 16
        const flare = 0.5 + 0.5 * Math.cos(angle * 2 - t * 4)
        const radius = 1 + r * (0.08 + 0.1 * flare)
        for (let y = Math.max(0, Math.ceil(cy - radius)); y <= Math.min(h - 1, cy + radius); y++) {
          for (let x = Math.max(0, Math.ceil(cx - radius)); x <= Math.min(w - 1, cx + radius); x++) {
            const i = y * w + x, d = ((x - cx) ** 2 + (y - cy) ** 2) / (radius * radius)
            const v = (1 - d) * (0.42 + 0.45 * flare + 0.14 * hash(x, y, 22))
            if (v > ink[i]) { ink[i] = v; o.hue[i] = tail.side * 0.047 + flare * 0.035 }
          }
        }
      }
    }
    for (let i = 0; i < ink.length; i++) {
      o.v[i] = ink[i]
      o.lit[i] = ink[i] ** 3 * 0.85
    }
  } }
}

// A lipstick impression on glass. The two halves press together, then
// the pigment lifts away unevenly, leaving the fine creases visible.
const kiss: Maker = (w, h) => {
  const o = blank(w * h), marks: { x: number; y: number; time: number; angle: number }[] = []
  let entered = false, number = 0
  return { ...o, shines: true, glare: 0.55, step(_, t, p) {
    const size = clamp(Math.min(p.view.w, p.view.h) * 0.19, 4, 15)
    if (p.on) {
      const last = marks.at(-1)
      if (!entered || !last || Math.hypot(p.x - last.x, p.y - last.y) > size * 1.9) {
        marks.push({ x: p.x, y: p.y, time: t, angle: hash(++number, 6, 0) * 1.1 - 0.55 })
        if (marks.length > 7) marks.shift()
      }
    }
    entered = p.on
    while (marks.length && t - marks[0].time > 3 && (!p.on || marks.length > 1)) marks.shift()
    o.v.fill(0); o.lit.fill(0)
    for (const m of marks) {
      const age = t - m.time, held = p.on && m === marks.at(-1)
      const press = 1 - Math.exp(-age * 14), fade = held ? 1 : clamp(1.3 - age * 0.44)
      const c = Math.cos(m.angle), s = Math.sin(m.angle), r = size * (0.78 + press * 0.22)
      for (let y = Math.max(0, Math.floor(m.y - size)); y <= Math.min(h - 1, m.y + size); y++) {
        for (let x = Math.max(0, Math.floor(m.x - size)); x <= Math.min(w - 1, m.x + size); x++) {
          const u = ((x - m.x) * c + (y - m.y) * s) / r, v = ((y - m.y) * c - (x - m.x) * s) / r
          const i = y * w + x, grain = hash(x, y, 42), taper = 1 - u * u
          const lip = v + 0.075 * Math.cos(u * 5) * taper
          const width = taper * (lip < 0 ? 0.25 + 0.2 * Math.sin(u * 5) ** 2 : 0.44)
          const fold = noise(u * 32 + v * u * 6, v * 2, m.x)
          const ink = clamp((width - Math.abs(lip)) * r * 1.5) * clamp(Math.abs(lip) * r - (1 - press) * 2)
          const pigment = clamp(fade * (0.56 + 0.54 * fold + grain * 0.28) - 0.28 * (1 - grain))
          const strength = ink * pigment * press
          if (strength <= o.v[i]) continue
          o.v[i] = strength
          o.lit[i] = strength * (0.1 + 0.55 * grain ** 6 + (1 - press) * 0.64)
          o.hue[i] = 0.035 * (fold + v)
        }
      }
    }
  } }
}

export const SIMS: Record<SecretMotion | GlistenMotion, Maker> = { puddle, foil, aurora, glisten, sheen, rays, stardust, strands, sound, music, voice, waves, breath, dance, chorus, mirror, metal, love, kiss }
