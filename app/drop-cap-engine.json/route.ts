import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import ts from 'typescript'

export const dynamic = 'force-static'

// Compile the same renderer for a standalone document at build time. The
// editor only downloads this bundle when someone wants to export their work.
export async function GET() {
  const source = (file: string) => readFile(join(process.cwd(), file), 'utf8')
  const [motions, field, pictures, story, css] = await Promise.all([
    source('components/fieldMotions.ts'), source('components/asciiField.ts'), source('app/drop-caps/pictures.ts'),
    source('app/drop-caps/story.ts'), source('components/canvas-initial.css'),
  ])
  // the motions keep their own scope, so their helpers can't clash with the engine's
  const scoped = `const { SIMS } = (() => {\n${motions.replace(/^export /gm, '')}\nreturn { SIMS }\n})()`
  const { outputText: script } = ts.transpileModule([scoped, field.replace(/^import .*fieldMotions'$/m, ''), pictures, story].join('\n'), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, removeComments: true },
  })
  return Response.json({ script, css })
}
