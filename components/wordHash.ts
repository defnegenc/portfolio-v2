/* The word lists are not sent to the browser. At build time every word becomes
   a number that can't be turned back into it, and the page looks up the number
   of what was typed. Trying words one by one still finds them, the same as
   typing them on the canvas does. */
export type Packed<T> = { longest: number; groups: [T, string][] }

const digits = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_', LENGTH = 7
const mix = (h: number) => {
  h = Math.imul(h ^ h >>> 16, 0x85ebca6b)
  h = Math.imul(h ^ h >>> 13, 0xc2b2ae35)
  return (h ^ h >>> 16) >>> 0
}
/** The number of every beginning of the text from here on, one character longer each time. */
export function* hashes(text: string, from: number, longest: number) {
  let a = 0x9e3779b9, b = 0x1b873593
  for (let i = from; i < text.length && i < from + longest; i++) {
    const lower = text[i].toLowerCase(), code = (lower.length === 1 ? lower : text[i]).charCodeAt(0)
    a = Math.imul(a ^ code, 0x01000193)
    b = Math.imul(b << 13 | b >>> 19, 5) + code * 0xe6546b64 | 0
    // 42 bits, seven digits of six
    yield [i + 1, mix(a) * 1024 + (mix(b) >>> 22)] as const
  }
}
const hash = (word: string) => { let last = 0; for (const [, h] of hashes(word, 0, word.length)) last = h; return last }

export function pack<T>(words: Iterable<[string, T]>): Packed<T> {
  const groups = new Map<string, [T, number[]]>(), taken = new Map<number, string>()
  let longest = 0
  for (const [word, value] of words) {
    const h = hash(word), key = JSON.stringify(value)
    if (taken.has(h)) throw new Error(`"${word}" and "${taken.get(h)}" have the same number`)
    taken.set(h, word)
    longest = Math.max(longest, word.length)
    if (!groups.has(key)) groups.set(key, [value, []])
    groups.get(key)![1].push(h)
  }
  // sorted, so the order says nothing either
  return { longest, groups: [...groups.values()].map(([value, list]) => [value, list.sort((a, b) => a - b).map(h =>
    Array.from({ length: LENGTH }, (_, i) => digits[Math.floor(h / 64 ** (LENGTH - 1 - i)) % 64]).join('')).join('')]) }
}

export function unpack<T>({ longest, groups }: Packed<T>) {
  const values = new Map<number, T>()
  for (const [value, list] of groups) for (let i = 0; i < list.length; i += LENGTH) {
    let h = 0
    for (let k = i; k < i + LENGTH; k++) h = h * 64 + digits.indexOf(list[k])
    values.set(h, value)
  }
  return {
    get: (word: string) => word && word.length <= longest ? values.get(hash(word)) : undefined,
    /** every word that starts here, the longest first */
    startingAt(text: string, from: number) {
      const found: { end: number; value: T }[] = []
      for (const [end, h] of hashes(text, from, longest)) if (values.has(h)) found.unshift({ end, value: values.get(h)! })
      return found
    },
  }
}
