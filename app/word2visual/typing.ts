import { flushSync } from 'react-dom'

/* Typing straight into the story. React draws every letter, so the browser
   never changes the page itself: each edit is caught before it happens, made
   to the text, drawn, and the caret is put back. Positions count characters
   from the start of the text, with one for the break between paragraphs. */

export type Doc = { text: string; ids: number[] }

export const lines = (text: string) => text.split('\n')
export function makeDoc(text: string): Doc {
  return { text, ids: lines(text).map((_, i) => i) }
}
// A paragraph keeps its number, and so its picture, when others come and go.
export function splice({ text, ids }: Doc, from: number, to: number, added: string): Doc {
  const first = lines(text.slice(0, from)).length - 1, last = lines(text.slice(0, to)).length - 1
  const extra = lines(added).length - 1
  const pushDown = extra > 0 && from === to && (from === 0 || text[from - 1] === '\n')
  let next = Math.max(-1, ...ids)
  const fresh = Array.from({ length: extra }, () => ++next)
  const kept = pushDown ? [...fresh, ids[first]] : [ids[first], ...fresh]
  return { text: text.slice(0, from) + added + text.slice(to), ids: [...ids.slice(0, first), ...kept, ...ids.slice(last + 1)] }
}

function positionOf(root: HTMLElement, node: Node, offset: number) {
  const rows = Array.from(root.children)
  const range = document.createRange()
  let before = 0
  for (const [i, row] of rows.entries()) {
    if (node === root ? i >= offset : row.contains(node)) {
      if (node === root) return before
      range.setStart(row, 0)
      range.setEnd(node, offset)
      return before + range.toString().length
    }
    before += row.textContent!.length + 1
  }
  return Math.max(0, before - 1)
}

export function placeCaret(root: HTMLElement, position: number) {
  let left = position
  for (const row of Array.from(root.children)) {
    const size = row.textContent!.length
    if (left > size) { left -= size + 1; continue }
    let node: Node = row, offset = 0
    const walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const text = walker.currentNode as Text
      node = text
      offset = Math.min(left, text.length)
      // at a seam, carry on in the text that follows rather than inside the big letter
      if (left < text.length) break
      left -= text.length
    }
    getSelection()!.collapse(node, offset)
    return
  }
}

// Keep the line being written on the screen, the way a page scrolls as you write
function follow(root: HTMLElement) {
  const range = getSelection()!.getRangeAt(0), node = range.startContainer
  let spot = range.getBoundingClientRect()
  if (!spot.height) spot = (node instanceof Element ? node : node.parentElement!).getBoundingClientRect()
  let page: Element | null = root
  while (page && !(page.scrollHeight > page.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(page).overflowY))) page = page.parentElement
  // Reserve a line above the sticky controls. Once the footer moves up
  // with the paper, typing on the same line should no longer scroll it.
  const viewport = window.visualViewport
  const edge = viewport ? viewport.offsetTop + viewport.height : innerHeight
  const foot = root.closest('main')?.querySelector('footer')
  const bottom = foot
    ? Math.min(edge, foot.closest('main')!.getBoundingClientRect().bottom) - foot.getBoundingClientRect().height - parseFloat(getComputedStyle(root).lineHeight)
    : edge - 96
  const over = spot.bottom > bottom ? spot.bottom - bottom : spot.top < 0 ? spot.top - 96 : 0
  if (over) (page ?? window).scrollBy({ top: over })
}

const clean = (text: string) => text.replace(/\r\n?/g, '\n').replace(/\n\s*\n/g, '\n')

