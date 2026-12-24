import { Computer, type Face, type Mascot } from './LabTips'

const icons: Record<Mascot, string> = {
  classic: 'Classic',
  compact: 'Compact',
  wide: 'Wide',
  laptop: 'Laptop',
}

export function readMascot(): Mascot {
  const choice = new URLSearchParams(window.location.search).get('mascot')
  return choice && Object.hasOwn(icons, choice) ? choice as Mascot : 'classic'
}

export function LabOptions({ mascot, face, pick }: {
  mascot: Mascot
  face: Face
  pick: (shape: Mascot, expression: Face) => void
}) {
  return (
    <div className="lab-options" id="lab-options">
      <div role="group" aria-label="Popup">
        <span>Popup</span>
        <div>
          {(Object.keys(icons) as Mascot[]).map(value => (
            <button key={value} aria-pressed={mascot === value} onClick={() => pick(value, face)}>
              <Computer variant={value} face={face} />
              {icons[value]}
            </button>
          ))}
        </div>
      </div>
      <div role="group" aria-label="Face">
        <span>Face</span>
        <div>
          <button aria-pressed={face === 'smile'} onClick={() => pick(mascot, 'smile')}>Classic</button>
          <button aria-pressed={face === 'happy'} onClick={() => pick(mascot, 'happy')}>Laptop</button>
        </div>
      </div>
    </div>
  )
}
