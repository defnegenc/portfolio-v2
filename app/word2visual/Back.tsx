import css from './drop.module.css'

/** The way back to the homepage, in the same words and place as in the terminal */
export default function Back() {
  return <nav className={css.nav} aria-label="Site"><a href="/">← back</a></nav>
}
