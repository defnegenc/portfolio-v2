import css from './drop.module.css'

const modes = { paper: 'Paper', 'drop-cap': 'Drop cap' }

/** The two ways to write, on top of both of them */
export default function Modes({ here, back }: { here?: keyof typeof modes; /** the way back to the homepage */ back?: boolean }) {
  return <nav className={css.nav} aria-label="Modes">
    {back && <a className={css.back} href="/">← back</a>}
    {Object.entries(modes).map(([to, name]) => <a key={to} href={'/word2visual#' + to} aria-current={to === here ? 'page' : undefined}>{name}</a>)}
  </nav>
}
