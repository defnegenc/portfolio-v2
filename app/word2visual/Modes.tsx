import css from './drop.module.css'

const modes = { paper: 'Paper', 'drop-cap': 'Drop cap' }

/** The two ways to write, on top of both of them */
export default function Modes({ here }: { here?: keyof typeof modes }) {
  return <nav className={css.nav} aria-label="Modes">
    {Object.entries(modes).map(([to, name]) => <a key={to} href={'/word2visual#' + to} aria-current={to === here ? 'page' : undefined}>{name}</a>)}
  </nav>
}
