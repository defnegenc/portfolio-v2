/* Runs a .packed.ts file while the site is built, and puts only what it
   exports in the page. What it imports, like the word lists, stays here. */
const fs = require('node:fs'), path = require('node:path'), ts = require('typescript')

module.exports = function () {
  const root = this.rootContext, done = new Map()
  const load = file => {
    if (done.has(file)) return done.get(file).exports
    this.addDependency(file)
    const source = fs.readFileSync(file, 'utf8'), module = { exports: {} }
    done.set(file, module)
    if (file.endsWith('.json')) return module.exports = JSON.parse(source)
    const { outputText } = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true } })
    const near = name => {
      const base = name.startsWith('@/') ? path.join(root, name.slice(2)) : path.resolve(path.dirname(file), name)
      const found = [base, base + '.ts'].find(f => fs.existsSync(f))
      if (!found) throw new Error(`${file} can only import .ts and .json files of this site, not ${name}`)
      return load(found)
    }
    new Function('module', 'exports', 'require', outputText)(module, module.exports, near)
    return module.exports
  }
  return `export default JSON.parse(${JSON.stringify(JSON.stringify(load(this.resourcePath).default))})`
}
