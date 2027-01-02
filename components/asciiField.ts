import { treatments } from './treatments'
import { arithmetic, type Operator } from './arithmetic'
import { monsterField } from './monster'
import { createLamps } from './lamps'
import { createSurface, createTears, createFlock } from './fieldSurface'
import { createBugs, createDisplacement } from './fieldMaps'
import { fieldPlayback } from './fieldPlayback'
import { LARGE_SLICES, LARGE_TYPE, MAXXING } from './maxxing'
import { SIMS, type GlistenMotion, type Maker, type Pointer, type SecretMotion, type Sim } from './fieldMotions'

export type Render = 'glyphs' | 'tiles' | 'cipher' | 'letters'
export type Motion = 'breathe' | 'trickle' | 'geometric' | 'lightning' | 'brush' | SecretMotion | GlistenMotion
export type Hover  = 'mono' | 'rainbow'
/** The cursor's light on tiles + breathe: one pool, or slices that slide past each other. */
export type Shape = 'sun' | 'slices' | 'twinkle'

/** Imperative hooks for driving the field from outside (pixel coords). Only the
 *  cursor-driven motions read the field, so pair this with e.g. motion="brush". */
export type CanvasApi = {
  glow: (x: number, y: number, w: number, h: number, int: number) => void
  line: (x0: number, y0: number, x1: number, y1: number, int: number) => void
}

type Box = { x: number; y: number; w: number; h: number }
export type Region = Box & { hidden?: Box }

export interface FieldProps {
  operator?: Operator
  monster?: boolean
  lamps?: boolean
  displace?: boolean
  inline?: boolean
  /** Rain falls and water ripples by themselves, and lightning strikes for a few seconds. Nothing ever draws without the cursor. */
  rain?: boolean
  chars?: string
  trailMode?: boolean
  breathe?: boolean
  lightMode?: boolean
  /** Hex tint for the glyphs/tiles. Defaults to the theme ink. */
  color?: string
  /** glyphs: unicode chars. tiles: soft grainy squares. cipher: numbers and symbols that scramble
   *  constantly. letters: a hidden message that reads where it's lit. */
  render?: Render
  /** breathe: slow noise field. trickle: rain running down from the cursor.
   *  geometric: threads tied between the points the cursor passes. lightning: bolts strike out from the cursor.
   *  brush: an inked bristle stroke that follows the cursor. confetti: one burst of `hues` from the bottom corners. */
  motion?: Motion | 'confetti'
  /** How many times confetti pops each time it is asked for. */
  goes?: number
  /** Cursor glow: same colour family, or hue-cycling. */
  hover?: Hover
  /** The highlight color, when it should not be a brighter version of `color`. */
  accent?: string
  /** The colors a rainbow hover goes through, as '#hex,#hex', instead of the ones next to `color`. */
  hues?: string
  /** Show `color` as it is, for one somebody named, instead of as vivid as the page can take. */
  exact?: boolean
  /** What the cursor's light looks like on tiles + breathe. */
  shape?: Shape
  /** Text laid across the grid for the letters render (wrapped at word boundaries, repeated to fill). */
  message?: string
  /** Paints every frame from scratch, with the drops over a background that stays. Otherwise frames fade into each other, and pale colors go gray. */
  crisp?: boolean
  /** Every tile takes its color from the whole rainbow, which drifts across the field. 'lit' is only the light the cursor makes, over tiles in `color`, and it goes out when the cursor stops. */
  spectrum?: boolean | 'lit' | 'mixed' | 'red'
  /** Faster motion with extra light between the sun's rays. */
  hard?: boolean
  /** A number or a mark written over and over across the cipher render, instead of scrambling. */
  repeat?: string
  /** How bright the field sits when the cursor has never touched it, 0..1. The
   *  cursor motions only light what you draw on, so a small band needs a higher
   *  floor than a full-screen one or it reads as empty. */
  rest?: number
  /** How large each cell is, 1 being the usual size. */
  zoom?: number
  /** How far apart the cells are, 1 being the usual distance. What is drawn in them stays the same size. */
  apart?: number
  /** A letter standing in the middle of the field, which leaves a thin edge around it. */
  letter?: { text: string; font: string }
  apiRef?: { current: CanvasApi | null }
  /** An opaque sheet the reflected pointer should stay clear of. */
  cover?: { current: HTMLElement | null }
  /** The part of the canvas that's actually on screen, in CSS px. Cells
   *  outside it aren't drawn, and the cursor's reach is sized to it. */
  // `hidden` is a part of the region that something opaque covers
  region?: { current: Region | null }
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255; g /= 255; b /= 255
  const max = Math.max(r, g, b), min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h / 6, s, l]
}
function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  h = ((h % 1) + 1) % 1
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q
  const f = (t: number) => { t = ((t % 1) + 1) % 1; return t < 1/6 ? p + (q - p) * 6 * t : t < 1/2 ? q : t < 2/3 ? p + (q - p) * (2/3 - t) * 6 : p }
  return [Math.round(f(h + 1/3) * 255), Math.round(f(h) * 255), Math.round(f(h - 1/3) * 255)]
}
function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? h.split('').map(c => c + c).join('') : h, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

type Drop = { x: number; y: number; vx: number; vy: number; int: number; hot: number; ph: number; life: number }

/* Drawing tens of thousands of characters one by one is what makes a big field
   slow. The graphics card draws them all in one go: a list of where each one
   goes and which sprite it is, painted on one hidden canvas that every field
   on the page shares, and copied from there. Null where a browser can't. */
