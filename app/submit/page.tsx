import type { Metadata } from 'next'
import Canvas from '../word2visual/Canvas'
import { sentTheme } from '../word2visual/share'

const title = 'Submit your writing', description = 'Poems, journal entries or anything else. I might use snippets of it in my videos.'
export const metadata: Metadata = { title, description, openGraph: { title, description, type: 'website' } }

export default function Page() {
  return <>
    <Canvas place="submit" title={title} />
    <script dangerouslySetInnerHTML={{ __html: sentTheme }} />
  </>
}
