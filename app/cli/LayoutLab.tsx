import { useEffect, useLayoutEffect, useRef, useState, type ComponentProps, type CSSProperties, type ReactNode } from 'react'
import { ABOUT_PARAS, CLI_BIO, cliHeadline } from '@/components/aboutContent'
import { dirName } from '@/components/fs'
import dynamic from 'next/dynamic'
import BioParagraph, { DecodeLabel } from './BioParagraph'
import { LabOptions, readMascot } from './LabOptions'
import { GuiPeek, GuiTip, WriteTip, useLabTips, type Face } from './LabTips'
import type { Region } from '@/components/asciiField'
import WeatherControl from '@/components/WeatherControl'
import { Trigger } from '@/components/WeatherVariants'
import TypeSample, { openings, typography, treatments, type Treatment, type WordControls } from './TypeSample'
import ProjectFill, { fills, looks, readFill, readLook, type Fill, type Filled, type Look } from './ProjectFill'
import './lab.css'

const EditableBio = dynamic(() => import('./EditableBio'), { ssr: false })

const bios = { ...treatments, hci: 'HCI', headline: 'Headline', phd: 'CS PhD', inline: 'Inline', window: 'Window' }
type BioStyle = keyof typeof bios

const layouts = {
  index: 'Index',
  side: 'Side',
  solo: 'Play Solo',
}
export type LabLayout = keyof typeof layouts

export function readLayout() {
  const params = new URLSearchParams(window.location.search)
  if (params.get('only') === 'shell') return 'index'
  const key = params.get('layout') ?? 'index'
  if (key === 'play') return 'solo'
  if (key === 'split') return 'side'
  return key && Object.hasOwn(layouts, key) ? key as LabLayout : 'index'
}

type Item = { name: string; href: string; year: string; kind: string }

function CommandPrefix() {
  return <span aria-hidden>~ <span className="lab-percent">%</span> </span>
}

function TerminalButton({ minimized, onClick }: { minimized: boolean; onClick: () => void }) {
  const label = minimized ? 'Restore terminal' : 'Open terminal'
  return (
    <button className="lab-terminal-button" aria-label={label} title={label} onClick={onClick}>
      <span aria-hidden>&gt;_</span>
    </button>
  )
}

