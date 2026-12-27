'use client'

import { useEffect, useRef, useState } from 'react'
import { exportDocument, exportImage } from './export'
import Back from './Back'
import type { Mode } from './Canvas'
import Controls from './Controls'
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
  const [lamp, setLamp] = useState<{ light: boolean; words: number; /** the word that was clicked on, and the lights before it */ by?: Element; was?: boolean }>(() => ({ light: shared?.light ?? true, words: shared?.light === undefined ? -1 : lampsIn(doc.text).length }))
  const light = playing ? lights.at(-1)?.light ?? true : lamp.words === lights.length ? lamp.light : lights.at(-1)?.light ?? true
  // deleting a word about the lights leaves them the way they are
  function change(next: typeof doc, back?: boolean) {
    if (!back && next.text.length < doc.text.length && lampsIn(next.text).length < lights.length) setLamp({ light, words: lampsIn(next.text).length })
    setDoc(next)
  }
  function flip(event: React.MouseEvent) {
    const word = (event.target as Element).closest<HTMLElement>('[data-light], [data-format=reset]')
    if (!word) return
    // the story has already switched the word by now, so a reset that is off has just been undone
    const off = word.getAttribute('aria-pressed') === 'false', name = word.getAttribute('aria-label')
    const before = (skip?: string | null) => lights.findLast(word => word.light !== undefined && word.word !== skip)?.light ?? true
    // evening has a canvas as well, so switching it off goes back to the lights from before it
    const next = word.dataset.format ? off ? before() : true : word.dataset.picture === 'lights' ? !light : off ? lamp.by === word && lamp.words === lights.length ? lamp.was! : before(name) : word.dataset.light === 'true'
    setLamp({ light: next, words: lights.length, by: off ? undefined : word, was: light })
  }
  useEffect(() => { if (!embedded && !shared) paper.current!.focus({ preventScroll: true }) }, [])   // eslint-disable-line react-hooks/exhaustive-deps

  return <main ref={page} className={css.page} data-theme={light ? 'light' : 'dark'}>
    {!embedded && <Back sent={!!shared} />}
    <div className={css.sheet} onClick={flip}>
      <Sheet reading={!!shared} playing={playing} letters={playing ? undefined : shared?.letters} ref={paper} doc={shown} onChange={change} light={light} placeholder={opening} className={css.paper} />
      {!doc.text && <button className={css.undo} onClick={() => undo(paper.current!)}>undo</button>}
    </div>
    <footer className={css.foot}><Controls again={shared && again} sound={sound} link={() => linkTo({ text: doc.text, letters: lettersOf(paper.current!), light })} saves={!shared && doc.text.trim() && doc.text !== opening ? {
      picture: () => exportImage(paper.current!),
      'web page': () => exportDocument(paper.current!),
    } : undefined} /></footer>
  </main>
}
