import { startPicture } from './pictures'
import { startField } from '@/components/asciiField'

// Only the two bundled typefaces need to travel with the offline document.
async function embeddedFace(variable: string) {
  const family = getComputedStyle(document.body).getPropertyValue(variable).split(',')[0].trim()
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
  return rules.join('\n') + '\n:root{' + variable + ':' + family + ',monospace}'
}

export async function exportDocument(paper: HTMLElement, font: string) {
  const theme = paper.dataset.theme
  const copy = paper.cloneNode(true) as HTMLElement
  copy.querySelectorAll('.initial-art').forEach(art => art.replaceChildren())
  const style = getComputedStyle(paper)
  const width = paper.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)
  const variable = font === 'Fragment Mono' ? '--font-mono' : font === 'Geist' ? '--font-geist-sans' : ''
  const [engine, face] = await Promise.all([
    fetch('/drop-cap-engine.json').then(r => r.json()),
    variable && embeddedFace(variable),
  ])
  // Keep pasted text in escaped HTML text nodes, never inside the script.
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Drop Cap</title>
<style>
${face}
:root { --ink:${style.color}; --bg:${style.backgroundColor}; --font-main:var(--font-geist-sans),sans-serif }
body { background:var(--bg); color:var(--ink); margin:0; padding:6vw; font:${style.fontSize}/1.48 Georgia, 'Times New Roman', serif }
article { max-width:${width}px; margin:auto; overflow-wrap:anywhere }
p { display:flow-root; margin:0; white-space:pre-wrap }
p + p { margin-top:1.2em }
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
mountStory(article, startField, startPicture, 'https://defne.io/')
</script></body></html>`
  download(new Blob([html], { type: 'text/html;charset=utf-8' }), 'drop-cap.html')
}

function download(file: Blob, name: string) {
  const link = document.createElement('a')
  link.href = URL.createObjectURL(file)
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 30000)
}

// Draw at the browser's measured line breaks, including text outside the
// scrollport. This also works in browsers that restrict SVG foreignObject.
export async function exportImage(paper: HTMLElement) {
  await document.fonts.ready
  const style = getComputedStyle(paper)
  const frame = paper.getBoundingClientRect()
  const paragraphs = Array.from(paper.querySelectorAll('p')).filter(p => p.offsetHeight)
  const top = Math.min(...paragraphs.map(p => p.getBoundingClientRect().top))
  const bottom = Math.max(...paragraphs.map(p => p.getBoundingClientRect().bottom))
  const padding = parseFloat(style.paddingTop)
  const width = paper.clientWidth
  const height = Math.ceil(bottom - top + 2 * padding)
  const scale = Math.min(3, 8192 / height, Math.sqrt(15_000_000 / (width * height)))
  if (!Number.isFinite(height) || scale < 1) throw new Error('Document too large')
  const image = document.createElement('canvas')
  image.width = Math.ceil(width * scale)
  image.height = Math.ceil(height * scale)
  const ctx = image.getContext('2d')!
  ctx.imageSmoothingEnabled = false
  ctx.scale(scale, scale)
  ctx.fillStyle = style.backgroundColor
  ctx.fillRect(0, 0, width, height)
  ctx.translate(-frame.left, padding - top)

  function paintText(node: Text, ink: boolean) {
    const parent = node.parentElement!
    const font = getComputedStyle(parent)
    ctx.font = [font.fontStyle, font.fontWeight, font.fontSize, font.fontFamily].join(' ')
    const ascent = ctx.measureText('M').fontBoundingBoxAscent
    const range = document.createRange()
    const isButton = parent.hasAttribute('data-picture')
    if (isButton) {
      const rect = parent.getBoundingClientRect()
      ctx.fillStyle = font.backgroundColor
      ctx.fillRect(rect.x, rect.y, rect.width, rect.height)
    }
    function draw(value: string, rect: DOMRect) {
      const baseline = rect.top + ascent
      if (ink) {
        ctx.strokeStyle = style.backgroundColor
        ctx.lineWidth = 2
        ctx.strokeText(value, rect.left, baseline)
      }
      ctx.fillStyle = font.color
      ctx.fillText(value, rect.left, baseline)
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
      draw(node.data.slice(start, end), range.getBoundingClientRect())
      start = end
    }
  }

  for (const p of paragraphs) {
    const initial = p.querySelector<HTMLElement>('.canvas-initial')
    if (initial) {
      const rect = initial.getBoundingClientRect()
      const art = initial.querySelector<HTMLElement>('.initial-art')
      if (art?.dataset.field) {
        // Offscreen fields are normally unmounted to save memory. Render a
        // single frame for the snapshot and immediately release the field.
        let source = art.querySelector('canvas')
        let stop: (() => void) | undefined
        if (!source) {
          source = document.createElement('canvas')
          source.style.cssText = 'position:absolute;inset:0;width:100%;height:100%'
          art.append(source)
          const config = JSON.parse(art.dataset.field)
          stop = config.picture ? startPicture(source, config.picture, config.lightMode, config.color)
            : startField(source, () => {}, config)
        }
        ctx.drawImage(source, rect.x, rect.y, rect.width, rect.height)
        if (stop) { stop(); source.remove() }
      }
      paintText(initial.querySelector('.initial-ink')!.firstChild as Text, true)
    }
    const walker = document.createTreeWalker(p.querySelector('.initial-body') ?? p, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) paintText(walker.currentNode as Text, false)
  }
  const blob = await new Promise<Blob | null>(resolve => image.toBlob(resolve, 'image/png'))
  if (!blob) throw new Error('Image export failed')
  download(blob, 'drop-cap.png')
}
