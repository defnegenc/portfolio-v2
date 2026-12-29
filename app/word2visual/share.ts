/* A poem in a link. The writing is packed into the part of the address after
   the #, which browsers never send anywhere, so it only exists in the link. */
export type Stroke = [at: number, row: number, pick: number, points: number[]]
export const MAX_POINTS = 720, MAX_STROKES = 48

export type Shared = {
  strokes?: Stroke[]
  text: string
  /** Paper: the words that are on, in order */
  on?: string[]
  /** Drop cap: which words were picked for each letter */
  letters?: Record<string, string>[]
  /** Drop cap: the lights. Paper: the lights before a word has set them, which its link says in the address */
  light?: boolean
  /** Paper: deleted words leave the lights the way they are. In links from before this, those with a theme in the address took them back */
  stays?: boolean
}

// what a letter remembers. Nothing else is taken from a link
const remembered = ['data-scene', 'data-number', 'data-index', 'data-tint', 'data-tint-number', 'data-off', 'data-again', 'data-more', 'data-latest']
export const lettersOf = (paper: HTMLElement) => Array.from(paper.children, row => {
  const art = row.querySelector('.initial-art')
  return Object.fromEntries(remembered.flatMap(name => { const value = art?.getAttribute(name); return value && value !== '[]' ? [[name, value]] : [] }))
})

const packed = async (bytes: Uint8Array<ArrayBuffer>) =>
  new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())

export async function linkTo(shared: Shared, theme?: 'light' | 'dark') {
  const bytes = await packed(new TextEncoder().encode(JSON.stringify(shared)))
  const data = btoa(Array.from(bytes, byte => String.fromCharCode(byte)).join('')).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  return `${location.origin}${location.pathname}#poem${theme ? '-' + theme : ''}=${data}`
}

/** A phone has its own menu for sending things to people and apps. On a computer a copied link or a saved file is quicker. */
export const sends = () => 'share' in navigator && matchMedia('(pointer: coarse)').matches
/** Opens that menu. Closing it without sending anything is fine too. */
export const send = (what: ShareData) => navigator.share(what).catch(error => { if (error.name !== 'AbortError') throw error })

/* A link says which theme it was made in, before the =. The oldest ones don't, and those were made in light. */
export const poem = /^#poem(?:-(light|dark))?=(.*)$/
/** Runs before the page is first drawn, so a poem never opens in the wrong theme for a moment. */
export const sentTheme = `{const sent=location.hash.match(${poem});if(sent)document.querySelector('main').dataset.theme=sent[1]||'light'}`

// A few letters of a link can unpack into gigabytes, which would freeze the page of whoever opens it
const MOST = 2_000_000
async function unpacked(bytes: Uint8Array<ArrayBuffer>) {
  const reader = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader()
  const decoder = new TextDecoder()
  let text = '', size = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) return text + decoder.decode()
    size += value.length
    if (size > MOST) { reader.cancel().catch(() => {}); throw new Error('Too much in this link') }
    text += decoder.decode(value, { stream: true })
  }
}

const strings = (value: unknown, most = 10_000) => Array.isArray(value) && value.length <= most && value.every(item => typeof item === 'string') ? value as string[] : undefined
function readStrokes(input: unknown, length: number): Stroke[] | undefined {
  if (!Array.isArray(input) || input.length > MAX_STROKES) return
  let count = 0, last = 0
  for (const stroke of input) {
    if (!Array.isArray(stroke) || stroke.length !== 4) return
    const [at, row, pick, points] = stroke
    if (![at, row, pick].every(Number.isInteger) || at < last || at > length ||
      row < -1 || row >= length || pick < -1 || pick > 50000) return
    if (!Array.isArray(points) || !points.length || (count += points.length) > MAX_POINTS ||
      points.some(n => !Number.isInteger(n) || n < 0 || n >= 101 * 2 ** 20)) return
    last = at
  }
  return input
}

/** Anyone can write a link, so only the parts that make sense are kept. */
export async function readLink(data: string): Promise<Shared> {
  const bytes = Uint8Array.from(atob(data.replaceAll('-', '+').replaceAll('_', '/')), char => char.charCodeAt(0))
  const { text, on, letters, light, strokes, stays } = JSON.parse(await unpacked(bytes))
  if (typeof text !== 'string' || !text.trim() || text.length > 50_000) throw new Error('Nothing in this link')
  return {
    text, strokes: readStrokes(strokes, text.length), on: strings(on), light: typeof light === 'boolean' ? light : undefined, stays: stays === true,
    letters: Array.isArray(letters) ? letters.map(letter => Object.fromEntries(remembered.flatMap(name => {
      const value = letter?.[name]
      if (typeof value !== 'string') return []
      if (['data-off', 'data-again', 'data-more'].includes(name)) { try { if (!strings(JSON.parse(value), 1000)) return [] } catch { return [] } }
      else if (['data-scene', 'data-tint', 'data-latest'].includes(name) ? value.length > 40 : !/^\d{1,5}$/.test(value)) return []
      return [[name, value]]
    }))) : undefined,
  }
}
