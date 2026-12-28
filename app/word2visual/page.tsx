import type { Metadata } from 'next'
import Canvas from './Canvas'
import { sentTheme } from './share'

const title = 'Word-to-Visual Canvas', description = 'Write, and the canvas responds to your words.'
export const metadata: Metadata = { title, description, openGraph: { title, description, type: 'website' } }

export default function Page() {
  return <>
    <Canvas place="paper" title={title} />
    <script dangerouslySetInnerHTML={{ __html: sentTheme }} />
  </>
}
