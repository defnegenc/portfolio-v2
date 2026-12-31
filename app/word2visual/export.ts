import { startField } from '@/components/asciiField'
import { send, sends } from './share'

// The bundled typeface travels with the offline document.
async function embeddedFace(family: string) {
  const rules: string[] = []
  for (const sheet of Array.from(document.styleSheets)) {
    if (sheet.href && new URL(sheet.href).origin !== location.origin) continue
    for (const rule of Array.from(sheet.cssRules)) {
      if (!(rule instanceof CSSFontFaceRule)) continue
      const name = rule.style.fontFamily.replace(/["']/g, '')
      if (name !== family.replace(/["']/g, '')) continue
      const url = rule.cssText.match(/url\(["']?([^"')]+)["']?\)/)?.[1]
      if (!url) continue
      const src = new URL(url, sheet.href || location.href)
      if (src.origin !== location.origin) continue
      const bytes = new Uint8Array(await (await fetch(src)).arrayBuffer())
      let data = ''
      for (const byte of bytes) data += String.fromCharCode(byte)
      rules.push(rule.cssText.replace(url, 'data:font/woff2;base64,' + btoa(data)))
    }
  }
  return rules.join('\n')
}

export async function exportDocument(paper: HTMLElement) {
  const theme = paper.dataset.theme
  const copy = paper.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.initial-art').forEach(art => { art.replaceChildren(); art.removeAttribute('contenteditable'); art.removeAttribute('data-over') })
  // nothing to clear in a page that can't be written on
  copy.querySelectorAll('[data-format=clear]').forEach(word => word.replaceWith(...word.childNodes))
  const style = getComputedStyle(paper)
  const width = paper.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const mono = getComputedStyle(document.body).getPropertyValue('--font-mono').split(',')[0].trim()
  const [engine, face] = await Promise.all([
    fetch('/drop-cap-engine.json').then(r => r.json()),
    embeddedFace(mono),
  ])
  // Keep pasted text in escaped HTML text nodes, never inside the script.
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Drop Cap</title>
<style>
${face}
:root{--font-mono:${mono},monospace}
:root { --ink:${style.color}; --bg:${style.backgroundColor} }
body { background:var(--bg); color:var(--ink); margin:0; padding:6vw; font:${style.fontSize}/${parseFloat(style.lineHeight) / parseFloat(style.fontSize)} ${style.fontFamily} }
article { max-width:${width}px; margin:auto; overflow-wrap:anywhere }
p { display:flow-root; margin:0; white-space:pre-wrap }
p + p { margin-top:1.5em }
${engine.css}
canvas { display:block; width:100%; height:100% }
@media print {
  body { padding:0; print-color-adjust:exact; -webkit-print-color-adjust:exact }
  p { break-inside:avoid }
}
</style></head>
<body><article data-theme="${theme}" data-patterns='${copy.dataset.patterns}'>${copy.innerHTML}</article>
<script type="module">
${engine.script}
const article = document.querySelector('article')
mountStory(article, startField, 'https://defne.io/')
</script></body></html>`
  download(new Blob([html], { type: 'text/html;charset=utf-8' }), 'drop-cap.html')
}

export function download(file: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

// On a phone a download ends up in Files. From the menu a picture can go to Photos, or to someone
async function keep(picture: Blob, name: string) {
  const files = [new File([picture], name, { type: picture.type })]
  if (!sends() || !navigator.canShare?.({ files })) return download(picture, name)
  await send({ files }).catch(() => download(picture, name))
}

type Paint = (ctx: CanvasRenderingContext2D) => void

/* Read the page once, at the browser's own line breaks, as a list of things to
   paint. Positions are measured from the top left of the page. */
export function compose(paper: HTMLElement) {
  const style = getComputedStyle(paper), frame = paper.getBoundingClientRect(), background = style.backgroundColor
  const paragraphs = Array.from(paper.querySelectorAll('p')).filter(p => p.textContent)
  const letters: { art: HTMLElement; box: [number, number, number, number] }[] = [], text: Paint[] = []
  const measure = document.createElement('canvas').getContext('2d')!

  function readText(node: Text, ink: boolean) {
    const parent = node.parentElement!, computed = getComputedStyle(parent)
    const font = [computed.fontStyle, computed.fontWeight, computed.fontSize, computed.fontFamily].join(' ')
    measure.font = font
    const ascent = measure.measureText('M').fontBoundingBoxAscent, color = computed.color
    const outline = ink ? parseFloat(computed.getPropertyValue('-webkit-text-stroke-width')) : 0
    const range = document.createRange()
    if (parent.hasAttribute('data-picture')) {
      // a phrase can go on to the next line
      const rects = Array.from(parent.getClientRects()), fill = computed.backgroundColor
      text.push(ctx => { ctx.fillStyle = fill; for (const rect of rects) ctx.fillRect(rect.x - frame.x, rect.y - frame.y, rect.width, rect.height) })
    }
    // Split only ranges spanning multiple lines. Keep each run intact so
    // ligatures, kerning and combining marks survive the export.
    let start = 0
    while (start < node.length) {
      range.setStart(node, start)
      let end = node.length
      range.setEnd(node, end)
      if (range.getClientRects().length > 1) {
        let low = start + 1, high = end
        while (low < high) {
          const mid = Math.ceil((low + high) / 2)
          range.setEnd(node, mid)
          if (range.getClientRects().length > 1) high = mid - 1
          else low = mid
        }
        end = low
        range.setEnd(node, end)
      }
      const value = node.data.slice(start, end), rect = range.getBoundingClientRect()
      const x = rect.left - frame.x, y = rect.top - frame.y + ascent
      if (value.trim() && rect.width) text.push(ctx => {
        ctx.font = font
        if (outline) {
          ctx.strokeStyle = background
          ctx.lineWidth = outline
          ctx.lineJoin = 'round'
          ctx.strokeText(value, x, y)
        }
        ctx.fillStyle = color
        ctx.fillText(value, x, y)
      })
      start = end
    }
  }
  for (const p of paragraphs) {
    const initial = p.querySelector<HTMLElement>('.canvas-initial')
    if (initial) {
      const { x, y, width, height } = initial.getBoundingClientRect()
      letters.push({ art: initial.querySelector<HTMLElement>('.initial-art')!, box: [x - frame.x, y - frame.y, width, height] })
      readText(initial.querySelector('.initial-ink')!.firstChild as Text, true)
    }
    const walker = document.createTreeWalker(p.querySelector('.initial-body') ?? p, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) readText(walker.currentNode as Text, false)
  }
  const boxes = paragraphs.map(p => p.getBoundingClientRect())
  return {
    background, letters, text, width: frame.width,
    top: Math.min(...boxes.map(b => b.top)) - frame.y, bottom: Math.max(...boxes.map(b => b.bottom)) - frame.y,
  }
}

/** Fill a frame with the canvas, whatever its shape, without stretching it. */
export function cover(ctx: CanvasRenderingContext2D, back: HTMLCanvasElement, width: number, height: number) {
  const w = Math.min(back.width, back.height * width / height), h = w * height / width
  ctx.imageSmoothingEnabled = false
  ctx.save()
  ctx.filter = back.style.filter || 'none'
  if (w) ctx.drawImage(back, (back.width - w) / 2, (back.height - h) / 2, w, h, 0, 0, width, height)
  ctx.restore()
}

/** The sheet with the canvas around it, as wide as the window and as long as the writing. */
export async function exportPaper(sheet: HTMLElement, back: HTMLCanvasElement | null) {
  await document.fonts.ready
  const page = compose(sheet), box = sheet.getBoundingClientRect(), margin = 64
  const width = innerWidth, height = Math.ceil(box.height + 2 * margin)
  const scale = Math.min(3, 8192 / height, Math.sqrt(15_000_000 / (width * height)))
  if (scale < 1) throw new Error('Document too large')
  const image = document.createElement('canvas')
  image.width = Math.ceil(width * scale)
  image.height = Math.ceil(height * scale)
  const ctx = image.getContext('2d')!
  ctx.fillStyle = page.background
  ctx.fillRect(0, 0, image.width, image.height)
  if (back) cover(ctx, back, image.width, image.height)
  ctx.scale(scale, scale)
  ctx.translate(box.x, margin)
  ctx.fillStyle = page.background
  ctx.fillRect(0, 0, box.width, box.height)
  for (const paint of page.text) paint(ctx)
  const blob = await new Promise<Blob | null>(resolve => image.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image export failed')
  await keep(blob, 'word2visual.png')
}

export async function exportImage(paper: HTMLElement) {
  await document.fonts.ready
  const page = compose(paper), padding = 48
  const width = page.width + 2 * padding, height = Math.ceil(page.bottom - page.top + 2 * padding)
  const scale = Math.min(3, 8192 / height, Math.sqrt(15_000_000 / (width * height)))
  if (!Number.isFinite(height) || scale < 1) throw new Error('Document too large')
  const image = document.createElement('canvas')
  image.width = Math.ceil(width * scale)
  image.height = Math.ceil(height * scale)
  const ctx = image.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.scale(scale, scale)
  ctx.fillStyle = page.background
  ctx.fillRect(0, 0, width, height)
  ctx.translate(padding, padding - page.top)
  for (const { art, box } of page.letters) {
    // Offscreen fields are normally unmounted to save memory. Render a
    // single frame for the snapshot and immediately release the field.
    let source = art.querySelector('canvas')
    let stop: (() => void) | undefined
    if (!source) {
      source = document.createElement('canvas')
      source.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
      art.append(source)
      // as it looks once it has played
      source.dataset.over = ''
      stop = startField(source, () => {}, JSON.parse(art.dataset.field!))
    }
    ctx.save()
    ctx.filter = art.style.filter || 'none'
    ctx.drawImage(source, ...box)
    ctx.restore()
    if (stop) { stop(); source.remove() }
  }
  for (const paint of page.text) paint(ctx)
  const blob = await new Promise<Blob | null>(resolve => image.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image export failed')
  await keep(blob, 'drop-cap.png')
}
