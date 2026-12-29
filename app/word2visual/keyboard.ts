import { useEffect, type RefObject } from 'react'

/** A phone's keyboard covers the page instead of making it smaller. This keeps the page in the part that is still in sight, and opens the keyboard on the first tap. */
export function useKeyboard(page: RefObject<HTMLElement | null>) {
  useEffect(() => {
    const root = page.current!, view = window.visualViewport, events = new AbortController(), options = { signal: events.signal }
    // a phone only opens the keyboard after a tap, so a tap anywhere on an empty page goes to the writing
    root.addEventListener('click', event => {
      const box = root.querySelector<HTMLElement>('.bio-page[contenteditable=true]')
      if (!box || box.textContent || (event.target as Element).closest('.bio-page, a, button, [data-controls]')) return
      // it has the caret already, but only a new focus brings up the keyboard
      box.blur()
      box.focus({ preventScroll: true })
    }, options)
    let was = 0
    function fit() {
      // zooming in changes what is in sight too
      if (view!.scale > 1.01) return
      const covered = document.documentElement.clientHeight - view!.height > 1
      root.style.setProperty('--seen', covered ? view!.height + 'px' : null)
      root.style.setProperty('--from', covered ? view!.offsetTop + 'px' : null)
      if (view!.height !== was) root.querySelector('.block-caret:not([hidden])')?.scrollIntoView({ block: 'nearest' })
      was = view!.height
    }
    view?.addEventListener('resize', fit, options)
    view?.addEventListener('scroll', fit, options)
    return () => events.abort()
  }, [page])
}
