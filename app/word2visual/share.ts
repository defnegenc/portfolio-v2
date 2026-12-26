/* A poem in a link. The writing is packed into the part of the address after
   the #, which browsers never send anywhere, so it only exists in the link. */
export type Shared = {
  text: string
  /** Paper: the words that are on, in order, and whether it still goes back to the example's rain on a reset */
  on?: string[]; begun?: boolean
  /** Drop cap: which words were picked for each letter, and the lights */
  letters?: Record<string, string>[]; light?: boolean
}

// what a letter remembers. Nothing else is taken from a link
const remembered = ['data-scene', 'data-number', 'data-index', 'data-tint', 'data-tint-number', 'data-off', 'data-again']
export const lettersOf = (paper: HTMLElement) => Array.from(paper.children, row => {
  const art = row.querySelector('.initial-art')
  return Object.fromEntries(remembered.flatMap(name => { const value = art?.getAttribute(name); return value && value !== '[]' ? [[name, value]] : [] }))
})

const through = async (bytes: Uint8Array<ArrayBuffer>, change: CompressionStream | DecompressionStream) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(change)).arrayBuffer())

export async function linkTo(mode: string, shared: Shared) {
  const bytes = await through(new TextEncoder().encode(JSON.stringify(shared)), new CompressionStream('deflate-raw'))
  const data = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  return `${location.origin}/word2visual#${mode}=${data}`
}

const strings = (value: unknown) => Array.isArray(value) && value.every(item => typeof item === 'string') ? value as string[] : undefined
/** Anyone can write a link, so only the parts that make sense are kept. */
export async function readLink(data: string): Promise<Shared> {
  const bytes = Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))
  const { text, on, begun, letters, light } = JSON.parse(new TextDecoder().decode(await through(bytes, new DecompressionStream('deflate-raw'))))
  if (typeof text !== 'string' || !text.trim() || text.length > 50_000) throw new Error('Nothing in this link')
  return {
    text, on: strings(on), begun: begun === true, light: typeof light === 'boolean' ? light : undefined,
    letters: Array.isArray(letters) ? letters.map(letter => Object.fromEntries(remembered.flatMap(name => {
      const value = letter?.[name]
      if (typeof value !== 'string') return []
      if (name === 'data-off' || name === 'data-again') { try { if (!strings(JSON.parse(value))) return [] } catch { return [] } }
      return [[name, value]]
    }))) : undefined,
  }
}