export function editable(root: HTMLElement, read: () => Doc, write: (doc: Doc, typing?: number, /** this takes back an edit */ back?: boolean) => void, typed: (caret: number, added: string, /** what is before it was just written too */ follows: boolean) => void, renew: (all: boolean) => void, placeholder: string, pasted?: (end: number, value: string) => void) {
  const events = new AbortController(), options = { signal: events.signal }
  const undo: { doc: Doc; caret: number }[] = [], redo: typeof undo = []
  let lastKind = '', lastAt = -1, composing: [number, number] | null = null

  function selected(): [number, number] {
    const s = getSelection()
    if (!s?.rangeCount || !root.contains(s.anchorNode)) return [read().text.length, read().text.length]
    const range = s.getRangeAt(0)
    return [positionOf(root, range.startContainer, range.startOffset), positionOf(root, range.endContainer, range.endOffset)]
  }
  function change(from: number, to: number, added: string, kind: string) {
    const before = read()
    // the opening story steps aside for the first thing you write
    if (before.text === placeholder && added) { from = 0; to = placeholder.length }
    // a run of typing in one place is one step back
    if (kind !== lastKind || (from !== lastAt && to !== lastAt) || added === ' ' || added === '\n') undo.push({ doc: before, caret: to })
    const follows = from === lastAt && (lastKind === 'type' || lastKind === 'delete' && /[\p{L}\p{N}]$/u.test(before.text.slice(0, from)))
    lastKind = kind
    lastAt = from + added.length
    redo.length = 0
    show(splice(before, from, to, added), from + added.length, kind === 'type')
    if (kind === 'paste') pasted?.(lastAt, added)
    if (kind === 'type') typed(from + added.length, added, follows)
  }
  function show(doc: Doc, caret: number, typing = false, back = false) {
    flushSync(() => write(doc, typing ? caret : undefined, back))
    placeCaret(root, caret)
    follow(root)
  }
  function step(from: typeof undo, to: typeof undo) {
    const entry = from.pop()
    if (!entry) return
    root.focus({ preventScroll: true })
    to.push({ doc: read(), caret: selected()[1] })
    lastKind = ''
    show(entry.doc, entry.caret, false, from === undo)
  }

  // Clear is its own undo step, even right after a run of backspaces.
  root.addEventListener('clear-page', () => change(0, read().text.length, '', 'clear'), options)
  root.addEventListener('beforeinput', event => {
    const { inputType } = event
    // composed characters (accents, Japanese, phone keyboards) can't be caught, so they are redrawn at the end
    if (inputType === 'insertCompositionText') return
    event.preventDefault()
    if (composing) return
    let [from, to] = selected()
    const text = read().text
    if (inputType.startsWith('delete')) {
      if (from === to) {
        const around = event.getTargetRanges()[0]
        if (inputType === 'deleteContentBackward') from -= text.slice(0, from).match(/(?:\P{M}\p{M}*|[^])$/u)?.[0].length ?? 0
        else if (inputType === 'deleteContentForward') to += text.slice(to).match(/^\P{M}\p{M}*/u)?.[0].length ?? 0
        else if (around) {
          from = positionOf(root, around.startContainer, around.startOffset)
          to = positionOf(root, around.endContainer, around.endOffset)
        }
      }
      if (from !== to) change(from, to, '', 'delete')
    } else if (inputType === 'insertParagraph' || inputType === 'insertLineBreak') change(from, to, '\n', 'enter')
    else if (inputType === 'insertText') change(from, to, event.data ?? '', 'type')
    else if (inputType === 'insertFromPaste' || inputType === 'insertFromDrop' || inputType === 'insertReplacementText') {
      const around = inputType === 'insertFromPaste' ? undefined : event.getTargetRanges()[0]
      if (around) {
        from = positionOf(root, around.startContainer, around.startOffset)
        to = positionOf(root, around.endContainer, around.endOffset)
      }
      change(from, to, clean(event.dataTransfer?.getData('text/plain') || event.data || ''), 'paste')
    }
  }, options)

  root.addEventListener('compositionstart', () => { composing = selected() }, options)
  root.addEventListener('compositionend', event => {
    let [from, to] = composing!
    if (read().text === placeholder) { from = 0; to = placeholder.length }
    composing = null
    // the browser wrote into React's page, so throw that copy away and draw a clean one
    const next = splice(read(), from, to, event.data)
    undo.push({ doc: read(), caret: to })
    // text left in an empty line, or a line that lost its neighbours, is only cleared by redrawing the page
    const { text } = read()
    const all = text.slice(from, to).includes('\n') || ((!from || text[from - 1] === '\n') && (to === text.length || text[to] === '\n'))
    flushSync(() => { write(next, from + event.data.length); renew(all) })
    const caret = from + event.data.length
    // a new page has its own listeners by now
    const page = root.isConnected ? root : document.querySelector<HTMLElement>('[data-story]')!
    if (page !== root) page.focus()
    placeCaret(page, caret)
    typed(caret, event.data, true)
  }, options)
  // undo works wherever the last click was, on the canvas or on a button
  window.addEventListener('keydown', event => {
    if (!(event.metaKey || event.ctrlKey) || (event.target as Element).closest?.('input, textarea, dialog')) return
    const key = event.key.toLowerCase()
    if (key === 'z' || key === 'y') {
      event.preventDefault()
      if (key === 'y' || event.shiftKey) step(redo, undo)
      else step(undo, redo)
    } else if (root.contains(event.target as Node) && (key === 'b' || key === 'i' || key === 'u')) event.preventDefault()
  }, options)
  for (const kind of ['copy', 'cut'] as const) root.addEventListener(kind, event => {
    const [from, to] = selected()
    if (from === to) return
    event.preventDefault()
    event.clipboardData!.setData('text/plain', read().text.slice(from, to))
    if (kind === 'cut') change(from, to, '', 'cut')
  }, options)
  // a highlighted word is a button first, so pressing it doesn't move the caret
  root.addEventListener('mousedown', event => {
    if ((event.target as Element).closest('[data-picture], .canvas-initial')) event.preventDefault()
  }, options)
  return () => events.abort()
}

/* As if everything was selected and deleted, so it can be undone like anything else */
export function clear(root: HTMLElement) {
  root.focus({ preventScroll: true })
  root.dispatchEvent(new Event('clear-page'))
}
