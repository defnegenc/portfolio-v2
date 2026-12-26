import { compose, cover } from './export'

/* A film of the story being written. The page is painted onto a square canvas
   while something is happening, and the recorder rests while nothing is, so a
   long think doesn't end up in the video. */
const types = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
const format = () => typeof MediaRecorder === 'undefined' ? undefined : types.find(type => MediaRecorder.isTypeSupported(type))
export const canRecord = () => !!format() && 'captureStream' in HTMLCanvasElement.prototype

const REST = 2000, HOLD = 2600, PADDING = 48, AROUND = 110

/** With a canvas behind it, the paper is a sheet and the canvas goes around it. */
export function startRecording(paper: () => HTMLElement | null, behind?: () => HTMLCanvasElement | null) {
  const type = format()!, view = document.createElement('canvas'), ctx = view.getContext('2d')!
  view.width = view.height = 1440
  const recorder = new MediaRecorder(view.captureStream(30), {
    mimeType: type, videoBitsPerSecond: 8_000_000,
    // an mp4 is handed over up to its last key frame, so there is one every second
    videoKeyFrameIntervalDuration: 1000,
  } as MediaRecorderOptions)
  const film: Blob[] = []
  recorder.ondataavailable = event => { if (event.data.size) film.push(event.data) }
  let page: ReturnType<typeof compose> | null = null, caret: DOMRect | null = null, accent = ''
  let awake = 0, read = 0, frame = 0, last = 0, middle: number | null = null, size = 0, aside = 0, tall = 0

  function look(now: number) {
    const article = paper()
    if (!article?.textContent) return
    page = compose(article)
    read = now
    const selection = getSelection(), box = article.getBoundingClientRect()
    const at = selection?.isCollapsed && article.contains(selection.anchorNode) ? selection.getRangeAt(0).getClientRects()[0] : undefined
    caret = at ? new DOMRect(at.x - box.x, at.y - box.y, 2, at.height) : null
    const style = getComputedStyle(article.querySelector('.bio-page') ?? article)
    accent = style.caretColor
    // the block at the end of a line is filmed as a block, and on a letter as a thin line
    const block = article.querySelector<HTMLElement>('.block-caret:not([hidden])')
    if (block && caret) {
      accent = style.color
      const at = block.getBoundingClientRect()
      if (!block.textContent) caret = new DOMRect(at.x - box.x, at.y - box.y, at.width, at.height)
    }
    // a sheet that was moved to a side is just as far to that side in the film
    const room = (innerWidth - box.width) / 2
    aside = behind && room > 0 ? Math.max(-1, Math.min(1, (box.x - room) / room)) * (AROUND - 16) : 0
    tall = box.height
  }
  function draw(now: number) {
    if (now > awake) {
      frame = 0
      if (recorder.state === 'recording') recorder.pause()
      return
    }
    frame = requestAnimationFrame(draw)
    if (now - last < 30) return
    if (now - read > 100) look(now)
    if (!page) return
    // close at first, then further back as the lines get longer and the page fills up
    const ease = 1 - Math.exp(-(now - last) / 260)
    const around = behind ? AROUND : PADDING
    const room = behind ? page.width + 2 * AROUND : Math.min(page.width, Math.max(420, page.right + 40, page.bottom - page.top)) + 2 * PADDING
    size = size ? size + (room - size) * ease : room
    const scale = view.width / size
    // the writing sits in the middle, and once it outgrows the frame the camera follows the last line
    const goal = behind ? Math.max(size / 2 - AROUND, page.bottom + 2 * PADDING - size / 2) : Math.max((page.top + page.bottom) / 2, page.bottom + PADDING - size / 2)
    middle = middle === null ? goal : middle + (goal - middle) * ease
    last = now
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.fillStyle = page.background
    ctx.fillRect(0, 0, view.width, view.height)
    const back = behind?.()
    if (back) cover(ctx, back, view.width, view.height)
    ctx.setTransform(scale, 0, 0, scale, (around + aside) * scale, (size / 2 - middle) * scale)
    if (behind) { ctx.fillStyle = page.background; ctx.fillRect(0, 0, page.width, tall) }
    for (const { art, box } of page.letters) {
      const source = art.querySelector('canvas')
      if (source?.width) ctx.drawImage(source, ...box)
    }
    for (const paint of page.text) paint(ctx)
    if (caret) { ctx.fillStyle = accent; ctx.fillRect(caret.x, caret.y, caret.width, caret.height) }
  }
  /** something happened, so keep filming */
  function touch(time = REST) {
    awake = Math.max(awake, performance.now() + time)
    read = 0
    if (recorder.state === 'inactive') recorder.start(250)
    else if (recorder.state === 'paused') recorder.resume()
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(draw) }
  }
  return {
    touch,
    /** everything so far, with a moment on the finished page. Filming can go on afterwards. */
    async save() {
      touch(HOLD)
      await new Promise(resolve => setTimeout(resolve, HOLD))
      await new Promise<void>(resolve => {
        recorder.addEventListener('dataavailable', () => resolve(), { once: true })
        recorder.requestData()
      })
      return new File(film, (behind ? 'word2visual.' : 'drop-cap.') + (type.includes('mp4') ? 'mp4' : 'webm'), { type: type.split(';')[0] })
    },
    stop() {
      cancelAnimationFrame(frame)
      recorder.ondataavailable = null
      if (recorder.state !== 'inactive') recorder.stop()
    },
  }
}
