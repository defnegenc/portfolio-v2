import { useEffect, useRef, type RefObject } from 'react'

/** The caret of a terminal editor: a block that sits on the next letter. It holds still while you type and blinks when you stop. */
export default function BlockCaret({ root }: { root: RefObject<HTMLElement | null> }) {
  const block = useRef<HTMLSpanElement>(null)
  useEffect(() => {
    const el = block.current!
    function place() {
      const page = root.current, at = getSelection()
      const node = at?.focusNode
      el.hidden = !page || !node || !at.isCollapsed || !page.contains(node) || !page.contains(document.activeElement)
      if (el.hidden || !page || !node) return
      const range = document.createRange()
      // the letter it sits on is the next one on this line, which may be in the word after this one
      let text = node, offset = at!.focusOffset
      if (node instanceof Text && offset === node.length) {
        const row = node.parentElement!.closest('p')!, walker = document.createTreeWalker(row, NodeFilter.SHOW_TEXT)
        walker.currentNode = node
        const next = walker.nextNode()
        if (next) { text = next; offset = 0 }
      }
      const letter = text instanceof Text ? text.data.slice(offset).match(/^./u)?.[0] ?? '' : ''
      let box: DOMRect | undefined
      if (letter) {
        range.setStart(text, offset)
        range.setEnd(text, offset + letter.length)
        box = range.getClientRects()[0]
      }
      const style = getComputedStyle(page)
      let { left, top, height } = box ?? { left: 0, top: 0, height: 0 }
      if (!box?.width) {
        // the end of a line, or an empty one
        range.setStart(node, at!.focusOffset)
        const end = range.getClientRects()[0] ?? (node instanceof Element ? node : node.parentElement!).getBoundingClientRect()
        left = end.left; top = end.top; height = Math.min(end.height, parseFloat(style.fontSize) * 1.4)
      }
      // IME can replace the story before a pending selection callback runs.
      const frame = el.offsetParent
      if (!frame) return
      const from = frame.getBoundingClientRect()
      el.style.font = style.font
      el.style.lineHeight = el.style.height = height + 'px'
      el.style.width = box?.width ? box.width + 'px' : ''
      el.style.translate = `${left - from.left - frame.clientLeft + frame.scrollLeft}px ${top - from.top - frame.clientTop + frame.scrollTop}px`
      el.textContent = box?.width ? letter : ''
      // start the blink over, so it is always solid while it moves
      for (const blink of el.getAnimations()) blink.currentTime = 0
    }
    place()
    const events = new AbortController(), options = { signal: events.signal }
    document.addEventListener('selectionchange', place, options)
    document.addEventListener('focusin', place, options)
    document.addEventListener('focusout', () => requestAnimationFrame(place), options)
    document.fonts.addEventListener("loadingdone", place, options)
    const family = new MutationObserver(place)
    family.observe(root.current!, { attributes: true, attributeFilter: ["style"] })
    const resized = new ResizeObserver(place)
    resized.observe(root.current!)
    // Removing the hint above the text moves the writing without resizing it.
    const siblings = new MutationObserver(place)
    siblings.observe(root.current!.parentElement!, { childList: true })
    return () => { events.abort(); resized.disconnect(); family.disconnect(); siblings.disconnect() }
  }, [root])
  return <span ref={block} className="block-caret" hidden aria-hidden />
}
