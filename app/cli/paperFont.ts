// Derive the paper face from the visible prefix, including during playback.
export const fontNames = /(?<![\p{L}\p{M}\p{N}_-])(comic[ \t]+sans|times[ \t]+new[ \t]+roman|fragment[ \t]+mono|default[ \t]+font)(?![\p{L}\p{M}\p{N}_-])/giu
export function paperFont(text: string) {
  let family: string | undefined
  for (const [name] of text.matchAll(fontNames)) {
    const first = name.toLowerCase().split(/[ \t]/)[0]
    family = first === 'comic' ? '"Comic Sans MS", "Comic Neue", sans-serif'
      : first === 'times' ? '"Times New Roman", "Liberation Serif", serif' : undefined
  }
  return family
}
