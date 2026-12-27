import css from './drop.module.css'

/** The way to the homepage, in the same place as in the terminal. Someone who was sent a poem has not been there yet. */
export default function Back({ sent }: { sent?: boolean }) {
  return <nav className={css.nav} aria-label="Site"><a href="/">{sent ? 'home' : '← back'}</a></nav>
}
