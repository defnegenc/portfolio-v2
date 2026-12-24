import { useLayoutEffect, useRef, type ReactNode } from 'react'

// The keyboard can shrink and pan the visual viewport without resizing the page.
// Measure in the outer window, including when the shell runs in an iframe.
export default function TerminalViewport({ hidden, children, className = '' }: {
  hidden: boolean
  children: ReactNode
  className?: string
}) {
  const wrapper = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const viewport = window.visualViewport
    const el = wrapper.current
    if (hidden || !viewport || !el) return
    const sync = () => {
      if (viewport.scale !== 1) return
      el.style.setProperty('--terminal-top', viewport.offsetTop + 'px')
      el.style.setProperty('--terminal-height', viewport.height + 'px')
    }
    sync()
    viewport.addEventListener('resize', sync)
    viewport.addEventListener('scroll', sync)
    return () => {
      viewport.removeEventListener('resize', sync)
      viewport.removeEventListener('scroll', sync)
    }
  }, [hidden])
  return <div ref={wrapper} className={'terminal-viewport ' + className} hidden={hidden}>{children}</div>
}
