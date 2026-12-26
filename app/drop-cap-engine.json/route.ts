import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import ts from 'typescript'

export const dynamic = 'force-static'

// Compile the same renderer for a standalone document at build time. The
// editor only downloads this bundle when someone wants to export their work.
export async function GET() {
  const source = (file: string) => readFile(join(process.cwd(), file), 'utf8')
  const [field, story, css] = await Promise.all([
    source('components/asciiField.ts'), source('app/word2visual/story.ts'),
    source('components/canvas-initial.css'),
  ])
  const { outputText: script } = ts.transpileModule([field, story].join('\n').replace(/^import .*$/gm, ''), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, removeComments: true },
  })
  return Response.json({ script, css })
}
