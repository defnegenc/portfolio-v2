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

export const CLI_BODY = [
  "I left a few WYSIWYG breadcrumbs around this site. For example, make it rain, turn the pixels pink, or go dark.",
  "The idea goes back to the Xerox Alto’s graphical user interface ([GUI]), where what you saw on screen was what you got on paper. I think the chat interface is to LLMs what the [CLI] was to personal computers. We went from typing commands to writing prompts. Now we have agents. If I can see an agent’s plan, why can’t I grab a step and move it? How might we make the leap to find AI’s [GUI]?",
  "I grew up in Istanbul, Turkey. I want technology to be fun, induce play, and make room for human flourishing.",
]

// where each linked word goes
export const ABOUT_LINKS: Record<string, string> = { GUI: '/gui', CLI: '/' }

export const ABOUT_FACTS: [string, string][] = [
  ['Based', 'San Francisco'],
  ['Education', 'Stanford CS PhD (from January 2027) · MS CS (HCI) · BS SymSys'],
  ['Languages', 'Turkish (native), English (fluent), French (conversational), Arabic (elementary), Spanish (elementary)'],
]
