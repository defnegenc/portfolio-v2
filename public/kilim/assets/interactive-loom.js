// The page maps the bundled app's loom import here. The query loads the
// original module directly, leaving the separate desk page unchanged.
import { L as Loom, M as motifs, e as englishName, m as meaning } from './loom-Q6U5YnRb.js?base'
export * from './loom-Q6U5YnRb.js?base'

// Use the rug's own motif definitions for the label. Each filled cell
// gets a pair of crossed threads, with a separate path for each dye.
function drawSymbol(svg, motif) {
  const threads = ['', '', '']
  for (let y = 0; y < 21; y++) {
    for (let x = 0; x < 21; x++) {
      const dye = motif.draw((x - 10) / 10.5, (y - 10) / 10.5, 0.1)
      if (dye) threads[dye - 1] += `M${2 * x} ${2 * y}l2 2m0 -2l-2 2`
    }
  }
  svg.querySelectorAll('path').forEach((path, i) => path.setAttribute('d', threads[i]))
}

// The bundled app supplies the motifs for the rug's story. Remember their
// groups so a swap updates the list even when the story still has the old names.
function setupDrawer(loom, ui, card, symbol, listeners) {
  const list = card.querySelector('.parts')
  const back = card.querySelector('.back-to-rug')
  const template = document.querySelector('#motif-row')
  const rugName = document.querySelector('.style .name')
  const rowForGroup = new Map()
  let design, groups, previous, activeSelection
  card.inert = true

  const clear = () => {
    loom.previewGroups = null
  }

  function render() {
    const names = loom.motifsNow()
    if (design !== loom.design) {
      design = loom.design
      const included = new Set(Array.from(list.querySelectorAll('[data-tr]'), (el) => el.dataset.tr))
      groups = names
        .map((_, i) => i)
        .filter(
          (i) => included.has(names[i]) || (loom.style.strict && loom.layout.groupKinds[i] !== 'border'),
        )
    }
    clear()
    const focusedGroup = [...rowForGroup].find(([, button]) => button === document.activeElement)?.[0]
    rowForGroup.clear()
    list.replaceChildren()
    for (const name of new Set(groups.map((i) => names[i]))) {
      const matches = groups.filter((i) => names[i] === name && loom.motifCells(i).length)
      if (!matches.length) continue
      const motif = motifs.find((item) => item.name === name)
      const row = template.content.firstElementChild.cloneNode(true)
      const button = row.querySelector('button')
      const icon = symbol.cloneNode(true)
      drawSymbol(icon, motif)
      button.prepend(icon)
      button.querySelector('strong').textContent = englishName(name)
      button.querySelector('.original-name').textContent = turkishName(name)
      button.querySelector('.description').textContent = meaning(motif)

      const highlight = () => {
        loom.previewGroups = matches
      }
      button.onpointerenter = (event) => {
        if (event.pointerType !== 'touch') highlight()
      }
      button.onpointerleave = button.onblur = clear
      button.onfocus = () => {
        if (button.matches(':focus-visible')) highlight()
      }
      button.onclick = () => {
        if (loom.busy) return
        // Pick a real stitch, rather than the centre of a possibly hollow motif.
        const group = matches.find((i) => loom.layout.groupKinds[i] !== 'border') ?? matches[0]
        const cells = loom.motifCells(group)
        const [x, y] = loom.toScreen(...loom.cellCentre(cells[Math.floor(cells.length / 2)]))
        previous = { scroll: card.scrollTop, group }
        ui.show(name, motif.meaning, x, y, loom.motifRects(name), { name, group })
        back.focus({ preventScroll: true })
      }
      for (const group of matches) rowForGroup.set(group, button)
      list.append(row)
    }
    rowForGroup.get(focusedGroup)?.focus({ preventScroll: true })
  }

  back.addEventListener(
    'click',
    () => {
      if (!previous) return
      const { scroll, group } = previous
      rugName.click()
      card.scrollTop = scroll
      rowForGroup.get(group)?.focus({ preventScroll: true })
    },
    listeners,
  )

  // The original swap callback always reopens the popup. A user may have
  // returned to the list or closed it while the new stitches were forming.
  const swap = loom.swapMotif.bind(loom)
  loom.swapMotif = (group, done) => {
    const selection = activeSelection
    swap(group, (name) => {
      if (activeSelection === selection) return done(name)
      card.querySelector('.swap').disabled = false
      if (card.matches('.open.whole')) render()
    })
  }

  const hide = ui.hide
  ui.hide = () => {
    clear()
    if (card.contains(document.activeElement) && (previous || card.classList.contains('whole'))) {
      rugName.focus({ preventScroll: true })
    }
    card.inert = true
    previous = null
    activeSelection = null
    hide()
  }
  return {
    prepare(selection) {
      clear()
      card.inert = false
      activeSelection = selection
      if (!selection || selection.group !== previous?.group) previous = null
      back.hidden = !previous
    },
    render,
  }
}

