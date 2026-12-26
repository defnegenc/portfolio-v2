import { useEffect, useRef, useState, type PointerEvent } from 'react'

type Point = { x: number; y: number }
type Offsets = Record<string, Point>
type Box = { left: number; top: number; width: number; height: number }
type Gesture = Point & { initial: string[]; initialOffsets: Offsets; icons: { id: string; rect: DOMRect }[]; open?: () => void; moved?: boolean; next?: Offsets }

export function useDesktopIcons() {
  const [offsets, setOffsets] = useState<Offsets>({})
  const [selected, select] = useState<string[]>([])
  const [box, setBox] = useState<Box>()
  const [moving, setMoving] = useState(false)
  const gesture = useRef<Gesture | null>(null)
  useEffect(() => {
    try { setOffsets(JSON.parse(localStorage.getItem('star-icons-2') ?? '{}')) } catch {}
  }, [])
  const start = (event: PointerEvent, open?: () => void) => {
    if (!event.isPrimary || event.button !== 0) return
    const target = event.target as Element
    if (!open && !target.matches('.desk-root, .desk')) return
    const id = event.currentTarget.getAttribute('data-icon')
    const additive = event.shiftKey || event.metaKey || event.ctrlKey
    if (id && additive) {
      select(selected.includes(id) ? selected.filter(key => key !== id) : [...selected, id])
      return
    }
    const initial = id ? selected.includes(id) ? selected : [id] : additive ? selected : []
    const icons = Array.from(document.querySelectorAll<HTMLElement>('.desk [data-icon]'), node => ({
      id: node.dataset.icon!, rect: node.getBoundingClientRect(),
    })).filter(icon => !id || initial.includes(icon.id))
    select(initial)
    gesture.current = { x: event.clientX, y: event.clientY, initial, initialOffsets: offsets, icons, open }
    event.currentTarget.setPointerCapture(event.pointerId)
  }
  const move = (e: PointerEvent) => {
    const g = gesture.current
    if (!g || !e.isPrimary) return
    let dx = e.clientX - g.x, dy = e.clientY - g.y
    if (!g.moved && Math.hypot(dx, dy) < 4) return
    g.moved = true
    if (!g.open) {
      const left = Math.min(g.x, e.clientX), top = Math.min(g.y, e.clientY)
      const width = Math.abs(dx), height = Math.abs(dy)
      setBox({ left, top, width, height })
      const hits = g.icons.filter(({ rect: r }) => r.left < left + width && r.right > left && r.top < top + height && r.bottom > top)
      select([...new Set([...g.initial, ...hits.map(icon => icon.id)])])
      return
    }
    setMoving(true)
    // Keep the group together when one of its icons reaches an edge.
    for (const { rect } of g.icons) {
      dx = Math.max(-rect.left, Math.min(dx, innerWidth - rect.right))
      dy = Math.max(-rect.top, Math.min(dy, innerHeight - rect.bottom))
    }
    const next = { ...offsets }
    for (const { id } of g.icons) {
      const at = g.initialOffsets[id] ?? { x: 0, y: 0 }
      next[id] = { x: at.x + dx, y: at.y + dy }
    }
    g.next = next
    setOffsets(next)
  }
  const finish = (e: PointerEvent) => {
    const g = gesture.current
    if (!g || !e.isPrimary) return
    gesture.current = null
    setBox(undefined)
    setMoving(false)
    if (!g.open) return
    if (!g.moved) {
      select([])
      if (e.type === 'pointerup') g.open()
      return
    }
    try { localStorage.setItem('star-icons-2', JSON.stringify(g.next)) } catch {}
  }
  return {
    box, selected, clear: () => select([]),
    handlers: {
      onPointerDown: (e: PointerEvent) => start(e),
      onPointerMove: move, onPointerUp: finish, onPointerCancel: finish,
    },
    icon: (id: string, open: () => void) => ({
      'data-icon': id,
      'aria-pressed': selected.includes(id),
      className: selected.includes(id) && moving ? 'sicon dragging' : 'sicon',
      style: offsets[id] ? { transform: `translate(${offsets[id].x}px, ${offsets[id].y}px)` } : undefined,
      onPointerDown: (e: PointerEvent) => start(e, open),
      onClick: (e: React.MouseEvent) => { if (e.detail === 0) open() },
    }),
  }
}
