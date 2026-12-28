import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'

// run after a build: nothing in the finished site may hold the word lists or the notes about them
test('the word lists are not in the built site', async () => {
  const lists = await Promise.all(['app/word2visual/associations.ts', 'components/secretWords.ts'].map(file => readFile(file, 'utf8')))
  const runs = lists.flatMap(source => [...source.matchAll(/'([^'\n]*\|[^'\n]*\|[^'\n]*)'/g)].map(([, words]) => words.replace(/^\||\|$/g, '').split('|').slice(0, 3).join('|')))
  assert.ok(runs.length > 60)
  const files = (await readdir('out', { recursive: true, withFileTypes: true })).filter(file => file.isFile()).map(file => join(file.parentPath, file.name).slice(4)).filter(file => /\.(js|json|html|txt|css|map)$/.test(file))
  assert.ok(files.some(file => file.endsWith('word2visual.html')))
  await Promise.all(files.map(async file => {
    const content = await readFile('out/' + file, 'utf8')
    for (const run of runs) assert.ok(!content.includes(run), `${file} holds "${run}"`)
    assert.ok(!content.includes('# sourceMappingURL=') || file.startsWith('kilim') || file.startsWith('sponge'), `${file} points at its source`)
  }))
  const { script } = JSON.parse(await readFile('out/drop-cap-engine.json', 'utf8'))
  assert.ok(script.split('\n').length < 20 && script.includes('mountStory'))
})
