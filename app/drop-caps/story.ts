import type { FieldProps, startField } from '@/components/asciiField'
import type { startPicture } from './pictures'

// Both the preview and an offline export mount just the visible initials.
export function mountStory(article: HTMLElement, field: typeof startField, picture: typeof startPicture, site: string) {
  const patterns: Record<string, FieldProps> = JSON.parse(article.dataset.patterns!)
  const running = new Map<HTMLElement, (() => void) | undefined>()
  let dialog: HTMLDialogElement | undefined
  function hide(layer: HTMLElement) {
    running.get(layer)?.()
    running.delete(layer)
    layer.replaceChildren()
  }
  function show(layer: HTMLElement) {
    if (running.has(layer) || !layer.dataset.field) return
    const canvas = document.createElement('canvas')
    layer.replaceChildren(canvas)
    const config = JSON.parse(layer.dataset.field)
    const restart = () => {
      if (canvas.parentNode === layer) { hide(layer); show(layer) }
    }
    running.set(layer, config.picture
      ? picture(canvas, config.picture, config.lightMode, config.color)
      : field(canvas, restart, config))
  }

  function update(layer: HTMLElement) {
    const data = layer.dataset
    const controls = layer.closest('p')!.querySelectorAll<HTMLElement>('button[data-picture]')
    let selected: HTMLElement | undefined, tint: string | undefined
    for (const control of controls) {
      const { picture, color, number } = control.dataset
      const active = color ? color === data.tint && number === data.tintNumber
        : picture === data.scene && number === data.number
      if (active && color) tint = color
      else if (active) selected = control
      control.setAttribute('aria-pressed', String(active))
    }
    if (!selected) { delete data.scene; delete data.index }
    if (!tint) delete data.tint
    const scene = data.scene
    const index = Number(data.index ?? 0)
    const cycle = ['Cipher', 'Storm', 'Tiles', 'Code', 'Brush', 'Rain', 'Snow', 'Threads', 'Cloud']
    const rain = ['Rain', 'Cipher', 'Tiles', 'Code']
    const pattern = scene === 'pixels' ? cycle[index % cycle.length]
      : scene === 'Rain' ? rain[index % rain.length] : scene || data.base!
    const falling = scene === 'Rain' || (!scene && data.falling)
    const lightMode = article.dataset.theme === 'light'
    const color = tint || (data.base !== 'Plain' && data.swatch)
    const config = pattern === 'Plain' ? (color ? patterns.Tiles : null) : patterns[pattern] || { picture: pattern }
    data.pattern = pattern
    data.field = config ? JSON.stringify({
      ...config, lightMode,
      ...(falling && { motion: 'trickle', rain: true, breathe: false }),
      ...(color && { color: color === 'ink' ? undefined : color }),
    }) : ''
    layer.parentElement!.dataset.plain = String(!config)
    hide(layer)
  }
  const layers = article.querySelectorAll<HTMLElement>('.initial-art')
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) show(target as HTMLElement)
      else hide(target as HTMLElement)
    }
  }, { rootMargin: '80px' })
  const beforePrint = () => layers.forEach(show)
  const afterPrint = () => {
    observer.disconnect()
    layers.forEach(layer => observer.observe(layer))
  }
  layers.forEach(layer => { update(layer); observer.observe(layer) })
  window.addEventListener('beforeprint', beforePrint)
  window.addEventListener('afterprint', afterPrint)
  function openSite() {
    if (dialog) { dialog.focus(); return }
    dialog = document.createElement('dialog')
    dialog.className = 'story-window'
    dialog.dataset.style = 'hybrid'
    dialog.dataset.theme = article.dataset.theme
    dialog.setAttribute('aria-label', 'defne.io')
    dialog.innerHTML = '<header><button aria-label="Close website">×</button><span>defne.io</span><a href="https://defne.io" target="_blank" rel="noopener">Full screen ↗</a></header><iframe title="defne.io, the command line"></iframe>'
    dialog.querySelector('iframe')!.src = site + '?builderTheme=' + article.dataset.theme
    dialog.querySelector('button')!.onclick = () => dialog?.close()
    dialog.onclose = () => { dialog?.remove(); dialog = undefined }
    // Anchor the corner before the browser starts a native resize. Otherwise
    // an auto-centred dialog expands in both directions under the pointer.
    dialog.onpointerdown = event => {
      if (!dialog || event.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      dialog.style.margin = '0'
      dialog.style.left = rect.x + 'px'
      dialog.style.top = rect.y + 'px'
    }
    const bar = dialog.querySelector('header')!
    bar.dataset.chrome = dialog.dataset.style
    bar.onpointerdown = event => {
      if (!dialog || (event.target as Element).closest('button,a')) return
      const rect = dialog.getBoundingClientRect()
      const dx = event.clientX - rect.x, dy = event.clientY - rect.y
      bar.setPointerCapture(event.pointerId)
      bar.onpointermove = move => {
        if (!dialog || !bar.hasPointerCapture(move.pointerId)) return
        dialog.style.margin = '0'
        dialog.style.left = Math.max(0, Math.min(innerWidth - rect.width, move.clientX - dx)) + 'px'
        dialog.style.top = Math.max(0, Math.min(innerHeight - rect.height, move.clientY - dy)) + 'px'
      }
    }
    document.body.append(dialog)
    dialog.showModal()
  }
  function click(event: MouseEvent) {
    const target = event.target as Element
    const button = target.closest<HTMLElement>('[data-picture]')
      ?? target.closest('.canvas-initial')?.parentElement?.querySelector<HTMLElement>('[data-leading]')
    if (!button) return
    const next = button.dataset.picture!
    if (next === 'site') {
      event.preventDefault()
      openSite()
      return
    }
    const layer = button.closest('p')?.querySelector<HTMLElement>('.initial-art')
    if (!layer) return
    const data = layer.dataset
    const { color, number } = button.dataset
    if (color) {
      if (data.tint === color && data.tintNumber === number) delete data.tint
      else { data.tint = color; data.tintNumber = number }
    } else {
      const same = next === data.scene && number === data.number
      const cycle = next === 'pixels' || next === 'Rain'
      data.scene = same && !cycle ? '' : next
      data.index = String(same ? Number(data.index) + 1 : Number(number))
      data.number = number
    }
    update(layer)
    show(layer)
    const bounds = layer.getBoundingClientRect()
    if (bounds.top < article.getBoundingClientRect().top || bounds.top < 0) {
      layer.scrollIntoView({ block: 'nearest' })
    }
  }
  article.addEventListener('click', click)
  return () => {
    observer.disconnect()
    layers.forEach(hide)
    window.removeEventListener('beforeprint', beforePrint)
    window.removeEventListener('afterprint', afterPrint)
    article.removeEventListener('click', click)
    dialog?.remove()
  }
}
