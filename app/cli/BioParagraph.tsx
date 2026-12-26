import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { ABOUT_LINKS } from '@/components/aboutContent'
import { scramble } from '@/components/scramble'

const meanings = {
  HCI: 'Human-Computer Interaction',
  GUI: 'Graphical User Interface',
  CLI: 'Command-Line Interface',
  WYSIWYG: 'What You See Is What You Get',
  LLMs: 'Large Language Models',
}

function Meaning({ text }: { text: string }) {
  const label = useRef<HTMLSpanElement>(null)
  const [display, setDisplay] = useState(text)

  useLayoutEffect(() => {
    const el = label.current!
    const position = () => {
      const anchor = el.parentElement!.getBoundingClientRect()
      const width = el.offsetWidth
      const center = anchor.left + anchor.width / 2 - width / 2
      el.style.left = Math.max(10, Math.min(center, window.innerWidth - width - 10)) - anchor.left + 'px'
      el.style.top = anchor.top < el.offsetHeight + 12 ? 'calc(100% + 5px)' : ''
    }
    position()
    window.addEventListener('resize', position)
    return () => window.removeEventListener('resize', position)
  }, [])

  useEffect(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    let resolved = 0
    const tick = () => {
      setDisplay(text.slice(0, resolved) + scramble(text.length - resolved))
      if (resolved === text.length) window.clearInterval(timer)
      resolved = Math.min(text.length, resolved + 2)
    }
    const timer = window.setInterval(tick, 40)
    tick()
    return () => window.clearInterval(timer)
  }, [text])

  return <span ref={label} className="bio-meaning" aria-hidden>{display}</span>
}

export function DecodeLabel({ term, meaning }: { term: string; meaning: string }) {
  const [active, setActive] = useState(false)
  const firstTap = useRef(false)
  const events = {
    'aria-label': term + ', ' + meaning,
    onPointerEnter: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') setActive(true) },
    onPointerLeave: (e: React.PointerEvent) => { if (e.pointerType === 'mouse') setActive(false) },
    onPointerDown: (e: React.PointerEvent) => { firstTap.current = e.pointerType === 'touch' && !active },
    onFocus: () => setActive(true),
    onBlur: () => setActive(false),
    onKeyDown: (e: React.KeyboardEvent) => {
      firstTap.current = false
      if (e.key === 'Escape') setActive(false)
    },
    onClick: (e: React.MouseEvent) => {
      if (firstTap.current) e.preventDefault()
      firstTap.current = false
      setActive(true)
    },
  }

  return (
    <span className="bio-acronym" data-term={term}>
      {term === 'GUI'
        ? <a {...events} href={ABOUT_LINKS.GUI} target="_top">{term}</a>
        : <button type="button" {...events}>{term}</button>}
      {active && <Meaning text={meaning} />}
    </span>
  )
}

/* `seen` lists terms an earlier paragraph already underlined, so they print as
   plain words here. */
export default function BioParagraph({ text, seen = [] }: { text: string; seen?: string[] }) {
  const words = text.replace(/\[(GUI|CLI)\]/g, '$1').split(/\b(Human-Computer Interaction|Xerox Alto|WYSIWYG|Early designs of the GUI|AI’s GUI|GUI|CLI|HCI|LLMs)\b/)
  return (
    <p>{words.map((word, i) => {
      if (i % 2 === 0) return word
      if (word === 'Early designs of the GUI') return (
        <a key={i} className="bio-desktop-link" href={ABOUT_LINKS.GUI} target="_top"
          aria-label="Early designs of the GUI, open the desktop">
          {word}
        </a>
      )
      if (word === 'Xerox Alto') return <a key={i} className="type-history" href="https://www.computerhistory.org/revolution/input-output/14/347" target="_blank" rel="noopener">{word}</a>
      if (word === 'AI’s GUI') return <span key={i} className="type-question">AI’s {seen.includes('GUI') ? 'GUI' : <DecodeLabel term="GUI" meaning={meanings.GUI} />}</span>
      if (word === 'Human-Computer Interaction') {
        return <span className="bio-field" key={i}><span>Human</span>-Computer Interaction</span>
      }
      if (seen.includes(word)) return word
      return <DecodeLabel key={i} term={word} meaning={meanings[word as keyof typeof meanings]} />
    })}</p>
  )
}
