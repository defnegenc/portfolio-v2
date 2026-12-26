/* The About copy, shared by the /about page and the homepage's About tile so
   the two never drift apart. */

/* Defne's own words, verbatim. [GUI] and [CLI] are links to the other side
   of the site: on the terminal [GUI] opens the desk, on the desk [CLI] opens
   the terminal. Each side leaves the word for itself as plain text. */
export const ABOUT_PARAS = [
  "Computer Science PhD at Stanford, specialising in Human-Computer Interaction.",
  "HCI is responsible for more than one technological revolution, including the [GUI], the mouse, and the touchscreen. I think the chat interface is to LLMs what the [CLI] was to personal computers, the first, most obvious way to talk to a new kind of computer (not its final interface!) How might we make the leap to find AI’s [GUI]?",
  "I grew up in Istanbul, Turkey. I’m about to get my third computer science degree from Stanford (or drop out, third time’s the charm), and I’m spending it on the next interface revolution. And maybe finally learning how to code.",
]

export function cliHeadline(abbreviated: boolean) {
  const degree = abbreviated ? 'CS' : 'Computer Science'
  return ['Stanford', ` ${degree} PhD student studying `, 'human-AI interaction']
}

export const CLI_HISTORY = "The idea goes back to the Xerox Alto’s graphical user interface ([GUI]), where what you saw on screen was what you got on paper. I think the chat interface is to LLMs what the [CLI] was to personal computers. We went from typing commands to writing prompts. Now we have agents. If I can see an agent’s plan, why can’t I grab a step and move it? How might we make the leap to find AI’s [GUI]?"
export const CLI_BIO = {
  weather: "As a chronic weather checker and lover of ambient technology, I wanted this interactive canvas to synchronize with the outside world.",
  play: "This is my visual interpretation of the weather in your area. With that being said, you’re more than welcome to play with every configuration. Try to",
  example: "This website has two representations: the [CLI] (you are here), and the [GUI]. I always say the way we prompt chatbots is like the early days of using the command-line. The first, most obvious way to talk to a new kind of computer. Early designs of the [GUI] make me think about WYSIWYG technology. How might we make the leap to find AI’s [GUI]?",
  istanbul: "I grew up in Istanbul, Turkey.",
}

/* The terminal keeps two files. about is the site, and it is what the homepage
   shows. about-me is Defne, for anyone who types it. */
export const CLI_SITE = {
  /** area is the visitor's city once it is known, or "your area" */
  canvas: (area: string) => `As a chronic weather checker and lover of ambient technology, I wanted this interactive canvas to synchronize with the outside world. This is my visual interpretation of the weather in ${area}. You’re more than welcome to play with it. Try to`,
  versions: "This website has two versions: the CLI (you are here), and the GUI.",
  /** the same line in the GUI, which has this terminal in a window */
  versionsGui: "This website has two versions: the CLI, and the GUI (you are here).",
  metaphor: "I always say the way we prompt LLMs is like the early days of the command line: the first, most obvious way to talk to a new kind of computer (not its final interface!) HCI research took us from the command line to the GUI. How might we make the leap to find AI’s GUI?",
}
export const siteParas = (area: string, gui = false) => [
  CLI_SITE.canvas(area) + " make it sunny, turn the pixels plum, or go light. Then hover over the canvas!",
  gui ? CLI_SITE.versionsGui : CLI_SITE.versions,
  CLI_SITE.metaphor,
]
export const ME_PARAS = [
  ABOUT_PARAS[0],
  "I grew up in Istanbul, Turkey. I think computers should be useful, beautiful, and playful, and I want to see us use computing more for play.",
]

// where each linked word goes
export const ABOUT_LINKS: Record<string, string> = { GUI: '/gui', CLI: '/' }

export const ABOUT_FACTS: [string, string][] = [
  ['Based', 'San Francisco'],
  ['Education', 'Stanford CS PhD (from January 2027) · MS CS (HCI) · BS SymSys'],
  ['Languages', 'Turkish (native), English (fluent), French (conversational), Arabic (elementary), Spanish (elementary)'],
]