const turkishName = (name) => `(“${name}”)`

function setupLabel(ui, loom, listeners) {
  const card = document.querySelector('.card')
  const symbol = card.querySelector('.symbol')
  const originalName = card.querySelector('.original-name')
  if (!symbol || !originalName || !card.querySelector('.back-to-rug')) return
  const drawer = setupDrawer(loom, ui, card, symbol, listeners)

  // The bundled app measures the shared dialog inside show(), including
  // when swapping motifs. Prepare the heading before it chooses a position.
  const show = ui.show
  ui.show = (title, body, x, y, rects, selection, ...rest) => {
    const motif = selection && motifs.find((item) => item.name === selection.name)
    drawer.prepare(selection)
    card.classList.toggle('motif', !!motif)
    if (motif) {
      originalName.textContent = turkishName(motif.name)
      drawSymbol(symbol, motif)
    }
    card.scrollTop = 0
    show(title, body, x, y, rects, selection, ...rest)
    if (card.classList.contains('whole')) drawer.render()
  }
}

// Render a small piece of the actual weave at higher resolution. The fine
// painter draws four crosses per dyed cell. Fringe and blank cells are separate.
function showWeaveDetail(loom, figure) {
  const { c0, c1, r0, r1, cols, cw, ch, ox, oy } = loom.layout
  const canvas = figure.querySelector('canvas')
  const ctx = canvas.getContext('2d')
  const w = Math.min(18, c1 - c0 + 1)
  const h = Math.min(6, r1 - r0 + 1)
  const left = Math.floor((c0 + c1 + 1 - w) / 2)
  const top = Math.floor((r0 + r1 + 1 - h) / 2)
  const scale = canvas.width / (w * cw)
  canvas.height = Math.round(h * ch * scale)
  ctx.scale(scale, scale)
  ctx.translate(-ox - left * cw, -oy - top * ch)
  let stitches = 0
  for (let row = r0; row <= r1; row++) {
    for (let col = c0; col <= c1; col++) {
      const cell = row * cols + col
      if (loom.dye[cell] >= 253 || loom.holes[cell] > loom.time) continue
      stitches += 4
      if (row >= top && row < top + h && col >= left && col < left + w) loom.paintCell(cell, ctx, 0, 0)
    }
  }
  figure.querySelector('span').textContent = `${stitches.toLocaleString('en-US')} stitches total`
  figure.hidden = !stitches
}

function setupGuide(loom, listeners) {
  const guide = document.querySelector('#how-it-works')
  const figure = guide.querySelector('figure')
  const update = () => {
    if (!guide.open) return
    if (loom.busy || !loom.layout) return requestAnimationFrame(update)
    showWeaveDetail(loom, figure)
  }
  document.querySelector('.how').addEventListener(
    'click',
    () => {
      loom.ui.hide()
      figure.hidden = true
      guide.showModal()
      guide.scrollTop = 0
      update()
    },
    listeners,
  )
  guide.addEventListener(
    'click',
    (event) => {
      if (event.target !== guide) return
      const rect = guide.getBoundingClientRect()
      if (event.clientX < rect.left || event.clientX > rect.right) guide.close()
    },
    listeners,
  )
  guide.addEventListener('close', () => document.querySelector('.menu-toggle').focus(), listeners)
}

