import { useEffect, useLayoutEffect, useRef, type RefObject } from 'react'
import { CARDS } from '@/components/cards'

/* A project opens where the canvas is, like a file in `less`: its page, with
   the keys along the bottom. */

// `embed` is the address to show live, or null when the site refuses frames.
// `path` is where it lives in the terminal, like projects/bloom.
export type Filled = { slug: string; name: string; path: string; embed: string | null }

// Pictures composed for this space. The canvas can be any shape, so each one is
// shown whole, and its own flat color carries on to the edges.
const ground: Record<string, string> = {
  bloom: '#d9f0c2', mydrift: '#f9f8f4', learningetal: '#fff', dishcovery: '#dd5b2f', 'drop-caps': '#f4f2ec', kilim: '#0c0b09',
}
export const preview = (slug: string) => `/previews/${slug}.jpg`
// these move: a short silent loop instead of a still
const clips = new Set(['kilim', 'mydrift'])

// On narrow screens the canvas is too short to read in, so `tall` reaches down
// to the bottom of the screen and shows the project's own page.
export default function ProjectFill({ project, tall, onNext, scroller, onClose }: {
  project: Filled
  tall: boolean
  onNext: () => void
  scroller: RefObject<HTMLDivElement | null>
  onClose: () => void
}) {
  const root = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLButtonElement>(null)
  const card = CARDS[project.slug]

  useLayoutEffect(() => {
    const box = root.current!, area = scroller.current!
    area.scrollTop = 0
    const place = () => {
      box.style.bottom = tall ? Math.min(0, box.parentElement!.getBoundingClientRect().bottom - area.getBoundingClientRect().bottom + 14) + 'px' : ''
    }
    place()
    const observer = new ResizeObserver(place)
    observer.observe(area)
    observer.observe(box.parentElement!)
    return () => observer.disconnect()
  }, [project.slug, tall, scroller])

  // like less, it takes the keys, even from a prompt you typed in
  useEffect(() => { back.current?.focus({ preventScroll: true }) }, [project.slug])
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.('input, textarea, [contenteditable]')) return
      if (e.key === 'q') onClose()
      else if (e.key === 'n') onNext()
      else if (e.key === 'o') window.open(card.link.href, '_blank', 'noopener')
      else return
      // the terminal takes any letter typed on the page, so these stop here
      e.preventDefault()
      e.stopImmediatePropagation()
    }
    window.addEventListener('keydown', key, true)
    return () => window.removeEventListener('keydown', key, true)
  })

  return (
    <section className="lab-fill" ref={root} data-tall={tall || undefined} aria-label={project.name}>
      {tall && project.embed
        ? <iframe key={project.slug} src={project.embed} title={project.name} onLoad={e => {
          // Escape works inside pages from this site too
          try { e.currentTarget.contentWindow?.addEventListener('keydown', k => { if (k.key === 'Escape') onClose() }) } catch {}
        }} />
        // one stop for the keyboard: the same link is in the bar below
        : <a className="fill-card" key={project.slug} href={card.link.href} target="_blank" rel="noreferrer" tabIndex={-1} aria-label={`Open ${card.title} in a new tab`}>
          <div className="fill-text">
            <h2>{card.title}</h2>
            <p>{card.text}</p>
            {tall && card.points?.map(point => <p key={point}>{point}</p>)}
          </div>
          <div className="fill-pic" data-pattern={!ground[project.slug] || undefined} style={{ background: ground[project.slug] }}>
            {clips.has(project.slug) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches
              ? <video src={`/previews/${project.slug}.mp4`} poster={preview(project.slug)} autoPlay muted loop playsInline aria-hidden />
              : <img src={preview(project.slug)} alt="" />}
          </div>
        </a>}
      <div className="fill-status">
        <span>{project.path}</span>
        <button onClick={onNext}><b>n</b> next</button>
        <a href={card.link.href} target="_blank" rel="noreferrer"><b>o</b> new tab ↗</a>
        <button ref={back} onClick={onClose}><b>q</b> back</button>
      </div>
    </section>
  )
}
