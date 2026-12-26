import WindowClose from '@/components/WindowClose'
import { useEffect, useRef, useState } from 'react'

type Tip = 'write' | 'gui'

function remembered(key: string) {
  try { return sessionStorage.getItem(key) === 'seen' }
  catch { return false }
}

function remember(key: string) {
  try { sessionStorage.setItem(key, 'seen') } catch {}
}

const guiClosedKey = 'lab-tip-gui-closed'
const writeKey = 'lab-tip-write'
// a mouse can click into the text, a finger can't, and in a narrow window the text waits behind a toggle
const canWrite = () => matchMedia('(hover: hover) and (min-width: 841px)').matches

// Show one hint at a time: first that the text can be changed, then the GUI. A link with ?tip=write or ?tip=gui previews it again.
export function useLabTips(busy: boolean, comparing: boolean) {
  const [tip, setTip] = useState<Tip | null>(null)
  const [guiClosed, setGuiClosed] = useState<boolean | null>(null)
  useEffect(() => { setGuiClosed(remembered(guiClosedKey)) }, [])
  useEffect(() => {
    if (guiClosed === null || busy || window.self !== window.top) {
      if (tip === 'write') setTip(null)
      return
    }
    const url = new URL(window.location.href)
    const preview = url.searchParams.get('tip')
    const next = preview === 'gui' || preview === 'write' ? preview
      : canWrite() && !remembered(writeKey) ? 'write' : !guiClosed ? 'gui' : null
    if (!next || tip || (comparing && !preview)) return
    const show = () => {
      if (document.activeElement?.closest('input, textarea') || document.querySelector('.lab-resize:active')) {
        timer = window.setTimeout(show, 1000)
        return
      }
      if (preview) {
        url.searchParams.delete('tip')
        window.history.replaceState(null, '', url)
      }
      if (next === 'write') remember(writeKey)
      setTip(next)
    }
    let timer = window.setTimeout(show, preview ? 100 : next === 'gui' ? 8000 : 4500)
    return () => window.clearTimeout(timer)
  }, [busy, comparing, tip, guiClosed])
  useEffect(() => {
    if (tip !== 'write') return
    const long = window.setTimeout(() => setTip(null), 15_000)
    const away = (e: Event) => {
      if (!(e.target as Element).closest('.lab-tip')) setTip(null)
    }
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || (e.target as Element).closest('input, textarea, .lab-resize')) setTip(null)
    }
    window.addEventListener('pointerdown', away)
    window.addEventListener('focusin', away)
    window.addEventListener('keydown', key)
    return () => {
      window.clearTimeout(long)
      window.removeEventListener('pointerdown', away)
      window.removeEventListener('focusin', away)
      window.removeEventListener('keydown', key)
    }
  }, [tip])
  const dismiss = () => {
    if (tip === 'gui') {
      remember(guiClosedKey)
      setGuiClosed(true)
    }
    setTip(null)
  }
  return {
    tip, dismiss, guiClosed,
    markWritten: () => { remember(writeKey); setTip(null) },
    previewGui: () => setTip('gui'),
  }
}

export type Face = 'happy' | 'smile'
export type Mascot = 'classic' | 'compact' | 'wide' | 'laptop'

const screens: Record<Mascot, [number, number, number, number]> = {
  classic: [9, 6, 21, 15],
  compact: [8, 5, 23, 16],
  wide: [5, 7, 29, 14],
  laptop: [8, 10, 23, 12],
}

const sparkle = 'M3 0h1v3h3v1H4v3H3V4H0V3h3z'
const smallSparkle = 'M2 0h1v2h2v1H3v2H2V3H0V2h2z'

const visits = ['top-right', 'top-left', 'left', 'top-center', 'top-left', 'right'] as const

export function GuiPeek({ mascot, onCatch }: { mascot: Mascot; onCatch: (keyboard: boolean) => void }) {
  const [visit, setVisit] = useState(0)
  return (
    <div className="gui-peek" data-edge={visits[visit]}>
      <button type="button" aria-label="Show the GUI tip"
        onAnimationIteration={() => setVisit(i => (i + 1) % visits.length)}
        onClick={event => onCatch(event.detail === 0)}>
        <Computer variant={mascot} face={visit % 3 === 1 ? 'smile' : 'happy'} sparkles={false} />
      </button>
    </div>
  )
}