export default function LayoutLab({ layout, change, field, terminal, back, scrollback, controls, weather, shuffle, busy, projects, tidbits, openItem, openTerminal, minimized, region, slugFor, toFill, fillRef, typeRef }: {
  layout: LabLayout
  change: (key: LabLayout) => void
  minimized: boolean
  region: React.MutableRefObject<Region | null>
  field: ReactNode
  terminal: ReactNode
  back?: ReactNode
  scrollback?: ReactNode
  controls: Omit<WordControls, 'play' | 'weatherOpen'>
  weather: ComponentProps<typeof WeatherControl>
  shuffle: () => void
  busy: boolean
  projects: Item[]
  tidbits: Item[]
  openTerminal: () => void
  openItem: (item: Item) => void
  slugFor: (href: string) => string | undefined
  // a project's address, ready to show inside the canvas
  toFill: (href: string) => Filled | null
  // lets commands typed in the terminal open projects the same way
  fillRef: React.MutableRefObject<((href: string) => boolean) | null>
  // types a command into the terminal and runs it
  typeRef: React.MutableRefObject<((cmd: string) => void) | null>
}) {
  const [compare, setCompare] = useState<string | null>(null)
  const comparing = compare !== null
  const comparingIntro = compare === 'type' || compare === 'intro'
  const [bioStyle, setBioStyle] = useState<BioStyle>('original')
  const [face, setFace] = useState<Face>('happy')
  const [mascot, setMascot] = useState<ReturnType<typeof readMascot>>('classic')
  useLayoutEffect(() => {
    const params = new URLSearchParams(window.location.search)
    setCompare(params.get('compare'))
    const bio = params.get('bio')
    if (bio && Object.hasOwn(bios, bio)) setBioStyle(bio as BioStyle)
    else if (params.get('compare') === 'type') setBioStyle('words')
    else if (params.get('compare') === 'about') setBioStyle('hci')
    if (params.get('face') === 'smile') setFace('smile')
    setMascot(readMascot())
  }, [])
  const [fill, setFill] = useState<Fill>('window')
  const [project, setProject] = useState<Filled | null>(null)
  const [filled, setFilled] = useState<'place' | 'tall' | 'full' | null>(null)
  const clicked = useRef<{ x: number; y: number } | null>(null)
  const [look, setLook] = useState<Look>('pager')
  useLayoutEffect(() => { setFill(readFill()); setLook(readLook()) }, [])
  const nextProject = () => {
    const all = [...projects, ...tidbits]
    const at = all.findIndex(item => slugFor(item.href) === project?.slug)
    clicked.current = null
    setProject(toFill(all[(at + 1) % all.length].href))
  }
  useEffect(() => {
    fillRef.current = href => {
      const next = fill === 'window' ? null : toFill(href)
      if (next) setProject(next)
      return !!next
    }
    return () => { fillRef.current = null }
  })
  // focus goes back to the project in the list once the list shows again
  const lastSlug = useRef<string | null>(null)
  const closeProject = () => { lastSlug.current = project?.slug ?? null; setProject(null) }
  useEffect(() => {
    if (filled || !lastSlug.current) return
    if (!document.activeElement?.closest('.lab-input')) document.querySelector<HTMLElement>(`[data-slug="${lastSlug.current}"]`)?.focus({ preventScroll: true })
    lastSlug.current = null
  }, [filled])
  useEffect(() => {
    if (!project) return
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape' && !weather.open) closeProject() }
    window.addEventListener('keydown', escape)
    return () => window.removeEventListener('keydown', escape)
  })
  const [menuOpen, setMenuOpen] = useState(false)
  const actions = useRef<HTMLDivElement>(null)
  const menuButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!menuOpen) return
    const away = (event: Event) => {
      if (!actions.current?.contains(event.target as Node)) setMenuOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuButton.current?.focus()
    }
    const close = () => setMenuOpen(false)
    document.addEventListener('pointerdown', away)
    document.addEventListener('focusin', away)
    document.addEventListener('keydown', escape)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', away)
      document.removeEventListener('focusin', away)
      document.removeEventListener('keydown', escape)
      window.removeEventListener('resize', close)
    }
  }, [menuOpen])
  const [expanded, setExpanded] = useState(false)
  const [writing, setWriting] = useState<{ start: string; caret: number } | null>(null)
  const { tip, dismiss, markWritten, previewGui, guiClosed } = useLabTips(busy || menuOpen || expanded || !!writing || !!project, comparing)
  const scroll = useRef<HTMLDivElement>(null)
  const solo = layout === 'solo'
  const guiHref = '/gui'
  const centeredField = layout !== 'side'
  const [panel, setPanel] = useState<'about' | 'projects' | 'tidbits' | null>('about')
  // on phones the about text and the lists take turns in the same place
  const [half, setHalf] = useState<'projects' | 'about'>('projects')
  const clip = useRef<HTMLDivElement>(null)
  const exitCanvas = useRef<() => void>(() => {})
  // Follow the wheel over the field only. Move the mask, never scale the pixels.
  useLayoutEffect(() => {
    const frame = clip.current!
    const scroller = scroll.current!
    const desktop = matchMedia('(min-width: 861px) and (hover: hover)')
    const reduced = matchMedia('(prefers-reduced-motion: reduce)')
    let gaps: number[] | null = null
    let progress = 0, target = 0, last = 0
    let raf = 0, settle = 0

    const reset = () => {
      cancelAnimationFrame(raf)
      clearTimeout(settle)
      raf = last = progress = target = 0
      if (!gaps) return
      gaps = null
      frame.style.removeProperty('inset')
      frame.style.removeProperty('clip-path')
      scroller.style.removeProperty('--copy-opacity')
      setExpanded(false)
    }
    const draw = (now: number) => {
      raf = 0
      if (!gaps) return
      const dt = last ? Math.min(50, now - last) : 16
      last = now
      progress += (target - progress) * (1 - Math.exp(-dt / 75))
      if (reduced.matches || Math.abs(target - progress) < 0.001) progress = target
      if (progress === 0) { reset(); return }
      frame.style.clipPath = 'inset(' + gaps.map(n => n * (1 - progress) + 'px').join(' ') + ')'
      scroller.style.setProperty('--copy-opacity', String(Math.max(0, 1 - progress * 3)))
      if (progress !== target) raf = requestAnimationFrame(draw)
      else last = 0
    }
    const moveTo = (value: number) => {
      clearTimeout(settle)
      target = Math.max(0, Math.min(1, value))
      if (!raf && target !== progress) raf = requestAnimationFrame(draw)
    }
    const collapse = () => moveTo(0)
    exitCanvas.current = collapse
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape' || event.key === 'Tab') collapse()
    }
    const wheel = (event: WheelEvent) => {
      if (event.ctrlKey || event.metaKey || !event.deltaY || Math.abs(event.deltaX) > Math.abs(event.deltaY)) return
      if (!gaps) {
        if (busy || menuOpen || event.deltaY < 0 || !frame.contains(event.target as Node) || !desktop.matches) return
        const box = frame.getBoundingClientRect()
        const area = scroller.getBoundingClientRect()
        const offsets = [box.top - area.top, area.right - box.right, area.bottom - box.bottom, box.left - area.left]
        gaps = offsets.map(n => Math.max(0, n))
        frame.style.clipPath = 'inset(' + gaps.map(n => n + 'px').join(' ') + ')'
        frame.style.inset = offsets.map(n => -n + 'px').join(' ')
        setExpanded(true)
      }
      event.preventDefault()
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_PAGE ? 900 : event.deltaMode === WheelEvent.DOM_DELTA_LINE ? 32 : 1
      moveTo(reduced.matches ? (event.deltaY > 0 ? 1 : 0) : target + event.deltaY * unit / 900)
      // Once the gesture ends, avoid leaving half a paragraph under the canvas.
      if (target > 0 && target < 1) settle = window.setTimeout(() => moveTo(Math.round(target)), 180)
    }
    scroller.addEventListener('wheel', wheel, { passive: false })
    window.addEventListener('resize', reset)
    window.addEventListener('keydown', onKey)
    return () => {
      reset()
      scroller.removeEventListener('wheel', wheel)
      window.removeEventListener('resize', reset)
      window.removeEventListener('keydown', onKey)
    }
  }, [busy, menuOpen])

  // Keep the pixel grid aligned to the viewport while the corner is dragged.
  // It shifts by less than a row so the field at rest opens on a whole one.
  useLayoutEffect(() => {
    const frame = clip.current!
    const surface = frame.firstElementChild as HTMLElement
    const scroller = scroll.current!
    const update = () => {
      const box = frame.getBoundingClientRect()
      const area = scroller.getBoundingClientRect()
      const x = Math.max(0, box.left - area.left)
      const y = Math.max(0, box.top - area.top)
      const row = Number(surface.querySelector('canvas')?.dataset.row) || 1
      const rest = frame.parentElement!.getBoundingClientRect().top - area.top + scroller.scrollTop
      const top = y + (row - rest % row) % row
      surface.style.left = -x + 'px'
      surface.style.top = -top + 'px'
      region.current = { x, y: top, w: box.width, h: box.height }
      // an open project covers most of the field, so only its edges are drawn
      const page = scroller.querySelector('.lab-fill[data-shown=true] :is(iframe, .fill-card)')?.getBoundingClientRect()
      if (page) region.current.hidden = { x: page.left - area.left, y: page.top - area.top - y + top, w: page.width, h: page.height }
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(frame)
    observer.observe(scroller)
    observer.observe(frame.closest('.lab-sheet')!)
    const rows = new MutationObserver(update)
    rows.observe(surface, { subtree: true, childList: true, attributeFilter: ['data-row'] })
    scroller.addEventListener('scroll', update)
    return () => {
      observer.disconnect()
      rows.disconnect()
      scroller.removeEventListener('scroll', update)
    }
  }, [region, filled])
  const header = useRef<HTMLElement>(null)
  const [size, setSize] = useState<{ width: number; height: number }>()
  const [dragTop, setDragTop] = useState<number>()
  const drag = useRef({ x: 0, y: 0, width: 0, height: 0, scale: 1 })
  // A project needs more height than the canvas has on a laptop. The field grows
  // as the project opens and settles back as it closes; dragging the corner wins.
  const [roomy, setRoomy] = useState(true)
  useEffect(() => { if (!project && !filled) setRoomy(true) }, [project, filled])
  const raised = !!project && fill === 'place' && roomy
  // Anchor the sheet while resizing so vertical centering doesn't move the grip.
  const resize = (width: number, height: number) => {
    setRoomy(false)
    setSize({
      width: Math.min(window.innerWidth - (window.innerWidth > 840 ? 64 : 40), Math.max(centeredField ? 360 : 180, width)),
      height: Math.max(100, Math.min(window.innerHeight, height)),
    })
  }
  const reset = () => { setSize(undefined); setRoomy(true) }
  const terminalButton = <TerminalButton minimized={minimized} onClick={openTerminal} />
  const work = (title: string, items: Item[]) => (
    <section className="lab-list" aria-label={title}>
      <h2><CommandPrefix />ls {title.toLowerCase()}/</h2>
      {items.map(p => (
        <button key={p.href} aria-label={`View ${p.name}, ${p.kind}, ${p.year}`}
          data-slug={slugFor(p.href)} aria-current={!!project && slugFor(p.href) === project.slug || undefined}
          onClick={e => {
            const row = e.currentTarget.getBoundingClientRect()
            clicked.current = { x: e.clientX || row.left, y: e.clientY || row.top }
            const next = toFill(p.href)
            // clicking the open one again puts the canvas back
            if (next && next.slug === project?.slug) { closeProject(); return }
            // a click is the same as typing the command, where the terminal is in view
            if (next && (look === 'prompt' || look === 'pager') && fill !== 'window' && window.matchMedia('(min-width: 841px) and (hover: hover)').matches) {
              typeRef.current?.(`open ${next.path}`)
              return
            }
            openItem(p)
          }}>
          <span>{dirName(p.href, p.name)}{title === 'Projects' && '/'}</span>
          <small># {p.kind}</small>
          <time>{p.year}</time>
        </button>
      ))}
    </section>
  )
  const launch = (
    <div className="lab-launch">
      {(['about', 'projects', 'tidbits'] as const).map(id =>
        <button key={id} aria-pressed={panel === id} onClick={() => setPanel(panel === id ? null : id)}>
          {id === 'about' ? 'About' : id === 'projects' ? 'Projects' : 'Tidbits'}
        </button>)}
    </div>
  )
  const toggleWeather = () => {
    if (expanded) { exitCanvas.current(); return }
    weather.setOpen(!weather.open)
  }
  // The inline play button can still be visible after the header scrolls away.
  useLayoutEffect(() => {
    if (!weather.open) return
    const popup = scroll.current?.querySelector<HTMLElement>('.wv-term')
    if (!popup) return
    const top = popup.getBoundingClientRect().top
    if (top < 12) popup.style.translate = `0 ${12 - top}px`
  }, [weather.open])
  // Clicking into the about text with a mouse makes it writable, from the place that was clicked.
  const [grown, setGrown] = useState({ size: 0, times: 1 })
  // how tall the canvas was before the writing, which is what bigger adds to
  const tall = useRef(270)
  const height = grown.size || grown.times !== 1
    ? Math.max(40, Math.min(window.innerHeight * 0.75, ((size?.height ?? tall.current) + grown.size * 60) * grown.times))
    : size?.height
  const story = useRef<HTMLDivElement>(null)
  const written = () => Array.from(story.current!.querySelectorAll('p')).map(p => p.innerText.replace(/\s+/g, ' ').trim())
  function begin(start: string, caret: number) {
    markWritten()
    tall.current = scroll.current?.querySelector('.lab-field')?.getBoundingClientRect().height || tall.current
    setWriting({ start, caret })
  }
  function write(event: React.MouseEvent<HTMLDivElement>) {
    if ((event.target as Element).closest('a, button') || !matchMedia('(hover: hover)').matches || !getSelection()?.isCollapsed) return
    const paragraphs = Array.from(event.currentTarget.querySelectorAll('p')), text = written()
    const at = getSelection()!, n = paragraphs.findIndex(p => p.contains(at.anchorNode))
    let caret = text.join('\n').length
    if (n >= 0) {
      const range = document.createRange()
      range.setStart(paragraphs[n], 0)
      range.setEnd(at.anchorNode!, at.anchorOffset)
      caret = text.slice(0, n).join('\n').length + (n ? 1 : 0) + Math.min(range.toString().length, text[n].length)
    }
    begin(text.join('\n'), caret)
  }
  const typeSample = Object.hasOwn(treatments, bioStyle)
  const weatherInBio = Object.hasOwn(openings, bioStyle)
  const [school, degree, fieldOfStudy] = cliHeadline(bioStyle === 'phd')
  const bio = (
    <div className={solo ? 'lab-about' : 'lab-intro'} data-bio={bioStyle}>
      {bioStyle === 'window'
        ? <h2 className="window-bar"><span className="window-caption">about.txt</span></h2>
        : !solo && <h2><CommandPrefix />{writing ? <>nano about <button className="word-action word-play" onClick={() => { setWriting(null); setGrown({ size: 0, times: 1 }); controls.words.apply({ lit: [], opened: [], pace: 1, size: 0, times: 1, apart: 1, x: 0, y: 0 }) }}>back</button></> : 'cat about'}</h2>}
      {writing ? <EditableBio {...writing} controls={{ ...controls.words, apply: state => { setGrown({ size: state.size, times: state.times }); controls.words.apply(state) } }} /> : <div ref={story} className="lab-story" onClick={write}>
        {typeSample ? <TypeSample treatment={bioStyle as Treatment} controls={{ ...controls, play: toggleWeather, weatherOpen: weather.open }} /> : <>
          {bioStyle !== 'hci' && <p className="lab-headline"><span className="bio-focus">{school}</span>{degree}<span className="bio-focus">{fieldOfStudy}</span></p>}
          <BioParagraph text={ABOUT_PARAS[1].replace(/^HCI\b/, 'Human-Computer Interaction')} />
          <BioParagraph text={CLI_BIO.istanbul} />
        </>}
      </div>}
      {tip === 'write' && !writing && <WriteTip dismiss={dismiss} write={() => { const text = written(); begin(text.join('\n'), text[0].length) }} />}
    </div>
  )
  const drawer = panel && (
    <div key={panel} className="lab-drawer">
      {panel === 'about' && bio}
      {panel === 'projects' && work('Projects', projects)}
      {panel === 'tidbits' && work('Tidbits', tidbits)}
    </div>
  )

  const weatherButton = (
    <div className="lab-weather">
      <WeatherControl {...weather} shuffle={shuffle} showStory={!weatherInBio} />
    </div>
  )

  return (
    <div className="lab no-open" data-layout={layout} data-expanded={expanded} data-filled={filled ?? undefined}>
      <div className="lab-scroll" ref={scroll}>
        <div className="lab-sheet" style={size && {
          justifyContent: dragTop === undefined ? undefined : 'flex-start',
          paddingTop: dragTop,
          width: centeredField ? `min(${size.width}px, 100% - 34px)` : undefined,
        }}>
          <header ref={header} className="lab-head">
            <h1 className="home-title"><DecodeLabel term="Defne Genç" meaning="wassup" /></h1>
            <p className="lab-degree"><span>Computer Science PhD</span> @ Stanford University</p>
            <div className="lab-actions" ref={actions}>
              <button className="lab-menu" ref={menuButton} aria-expanded={menuOpen} aria-controls="portfolio-links"
                onClick={() => setMenuOpen(!menuOpen)}>
                Menu <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden><path fill="currentColor" d="M0 0h10v2H8v2H6v2H4V4H2V2H0z" /></svg>
              </button>
              <nav className="lab-links" id="portfolio-links" aria-label="Portfolio" onClick={() => setMenuOpen(false)}>
                <a href={guiHref} title="Switch to the graphical user interface">Switch to GUI<span> ↗</span></a>
                <a href="https://linkedin.com/in/-defne" target="_blank" rel="noreferrer">LinkedIn<span> ↗</span></a>
                <button className="lab-menu-weather" onClick={toggleWeather}>
                  Weather <Trigger sky={(weather.override ?? weather.live)?.s} />
                </button>
              </nav>
              {solo && terminalButton}
              {weatherButton}
              {tip === 'gui' && <GuiTip href={guiHref} dismiss={dismiss} mascot={mascot} face={face} />}
            </div>
          </header>
          <main className="lab-main" style={size ? { '--field-width': `${size.width}px` } as CSSProperties : undefined}>
            <div className="lab-field" data-grown={raised || undefined} data-settling={(!!project || !!filled) && roomy || undefined}
              style={{ height, '--rest': height ? `${height}px` : undefined } as CSSProperties}>
              {guiClosed && !tip && !busy && !menuOpen && !project && <GuiPeek mascot={mascot} onCatch={keyboard => {
                previewGui()
                requestAnimationFrame(() => {
                  if (keyboard) document.querySelector<HTMLElement>('.gui-tip a')?.focus()
                })
              }} />}
              <div className="lab-clip" ref={clip} role="button" tabIndex={0} aria-expanded={expanded || weather.open}
                aria-label={expanded ? 'Exit full canvas' : 'Canvas weather and display settings'} data-weather-trigger onClick={toggleWeather}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); toggleWeather() }
                }}>
                <div className="lab-surface">{field}</div>
              </div>
              <ProjectFill project={project} fill={fill} look={look} onNext={nextProject} clip={clip} scroller={scroll} from={clicked}
                onClose={closeProject} onShown={setFilled} />
              <button className="lab-resize" aria-label="Resize animation" title="Drag the corner or use arrow keys to resize the animation. Double-click to reset."
                onDoubleClick={reset}
                onClick={e => { if (e.detail === 0) reset() }}
                onKeyDown={e => {
                  if (e.key === 'Home') { e.preventDefault(); reset(); return }
                  if (!e.key.startsWith('Arrow')) return
                  e.preventDefault()
                  const { offsetWidth, offsetHeight } = e.currentTarget.parentElement!
                  resize(offsetWidth + (e.key === 'ArrowLeft' ? -40 : e.key === 'ArrowRight' ? 40 : 0),
                    offsetHeight + (e.key === 'ArrowUp' ? -40 : e.key === 'ArrowDown' ? 40 : 0))
                }}
                onPointerDown={e => {
                  const head = header.current!
                  setDragTop(head.getBoundingClientRect().top - head.parentElement!.getBoundingClientRect().top)
                  e.currentTarget.setPointerCapture(e.pointerId)
                  const { width, height } = e.currentTarget.parentElement!.getBoundingClientRect()
                  // The split column grows to the right. Centred fields grow on both edges.
                  const scale = layout === 'side' && window.matchMedia('(min-width: 841px)').matches ? 1 : 2
                  drag.current = { x: e.clientX, y: e.clientY, width, height, scale }
                }}
                onLostPointerCapture={() => setDragTop(undefined)}
                onPointerMove={e => {
                  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
                  const { width, height, x, y, scale } = drag.current
                  resize(width + (e.clientX - x) * scale, height + e.clientY - y)
                }}>
                <svg aria-hidden width="22" height="22" viewBox="0 0 22 22" fill="none">
                  <path d="M2 20L20 2M9 20L20 9M16 20L20 16" stroke="var(--bg)" strokeWidth="4" />
                  <path d="M2 20L20 2M9 20L20 9M16 20L20 16" stroke="currentColor" strokeWidth="2" />
                </svg>
              </button>
            </div>
            {solo ? <>{launch}{drawer}{terminal}</> : <div className="lab-copy" data-half={half}>
              <div className="lab-halves" role="group" aria-label="Show projects or about">
                <CommandPrefix />
                {(['projects', 'about'] as const).map(id =>
                  <button key={id} aria-pressed={half === id} onClick={() => setHalf(id)}>{id === 'projects' ? 'ls projects/' : 'cat about'}</button>)}
              </div>
              {bio}
              <div className="lab-work">
                <div className="lab-history" onScroll={e => e.currentTarget.toggleAttribute('data-top', e.currentTarget.scrollTop < 8)}>
                  {back}
                  {work('Projects', projects)}
                  {work('Tidbits', tidbits)}
                  {scrollback}
                </div>
                <section className="lab-console" aria-label="Command line"
                  // answers show under the lists, so running something brings those up in the same step
                  onKeyDownCapture={e => { if (e.key === 'Enter') setHalf('projects') }}
                  onClickCapture={e => { if ((e.target as Element).closest('button')) setHalf('projects') }}>{terminal}</section>
              </div>
            </div>}
          </main>
        </div>
      </div>
      {comparingIntro && <nav className="type-picker" aria-label="Compare introductions">
        <div role="group" aria-label="Opening style">
          {Object.entries(compare === 'intro' ? openings : typography).map(([key, name]) => (
            <button key={key} aria-pressed={bioStyle === key} onClick={() => {
              const url = new URL(window.location.href)
              url.searchParams.set('bio', key)
              window.history.replaceState(null, '', url)
              setBioStyle(key as BioStyle)
              scroll.current?.scrollTo(0, 0)
              setPanel('about')
            }}>{name}</button>
          ))}
        </div>
      </nav>}
      {compare === 'open' && <nav className="type-picker" aria-label="Compare how projects open">
        {([['fill', fills, fill, setFill], ['look', looks, look, setLook]] as const).map(([param, choices, picked, set]) => (
          <div key={param} role="group" aria-label={param === 'fill' ? 'Size' : 'Style'}>
            {Object.entries(choices).map(([key, name]) => (
              <button key={key} aria-pressed={picked === key} onClick={() => {
                const url = new URL(window.location.href)
                url.searchParams.set(param, key)
                window.history.replaceState(null, '', url)
                if (key === 'window') setProject(null)
                ;(set as (value: string) => void)(key)
              }}>{name}</button>
            ))}
          </div>
        ))}
      </nav>}
      {compare === 'about' && <div className="lab-options" id="lab-options">
        <div role="group" aria-label="About style">
          <span>About</span>
          <div>
            {(Object.keys(bios) as BioStyle[]).filter(style => !Object.hasOwn(treatments, style)).map(style => (
              <button key={style} aria-pressed={style === bioStyle} onClick={() => {
                const url = new URL(window.location.href)
                url.searchParams.set('bio', style)
                window.history.replaceState(null, '', url)
                setBioStyle(style)
                setPanel('about')
                requestAnimationFrame(() => scroll.current?.querySelector('[data-bio]')?.scrollIntoView({ block: 'nearest' }))
              }}>{bios[style]}</button>
            ))}
          </div>
        </div>
      </div>}
      {comparing && !comparingIntro && compare !== 'about' && compare !== 'open' && <LabOptions mascot={mascot} face={face} pick={(choice, expression) => {
        const url = new URL(window.location.href)
        url.searchParams.set('mascot', choice)
        url.searchParams.set('face', expression)
        setFace(expression)
        window.history.replaceState(null, '', url)
        setMascot(choice)
        scroll.current?.scrollTo(0, 0)
        previewGui()
      }} />}
      {comparing && !comparingIntro && compare !== 'open' && <nav className="lab-picker" aria-label="Compare layouts">
        <select aria-label="Layout" value={layout} onChange={e => change(e.target.value as LabLayout)}>
          {Object.entries(layouts).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
        </select>
        <button aria-controls="lab-options" aria-expanded={comparing} onClick={() => {
          const url = new URL(window.location.href)
          url.searchParams.delete('compare')
          window.history.replaceState(null, '', url)
          setCompare(null)
        }}>Done</button>
      </nav>}
    </div>
  )
}
