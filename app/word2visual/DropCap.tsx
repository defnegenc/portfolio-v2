'use client'

import { useEffect, useRef, useState } from 'react'
import { download, exportDocument, exportImage } from './export'
import { canRecord, startRecording } from './record'
import type { Mode } from './Canvas'
import Foot from './Foot'
import Modes from './Modes'
import Sheet from './Sheet'
import { makeDoc } from './typing'
import { parseStory } from './words'
import { lettersOf, linkTo } from './share'
import css from './drop.module.css'

// What the page opens on. It steps aside for the first thing you write.
const opening = `Once upon a time, stories began with a little picture. A scribe would leave a square of empty space at the start of a story for someone else to fill with plants, birds, or an entire city.
A few centuries later, I’m sitting at my computer wondering what would happen if I put pixels inside that space. I borrowed the canvas from my website.
Try moving your cursor across a letter. Make it rain or turn it pink. Now write a paragraph of your own. What would you put behind the first word?`

/* A page to write on, and nothing else. Every choice is made by writing it. */
export default function DropCap({ text, onText, embedded, shared }: Mode) {
  const [doc, setDoc] = useState(() => makeDoc(text ?? opening))
  const [films, setFilms] = useState(false)
  const paper = useRef<HTMLElement>(null)
  const film = useRef<ReturnType<typeof startRecording>>(null)
  const written = !shared && !!doc.text.trim() && doc.text !== opening
  // the last word about the lights wins, until one is clicked
  const lights = parseStory([doc.text])[0].filter(word => word.scene === 'lights' || word.format === 'reset')
  const [lamp, setLamp] = useState({ light: shared?.light ?? true, words: shared?.light === undefined ? -1 : lights.length })
  const light = lamp.words === lights.length ? lamp.light : lights.at(-1)?.light ?? true
  function flip(event: React.MouseEvent) {
    const word = (event.target as Element).closest<HTMLElement>('[data-picture=lights], [data-format=reset]')
    if (!word) return
    // the story has already switched the word by now, so a reset that is off has just been undone
    const undone = word.getAttribute('aria-pressed') === 'false', before = lights.findLast(word => word.scene === 'lights')?.light ?? true
    setLamp({ light: word.dataset.format ? undone ? before : true : !light, words: lights.length })
  }

  useEffect(() => {
    setFilms(canRecord())
    if (!embedded && !shared) paper.current!.focus({ preventScroll: true })
    return () => { film.current?.stop(); film.current = null }
  }, [])   // eslint-disable-line react-hooks/exhaustive-deps
  // filming starts with the first letter, and starts over with an empty page
  useEffect(() => {
    if (!written) { film.current?.stop(); film.current = null }
    else if (films) (film.current ??= startRecording(() => paper.current)).touch()
  }, [doc, written, films])

  const stir = (event: React.SyntheticEvent) => {
    if ((event.target as Element).closest('.canvas-initial, [data-picture]')) film.current?.touch()
  }

  return <main className={css.page} data-theme={light ? 'light' : 'dark'}>
    <h1>Word-to-Visual Canvas</h1>
    {!shared && <Modes here="drop-cap" back={!embedded} />}
    <div className={css.sheet} onPointerMove={stir} onClick={event => { stir(event); flip(event) }}>
      <Sheet reading={!!shared} letters={shared?.letters} ref={paper} doc={doc} onChange={next => { setDoc(next); onText(next.text === opening ? undefined : next.text) }} light={light} placeholder={opening} className={css.paper} />
    </div>
    <Foot home={!embedded && !!shared} reading={shared && 'drop-cap'} link={() => linkTo('drop-cap', { text: doc.text, letters: lettersOf(paper.current!), light })} saves={written ? {
      Picture: () => exportImage(paper.current!),
      'Web page': () => exportDocument(paper.current!),
      ...(films && { Recording: async () => { const file = await film.current!.save(); download(file, file.name) } }),
    } : undefined} />
  </main>
}
