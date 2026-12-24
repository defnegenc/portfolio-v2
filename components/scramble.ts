const GLYPHS = '░▒▓#%&*+=/<>'

export function scramble(length: number) {
  return Array.from({ length }, () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join('')
}
