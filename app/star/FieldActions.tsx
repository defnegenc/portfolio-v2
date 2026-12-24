import { useEffect, useRef, useState } from 'react'

export default function FieldActions({ shuffle, add }: { shuffle: () => void; add: (count: number) => void }) {
  const [expanded, setExpanded] = useState(false)
  const root = useRef<HTMLDivElement>(null)
  const toggle = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!expanded) return
    const outside = (event: Event) => {
      if (!root.current?.contains(event.target as Node)) setExpanded(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.stopPropagation()
      setExpanded(false)
      toggle.current?.focus()
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('focusin', outside)
    document.addEventListener('keydown', escape)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('focusin', outside)
      document.removeEventListener('keydown', escape)
    }
  }, [expanded])

  return (
    <div className="field-actions" ref={root}>
      <button className="cmd shuffle" aria-label="Shuffle" title="Shuffle this field’s weather and time" onClick={() => { setExpanded(false); shuffle() }}>
        <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
          <path d="M1 4h2c4 0 6 8 10 8h2m-3-3 3 3-3 3M1 12h2c1.5 0 2.6-1.2 3.6-2.5M9.4 6.5C10.5 5 11.5 4 13 4h2m-3-3 3 3-3 3" />
        </svg>
        <span>Shuffle</span>
      </button>
      <button className="cmd cmd-black new-field" onClick={() => { setExpanded(false); add(1) }} title="Add another field">
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden><path d="M5 0v10M0 5h10" stroke="currentColor" strokeWidth="2" /></svg>
        New field
      </button>
      <button className="cmd cmd-black batch" ref={toggle} aria-expanded={expanded} aria-label="Add multiple fields" title="Add multiple fields" onClick={() => setExpanded(!expanded)}>
        <svg width="10" height="6" viewBox="0 0 10 6" aria-hidden><path d="M0 0h10L5 6z" fill="currentColor" /></svg>
      </button>
      {expanded && <div className="field-options" role="group" aria-label="Add multiple fields">
        {[2, 4, 6].map(n => <button key={n} onClick={() => { setExpanded(false); add(n) }}>Add {n} fields</button>)}
      </div>}
    </div>
  )
}
