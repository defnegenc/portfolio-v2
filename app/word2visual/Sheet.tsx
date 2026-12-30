'use client'

import { useImperativeHandle, useLayoutEffect, useRef, useState, type Ref } from 'react'
import '@/components/canvas-initial.css'
import { startField } from '@/components/asciiField'
import { fieldPatterns } from './patterns'
import { mountStory } from './story'
import { clear, editable, lines, type Doc } from './typing'
import { fallsWith, ownColor, parseStory } from './words'

// the spaces before the first letter, if any, and the letter
const opening = (text: string) => text.match(/^(\s*)([\p{L}\p{N}]\p{M}*)/u)?.slice(1) ?? []

function Words({ parts, skip, lamp, reading }: { parts: ReturnType<typeof parseStory>[number]; skip: number; lamp: boolean; reading?: boolean }) {
  // a comma or full stop stays on the line of the word before it
  const tail = (i: number) => parts[i]?.scene ? parts[i + 1]?.word.match(/^[^\s\p{L}\p{N}]+/u)?.[0] ?? '' : ''
  // the canvases a falling word is about
  const falls = new Map(parts.flatMap((part, i) => part.format === 'fall' ? [[fallsWith(parts, i), part.occurrence] as const] : []))
  return <>{parts.map(({ word, scene, light, color, format, times, ink, chars, occurrence }, i) => {
    const first = i === 0 || (i === 1 && !parts[0].word)
    const label = first ? word.slice(skip) : word
    if (!scene || reading && format === 'clear') {
      const rest = label.slice(tail(i - 1).length), gap = first && skip && rest.trim() ? rest.match(/^\s+/)?.[0] : ''
      return gap ? [<span key={i} className="gap">{gap}</span>, rest.slice(gap.length)] : rest
    }
    const own = ink ?? (scene in fieldPatterns ? fieldPatterns[scene].color : undefined)
    const attrs = {
      'data-picture': scene, 'data-number': occurrence, 'data-color': color, 'data-format': format, 'data-times': times, 'data-ink': own, 'data-own': ownColor(parts, i) || undefined, 'data-chars': chars, 'data-falls': falls.get(i), 'data-light': light,
      title: scene === 'site' ? 'Open defne.io' : undefined,
      'data-leading': first && !!skip || undefined,
      'aria-label': word,
      'aria-pressed': scene === 'lights' ? light === lamp : undefined,
      // a word wears the color of what it does
      style: { '--swatch': color ?? own } as React.CSSProperties,
    }
    return <span key={i}>{scene === 'site'
      ? <a {...attrs} href="https://defne.io" target="_blank" rel="noopener">{label}</a>
      : <span role="button" tabIndex={0} {...attrs}>{label}</span>}{tail(i)}</span>
  })}</>
}

/** The page itself. Type in it: first letters grow, and words the canvas knows light up and play. */
export default function Sheet({ ref, doc, onChange, light, placeholder, className, reading, letters, playing }: {
  ref: Ref<HTMLElement>; doc: Doc; onChange: (doc: Doc, /** this takes back an edit */ back?: boolean) => void; light: boolean; placeholder: string; className: string
  /** only to be read and played with, with the words that were picked for each letter */
  reading?: boolean; letters?: Record<string, string>[]
  /** it is being typed out again, so the last word may not be finished */
  playing?: boolean
}) {
  const paper = useRef<HTMLElement>(null)
  useImperativeHandle(ref, () => paper.current!)
  const story = useRef<ReturnType<typeof mountStory>>(null)
  const latest = useRef({ doc, onChange })
  latest.current = { doc, onChange }
  const pause = useRef<ReturnType<typeof setTimeout>>(undefined)
  // where the caret is, while a word may still be growing
  const typing = useRef<number>(undefined)
  // bumped when the browser has written into the page itself: the words, or all of it
  const [drawn, setDrawn] = useState({ words: 0, page: 0 })
  const paragraphs = lines(doc.text), parts = parseStory(paragraphs.map(text => text.trimStart()))

  useLayoutEffect(() => {
    const mounted = story.current = mountStory(paper.current!, startField, '/cli')
    return mounted.stop
  }, [light, drawn.page])
  useLayoutEffect(() => { story.current!.refresh(wordBefore(playing ? doc.text.length : typing.current)) })
  useLayoutEffect(() => editable(paper.current!, () => latest.current.doc, (next, caret, back) => {
    typing.current = caret
    latest.current.doc = next
    latest.current.onChange(next, back)
  }, (caret, added, follows) => {
    // a pause or a space means the word is finished, so sea doesn't play on the way to season
    clearTimeout(pause.current)
    // and a letter finishes a mark like ( that opens one. # may still become a color.
    // What was there before stays as it was
    if (follows && (/^[^\p{L}\p{N}]$/u.test(added) || /[^\p{L}\p{N}\s#]\p{L}$/u.test(latest.current.doc.text.slice(0, caret)))) play(caret - 1)
    pause.current = setTimeout(() => {
      if (typing.current !== caret) return
      typing.current = undefined
      play(caret)
    }, 260)
  }, all => setDrawn(d => all ? { ...d, page: d.page + 1 } : { ...d, words: d.words + 1 }), placeholder), [drawn.page, placeholder])
  function play(caret: number) {
    const word = wordBefore(caret)
    if (word?.dataset.format === 'clear') { if (word.textContent!.includes(' ')) clear(paper.current!) }
    else if (word) story.current!.pick(word, true)
  }
  function wordBefore(caret?: number) {
    if (caret === undefined) return
    let left = caret
    for (const row of Array.from(paper.current!.children)) {
      const size = row.textContent!.length
      if (left > size) { left -= size + 1; continue }
      return Array.from(row.querySelectorAll<HTMLElement>('[data-picture]')).find(word => {
        const range = document.createRange()
        range.setStart(row, 0)
        range.setEnd(word, word.childNodes.length)
        return range.toString().length === left
      })
    }
  }

  return <article key={drawn.page} ref={paper} data-story className={className} data-theme={light ? 'light' : 'dark'}
    data-patterns={JSON.stringify(fieldPatterns)} data-empty={!doc.text && !playing || undefined}
    onClick={event => { if (!reading && (event.target as Element).closest('[data-format=clear]')) clear(paper.current!) }}
    contentEditable={!reading} suppressContentEditableWarning role={reading ? undefined : 'textbox'} aria-multiline={reading ? undefined : true} aria-label={reading ? undefined : 'Story'} spellCheck={false} autoCapitalize="sentences">
    {paragraphs.map((paragraph, i) => {
      const [lead, initial] = opening(paragraph)
      return <p key={doc.ids[i]}>
        {/* one space is a slip, more of them move the canvas over */}
        {lead && <span key={'lead' + drawn.words} className="initial-lead" data-slip={lead === ' ' || undefined}>{lead}</span>}
        {initial && <span className="canvas-initial" style={{ '--initial-size': '4lh' } as React.CSSProperties}>
          <span {...letters?.[i]} className="initial-art" aria-hidden contentEditable={false} />
          <span key={'ink' + drawn.words} className="initial-ink">{initial}</span>
        </span>}
        <span key={'body' + drawn.words} className="initial-body">{initial ? <Words parts={parts[i]} skip={initial.length} lamp={light} reading={reading} /> : paragraph || !playing && <br />}</span>
        {playing && i === paragraphs.length - 1 && <span className="replay-caret" />}
      </p>
    })}
  </article>
}
