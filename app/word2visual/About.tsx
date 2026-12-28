'use client'

import { useRef } from 'react'
import css from './drop.module.css'

/** What this page is, for anyone who asks. */
export default function About({ embedded, show }: { embedded?: boolean; /** shows how it works, on the page */ show?: () => void }) {
  const note = useRef<HTMLDialogElement>(null), close = () => note.current!.close()
  // the note itself gets the focus, so nothing in it looks picked
  const open = () => { note.current!.showModal(); note.current!.focus() }
  return <div className={css.about} data-controls>
    {/* the caret stays where it is, and is back there once this closes */}
    <button aria-label="About this page" aria-haspopup="dialog" onMouseDown={event => event.preventDefault()} onClick={open}>?</button>
    {/* only a click around the note lands on the dialog itself */}
    <dialog ref={note} tabIndex={-1} aria-label="About this page" onClick={event => { if (event.target === event.currentTarget) close() }}>
      <div>
        <button aria-label="Close" onClick={close}>×</button>
        <p>I borrowed the canvas from <a href="/" target={embedded ? '_top' : undefined}>my website</a> and fortified it with more visuals. The hope is for the words you type to paint a canvas. To play with our words using pixels, or ones and zeros.</p>
        <p>You can write something and share the link. The link replays your words and how you moved across the canvas. Whoever opens it can play too. Try it with the sound on!</p>
        {show && <button className={css.show} onClick={() => { close(); show() }}>Show me how</button>}
      </div>
    </dialog>
  </div>
}
