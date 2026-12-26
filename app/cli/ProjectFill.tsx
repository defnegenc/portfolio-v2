import { useEffect, useRef, useState, type RefObject } from 'react'
import { CARDS } from '@/components/cards'

/* A project opens inside the canvas instead of in a window. The canvas's own
   tiles swell from the project you clicked until they cover it, then shrink
   away to show the project. Compared with ?compare=open. */

export const fills = {
  place: 'In place',
  tall: 'Taller',
  full: 'Full screen',
  window: 'Window',
}
export type Fill = keyof typeof fills

/* How the project is dressed once it has replaced the canvas. Prompt types the
   command into the terminal below, which opens it, and the page prints; Pager puts it in `less`, with keys along the bottom. */
export const looks = {
  plain: 'Plain',
  prompt: 'Prompt',
  pager: 'Pager',
  frame: 'Canvas frame',
}
export type Look = keyof typeof looks

export function readLook(): Look {
  const key = new URLSearchParams(window.location.search).get('look')
  return key && Object.hasOwn(looks, key) ? key as Look : 'pager'
}

export function readFill(): Fill {
  const params = new URLSearchParams(window.location.search)
  const key = params.get('fill')
  if (key && Object.hasOwn(fills, key)) return key as Fill
  return params.get('compare') === 'open' ? 'place' : 'window'
}

// `embed` is the address to show live, or null when the site refuses frames.
// `path` is where it lives in the terminal, like projects/bloom.
export type Filled = { slug: string; name: string; path: string; embed: string | null }

// Pictures composed for this space. The canvas can be any shape, so each one is
// shown whole, and its own flat color carries on to the edges.
const ground: Record<string, string> = {
  bloom: '#d9f0c2', mydrift: '#f9f8f4', learningetal: '#fff', dishcovery: '#dd5b2f', 'drop-caps': '#f4f2ec', kilim: '#0c0b09',
}
const preview = (slug: string) => `/previews/${slug}.jpg`
// these move: a short silent loop instead of a still
const clips = new Set(['kilim', 'mydrift'])
const GROW = 240
// the least height a project opens in, in place; a whole number of 7px tiles
export const ROOM = 301
const narrow = () => window.matchMedia('(max-width: 840px)').matches

