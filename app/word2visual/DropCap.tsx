'use client'

import { useEffect, useRef, useState } from 'react'
import { exportDocument, exportImage } from './export'
import Back from './Back'
import type { Mode } from './Canvas'
import Foot from './Foot'
import Sheet from './Sheet'
import { useReplay } from './replay'
import { makeDoc, undo } from './typing'
import { parseStory } from './words'
import { lettersOf, linkTo } from './share'
import css from './drop.module.css'

// What the page opens on. It steps aside for the first thing you write.
const opening = `Once upon a time, stories began with a little picture. A scribe would leave a square of empty space at the start of a story for someone else to fill with plants, birds, or an entire city.
A few centuries later, I’m sitting at my computer wondering what would happen if I put pixels inside that space. I borrowed the canvas from my website.
Try moving your cursor across a letter. Make it rain or turn it pink. Now write a paragraph of your own. What would you put behind the first word?`

const lampsIn = (text: string) => parseStory([text])[0].filter(word => word.light !== undefined || word.format === 'reset')

/* A page to write on, and nothing else. Every choice is made by writing it. */
export default function DropCap({ embedded, shared }: Mode) {
  const [doc, setDoc] = useState(() => makeDoc(shared?.text ?? opening))
  const paper = useRef<HTMLElement>(null)
  const { upTo, page, again, sound } = useReplay(shared?.text ?? '', !!shared), playing = upTo !== undefined
  const shown = playing ? { ...doc, text: doc.text.slice(0, upTo) } : doc
  // the last word about the lights wins, until one is clicked. The word at the end may not be finished while it is played back
  const lights = lampsIn(playing ? shown.text.replace(/[\p{L}\p{N}'’-]+$/u, '') : doc.text)
  const [lamp, setLamp] = useState(() => ({ light: shared?.light ?? true, words: shared?.light === undefined ? -1 : lampsIn(doc.text).length }))
  const light = playing ? lights.at(-1)?.light ?? true : lamp.words === lights.length ? lamp.light : lights.at(-1)?.light ?? true
  function flip(event: React.MouseEvent) {
    const word = (event.target as Element).closest<HTMLElement>('[data-picture=lights], [data-format=reset], [data-light]')
    if (!word) return
    // the story has already switched the word by now, so a reset that is off has just been undone
    const undone = word.getAttribute('aria-pressed') === 'false', before = lights.findLast(word => word.light !== undefined)?.light ?? true
    if (word.dataset.light) {
      const own = word.dataset.light === 'true', other = lights.findLast(({ word: name }) => name !== word.getAttribute('aria-label'))?.light ?? true
      return setLamp({ light: undone ? other : own, words: lights.length })
    }
    setLamp({ light: word.dataset.format ? undone ? before : true : !light, words: lights.length })
  }
  useEffect(() => { if (!embedded && !shared) paper.current!.focus({ preventScroll: true }) }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  return <main ref={page} className={css.page} data-theme={light ? 'light' : 'dark'}>
    {!shared && !embedded && <Back />}
    <div className={css.sheet} onClick={flip}>
      <Sheet reading={!!shared} playing={playing} letters={playing ? undefined : shared?.letters} ref={paper} doc={shown} onChange={setDoc} light={light} placeholder={opening} className={css.paper} />
      {!doc.text && <button className={css.undo} onClick={() => undo(paper.current!)}>undo</button>}
    </div>
    <Foot home={!embedded && !!shared} again={shared && again} sound={sound} link={() => linkTo({ text: doc.text, letters: lettersOf(paper.current!), light })} saves={!shared && doc.text.trim() && doc.text !== opening ? {
      Picture: () => exportImage(paper.current!),
      'Web page': () => exportDocument(paper.current!),
    } : undefined} />
  </main>
}
