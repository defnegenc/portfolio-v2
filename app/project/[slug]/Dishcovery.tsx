import type { Project } from '../data'
import styles from './Dishcovery.module.css'

export default function Dishcovery({ project }: { project: Project }) {
  return (
    <main className={styles.page}>
      <article>
        <header>
          <small>iOS app · {project.year}</small>
          <h1>{project.name}</h1>
          <p>Take a photo of an unfamiliar ingredient to learn where it comes from and find recipes that use it.</p>
          <small>Defne Genç · {project.role}</small>
        </header>

        <img src="/dishcovery-scan.png" width="2000" height="971"
          alt="Scanning a bitter melon, identifying it and finding dishes made with it." />

        <p>During testing, we watched someone try to scroll through a recipe with messy hands. We changed the design so cooks could swipe through the steps one at a time.</p>
        <img src="/dishcovery-recipe.png" width="2000" height="834" loading="lazy"
          alt="A recipe for lamb gyros with swipeable steps, ingredients and the history of the dish." />

        <footer>
          <small>Stanford · CS 147 and CS 194H</small>
          <small>{project.team}</small>
        </footer>
      </article>
    </main>
  )
}