export default function ProjectFill({ project, fill, look, onNext, clip, scroller, from, onClose, onShown }: {
  project: Filled | null
  fill: Fill
  look: Look
  onNext: () => void
  clip: RefObject<HTMLDivElement | null>
  scroller: RefObject<HTMLDivElement | null>
  from: RefObject<{ x: number; y: number } | null>
  onClose: () => void
  onShown: (size: 'place' | 'tall' | 'full' | null) => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const tiles = useRef<HTMLCanvasElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const [shown, setShown] = useState<Filled | null>(null)
  const shownRef = useRef<Filled | null>(null)
  const lookRef = useRef(look)
  lookRef.current = look
  /* A live page can stall the browser as it starts, so it only loads when
     nothing is moving: once the tiles have covered the canvas. */
  const [mounted, setMounted] = useState<string | null>(null)
  const [ready, setReady] = useState<string | null>(null)
  const loaded = useRef<string | null>(null)
  const markLoaded = (slug: string) => { loaded.current = slug; setReady(slug) }
  useEffect(() => {
    if (!mounted) return
    // print what there is if the page is slow
    const timer = setTimeout(() => setReady(mounted), 1500)
    return () => clearTimeout(timer)
  }, [mounted])
  const wanted = useRef(project)
  wanted.current = project
  // a phone's canvas is too short to read in, so there it grows
  const [small, setSmall] = useState(false)
  const size = fill === 'window' || (fill === 'place' && !small) ? 'place' : fill === 'place' ? 'tall' : fill
  const sizeRef = useRef<'place' | 'tall' | 'full'>(size)
  sizeRef.current = size

  // How far past the resting canvas the project reaches, as a CSS inset.
  const measure = () => {
    const field = root.current!.parentElement!.getBoundingClientRect()
    const area = scroller.current!.getBoundingClientRect()
    if (sizeRef.current === 'place') return '0px'
    if (sizeRef.current === 'tall') return `0px 0px ${Math.min(0, field.bottom - area.bottom + (narrow() ? 14 : 32))}px 0px`
    return [area.top - field.top, field.right - area.right, field.bottom - area.bottom, area.left - field.left].map(n => n + 'px').join(' ')
  }

  // after paint: the scroller is an ancestor, so its ref lands after this one's
  useEffect(() => {
    const place = () => {
      setSmall(narrow())
      const inset = measure()
      root.current!.style.inset = inset
      // framed, the canvas grows along with the project and shows at its edges
      clip.current!.style.inset = shownRef.current && look === 'frame' ? inset : ''
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(scroller.current!)
    observer.observe(root.current!.parentElement!)
    return () => observer.disconnect()
  }, [size, look])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { onShown(shown ? size : null) }, [shown, size])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (project?.slug === shownRef.current?.slug) return
    const canvas = tiles.current!, box = root.current!, frame = clip.current!
    const swap = () => {
      const next = wanted.current
      shownRef.current = next
      setShown(next)
      setMounted(next ? next.slug : null)
      frame.style.inset = next && lookRef.current === 'frame' ? box.style.inset : ''
      // like less, the pager takes the keys, even from a prompt you typed in
      if (next && (sizeRef.current !== 'place' || lookRef.current === 'pager')) requestAnimationFrame(() => back.current?.focus({ preventScroll: true }))
    }
    if (project && scroller.current!.scrollTop && sizeRef.current !== 'full') scroller.current!.scrollTo({ top: 0 })
    box.style.inset = measure()
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { swap(); return }

    const area = box.getBoundingClientRect()
    // the field is growing to this height as the tiles spread, so draw for it now
    if (sizeRef.current === 'place' && project) area.height = Math.max(area.height, ROOM)
    const rest = box.parentElement!.getBoundingClientRect()
    const cell = Number(frame.querySelector('canvas')?.dataset.row) || 7
    const dpr = Math.min(2, window.devicePixelRatio || 1)
    canvas.style.height = area.height + 'px'
    canvas.width = Math.round(area.width * dpr)
    canvas.height = Math.round(area.height * dpr)
    const ctx = canvas.getContext('2d')!
    ctx.scale(dpr, dpr)
    const field = frame.querySelector('canvas')
    const ink = field?.dataset.tile ?? getComputedStyle(box).getPropertyValue('--award')
    const sheet = project && box.querySelector('.fill-page')
    const paper = sheet && lookRef.current !== 'frame' ? getComputedStyle(sheet).backgroundColor : getComputedStyle(box).getPropertyValue('--bg')
    // Unframed, the tiles are the color of the page: the canvas is cleared away
    // and no orange spreads. The project then prints by itself, except in Plain.
    const framed = lookRef.current === 'frame'
    const prints = !!project && (lookRef.current === 'prompt' || lookRef.current === 'pager')

    loaded.current = null
    setReady(null)
    // Same grid as the field: columns count from the page edge, rows from the
    // field's top. Tiles nearer the click, and nearer the canvas, go first.
    const x0 = -(area.left % cell)
    const y0 = ((rest.top - area.top) % cell) - cell
    const cols = Math.ceil((area.width - x0) / cell)
    const rows = Math.ceil((area.height - y0) / cell)
    const start = from.current ?? { x: rest.left + rest.width / 2, y: rest.bottom }
    const wait = new Float32Array(cols * rows)
    let far = 1
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
      const x = area.left + x0 + c * cell, y = area.top + y0 + r * cell
      const out = Math.hypot(Math.max(rest.left - x, 0, x - rest.right), Math.max(rest.top - y, 0, y - rest.bottom))
      const d = out + Math.hypot(x - start.x, y - start.y) * 0.4
      wait[r * cols + c] = d
      if (d > far) far = d
    }
    const spread = sizeRef.current === 'place' ? 280 : 400
    for (let i = 0; i < wait.length; i++) wait[i] = wait[i] / far * spread + Math.random() * 70
    const size = new Float32Array(cols * rows)
    const length = spread + 70 + GROW

    let raf = 0, begin = 0, covered = false, held = 0
    const draw = (now: number) => {
      begin ||= now
      const t = now - begin
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const i = r * cols + c
        const p = Math.max(0, Math.min(1, (t - wait[i]) / GROW))
        // only touch tiles that are changing
        if (p === size[i]) continue
        size[i] = p
        if (covered) ctx.clearRect(x0 + c * cell - 0.25, y0 + r * cell - 0.25, cell + 0.5, cell + 0.5)
        const eased = p * p * (3 - 2 * p)
        const s = cell * (covered ? 1 - eased : eased)
        if (s < 0.4) continue
        const x = x0 + c * cell, y = y0 + r * cell
        // covering, each tile brings its square of paper, so full cover looks
        // like the canvas at its brightest instead of a flat color
        if (!covered) { ctx.fillStyle = paper; ctx.fillRect(x + (cell - s) / 2 - 0.25, y + (cell - s) / 2 - 0.25, s + 0.5, s + 0.5) }
        else if (!framed) { ctx.fillStyle = paper; ctx.fillRect(x + (cell - s) / 2, y + (cell - s) / 2, s, s) }
        if (!framed) continue
        const tile = s * (cell - 1) / cell
        ctx.fillStyle = ink
        ctx.fillRect(x + (cell - tile) / 2, y + (cell - tile) / 2, tile, tile)
      }
      if (t >= length) {
        if (covered) { ctx.clearRect(0, 0, area.width, area.height); return }
        if (!held) { held = now; swap() }
        // stay covered while the page or picture loads, but not for long
        const next = wanted.current
        const ready = !next || loaded.current === next.slug
        if (prints) { ctx.clearRect(0, 0, area.width, area.height); return }
        if (now - held > (ready ? 60 : 900)) { covered = true; begin = 0; size.fill(0) }
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(raf)
      ctx.clearRect(0, 0, area.width, area.height)
    }
  }, [project])   // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (look !== 'pager' || !shown) return
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, textarea')) return
      if (e.key === 'q') onClose()
      else if (e.key === 'n') onNext()
      else if (e.key === 'o') window.open(CARDS[shown.slug].link.href, '_blank', 'noopener')
      else return
      // the terminal takes any letter typed on the page, so these stop here
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })

  // Both are in the page while the tiles cross over, so the next one can load.
  const pages = [shown, project].filter((p, i, all): p is Filled => !!p && all.findIndex(q => q?.slug === p.slug) === i)
  const backButton = (live: boolean) => (
    <button ref={live ? back : undefined} className="fill-back" onClick={onClose}>← back</button>
  )
  return (
    <div className="lab-fill" ref={root} data-size={size} data-look={look} data-shown={!!shown}>
      {pages.map(p => {
        const card = CARDS[p.slug]
        const live = p.slug === shown?.slug
        const place = size === 'place'
        const printed = live && ready === p.slug
        return (
          <section key={p.slug} className="fill-page" aria-label={p.name} style={{ visibility: live ? undefined : 'hidden' }}
            data-printed={look === 'prompt' || look === 'pager' ? printed : undefined}>
            {!place && look !== 'pager' && <div className="fill-bar">
              {backButton(live)}
              <a href={card.link.href} target="_blank" rel="noreferrer" aria-label="Open in new tab"><span>New tab </span>↗</a>
            </div>}
            {size !== 'place' && p.embed
              ? <iframe src={mounted === p.slug ? p.embed : undefined} title={p.name} onLoad={e => {
                if (mounted === p.slug) markLoaded(p.slug)
                // Escape works inside pages from this site too
                try { e.currentTarget.contentWindow?.addEventListener('keydown', k => { if (k.key === 'Escape') onClose() }) } catch {}
              }} />
              : <div className="fill-card">
                <div className="fill-text">
                  {place && look !== 'pager' && backButton(live)}
                  <h2>{card.title}</h2>
                  <p>{card.text}</p>
                  {size !== 'place' && card.points?.map(point => <p key={point}>{point}</p>)}
                  {/* the pager's own keys already open it */}
                  {look !== 'pager' && <a href={card.link.href} target="_blank" rel="noreferrer">{card.link.label} ↗</a>}
                </div>
                <div className="fill-pic" data-pattern={!ground[p.slug] || undefined} style={{ background: ground[p.slug] }}>{clips.has(p.slug) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
                  ? <video src={`/previews/${p.slug}.mp4`} poster={preview(p.slug)} autoPlay muted loop playsInline aria-hidden onLoadedData={() => markLoaded(p.slug)} />
                  : <img src={preview(p.slug)} alt="" onLoad={() => markLoaded(p.slug)} />}</div>
              </div>}
            {look === 'pager' && <div className="fill-status">
              <span>{p.path}</span>
              <button onClick={onNext}><b>n</b> next</button>
              <a href={card.link.href} target="_blank" rel="noreferrer"><b>o</b> new tab ↗</a>
              <button ref={live ? back : undefined} onClick={onClose}><b>q</b> back</button>
            </div>}
          </section>
        )
      })}
      <canvas className="fill-tiles" ref={tiles} aria-hidden />
    </div>
  )
}
