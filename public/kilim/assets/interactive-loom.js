// The page maps the bundled app's loom import here. The query loads the
// original module directly, leaving the separate desk page unchanged.
import { L as Loom, M as motifs } from './loom-Q6U5YnRb.js?base'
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

function setupLabel(ui) {
  const card = document.querySelector('.card')
  const symbol = card.querySelector('.symbol')
  const originalName = card.querySelector('.original-name')
  if (!symbol || !originalName) return

  // The bundled app measures the shared dialog inside show(), including
  // when swapping motifs. Prepare the heading before it chooses a position.
  const show = ui.show
  ui.show = (title, body, x, y, rects, selection, ...rest) => {
    const motif = selection && motifs.find((item) => item.name === selection.name)
    card.classList.toggle('motif', !!motif)
    if (motif) {
      originalName.textContent = `(“${motif.name}”)`
      drawSymbol(symbol, motif)
    }
    card.scrollTop = 0
    show(title, body, x, y, rects, selection, ...rest)
  }
}

class InteractiveLoom extends Loom {
  constructor(canvas, ui, options) {
    if (options.transparent) return new Loom(canvas, ui, options)
    setupLabel(ui)
    super(canvas, ui, options)
    this.keys = new AbortController()
    const listeners = { signal: this.keys.signal }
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
