import type { FieldProps, startField } from '@/components/asciiField'

/** How far apart the pixels are after another tighter or sparser. Any closer and they would be one flat color. */
export const spread = (apart: number, format: string, times = 1.35) => Math.max(0.5, Math.min(8, format === 'tighter' ? apart / times : format === 'sparser' ? apart * times : apart))
/** These play once and stop, so clicking or writing their word again plays them again. */
export const once = (scene?: string) => scene === 'Growth' || scene === 'Explosion' || scene === 'Confetti' || scene === 'Storm' || scene === 'Insanity' || scene === 'Sanity'
/** Sentence punctuation stays quiet. A standalone face or row of marks can start its own scene. */
export function passing(word: string, text?: string, end = 0) {
  if (word.length > 1 && text !== undefined && !/\S/.test(text[end - word.length - 1] ?? '') && !/\S/.test(text[end] ?? '')) return false
  return /^[!?"“”‘’'«»():;\-–—]+$/.test(word)
}

// Both the preview and an offline export mount just the visible initials.
export function mountStory(article: HTMLElement, field: typeof startField, site: string) {
  const patterns: Record<string, FieldProps> = JSON.parse(article.dataset.patterns!)
  const running = new Map<HTMLElement, ReturnType<typeof startField>>()
  let dialog: HTMLDialogElement | undefined
  function hide(layer: HTMLElement) {
    // what played to its end, and which time that was
    const { scene, over } = layer.querySelector('canvas')?.dataset ?? {}
    if (over !== undefined) layer.dataset.over = scene + ' ' + over
    running.get(layer)?.()
    running.delete(layer)
    layer.replaceChildren()
  }
  const bare = ({ color, exact, lightMode, accent, hues, spectrum, hard, ...rest }: FieldProps) => JSON.stringify(rest)
  function show(layer: HTMLElement) {
    if (running.has(layer) || !layer.dataset.field) return
    const canvas = document.createElement('canvas')
    layer.replaceChildren(canvas)
    canvas.dataset.pace = layer.dataset.pace
    canvas.dataset.reverse = layer.dataset.reverse
    if (layer.dataset.fall) canvas.dataset.fall = layer.dataset.fall
    canvas.dataset.take = layer.dataset.take ?? ''
    canvas.dataset.goes = layer.dataset.goes ?? ''
    canvas.dataset.scene = layer.dataset.pattern
    // scrolling back to it or switching the lights is not asking for it again
    if (layer.dataset.over === canvas.dataset.scene + ' ' + canvas.dataset.take) canvas.dataset.over = canvas.dataset.take
    const config = JSON.parse(layer.dataset.field)
    const restart = () => {
      if (canvas.parentNode === layer) { hide(layer); show(layer) }
    }
    running.set(layer, field(canvas, restart, config))
  }

  // what pixels turns into, a new one each time it is clicked
  const cycle = ['Cipher', 'Letters', 'Storm', 'Tiles', 'Code', 'Brush', 'Snow', 'Threads', 'Cloud', 'Sunset', 'Night', 'Confetti']
  const faces: Record<string, [weight: number, family: string]> = {
    times: [400, '"Times New Roman", Times, serif'], georgia: [400, 'Georgia, serif'], arial: [400, 'Arial, sans-serif'],
    courier: [700, '"Courier New", monospace'], comic: [400, '"Comic Sans MS", "Comic Sans", cursive'],
  }
  const ruler = document.createElement('canvas').getContext('2d')!
  // a word still being typed, which waits its turn
  let held: HTMLElement | undefined
  // the last word that played because it was written
  let written: HTMLElement | undefined
  // sizes replace each other, and so do typefaces
  const kinds = [['big', 'small'], Object.keys(faces), ['bold'], ['italic']]
  // these add up, so faster faster is faster still
  const steps: Record<string, number> = { bigger: 1, smaller: -1 }, tempo: Record<string, (pace: number) => number> = {
    stop: () => 0, go: () => 1, hard: pace => Math.max(8, pace), calm: pace => pace, fast: pace => (pace || 1) * 1.8, slow: pace => (pace || 1) / 1.8,
  }
  const idOf = ({ dataset: d }: HTMLElement) => [d.color ?? d.format ?? d.picture, d.number].join(' ')
  const isPrism = (w: HTMLElement) => w.dataset.format === 'rainbow' || w.dataset.format === 'mixed'
  const isWord = (w: HTMLElement) => !w.dataset.chars || !passing(w.getAttribute('aria-label') ?? w.textContent!)
  /* The last word of each kind wins, unless another one was just typed or clicked. */
  function update(layer: HTMLElement) {
    const data = layer.dataset
    const all = Array.from(layer.closest('p')!.querySelectorAll<HTMLElement>('[data-picture]:not([data-picture=site], [data-picture=lights])')).filter(w => w !== held)
    // in a link from before, a word that was clicked again is off
    const ids = new Set(all.map(idOf)), off = (JSON.parse(data.off ?? '[]') as string[]).filter(id => ids.has(id))
    data.off = JSON.stringify(off)
    // reset switches off what is written before it, apart from words clicked since
    const reset = all.findLastIndex(w => w.dataset.format === 'reset' && !off.includes(idOf(w)))
    const again: string[] = JSON.parse(data.again ?? '[]')
    const words = all.filter((w, i) => !off.includes(idOf(w)) && (i >= reset || again.includes(idOf(w))))
    for (const word of all) if (!words.includes(word)) word.setAttribute('aria-pressed', 'false')
    // every click on bigger while it is on is one more
    const more = (JSON.parse(data.more ?? '[]') as string[]).filter(id => ids.has(id))
    data.more = JSON.stringify(more)
    const boost = words.findLast(w => ['hard', 'calm', 'go', 'stop'].includes(w.dataset.format!))
    const playback = words.findLast(w => w.dataset.format === 'go' || w.dataset.format === 'stop')
    const hard = boost?.dataset.format === 'hard'
    const boostInk = hard ? boost.dataset.ink : undefined
    const formats = words.filter(w => w.dataset.format && (w === boost || !['hard', 'calm'].includes(w.dataset.format))).flatMap(w => [w, ...more.filter(id => id === idOf(w)).map(() => w)]), tints = words.filter(w => w.dataset.color)
    const scenes = words.filter(w => !w.dataset.format && !w.dataset.color)
    const chosen = scenes.find(w => w.dataset.picture === data.scene && w.dataset.number === data.number)
    const tinted = tints.find(w => w.dataset.color === data.tint && w.dataset.number === data.tintNumber)
    // a word that is only switched off is remembered for when it comes back
    if (!chosen && !all.some(w => w.dataset.picture === data.scene && w.dataset.number === data.number)) { delete data.scene; delete data.index }
    if (!tinted && !all.some(w => w.dataset.color === data.tint && w.dataset.number === data.tintNumber)) delete data.tint
    // a question mark only takes over when it was just written, or there is nothing else
    const selected = chosen ?? scenes.findLast(isWord) ?? scenes.at(-1), tintWord = tinted ?? tints.filter(w => !selected?.dataset.own || words.indexOf(w) > words.indexOf(selected)).pop()
    // A named color replaces a rainbow, but stays in a two-color mix.
    const lastPrism = formats.findLast(isPrism)
    // Blood is always red, until a rainbow is asked for after it. Where nothing was written or clicked yet, the order in the text decides
    const red = selected?.dataset.picture === 'Blood' && lastPrism && (data.latest ? data.latest === 'blood' : words.indexOf(selected) > words.indexOf(lastPrism))
    const prism = red ? undefined : lastPrism
    const spectrum = boostInk ? 'red' : prism?.dataset.format === 'mixed' ? 'mixed' : !!prism && !(tintWord && words.indexOf(tintWord) > words.indexOf(prism))
    const shapes = kinds.flatMap(kind => formats.filter(w => kind.includes(w.dataset.format!)).slice(-1))
    // a falling word is about the canvas before it, or the one it is right in front of
    const fall = formats.findLast(w => w.dataset.format === 'fall' && (!selected || words.indexOf(w) > words.indexOf(selected) || selected.dataset.falls === w.dataset.number))
    for (const word of words) {
      const colored = !boostInk && ((spectrum && word === prism) || (spectrum !== true && word === tintWord))
      const timed = word.dataset.format === 'go' || word.dataset.format === 'stop'
        ? word === playback : word.dataset.format! in tempo && formats.includes(word)
      word.setAttribute('aria-pressed', String(word === selected || colored || shapes.includes(word) || word.dataset.format === 'reset' || word.dataset.format! in steps || word.dataset.format === 'reverse' || word.dataset.format === 'invert' || word === fall || timed || spread(1, word.dataset.format!) !== 1))
    }
    const format = shapes.map(w => w.dataset.format!)
    layer.parentElement!.dataset.format = format.join(' ')
    // 2.5x bigger, 5 times faster
    const much = (w: HTMLElement) => Number(w.dataset.times)
    const flipped = (name: string) => formats.reduce((count, w) => count + (w.dataset.format === name ? Number(w.dataset.times ?? 1) % 2 : 0), 0) % 2 === 1
    data.reverse = String(flipped('reverse') !== (selected?.dataset.picture === 'TimeBack'))
    if (fall) data.fall = 'true'; else delete data.fall
    layer.style.filter = flipped('invert') ? 'invert(1)' : ''
    data.pace = String(formats.reduce((pace, w) => w.dataset.format! in tempo && much(w) ? Math.min(60, (pace || 1) * (w.dataset.format === 'fast' ? much(w) : 1 / much(w))) : Math.min(60, tempo[w.dataset.format!]?.(pace) ?? pace), 1))
    const playing = layer.querySelector('canvas')
    // played back, the next word like it is only reached, never picked
    const nth = selected && once(selected.dataset.picture) ? Number(selected.dataset.number) : -1
    if (nth > Number(data.nth ?? nth)) data.take = String(Number(data.take ?? 0) + 1)
    data.nth = String(nth)
    data.goes = once(selected?.dataset.picture) ? selected!.dataset.times ?? '' : ''
    if (playing) { playing.dataset.pace = data.pace; playing.dataset.reverse = data.reverse; if (fall) playing.dataset.fall = 'true'; else delete playing.dataset.fall; playing.dataset.take = data.take ?? ''; playing.dataset.goes = data.goes }
    // the canvas leaves room for the letter
    const printed = layer.parentElement!.querySelector<HTMLElement>('.initial-ink')!, [weight, family] = faces[format.find(f => f in faces) ?? 'times']
    printed.style.fontFamily = family
    printed.style.fontWeight = String(weight)
    const letter = {
      text: printed.textContent,
      font: `${format.includes('italic') ? 'italic' : 'normal'} ${format.includes('bold') ? 700 : weight} 1em ${family}`,
    }
    // letters sit on a line, so a small r would be low in its square. Its ink goes in the middle instead
    ruler.font = letter.font.replace('1em', '100px')
    const m = ruler.measureText(letter.text!)
    printed.style.translate = `${(m.actualBoundingBoxLeft - m.actualBoundingBoxRight + m.width) / 200}em ${(m.actualBoundingBoxAscent - m.actualBoundingBoxDescent - m.fontBoundingBoxAscent + m.fontBoundingBoxDescent) / 200}em`
    // four rows tall to begin with, and every bigger or smaller is one more or less
    const base = format.includes('big') ? 6 : format.includes('small') ? 2 : 4
    const times = formats.reduce((n, w) => w.dataset.format! in steps && much(w) ? n * much(w) ** steps[w.dataset.format!] : n, 1)
    const rows = formats.reduce((n, w) => n + (much(w) ? 0 : steps[w.dataset.format!] ?? 0), base) * times
    layer.parentElement!.style.setProperty('--initial-size', Math.max(1, Math.min(times > 1 ? 16 : 12, rows)) + 'lh')
    const apart = formats.reduce((n, w) => spread(n, w.dataset.format!, much(w) || undefined), 1)
    const { picture: scene, chars, ink: own } = selected?.dataset ?? {}
    // each click on pixels is another canvas
    const index = scene === 'pixels' ? Number(data.index ?? 0) + Number(selected!.dataset.number) : 0, ink = own
    // a color on its own shows on the plain tiles
    const binary = hard && (!scene || scene === 'Code' && !chars)
    const pattern = binary ? 'Pulse' : scene === 'pixels' ? cycle[index % cycle.length] : scene || (tintWord || spectrum ? 'Tiles' : 'Quiet')
    const lightMode = article.dataset.theme === 'light'
    const color = boostInk || tintWord?.dataset.color || (spectrum === 'mixed' ? '#697cff' : binary ? undefined : ink)
    data.pattern = pattern
    const before = data.field
    data.field = JSON.stringify({
      ...patterns[pattern], lightMode, letter, ...(hard && { hard }),
      ...(scene === 'Growth' && ink && ink !== patterns.Growth.color && { exact: true }),
      ...(chars && { repeat: chars }),
      ...(times > 1 && { zoom: times }),
      ...(apart !== 1 && { apart }),
      ...(color && { color }), ...((tintWord || boostInk) && { exact: true, spectrum: undefined }), ...(spectrum && { spectrum }),
    })
    if (data.field === before) return false
    // only a letter whose picture really changed starts over. A new color carries on with what is there
    const now: FieldProps = JSON.parse(data.field)
    if (before && running.has(layer) && bare(now) === bare(JSON.parse(before))) { running.get(layer)?.recolor(now); return false }
    hide(layer)
    return true
  }
  let layers: HTMLElement[] = []
  const observer = new IntersectionObserver(entries => {
    for (const { target, isIntersecting } of entries) {
      if (isIntersecting) show(target as HTMLElement)
      else hide(target as HTMLElement)
    }
  }, { rootMargin: '300px' })
  // after an edit: pick up new letters, let go of deleted ones
  function refresh(typing?: HTMLElement) {
    held?.removeAttribute('data-held')
    held = typing
    held?.setAttribute('data-held', '')
    const now = Array.from(article.querySelectorAll<HTMLElement>('.initial-art'))
    for (const layer of layers) if (!now.includes(layer)) { observer.unobserve(layer); hide(layer) }
    for (const layer of now) {
      const changed = update(layer)
      if (!layers.includes(layer)) observer.observe(layer)
      else if (changed) { observer.unobserve(layer); observer.observe(layer) }
    }
    layers = now
  }
  const beforePrint = () => layers.forEach(show)
  const afterPrint = () => {
    observer.disconnect()
    layers.forEach(layer => observer.observe(layer))
  }
  for (const layer of article.querySelectorAll<HTMLElement>('.initial-art')) { delete layer.dataset.field; hide(layer) }
  refresh()
  window.addEventListener('beforeprint', beforePrint)
  window.addEventListener('afterprint', afterPrint)
  function openSite() {
    if (dialog) { dialog.focus(); return }
    dialog = document.createElement('dialog')
    dialog.className = 'story-window'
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
  function click(event: Event) {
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
    pick(button)
  }
  // Clicking a word that is on does it again. `keep` is for a word that was just typed.
  function pick(button: HTMLElement, keep = false) {
    const next = button.dataset.picture!
    const layer = button.closest('p')?.querySelector<HTMLElement>('.initial-art')
    const known = keep && passing(button.textContent!) && Array.from(button.closest('p')!.querySelectorAll<HTMLElement>('[data-picture]:not([data-format], [data-color], [data-picture=site], [data-picture=lights])')).some(word => word !== button && isWord(word))
    if (known) { held?.removeAttribute('data-held'); held = undefined; if (layer) update(layer); return }
    if (!layer || next === 'site' || next === 'lights' || button.dataset.format === 'clear') return
    const data = layer.dataset
    const { color, number } = button.dataset
    held?.removeAttribute('data-held')
    held = undefined
    const id = idOf(button), off: string[] = JSON.parse(data.off ?? '[]'), again = !keep && button.getAttribute('aria-pressed') === 'true'
    // the space after a word that is off leaves it off
    if (keep && off.includes(id)) return
    data.off = JSON.stringify(off.filter(word => word !== id))
    if (again && button.dataset.format) data.more = JSON.stringify([...JSON.parse(data.more ?? '[]'), id])
    if (button.dataset.format === 'reset') { delete data.again; delete data.more }
    else if (!keep) data.again = JSON.stringify([...JSON.parse(data.again ?? '[]'), id])
    if (next === 'Blood') data.latest = 'blood'
    else if (isPrism(button)) data.latest = 'rainbow'
    if (color) { data.tint = color; data.tintNumber = number }
    else if (!button.dataset.format) {
      // fire is orange again, whatever color came before it
      if (button.dataset.own) { delete data.tint; delete data.tintNumber }
      const same = next === data.scene && number === data.number
      data.scene = next
      data.index = String(same ? Number(data.index) + (keep ? 0 : 1) : 0)
      data.number = number
    }
    // the space after a word doesn't play it a second time
    if ((once(next) || button.dataset.format === 'hard' && once(data.pattern)) && !(keep && button === written)) data.take = String(Number(data.take ?? 0) + 1)
    if (keep) written = button
    // the same canvas starts over
    if (!update(layer) && again && !color && !button.dataset.format && !once(next)) hide(layer)
    show(layer)
    const bounds = layer.getBoundingClientRect()
    if (bounds.top < article.getBoundingClientRect().top || bounds.top < 0) {
      layer.scrollIntoView({ block: 'nearest' })
    }
  }
  // in the saved page these words are reached with the keyboard too
  function press(event: KeyboardEvent) {
    if (event.key !== 'Enter' && event.key !== ' ' || !(event.target as Element).matches('[data-picture]')) return
    event.preventDefault()
    click(event)
  }
  article.addEventListener('click', click)
  article.addEventListener('keydown', press)
  const stop = () => {
    observer.disconnect()
    layers.forEach(hide)
    window.removeEventListener('beforeprint', beforePrint)
    window.removeEventListener('afterprint', afterPrint)
    article.removeEventListener('click', click)
    article.removeEventListener('keydown', press)
    dialog?.remove()
  }
  return { stop, refresh, pick }
}
