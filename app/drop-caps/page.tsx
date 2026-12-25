'use client'

import { useEffect, useRef, useState } from 'react'
import { exportDocument, exportImage } from './export'
import { animated, colors, fieldPatterns, sequence, textures, type Choice } from './patterns'
import { parseStory } from './words'
import '@/components/canvas-initial.css'
import { startField } from '@/components/asciiField'
import { startPicture } from './pictures'
import { mountStory } from './story'
import { setupWindows } from './windows'
import styles from './drop.module.css'

const sample = `Once upon a time, stories began with a little picture. A scribe would leave a square of empty space at the start of a story for someone else to fill with leaves, birds, or an entire city.

A few centuries later, I’m sitting at my computer wondering what would happen if I put pixels inside that space. I borrowed the canvas from my website.

Try moving your cursor across a letter. Make it rain or turn it pink. Now paste in a paragraph of your own. What would you put behind the first word?`

const firstLetter = (text: string) => text.match(/^\p{L}\p{M}*/u)?.[0]

function StoryText({ parts, skip }: { parts: ReturnType<typeof parseStory>[number]; skip: number }) {
  return <>{parts.map(({ word, scene, color, occurrence }, i) => {
    const first = i === 0 || (i === 1 && !parts[0].word)
    const label = first ? word.slice(skip) : word
    if (!scene) return label
    const attrs = {
      'data-picture': scene, 'data-number': occurrence, 'data-color': color,
      title: scene === 'site' ? 'Open defne.io' : color ? 'Color this initial ' + word.toLowerCase() : 'Try ' + word.toLowerCase() + ' on this initial',
      'data-leading': first && !!skip || undefined,
      'aria-label': word,
      style: color ? { '--swatch': color } as React.CSSProperties : occurrence ? {
        '--tint': (occurrence * 137.51 + 325) % 360,
      } as React.CSSProperties : undefined,
    }
    return scene === 'site'
      ? <a key={i} {...attrs} href="https://defne.io" target="_blank" rel="noopener">{label}</a>
      : <button key={i} {...attrs}>{label}</button>
  })}</>
}

const faces = {
  'Times New Roman': '"Times New Roman", Times, serif',
  Georgia: 'Georgia, serif',
  Arial: 'Arial, sans-serif',
  'Courier New': '"Courier New", monospace',
  'Fragment Mono': 'var(--font-mono)',
  Geist: 'var(--font-main)',
}
const weights = ['Regular', 'Italic', 'Bold', 'Bold Italic']
const sizes = [2, 3, 4, 5, 6]
const defaults = { font: 'Times New Roman', style: 'Regular', lines: 3, color: 'Auto', texture: 'Per paragraph' as Choice, every: true }
// Swap each pattern at least once. Typing and changing fonts preserve the chosen order until the next explicit shuffle.
function shufflePatterns(order: typeof animated) {
  const next = [...order]
  for (let i = next.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * i)
    ;[next[i], next[j]] = [next[j], next[i]]
  }
  return next
}

function List<T extends string | number>({ name, values, current, onChange }: {
  name: string; values: T[]; current: T; onChange: (choice: T) => void
}) {
  return <div className={styles.list} role="group" aria-label={name}>
    <span>{name}</span>
    <div>{values.map(value => (
      <button key={value} aria-pressed={value === current} onClick={() => onChange(value)}>{value}</button>
    ))}</div>
  </div>
}

