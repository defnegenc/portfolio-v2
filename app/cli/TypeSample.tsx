import { useState, type CSSProperties } from 'react'
import type { Sky } from '@/components/ambient'
import { forLight } from '@/components/color'
import { CLI_BODY } from '@/components/aboutContent'
import BioParagraph, { DecodeLabel } from './BioParagraph'

export const treatments = { mono: 'One-liner', words: 'Words' }
export type Treatment = keyof typeof treatments

const weather = [
  { word: 'rain', sky: 'rain' }, { word: 'snow', sky: 'snow' },
  { word: 'sunny', sky: 'clear' }, { word: 'foggy', sky: 'fog' }, { word: 'windy', sky: 'wind' },
] as const
const colors = [
  { word: 'pink', hex: '#FF79B0' }, { word: 'gold', hex: '#FCCD5C' },
  { word: 'mint', hex: '#64E5B0' }, { word: 'blue', hex: '#7FA8F5' },
  { word: 'lime', hex: '#A6E25E' }, { word: 'plum', hex: '#CB99FF' },
]

function another<T>(options: readonly T[], current: T) {
  const others = options.filter(item => item !== current)
  return others[Math.floor(Math.random() * others.length)]
}

export type WordControls = {
  light: boolean
  setSky: (sky: Sky) => void
  setColor: (color: string) => void
  toggleTheme: () => void
}

export default function TypeSample({ treatment, controls }: { treatment: Treatment; controls: WordControls }) {
  const { light, setColor, setSky, toggleTheme } = controls
  const [forecast, setForecast] = useState<typeof weather[number]>(weather[0])
  const [tint, setTint] = useState(colors[0])
  const swatch = { '--word-color': light ? forLight(tint.hex) : tint.hex } as CSSProperties
  return (
    <>
      {treatment === 'mono' && <h3 className="type-lead">What you see is what you get.</h3>}
      {treatment === 'words' && <p>
        {CLI_BODY[0].split(/(WYSIWYG|rain,|pink,|go dark\.)/).map((part, i) => {
          switch (part) {
            case 'WYSIWYG': return <DecodeLabel key={i} term="WYSIWYG" meaning="What You See Is What You Get" />
            case 'rain,': return <span key={i}><button className="word-action word-weather" onClick={() => {
              setSky(forecast.sky)
              setForecast(another(weather, forecast))
            }}>{forecast.word}</button>,</span>
            case 'pink,': return <span key={i}><button className="word-action word-color" style={swatch} onClick={() => {
              setColor(tint.hex)
              setTint(another(colors, tint))
            }}>{tint.word}</button>,</span>
            case 'go dark.': return <span key={i}>go <button className="word-action word-mode" onClick={toggleTheme}>{light ? 'dark' : 'light'}</button>.</span>
            default: return part
          }
        })}{' '}
        <span className="canvas-hover-hint">But do hover over the canvas as well.</span>
        <span className="canvas-touch-hint">Try swiping across the canvas, too.</span>
      </p>}
      <BioParagraph text={CLI_BODY[1]} />
      <BioParagraph text={CLI_BODY[2]} />
    </>
  )
}