export function Computer({ variant, face, sparkles = true }: { variant: Mascot; face: Face; sparkles?: boolean }) {
  const [x, y, width, height] = screens[variant]
  return (
    <svg aria-hidden width="78" height="74" viewBox="0 0 39 37" shapeRendering="crispEdges" fill="var(--ink)">
      {variant === 'classic' && <>
        <path d="M8 2h23v1h2v2h1v25h-1v2h-2v3H8v-3H6v-2H5V5h1V3h2z" />
        <path fill="var(--bg)" d="M8 4h23v1h1v24h-1v1H8v-1H7V5h1zM10 32h19v1H10z" />
        <path d="M19 24h10v2H19zM9 25h3v3H9zM13 27h3v1h-3z" />
      </>}
      {variant === 'compact' && <>
        <path d="M6 1h27v2h2v27h-2v2h-2v2H8v-2H6v-2H4V3h2z" />
        <path fill="var(--bg)" d="M6 3h27v26H6zM10 31h19v1H10z" />
        <path d="M21 24h10v2H21zM8 24h3v2H8z" />
      </>}
      {variant === 'wide' && <>
        <path d="M3 3h33v2h2v19h-2v2H23v3h10v2h2v3H4v-3h2v-2h10v-3H3v-2H1V5h2z" />
        <path fill="var(--bg)" d="M3 5h33v19H3zM18 26h3v3h-3zM6 31h27v1H6z" />
      </>}
      {variant === 'laptop' && <>
        <path d="M6 6h27v2h2v17h2v3h2v4h-2v2H2v-2H0v-4h2v-3h2V8h2z" />
        <path fill="var(--bg)" d="M6 8h27v16H6zM4 26h31v2h2v3H2v-3h2z" />
        <path d="M6 27h27v1H6zM16 29h7v1h-7z" />
      </>}
      <rect x={x} y={y} width={width} height={height} fill="var(--award)" />
      <g transform={`translate(11 ${y + Math.floor((height - 8) / 2)})`} fill="var(--bg)">
        <path d={face === 'happy'
          ? 'M0 2h2V0h3v2h2v2H5V2H2v2H0zm10 0h2V0h3v2h2v2h-2V2h-3v2h-2zM6 6h5v2H6z'
          : 'M3 0h2v2H3zM12 0h2v2h-2zM3 4h1v1H3zM4 5h1v1H4zM5 6h7v1H5zM12 5h1v1h-1zM13 4h1v1h-1z'} />
      </g>
      {sparkles && <g fill="var(--award)">
        <path transform="translate(32 0)" d={sparkle} />
        <path transform="translate(0 20)" d={smallSparkle} />
        <path transform="translate(33 27)" d={smallSparkle} />
      </g>}
    </svg>
  )
}

export function GuiTip({ href, dismiss, mascot, face }: { face: Face; href: string; dismiss: () => void; mascot: Mascot }) {
  const tip = useRef<HTMLElement>(null)
  const drag = useRef<{ x: number; y: number } | null>(null)
  const [position, setPosition] = useState<{ left: number; top: number }>()
  const moved = !!position
  useEffect(() => {
    if (!moved) return
    const reset = () => setPosition(undefined)
    window.addEventListener('resize', reset)
    return () => window.removeEventListener('resize', reset)
  }, [moved])
  return (
    <aside ref={tip} className="lab-tip gui-tip" aria-label="Try the GUI" data-moved={moved || undefined}
      style={position && { ...position, right: 'auto', bottom: 'auto' }}>
      <div className="window-bar"
        onPointerDown={e => {
          if (!e.isPrimary || e.button !== 0 || !tip.current) return
          const box = tip.current.getBoundingClientRect()
          drag.current = { x: e.clientX - box.left, y: e.clientY - box.top }
          e.currentTarget.setPointerCapture(e.pointerId)
        }}
        onPointerMove={e => {
          const el = tip.current
          if (!el?.offsetParent || !drag.current || !e.currentTarget.hasPointerCapture(e.pointerId)) return
          const parent = el.offsetParent.getBoundingClientRect()
          setPosition({
            left: Math.max(6, Math.min(e.clientX - drag.current.x, innerWidth - el.offsetWidth - 10)) - parent.left,
            top: Math.max(6, Math.min(e.clientY - drag.current.y, innerHeight - el.offsetHeight - 10)) - parent.top,
          })
        }}
        onLostPointerCapture={() => { drag.current = null }}>
        <WindowClose label="Dismiss GUI tip" onClose={dismiss} />
        <span className="window-caption">defne.exe</span>
      </div>
      <div className="gui-tip-body">
        <Computer variant={mascot} face={face} />
        <div>
          <p><strong>Wait!</strong> Did you know this site has a desktop version?</p>
          <a href={href}>Switch to GUI ↗</a>
        </div>
      </div>
    </aside>
  )
}

export function WriteTip({ write, dismiss }: { write: () => void; dismiss: () => void }) {
  return (
    <aside className="lab-tip write-tip" aria-label="Writing tip">
      <button aria-label="Dismiss writing tip" onClick={dismiss}>×</button>
      <button onClick={write}>Click into this text and type a word, like snow.</button>
    </aside>
  )
}