class InteractiveLoom extends Loom {
  constructor(canvas, ui, options) {
    if (options.transparent) return new Loom(canvas, ui, options)
    super(canvas, ui, options)
    this.keys = new AbortController()
    const listeners = { signal: this.keys.signal }
    setupLabel(ui, this, listeners)
    setupGuide(this, listeners)
    const syncShift = (event) => {
      if (event.key === 'Shift' || event.type === 'blur') {
        this.shiftHeld = !!event.shiftKey
        if (!this.resizeEnabled && this.hoverCorner) {
          this.hoverCorner = false
          canvas.style.cursor = this.pointer.inside ? 'pointer' : 'default'
        }
      }
    }
    window.addEventListener('keydown', syncShift, listeners)
    window.addEventListener('keyup', syncShift, listeners)
    window.addEventListener('blur', syncShift, listeners)

    this.resizeButton = document.querySelector('.resize-rug')
    this.resizeButton.addEventListener(
      'click',
      () => {
        if (this.busy || this.hidden || this.handling || this.resizing) return
        this.unzoom()
        this.ui.hide()
        this.setSizing(!this.sizing)
      },
      listeners,
    )
  }

  setSizing(enabled) {
    this.sizing = enabled
    this.resizeButton.textContent = enabled ? 'Cancel resize' : 'Resize rug'
  }

  destroy() {
    this.keys.abort()
    super.destroy()
  }

  build(style) {
    super.build(style)
    // The bundled generator rolls a new stitch size on every build, even on resize.
    this.render = 'fine'
  }

  paintFloor() {
    // The grain and the rug shadow live on separate layers. Clear only
    // the radial light, once when the floor is rebuilt.
    super.paintFloor()
    const ctx = this.floor.getContext('2d')
    ctx.resetTransform()
    ctx.clearRect(0, 0, this.floor.width, this.floor.height)
  }

  get stitchPx() {
    // At small scales the base painter otherwise substitutes a single coarse X.
    return Math.max(6, super.stitchPx)
  }

  get resizeEnabled() {
    return this.sizing || this.shiftHeld || !!this.resizing
  }

  atCorner(x, y) {
    return this.resizeEnabled && super.atCorner(x, y)
  }

  presentResize() {
    if (!this.resizeEnabled) return
    const previous = this.hoverCorner
    this.hoverCorner = true
    super.presentResize()
    this.hoverCorner = previous
  }

  stepLift(dt) {
    if (!this.previewGroups) return super.stepLift(dt)
    // A drawer row represents every repetition of this symbol on the rug.
    for (let i = 0; i < this.lift.length; i++) {
      const target = this.previewGroups.includes(i) && this.look[i] >= 2 ? 1 : 0
      this.lift[i] += (target - this.lift[i]) * Math.min(1, dt * 8)
    }
  }

  stepCloth(dt) {
    // The grab constraint divides by the substep duration. Equal frame
    // timestamps would seed NaN velocities that spread across the rug.
    if (!(dt > 0)) return
    // Keep the spring solver stable after a slow frame as well.
    const steps = Math.ceil(dt * 60)
    for (let i = 0; i < steps; i++) super.stepCloth(dt / steps)
  }

