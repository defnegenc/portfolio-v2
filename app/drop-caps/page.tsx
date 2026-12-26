import type { Metadata } from 'next'
import Canvas from '../word2visual/Canvas'

const title = 'Drop Cap Builder', description = 'Turn the first letter of each paragraph into a tiny interactive canvas.'
export const metadata: Metadata = { title, description, openGraph: { title, description, type: 'website' } }

export default function Page() { return <Canvas place="drop-cap" title={title} /> }
