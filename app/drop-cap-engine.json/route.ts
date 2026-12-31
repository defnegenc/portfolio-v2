import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { minify } from 'terser'
import ts from 'typescript'

export const dynamic = 'force-static'

// Compile the same renderer for a standalone document at build time. The
// editor only downloads this bundle when someone wants to export their work.
export async function GET() {
  const source = (file: string) => readFile(join(process.cwd(), file), 'utf8')
  const [motions, maxxing, playback, treatments, field, story, css] = await Promise.all([
    source('components/fieldMotions.ts'), source('components/maxxing.ts'), source('components/fieldPlayback.ts'),
    source('components/treatments.ts'), source('components/asciiField.ts'), source('app/word2visual/story.ts'),
    source('components/canvas-initial.css'),
  ])
  // the motions keep their own scope, so their helpers can't clash with the engine's
  const scoped = `const { SIMS } = (() => {\n${motions.replace(/^export /gm, '')}\nreturn { SIMS }\n})()`
  const { outputText } = ts.transpileModule([scoped, maxxing, playback, treatments, field, story].join('\n').replace(/^import .*$/gm, ''), {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2020, removeComments: true },
  })
  // the saved page calls these two by name, and nothing else in it needs to be readable
  const { code: script } = await minify(outputText, { module: true, mangle: { reserved: ['startField', 'mountStory'] }, compress: { unused: false } })
  return Response.json({ script, css })
}
