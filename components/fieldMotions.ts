/* The canvases behind the secret words.

   Each one is a small simulation on the field's own grid, in square cells.
   Every frame it fills three numbers per cell and the engine paints them with
   the same tiles, sizes and paper as everything else:

     v     how strongly the cell is lit, 0..1 (size and opacity of the tile)
     hue   where it sits in the rainbow, in turns
     lit   how close it is to white, 0..1 */

export type SecretMotion = 'puddle' | 'foil' | 'aurora'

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

export const SIMS: Record<SecretMotion, Maker> = { puddle, foil, aurora }