  paintCell(i, ctx, dx, dy, fx) {
    // Hover and ripple effects repaint the same stitches every frame.
    // Reuse the woven pixels and apply the transient highlight on top.
    if (ctx !== this.ctx || !fx?.light || this.dye[i] >= 253 || this.holes[i] > this.time)
      return super.paintCell(i, ctx, dx, dy, fx)

    const { cols, cw, ch, ox, oy } = this.layout
    const x = ox + (i % cols) * cw
    const y = oy + Math.floor(i / cols) * ch
    const { z, x: left, y: top } = this.painted
    const scale = z * this.dpr
    ctx.drawImage(
      this.cloth,
      (x * z + left) * this.dpr,
      (y * z + top) * this.dpr,
      cw * scale,
      ch * scale,
      x + dx,
      y + dy,
      cw,
      ch,
    )
    ctx.fillStyle = 'rgba(255,250,235,' + Math.min(0.35, fx.light * 0.35) + ')'
    ctx.fillRect(x + dx, y + dy, cw, ch)
  }

  present(dt) {
    const fold = this.activeFold
    if (fold) {
      // Step even when the renderer is unavailable so releasing still works.
      let remaining = Math.min(dt, 1 / 30)
      while (remaining > 0) {
        const step = Math.min(remaining, 1 / 60)
        for (const tick of fold.ticks) tick(step)
        remaining -= step
      }
      if (this.hidden) {
        const { renderer, scene, camera } = fold
        if (renderer.getContext().isContextLost()) return
        renderer.render(scene, camera)
        // Present the GPU surface directly. Keep the floor in place while
        // dragging unless something underneath the rug is moving.
        const { pieces, chips, rising } = this.fallen
        const moving = this.particles.length || pieces.length || chips.length || rising.length
        if (!this.floorReady || moving) {
          super.present(dt)
          this.floorReady = !moving
        }
        renderer.domElement.classList.add('on')
        return
      }
    }
    super.present(dt)
    if (fold) {
      fold.renderer.domElement.classList.remove('on')
      this.activeFold = null
    }
    if (
      this.resizeEnabled &&
      !this.hoverCorner &&
      !this.resizing &&
      !this.hidden &&
      !this.zoomed &&
      !this.busy
    )
      this.presentResize()
  }

  local(event) {
    // A pointer can enter the canvas with Shift already held.
    if (event.type === 'pointerdown') this.shiftHeld = !!event.shiftKey
    const point = super.local(event)
    if (!this.resizing) {
      if (event.type === 'pointerdown' && this.atCorner(...point)) {
        const { x0, x1, y0, y1 } = this.rugRect()
        this.resizeOffset = [
          (point[0] < (x0 + x1) / 2 ? x0 : x1) - point[0],
          (point[1] < (y0 + y1) / 2 ? y0 : y1) - point[1],
        ]
      }
      return point
    }
    // Preserve where the user grabbed the handle, including an off-centre press.
    return this.resizeOffset ? point.map((value, axis) => value + this.resizeOffset[axis]) : point
  }

  resizeTo(hw, hh) {
    this.setSizing(false)
    this.resizeOffset = null
    super.resizeTo(hw, hh)
  }

  pickUp(x, y) {
    const handle = super.pickUp(x, y)
    if (handle) {
      const fold = this.folderNow
      fold.renderer.setAnimationLoop(null)
      fold.renderer.domElement.classList.remove('on')
      this.floorReady = false
      this.activeFold = fold

      // Match canvas coordinates at every lift height. Perspective moved the
      // outer corners away from the pointer as soon as they rose off the floor.
      const { camera, width, height } = fold
      camera.projectionMatrix.makeOrthographic(
        -width / 2,
        width / 2,
        height / 2,
        -height / 2,
        camera.near,
        camera.far,
      )
      camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
      // The solver interpolates from an empty previous pose until its first
      // 120 Hz step. Seed that pose before even a zero-duration first frame.
      for (const tick of fold.ticks) tick(1 / 120)
    }
    return handle
  }

  goTo(style, options) {
    // The motif card reports screen coordinates. goTo resets zoom before hit testing.
    if (options?.keep && this.zoomed && !this.busy) {
      const { x, y, z } = this.view
      const keep = { x: (options.keep.x - x) / z, y: (options.keep.y - y) / z }
      options = { ...options, keep }
    }
    this.setSizing(false)
    super.goTo(style, options)
  }
}

export { InteractiveLoom as L }
