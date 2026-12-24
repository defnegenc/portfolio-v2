import { CLI_BODY } from '@/components/aboutContent'
import BioParagraph, { DecodeLabel } from './BioParagraph'

export const treatments = { mono: 'One-liner', words: 'Words' }
export type Treatment = keyof typeof treatments

export type WordControls = {
  pink: boolean
  rain: boolean
  light: boolean
  togglePink: () => void
  toggleRain: () => void
  toggleTheme: () => void
  restoreWeather: () => void
  changed: boolean
}

export default function TypeSample({ treatment, controls }: { treatment: Treatment; controls: WordControls }) {
  const { light, pink, rain, togglePink, toggleRain, toggleTheme } = controls
  return (
    <>
      {treatment === 'mono' && <h3 className="type-lead">What you see is what you get.</h3>}
      {treatment === 'words' && <p>
        {CLI_BODY[0].split(/(WYSIWYG|rain,|pink,|go dark\.)/).map((part, i) => {
          switch (part) {
            case 'WYSIWYG': return <DecodeLabel key={i} term="WYSIWYG" meaning="What You See Is What You Get" />
            case 'rain,': return <span key={i}><button className="word-action word-rain" aria-pressed={rain} onClick={toggleRain}>rain</button>,</span>
            case 'pink,': return <span key={i}><button className="word-action word-pink" aria-pressed={pink} onClick={togglePink}>pink</button>,</span>
            case 'go dark.': return <span key={i}>go <button className="word-action word-mode" onClick={toggleTheme}>{light ? 'dark' : 'light'}</button>.</span>
            default: return part
          }
        })}{' '}
        <span className="canvas-hover-hint">Hover over the canvas, too.</span>
        <span className="canvas-touch-hint">Try swiping across the canvas, too.</span>
      </p>}
      <BioParagraph text={CLI_BODY[1]} />
      <BioParagraph text={CLI_BODY[2]} />
    </>
  )
}