type Painter = { lost: boolean; upload: (atlas: HTMLCanvasElement) => WebGLTexture; forget: (texture: WebGLTexture) => void; paint: (sheet: WebGLTexture, list: Float32Array, count: number, size: { w: number; h: number; cellW: number; cellH: number; spriteW: number; spriteH: number; atlasW: number; atlasH: number }) => HTMLCanvasElement }
let sharedPainter: Painter | null | undefined
function painterFor(): Painter | null {
  if (sharedPainter === undefined || sharedPainter?.lost) sharedPainter = makePainter()
  return sharedPainter
}
function makePainter(): Painter | null {
  const page = document.createElement('canvas')
  const gl = page.getContext('webgl2', { alpha: true, antialias: false, depth: false, premultipliedAlpha: true, failIfMajorPerformanceCaveat: true })
  if (!gl) return null
  const program = gl.createProgram()!
  for (const [type, source] of [[gl.VERTEX_SHADER, `#version 300 es
    in vec4 item; uniform vec2 page, cell; out vec2 at; flat out vec2 sprite;
    void main() {
      // half a pixel more on every side, for the soft edge
      vec2 corner = vec2(gl_VertexID & 1, gl_VertexID >> 1);
      at = corner * (cell + 1.0) - 0.5;
      sprite = item.zw;
      vec2 spot = (item.xy + at) / page * 2.0 - 1.0;
      gl_Position = vec4(spot.x, -spot.y, 0.0, 1.0);
    }`], [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    in vec2 at; flat in vec2 sprite; uniform vec2 cell, size, sheetSize; uniform sampler2D sheet; out vec4 color;
    void main() {
      // how much of this pixel the cell covers, so cells between pixels meet without a seam
      vec2 cover = clamp(min(at + 0.5, cell) - max(at - 0.5, 0.0), 0.0, 1.0);
      vec2 inside = clamp(at / cell * size, vec2(0.5), size - 0.5);
      color = texture(sheet, (sprite + inside) / sheetSize) * cover.x * cover.y;
    }`]] as const) {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    gl.attachShader(program, shader)
  }
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null
  gl.useProgram(program)
  const uniform = (name: string) => gl.getUniformLocation(program, name)
  const [pageAt, cellAt, sizeAt, sheetAt] = ['page', 'cell', 'size', 'sheetSize'].map(uniform)
  const item = gl.getAttribLocation(program, 'item')
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
  gl.enableVertexAttribArray(item)
  gl.vertexAttribPointer(item, 4, gl.FLOAT, false, 0, 0)
  gl.vertexAttribDivisor(item, 1)
  gl.enable(gl.BLEND)
  gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
  const painter: Painter = {
    lost: false,
    upload(atlas) {
      const sheet = gl.createTexture()!
      gl.bindTexture(gl.TEXTURE_2D, sheet)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, atlas)
      for (const [name, value] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, name, value)
      return sheet
    },
    forget: sheet => gl.deleteTexture(sheet),
    paint(sheet, list, count, { w, h, cellW, cellH, spriteW, spriteH, atlasW, atlasH }) {
      if (page.width !== w || page.height !== h) { page.width = w; page.height = h }
      gl.viewport(0, 0, w, h)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.bindTexture(gl.TEXTURE_2D, sheet)
      gl.uniform2f(pageAt, w, h)
      gl.uniform2f(cellAt, cellW, cellH)
      gl.uniform2f(sizeAt, spriteW, spriteH)
      gl.uniform2f(sheetAt, atlasW, atlasH)
      gl.bufferData(gl.ARRAY_BUFFER, list.subarray(0, count * 4), gl.STREAM_DRAW)
      gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, count)
      return page
    },
  }
  page.addEventListener('webglcontextlost', () => { painter.lost = true })
  return painter
}

/** What can change while a field is running. */
export type Colors = Pick<FieldProps, 'displace' | 'color' | 'lightMode' | 'exact' | 'accent' | 'hues' | 'spectrum' | 'hard'>

export function startField(canvas: HTMLCanvasElement, renew: () => void, {
  inline, operator, monster, lamps, displace, rain, chars: charsStr, trailMode = false, breathe: breatheProp = false,
  lightMode = false, color, render = 'glyphs', motion = 'breathe', hover = 'mono',
  accent, hues, spectrum, hard, crisp, message, shape = 'sun', exact, repeat, rest: restLevel = 0.05, zoom = 1, apart = 1, letter, apiRef, cover, region,
}: FieldProps) {
  const container = canvas.parentElement
  if (!container) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const onLost = (e: Event) => { e.preventDefault(); setTimeout(renew, 200) }
  canvas.addEventListener('contextlost', onLost)
  canvas.addEventListener('contextrestored', renew)
  // the back/forward cache can hand back a page whose canvas no longer draws
  const onShow = (e: PageTransitionEvent) => { if (e.persisted) renew() }
  window.addEventListener('pageshow', onShow)
  // and a check, for browsers that drop the context without saying so
  const watch = setInterval(() => {
    const c = ctx as CanvasRenderingContext2D & { isContextLost?: () => boolean }
    if (c.isContextLost?.()) renew()
  }, 2000)

  const cipher = render === 'cipher'
  const letters = render === 'letters'
  const glyphs = render === 'glyphs' || cipher || letters
  const tiles = !glyphs
  const MESSAGE = (message || 'Defne Genç. Stanford CS, human-AI interaction.').replace(/\s+/g, ' ').trim()
  const breathe = breatheProp
  const water = motion !== 'breathe'   // every cursor-driven motion renders from the field
  const web = motion === 'geometric'
  const brush = motion === 'brush'
  const lightning = motion === 'lightning'
  const human = motion === 'human'
  const confetti = motion === 'confetti'
  const sunlight = motion === 'rays' || motion === 'godRays'
  const makeSim = SIMS[motion as SecretMotion | GlistenMotion] as Maker | undefined
  let sim: Sim | null = null
  let strikeAcc = 0, nextStrike = 0.1
  // how much longer lightning strikes by itself, in seconds
  const STORM = 5
  // the page says so when it already played, and only its canvas is new
  const over = canvas.dataset.over !== undefined
  let storm = over ? 0 : STORM
  // whether it plays by itself right now. Told to stop, it only answers the cursor
  let alone = !!rain, still = false
  let flash = 0
  const slices = shape === 'slices' && tiles && breathe
  const twinkle = shape === 'twinkle' && cipher
  // Maxxing is read from the canvas on every frame, like the pace, so a word that grows into it carries on
  const maxxing = slices ? LARGE_SLICES : cipher && !makeSim && (brush || breathe) ? LARGE_TYPE : MAXXING[motion]
  // how far along it is, and how much larger and faster that makes things right now. One is the plain word
  let swell = 0, grow = 1, hurry = 1, cellGrow = 1
  const enlarged = () => canvas.dataset.max !== undefined
  const rainbow = hover === 'rainbow' && repeat !== '<3'
  // "soft" = the breathe/water family (vs. the legacy trail/default looks)
  const soft = breathe || water

  const written = cipher && repeat ? repeat + (repeat.length > 1 ? ' ' : '') : ''
  // a canvas in one color that is drawn on with the cursor
  const drawn = brush && shape === 'twinkle'
  const noteBrush = /[♪♫]/.test(written)
  // what the canvas says back in words, like wut dee or who’s there
  const phrase = repeat === 'ha' || /^[a-z’ ]{3,}$/.test(repeat ?? '')
  const chars = written ? written.split('') : cipher
    ? (charsStr && (inline || !/[▓▒░]/.test(charsStr)) ? charsStr : '0123456789/&*.#$%+=<>').split('')
    : letters
    ? Array.from(new Set(MESSAGE.split('')))
    : charsStr
    ? charsStr.split('')
    : (trailMode || soft)
      ? '·:|¦I'.split('')
      : ' .:-=+*#%@'.split('')

  // Color scheme based on mode
  // A charcoal tile keeps the edges of an initial visible on black paper.
  const dark = 10
  const HUE_TONES = inline ? 12 : 56
  type RGB = [number, number, number]
  const WHITE: RGB = [255, 255, 255]
  let redInk = false
  let bgR = 0, bgG = 0, bgB = 0, chR = 0, chG = 0, chB = 0, hue = 0, satBase = 0, litBase = 0, mono: RGB = [0, 0, 0], tones: RGB[] = []
  // the whole color wheel. Green goes soft, where it would be neon, and on paper yellow and cyan go deeper, where they would be too pale to see
  function wheel(at: number): RGB {
    if (spectrum === 'red') {
      const level = 0.5 + 0.5 * Math.cos(at * Math.PI * 2)
      return [Math.round((lightMode ? 126 : 168) + 87 * level), 4, 16]
    }
    if (spectrum === 'mixed') {
      // Hold each color for a little while, with a narrow blend in between.
      const other = hue > 0.26 && hue < 0.79 ? [255, 53, 68] : [72, 105, 255]
      const mix = Math.max(0, Math.min(1, 0.5 - Math.cos(at * Math.PI * 2)))
      return [chR + (other[0] - chR) * mix, chG + (other[1] - chG) * mix, chB + (other[2] - chB) * mix]
    }
    const green = Math.max(0, Math.min(1, (0.17 - Math.abs(at - 0.35)) / 0.06))
    const pale = Math.max(0, 1 - Math.abs(at - 0.14) / 0.09, 1 - Math.abs(at - 0.5) / 0.1)
    return hslToRgb(at, 0.85 - 0.4 * green, lightMode ? 0.54 - 0.07 * pale : 0.68)
  }
  const wheelAt = (nx: number, ny: number) => nx * 0.9 + ny * 0.5 - time * 0.05
  function mixColors() {
    bgR = lightMode ? 244 : dark
    bgG = lightMode ? 242 : dark
    bgB = lightMode ? 236 : dark
    // Primary char color (light mode: dark ink; dark mode: off-white), or a tint.
    /* On black, a pastel swatch pops on its own. On cream it does not: both are
       light, so the tiles vanish. Light mode therefore pushes saturation hard
       and holds lightness in a mid band, which makes the hue read as vivid
       colour against the paper rather than as a paler shade of it. */
    const rawTint = color ? hexToRgb(color) : null
    redInk = !!rawTint && rawTint[0] > 2 * (rawTint[1] + rawTint[2])
    const tint = rawTint && (lightMode || inline || exact)
      ? (() => {
          const [h, sa, l] = rgbToHsl(...rawTint)
          // only the palest on cream and the darkest on black move at all, or they couldn't be seen
          if (exact) return hslToRgb(h, sa, lightMode ? Math.min(l, 0.84) : Math.max(l, 0.3))
          if (!lightMode) return hslToRgb(h, sa, Math.max(0.56, l))
          // green turns neon long before any other color does
          const green = h > 0.2 && h < 0.48
          return hslToRgb(h, Math.min(1, sa * (green ? 1 : 1.5)), Math.max(0.42, Math.min(l, 0.56)))
        })()
      : rawTint
    chR = tint ? tint[0] : lightMode ? 26  : 232
    chG = tint ? tint[1] : lightMode ? 25  : 230
    chB = tint ? tint[2] : lightMode ? 24  : 224
    ;[hue, satBase, litBase] = rgbToHsl(chR, chG, chB)

    // Tone palette: 0 = base, 1 = mono highlight (same family, brighter and a
    // touch more saturated), 2.. = HUE_TONES hue-rotated tones for rainbow hover.
    // fine steps, so neighbouring cells differ by a shade instead of a band
    mono = spectrum === 'red' ? (lightMode ? [118, 0, 7] : [255, 36, 35]) : accent
      ? hexToRgb(accent)
      : tint
      ? hslToRgb(hue, Math.min(1, satBase * 1.15), lightMode ? litBase * 0.5 : litBase + (1 - litBase) * 0.55)
      : lightMode ? [0, 0, 0] : [255, 255, 255]
    // Hand-drawn notes stand out from the symbols twinkling on their own.
    const stroke = noteBrush && !accent && spectrum !== 'red' ? hslToRgb((hue + 0.29) % 1, 0.86, lightMode ? 0.4 : 0.78) : mono
    tones = [[chR, chG, chB], stroke]
    if (displace || charsStr === '01!?' || spectrum && (!confetti || spectrum === 'mixed' || spectrum === 'red')) for (let i = 0; i < HUE_TONES; i++) tones.push(wheel(i / HUE_TONES))
    // The pieces use their own palette even with a single-color hover.
    else if (rainbow || confetti) {
      // Keep muted dark palettes soft even at the brightest part of a stroke.
      const muted = satBase < 0.5 && (!lightMode && !inline || satBase > 0.2)
      const sat = muted ? satBase : Math.max(0.65, satBase)
      const lit = lightMode ? Math.min(litBase, 0.45) : muted ? litBase : Math.max(litBase, 0.7)
      /* A closed loop, so the last tone meets the first and the cycle never
         jumps. Narrower arc than before: the hue drifts around the swatch
         rather than touring the whole wheel. */
      const stops = hues?.split(',').map(hexToRgb)
      for (let i = 0; i < HUE_TONES; i++) {
        if (stops && confetti) { tones.push(stops[i % stops.length]); continue }
        if (stops) {
          const at = i / HUE_TONES * stops.length, from = stops[Math.floor(at)], to = stops[(Math.floor(at) + 1) % stops.length]
          tones.push(from.map((v, k) => Math.round(v + (to[k] - v) * (at % 1))) as [number, number, number])
          continue
        }
        const t = (i / HUE_TONES) * Math.PI * 2
        if (drawn) {
          /* What the cursor draws goes a good way around from the canvas, or it
             would be one more shade of it. Yellow goes toward pink, since the
             other way is green on yellow. On light paper pink goes toward violet,
             since yellow is hard to see there. */
          const away = hue > 0.04 && hue < 0.3 || lightMode && (hue > 0.85 || hue <= 0.04) ? -1 : 1, to = (hue + away * (0.21 + 0.07 * Math.sin(t)) + 1) % 1
          tones.push(hslToRgb(to, 0.92, (lightMode ? 0.47 : 0.72) + Math.cos(t) * 0.04))
          continue
        }
        // a stroke that passes through green goes soft there, where it would be neon
        const at = hue + Math.sin(t) * 0.17, green = Math.max(0, Math.min(1, (0.17 + (slices ? 0.03 : 0) - Math.abs(at - 0.35)) / 0.06))
        tones.push(hslToRgb(at, sat + (Math.min(sat, 0.38) - sat) * green, lit + Math.cos(t) * 0.05))
      }
    }
  }
  mixColors()

  // Variants per render: tiles are pre-rendered at TILE_VARIANTS sizes. Four
  // steps made the breathe visibly stair-step, so the ramp is much finer now.
  const TILE_VARIANTS = 12
  const nVariants = tiles ? TILE_VARIANTS : chars.length
  let grain = new Float32Array(0)
  let cidx  = new Uint8Array(0)   // cipher: current char per cell; letters: fixed char per cell

  // Water: drops deposit into an intensity field that decays into trails.
  // `hot` marks cells lit by cursor-born drops so they take the highlight tone.
  let field = new Float32Array(0)
  let hotf  = new Float32Array(0)
  let drops: Drop[] = []

  // Web: anchor points dropped along the cursor's path, silk threads between neighbours
  type Node = { x: number; y: number }
  type Thread = { a: number; b: number; born: number; ph: number }
  let nodes: Node[] = []
  let threads: Thread[] = []
  const lastNode = { x: -1e9, y: -1e9 }
  const mouseCell = { c: -1, r: -1 }

  // Brush: the last point, where the stroke has reached (m) and how wide it is, in cell widths
  let pen: { x: number; y: number; mx: number; my: number; w: number; time: number } | null = null

  /* Cursor pool radii are in pixels, which on a phone covers most of a short
     band and hides the shape of the effect. Scale them with the canvas. */
  let reach = 1
  let cursorScale = 1
  // a phone shows a small piece of the canvas, where the same speed looks rushed
  let calm = 1
  let width: number, height: number, rows: number, cols: number
  let cellW: number, cellH: number
  // Run the phase backward while keeping elapsed time positive for springs and fades.
  let time = 0, direction = 1
  const remember = canvas.dataset.reverse !== undefined && (confetti || lightning || web || brush ||
    ['machine', 'createPrint', 'puddle', 'dewy', 'juicy', 'voice', 'human', 'space', 'wishes', 'texts', 'typing', 'feed', 'doomscroll', 'broken', 'overload'].includes(motion))
  const history = () => remember ? fieldPlayback(!!letter, confetti || lightning) : undefined
  let rewind: ReturnType<typeof history>
  let last = performance.now()
  const mouse = { x: -1000, y: -1000 }
  let animId: number
  const between = (a: number, b: number) => a + Math.random() * (b - a)

  // Glyph atlas: every variant pre-rendered at LEVELS opacities per tone, so
  // the hot loop is drawImage, not fillText.
  /* Atlas budget. Safari on iOS refuses canvases past a few thousand pixels a
     side and charges the full backing store against the tab's memory, so this
     has to stay small: stacking tones down the Y axis at devicePixelRatio 3
     produced a 16,000px-tall surface and killed the tab.

     Tones now run along X beside the variants, and both axes are clamped by
     dropping the opacity resolution and then the pixel ratio until they fit. */
  const MAX_SIDE = 4096
  // Total pixels too: three of these sit on the page, and a 4096x3744 atlas each
  // (60MB) is what slowed whole browsers on retina screens.
  const MAX_AREA = 2_600_000
  let LEVELS = 48
  const pixelRatio = () => Math.min(window.devicePixelRatio || 1, inline ? 3 : 2)
  let dpr = pixelRatio()
  const atlas = document.createElement('canvas')
  let spriteW = 0, spriteH = 0
  // Tones wrap onto extra bands when one row would pass MAX_SIDE; clamping
  // instead cut off the last tones and left transparent holes in the hover colour.
  let perRow = tones.length
  const layout = () => {
    perRow = Math.max(1, Math.min(tones.length, Math.floor(MAX_SIDE / (Math.ceil(cellW * dpr) * nVariants))))
  }

  function fitAtlas() {
    LEVELS = inline ? 16 : 48
    dpr = pixelRatio()
    for (;;) {
      layout()
      const w = Math.ceil(cellW * dpr) * nVariants * perRow
      const h = Math.ceil(cellH * dpr) * LEVELS * Math.ceil(tones.length / perRow)
      if (w <= MAX_SIDE && h <= MAX_SIDE && w * h <= MAX_AREA) return
      if (LEVELS > 12) LEVELS = Math.floor(LEVELS / 2)
      else if (dpr > 1) dpr = 1
      else return          // nothing left to give; the clamp below caps it
    }
  }

  // the sprites of one frame: where each goes, and which it is
  let list = new Float32Array(0), listed = 0
  let sheet: { owner: Painter; texture: WebGLTexture } | null = null
  function dropSheet() {
    if (sheet && !sheet.owner.lost) sheet.owner.forget(sheet.texture)
    sheet = null
  }
  function flush() {
    // small fields are quick enough as they are
    const painter = listed > 10_000 ? painterFor() : null, ratio = canvas.width / width
    if (painter && !painter.lost) {
      if (sheet?.owner !== painter) sheet = { owner: painter, texture: painter.upload(atlas) }
      for (let i = 0; i < listed * 4; i += 4) { list[i] *= ratio; list[i + 1] *= ratio }
      const page = painter.paint(sheet.texture, list, listed, { w: canvas.width, h: canvas.height, cellW: cellW * ratio, cellH: cellH * ratio, spriteW, spriteH, atlasW: atlas.width, atlasH: atlas.height })
      ctx!.drawImage(page, 0, 0, width, height)
    } else for (let i = 0; i < listed * 4; i += 4) ctx!.drawImage(atlas, list[i + 2], list[i + 3], spriteW, spriteH, list[i], list[i + 1], cellW, cellH)
    listed = 0
  }

  /* ░, ▒ and ▓ drawn as dots instead of type, so the cells meet and leave no
     lines between them. Each fills some of every four dots. */
  const SHADES: Record<string, number[]> = { '░': [0], '▒': [0, 3], '▓': [0, 1, 3] }
  function shade(to: CanvasRenderingContext2D, char: string, left: number, top: number, w: number, h: number, pixel: number) {
    const dot = Math.max(1, Math.round(w / pixel / 7)) * pixel
    for (let y = 0; y * dot < h; y++) for (let x = 0; x * dot < w; x++) {
      if (SHADES[char].includes(x % 2 + y % 2 * 2)) to.fillRect(left + x * dot, top + y * dot, Math.min(dot, w - x * dot), Math.min(dot, h - y * dot))
    }
  }
  // type can grow this much before it runs into the next cell
  const fuller = Math.min(1.2, 1 / apart)
  const tileSize = (cell: number, gutter: number, frac: number) => Math.min(cell, (cell / apart - gutter) * frac)
  // Large cells are few, and too large to keep a sprite of every shade
  const direct = () => cellW > 40 || cellGrow > 1
  function buildAtlas() {
    dropSheet()
    if (direct()) return
    fitAtlas()
    spriteW = Math.ceil(cellW * dpr)
    spriteH = Math.ceil(cellH * dpr)
    layout()
    const bands = Math.ceil(tones.length / perRow)
    atlas.width = Math.min(MAX_SIDE, spriteW * nVariants * perRow)
    atlas.height = Math.min(MAX_SIDE, spriteH * LEVELS * bands)
    const a = atlas.getContext('2d')!
    const fontSize = Math.max(8, cellH * fuller * ((trailMode || soft) ? 0.9 : 0.8)) * dpr
    a.font = `400 ${fontSize}px "Fragment Mono", monospace`
    a.textAlign = 'center'
    a.textBaseline = 'middle'
    for (let tone = 0; tone < tones.length; tone++) {
      const [r, g, b] = tones[tone]
      const rgba = (al: number) => `rgba(${r}, ${g}, ${b}, ${al})`
      for (let l = 0; l < LEVELS; l++) {
        const alpha = (l + 1) / LEVELS
        const y0 = (Math.floor(tone / perRow) * LEVELS + l) * spriteH
        for (let c = 0; c < nVariants; c++) {
          const x0 = ((tone % perRow) * nVariants + c) * spriteW
          if (tiles) {
            // Soft square: size grows with variant, 1px gutter keeps the grid visible
            a.fillStyle = rgba(alpha)
            const frac = 0.45 + 0.55 * (c / (TILE_VARIANTS - 1))
            const w = tileSize(spriteW, 2 * dpr, frac), h = tileSize(spriteH, 2 * dpr, frac)
            if (inline) {
              a.fillRect(x0 + Math.round((spriteW - w) / 2), y0 + Math.round((spriteH - h) / 2), Math.round(w), Math.round(h))
            } else {
              a.fillRect(x0 + (spriteW - w) / 2, y0 + (spriteH - h) / 2, w, h)
            }
          } else if (inline && SHADES[chars[c]]) {
            a.fillStyle = rgba(alpha)
            const w = Math.round(spriteW / Math.max(1, apart)), h = Math.round(spriteH / Math.max(1, apart))
            shade(a, chars[c], x0 + ((spriteW - w) >> 1), y0 + ((spriteH - h) >> 1), w, h, 1)
          } else {
            a.fillStyle = rgba(alpha)
            a.fillText(chars[c], x0 + spriteW / 2, y0 + spriteH / 2)
          }
        }
      }
    }
  }

  let shimmer = 0
  function glyph(charIdx: number, opacity: number, tone: number, px: number, py: number) {
    // what the cursor lights up is a quarter of the wheel ahead. Straight across, the two would mix to gray
    if ((spectrum === true || spectrum === 'mixed') && !confetti) tone = rainbowTone(wheelAt(px / width, py / height) + (tone ? 0.25 : 0))
    if (exact || spectrum === true && lightMode) opacity = 1 - (1 - opacity) ** 2   // thin paint would let the page through and change it
    if (shimmer) {
      // Leave saturated reds at their original intensity, including hover ink.
      const [r, g, b] = tones[tone]
      if (r < 4 * (g + b) || !r) opacity += shimmer * (shimmer > 0 ? 1 - opacity : opacity)
    }
    const l = Math.min(LEVELS - 1, Math.max(0, Math.round(solid(opacity) * LEVELS) - 1))
    const sx = ((tone % perRow) * nVariants + charIdx) * spriteW
    const sy = (Math.floor(tone / perRow) * LEVELS + l) * spriteH
    // a cell the size of a stamp or a screen is drawn directly, there are only a few
    if (direct()) {
      const [r, g, b] = tones[tone], frac = 0.45 + 0.55 * (charIdx / (TILE_VARIANTS - 1))
      ctx!.fillStyle = `rgba(${r}, ${g}, ${b}, ${(l + 1) / LEVELS})`
      const w = tiles ? tileSize(cellW, 2, frac) : cellW / Math.max(1, apart), h = tiles ? tileSize(cellH, 2, frac) : cellH / Math.max(1, apart)
      if (tiles) ctx!.fillRect(px - w / 2, py - h / 2, w, h)
      else if (inline && SHADES[chars[charIdx]]) shade(ctx!, chars[charIdx], px - w / 2, py - h / 2, w, h, 1 / dpr)
      else {
        ctx!.font = `400 ${cellH * fuller * 0.9}px "Fragment Mono", monospace`
        ctx!.textAlign = 'center'
        ctx!.textBaseline = 'middle'
        ctx!.fillText(chars[charIdx], px, py)
      }
      return
    }
    const at = listed++ * 4
    list[at] = px - cellW / 2; list[at + 1] = py - cellH / 2; list[at + 2] = sx; list[at + 3] = sy
  }

  function resize(keep = false) {
    const were = { cols, rows, field, hotf }
    width = container!.offsetWidth
    height = container!.offsetHeight
    const ratio = pixelRatio()
    canvas.width = Math.round(width * ratio)
    canvas.height = Math.round(height * ratio)
    ctx!.scale(ratio, ratio)
    // small cells, so the field reads as texture on a big monitor too
    // at its largest one cell is the whole canvas
    const fine = motion === 'wheat' || motion === 'grass' || motion === 'juicy' || motion === 'dewy' || motion === 'writer'
    const targetCW = Math.min(width || Infinity, zoom * cellGrow * apart * (motion === 'createPrint' ? 6 : motion === 'growth' || motion === 'creativity' || motion === 'insanity' ? 4 : fine ? 5 : cipher || letters || tiles ? 7 : trailMode ? 8 : 6))
    // Keep large monitors from multiplying per-frame sprite work without limit.
    const baseCellH = tiles ? targetCW : targetCW * ((trailMode || soft) ? 1.5 : 1.4)
    // only the visible part costs anything, so size the budget to it
    const vis = region?.current
    const area = vis ? vis.w * vis.h : width * height
    const densityScale = Math.min(1.3, Math.max(1, Math.sqrt(area / (targetCW * baseCellH * (makeSim ? 14000 : 9000)))))
    cols = Math.max(1, Math.round(width / (targetCW * densityScale)))
    cellW = width / cols
    cellH = tiles ? cellW : cellW * ((trailMode || soft) ? 1.5 : 1.4)
    // Let the last column clip instead of stretching every tiny sprite to fit.
    if (inline) {
      cellW = Math.round(targetCW * ratio) / ratio
      cellH = Math.round(baseCellH * ratio) / ratio
      cols = Math.max(1, Math.ceil((width - 3) / cellW))
    }
    // a last row that would show as a sliver is left out
    rows = Math.max(1, Math.ceil((height - (inline ? 3 : 0)) / cellH))
    canvas.dataset.row = String(cellH)
    const phone = window.matchMedia('(max-width: 860px)').matches
    cursorScale = phone ? 0.55 : 1; calm = phone ? 0.6 : 1
    const rw = vis ? vis.w : width, rh = vis ? vis.h : height
    reach = Math.max(0.35, Math.min(0.6, Math.min(rw, rh * 1.6) / 900)) * cursorScale
    const n = cols * rows
    grain = new Float32Array(n)
    // a cell under the cursor can be drawn twice
    list = new Float32Array(direct() ? 0 : (n + cols) * 8)
    listed = 0
    cidx  = new Uint8Array(n)
    for (let i = 0; i < n; i++) {
      const c = i % cols, r = (i / cols) | 0
      const h = Math.sin(c * 12.9898 + r * 78.233) * 43758.5453
      const f = h - Math.floor(h)
      grain[i] = f - 0.5
      cidx[i]  = written ? (c + r * 3) % chars.length : Math.floor(Math.random() * chars.length)
    }
    if (letters) {
      // Lay the message out like text: wrap at word boundaries, a 2-cell margin, a blank row
      // between repeats, and repeat until the grid is full. Spaces map to the ' ' glyph.
      const space = chars.indexOf(' ')
      cidx.fill(space)
      const words = MESSAGE.split(' ')
      const margin = 2, maxW = cols - margin * 2
      let r = 1, c = 0, wi = 0
      while (r < rows) {
        const w = words[wi % words.length]
        if (wi > 0 && wi % words.length === 0) { r += 2; c = 0; if (r >= rows) break }
        if (c + w.length > maxW) { r += 1; c = 0; if (r >= rows) break; continue }
        for (let k = 0; k < w.length; k++) { const idx = chars.indexOf(w[k]); if (idx >= 0) cidx[r * cols + margin + c + k] = idx }
        c += w.length + 1
        wi++
      }
    }
    pen = null
    fallAt = new Float32Array(cols); sunk = new Int32Array(cols); slip = new Float32Array(cols)
    rewind = history()
    field = new Float32Array(n)
    hotf  = new Float32Array(n)
    // the same strokes, in larger or smaller cells
    if (keep) for (let i = 0; i < n; i++) {
      const j = Math.floor((((i / cols) | 0) + 0.5) * were.rows / rows) * were.cols + Math.floor((i % cols + 0.5) * were.cols / cols)
      field[i] = were.field[j]; hotf[i] = were.hotf[j]
    }
    nodes = []; threads = []; lastNode.x = -1e9
    // confetti only falls once, so what is in the air stays there
    drops = confetti ? drops.map(d => ({ ...d, x: d.x * cols / were.cols, y: d.y * rows / were.rows })) : []
    if (cols !== were.cols) { heaps = []; piled = !shower && !goes && !drops.length }
    if (slices) cutStrips()
    buildAtlas()
    if (letter && width && height) clearLetter()
    if (makeSim) startSim(ratio)
  }

  // ── Maxxing ──────────────────────────────────────────────────────────
  /* Which point of the simulation each cell shows, and the resampled field.
     The columns and the rows are looked up apart, so a frame costs one pass. */
  const near = maxxing.how === 'camera'
  let colAt = new Float32Array(0), rowAt = new Float32Array(0), closeUp: Float32Array[] = []
  function anchor(x: number, y: number, w: number, h: number): [number, number] {
    const [ax, ay] = maxxing.at ?? [0.5, 0.5], sheet = maxxing.lanes && ptr.cover
    if (!sheet) return [w * ax, h * ay]
    const across = (a: number, b: number, at: number, end: number) => at < (a + b) / 2 ? a / 2 : (b + end) / 2
    // the margins at the sides, or above and under the paper on a phone
    return sheet.x > w * 0.12 ? [across(sheet.x, sheet.x + sheet.w, x, w), h * ay] : [w * ax, across(sheet.y, sheet.y + sheet.h, y, h)]
  }
  /** From a point on the canvas to the one in the simulation that is drawn there, in cells. */
  function seen(x: number, y: number, w = cols, h = simRows): [number, number] {
    if (!near || grow === 1) return [x, y]
    const [ax, ay] = anchor(x, y, w, h)
    return [ax + (x - ax) / grow, ay + (y - ay) / grow]
  }
  function aim(w: number, h: number) {
    if (colAt.length !== w) colAt = new Float32Array(w)
    if (rowAt.length !== h) rowAt = new Float32Array(h)
    for (let c = 0; c < w; c++) colAt[c] = Math.max(0, Math.min(w - 1.001, seen(c, h / 2, w, h)[0]))
    for (let r = 0; r < h; r++) rowAt[r] = Math.max(0, Math.min(h - 1.001, seen(w / 2, r, w, h)[1]))
  }
  function magnify(from: Float32Array, slot: number, w: number, h: number, turns = 0) {
    if (!near || grow === 1) return from
    const out = closeUp[slot]?.length === from.length ? closeUp[slot] : closeUp[slot] = new Float32Array(from.length)
    for (let r = 0, i = 0; r < h; r++) {
      const y = rowAt[r] | 0, fy = rowAt[r] - y, down = y < h - 1 ? w : 0
      for (let c = 0; c < w; c++, i++) {
        const x = colAt[c] | 0, fx = colAt[c] - x, j = y * w + x, right = x < w - 1 ? 1 : 0
        const p = from[j], q = from[j + right], s = from[j + down], t = from[j + down + right]
        // a hue that jumps, or an empty cell, has nothing in between
        const apart = turns ? Math.max(p, q, s, t) - Math.min(p, q, s, t) > turns : Math.min(p, q, s, t) < 0
        out[i] = apart ? from[j + (fx > 0.5 ? right : 0) + (fy > 0.5 ? down : 0)] : (p + (q - p) * fx) * (1 - fy) + (s + (t - s) * fx) * fy
      }
    }
    return out
  }
  function swellUp(sec: number) {
    const want = enlarged() ? 1 : 0
    if (swell === want) return
    // what had already played plays once more, larger. What is still going carries on
    if (!swell && want && canvas.dataset.over !== undefined) {
      delete canvas.dataset.over
      storm = STORM; shower = true
      if (sim?.duration) { simClock = 0; sim = createSim(); rewind = history() }
    }
    swell = gentle || Math.abs(want - swell) < 0.004 ? want : swell + (want - swell) * (1 - Math.exp(-sec * 4))
    grow = (cursorScale < 1 && maxxing.phone || maxxing.scale) ** swell
    hurry = gentle ? 1 : (maxxing.speed ?? 1) ** swell
    if (maxxing.how !== 'cells') return
    // a handful of steps, since every one lays the whole grid out again
    const step = grow ** (swell === want ? 1 : Math.round(swell * 6) / 6 / swell)
    if (Math.abs(step - cellGrow) > 0.01) { cellGrow = step; resize(true) }
  }
  /** How thick a mark is, for the canvases that draw themselves larger. */
  const nib = () => maxxing.how === 'own' ? grow : 1

  // ── Falling ──────────────────────────────────────────────────────────
  /* What falls is what is there. Characters and tiles come down their columns,
     and take along what the cursor drew on them. A picture comes down whole,
     out at the bottom and in again at the top. Confetti falls by itself. */
  let fallen = 0, pull = 0
  /* Frames usually fade into each other, which would smear what falls into
     stripes. So then each one is wiped, and painted as strongly as the fading
     ones add up to. This is how much of the last frame goes, before and now. */
  let fades = 1, wipes = 1
  function solid(alpha: number) {
    if (wipes === fades) return alpha
    const sum = alpha / (1 - (1 - fades) * (1 - alpha))
    return sum * wipes / (1 - (1 - wipes) * sum)
  }
  // for each column: how far it fell in rows, the whole ones among them, and what is left
  let fallAt = new Float32Array(0), sunk = new Int32Array(0), slip = new Float32Array(0)
  const GAP = 5   // rows of quiet between the end of a picture and its beginning
  const wrap = (x: number, n: number) => ((x % n) + n) % n
  const chance = (c: number) => { const h = Math.sin(c * 127.1 + 3.7) * 43758.5453; return h - Math.floor(h) }
  function sink(c: number, by: number) {
    const way = by > 0 ? 1 : -1, first = way > 0 ? 0 : rows - 1
    for (let n = 0; n !== by; n += way) {
      const end = (rows - 1 - first) * cols + c, char = cidx[end], rough = grain[end]
      for (let k = rows - 1; k > 0; k--) {
        const i = (way > 0 ? k : rows - 1 - k) * cols + c, from = i - way * cols
        field[i] = field[from]; hotf[i] = hotf[from]; cidx[i] = cidx[from]; grain[i] = grain[from]
      }
      sunk[c] += way
      const i = first * cols + c
      field[i] = 0; hotf[i] = 0; grain[i] = rough
      cidx[i] = written ? wrap(c + (first - sunk[c]) * 3, chars.length) : char
    }
  }
  function stepFall(sec: number) {
    const on = canvas.dataset.fall !== undefined && !confetti
    if (!on && !pull || !sec) return
    // it lets go, and then it is off
    pull = on ? pull + (1 - pull) * (1 - Math.exp(-sec * 2.5)) : Math.max(pull, 0.4)
    const step = (on ? direction : 1) * Math.max(5, Math.min(22, rows / 7)) * pull * sec * (gentle ? 0.35 : 1)
    const before = fallen
    fallen += step
    if (sim) {
      // when it is over, the picture first comes back to where it was
      if (!on && Math.floor(fallen / (rows + GAP)) !== Math.floor(before / (rows + GAP))) fallen = pull = 0
      return
    }
    let moving = false
    const shifts = drops.length ? new Int8Array(cols) : null
    for (let c = 0; c < cols; c++) {
      if (!on && !slip[c]) continue
      const own = chance(c)
      // loose characters fall at their own speeds. Words stay together, and tiles nearly do
      fallAt[c] += step * (written ? 1 : cipher ? 0.55 + own * 0.95 : 1 + 0.4 * Math.sin(fallen * 0.12 + own * Math.PI * 2))
      const by = Math.floor(fallAt[c]) - sunk[c]
      if (by) { sink(c, by); if (shifts) shifts[c] = by }
      if (by && !on) fallAt[c] = sunk[c]
      slip[c] = fallAt[c] - sunk[c]
      moving ||= slip[c] > 0
    }
    if (shifts) for (const d of drops) d.y += shifts[Math.round(d.x)] ?? 0
    if (!on && !moving) pull = 0
  }

  // ── Trickle ──────────────────────────────────────────────────────────
  function spawnTrickle(x: number, y: number, int: number, hot: number) {
    if (drops.length > 7000) return
    drops.push({ x, y, vx: 0, vy: 9 + Math.random() * 26, int, hot, ph: Math.random() * Math.PI * 2, life: Infinity })
  }

  function deposit(idx: number, int: number, hot: number) {
    if (int > field[idx]) field[idx] = int
    if (hot > hotf[idx]) hotf[idx] = hot
  }

  function stepDrops(dt: number) {
    const sec = dt / 60
    // A click outside the field can start rain without a pointer over the canvas.
    if (alone) {
      const view = region?.current
      const span = (view?.w ?? width) / cellW
      const edge = ((view?.y ?? 0) + (direction < 0 ? (view?.h ?? height) - cellH : 0)) / cellH
      const count = Math.floor(span * sec * (inline ? 1.1 : 0.55) + Math.random())
      for (let n = 0; n < count; n++) {
        spawnTrickle((view?.x ?? 0) / cellW + Math.random() * span, edge, 0.92, 0.8)
      }
    }
    if (mouseCell.c >= 0) for (let k = 0; k < 2; k++) if (Math.random() < 0.7) {
      spawnTrickle(mouseCell.c + (Math.random() - 0.5) * 5 * cursorScale, mouseCell.r + (Math.random() - 0.5) * 2 * cursorScale, 0.75 + Math.random() * 0.25, 1)
    }
    const k = Math.pow(0.9, dt), kh = Math.pow(0.93, dt)
    for (let i = 0; i < field.length; i++) { field[i] *= k; hotf[i] *= kh }
    // Advance drops; crawl = speed pulses, tiny sideways drift; deposit along the path
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]
      const crawl = 0.55 + 0.45 * Math.sin(time * 6 + d.ph)
      const y0 = d.y
      d.y += direction * d.vy * crawl * sec
      if (Math.random() < 0.06) d.x += (Math.random() - 0.5) * 1.2
      const c = Math.round(d.x)
      if (c >= 0 && c < cols) {
        for (let r = Math.max(0, Math.ceil(Math.min(y0, d.y))); r <= Math.min(rows - 1, Math.floor(Math.max(y0, d.y))); r++) deposit(r * cols + c, d.int, d.hot)
        const rh = Math.round(d.y)
        if (rh >= 0 && rh < rows) deposit(rh * cols + c, Math.min(1, d.int + 0.15), d.hot)
      }
      if (d.y >= rows || (direction < 0 && d.y < 0) || c < 0 || c >= cols) drops.splice(i, 1)
    }
  }

  // ── Confetti ─────────────────────────────────────────────────────────
  // it pops from the bottom corners, all of it comes down, and then it is over until it is asked for again
  let shower = !over, goes = 0, nextGo = 0, piled = false, tossed = { c: -1, r: -1 }
  let heaps: number[][] = []
  function stepConfetti(dt: number) {
    const sec = dt / 60, fall = 3 + rows * 0.2, pull = rows * 1.1, small = Math.max(0, Math.min(1, (40 - rows) / 20)), enough = Math.min(1400, Math.ceil(cols * rows * (0.03 + 0.3 * small)))
    const piece = (x: number, y: number, vx: number, vy: number) => drops.push({ x, y, vx, vy, int: 0.95, hot: Math.floor(Math.random() * HUE_TONES), ph: Math.random() * Math.PI * 2, life: 0.8 + Math.random() * 0.5 })
    // congrats x3 pops three times, one after the other
    if (shower) { shower = false; goes = Number(canvas.dataset.goes) || 1; nextGo = 0 }
    if (goes && !still && (nextGo -= sec) <= 0) {
      goes--
      nextGo = 0.9
      // asked for again and again, it doesn't pile up forever
      // larger pieces cover more, so there are fewer of them
      if (drops.length < enough * 3) for (let n = 0; n < enough / nib() ** 1.3; n++) {
        const left = n % 2 === 0
        piece(left ? 0 : cols - 1, rows - 1, (left ? 1 : -1) * cols * Math.random() ** 0.7 * 0.62, -Math.sqrt(2 * pull * rows) * (0.45 + Math.random() * 0.55))
      }
    }
    // on a small canvas the pieces land in a heap, deeper in some places than others
    const room = (col: number, heap: number[]) => small > 0 && heap.length < 2.2 * small + Math.sin(col * 0.9) + Math.sin(col * 2.3)
    if (piled) for (let col = 0; col < cols; col++) for (const heap = heaps[col] ??= []; room(col, heap);) heap.push(1 + Math.floor(Math.random() * HUE_TONES))
    piled = false
    // the cursor tosses a few as it moves
    if (mouseCell.c >= 0 && (mouseCell.c !== tossed.c || mouseCell.r !== tossed.r) && drops.length < enough * 2 && Math.random() < 0.5 * dt) piece(mouseCell.c, mouseCell.r, (Math.random() - 0.5) * 30, -Math.random() * 26)
    tossed = { ...mouseCell }
    field.fill(0); hotf.fill(0)
    for (let i = drops.length - 1; i >= 0; i--) {
      const d = drops[i]
      d.vy = Math.min(fall * d.life, d.vy + pull * sec)
      d.vx *= Math.pow(0.985, dt)
      d.x += (d.vx + Math.sin(time * 5 + d.ph) * 3) * sec
      d.y += d.vy * sec
      const col = Math.max(0, Math.min(cols - 1, Math.round(d.x))), heap = heaps[col] ??= []
      if (d.y >= rows - 1 + nib() - (d.vy > 0 ? heap.length : 0)) {
        if (room(col, heap)) heap.push(1 + d.hot)
        drops.splice(i, 1)
        continue
      }
      // a piece turns as it falls: flat it is two cells wide, on its side it is one
      const turn = Math.sin(time * 11 * d.life + d.ph), c = Math.round(d.x), r = Math.round(d.y)
      const size = nib(), across = Math.round((turn > 0 && rows > 40 ? 2 : 1) * size), tall = Math.round(size)
      for (let n = 0; n < tall; n++) for (let k = 0; k < across; k++) if (r - n >= 0 && r - n < rows && c + k >= 0 && c + k < cols) {
        field[(r - n) * cols + c + k] = 0.62 + 0.38 * Math.abs(turn)
        hotf[(r - n) * cols + c + k] = 1 + d.hot
      }
    }
    heaps.forEach((heap, c) => heap.forEach((tone, n) => {
      const i = (rows - 1 - n) * cols + c
      field[i] = 1; hotf[i] = tone
    }))
  }

  // light in every color goes out once the cursor stops
  const lead = () => mouse.x > -999 && (spectrum !== 'lit' || motion === 'dizzy' || idle < 0.6) ? mouse : null

  // ── Web ──────────────────────────────────────────────────────────────
  function stepWeb(from = lead()) {
    // Drop an anchor every few cells of travel; tie it to its nearest neighbours
    const at = { x: from ? Math.floor(from.x / cellW) : -1, y: from ? Math.floor(from.y / cellH) : -1 }
    if (at.x >= 0 && Math.hypot(at.x - lastNode.x, at.y - lastNode.y) > Math.min(6, cols / 5)) {
      lastNode.x = at.x; lastNode.y = at.y
      const idx = nodes.push({ x: at.x, y: at.y }) - 1
      const near = nodes.slice(0, idx).map((n, j) => ({ j, d: Math.hypot(n.x - at.x, n.y - at.y) }))
        .filter(o => o.d < 45 * cursorScale).sort((p, q) => p.d - q.d).slice(0, 3)
      if (idx > 0 && !near.some(o => o.j === idx - 1)) near.push({ j: idx - 1, d: 0 })
      for (const o of near) threads.push({ a: o.j, b: idx, born: time, ph: Math.random() * Math.PI * 2 })
      if (nodes.length > 260) {
        // retire the oldest anchor and everything tied to it
        nodes.shift(); lastNode.x -= 0
        threads = threads.filter(t => t.a !== 0 && t.b !== 0).map(t => ({ ...t, a: t.a - 1, b: t.b - 1 }))
      }
    }
    // Silk: redrawn every frame. Light surges along each thread on its own, the whole
    // web breathes slowly, and the cursor passing over it sends an extra pulse.
    for (let k = 0; k < threads.length; k++) {
      const t = threads[k]
      const A = nodes[t.a], B = nodes[t.b]
      drawSilk(A.x, A.y, B.x, B.y, t.born, t.ph)
    }
    // dew on the anchors
    for (const n of nodes) if (n.x >= 0 && n.x < cols && n.y >= 0 && n.y < rows) deposit(n.y * cols + n.x, 0.85, 0)
    threads = threads.filter(t => (time - t.born) / 0.009 / 60 < 55)
  }

  function drawSilk(ax: number, ay: number, bx: number, by: number, born: number, ph: number) {
    const age = (time - born) / 0.009 / 60          // seconds
    const strength = age > 40 ? Math.max(0, 1 - (age - 40) / 15) : 1
    if (strength <= 0) return
    const breatheP = 0.5 + 0.5 * Math.sin(time * 1.6 + ph)
    const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))))
    for (let s2 = 0; s2 <= steps; s2++) {
      const f = s2 / steps
      const c = Math.round(ax + (bx - ax) * f), r = Math.round(ay + (by - ay) * f)
      if (c < 0 || c >= cols || r < 0 || r >= rows) continue
      const surge = 0.5 + 0.5 * Math.sin(f * 9 - time * 6 + ph)
      const near = mouseCell.c >= 0 ? Math.max(0, 1 - Math.hypot(c - mouseCell.c, r - mouseCell.r) / (16 * cursorScale)) : 0
      deposit(r * cols + c, (0.22 + surge * 0.32 + breatheP * 0.14 + near * 0.45) * strength, 1)
    }
  }

  // ── Lightning ────────────────────────────────────────────────────────
  function bolt(x0: number, y0: number, x1: number, y1: number, int: number, depth: number) {
    // midpoint displacement; branches peel off at random midpoints
    const pts: [number, number][] = [[x0, y0], [x1, y1]]
    let disp = Math.hypot(x1 - x0, y1 - y0) * 0.22
    for (let it = 0; it < 5; it++) {
      for (let i = pts.length - 1; i > 0; i--) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i]
        const mx = (ax + bx) / 2 + (Math.random() - 0.5) * disp
        const my = (ay + by) / 2 + (Math.random() - 0.5) * disp
        pts.splice(i, 0, [mx, my])
        if (depth < 2 && Math.random() < 0.08) {
          const a = Math.atan2(by - ay, bx - ax) + (Math.random() < 0.5 ? 0.7 : -0.7)
          const len = Math.hypot(x1 - x0, y1 - y0) * (0.2 + Math.random() * 0.3)
          bolt(mx, my, mx + Math.cos(a) * len, my + Math.sin(a) * len, int * 0.55, depth + 1)
        }
      }
      disp *= 0.5
    }
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i]
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))))
      for (let s2 = 0; s2 <= steps; s2++) {
        const c = Math.round(ax + (bx - ax) * s2 / steps), r = Math.round(ay + (by - ay) * s2 / steps)
        const thick = nib() * (depth ? 0.5 : 1), side = Math.floor(thick / 2)
        for (let y = r - side; y < r - side + Math.max(1, Math.round(thick)); y++) for (let x = c - side; x < c - side + Math.max(1, Math.round(thick)); x++) if (x >= 0 && x < cols && y >= 0 && y < rows) deposit(y * cols + x, int, 1)
      }
    }
  }

  function stepLightning(dt: number) {
    const sec = dt / 60
    const k = Math.pow(0.84, dt)
    for (let i = 0; i < field.length; i++) { field[i] *= k; hotf[i] *= k }
    flash *= k
    if (mouseCell.c < 0) {
      // by itself it strikes from the top for a few seconds, and then it waits for the cursor
      if (!alone || storm <= 0) return
      // as often on a phone as anywhere else
      storm -= sec / calm / (Number(canvas.dataset.pace) || 1)
      if ((nextStrike -= sec / calm) > 0) return
      nextStrike = 0.35 + Math.random() * 0.5
      const { x, w } = region?.current ?? { x: 0, w: width }
      const side = Math.random() < 0.5 ? 0.04 + Math.random() * 0.3 : 0.66 + Math.random() * 0.3
      const c = (x + w * side) / cellW
      bolt(c, -1, c + (Math.random() - 0.5) * cols * 0.2, rows * (0.6 + Math.random() * 0.5), 0.9, 0)
      flash = Math.min(0.35, flash + 0.08)
      return
    }
    storm = 0
    strikeAcc += sec
    // strikes come in irregular bursts; a fast-moving cursor draws more
    if (strikeAcc > 0.12 + Math.random() * 0.6) {
      strikeAcc = 0
      const n = 1 + (Math.random() < 0.3 ? 1 : 0)
      for (let k2 = 0; k2 < n; k2++) {
        // target: a point on the edge, biased downward
        const side = Math.random()
        const tx = side < 0.6 ? mouseCell.c + (Math.random() - 0.5) * cols * 0.8 : Math.random() < 0.5 ? -2 : cols + 2
        const ty = side < 0.6 ? rows + 2 : Math.random() * rows
        bolt(mouseCell.c, mouseCell.r, mouseCell.c + (tx - mouseCell.c) * cursorScale, mouseCell.r + (ty - mouseCell.r) * cursorScale, 1, 0)
      }
      flash = Math.min(0.35, flash + 0.18)
    }
  }

  // ── Brush ────────────────────────────────────────────────
  function fadeBrush(dt: number) {
    if (pen && performance.now() - pen.time > 50) finishStroke()
    const k = Math.pow(0.996, dt)
    for (let i = 0; i < field.length; i++) { field[i] *= k; hotf[i] *= k }
  }

  /* The pointer reports a handful of points, and joining them with straight
     lines turned a circle into a polygon. Each new point instead bends the
     stroke through the middle of the last two, so loops stay round. Positions
     are in cell widths both ways, or a circle would draw as an oval where the
     cells are tall. */
  function brushPoint(px: number, py: number, time: number) {
    const x = px / cellW, y = py / cellW
    if (!pen) {
      pen = { x, y, mx: x, my: y, w: 2.5 * cursorScale, time }
      ribbon(x - 0.5, y, x, y, x + 0.5, y, pen.w, pen.w)
      return
    }
    const len = Math.hypot(x - pen.x, y - pen.y)
    if (len < 0.4) return
    // slow strokes are broad, quick ones finer, and the width eases between them
    const speed = len * (1000 / 60) / Math.max(1, Math.min(32, time - pen.time))
    const target = Math.max(4, 11 / (1 + speed / 3)) * cursorScale
    const width = pen.w + (target - pen.w) * Math.min(1, len * 0.12)
    const mx = (pen.x + x) / 2, my = (pen.y + y) / 2
    ribbon(pen.mx, pen.my, pen.x, pen.y, mx, my, pen.w, width)
    pen = { x, y, mx, my, w: width, time }
  }

  // the last half step, once the pointer rests or leaves
  function finishStroke() {
    if (!pen || (pen.mx === pen.x && pen.my === pen.y)) return
    ribbon(pen.mx, pen.my, pen.x, pen.y, pen.x, pen.y, pen.w, pen.w)
    pen.mx = pen.x; pen.my = pen.y
  }

  // A curve from a to b, pulled toward the control point k, laid down in bristles.
  const BRISTLES = 13
  function ribbon(ax: number, ay: number, kx: number, ky: number, bx: number, by: number, w0: number, w1: number) {
    const tall = cellH / cellW, bristles = Math.round(BRISTLES * nib())
    w0 *= nib(); w1 *= nib()
    const length = Math.hypot(kx - ax, ky - ay) + Math.hypot(bx - kx, by - ky)
    let turn = Math.abs(Math.atan2(by - ky, bx - kx) - Math.atan2(ky - ay, kx - ax))
    if (turn > Math.PI) turn = 2 * Math.PI - turn
    // the outside of a bend is longer than its middle, so it needs more steps
    const steps = Math.max(1, Math.ceil((length + turn * Math.max(w0, w1) / 2) * 1.5))
    for (let s2 = 0; s2 <= steps; s2++) {
      const t = s2 / steps, u = 1 - t
      let tx = u * (kx - ax) + t * (bx - kx), ty = u * (ky - ay) + t * (by - ky)
      const l = Math.hypot(tx, ty)
      if (l < 1e-6) { tx = bx - ax; ty = by - ay }
      const n = Math.hypot(tx, ty) || 1
      const x = u * u * ax + 2 * u * t * kx + t * t * bx, y = u * u * ay + 2 * u * t * ky + t * t * by
      const w = w0 + (w1 - w0) * t
      for (let b = 0; b < bristles; b++) {
        const off = b / (bristles - 1) - 0.5
        const edge = 1 - Math.abs(off) * 2
        const hb = Math.sin(b * 12.9898) * 43758.5453
        const weight = 0.45 + (hb - Math.floor(hb)) * 0.55
        const ink = Math.min(1, (0.35 + edge * 0.5) * weight + 0.2)
        /* each point of a bristle is shared between the four cells around
           it, by how close it is to each, so strokes come out smooth
           instead of stepping from cell to cell */
        const fx = x - ty / n * off * w - 0.5, fy = (y + tx / n * off * w) / tall - 0.5
        const c0 = Math.floor(fx), r0 = Math.floor(fy), cx = fx - c0, cy = fy - r0
        for (let q = 0; q < 4; q++) {
          const c = c0 + (q & 1), r = r0 + (q >> 1)
          const share = ((q & 1) ? cx : 1 - cx) * ((q >> 1) ? cy : 1 - cy)
          if (share > 0.05 && c >= 0 && c < cols && r >= 0 && r < rows) deposit(r * cols + c, ink * Math.min(1, share * 1.6), 1)
        }
      }
    }
  }

  /* The phase is eased before it is quantised, so tones linger near the ends
     of each sweep instead of ticking past at a constant rate. With the tones
     on a closed loop this reads as breathing rather than cycling. */
  function rainbowTone(phase: number) {
    const t = ((phase % 1) + 1) % 1
    return 2 + (Math.round(t * HUE_TONES) % HUE_TONES)
  }

  /* Where a cell sits in the rainbow: a few slow sine waves at different
     angles and speeds folded together, so the colour pools and swirls
     instead of sweeping across in straight bands, and drifts slowly. */
  function swirl(nx: number, ny: number) {
    // chosen colors sit closer together, so one stroke goes through all of them
    if (hues) return 0.5 * Math.sin(nx * 4.2 + time * 0.12 + ny) + 0.25 * Math.sin(ny * 3 - nx * 2 - time * 0.09) + time * 0.02
    // broad, slow waves: wide pools of colour that drift, no visible bands
    return 0.22 * Math.sin(nx * 1.1 + time * 0.12)
      + 0.18 * Math.sin(ny * 0.9 - time * 0.09 + nx * 0.5)
      + 0.08 * Math.sin((nx - ny) * 1.6 + time * 0.07)
      + time * 0.012
  }

  // Cipher breathe: data rain. Each column runs its own packet down the grid at
  // its own speed, so the field reads as columns of moving text, not noise.
  function cipherPattern(c: number, r: number) {
    const h1 = Math.sin(c * 91.17) * 43758.5453, seed = h1 - Math.floor(h1)
    const speed = 3 + seed * 9
    const head = ((time * speed * 6 + seed * 80) % (rows + 14) + rows + 14) % (rows + 14)
    const behind = head - r
    const trail = behind >= 0 && behind < 12 ? 1 - behind / 12 : 0
    const base = 0.12 + 0.2 * Math.sin(c * 0.6 + time * 0.8) * Math.sin(r * 0.25 - time * 0.5)
    return Math.max(0, Math.min(1, base + trail * trail * 1.1))
  }

  function breatheNoise(nx: number, ny: number) {
    const spatial = Math.sin(nx * 7) * Math.cos(ny * 5) + Math.sin(nx * 13 + ny * 9) * 0.5
    const shimmer = Math.sin(nx * 4 + ny * 6 + time * 0.6) * 0.35 + Math.cos(nx * 9 - ny * 5 + time * 0.5) * 0.2
    return spatial + shimmer
  }

  /* The page prints the letter at 96% of the width, with its ink in the middle.
     The field stops at a thin even edge around it. */
  const clearing = letter ? document.createElement('canvas') : null
  function clearLetter() {
    const c = clearing!.getContext('2d')!
    clearing!.width = canvas.width; clearing!.height = canvas.height
    c.scale(canvas.width / width, canvas.height / height)
    c.font = letter!.font.replace('1em', width * 0.96 + 'px')
    c.textAlign = 'center'
    c.lineJoin = 'round'
    c.lineWidth = width * 0.015 * 2
    const m = c.measureText(letter!.text), x = (width + m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2, y = (height + m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
    c.strokeText(letter!.text, x, y)
    c.fillText(letter!.text, x, y)
  }
  // ── The secret words ─────────────────────────────────────────────────
  /* These want a colour of their own in every cell, more shades than an atlas
     can hold, and drawing the tiles one by one is slow. So every tile is
     written into one image, and only that image is drawn. */
  const shades = new Uint8ClampedArray(256 * 3)
  const plate = document.createElement('canvas')
  let plateCtx: CanvasRenderingContext2D
  let image: ImageData, ink32: Uint32Array
  // for each variant, the pixels it covers (as offsets into the image) and how much
  let stamps: { at: Int32Array; cover: Uint8Array }[] = []
  let simRows = 0, simClock = 0, stampW = 0, stampH = 0
  let idle = 0, glow = 0   // seconds since the cursor last moved, and how much of its rainbow is left
  const softMotion = motion === 'machine' || motion === 'silicon' || motion === 'circuit' || motion === 'feel' || motion === 'soul' || motion === 'alloy' || motion === 'createPrint' || motion === 'wheat' || motion === 'grass' || motion === 'cumulus' || motion === 'growth' || motion === 'creativity' || motion === 'imagination' || motion === 'insanity' || motion === 'explosion' || motion === 'idea' || motion === 'infinity' || motion === 'fog' || motion === 'day' || motion === 'fluffy' || motion === 'dopamine' || motion === 'dream'
  const reduced = (monster || operator || lamps || softMotion || motion === 'matrix' || motion === 'lavaLamp' || motion === 'trippy' || motion === 'kaleidoscope' || motion === 'dizzy' || motion === 'drunk' || motion === 'passing' || motion === 'moon' || motion === 'warmth') && window.matchMedia('(prefers-reduced-motion: reduce)')
  const ptr: Pointer = { on: false, x: 0, y: 0, path: [], alone: !!rain, view: { x: 0, y: 0, w: 0, h: 0 } }
  let trail: number[] = []
  let knot: { x: number; y: number; mx: number; my: number; time: number } | null = null

  // Narrower seams keep the brightest tiles from disappearing into cream paper.
  const pearl = motion === 'music' || motion === 'waves'
  let stampRatio = 1
  function startSim(ratio: number) {
    sim = null
    if (!width || !height) return
    simRows = Math.ceil(height / cellW) + 1
    sim = createSim()
    if (sim.duration && canvas.dataset.over !== undefined) simClock = sim.duration
    ptr.on = false; ptr.path = []; trail = []; knot = null
    // a very large canvas is drawn a little less sharp, so it still moves smoothly
    ratio = Math.min(ratio, Math.sqrt(4e6 / (width * height)))
    stampW = Math.ceil(cellW * ratio); stampH = Math.ceil(cellH * ratio)
    plate.width = cols * stampW; plate.height = (rows + 1) * stampH
    plateCtx = plate.getContext('2d', { willReadFrequently: true })!
    image = plateCtx.createImageData(plate.width, plate.height)
    ink32 = new Uint32Array(image.data.buffer)
    stampRatio = ratio
    buildStamps(ratio)
    mixShades()
  }

  function buildStamps(ratio: number) {
    const gutter = (pearl && lightMode ? 1 : 2) * ratio
    const shapes = document.createElement('canvas')
    // Cache four glow levels so only the crest blooms.
    const count = motion === 'pulse' ? 4 * nVariants : nVariants
    shapes.width = stampW * count; shapes.height = stampH
    const a = shapes.getContext('2d', { willReadFrequently: true })!
    a.font = `${Math.max(8, cellH * fuller * 0.9) * ratio}px "Fragment Mono", monospace`
    a.textAlign = 'center'; a.textBaseline = 'middle'
    for (let c = 0; c < count; c++) {
      if (c >= nVariants) {
        a.shadowBlur = 3.5 * ratio
        a.shadowColor = `rgba(0,0,0,${Math.floor(c / nVariants) / 3})`
      }
      if (tiles) {
        const frac = 0.45 + 0.55 * (c / (TILE_VARIANTS - 1)), tw = tileSize(stampW, gutter, frac), th = tileSize(stampH, gutter, frac)
        a.fillRect(c * stampW + (stampW - tw) / 2, (stampH - th) / 2, tw, th)
      } else a.fillText(chars[c % nVariants], (c + 0.5) * stampW, stampH / 2)
    }
    stamps = Array.from({ length: count }, (_, c) => {
      const { data } = a.getImageData(c * stampW, 0, stampW, stampH), at: number[] = [], cover: number[] = []
      for (let k = 0; k < stampW * stampH; k++) if (data[k * 4 + 3] > 3) {
        at.push(Math.floor(k / stampW) * plate.width + k % stampW)
        cover.push(data[k * 4 + 3])
      }
      return { at: Int32Array.from(at), cover: Uint8Array.from(cover) }
    })
  }

  function mixShades() {
    for (let i = 0; i < 256; i++) {
      if (motion === 'fog' && exact && !spectrum) {
        shades.set(hslToRgb(hue, satBase, lightMode ? Math.min(.40, litBase) : Math.max(.52, litBase)), i * 3)
        continue
      }
      if (motion === 'createPrint' && !spectrum) {
        shades.set(hslToRgb(i / 256, .96, lightMode ? .43 : .56), i * 3)
        continue
      }
      if (spectrum || ((motion === 'creativity' || motion === 'imagination' || motion === 'idea' || motion === 'infinity' || motion === 'fog' || motion === 'dream' || motion === 'day' || motion === 'kaleidoscope') && !exact) || (human || motion === 'space' || motion === 'wishes') && !exact || motion === 'club' || motion === 'disco' || motion === 'godRays' || hard && sunlight) { shades.set(wheel(i / 256), i * 3); continue }
      if (motion === 'lavaLamp') {
        // Red wax heats to yellow. Other dyes brighten within the chosen hue.
        const heat = i / 255
        const red = hue < 0.04 || hue > 0.95
        const at = (hue + (red ? 0.146 * heat : 0) + 1) % 1
        const level = lightMode ? 0.37 + 0.14 * heat : 0.42 + 0.19 * heat
        shades.set(hslToRgb(at, exact ? satBase : 0.99, level), i * 3)
        continue
      }
      if (motion === 'mosaic') {
        const at = (hue + 0.052 * Math.sin(i / 256 * Math.PI * 2) + 1) % 1
        shades.set(hslToRgb(at, exact ? satBase : 0.62, exact ? litBase : lightMode ? 0.47 : 0.71), i * 3)
        continue
      }
      if (motion === 'writer') {
        // Wet and dry strokes use the same ink, including a named color.
        const wet = i >= 128
        const depth = exact ? litBase : lightMode ? 0.38 : 0.72
        const value = wet ? depth + (lightMode ? -depth : 1 - depth) * 0.48 : depth
        shades.set(hslToRgb(hue, exact ? satBase : 0.34, value), i * 3)
        continue
      }
      if (motion === 'love') {
        // The folds occupy the lower part of the palette. Only a held
        // touch reaches the contrasting color at the far end.
        const tint = i / 255, held = Math.max(0, (tint - 0.58) / 0.42)
        const base = exact ? [chR, chG, chB] : hslToRgb(0.897 + 0.17 * Math.min(tint, 0.58), lightMode ? 0.68 : 0.8, lightMode ? 0.52 : 0.67)
        const accent = exact && satBase < 0.1 ? mono : !exact || hue > 0.9 || hue < 0.045 ? [183, 0, 36]
          : hue >= 0.49 && hue < 0.69 ? [255, 246, 0] : hue >= 0.69 ? [255, 17, 140] : mono
        shades.set(base.map((value, k) => value + (accent[k] - value) * held), i * 3)
        continue
      }
      if (motion === 'juicy') {
        // The amber rim picks up mint and lilac reflections as the film tilts.
        const tilt = Math.sin(i / 256 * Math.PI * 2)
        const rim = hslToRgb((hue + 0.044 * tilt + 1) % 1, 0.85, lightMode ? 0.39 : 0.63)
        const pearl = hslToRgb(tilt > 0 ? 0.48 : 0.79, 0.68, lightMode ? 0.38 : 0.76)
        const shine = exact ? 0 : tilt ** 4
        shades.set(rim.map((channel, k) => channel + (pearl[k] - channel) * shine), i * 3)
        continue
      }
      if (motion === 'dewy') {
        // Soft greens with a cooler reflection on the water.
        const at = (hue + 0.09 * Math.sin(i / 256 * Math.PI * 2) + 1) % 1
        shades.set(hslToRgb(at, 0.32, lightMode ? 0.28 : 0.62), i * 3)
        continue
      }
      // Ordinary sunlight stays close to gold. The extra rays use the full wheel above.
      const arc = motion === 'rays' ? 0.028 : motion === 'aurora' ? 0.3 : 0.17
      const at = (hue + Math.sin(i / 256 * Math.PI * 2) * arc + 1) % 1, sat = Math.min(lightMode ? 0.72 : 0.9, Math.max(0.65, satBase))
      const green = Math.max(0, Math.min(1, (0.17 - Math.abs(at - 0.35)) / 0.06))
      const [r, g, b] = hslToRgb(at, sat + (0.38 - sat) * green, lightMode ? Math.max(0.44, Math.min(litBase, 0.5)) : Math.min(0.78, Math.max(litBase, 0.68)))
      shades.set([r, g, b], i * 3)
    }
  }

  /* Points come in a handful at a time. The path bends through the middle of
     each pair, as the brush does, and is cut into steps under a cell long. */
  function trace(px: number, py: number, time: number) {
    const x = px / cellW - 0.5, y = py / cellW - 0.5
    if (!knot) { knot = { x, y, mx: x, my: y, time }; ptr.speed = 0; trail.push(x, y); return }
    const mx = (knot.x + x) / 2, my = (knot.y + y) / 2
    const len = Math.hypot(knot.x - knot.mx, knot.y - knot.my) + Math.hypot(mx - knot.x, my - knot.y)
    if (len < 0.05) return
    if (motion === 'voice' || motion === 'juicy') {
      const ms = Math.max(1, time - knot.time)
      const speed = Math.min(4000, Math.hypot(x - knot.x, y - knot.y) * cellW * 1000 / ms)
      ptr.speed = speed + ((ptr.speed ?? 0) - speed) * Math.exp(-ms / 50)
    }
    // nothing has drawn for a while, so where it went in the meantime no longer matters
    if (trail.length > 2000) trail = []
    const n = Math.ceil(len / 0.8)
    for (let k = 1; k <= n; k++) {
      const t = k / n, u = 1 - t
      trail.push(u * u * knot.mx + 2 * u * t * knot.x + t * t * mx, u * u * knot.my + 2 * u * t * knot.y + t * t * my)
    }
    knot = { x, y, mx, my, time }
  }

  function stamp(variant: number, c: number, r: number, R: number, G: number, B: number, alpha: number) {
    if (exact && spectrum !== 'red' || spectrum === true && lightMode) alpha = 1 - (1 - alpha) ** 2   // thin paint would let the page through and change it
    const { at, cover } = stamps[variant], from = r * stampH * plate.width + c * stampW
    const rgb = (B << 16) | (G << 8) | R, a = Math.min(255, solid(alpha) * 255), full = (rgb | (a << 24)) >>> 0
    for (let k = 0; k < at.length; k++) ink32[from + at[k]] = cover[k] === 255 ? full : (rgb | ((a * cover[k] / 255) << 24)) >>> 0
  }

  // The columns to jump over on a row, where the field is covered.
  function skip(r: number): [number, number] {
    const h = region?.current?.hidden
    if (!h || r * cellH < h.y || (r + 1) * cellH > h.y + h.h) return [-1, -1]
    return [Math.ceil(h.x / cellW), Math.floor((h.x + h.w) / cellW)]
  }

  const gentle = window.matchMedia('(prefers-reduced-motion: reduce)').matches
  // These motions normally paint straight into the renderer's grid. Human
  // takes turns with that grid and blends it like any other simulation.
  function fieldBrush(kind: 'brush' | 'confetti' | 'lightning' | 'slices' | 'geometric' | 'breathe'): Maker {
    return (w, h) => {
      field.fill(0); hotf.fill(0)
      if (kind === 'brush') pen = null
      if (kind === 'geometric') { nodes = []; threads = []; lastNode.x = -1e9 }
      if (kind === 'confetti') { shower = true; drops = []; heaps = []; piled = false }
      if (kind === 'slices') cutStrips()
      const v = new Float32Array(w * h), hue = new Float32Array(w * h), lit = new Float32Array(w * h)
      let strike = 0
      return { v, hue, lit, step(dt, t, p) {
        if (kind === 'brush') brushPoint(p.x * cellW, p.y * cellW, t * 1000)
        if (kind === 'geometric') stepWeb({ x: p.x * cellW, y: p.y * cellW })
        if (kind === 'confetti') stepConfetti(dt * 60)
        if (kind === 'lightning' && t >= strike) {
          bolt(p.x, p.view.y, p.x + between(-0.1, 0.1) * p.view.w, p.y, 1, 0)
          strike = t + between(0.22, 0.48)
        }
        if (kind === 'slices') stepSlices(dt, { x: p.x * cellW, y: p.y * cellH })
        for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
          const j = Math.round(y * cellW / cellH) * cols + x
          if (kind === 'breathe') v[i] = (breatheNoise(x / w, y / h) + 2) / 4
          else if (j < field.length) {
            v[i] = kind === 'slices' ? sliceAt(x, Math.floor(j / cols)) : field[j]
            if (kind === 'confetti') hue[i] = hotf[j] / HUE_TONES
          }
        }
      } }
    }
  }

  function createSim() {
    return makeSim!(cols, simRows, human ? [
      fieldBrush('brush'), fieldBrush('confetti'), fieldBrush('lightning'),
      fieldBrush('slices'), fieldBrush('geometric'), fieldBrush('breathe'),
    ] : undefined)
  }

  function drawSim(dt: number) {
    const vis = region?.current
    ptr.lightMode = lightMode
    if (motion === 'creativity') ptr.noise = breatheNoise
    ptr.view = { x: (vis?.x ?? 0) / cellW, y: (vis?.y ?? 0) / cellW, w: (vis?.w ?? width) / cellW, h: (vis?.h ?? height) / cellW }
    if (maxxing.window && grow > 1) {
      const { x, y, w, h } = ptr.view, [left, top] = seen(x, y), [right, bottom] = seen(x + w, y + h)
      ptr.view = { x: left, y: top, w: right - left, h: bottom - top }
      ptr.close = grow
    }
    const on = !!lead()
    ptr.basement = hard && spectrum === 'red'
    // A tap can start and end between frames. Let it catch the same colors.
    if (motion === 'dizzy' && trail.length) glow = Math.max(glow, 0.55)
    glow += ((on ? 1 : 0) - glow) * (1 - Math.exp(-dt / 60 * (on ? 8 : 2)))
    if ((on || human || motion === 'aurora' || motion === 'imagination' || motion === 'creativity' || motion === 'insanity' || motion === 'explosion' || motion === 'day' || motion === 'kaleidoscope' || motion === 'passing' || motion === 'moon' || motion === 'warmth' || motion === 'disco' || motion === 'mosaic' || motion === 'texts' || motion === 'feed' || motion === 'doomscroll' || motion === 'broken' || motion === 'overload' || motion === 'typing' || motion === 'writer' || ptr.basement) && cover?.current) {
      const sheet = cover.current.getBoundingClientRect(), frame = canvas.getBoundingClientRect()
      ptr.cover = { x: (sheet.x - frame.x) / cellW, y: (sheet.y - frame.y) / cellW, w: sheet.width / cellW, h: sheet.height / cellW }
    }
    ptr.grow = motion === 'insanity' ? nib() * zoom : nib()
    const tall = cellH / cellW
    ptr.rowHeight = tall
    // the hand is where the picture is now, not where it started from
    const shift = (y: number) => fallen ? Math.min(simRows, wrap(y - fallen * tall, (rows + GAP) * tall)) : y
    if (fallen) for (let k = 1; k < trail.length; k += 2) trail[k] = shift(trail[k])
    const x = mouse.x / cellW - 0.5, y = shift(mouse.y / cellW - 0.5)
    if (on) [ptr.x, ptr.y] = seen(x, y); else knot = null
    // the curve stops halfway to the newest point, so finish it: nothing trails behind the cursor
    if (on && trail.length) {
      // A single fast stroke can end well beyond the last midpoint sample.
      if (motion === 'silicon') {
        const a = trail[trail.length-2], b = trail[trail.length-1]
        const steps = Math.ceil(Math.hypot(x-a,y-b))
        for (let i=1; i<steps; i++) trail.push(a+(x-a)*i/steps,b+(y-b)*i/steps)
      }
      trail.push(x, y)
    }
    ptr.on = on
    ptr.hard = hard
    ptr.gentle = gentle
    if (near && grow > 1) for (let k = 0; k < trail.length; k += 2) [trail[k], trail[k + 1]] = seen(trail[k], trail[k + 1])
    ptr.path = trail; trail = []
    // Only the physics needs substeps. Beams can go straight to the new time.
    const beams = motion === 'wheat' || motion === 'grass' || motion === 'cumulus' || motion === 'growth' || sunlight || motion === 'beach' || motion === 'pulse' || motion === 'love'
    const steps = beams ? 1 : Math.min(4, Math.max(1, Math.ceil(dt / 60 / 0.034 - 0.01)))
    const each = beams ? dt / 60 : Math.min(0.034, dt / 60 / steps)
    const elapsed = still ? 0 : each * steps
    const past = rewind?.read(elapsed, !!ptr.reverse)
    const { shines, oil = 0, wheel: round, gathers } = sim!
    if (!past) {
      for (let k = 0; k < steps; k++) {
        if (!still) simClock += (rewind ? 1 : direction) * each
        sim!.step(still && (motion === 'kaleidoscope' || softMotion || motion === 'passing' || motion === 'moon' || motion === 'warmth') ? 0 : each, simClock, ptr)
        ptr.path = []
        ptr.strike = false
      }
      if (rewind && canvas.dataset.over === undefined) rewind.save(elapsed, round ? [sim!.v, sim!.hue, sim!.lit, round] : [sim!.v, sim!.hue, sim!.lit])
    }
    if (near && grow > 1) aim(cols, simRows)
    const large = (cells: Float32Array, slot: number, turns = 0) => magnify(cells, slot, cols, simRows, turns)
    const most = sim!.glare ?? 1
    const v = large(past?.cells[0] ?? sim!.v, 0), hu = large(past?.cells[1] ?? sim!.hue, 1, 0.2 / (1 + oil)), lit = large(past?.cells[2] ?? sim!.lit, 2)
    const turned = past?.cells[3] ?? round, wheel = turned && large(turned, 3, 0.2)
    const folds = sim!.folds && large(sim!.folds, 4), mine = sim!.mine && large(sim!.mine, 5)
    const highlight = spectrum === 'red' ? mono : WHITE
    const vr = region?.current
    const c0 = vr ? Math.max(0, Math.floor(vr.x / cellW) - 1) : 0, c1 = vr ? Math.min(cols, Math.ceil((vr.x + vr.w) / cellW) + 1) : cols
    const r0 = vr ? Math.max(0, Math.floor(vr.y / cellH) - 1) : 0, r1 = vr ? Math.min(rows, Math.ceil((vr.y + vr.h) / cellH) + 1) : rows
    // while it falls the plate hangs between two rows, so it has one more, above the canvas
    const low = Math.floor(fallen), over = fallen ? 1 : 0, last = r1 + over
    ink32.fill(0, r0 * stampH * plate.width, last * stampH * plate.width)
    for (let r = r0; r < last; r++) {
      const at = fallen ? wrap(r - over - low, rows + GAP) : r, own = fallen ? wrap(r - over - low, rows) : r
      const sr = Math.min(simRows - 1, Math.round((at + 0.5) * tall - 0.5))
      const [from, to] = skip(r)
      for (let c = c0; c < c1; c++) {
        if (c >= from && c < to) { c = to - 1; continue }
        const i = own * cols + c
        const j = sr * cols + c
        // the first and the last rows of what falls are ragged
        const there = fallen ? Math.max(0, Math.min(1, (Math.min(at, rows - 1 - at) - chance(c) * 5) / 4)) : 1
        if (v[j] < 0 && there) {
          // Fixed tile sizes and ink keep the resting field completely still.
          if (motion === 'explosion' && sim!.afterimage) {
            const g = grain[i]
            const size = Math.floor((0.48 + 0.26 * g) * TILE_VARIANTS)
            const alpha = (lightMode ? 0.24 : 0.17) + 0.10 * g
            stamp(size, c, r, chR, chG, chB, alpha * sim!.afterimage * there)
          }
          continue
        }
        const ours = spectrum === 'lit' ? mine ? mine[j] * glow : glow : 0   // the cursor's part of the light, which is a rainbow and brighter
        const close = gathers && !rainbow && !spectrum ? mine![j] : 0
        const val = there * Math.min(1, v[j] * (1 + (ours + close) * 0.7)), light = there * Math.min(1, lit[j] + close * v[j] * 0.6)
        if (motion === 'machine') {
          const bit = hu[j] > .5 ? 1 : 0
          if (!spectrum && lit[j] === 0) {
            stamp(bit, c, r, chR, chG, chB, val)
            continue
          }
          const live = lit[j] > 1
          const k = spectrum ? (Math.floor(wheelAt(c / cols, r / rows)*256) & 255)*3 : 0
          const tint = (base: number, i: number, accent: number) => {
            const ink = spectrum ? shades[k+i] : base
            const hot = spectrum || exact ? mono[i] : accent
            return Math.round(ink + (hot - ink)*light)
          }
          const red = tint(chR, 0, lightMode ? 136 : 255)
          const green = tint(chG, 1, lightMode ? 12 : 155)
          const blue = tint(chB, 2, lightMode ? 126 : 250)
          // Reverse video marks the current column. A faint phosphor trail
          // under the written ones keeps the pattern readable at phone size.
          if (live || bit && light > 0) {
            const alpha = live ? 255 : Math.round(light * 59)
            const rgb = live ? (chB << 16) | (chG << 8) | chR : (blue << 16) | (green << 8) | red
            for (let n = 0; n < stampH; n++) {
              const start = (r*stampH+n)*plate.width + c*stampW
              ink32.fill(rgb | (alpha << 24), start, start + stampW)
            }
          }
          stamp(bit, c, r, live ? bgR : red, live ? bgG : green, live ? bgB : blue, live ? 1 : val)
          continue
        }
        if (motion === 'silicon' && !spectrum) {
          if (!val) {
            stamp(2,c,r,chR,chG,chB,.095)
            continue
          }
          const glint = Math.max(0,(light-.68)/.32)
          const k = hu[j]
          const size = Math.min(TILE_VARIANTS-1, Math.floor((.23+val+light*.6)*TILE_VARIANTS))
          const tint = (ink:number, metal:number, reflection:number) => {
            const base = exact ? ink : metal * (lightMode ? .51 : 1)
            const edge = exact ? ink*(lightMode ? .74 : 1) : reflection
            const dye = base + (edge-base)*Math.min(1,light*2)
            return dye + ((lightMode ? 12 : 255)-dye)*glint*(exact ? .58 : 1)
          }
          stamp(size,c,r,tint(chR,132+72*k,lightMode?0:88+108*k),
            tint(chG,173+18*k,lightMode?104:225),tint(chB,226-59*k,lightMode?151:255),
            Math.min(1,val+light*1.14))
          continue
        }
        if (motion === 'createPrint') {
          if (hu[j] < 0) {
            const size = Math.floor((.18 + val) * TILE_VARIANTS)
            stamp(size, c, r, lightMode ? 92 : 141, lightMode ? 89 : 136, lightMode ? 120 : 191, val)
            continue
          }
          const k = (Math.round(hu[j] * 256) & 255) * 3
          const dye = exact && !spectrum
          const tint = (base: number) => base + ((lightMode ? 20 : 255) - base) * light
          const size = Math.min(TILE_VARIANTS - 1, Math.floor((.12 + val) * TILE_VARIANTS))
          stamp(size, c, r, tint(dye ? chR : shades[k]), tint(dye ? chG : shades[k+1]), tint(dye ? chB : shades[k+2]), val)
          continue
        }
        if (motion === 'cumulus' && (hu[j] < 0 || !spectrum)) {
          const size = Math.min(TILE_VARIANTS - 1, Math.floor((.14 + val * .97) * TILE_VARIANTS))
          const ink = lightMode ? 24 : 255
          const mix = exact ? light * .19 : light * .86
          const tone = (channel: number, day: number, night: number) => {
            if (hu[j] < 0) return ink
            const base = exact ? channel : lightMode ? day : night
            return base + (ink - base) * mix
          }
          stamp(size, c, r, tone(chR, 158, 147), tone(chG, 150, 139), tone(chB, 190, 193), val)
          continue
        }
        if ((motion === 'wheat' || motion === 'grass') && !spectrum) {
          const sun = hu[j]
          if (sun < 0) {
            const ink = lightMode ? 24 : 255
            stamp(TILE_VARIANTS - 1, c, r, ink, ink, ink, 1)
            continue
          }
          const size = Math.min(TILE_VARIANTS - 1, Math.floor((.34 + val * .89) * TILE_VARIANTS))
          const mix = (leaf: number, gold: number) => leaf + (gold - leaf) * sun
          if (motion === 'wheat') {
            // The same bent tips catch rose light, with a brighter glint at the end.
            const red = mix(exact ? chR : 208 + 47 * val, lightMode ? 222 : 255)
            const green = mix(exact ? chG : 132 + 101 * val, (lightMode ? 16 : 48) + light * 96)
            const blue = mix(exact ? chB : 18 + 58 * val, (lightMode ? 108 : 153) + light * 70)
            stamp(size, c, r, red, green, blue, Math.min(1, .08 + val * 1.03))
            continue
          }
          const red = exact ? chR : mix(13 + 142 * val, lightMode ? 207 : 255)
          const green = exact ? chG : mix(103 + 145 * val, (lightMode ? 110 : 173) + light * 82)
          const blue = exact ? chB : mix(72, 27 + light * 179)
          stamp(size, c, r, red, green, blue, Math.min(1, .08 + val * 1.03))
          continue
        }
        if (motion === 'growth' && !spectrum) {
          const tone = hu[j], stem = tone < 0
          const size = Math.min(TILE_VARIANTS - 1, Math.floor((.2 + val) * TILE_VARIANTS))
          const tint = (channel: number, bark: number, leaf: number, sun: number) => {
            if (tone === -2) return lightMode ? 24 : 255
            if (exact) {
              // Shade the resolved ink, including explicit red. Only the unmodified plant uses amber.
              const dye = channel * (stem ? .56 : .64 + tone * .36)
              return dye + (255 - dye) * Math.min(.55, lit[j] * .28) * there
            }
            const ink = stem ? bark * (.7 - tone * .37) : leaf
            const flash = Math.max(0, Math.min(1, (lit[j] - 1) * 1.8))
            return ink + light * (sun - ink) + flash * (255 - sun)
          }
          stamp(size, c, r, tint(chR, lightMode ? 60 : 148, 116 + 139 * tone, 255),
            tint(chG, lightMode ? 35 : 82, 15 + 89 * tone * tone, 187),
            tint(chB, lightMode ? 29 : 61, 30 + 62 * tone, 84), val)
          continue
        }
        if (motion === 'beach' && !exact && !spectrum && !lightMode) {
          // Deep blue to turquoise, with white confined to breaking foam.
          const foam = light, white = Math.max(0, Math.min(1, (foam - 0.26) * 1.5))
          const depth = 0.7 + 0.6 * grain[i], tint = hu[j]
          const red = Math.min(1, 0.027 * depth + (0.06 + 0.12 * tint) * val + 0.64 * foam * foam + white * 0.55)
          const green = Math.min(1, 0.075 * depth + (0.78 - 0.27 * tint) * val + 0.49 * foam + 0.33 * white)
          const blue = Math.min(1, 0.15 * depth + (0.74 + 0.25 * tint) * val + 0.4 * foam + 0.24 * white - 0.09 * white * white)
          const peak = Math.max(red, green, blue)
          const size = Math.min(TILE_VARIANTS - 1, Math.floor((0.12 + 0.96 * peak) * TILE_VARIANTS))
          stamp(tiles ? size : cidx[i], c, r, red * 255, green * 255, blue * 255, Math.min(1, 0.64 + 0.52 * peak))
          continue
        }
        let ownR = chR, ownG = chG, ownB = chB, turn = hu[j], fold = 0
        if ((spectrum === 'mixed' && motion === 'pulse') || (spectrum && (motion === 'insanity' || motion === 'sanity'))) {
          const k = (Math.round((turn + 1) * 256) & 255) * 3
          ownR = shades[k]; ownG = shades[k + 1]; ownB = shades[k + 2]
        } else if (spectrum) {
          if (folds && spectrum !== 'lit') fold = folds[j] * there
          // neighboring folds catch different colors
          const at = wheelAt(c / cols, r / rows) + (folds && spectrum !== 'lit' ? (fold - 0.5) * 0.3 : 0), k = Math.floor((at - Math.floor(at)) * 256) * 3
          if (spectrum !== 'lit') { ownR = shades[k]; ownG = shades[k + 1]; ownB = shades[k + 2] }
          turn = at + 0.25 + (wheel ? wheel[j] : hu[j] * oil)
        }
        if (shines) {
          // the sun's own field, tinted where the light is near and white where it lands
          const g = grain[i], base = Math.max(0, Math.min(1, (breatheNoise(c / cols, r / rows) + 2) / 4 + g * 0.22))
          const h = (((turn % 1) + 1) * 256 | 0) & 255
          const near = motion === 'godRays' && !hard ? 0.22 * val : rainbow ? Math.min(1, val * 1.3) : 0
          // on paper, white alone would vanish, so a light first deepens the color around it
          const glare = lightMode ? Math.max(0, Math.min(1, pearl ? (light - 0.24) / 0.58 : (light - 0.14) / 0.42)) : light
          const white = lightMode ? glare * glare * (3 - 2 * glare) : glare
          const depth = lightMode && pearl ? 1 - 0.2 * near : 1
          const mix = (from: number, k: number) => {
            const m = (from + (shades[h * 3 + k] - from) * near) * depth
            return m + (highlight[k] - m) * white * most
          }
          const quiet = Math.max(lightMode ? 0.26 : 0.04, base * (lightMode ? 0.8 : 0.5) + g * 0.1) * (motion === 'club' || motion === 'disco' ? 0.4 : motion === 'feather' ? 0.15 : hard && sunlight ? 0.46 : 1)
          const alpha = Math.min(1, quiet + val * (lightMode ? 0.35 : 0.4) + light * (lightMode ? 0.9 : 0.6))
          stamp(tiles ? Math.min(TILE_VARIANTS - 1, Math.floor(Math.min(1, base + val * 0.45 + light * (lightMode ? 0.9 : 0.5)) * TILE_VARIANTS)) : cidx[i], c, r, mix(ownR, 0), mix(ownG, 1), mix(ownB, 2), alpha)
          continue
        }
        const rest = restLevel * Math.max(0, 1 + grain[i] * 0.6) + fold * fold * 0.32
        const hot = Math.min(1, val * 2.4)
        const size = Math.max(rest * 1.2, val + (val > 0.03 ? grain[i] * 0.08 : 0))
        const alpha = Math.max(rest * 2.1, Math.min(1, val * 0.95 + light * 0.2))
        let R = ownR, G = ownG, B = ownB
        if (hot > 0) {
          let eR = ownR, eG = ownG, eB = ownB
          const wide = rainbow || !!spectrum && !!round
          if (wide) { const h = (((turn % 1) + 1) * 256 | 0) & 255; eR = shades[h * 3]; eG = shades[h * 3 + 1]; eB = shades[h * 3 + 2] }
          const s = wide ? light * (spectrum === 'mixed' ? 0.42 : 0.85) : 0.2 + light * 0.8
          const [wR, wG, wB] = spectrum || human || motion === 'space' || motion === 'wishes' ? highlight : mono
          eR += (wR - eR) * s; eG += (wG - eG) * s; eB += (wB - eB) * s
          if (spectrum === 'lit' && ours < 1) {
            const m = ours, k = 0.2 + light * 0.8
            eR = eR * m + (ownR + (mono[0] - ownR) * k) * (1 - m)
            eG = eG * m + (ownG + (mono[1] - ownG) * k) * (1 - m)
            eB = eB * m + (ownB + (mono[2] - ownB) * k) * (1 - m)
          }
          R += (eR - R) * hot; G += (eG - G) * hot; B += (eB - B) * hot
        }
        // the folds that face the light are nearly white
        const glint = Math.max(0, fold - 0.78) * 2.6
        R += (highlight[0] - R) * glint; G += (highlight[1] - G) * glint; B += (highlight[2] - B) * glint
        if (alpha < 0.015) continue
        if (cipher && !still && Math.random() < (0.003 + val * val * 0.21) * dt) cidx[i] = Math.floor(Math.random() * chars.length)
        const variant = tiles ? Math.min(TILE_VARIANTS - 1, Math.floor(size * TILE_VARIANTS))
          : cipher || letters ? cidx[i] : Math.floor(Math.abs(size * chars.length * 2) % chars.length)
        const bloom = motion === 'pulse' ? Math.round(light * 3) * nVariants : 0
        const symbol = sim!.symbols?.get(j)
        if (symbol) {
          ctx!.font = cellW * 1.9 + 'px "Fragment Mono", monospace'
          ctx!.textAlign = 'center'
          ctx!.textBaseline = 'middle'
          ctx!.fillStyle = `rgba(${R},${G},${B},${Math.min(1, alpha * 1.28)})`
          ctx!.fillText(symbol, (c + 0.5) * cellW, (r + 0.5) * cellH)
        } else stamp(variant + bloom, c, r, R, G, B, alpha)
      }
    }
    plateCtx.putImageData(image, 0, 0, c0 * stampW, r0 * stampH, (c1 - c0) * stampW, (last - r0) * stampH)
    ctx!.drawImage(plate, 0, (fallen - low - over) * cellH, cols * cellW, (rows + 1) * cellH)
  }

  // ── Slices ───────────────────────────────────────────────────────────
  /* The field is cut into strips of uneven height, and each carries its own
     patch of light. The strips at the cursor stay with it and the ones further
     out drift after it, later the further they are. Each slowly changes its
     mind about where it sits, so it never repeats and never jumps. */
  type Strip = { mid: number; x: number; lit: number; half: number; off: number; toHalf: number; toOff: number; tall: number; next: number }
  let strips: Strip[] = []
  let stripOf = new Uint16Array(0)
  const slicesReach = () => 190 * reach * (spectrum === 'lit' ? 1.8 : 1.3) / cellW   // in cells

  function cutStrips() {
    strips = []
    stripOf = new Uint16Array(rows)
    for (let r = 0; r < rows;) {
      // neighbors lean opposite ways, or they line up into one block
      const n = Math.round(between(4, 7)), side = strips.length % 2 ? 1 : -1, off = side * between(0.4, 1), half = between(0.85, 1.5)
      stripOf.fill(strips.length, r, r + n)
      strips.push({ mid: r + n / 2, x: 0, lit: 0, half, off, toHalf: half, toOff: off, tall: between(0.85, 1.1), next: between(0, 5) })
      r += n
    }
  }

  function stepSlices(sec: number, at = lead()) {
    const R = slicesReach()
    const on = !!at
    const mx = at ? at.x / cellW : 0, my = at ? at.y / cellH : 0
    const toward = (rate: number) => 1 - Math.exp(-sec * rate)
    for (const b of strips) {
      if ((b.next -= sec) < 0) { b.next = between(4, 8); b.toOff = Math.sign(b.toOff) * between(0.4, 1); b.toHalf = between(0.85, 1.5) }
      b.off += (b.toOff - b.off) * toward(0.5); b.half += (b.toHalf - b.half) * toward(0.5)
      const far = on ? Math.abs(b.mid - my) / (R * b.tall) : 1
      const want = far < 1 ? 1 - far * 0.6 : 0
      if (want) {
        const goal = mx + b.off * R * (0.4 + far * 0.5)
        if (b.lit < 0.02) b.x = goal
        b.x += (goal - b.x) * toward(11 - far * 8)
      }
      // quick to light, slow to let go
      b.lit += (want - b.lit) * toward(want > b.lit ? 7 : spectrum === 'lit' ? 3 : 2.2)
      if (b.lit < 0.01) b.lit = 0
    }
  }

  // the hand where the strips are, which are seen from closer up
  function handAt() {
    const [x, y] = seen(mouse.x / cellW, mouse.y / cellH, cols, rows)
    return { x: x * cellW, y: y * cellH }
  }
  function sliceAt(c: number, r: number) {
    const b = strips[stripOf[r]]
    if (!b.lit) return 0
    const inside = 1 - Math.abs(c + 0.5 - b.x) / (slicesReach() * b.half)
    return inside > 0 ? b.lit * inside : 0
  }

  // every strip runs through the whole rainbow, and starts at another color than the one above it
  function sliceTone(c: number, r: number) {
    const b = strips[stripOf[r]]
    return rainbowTone((c - b.x) / slicesReach() * 0.4 + stripOf[r] * 0.19 + time * 0.05)
  }

  let take = canvas.dataset.take
  const readBug = cipher && drawn && charsStr === '01!?' ? createBugs() : undefined
  let slide: ReturnType<typeof createDisplacement> | undefined
  const calculate = operator && arithmetic(operator, zoom, apart)
  const beat = monster ? monsterField() : undefined
  const rig = lamps ? createLamps(canvas) : undefined
  const flock = motion === 'originality' ? createFlock() : undefined
  // Accelerate continuous simulations in place. Exclude one-shots, direct
  // manipulation, hard/strobe scenes and effects with discrete timing.
  const continuous = ['breathe','trickle','brush','waves','dream','air','updraft','puddle','sheen','glisten',
    'rain','snow','cumulus','fog','moon','day','passing','warmth','stardust','wishes','space','rays','godRays',
    'beach','cloud','aurora','foil','fluffy','juicy','dewy','strands','breath','infinity','mirror','love'].includes(motion ?? '')
  const accessibility=matchMedia('(prefers-reduced-motion: reduce)')
  let energy=0, px=-1,py=-1,powerTime=0,impulse=0
  // Move whole Binary glyphs before stamping. Other tremor treatments
  // still work on the finished surface, including vibe and vibration.
  const bits = cipher && drawn && charsStr === '01' && !written
  let shiver = '', shiverTime = 0, lastX = -1, lastY = -1
  type Touch = { x: number; y: number; at: number; sign: number }
  const touches: Touch[] = []
  // Keep each short run of digits rigid. Each stop is a held, integer
  // offset from its typeset position, including the last stop at zero.
  function bitJump(c: number, r: number) {
    const band = Math.floor(r / 2)
    const start = (band * 3) % 7
    const block = Math.floor((c + start) / 7)
    const id = Math.imul(1 + block + band * 127, 0x45d9f3b)
    const seed = Math.imul(id ^ (id >>> 16), 0x45d9f3b) >>> 0
    const gap = 1.25 + (seed & 15) * .082
    let age = (shiverTime - ((seed >>> 8) & 31) * .032) % gap
    let sign = seed & 32 ? -1 : 1
    // A stroke starts a fresh burst in each group it crosses.
    for (const tap of touches) {
      const dx = block * 7 - start + 3 - tap.x
      const dy = (band * 2 + .5 - tap.y) * cellH / cellW
      if (dx * dx + dy * dy < 65) {
        age = shiverTime - tap.at
        sign = tap.sign * (seed & 128 ? -1 : 1)
        break
      }
    }
    const beat = .09 + ((seed >>> 15) & 3) * .012
    if (age < 0 || age >= beat * (seed & 64 ? 3 : 2)) return 0
    return sign * (age < beat ? 3 : age < 2 * beat ? -2 : 1)
  }
  const finish = treatments()
  let surface: ReturnType<typeof createSurface> | undefined
  let tears: ReturnType<typeof createTears> | undefined
  let tearKey: string | undefined
  function currentTears() {
    if (tearKey !== canvas.dataset.glitch) {
      tearKey = canvas.dataset.glitch
      tears = tearKey ? createTears() : undefined
    }
    return tears
  }

  function draw() {
    surface?.restore(ctx!)
    const key = bits && /^(shake|shaking|tremor|shiver)#/.test(canvas.dataset.tremor || '') ? canvas.dataset.tremor! : ''
    if (key !== shiver || canvas.dataset.take !== take) {
      shiver = key
      shiverTime = 0
      touches.length = 0
      lastX = lastY = -1
    }
    // the page asked for it again
    if (canvas.dataset.take !== take) {
      rewind = history()
      take = canvas.dataset.take; shower = true; storm = STORM; delete canvas.dataset.over
      if (sim?.duration || motion === 'explosion') {
        simClock = 0; drops = []; field.fill(0); hotf.fill(0)
        sim = createSim()
      }
    }
    // what plays once has played
    if ((confetti && !shower && !goes && !drops.length) || (lightning && storm <= 0) || (sim?.duration && simClock >= sim.duration)) canvas.dataset.over ??= take ?? ''
    // the page can stop a field, or change its pace, without starting it over
    const normal = Number(canvas.dataset.pace ?? 1)
    const nowMs=performance.now(), seconds=Math.min(.06,(nowMs-powerTime)*.001)
    powerTime=nowMs
    const run=!!canvas.dataset.alive && continuous && !rig && !calculate && !hard && normal>0 &&
      !accessibility.matches && !displace && !sim?.duration
    const touching=mouse.x>=0 && mouse.y>=0
    if(touching && px>=0) impulse=Math.min(1,impulse+Math.hypot(mouse.x-px,mouse.y-py)/85)
    px=touching?mouse.x:-1; py=mouse.y
    impulse*=Math.exp(-seconds*3.6)
    energy=run ? energy+(1+impulse-energy)*(1-Math.exp(-seconds*8)) : 0
    const pace=run ? Math.max(normal,Math.min(3.5,normal*(1+1.25*energy))) : normal
    if(run) canvas.dataset.energy=pace.toFixed(2)
    else delete canvas.dataset.energy
    if (pace) ptr.pace = pace
    ptr.reverse = canvas.dataset.reverse === 'true'
    direction = ptr.reverse ? -1 : 1
    // stopped: what is falling lands, nothing new comes, and the cursor still works
    ptr.reduced = reduced && reduced.matches
    still = !pace || ptr.reduced; alone = !!rain && !still; ptr.alone = alone && !human
    // The binary beat has its own clock. Keep the lights travelling between beats.
    const rate = !hard ? pace : gentle ? Math.min(1, pace) : motion === 'pulse' ? pace / 8 : pace
    swellUp(Math.min(0.1, (performance.now() - last) / 1000))
    if (beat || rig || calculate) {
      // Faster global modifiers can turn the red ripple into rapid flashes.
      // Preserve slow and stopped playback, but never exceed its authored rate.
      if (beat && width && height) beat(ctx!, width, height, still, mouse.x, mouse.y, Math.min(1, pace), exact ? color : undefined)
      if (calculate && width && height) calculate(ctx!, width, height, lightMode, still, mouse.x, mouse.y, pace, color)
      if (rig && width && height && cellW && cellH) rig.draw(ctx!, width, height, cellW, still)
      animId = requestAnimationFrame(draw)
    } else drawField((rate || 1) * hurry)
    const shake = shiver ? undefined : canvas.dataset.tremor
    const damage = currentTears()
    if ((flock || damage || shake || Number(canvas.dataset.exposure) || finish.busy()) && width && height) {
      surface ??= createSurface()
      const now = performance.now(), dt = surface.save(ctx!, now)
      if (damage) {
        damage.mark(width, height, mouse.x, mouse.y, now)
        damage.draw(ctx!, surface.source, width, height, lightMode)
      }
      finish.draw(ctx!,width,height,mouse.x,mouse.y,dt,!!lightMode,Number(canvas.dataset.exposure)||0,shake,!!pace)
      // Keep the live tip over the damaged surface and out of the saved pixels.
      flock?.(ctx!, width, height, mouse.x, mouse.y, dt)
    } else surface = undefined
    if (!clearing?.width) return
    ctx!.globalAlpha = 1
    ctx!.globalCompositeOperation = 'destination-out'
    ctx!.drawImage(clearing, 0, 0, width, height)
    ctx!.globalCompositeOperation = 'source-over'
  }

  function drawField(pace: number) {
    if (document.hidden || !width || !height || !container!.getClientRects().length) {
      last = performance.now()
      animId = requestAnimationFrame(draw)
      return
    }
    const alpha = soft ? 0.08 : (trailMode ? 0.2 : 1)
    // Clear previous characters on miniature fields so they never overprint.
    fades = crisp || inline && (!rain || brush || web || lightning) ? 1 : sim ? 0.4 : water ? 0.2 : alpha
    wipes = shiver ? 1 : fades + (1 - fades) * pull
    ctx!.fillStyle = `rgba(${bgR}, ${bgG}, ${bgB}, ${wipes})`
    ctx!.fillRect(0, 0, width, height)

    const now = performance.now()
    const dt = Math.min(3, (now - last) / 16.667) * (pace || 1) * calm
    const quietBits = shiver && accessibility.matches
    if (shiver && !still && !quietBits) {
      shiverTime += Math.min(.05, (now - last) / 1000) * Math.min(1.2, pace)
      while (touches.length && shiverTime - touches[0].at > .37) touches.shift()
      const x = mouse.x / cellW, y = mouse.y / cellH
      if (x < 0 || y < 0) lastX = lastY = -1
      else if (lastX < 0 || Math.hypot(x - lastX, y - lastY) > 1.3) {
        const n = lastX < 0 ? 1 : Math.min(12, Math.ceil(Math.hypot(x - lastX, y - lastY) / 3))
        for (let j = 1; j <= n; j++) {
          touches.push({ x: lastX + (x - lastX) * j / n, y: lastY + (y - lastY) * j / n,
            at: shiverTime, sign: x < lastX ? -1 : 1 })
        }
        lastX = x
        lastY = y
      }
    }
    last = now
    if (!quietBits && (!still || water && !sim && !twinkle)) time += (rewind ? 1 : direction) * (breathe ? 0.009 : water ? 0.009 : (trailMode ? 0.02 : 0.01)) * dt

    idle += dt / 60
    // however hard it goes, it can still be followed on the way down
    stepFall(still ? 0 : dt / 60 / (pace || 1) * Math.min(3, pace || 1))
    if (sim) { drawSim(human || motion === 'machine' || motion === 'createPrint' || motion === 'wheat' || motion === 'grass' || motion === 'explosion' || sim.duration || hard && (motion === 'pulse' || sunlight) ? dt / calm : dt); animId = requestAnimationFrame(draw); return }

    const elapsed = still ? 0 : dt / 60
    const past = rewind?.read(elapsed, !!ptr.reverse)
    if (!past) {
      if (slices) stepSlices(dt / 60, lead() && handAt())
      if (web) {
        const k = Math.pow(0.985, dt)
        for (let i = 0; i < field.length; i++) { field[i] *= k; hotf[i] *= k }
        stepWeb()
      } else if (lightning) stepLightning(dt)
      else if (brush) fadeBrush(dt)
      else if (confetti) stepConfetti(dt)
      else if (water) stepDrops(dt)
      if (rewind && canvas.dataset.over === undefined) rewind.save(elapsed, [field, hotf], flash)
    }
    if (near && grow > 1) aim(cols, rows)
    const values = magnify(past?.cells[0] ?? field, 0, cols, rows), heat = magnify(past?.cells[1] ?? hotf, 1, cols, rows), flare = past?.flash ?? flash

    // Switching on displacement keeps the original grid, grain and clock.
    slide = displace ? slide ?? createDisplacement() : undefined
    // draw only the cells that can be seen
    const vr = region?.current
    const c0 = vr ? Math.max(0, Math.floor(vr.x / cellW) - 1) : 0
    const c1 = vr ? Math.min(cols, Math.ceil((vr.x + vr.w) / cellW) + 1) : cols
    const r0 = vr ? Math.max(0, Math.floor(vr.y / cellH) - 1) : 0
    const r1 = vr ? Math.min(rows, Math.ceil((vr.y + vr.h) / cellH) + 1) : rows
    // Give each character its own short glint or dip. Keep the clock independent
    // of tempo, and taper the contrast away on oversized characters.
    const glimmer = glyphs && !redInk && canvas.dataset.flickering && !still && !accessibility.matches
      ? Math.min(1, 32 / cellH) : 0
    shimmer = 0
    // what falls comes in from the row above the first one
    for (let r = pull && !r0 ? -1 : r0; r < r1; r++) {
      const [from, to] = skip(r)
      for (let c = c0; c < c1; c++) {
        if (c >= from && c < to) { c = to - 1; continue }
        let px = c * cellW + cellW / 2
        let py = (r + slip[c]) * cellH + cellH / 2
        // the row it started out on
        const q = r - sunk[c]
        const nx = c / cols
        const ny = q / rows
        const i = (r < 0 ? rows - 1 : r) * cols + c
        if (glimmer) {
          const seed = grain[i] + 0.5
          const phase = now * (0.0011 + seed * 0.00095) + seed * 173
          const pulse = Math.max(0, 1 - Math.abs(phase % 1 - 0.5) * 5)
          shimmer = glimmer * pulse * pulse * (3 - 2 * pulse) * (seed * 37 % 1 < 0.5 ? 0.42 : -0.48)
        }
        const value = r < 0 ? 0 : values[i], warm = r < 0 ? 0 : heat[i]

        const dx = px - mouse.x
        const dy = py - mouse.y
        const dist = water ? 0 : Math.sqrt(dx * dx + dy * dy)

        if (letters) {
          // Hidden message: letters sit faintly on the grid and read out where the light is
          let val: number, hot: number
          if (water) { val = Math.max(0, value + flare); hot = warm }
          else {
            const influence = Math.max(0, 1 - dist / (220 * reach))
            val = Math.max(0, Math.min(1, (breatheNoise(nx, ny) + influence * 3 + 1.2) / 4.2))
            hot = influence
          }
          const opacity = Math.max(0.06, Math.min(1, 0.06 + val * val * 1.1))
          glyph(cidx[i], opacity, 0, px, py)
          if (hot > 0.05) glyph(cidx[i], Math.min(1, opacity * hot), rainbow ? rainbowTone(swirl(nx, ny)) : 1, px, py)
          continue
        }

        if (crisp) {
          const drop = Math.min(0.95, Math.sqrt(value + flare))
          // numbers are thinner than blocks, so they need more paint to be seen, and they keep changing
          if (cipher && Math.random() < (still ? 0 : 0.01 + drop * 0.1) * dt) cidx[i] = Math.floor(Math.random() * chars.length)
          glyph(cipher ? cidx[i] : 0, restLevel + grain[i] * restLevel * 0.6 + (cipher ? 0.25 : 0), 0, px, py)
          if (drop > 0.08) glyph(cipher ? cidx[i] : Math.min(chars.length - 1, Math.floor((1 - drop) * chars.length)), drop, 1, px, py)
          continue
        }

        if (cipher) {
          if (readBug) {
            const bit = readBug(c, r, cols, rows, mouse.x / cellW, mouse.y / cellH, now * .001)
            glyph(cidx[i] & 1, (lightMode ? .23 : .14) + grain[i] * .16, 0, px, py)
            if (bit?.opacity) glyph(bit.glyph, bit.opacity, rainbowTone(bit.tone), px, py)
            continue
          }
          // Scrambling characters: every cell reshuffles many times a second, faster where it's
          // bright and under the cursor. Brightness comes from the field or the breathe noise.
          let val: number, hot: number, mark = 0
          if (water) {
            val = Math.max(restLevel + grain[i] * restLevel * 0.6, value + flare)
            hot = warm
            if (noteBrush && value > 0) {
              val = Math.max(val, Math.min(1, value * 1.6))
              hot = Math.min(1, hot * 1.4)
            }
            if (twinkle) {
              // Each laugh and each phrase lights up whole, while the other marks twinkle separately.
              const at = phrase ? Math.floor((c + q * 3) / written.length) : c
              const h = Math.sin(at * 91.17 + q * 47.31) * 43758.5453, own = h - Math.floor(h)
              const lit = Math.max(0, Math.sin(time * (1.7 + own * 1.3) + own * 97) - 0.72) / 0.28
              const ring = energy && mouseCell.c>=0 ? Math.hypot(c-mouseCell.c,r-mouseCell.r) : 1000
              const echo = Math.max(0,1-ring/20)*Math.min(1,energy)*(.52+.4*Math.cos(ring*.84-time*2.8))
              const glow = Math.max(echo,lit * lit * (3 - 2 * lit))
              val = Math.max(val, restLevel + glow * (0.9 - restLevel))
              if (!drawn || noteBrush) hot = Math.max(hot, glow * 0.9)
              else if (glow > 0.1) mark = 1
            }
          } else {
            const influence = Math.max(0, 1 - dist / (130 * reach))
            val = Math.max(0, Math.min(1, cipherPattern(c, sunk[c] ? wrap(q, rows + 14) : r) + influence * 0.9))
            hot = influence
          }
          // the ones that fall stay who they are, or they couldn't be followed
          const rate = still ? hot * 0.4 : pull ? 0.004 + hot * 0.04 : inline ? 0.045 + hot * 0.15 : 0.12 + val * 0.5 + hot * 0.4
          if (shiver && !quietBits) {
            const jump = bitJump(c, r)
            // Keep the leading bit clear of its neighbour on the same line.
            px += Math.sign(jump) * Math.round(Math.abs(jump) * cellW * .12)
            py += Math.round(jump * cellH * .1) * ((r >> 1) & 1 ? -1 : 1)
          }
          if (!shiver && !written && Math.random() < rate * dt) cidx[i] = Math.floor(Math.random() * chars.length)
          const opacity = Math.max(lightMode ? 0.12 : 0.05, Math.min(0.95, (lightMode ? 0.2 : 0.12) + val * (lightMode ? 0.95 : 0.8)))
          // the ones that twinkle by themselves stay in the canvas's own color
          glyph(cidx[i], opacity, mark, px, py)
          if (noteBrush && value > 0.02) glyph(cidx[i], Math.min(1, value * 2.1), 1, px, py)
          else if (hot > 0.05) glyph(cidx[i], Math.min(1, drawn ? hot * 1.7 : opacity * hot), rainbow ? rainbowTone(swirl(nx, ny)) : 1, px, py)
          continue
        }

        if (water) {
          // Faint resting texture so the surface isn't empty, plus the running water
          const rest = restLevel + grain[i] * restLevel * 0.6
          const val = Math.max(rest, value + flare + (tiles ? grain[i] * 0.08 : 0))
          const hot = warm
          const charIdx = tiles
            ? Math.min(TILE_VARIANTS - 1, Math.floor(val * TILE_VARIANTS))
            : Math.floor(Math.abs(val * chars.length * 2) % chars.length)
          const opacity = Math.max(0.03, Math.min(0.95, val * 0.9))
          if (hot > 0.05) {
            const tone = confetti ? 1 + hot : rainbow ? rainbowTone(swirl(nx, ny)) : 1
            glyph(charIdx, Math.min(1, opacity + hot * 0.25), tone, px, py)
          } else {
            glyph(charIdx, opacity, 0, px, py)
          }
          continue
        }

        let noise: number

        if (breathe) {
          noise = breatheNoise(nx, ny)
        } else if (trailMode) {
          noise = Math.sin(ny * 10 - time) * Math.cos(nx * 5 + time * 0.5)
          noise += Math.sin(nx * 20 + time)
        } else {
          noise = Math.sin(nx * 5 + time) * Math.cos(ny * 3 - time * 0.5)
          noise += Math.sin(nx * 10 - time * 1.2) * 0.5
          noise += Math.cos(ny * 8 + time * 0.8) * 0.3
        }

        if (tiles) {
          // Cursor glow with a wobbling outline
          const ang = Math.atan2(dy, dx)
          const wob = 1 + 0.35 * Math.sin(ang * 3 + time * 2.4) + 0.2 * Math.sin(ang * 5 - time * 3.3)
          const piece = slide?.(c, r, cols, rows, dx / cellW, dy / cellH, now * .001)
          if (piece && !piece.hole) noise = breatheNoise(piece.x / cols, piece.y / rows)
          const influence = slide ? 0 : slices ? near && grow > 1 ? sliceAt(colAt[c], Math.round(rowAt[r])) : sliceAt(c, r) : Math.max(0, 1 - dist / (190 * wob * reach))
          noise += influence * 3
          const g = grain[piece && !piece.hole ? piece.y * cols + piece.x : i]
          const val = Math.max(0, Math.min(1, (noise + 2) / 4 + g * 0.22))
          const charIdx = Math.min(TILE_VARIANTS - 1, Math.floor(val * TILE_VARIANTS))
          const opacity = Math.max(lightMode ? 0.1 : 0.03, Math.min(lightMode ? 1 : 0.9, val * (lightMode ? 0.95 : 0.7) + g * 0.1))
          if (piece) {
            glyph(charIdx, opacity * (1 - piece.power * (piece.hole ? .98 : .56)), 0, px, py)
            if (!piece.hole) {
              const lift = Math.round((TILE_VARIANTS - 1 - charIdx) * .57 * piece.power)
              glyph(charIdx + lift, piece.alpha * (.71 + .29 * val), rainbowTone(piece.tint), px, py)
            }
            continue
          }
          if (influence > 0) {
            /* sin(ang), not ang: atan2 jumps from +π to −π on the left of the
               cursor, which cut a hard seam through the glow that the colours
               then swept past like a clock hand. */
            const tone = slices && spectrum ? near && grow > 1 ? sliceTone(colAt[c], Math.round(rowAt[r])) : sliceTone(c, r) : rainbow ? rainbowTone(Math.sin(ang) * 0.22 + time * 0.05 + influence * 0.2 + g * 0.06) : 1
            // slices come and go by fading into the field rather than switching over
            if (slices && influence < 0.2) {
              glyph(charIdx, opacity, 0, px, py)
              glyph(charIdx, Math.min(1, opacity + influence * 0.7) * influence * 5, tone, px, py)
              continue
            }
            glyph(charIdx, Math.min(1, opacity + influence * 0.7), tone, px, py)
          } else {
            glyph(charIdx, opacity, 0, px, py)
          }
        } else if (trailMode || breathe) {
          // Kept verbatim from what is live on defne.io: plain circular pool,
          // hard swap to the highlight tone, no wobble and no extra contrast.
          const influence = Math.max(0, 1 - dist / (200 * reach))
          noise += influence * 3
          const val = (noise + 2) / 4
          const charIdx = Math.floor(Math.abs(val * chars.length * 2) % chars.length)
          const scanline = breathe ? 0 : Math.sin(py * 0.1 - time * 5)
          const opacity = Math.max(0.04, Math.min(0.85, val * 0.55 + (scanline > 0.8 ? 0.25 : 0)))
          if (influence > 0) {
            glyph(charIdx, Math.min(1, opacity + influence * 0.5), rainbow ? rainbowTone(swirl(nx, ny)) : 1, px, py)
          } else {
            glyph(charIdx, opacity, 0, px, py)
          }
        } else {
          const influence = Math.exp(-dist / (150 * reach))
          noise += influence * 4 * Math.sin(time * 5)
          const val = (noise + 2) / 4
          const charIdx = Math.floor(Math.min(chars.length - 1, Math.max(0, val * chars.length)))
          const opacity = Math.min(1, Math.max(0.05, val * 0.8 + influence))
          const offX = Math.cos(time + ny * 10) * influence * 20
          const offY = Math.sin(time + nx * 10) * influence * 20
          glyph(charIdx, opacity, 0, px + offX, py + offY)
        }
      }
    }

    flush()
    animId = requestAnimationFrame(draw)
  }

  const paint = (event: PointerEvent) => {
    if (!event.isPrimary || !cellW || !cellH) return
    const rect = canvas.getBoundingClientRect()
    const samples = event.getCoalescedEvents?.()
    if (samples?.length) {
      for (const point of samples) brushPoint(point.clientX - rect.left, point.clientY - rect.top, point.timeStamp)
    } else {
      brushPoint(event.clientX - rect.left, event.clientY - rect.top, event.timeStamp)
    }
  }
  const lift = (event: PointerEvent) => {
    if (!event.isPrimary) return
    if (pen && event.type === 'pointerleave' && event.relatedTarget) paint(event)
    finishStroke()
    pen = null
  }

  const setMouse = (clientX: number, clientY: number, time: number) => {
    const rect = canvas!.getBoundingClientRect()
    mouse.x = clientX - rect.left
    mouse.y = clientY - rect.top
    if (width && height) currentTears()?.mark(width, height, mouse.x, mouse.y, performance.now())
    idle = 0
    if (sim) trace(mouse.x, mouse.y, time)
    const [c, r] = seen(mouse.x / cellW, mouse.y / cellH, cols, rows)
    mouseCell.c = Math.floor(c)
    mouseCell.r = Math.floor(r)
  }
  const clearMouse = () => { mouse.x = -1000; mouse.y = -1000; mouseCell.c = -1; mouseCell.r = -1; knot = null; ptr.on = false }

  // Recorded gestures arrive in canvas fractions and never move the real pointer.
  const playback = (event: Event) => {
    const point = (event as CustomEvent<{ x: number; y: number } | null>).detail
    if (!point) {
      if (brush) { finishStroke(); pen = null }
      clearMouse()
      return
    }
    if (!cellW || !cellH) return
    const rect = canvas!.getBoundingClientRect()
    const x = point.x * rect.width, y = point.y * rect.height
    if (brush && !readBug) brushPoint(x, y, event.timeStamp)
    else setMouse(x + rect.left, y + rect.top, event.timeStamp)
  }
  canvas.addEventListener('field-pointer', playback)

  const onMouseMove = (e: MouseEvent) => setMouse(e.clientX, e.clientY, e.timeStamp)
  // the finer trail of points between frames, for the motions that draw
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch') return
    const all = e.getCoalescedEvents?.()
    for (const q of all?.length ? all : [e]) setMouse(q.clientX, q.clientY, q.timeStamp)
  }
  const onMouseLeave = clearMouse
  /* Never preventDefault here. On mobile the field is something you scroll
     past, not a drawing surface, and swallowing touchmove left the page
     unscrollable anywhere the canvas was under your thumb. */
  const onTouchMove = (e: TouchEvent) => setMouse(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp)
  const onTouchStart = (e: TouchEvent) => setMouse(e.touches[0].clientX, e.touches[0].clientY, e.timeStamp)
  const onTouchEnd = clearMouse

  // Only the timing matters. The canvas never reads the typed content.
  const typingArea = motion === 'typing' ? canvas.closest('main') : null
  const strike = () => { if (!still) ptr.strike = true }
  typingArea?.addEventListener('beforeinput', strike, true)

  /* The canvas bitmap is sized from the container, but the CSS box is 100%.
     Listening only to window resize meant any container-only size change (a
     vh clamp settling, a font landing, a panel opening) left a stale bitmap
     stretched to fit the new box. Observe the container itself. */
  const measure = () => resize()
  const ro = new ResizeObserver(measure)
  ro.observe(container)
  window.addEventListener('resize', measure)
  /* coming back to the page (from the GUI, another tab, the back button)
     re-measures and redraws, so the field never comes back blank */
  const wake = () => { if (!document.hidden) resize() }
  window.addEventListener('pageshow', wake)
  document.addEventListener('visibilitychange', wake)
  if (brush && !readBug) {
    container.addEventListener('pointerenter', paint)
    container.addEventListener('pointermove', paint)
    container.addEventListener('pointerleave', lift)
    container.addEventListener('pointercancel', lift)
  } else {
    if (makeSim || readBug) container.addEventListener('pointermove', onPointerMove)
    else container.addEventListener('mousemove', onMouseMove)
    container.addEventListener('mouseleave', onMouseLeave)
    container.addEventListener('touchstart', onTouchStart, { passive: true })
    container.addEventListener('touchmove', onTouchMove, { passive: true })
    container.addEventListener('touchend', onTouchEnd)
  }
  resize()
  if (apiRef) apiRef.current = {
    glow(x, y, w, h, int) {
      const c0 = Math.max(0, Math.floor(x / cellW)), c1 = Math.min(cols - 1, Math.ceil((x + w) / cellW))
      const r0 = Math.max(0, Math.floor(y / cellH)), r1 = Math.min(rows - 1, Math.ceil((y + h) / cellH))
      for (let r = r0; r <= r1; r++) for (let c = c0; c <= c1; c++) deposit(r * cols + c, int, 1)
    },
    line(x0, y0, x1, y1, int) {
      const ax = x0 / cellW, ay = y0 / cellH, bx = x1 / cellW, by = y1 / cellH
      const steps = Math.max(1, Math.ceil(Math.max(Math.abs(bx - ax), Math.abs(by - ay))))
      for (let s2 = 0; s2 <= steps; s2++) {
        const c = Math.round(ax + (bx - ax) * s2 / steps), r = Math.round(ay + (by - ay) * s2 / steps)
        if (c >= 0 && c < cols && r >= 0 && r < rows) deposit(r * cols + c, int, 1)
      }
    },
  }
  // Rebuild once the webfont is in so glyphs aren't cached in the fallback face
  document.fonts?.ready.then(() => { buildAtlas(); if (makeSim && !tiles) resize() })
  draw()

  const stop = () => {
    if (apiRef) apiRef.current = null
    rig?.dispose()
    cancelAnimationFrame(animId)
    delete canvas.dataset.over
    dropSheet()
    typingArea?.removeEventListener('beforeinput', strike, true)
    canvas.removeEventListener('field-pointer', playback)
    canvas.removeEventListener('contextlost', onLost)
    canvas.removeEventListener('contextrestored', renew)
    window.removeEventListener('pageshow', onShow)
    clearInterval(watch)
    window.removeEventListener('pageshow', wake)
    document.removeEventListener('visibilitychange', wake)
    ro.disconnect()
    window.removeEventListener('resize', measure)
    if (brush && !readBug) {
      container.removeEventListener('pointerenter', paint)
      container.removeEventListener('pointermove', paint)
      container.removeEventListener('pointerleave', lift)
      container.removeEventListener('pointercancel', lift)
    } else {
      container.removeEventListener('mousemove', onMouseMove)
      container.removeEventListener('pointermove', onPointerMove)
      container.removeEventListener('mouseleave', onMouseLeave)
      container.removeEventListener('touchstart', onTouchStart)
      container.removeEventListener('touchmove', onTouchMove)
      container.removeEventListener('touchend', onTouchEnd)
    }
  }

  /** Other colors, without starting over: the rain that is falling keeps falling. */
  const recolor = (next: Colors) => {
    if (next.displace === displace && next.color === color && next.lightMode === lightMode && next.exact === exact && next.accent === accent && next.hues === hues && next.spectrum === spectrum && next.hard === hard) return
    const rebuild = sim && pearl && lightMode !== !!next.lightMode
    ;({ displace, color, lightMode = false, exact, accent, hues, spectrum, hard } = next)
    if (rebuild) buildStamps(stampRatio)
    mixColors()
    if (width && height) buildAtlas()
    if (sim) mixShades()
  }
  return Object.assign(stop, { recolor, setMouse })
}
