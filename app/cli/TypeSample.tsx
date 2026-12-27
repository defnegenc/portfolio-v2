import { useState, type CSSProperties } from 'react'
import type { Sky } from '@/components/ambient'
import { forLight, similarHue } from '@/components/color'
import { CLI_BIO, CLI_HISTORY, CLI_SITE } from '@/components/aboutContent'
import type { CanvasWords } from './EditableBio'
import { fieldPatterns } from '../word2visual/patterns'
import { colors, makes } from './offers'
import BioParagraph, { DecodeLabel } from './BioParagraph'

export const openings = { original: 'Original', example: 'Draft', question: 'Question', modes: 'Site', weather: 'Weather' }
export const typography = { mono: 'One-liner', words: 'Words' }
export const treatments = { ...openings, ...typography }
const intro = {
  modes: 'This website has two representations, the CLI (you are here) and the GUI. I think the chat interface is to LLMs what the CLI was to personal computers. The first, most obvious way to talk to a new kind of computer. It feels obvious now that what you see on screen is what you’ll get on paper. What will feel just as obvious about AI in ten years?',
  question: 'What’s AI’s GUI? We used to type commands to tell computers what to do. Now we write prompts. I keep thinking about WYSIWYG, the idea that what you saw on screen was what you got on paper. What would it mean to see and shape what an AI is about to do before it does it?',
}
export type Treatment = keyof typeof treatments

/* The word on offer: the next one in the list that would change something.
   Going in order means every option comes round again. */
function useOffer<T>(options: readonly T[], isNow: (option: T) => boolean) {
  const [from, setFrom] = useState(0)
  const order = options.map((_, i) => (from + i) % options.length)
  const at = order.find(i => !isNow(options[i])) ?? from
  return [options[at], () => setFrom((at + 1) % options.length)] as const
}

export type WordControls = {
  light: boolean
  /** what the canvas shows now, so the words never offer it again */
  sky?: Sky
  color?: string | null
  /** a canvas a word opened over the weather */
  scene?: string
  /** the visitor's city, or "your area" */
  area: string
  /** another of Defne's cities, with the weather there */
  travel: () => void
  play: () => void
  weatherOpen: boolean
  setSky: (sky: Sky) => void
  setScene: (scene: string) => void
  setColor: (color: string) => void
  toggleTheme: () => void
  words: CanvasWords
}

export default function TypeSample({ treatment, controls }: { treatment: Treatment; controls: WordControls }) {
  const { light, setColor, setSky, setScene, toggleTheme, play } = controls
  const original = treatment === 'original'
  const [beforePlay, afterPlay] = (original ? CLI_SITE.canvas(controls.area) : CLI_BIO.play).split('play with')
  const [beforeArea, afterArea] = beforePlay.split(controls.area)
  const historical = treatment === 'words' || treatment === 'mono'
  const [forecast, nextForecast] = useOffer(makes, item => controls.scene ? item.scene === controls.scene : item.sky === controls.sky && !!item.sky)
  const [tint, nextTint] = useOffer(colors, item => !!controls.color && similarHue(item.hex, controls.color))
  const swatch = { '--word-color': light ? forLight(tint.hex) : tint.hex } as CSSProperties
  const own = forecast.scene && fieldPatterns[forecast.scene].color
  const glow = own ? { '--word-color': light ? forLight(own) : own } as CSSProperties : undefined
  const examples = <>
    make it <span><button className="word-action word-weather" data-sky={forecast.sky} style={glow} onClick={() => {
      if (forecast.sky) setSky(forecast.sky)
      else setScene(forecast.scene!)
      nextForecast()
    }}>{forecast.word}</button>,</span> turn the pixels <span><button className="word-action word-color" style={swatch} onClick={() => {
      setColor(tint.hex)
      nextTint()
    }}>{tint.word}</button>,</span> or go <span><button className="word-action word-mode" onClick={toggleTheme}>{light ? 'dark' : 'light'}</button>.</span>
  </>
  return (
    <>
      {treatment === 'mono' && <h3 className="type-lead">What you see is what you get.</h3>}
      {treatment === 'words' && <p>
        I left a few <DecodeLabel term="WYSIWYG" meaning="What You See Is What You Get" /> breadcrumbs around this site. For example, {examples}{' '}
        <span className="canvas-hover-hint">But do hover over the canvas as well.</span>
        <span className="canvas-touch-hint">Try swiping across the canvas, too.</span>
      </p>}
      {historical ? <BioParagraph text={CLI_HISTORY} /> : <>
        {!original && <p>{CLI_BIO.weather}</p>}
        <p>{beforeArea}{afterArea !== undefined && // not a button, which would keep a long name in one piece until the writing starts
          <span role="button" tabIndex={0} className="word-action word-mode" onClick={controls.travel} onKeyDown={event => {
            if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); controls.travel() }
          }}>{controls.area}</span>}{afterArea}<button className="word-action word-play" title="Open weather settings" data-weather-trigger aria-expanded={controls.weatherOpen} onClick={play}>play</button> with{afterPlay} {examples}{' '}
          <span className="canvas-hover-hint">Then hover over the canvas, or click into this text and type!</span>
          <span className="canvas-touch-hint">Then swipe across the canvas!</span>
        </p>
        {(treatment === 'modes' || treatment === 'question') && <BioParagraph text={intro[treatment]} />}
        {original && <>
          <BioParagraph text={CLI_SITE.versions} />
          <BioParagraph text={CLI_SITE.metaphor} seen={['CLI', 'GUI']} />
        </>}
        {treatment === 'example' && <BioParagraph text={CLI_BIO.example} />}
        {treatment === 'weather' && <p>I study human-AI interaction.</p>}
      </>}
      {!original && <BioParagraph text={CLI_BIO.istanbul} />}
    </>
  )
}
