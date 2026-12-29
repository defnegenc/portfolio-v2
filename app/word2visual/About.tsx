'use client'

import { useRef } from 'react'
import css from './drop.module.css'

/** What this page is, for anyone who asks. */
export default function About({ embedded, submit }: { embedded?: boolean; submit?: boolean }) {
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
        {submit ? <>
          <p>Send me a poem, a journal entry or any other writing. I might use snippets of it in my videos.</p>
          <p>I get your words, how you moved across the canvas, the day and your email. I’m the only one who sees your email, and it’s just so I can tell you if I use something. If you want credit, put your handle at the end. If you don’t, I won’t say who wrote it. Please leave out other people’s names.</p>
        </> : <>
          <p>I borrowed the canvas from <a href="/" target={embedded ? '_top' : undefined}>my website</a> and fortified it with more visuals. The hope is for the words you type to paint a canvas. To play with our words using pixels, or ones and zeros.</p>
          <p>You can write something and share the link. The link replays your words and how you moved across the canvas. Whoever opens it can play too. Try it with the sound on!</p>
        </>}
      </div>
    </dialog>
  </div>
}
