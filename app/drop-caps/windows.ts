// Let the grid arrange the windows until someone moves or sizes one of them.
// Freeze both rectangles then, so the other window never jumps to fill a gap.
export function setupWindows(desktop: HTMLElement) {
  const windows = Array.from(desktop.querySelectorAll<HTMLElement>('section'))
  const wide = matchMedia('(min-width: 821px)')
  const events = new AbortController()
  const options = { signal: events.signal }
  const pad = 8
  function reset() {
    for (const win of windows) {
      delete win.dataset.floating
      win.style.removeProperty('left')
      win.style.removeProperty('top')
      win.style.removeProperty('width')
      win.style.removeProperty('height')
    }
  }
  function place(win: HTMLElement, x: number, y: number, w: number, h: number) {
    const width = Math.min(innerWidth - pad * 2, Math.max(360, w))
    const height = Math.min(innerHeight - pad * 2, Math.max(220, h))
    win.dataset.floating = 'true'
    Object.assign(win.style, {
      left: Math.max(pad, Math.min(innerWidth - pad - width, x)) + 'px',
      top: Math.max(pad, Math.min(innerHeight - pad - height, y)) + 'px',
      width: width + 'px', height: height + 'px',
    })
  }
  function freeze() {
    if (windows[0].dataset.floating) return
    const boxes = windows.map(win => win.getBoundingClientRect())
    windows.forEach((win, i) => {
      const { x, y, width, height } = boxes[i]
      place(win, x, y, width, height)
    })
  }
  for (const win of windows) {
    const bar = win.querySelector('header')!
    const grip = win.querySelector<HTMLButtonElement>('[data-grip]')!
    function focus() {
      if (wide.matches) windows.forEach(other => other.style.zIndex = other === win ? '2' : '1')
    }
    win.addEventListener('pointerdown', focus, { ...options, capture: true })
    win.addEventListener('focusin', focus, options)
    function begin(event: PointerEvent) {
      if (!wide.matches || event.button !== 0 || !event.isPrimary) return
      const handle = event.currentTarget as HTMLElement
      const sizing = handle === grip
      if (!sizing && (event.target as Element).closest('a, button')) return
      event.preventDefault()
      const { clientX, clientY, pointerId } = event
      const { x, y, width, height } = win.getBoundingClientRect()
      handle.setPointerCapture(pointerId)
      handle.onpointermove = move => {
        if (move.pointerId !== pointerId || !handle.hasPointerCapture(pointerId)) return
        const dx = move.clientX - clientX, dy = move.clientY - clientY
        freeze()
        if (sizing) {
          place(win, x, y, Math.min(width + dx, innerWidth - x - pad), Math.min(height + dy, innerHeight - y - pad))
        } else place(win, x + dx, y + dy, width, height)
      }
      handle.onlostpointercapture = () => { handle.onpointermove = null }
    }
    bar.addEventListener('pointerdown', begin, options)
    grip.addEventListener('pointerdown', begin, options)
    bar.addEventListener('dblclick', event => {
      if (!(event.target as Element).closest('a, button')) reset()
    }, options)
    grip.addEventListener('keydown', event => {
      if (event.key === 'Escape') { reset(); return }
      const dx = event.key === 'ArrowLeft' ? -12 : event.key === 'ArrowRight' ? 12 : 0
      const dy = event.key === 'ArrowUp' ? -12 : event.key === 'ArrowDown' ? 12 : 0
      if (!dx && !dy) return
      event.preventDefault()
      freeze()
      const { x, y, width, height } = win.getBoundingClientRect()
      if (event.shiftKey) place(win, x + dx, y + dy, width, height)
      else place(win, x, y, width + dx, height + dy)
    }, options)
    grip.addEventListener('click', e => { if (e.detail === 0) reset() }, options)
  }
  window.addEventListener('resize', () => {
    if (!wide.matches) {
      reset()
      windows.forEach(win => win.style.removeProperty('z-index'))
    } else if (windows[0].dataset.floating) {
      windows.forEach(win => {
        const { x, y, width, height } = win.getBoundingClientRect()
        place(win, x, y, width, height)
      })
    }
  }, options)
  return () => events.abort()
}
