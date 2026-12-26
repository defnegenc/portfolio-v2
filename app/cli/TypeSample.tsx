import { useState, type CSSProperties } from 'react'
import type { Sky } from '@/components/ambient'
import { forLight } from '@/components/color'
import { ABOUT_PARAS, CLI_BIO, CLI_HISTORY } from '@/components/aboutContent'
import type { CanvasWords } from './EditableBio'
import BioParagraph, { DecodeLabel } from './BioParagraph'

export const openings = { original: 'Original', example: 'Draft', question: 'Question', modes: 'Site', weather: 'Weather' }
export const typography = { mono: 'One-liner', words: 'Words' }
export const treatments = { ...openings, ...typography }
const intro = {
  modes: 'This website has two representations, the CLI (you are here) and the GUI. I think the chat interface is to LLMs what the CLI was to personal computers. The first, most obvious way to talk to a new kind of computer. It feels obvious now that what you see on screen is what you’ll get on paper. What will feel just as obvious about AI in ten years?',
  question: 'What’s AI’s GUI? We used to type commands to tell computers what to do. Now we write prompts. I keep thinking about WYSIWYG, the idea that what you saw on screen was what you got on paper. What would it mean to see and shape what an AI is about to do before it does it?',
}
export type Treatment = keyof typeof treatments

const weather = [
  { word: 'snow', sky: 'snow' }, { word: 'rain', sky: 'rain' },
  { word: 'sunny', sky: 'clear' }, { word: 'foggy', sky: 'fog' }, { word: 'windy', sky: 'wind' },
] as const
const colors = [
  { word: 'plum', hex: '#CB99FF' }, { word: 'gold', hex: '#FCCD5C' },
  { word: 'mint', hex: '#8CC7B0' }, { word: 'blue', hex: '#7FA8F5' },
  { word: 'sage', hex: '#A3BA7C' }, { word: 'pink', hex: '#FF79B0' },
]

function another<T>(options: readonly T[], current: T) {
  const others = options.filter(item => item !== current)
  return others[Math.floor(Math.random() * others.length)]
}

export type WordControls = {
  light: boolean
  play: () => void
  weatherOpen: boolean
  setSky: (sky: Sky) => void
  setColor: (color: string) => void
  toggleTheme: () => void
  words: CanvasWords
}

export default function TypeSample({ treatment, controls }: { treatment: Treatment; controls: WordControls }) {
  const { light, setColor, setSky, toggleTheme, play } = controls
  const [beforePlay, afterPlay] = CLI_BIO.play.split('play')
  const historical = treatment === 'words' || treatment === 'mono'
  const [forecast, setForecast] = useState<typeof weather[number]>(weather.find(item => item.word === (historical ? 'rain' : 'sunny'))!)
  const [tint, setTint] = useState(() => colors.find(item => item.word === (historical ? 'pink' : 'plum'))!)
  const swatch = { '--word-color': light ? forLight(tint.hex) : tint.hex } as CSSProperties
  const examples = <>
    make it <span><button className="word-action word-weather" data-sky={forecast.sky} onClick={() => {
      setSky(forecast.sky)
      setForecast(another(weather, forecast))
    }}>{forecast.word}</button>,</span> turn the pixels <span><button className="word-action word-color" style={swatch} onClick={() => {
      setColor(tint.hex)
      setTint(another(colors, tint))
    }}>{tint.word}</button>,</span> or <span>go <button className="word-action word-mode" onClick={toggleTheme}>{light ? 'dark' : 'light'}</button>.</span>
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
        <p>{CLI_BIO.weather}</p>
        <p>{beforePlay}<button className="word-action word-play" title="Open weather settings" data-weather-trigger aria-expanded={controls.weatherOpen} onClick={play}>play</button>{afterPlay} {examples}{' '}
          <span className="canvas-hover-hint">Then hover over the canvas!</span>
          <span className="canvas-touch-hint">Then swipe across the canvas!</span>
        </p>
        {(treatment === 'modes' || treatment === 'question') && <BioParagraph text={intro[treatment]} />}
        {treatment === 'original' && <BioParagraph text={ABOUT_PARAS[1]} />}
        {treatment === 'example' && <BioParagraph text={CLI_BIO.example} />}
        {treatment === 'weather' && <p>I study human-AI interaction.</p>}
      </>}
      <BioParagraph text={CLI_BIO.istanbul} />
    </>
  )
}