export default function DropCaps() {
  const [text, setText] = useState(sample)
  const [resetArt, setResetArt] = useState(0)
  const [settings, setSettings] = useState(defaults)
  const [light, setLight] = useState(true)
  const [help, setHelp] = useState(false)
  const [embedded, setEmbedded] = useState(false)
  const [order, setOrder] = useState(animated)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const paper = useRef<HTMLElement>(null)
  const desktop = useRef<HTMLElement>(null)
  useEffect(() => {
    setEmbedded(window.parent !== window)
    return setupWindows(desktop.current!)
  }, [])
  async function save(format: 'png' | 'html') {
    setSaving(true)
    setError('')
    try {
      if (format === 'png') await exportImage(paper.current!)
      else await exportDocument(paper.current!, font)
    } catch {
      setError(format === 'png' ? 'Couldn’t save the image. Try a shorter text.' : 'Couldn’t save the page. Check your connection and try again.')
    } finally {
      setSaving(false)
    }
  }
  const { font, style, lines, color, texture, every } = settings
  function patch(change: Partial<typeof settings>) {
    setSettings(previous => ({ ...previous, ...change }))
  }
  function shuffle() {
    const next = shufflePatterns(order)
    if (texture === next[0]) next.push(next.shift()!)
    setOrder(next)
    setResetArt(id => id + 1)
    patch({ texture: 'Per paragraph', color: 'Auto' })
  }
  const paragraphs = text.split(/\r?\n/).map(p => p.trim()).filter(Boolean)
  const parts = parseStory(paragraphs)
  const choices = sequence(texture, order)
  // Editing ordinary prose should not restart the animations.
  const controls = JSON.stringify(parts.map(row => row.filter(p => p.scene).map(p => [p.scene, p.color, p.occurrence])))
  const hasInitial = paragraphs.map(p => Number(!!firstLetter(p))).join('')
  useEffect(() => {
    return mountStory(paper.current!, startField, startPicture, '/cli')
  }, [controls, hasInitial, light, resetArt, texture, color, every, order])
  const face = {
    fontFamily: faces[font as keyof typeof faces],
    fontWeight: style.includes('Bold') ? 700 : 400,
    fontStyle: style.includes('Italic') ? 'italic' : 'normal',
  }

  return (
    <main ref={desktop} className={styles.desktop} data-dark={!light}>
      <div className={styles.workspace}>
        <section className={styles.window} aria-label="Drop cap settings">
          <header data-chrome="hybrid" className={styles.title}>
            <h1>Drop Cap</h1>
            <button title="Help" aria-label="Help" aria-expanded={help} onClick={() => setHelp(v => !v)}>?</button>
            {!embedded && <a href="/" title="Return to the portfolio" aria-label="Return to the portfolio">×</a>}
          </header>
          <div className={styles.panel}>
            {help && <p className={styles.help}>Drag a title bar to move a window or its corner to resize. Double-click a title bar to reset both windows. Each line starts a paragraph. Click a word in the preview to change just its initial. Try “pink rain”, “gold tiles”, “cloud”, “birds” or “cipher”. Combine a color and a pattern in either order. Click “rain” or “pixels” again to cycle. “My website” opens defne.io. PNG saves a still image. HTML keeps the words and animations interactive offline.</p>}
            <fieldset>
              <legend>Font</legend>
              <div className={styles.lists}>
                <List name="Typeface" values={Object.keys(faces)} current={font} onChange={font => patch({ font })} />
                <List name="Font style" values={weights} current={style} onChange={style => patch({ style })} />
                <List name="Lines" values={sizes} current={lines} onChange={lines => patch({ lines })} />
              </div>
            </fieldset>
            <fieldset>
              <legend>Background</legend>
              <div className={styles.surface}>
                <label>First pattern
                  <select value={texture} onChange={event => patch({ texture: event.target.value as Choice })}>
                    {textures.map(name => <option key={name}>{name}</option>)}
                  </select>
                </label>
                <div>Color
                  <div className={styles.palette}>
                    {Object.entries(colors).map(([name, swatch]) => (
                      <button key={name} title={name} aria-label={name} aria-pressed={name === color}
                        disabled={texture === 'Plain'} onClick={() => patch({ color: name })}>
                        <span className={name === 'Auto' ? styles.auto : undefined} style={{ backgroundColor: swatch ?? '#17171a' }} />
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <label className={styles.check}><input type="checkbox" checked={every} onChange={() => patch({ every: !every })} /> Drop cap on every paragraph</label>
            </fieldset>
            <label className={styles.text}>Text
              <textarea value={text} placeholder="Paste or type your text here" spellCheck={false} onChange={e => setText(e.target.value)} />
            </label>
            <div className={styles.buttons}>
              <button onClick={() => setText(sample)}>Sample text</button>
              <button onClick={() => { setSettings(defaults); setOrder(animated); setResetArt(id => id + 1) }}>Reset style</button>
            </div>
          </div>
          <button data-grip aria-label="Resize settings" title="Drag to resize. Arrow keys resize, Shift + arrows move, Escape resets." />
        </section>
        <section className={styles.window} aria-label="Live preview">
          <header data-chrome="hybrid" className={styles.title}>
            <h2>Preview</h2>
            <button className={styles.action} onClick={() => setLight(v => !v)}><span aria-hidden>{light ? '☾' : '☀'}</span>{light ? 'Dark' : 'Light'}</button>
            <button className={styles.action} onClick={shuffle} title="Shuffle the animations">
              <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
                <path d="M1 4h2c4 0 6 8 10 8h2m-3-3 3 3-3 3M1 12h2c1.5 0 2.6-1.2 3.6-2.5M9.4 6.5C10.5 5 11.5 4 13 4h2m-3-3 3 3-3 3" />
              </svg>
              Shuffle
            </button>
          </header>
          <article ref={paper} data-patterns={JSON.stringify(fieldPatterns)} className={styles.paper} data-theme={light ? 'light' : 'dark'}>
            {!paragraphs.length && <p className={styles.empty}>Your text will appear here.</p>}
            {paragraphs.map((paragraph, i) => {
              const initial = firstLetter(paragraph)
              const withInitial = initial && (i === 0 || every)
              const body = withInitial ? paragraph.slice(initial.length) : paragraph
              const base = choices.length ? choices[i % choices.length] : 'Plain'
              const swatch = colors[color as keyof typeof colors]
              return <p key={i}>
                {withInitial && <span className="canvas-initial" style={{ '--initial-size': lines + 'lh' } as React.CSSProperties}>
                  <span key={resetArt + texture + color} className="initial-art" aria-hidden
                    data-base={base} data-falling={texture === 'Rain' || undefined}
                    data-swatch={swatch === null ? 'ink' : swatch} />
                  <span className="initial-ink" style={face}>{initial}</span>
                </span>}
                <span className="initial-body">{withInitial ? <StoryText parts={parts[i]} skip={initial.length} /> : body}</span>
              </p>
            })}
          </article>
          <footer className={styles.status}>
            <span>{paragraphs.length} paragraph{paragraphs.length === 1 ? '' : 's'}</span>
            <span>{font} · {lines} lines</span>
            <button disabled={!paragraphs.length || saving} onClick={() => save('html')} title="Save a webpage with live animations">Export HTML</button>
            <button disabled={!paragraphs.length || saving} onClick={() => save('png')} title="Save the whole page as a still image">Save PNG</button>
          </footer>
          <button data-grip aria-label="Resize preview" title="Drag to resize. Arrow keys resize, Shift + arrows move, Escape resets." />
          {error && <p className={styles.help} role="alert">{error}</p>}
        </section>
      </div>
    </main>
  )
}
