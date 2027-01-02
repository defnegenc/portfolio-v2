import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { deflateRawSync } from 'node:zlib'
import { chromium, webkit } from 'playwright'

const site = process.env.PORTFOLIO_URL ?? 'http://localhost:3000'
async function open(t, path = '/drop-caps', options = {}, engine = chromium) {
  const browser = await engine.launch()
  t.after(() => browser.close())
  // the word canvas opens in the theme of the device
  const context = await browser.newContext({ colorScheme: 'light', ...options }), page = await context.newPage()
  page.setDefaultTimeout(20_000)
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  await page.goto(new URL(path, site).href)
  await page.locator('canvas').first().waitFor()
  if (path === '/drop-caps') await page.waitForFunction(() => document.activeElement?.matches('article'))
  return { browser, page, errors }
}
const looks = page => page.locator('.initial-art').evaluateAll(els => els.map(el => ({ ...JSON.parse(el.dataset.field), pattern: el.dataset.pattern, pace: el.dataset.pace, fall: el.dataset.fall })))
const text = (page, box = 'article') => page.locator(box).evaluate(el => [...el.children].map(p => p.textContent).join('\n'))
const shows = (page, name, n = 0) => page.waitForFunction(([name, n]) => document.querySelectorAll('.initial-art')[n]?.dataset.pattern === name, [name, n])
const word = (page, name) => page.locator('article').getByRole('button', { name, exact: true })
const settle = page => page.waitForTimeout(400)   // longer than the pause that finishes a word

test('typing grows first letters, and a word plays once it is finished', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.type('H')
  assert.equal(await page.locator('.initial-ink').textContent(), 'H')
  await shows(page, 'Quiet')
  await page.keyboard.type('ere is a star')
  await shows(page, 'Night')
  // part of a longer word is not a match, and the letter goes back
  await page.keyboard.type('scape')
  await shows(page, 'Quiet')
  await page.keyboard.type(' with pink paintings.')
  await shows(page, 'Brush')
  assert.equal((await looks(page))[0].color, '#ff78ac')

  // a new paragraph gets its own letter and leaves the first one alone
  const canvas = await page.locator('article canvas').elementHandle()
  await page.keyboard.press('Enter')
  await page.keyboard.type('A big star')
  await shows(page, 'Night', 1)
  assert.equal(await text(page), 'Here is a starscape with pink paintings.\nA big star')
  assert.ok(await canvas.evaluate(el => el.isConnected))

  // editing keys, in the middle and across paragraphs
  await page.keyboard.press(process.platform === 'darwin' ? 'Meta+ArrowLeft' : 'Home')
  await page.keyboard.type('x')
  assert.match(await text(page), /\nA ?x ?big star$/)
  await page.keyboard.press('Backspace')
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('Delete')
  assert.equal(await text(page), 'Here is a starscape with pink paintings.A big star')
  await page.keyboard.press('ControlOrMeta+z')
  assert.equal(await text(page), 'Here is a starscape with pink paintings.\nA big star')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Zoë')
  assert.equal(await text(page), 'Zoë')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
  assert.equal(await text(page), '')
  await page.keyboard.type('Again')
  assert.equal(await text(page), 'Again')
  assert.deepEqual(errors, [])
})

test('clicking a word that is on does it again, and never switches it off', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.type('Some leaves and music, pink.')
  await shows(page, 'Music')
  const fresh = () => page.locator('.canvas-initial canvas').evaluate(el => { const seen = el.seen; el.seen = true; return !seen })
  await fresh()
  await word(page, 'music').click()
  await shows(page, 'Music')
  assert.ok(await fresh(), 'it starts over')
  assert.equal(await word(page, 'music').getAttribute('aria-pressed'), 'true')
  await word(page, 'leaves').click()
  await shows(page, 'Threads')
  await word(page, 'leaves').click()
  await shows(page, 'Threads')
  await word(page, 'pink').click()
  assert.equal((await looks(page))[0].color, '#ff78ac')
  await page.keyboard.type(' Now dark')
  const theme = () => page.locator('main').getAttribute('data-theme')
  await settle(page)
  assert.equal(await theme(), 'dark')
  await word(page, 'dark').click()
  assert.equal(await theme(), 'dark')
  for (const [name, mode] of [['shadow', 'dark'], ['glow', 'light'], ['dim', 'light'], ['brightness', 'light'], ['asleep', 'dark'], ['awake', 'light'], ['midnight', 'dark'], ['wake up', 'light']]) {
    const before = (await looks(page))[0]
    await page.keyboard.type(' ' + name)
    await settle(page)
    assert.equal(await theme(), mode, name)
    if (name === 'shadow') assert.equal((await looks(page))[0].motion, 'moon')
    else if (name !== 'midnight') assert.deepEqual([(await looks(page))[0].pattern, (await looks(page))[0].color], [before.pattern, before.color], name)
  }
  assert.deepEqual(errors, [])
})

test('a new color keeps what is falling', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.type('Rain')
  await settle(page)
  await page.locator('.canvas-initial canvas').evaluate(el => { el.first = true })
  const same = () => page.locator('.canvas-initial canvas').evaluate(el => !!el.first)
  await page.keyboard.type(' in pink')
  await settle(page)
  assert.equal((await looks(page))[0].color, '#ff78ac')
  assert.ok(await same())
  await page.keyboard.type(' snow')
  await settle(page)
  await shows(page, 'Snow')
  assert.ok(!await same())
  assert.deepEqual(errors, [])
})

test('size and speed words add up', async t => {
  const { page, errors } = await open(t)
  const height = async () => (await page.locator('.canvas-initial').boundingBox()).height
  await page.keyboard.type('Tiles')
  await settle(page)
  const plain = await height()
  await page.keyboard.type(' bigger taller')
  await settle(page)
  const tall = await height()
  assert.ok(tall > plain * 1.4)
  await page.keyboard.type(' minimize, faster quicker')
  await settle(page)
  assert.ok(await height() < tall)
  const [look] = await looks(page)
  assert.equal(look.pattern, 'Tiles')
  assert.ok(Math.abs(look.pace - 1.8 ** 2) < 0.01)
  // each click is one more, and one is gone with its word
  const was = await height()
  await word(page, 'taller').click()
  await word(page, 'taller').click()
  assert.ok(await height() > was * 1.3)
  await word(page, 'quicker').click()
  assert.ok(Math.abs((await looks(page))[0].pace - 1.8 ** 3) < 0.01)
  await page.keyboard.type(' pause')
  await page.waitForTimeout(2200)
  const picture = () => page.locator('article canvas').evaluate(el => el.toDataURL())
  const still = await picture()
  await page.waitForTimeout(300)
  assert.equal(await picture(), still)
  await page.keyboard.type(' go')
  await page.waitForTimeout(700)
  assert.notEqual(await picture(), still)
  assert.deepEqual(errors, [])
})

test('a number of times makes size and speed jump', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.type('Tiles 100x bigger')
  await settle(page)
  let [look] = await looks(page)
  assert.equal(look.pattern, 'Tiles')
  assert.equal(look.zoom, 100)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Tiles')
  for (const [written, pace] of [['20 times faster', 20], ['slow down 4x', 5], ['2x louder', 10], ['stubborn', 0], ['5x faster', 5]]) {
    await page.keyboard.type(' ' + written)
    await settle(page)
    assert.equal(await word(page, written).getAttribute('aria-pressed'), 'true')
    ;[look] = await looks(page)
    assert.equal(look.zoom, undefined)
    assert.equal(Number(look.pace), pace)
  }
  await page.keyboard.type(' 2.5x')
  await settle(page)
  ;[look] = await looks(page)
  assert.equal(look.zoom, 2.5)
  // finishing the phrase counts it once
  await page.keyboard.type(' bigger')
  await settle(page)
  ;[look] = await looks(page)
  assert.equal(look.zoom, 2.5)
  await word(page, '2.5x bigger').click()
  assert.equal((await looks(page))[0].zoom, 6.25)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Tiles enlarge by 1,000x')
  await settle(page)
  ;[look] = await looks(page)
  assert.equal(look.zoom, 1000)
  const box = await page.locator('.canvas-initial').boundingBox(), paper = await page.locator('article').boundingBox()
  assert.ok(box.width < paper.width * 0.7)
  assert.deepEqual(errors, [])
})

test('reset switches everything off, every time it is clicked', async t => {
  const { page, errors } = await open(t)
  const size = async () => (await page.locator('.canvas-initial').boundingBox()).height
  const theme = () => page.locator('main').getAttribute('data-theme')
  await page.keyboard.type('Some snow')
  await settle(page)
  const plain = await size()
  await page.keyboard.type(', pink bigger bigger dark')
  await settle(page)
  assert.ok(await size() > plain)
  assert.equal(await theme(), 'dark')
  await page.keyboard.type(' reset')
  await shows(page, 'Quiet')
  assert.equal(await size(), plain)
  assert.equal(await theme(), 'light')
  // a word can be switched on again by itself
  await word(page, 'snow').click()
  await shows(page, 'Snow')
  assert.equal(await size(), plain)
  await word(page, 'dark').click()
  assert.equal(await theme(), 'dark')
  for (let i = 0; i < 2; i++) {
    await word(page, 'reset').click()
    await shows(page, 'Quiet')
    assert.equal(await size(), plain)
  }
  assert.equal(await theme(), 'light')
  assert.deepEqual(errors, [])
})

test('meals and dandruff leave the canvas alone', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.type('Bacon, lasagna, burrito, onions, kimchi, soup and dandruff')
  await settle(page)
  assert.equal(await page.locator('article').getByRole('button').count(), 0)
  assert.equal((await looks(page))[0].pattern, 'Quiet')
  assert.deepEqual(errors, [])
})

test('words, numbers, punctuation and colors all mean something', async t => {
  const { page, errors } = await open(t)
  const cases = [
    ['I cried', 'cried', { pattern: 'Rain', chars: '▓▒░' }],
    ['Day', 'Day', { pattern: 'Day', motion: 'day', color: '#ce5624' }],
    ['An autumn', 'autumn', { pattern: 'Growth', color: '#d9702b', exact: true }],
    ['Oh, istanbul', null, {}],
    ['Cold ice', 'ice', { pattern: 'Snow' }],
    ['It cost $1,984', '$1,984', { repeat: '$1,984', color: '#3fae49' }],
    ['Who knows?!', '?!', { repeat: '?!' }],
    ['All ones and zeros', 'ones and zeros', { pattern: 'Code', chars: '01' }],
    ['Ones and zeros falling', 'falling', { pattern: 'Code', chars: '01', fall: 'true' }],
    ['Falling pink stars', 'Falling', { pattern: 'Night', fall: 'true' }],
    ['Binary falls. The waves', 'waves', { pattern: 'Waves', fall: undefined }],
    ['She falls in love', 'falls in love', { pattern: 'Love', fall: undefined }],
    ['I do, my software goes hard', 'goes hard', { pattern: 'Pulse', chars: '01', hard: true }],
    ['Go hard', 'Go hard', { pattern: 'Pulse', motion: 'pulse' }],
    ['Party', 'Party', { pattern: 'Pulse', hard: true, pace: '8' }],
    ['It was lit', 'lit', { pattern: 'Pulse', hard: true, pace: '8' }],
    ['Sun rave', 'rave', { pattern: 'Rays', hard: true, pace: '8' }],
    ['Waves at the party', 'party', { pattern: 'Waves', hard: true, pace: '8' }],
    ['Smiling at the club', 'club', { pattern: 'Club', hard: undefined }],
    ['Basement', 'Basement', { pattern: 'Pulse', spectrum: 'red', hard: true, pace: '8' }],
    ['Sun at BASEMENT NYC', 'BASEMENT NYC', { pattern: 'Rays', spectrum: 'red', color: '#ff141c', hard: true }],
    ['Techno', 'Techno', { pattern: 'Pulse', spectrum: 'red', hard: true, pace: '8' }],
    ['BERGHAIN', 'BERGHAIN', { pattern: 'Pulse', spectrum: 'red', hard: true, pace: '8' }],
    ['Sun Berlin', 'Berlin', { pattern: 'Rays', spectrum: 'red', color: '#ff141c', hard: true }],
    ['Waves techno', 'techno', { pattern: 'Waves', spectrum: 'red', color: '#ff141c', hard: true, pace: '8' }],
    ['Techno club', 'Techno club', { pattern: 'Club', hard: undefined }],
    ['Blue waves basement calm down', 'calm down', { pattern: 'Waves', color: '#697cff', hard: undefined, spectrum: undefined, pace: '1' }],
    ['Sun party pause', 'pause', { pattern: 'Rays', pace: '0', hard: undefined }],
    ['Sun basement action', 'action', { pattern: 'Rays', pace: '1', hard: undefined, spectrum: undefined }],
    ['Sun stop start', 'start', { pattern: 'Rays', pace: '1', hard: undefined }],
    ['Turbo waves', 'Turbo', { pattern: 'Waves', pace: '1.8', hard: undefined }],
    ['The sun goes hard', 'sun', { pattern: 'Rays', motion: 'rays', hard: true, pace: '8' }],
    ['The sun goes hard then calms down', 'calms down', { pattern: 'Rays', hard: undefined, pace: '1' }],
    ['Slow waves go hard then calm down', 'calm down', { pattern: 'Waves', hard: undefined, pace: String(1 / 1.8) }],
    ['Waves go hard', 'go hard', { pattern: 'Waves', hard: true, pace: '8' }],
    ['Mixed colors blue', 'Mixed colors', { pattern: 'Tiles', color: '#697cff', spectrum: 'mixed' }],
    ['Blue software goes hard in mixed colours', 'Blue', { pattern: 'Pulse', color: '#697cff', spectrum: 'mixed' }],
    ['Software', 'Software', { pattern: 'Code' }],
    ['Knock knock', 'Knock knock', { pattern: 'Code', repeat: 'who’s there' }],
    ...Object.entries({ robot: 'beep boop', ghost: 'boo', cats: 'meow', puppy: 'woof', snore: 'zzz', clock: 'tick tock', hungry: 'nom', oops: 'uh oh', wow: 'wowowowow' }).map(([word, says]) =>
      ['My ' + word, word, { pattern: 'Code', repeat: says }]),
    ['My computer', 'computer', { pattern: 'Code', color: '#6FD7E8', chars: '01' }],
    ['Is it ai or not', 'ai', { pattern: 'Code', chars: '01' }],
    ['All this thunder', 'thunder', { pattern: 'Storm' }],
    ['Some byzantine', 'byzantine', { color: '#bd33a4', exact: true }],
    ['Deep maroon now', 'Deep maroon', { exact: true }],
    ['Gay', 'Gay', { pattern: 'Tiles', spectrum: true }],
    ['Queer', 'Queer', { pattern: 'Tiles', spectrum: true }],
    ['Homoerotic', 'Homoerotic', { pattern: 'Tiles', spectrum: true }],
    ['LGBT', 'LGBT', { pattern: 'Tiles', spectrum: true }],
    ['Gay puddle', 'Gay', { pattern: 'Puddle', spectrum: true }],
    ['Fuchsia', 'Fuchsia', { color: '#ff00ff', exact: true }],
    ['Fuschia', 'Fuschia', { color: '#ff00ff' }],
    ['Fucsia', 'Fucsia', { color: '#ff00ff' }],
    ['Fuchsia pink', 'Fuchsia pink', { color: '#ff55c8' }],
    ['Blue violet', 'Blue violet', { color: '#8a2be2' }],
    ['Lemon chiffon', 'Lemon chiffon', { color: '#fffacd' }],
    ['Sea foam green', 'Sea foam green', { color: '#8fe3bd' }],
    ['Quite chartreuse', 'chartreuse', { color: '#7fff00' }],
    ['So bitter', 'bitter', { color: '#8f5f42' }],
    ['Two blackberries', 'blackberries', { color: '#43275f' }],
    ['Her lips', 'lips', { color: '#d3182f' }],
    ['Blood orange now', 'Blood orange', { color: '#ee4423' }],
    ['Some honey', 'honey', { pattern: 'Juicy' }],
    ['Light purple', 'Light purple', { exact: true }],
    ['Some words here', 'words', { pattern: 'Letters', chars: 'abcdefghijklmnopqrstuvwxyz' }],
    ['Text me', 'me', { pattern: 'Originality' }],
    ['Text', 'Text', { pattern: 'Texts', color: '#4a8df8' }],
    ['Two messages', 'messages', { pattern: 'Texts' }],
    ['The group chat', 'group chat', { pattern: 'Texts' }],
    ['Then brb', 'brb', { pattern: 'Texts' }],
    ['A writer', 'writer', { pattern: 'Writer', motion: 'writer' }],
    ['Two writers', 'writers', { pattern: 'Writer', motion: 'writer' }],
    ['Still typing', 'typing', { pattern: 'Typing', color: '#6fae9c' }],
    ['I type', 'type', { pattern: 'Typing', motion: 'typing', render: 'cipher', color: '#6fae9c' }],
    ['Tiny pixels', 'pixels', { pattern: 'Mosaic', color: '#697cff' }],
    ['An 8-bit game', '8-bit', { pattern: 'Mosaic' }],
    ['Then scroll', 'scroll', { pattern: 'Feed', color: '#9a7bf2' }],
    ['My feed', 'feed', { pattern: 'Feed' }],
    ['Doom scrolled reels', 'Doom scrolled', { pattern: 'Doomscroll', motion: 'doomscroll' }],
    ['It is broken', 'broken', { pattern: 'Broken', color: '#8CAFC6' }],
    ['My broken screen', 'broken screen', { pattern: 'Broken' }],
    ['A cracked mirror', 'cracked mirror', { pattern: 'Broken' }],
    ['So overstimulating', 'overstimulating', { pattern: 'Overload', spectrum: true }],
    ['insanity', 'insanity', { pattern: 'Insanity', motion: 'insanity', spectrum: true }],
    ['sanity', 'sanity', { pattern: 'Sanity', motion: 'sanity', spectrum: true }],
    ['Pure sensory overload', 'sensory overload', { pattern: 'Overload' }],
    ['My screen', 'screen', { pattern: 'Code' }],
    ['A voice message', 'voice message', { pattern: 'Voice' }],
    ['She said: maybe', ':', { repeat: ':' }],
    ['One (two', '(', { repeat: '(' }],
    ['One — two', '—', { repeat: '—' }],
    ['Try #f80 here', '#f80', { color: '#ff8800' }],
    ['A dark red door', 'dark red', { color: '#8b0000' }],
    ['It rains, right?', 'rains', { pattern: 'Rain' }],
    ['Very funny', 'funny', { pattern: 'Code', repeat: 'ha' }],
    ['Humorous', 'Humorous', { repeat: 'ha' }],
    ['Wut dee', 'Wut dee', { pattern: 'Code', repeat: 'wut dee', color: '#f26eae' }],
    ['Hahaha', 'Hahaha', { repeat: 'ha' }],
    ['jk.', 'jk', { pattern: 'Code', repeat: 'ha' }],
    ['Oh hello, you', 'hello', { pattern: 'Code', repeat: 'hi' }],
    ['A mirror', 'mirror', { pattern: 'Mirror' }],
    ['A reflection', 'reflection', { motion: 'mirror' }],
    ['My cursor', 'cursor', { pattern: 'Mirror', motion: 'mirror' }],
    ['A woman', 'woman', { pattern: 'Sheen', color: '#df396f' }],
    ['Women', 'Women', { pattern: 'Sheen', color: '#df396f' }],
    ['Girly', 'Girly', { pattern: 'Code', repeat: '<3', color: '#ed3030' }],
    ['Man and men', null, {}],
    ['The matrix', 'matrix', { pattern: 'Matrix', motion: 'matrix', render: 'tiles' }],
    ['Two matrices', 'matrices', { pattern: 'Matrix' }],
    ['A lava lamp', 'lava lamp', { pattern: 'LavaLamp', motion: 'lavaLamp' }],
    ['Blue lava lamps', 'lava lamps', { pattern: 'LavaLamp', color: '#697cff' }],
    ['Hot lava', 'lava', { pattern: 'Sunset' }],
    ['So trippy', 'trippy', { pattern: 'Trippy', motion: 'trippy', spectrum: true }],
    ['I am tripping', 'tripping', { pattern: 'Trippy' }],
    ['We tripped', 'tripped', { pattern: 'Trippy' }],
    ['Hallucinations', 'Hallucinations', { pattern: 'Trippy' }],
    ['I feel dizzy', 'dizzy', { pattern: 'Dizzy', motion: 'dizzy', spectrum: 'lit' }],
    ['Vertigo', 'Vertigo', { pattern: 'Dizzy' }],
    ['A kaleidoscope', 'kaleidoscope', { pattern: 'Kaleidoscope', motion: 'kaleidoscope', color: '#ffe8b5' }],
    ['So high', 'high', { pattern: 'Drunk', motion: 'drunk' }],
    ['High tide', 'High tide', { pattern: 'Waves' }],
    ['A little tipsy', 'tipsy', { pattern: 'Drunk' }],
    ['So intoxicated', 'intoxicated', { pattern: 'Drunk' }],
    ['Pure intoxication', 'intoxication', { pattern: 'Drunk' }],
    ['Seeing double', 'Seeing double', { pattern: 'Drunk' }],
    ['Drunk', 'Drunk', { pattern: 'Drunk', motion: 'drunk' }],
    ['Platinum', 'Platinum', { pattern: 'Metal', color: '#d8d8d4' }],
    ['Silver', 'Silver', { pattern: 'Metal', color: '#c0c0c0' }],
    ['Rose gold', 'Rose gold', { pattern: 'Metal', color: '#b76e79' }],
    ['A fire', 'fire', { pattern: 'Sunset', color: '#f2541d' }],
    ['So cute', 'cute', { pattern: 'Code', repeat: ':3' }],
    ['Loops', 'Loops', { pattern: 'Code', repeat: 'o' }],
    ['A wedding ring', 'ring', { pattern: 'Code', repeat: 'o' }],
    ['So fluffy', 'fluffy', { pattern: 'Fluffy', motion: 'fluffy', color: '#ffe3dc' }],
    ...['bug', 'bugs', 'computer bugs'].map(word => [word, word, { pattern: 'Bugs', motion: 'brush' }]),
    ['Fog', 'Fog', { pattern: 'Fog', motion: 'fog' }],
    ...['displace', 'displacement', 'float', 'floating'].map(word => [word, word, { pattern: 'Displace', motion: 'breathe' }]),
    ['idea', 'idea', { pattern: 'Idea', motion: 'idea', color: '#ffe8b5' }],
    ...['infinity', 'infinite', 'tunnel', 'frames', 'rectangles'].map(word => [word, word, { pattern: 'Infinity', motion: 'infinity', color: '#ffe8b5' }]),
    ['Lost', 'Lost', { pattern: 'Cipher' }],
    ['Geometric', 'Geometric', { pattern: 'Threads' }],
    ['Dopamine', 'Dopamine', { pattern: 'Dopamine', motion: 'dopamine', color: '#ff64ae' }],
    ...['dream', 'dreamed'].map(word =>
      ['I ' + word, word, { pattern: 'Dream', motion: 'dream', color: '#ffe8b5' }]),
    ...['love', 'heart', 'hearts', 'fall in love', 'flame', 'flames', 'flaming'].map(word =>
      ['Send ' + word, word, { pattern: 'Warmth', motion: 'warmth', color: '#ff0000' }]),
    ...['heartbeat', 'heartbeats', 'kiss', 'kisses', 'in love', 'falling in love'].map(word =>
      ['Send ' + word, word, { pattern: 'Love', motion: 'love' }]),
    ['Erotic', 'Erotic', { pattern: 'Sheen', color: '#981534' }],
    ...['❤', '❤️', '<3', 'babe', 'babes', 'crush', 'crushes'].map(word =>
      ['Send ' + word, word, { pattern: 'Code', repeat: '<3', color: '#ed3030' }]),
    ['A blue heart', 'heart', { pattern: 'Warmth', color: '#697cff' }],
    ['So shiny', 'shiny', { pattern: 'Sheen' }],
    ['They glisten', 'glisten', { pattern: 'Glisten', color: '#7FA8F5' }],
    ['A red heart with glitter', 'glitter', { pattern: 'Glisten', motion: 'glisten', color: '#F08AA8' }],
    ['Gold glitter', 'glitter', { pattern: 'Glisten', color: '#f8b445' }],
    ['Make it shimmer.', 'shimmer', { pattern: 'Glisten', color: '#F08AA8' }],
    ['It shimmers', 'shimmers', { pattern: 'Glisten', color: '#F08AA8' }],
    ['Gold', 'Gold', { pattern: 'Metal', color: '#f8b445' }],
    ['Gold shimmer', 'shimmer', { pattern: 'Glisten', color: '#f8b445' }],
    ['Shimmer in gold', 'gold', { pattern: 'Glisten', color: '#f8b445' }],
    ['Silver shimmer', 'shimmer', { pattern: 'Glisten', color: '#c0c0c0' }],
    ['Every sparkle', 'sparkle', { pattern: 'Glisten' }],
    ['You shine', 'shine', { pattern: 'Sheen' }],
    ['Oh god', 'god', { pattern: 'GodRays', motion: 'godRays', color: '#ffe4a6' }],
    ['Okay, so', 'Okay', { pattern: 'Code', repeat: 'ok' }],
    ['It is ok', 'ok', { pattern: 'Code', repeat: 'ok' }],
    ['It is all right', 'all right', { pattern: 'Sheen' }],
    ['So godly', 'godly', { pattern: 'Sheen' }],
    ['The sun', 'sun', { pattern: 'Rays', color: '#f5b83d' }],
    ['Its rays', 'rays', { pattern: 'Rays', color: '#f5b83d' }],
    ['Your smile', 'smile', { pattern: 'Rays', color: '#f5b83d' }],
    ['How heavenly', 'heavenly', { pattern: 'Rays', color: '#9a9fff' }],
    ['An ethereal moment', 'ethereal', { pattern: 'Stardust' }],
    ['Give it time', 'time', { pattern: 'Time', motion: 'passing' }],
    ['time passing', 'time passing', { pattern: 'Time', motion: 'passing' }],
    ['lightweight!', 'lightweight', { pattern: 'Feather', motion: 'feather' }],
    ['A feather', 'feather', { pattern: 'Feather' }],
    ['Gathering dust', 'dust', { pattern: 'Feather', motion: 'feather' }],
    ['Fairy dust', 'Fairy dust', { pattern: 'Stardust' }],
    ['Light as a feather', 'Light as a feather', { pattern: 'Feather' }],
    ['A disco ball', 'disco ball', { pattern: 'Disco', motion: 'disco' }],
    ['disc', 'disc', { pattern: 'Disco' }],
    ['disco', 'disco', { pattern: 'Disco' }],
    ['disco balls', 'disco balls', { pattern: 'Disco' }],
    ['prisms', 'prisms', { pattern: 'Disco' }],
    ['refraction', 'refraction', { pattern: 'Disco' }],
    ['shards', 'shards', { pattern: 'Disco' }],
    ['shards of light', 'shards of light', { pattern: 'Disco' }],
    ['refracted light', 'refracted light', { pattern: 'Disco' }],
    ['disco dancing', 'disco', { pattern: 'Disco' }],
    ['An ethereal air', 'air', { pattern: 'Air', motion: 'air' }],
    ['Step into the fresh air', 'fresh air', { pattern: 'Air', motion: 'air' }],
    ['Hot air', 'Hot air', { pattern: 'Updraft', motion: 'updraft' }],
    ['A spark', 'spark', { pattern: 'Updraft', motion: 'updraft' }],
    ['Sparks', 'Sparks', { pattern: 'Updraft', motion: 'updraft' }],
    ['A sound', 'sound', { pattern: 'Sound', motion: 'sound' }],
    ['A melody', 'melody', { pattern: 'Music', motion: 'music' }],
    ['A jazz piano', 'piano', { pattern: 'Music' }],
    ['Some jazz', 'jazz', { pattern: 'Music' }],
    ['They talk', 'talk', { pattern: 'Letters' }],
    ['A quiet hum', 'hum', { pattern: 'Voice' }],
    ['Paint fortissimo', 'fortissimo', { pattern: 'Brush', pace: '1.8' }],
    ['Music pianissimo', 'pianissimo', { pattern: 'Music', pace: String(1 / 1.8) }],
    ['A song', 'song', { pattern: 'Voice' }],
    ['The chorus', 'chorus', { pattern: 'Voice', motion: 'voice' }],
    ['We draw', 'draw', { pattern: 'Brush', motion: 'brush' }],
    ['A dance party', 'dance party', { pattern: 'Confetti' }],
    ['Wind chimes', 'Wind chimes', { pattern: 'Music' }],
    ['A voice note', 'voice note', { pattern: 'Voice' }],
    ['Two eighth notes', 'eighth notes', { pattern: 'Code', repeat: '♪♫' }],
    ['Sing along', 'Sing along', { pattern: 'Voice' }],
    ['An echo chamber', 'echo chamber', { pattern: 'Sound' }],
    ['Ocean waves', 'Ocean waves', { pattern: 'Waves', color: '#2fa3c7' }],
    ['A deep breath', 'deep breath', { pattern: 'Breath' }],
    ['Conversation', 'Conversation', { pattern: 'Letters' }],
    ['Paint allegretto', 'allegretto', { pattern: 'Brush', pace: '1.8' }],
    ['Music andante', 'andante', { pattern: 'Music', pace: String(1 / 1.8) }],
    ['A buzz', 'buzz', { pattern: 'Cipher' }],
    ['The notes', 'notes', { pattern: 'Code', repeat: '♪♫' }],
    ['A ♪', '♪', { pattern: 'Code', repeat: '♪' }],
    ['An echo', 'echo', { pattern: 'Sound' }],
    ['The beach', 'beach', { pattern: 'Beach', motion: 'beach', color: '#47bccc' }],
    ['Red beaches', 'beaches', { pattern: 'Beach', motion: 'beach', color: '#ff0000' }],
    ['The ocean', 'ocean', { pattern: 'Beach', color: '#47bccc' }],
    ['Your voice', 'voice', { pattern: 'Voice', motion: 'voice' }],
    ['Make waves', 'waves', { pattern: 'Waves', motion: 'waves' }],
    ['Sound waves', 'Sound waves', { pattern: 'Waves' }],
    ['Take a breath', 'breath', { pattern: 'Breath', motion: 'breath' }],
    ['Breathe', 'Breathe', { pattern: 'Breath' }],
    ['Dew', 'Dew', { pattern: 'Puddle' }],
    ['Dewy', 'Dewy', { pattern: 'Dewy', motion: 'dewy' }],
    ['So juicy', 'juicy', { pattern: 'Juicy', motion: 'juicy' }],
    ['Honey', 'Honey', { pattern: 'Juicy', motion: 'juicy' }],
    ['Honey rain', 'Honey', { pattern: 'Rain', color: '#eca61f' }],
    ['The viscosity of syrup', 'viscosity', { pattern: 'Juicy', motion: 'juicy' }],
    ['Viscous', 'Viscous', { pattern: 'Juicy', motion: 'juicy' }],
    ['Making wishes', 'wishes', { pattern: 'Wishes', motion: 'wishes' }],
    ['A wish', 'wish', { pattern: 'Stardust' }],
    ['In space', 'space', { pattern: 'Space', motion: 'space' }],
    ['Outer space', 'Outer space', { pattern: 'Night' }],
    ['Space dust', 'dust', { pattern: 'Feather' }],
    ['Extremely imperfect', 'imperfect', { pattern: 'Broken', motion: 'broken' }],
    ['Too stupid', 'stupid', { pattern: 'Code', repeat: 'ha' }],
    ['Humanity and godliness', 'Humanity', { pattern: 'Human', motion: 'human' }],
    ['Godliness', null, {}],
    ['Being human', 'human', { pattern: 'Human', motion: 'human', spectrum: undefined }],
    ['Purple humans', 'humans', { pattern: 'Human', color: '#7a3fd0', spectrum: undefined }],
    ['One slice', 'slice', { pattern: 'Slices', shape: 'slices' }],
    ['Let it explode', 'explode', { pattern: 'Confetti' }],
    ['Have fun', 'fun', { pattern: 'Confetti' }],
    ['Rain, sparser', 'sparser', { pattern: 'Rain', apart: 1.35 }],
    ['Snow, tighter then 2x sparser', '2x sparser', { pattern: 'Snow', apart: 2 / 1.35 }],
    ['Do not be mean, season article', null, {}],
    ['What is his', null, {}],
  ]
  await page.keyboard.insertText(cases[0][0])
  for (const [line] of cases.slice(1)) {
    await page.keyboard.press('Enter')
    await page.keyboard.insertText(line)
  }
  await settle(page)
  const got = await looks(page)
  for (const [i, [, name, expected]] of cases.entries()) {
    const row = page.locator('article p').nth(i)
    if (!name) assert.equal(await row.locator('[data-picture]').count(), 0)
    else assert.equal(await row.getByRole('button', { name, exact: true }).getAttribute('aria-pressed'), 'true', name)
    for (const key in expected) assert.equal(got[i][key], expected[key], name + ' ' + key)
  }
  assert.equal(await page.locator('main').getAttribute('data-theme'), 'light')
  assert.deepEqual(errors, [])
})

for (const [path, box] of [['/word2visual', '.bio-page'], ['/drop-caps', 'article']]) test(`a red light is red on ${path}, and a green one is green`, async t => {
  const { page, errors } = await open(t, path, { viewport: { width: 700, height: 500 } })
  await page.locator(box).focus()
  await page.keyboard.press('ControlOrMeta+A')
  await page.keyboard.type('Stop. I cried at a red light, then a green light and')
  await settle(page)
  // colored words on a pale version of that color, like a word that is off
  const worn = (name, part) => page.locator(box).getByRole('button', { name, exact: true }).evaluate((el, part) => {
    const ink = document.createElement('canvas').getContext('2d')
    ink.fillStyle = getComputedStyle(el)[part]
    ink.fillRect(0, 0, 1, 1)
    return [...ink.getImageData(0, 0, 1, 1).data]
  }, part)
  const [red, green, gray] = [await worn('red light', 'color'), await worn('green light', 'color'), await worn('Stop', 'color')]
  assert.ok(red[0] > red[1] + 60 && red[0] > red[2] + 60, 'red ' + red)
  assert.ok(green[1] > green[0] + 40 && green[1] > green[2] + 30, 'green ' + green)
  assert.ok(Math.max(...gray.slice(0, 3)) - Math.min(...gray.slice(0, 3)) < 20, 'gray ' + gray)
  for (const name of ['red light', 'green light']) assert.ok(Math.min(...await worn(name, 'backgroundColor')) > 150, name + ' is pale')
  assert.deepEqual(errors, [])
})

test('the picture and the offline page are saved', async t => {
  const { browser, page, errors } = await open(t)
  await page.keyboard.type('Artists and rain.', { delay: 60 })
  await page.keyboard.press('Enter')
  await page.keyboard.type('A pink heart of leaves.', { delay: 60 })
  await settle(page)
  const save = async name => {
    const wait = page.waitForEvent('download', { timeout: 12000 })
    await page.getByRole('button', { name }).click()
    return readFile(await (await wait).path())
  }
  const chosen = await looks(page)
  assert.ok((await save('Picture')).length > 20_000)
  const html = await save('Web page')

  const offline = await browser.newPage({ offline: true })
  offline.on('pageerror', error => errors.push(error.message))
  await offline.setContent(html.toString())
  await offline.locator('article canvas').first().waitFor({ timeout: 5000 })
  assert.deepEqual(await looks(offline), chosen)
  assert.equal(await offline.locator('[contenteditable]').count(), 0)
  for (const [name, pattern] of [['rain', 'Rain'], ['Artists', 'Brush']]) {
    await word(offline, name).focus()
    await offline.keyboard.press('Enter')
    assert.equal((await looks(offline))[0].pattern, pattern)
  }
  assert.deepEqual(errors, [])
})

test('humanity continues across an immediate line break and a plain ending', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('humanity')
  await page.keyboard.press('Enter')
  await settle(page)
  const lit = () => box.locator('[aria-pressed=true]').allTextContents()
  assert.deepEqual(await lit(), ['humanity'])
  await page.keyboard.type('and godliness')
  await settle(page)
  assert.deepEqual(await lit(), ['humanity'])
  assert.deepEqual(await box.locator('[data-picture]').allTextContents(), ['humanity'])
  await page.keyboard.type(' rain ')
  await settle(page)
  assert.deepEqual(await lit(), ['rain'])
  assert.deepEqual(errors, [])
})

test('clear empties the page, and undo brings it all back', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 700, height: 500 } })
  const box = page.locator('.bio-page'), lit = () => box.locator('[aria-pressed=true]').allTextContents()
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Snow in pink on a clear night. ', { delay: 30 })
  await settle(page)
  // by itself it could be the sky, so it waits for a click
  const before = [await text(page, '.bio-page'), await lit()]
  assert.deepEqual(before, ['Snow in pink on a clear night. ', ['pink', 'night']])
  await box.getByRole('button', { name: 'clear' }).click()
  assert.equal(await text(page, '.bio-page'), '')
  assert.equal(await page.getByRole('button', { name: 'Copy link' }).count(), 0)
  assert.equal(await page.getByRole('button', { name: 'undo' }).count(), 0)
  // the keyboard takes it back, also after a click on the canvas
  await page.mouse.click(10, 250)
  await page.keyboard.press('ControlOrMeta+z')
  assert.deepEqual([await text(page, '.bio-page'), await lit()], before)
  // the whole phrase does it as soon as it is written
  await page.keyboard.type('Clear the page.', { delay: 30 })
  await page.waitForFunction(() => !document.querySelector('.bio-page').textContent)
  await page.keyboard.press('ControlOrMeta+z')
  assert.match(await text(page, '.bio-page'), /^Snow in pink on a clear night\. Clear the page/)

  await page.goto(new URL('/drop-caps', site).href)
  await page.locator('article').focus()
  await page.keyboard.type('Rain, clear', { delay: 30 })
  await settle(page)
  await word(page, 'clear').click()
  assert.equal(await text(page), '')
  await page.keyboard.press('ControlOrMeta+z')
  assert.equal(await text(page), 'Rain, clear')
  await shows(page, 'Rain')
  assert.deepEqual(errors, [])
})

test('a letter is printed in the middle of its canvas', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.insertText('r')
  for (const line of ['y', 'R', 'q', 'O']) { await page.keyboard.press('Enter'); await page.keyboard.insertText(line) }
  await settle(page)
  const off = await page.locator('.canvas-initial').evaluateAll(all => all.map(el => {
    // where the ink is, drawn the way the page draws it
    const ink = el.querySelector('.initial-ink'), box = el.getBoundingClientRect(), range = document.createRange()
    range.selectNodeContents(ink)
    const at = range.getBoundingClientRect(), c = document.createElement('canvas').getContext('2d'), style = getComputedStyle(ink)
    c.font = `${style.fontWeight} ${style.fontSize} ${style.fontFamily}`
    const m = c.measureText(ink.textContent), base = at.top + (at.height + m.fontBoundingBoxAscent - m.fontBoundingBoxDescent) / 2
    return [at.left + (m.actualBoundingBoxRight - m.actualBoundingBoxLeft) / 2 - box.left - box.width / 2, base + (m.actualBoundingBoxDescent - m.actualBoundingBoxAscent) / 2 - box.top - box.height / 2].map(Math.abs)
  }))
  for (const at of off.flat()) assert.ok(at < 1.5, JSON.stringify(off))
  assert.deepEqual(errors, [])
})

test('paper is saved as a picture, with the canvas around it', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 700, height: 500 } })
  assert.equal(await page.getByRole('button', { name: 'Picture' }).count(), 0)
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Snow all over town!', { delay: 40 })
  await settle(page)
  // the end of a sentence doesn't replace its picture
  assert.deepEqual(await page.locator('.bio-page [aria-pressed=true]').allTextContents(), ['Snow'])
  for (const [name, least] of [['Picture', 100_000]]) {
    const wait = page.waitForEvent('download', { timeout: 12000 })
    await page.getByRole('button', { name }).click()
    const file = await wait
    assert.match(file.suggestedFilename(), /^word2visual\.png$/)
    assert.ok((await readFile(await file.path())).length > least, name)
  }
  assert.equal(await page.locator('[data-controls] [role=alert]').count(), 0)
  assert.deepEqual(errors, [])
})

test('a word typed wrong and fixed still switches on', async t => {
  const { page, errors } = await open(t, '/word2visual')
  await page.locator('.bio-page').focus()
  await page.keyboard.type('just as overstimulatingh', { delay: 40 })
  const lit = name => page.locator('.bio-page').getByRole('button', { name, pressed: true }).waitFor()
  await page.keyboard.press('Backspace')
  await lit('overstimulating')
  // also when it took a moment to notice
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('some rainhj', { delay: 40 })
  await settle(page)
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await lit('rain')
  assert.deepEqual(errors, [])
})

test('a link types itself out, and ends up just as it was sent', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 700, height: 500 } })
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'])
  const copied = async () => {
    await page.getByRole('button', { name: 'Copy link' }).click()
    await page.getByRole('button', { name: 'Copied' }).waitFor()
    return page.evaluate(() => navigator.clipboard.readText())
  }
  const read = async link => {
    const other = await page.context().newPage()
    other.on('pageerror', error => errors.push(error.message))
    await other.goto(link)
    // it starts empty and is typed out, and a click shows the rest
    const box = other.locator('[data-story]')
    await other.waitForFunction(() => /^Con/.test(document.querySelector('[data-story]')?.textContent))
    assert.ok((await box.innerText()).length < 38)
    await box.click()
    await other.getByRole('button', { name: 'replay' }).waitFor()
    await other.locator('canvas').first().waitFor()
    await settle(other)
    assert.equal(await other.locator('[contenteditable=true]').count(), 0)
    return other
  }
  const lit = view => view.locator('.bio-page [aria-pressed=true]').allTextContents()
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Congrats, Ayşe! “Snow” in pink, faster.', { delay: 30 })
  await settle(page)
  // what was clicked twice more arrives that way
  const pace = view => view.locator('canvas').first().getAttribute('data-pace').then(Number)
  for (let i = 0; i < 2; i++) await page.locator('.bio-page').getByRole('button', { name: 'faster' }).click()
  assert.ok(Math.abs(await pace(page) - 1.8 ** 3) < 0.01)
  const sent = await lit(page), paper = await read(await copied())
  assert.ok(sent.includes('pink') && sent.includes('faster'))
  assert.equal(await pace(paper), await pace(page))
  assert.equal(await text(paper, '.bio-page'), 'Congrats, Ayşe! “Snow” in pink, faster.')
  assert.deepEqual(await lit(paper), sent)
  await paper.locator('.bio-page').getByRole('button', { name: 'Congrats' }).click()
  assert.ok((await lit(paper)).includes('Congrats'))
  await paper.getByRole('link', { name: 'write yours' }).click()
  await paper.locator('.bio-page[contenteditable=true]').waitFor()

  // again, and this time to the end
  await paper.goBack()
  await paper.getByRole('button', { name: 'Skip' }).waitFor()
  await paper.getByRole('button', { name: 'replay' }).waitFor()
  assert.deepEqual([await text(paper, '.bio-page'), await lit(paper)], ['Congrats, Ayşe! “Snow” in pink, faster.', sent])

  await page.goto(new URL('/drop-caps', site).href)
  await page.locator('article').focus()
  await page.keyboard.type('Congrats, Ayşe! “Snow” in pink, faster.', { delay: 30 })
  await settle(page)
  await word(page, 'Congrats').click()
  await settle(page)
  const before = await looks(page), caps = await read(await copied())
  assert.equal(before[0].pattern, 'Confetti')
  assert.deepEqual(await looks(caps), before)

  await caps.goto(new URL('/word2visual#poem=nonsense', site).href)
  await caps.getByText('Part of this link is missing').waitFor()
  assert.deepEqual(errors, [])
})

test('a link with only the text plays every word in it', async t => {
  const packed = shared => '/word2visual#poem-dark=' + deflateRawSync(JSON.stringify(shared)).toString('base64url')
  const words = 'i asked my computer\nif it gets lonely!\n\ni’m just a robot.'
  const { page, errors } = await open(t, packed({ text: words }))
  const lit = name => page.waitForFunction(name => document.querySelector('.bio-page [aria-pressed=true]')?.textContent === name, name)
  for (const name of ['computer', 'lonely', 'robot']) await lit(name)
  await page.getByRole('button', { name: 'replay' }).waitFor()
  await lit('robot')
  assert.equal(await text(page, '.bio-page'), words)
  await page.getByRole('button', { name: 'replay' }).click()
  await lit('computer')

  // a link that says nothing was on is left that way
  await page.goto('about:blank')
  await page.goto(new URL(packed({ text: words, on: [] }), site).href)
  await page.getByRole('button', { name: 'replay' }).waitFor()
  assert.equal(await page.locator('.bio-page [aria-pressed=true]').count(), 0)
  assert.deepEqual(errors, [])
})

test('a shared stroke fits a smaller margin and yields to the reader until they leave', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1200, height: 700 } })
  await page.evaluate(() => { navigator.clipboard.writeText = async link => { window.sent = link } })
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Voice ')
  await settle(page)
  await page.mouse.move(45, 260)
  for (let i = 1; i <= 12; i++) {
    await page.mouse.move(45 + 14 * i, 260 + i * 18)
    await page.waitForTimeout(60)
  }
  await page.mouse.move(600, 370)
  await page.keyboard.type('then music ')
  await settle(page)
  await page.getByRole('button', { name: 'copy link' }).click()
  await page.waitForFunction(() => window.sent)
  const sent = await page.context().newPage()
  sent.on('pageerror', e => errors.push(e.message))
  await sent.setViewportSize({ width: 390, height: 740 })
  await sent.emulateMedia({ reducedMotion: 'reduce' })
  await sent.addInitScript(() => {
    window.moves = []
    document.addEventListener('field-pointer', e => {
      if (e.detail) window.moves.push({ ...e.detail, word: document.querySelector('.bio-page [aria-pressed=true]')?.textContent })
    }, true)
  })
  await sent.goto(await page.evaluate(() => window.sent))
  const replay = sent.getByRole('button', { name: 'replay' })
  await replay.waitFor()
  assert.equal(await sent.evaluate(() => window.moves.length), 0)
  await replay.click()
  await sent.waitForFunction(() => window.moves.length > 0)
  await sent.mouse.move(12, 320)
  const held = await sent.evaluate(() => window.moves.length)
  await sent.waitForTimeout(200)
  assert.equal(await sent.evaluate(() => window.moves.length), held)
  await sent.mouse.move(195, 350)
  await replay.waitFor()
  assert.equal(await sent.locator('.bio-page [aria-pressed=true]').last().innerText(), 'music')
  await sent.evaluate(() => { window.moves = [] })
  await replay.click()
  await replay.waitFor()
  const moves = await sent.evaluate(() => window.moves)
  assert.ok(moves.length >= 8)
  assert.ok(moves.every(m => m.x > 0 && m.x < 0.08 && m.word === 'Voice'), JSON.stringify(moves))
  assert.ok(moves.at(-1).y > moves[0].y + 0.2)
  assert.deepEqual(errors, [])
})

test('a poem that was sent can be played with the sound of its keys', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 700, height: 500 }, permissions: ['clipboard-read', 'clipboard-write'] })
  // counts the keys that are heard, and how loud they get
  await page.context().addInitScript(() => {
    window.heard = []
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (when, from, long) {
      const data = this.buffer.getChannelData(0), rate = this.buffer.sampleRate
      window.heard.push(Math.max(...data.slice(from * rate, (from + long) * rate).map(Math.abs)))
      return start.call(this, when, from, long)
    }
  })
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Pink rain, all night.', { delay: 30 })
  await settle(page)
  for (const path of ['/word2visual', '/drop-caps']) {
    await page.getByRole('button', { name: 'Copy link' }).click()
    await page.getByRole('button', { name: 'Copied' }).waitFor()
    const link = await page.evaluate(() => navigator.clipboard.readText()), sent = await page.context().newPage()
    sent.on('pageerror', error => errors.push(error.message))
    await sent.goto(link)
    const heard = () => sent.evaluate(() => window.heard)
    // nothing is heard until it is asked for, and then it carries on from where it is
    await sent.waitForFunction(() => document.querySelector('[data-shared] .bio-page, article')?.textContent.length > 3)
    assert.deepEqual(await heard(), [])
    const sound = on => sent.locator('footer').getByRole('button', { name: 'sound', pressed: on })
    await sound(false).click()
    await sound(true).waitFor()
    await sent.getByRole('button', { name: 'replay' }).waitFor()
    // from the start all of it is heard
    const some = (await heard()).length
    await sent.getByRole('button', { name: 'replay' }).click()
    await sent.waitForFunction(n => window.heard.length > n, some)
    await sent.getByRole('button', { name: 'replay' }).waitFor()
    const all = (await heard()).slice(some)
    assert.ok(all.length > 6 && all.length <= 21, `${path}: ${all.length} keys`)
    assert.ok(all.every(loud => loud > 0.1))
    // again with sound, until it is muted
    await sent.getByRole('button', { name: 'replay' }).click()
    await sent.waitForFunction(n => window.heard.length > n, some + all.length)
    await sound(true).click()
    const muted = (await heard()).length
    await sent.getByRole('button', { name: 'replay' }).waitFor()
    assert.ok((await heard()).length <= muted + 1)
    // once it is over, asking for the sound plays it from the start
    await sound(false).click()
    await sent.waitForFunction(n => window.heard.length > n, muted + 1)
    await sent.close()
    if (path === '/drop-caps') break
    await page.goto(new URL('/drop-caps', site).href)
    await page.locator('article').focus()
    await page.keyboard.type('Pink rain, all night.', { delay: 30 })
    await settle(page)
  }
  assert.deepEqual(errors, [])
})

test('the keys can be heard while writing', async t => {
  for (const [path, box] of [['/word2visual', '.bio-page'], ['/drop-caps', 'article']]) {
    const { page, errors } = await open(t, path, { viewport: { width: 700, height: 500 } })
    await page.evaluate(() => {
      window.heard = 0
      const start = AudioBufferSourceNode.prototype.start
      AudioBufferSourceNode.prototype.start = function (...at) { window.heard++; return start.apply(this, at) }
    })
    const heard = () => page.evaluate(() => window.heard)
    await page.locator(box).focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Pink ', { delay: 30 })
    assert.equal(await heard(), 0)
    // the caret stays where it was
    const sound = on => page.locator('footer').getByRole('button', { name: 'sound', pressed: on })
    await sound(false).click()
    await sound(true).waitFor()
    // one press lets you hear what was switched on
    assert.equal(await heard(), 1)
    await page.keyboard.type('rain', { delay: 30 })
    await page.keyboard.press('Enter')
    await page.keyboard.press('Backspace')
    assert.equal(await heard(), 7)
    await page.keyboard.press('ArrowLeft')
    await page.keyboard.press('ControlOrMeta+a')
    assert.equal(await heard(), 7)
    assert.equal(await text(page, box), 'Pink rain')
    await sound(true).click()
    await page.keyboard.press('End')
    await page.keyboard.type('s', { delay: 30 })
    assert.equal(await heard(), 7)
    assert.deepEqual(errors, [])
  }
})

test('the page opens on a calm canvas, and each canvas has one color', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const lit = () => page.locator('.bio-page [aria-pressed=true]').allTextContents()
  assert.deepEqual(await lit(), [])
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Rain, foil and rain, foil and reset ', { delay: 30 })
  await settle(page)
  assert.deepEqual(await lit(), ['reset'])
  const colors = await page.locator('.bio-page [data-key^="rain"], .bio-page [data-key^="foil"]').evaluateAll(all => all.map(el => el.style.getPropertyValue('--word-color')))
  assert.equal(colors.length, 4)
  assert.equal(new Set(colors).size, 2)
  assert.deepEqual(errors, [])
})

test('the buttons stay on one line on a phone, and sound never moves', async t => {
  for (const width of [360, 375, 390]) {
    const { page, errors } = await open(t, '/word2visual', { viewport: { width, height: 780 }, permissions: ['clipboard-read', 'clipboard-write'] })
    const sound = page.locator('footer').getByRole('button', { name: 'sound' }), before = await sound.boundingBox()
    await page.locator('.bio-page').focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Snow ', { delay: 30 })
    await settle(page)
    const line = page => page.locator('footer').locator('a:visible, button:visible').evaluateAll(all => all.map(el => el.getBoundingClientRect()).map(box => [box.left, box.right, box.top]))
    const fits = boxes => boxes.forEach(([left, right, top], i) => assert.ok(top === boxes[0][2] && right <= width && left >= (boxes[i - 1]?.[1] ?? 0), JSON.stringify(boxes)))
    fits(await line(page))
    assert.equal((await line(page)).length, 3)
    await page.getByRole('button', { name: 'Copy link' }).click()
    await page.getByRole('button', { name: 'Copied' }).waitFor()
    fits(await line(page))
    // the paper is as tall as the writing, so only sideways
    assert.equal((await sound.boundingBox()).x, before.x)
    assert.deepEqual(errors, [])
    if (width > 360) continue
    const sent = await page.context().newPage()
    await sent.goto(await page.evaluate(() => navigator.clipboard.readText()))
    await sent.getByRole('button', { name: 'replay' }).waitFor()
    fits(await line(sent))
  }
})

test('on a phone the first tap opens the writing, which stays in the middle of what the keyboard leaves', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  // the canvas has the whole screen, also behind the keyboard
  const middle = async (top, height) => {
    const box = await page.locator('main > div:has(.bio-page)').boundingBox(), canvas = await page.locator('canvas').first().boundingBox()
    assert.ok(Math.abs(box.x + box.width / 2 - 195) < 1 && Math.abs(box.y + box.height / 2 - top - height / 2) < 1, JSON.stringify(box))
    assert.ok(canvas.y === 0 && canvas.height === 664, JSON.stringify(canvas))
  }
  await middle(0, 664)
  assert.equal(await page.getByRole('navigation').count(), 0)
  // the browser only opens the keyboard for a new focus
  await page.evaluate(() => { window.focused = 0; document.querySelector('.bio-page').addEventListener('focus', () => window.focused++) })
  await page.touchscreen.tap(195, 60)
  assert.equal(await page.evaluate(() => window.focused), 1)
  // a keyboard over the lower half, with the window moved up a little
  const keyboard = (height, offsetTop) => page.evaluate(([height, offsetTop]) => {
    for (const [name, value] of Object.entries({ height, offsetTop })) Object.defineProperty(visualViewport, name, { value, configurable: true })
    visualViewport.dispatchEvent(new Event('resize'))
  }, [height, offsetTop])
  await keyboard(330, 40)
  await page.waitForTimeout(100)
  await middle(40, 330)
  await page.keyboard.insertText('Another line of it. '.repeat(30))
  await page.keyboard.type('end')
  await settle(page)
  const caret = await page.locator('.block-caret').boundingBox(), foot = await page.locator('footer').boundingBox()
  assert.ok(caret.y > 40 && caret.y + caret.height <= foot.y + 0.5 && foot.y + foot.height <= 370.5, JSON.stringify([caret, foot]))
  // with something written, a tap on the canvas is only for the canvas
  await page.touchscreen.tap(10, 200)
  assert.equal(await page.evaluate(() => window.focused), 1)
  await page.getByRole('button', { name: 'clear', exact: true }).tap()
  await keyboard(664, 0)
  await page.waitForTimeout(400)
  await middle(0, 664)
  assert.deepEqual(errors, [])
})

test('the keys play like a video while they are on, so a silent iPhone lets them through', async t => {
  const { page, errors } = await open(t, '/word2visual')
  await page.evaluate(() => { Object.defineProperty(navigator, 'audioSession', { value: { type: 'auto' } }) })
  const type = () => page.evaluate(() => navigator.audioSession.type), sound = on => page.getByRole('button', { name: 'sound', pressed: on })
  await sound(false).click()
  await sound(true).waitFor()
  assert.equal(await type(), 'playback')
  await sound(true).click()
  await sound(false).waitFor()
  assert.equal(await type(), 'auto')
  assert.deepEqual(errors, [])
})

test('a tap on sound turns the keys on in Safari too', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true }, webkit)
  await page.evaluate(() => {
    window.heard = 0
    const start = AudioBufferSourceNode.prototype.start
    AudioBufferSourceNode.prototype.start = function (...at) { window.heard++; window.state = this.context.state; return start.apply(this, at) }
  })
  await page.touchscreen.tap(195, 60)
  await page.getByRole('button', { name: 'sound', pressed: false }).tap()
  await page.getByRole('button', { name: 'sound', pressed: true }).waitFor()
  await page.keyboard.type('snow', { delay: 40 })
  assert.deepEqual(await page.evaluate(() => [window.heard, window.state, document.querySelector('.bio-page').textContent]), [5, 'running', 'snow'])
  assert.deepEqual(errors, [])
})

test('a phone sends the link and the picture from its own menu', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true })
  await page.evaluate(() => {
    window.sent = []
    navigator.canShare = () => true
    navigator.share = async what => { sent.push(what.url ?? what.files[0].type); if (sent.length === 1) throw new DOMException('Closed', 'AbortError') }
  })
  await page.keyboard.type('snow ', { delay: 30 })
  await settle(page)
  // closing the menu is not a mistake
  await page.getByRole('button', { name: 'share' }).tap()
  await page.waitForFunction(() => sent.length === 1)
  await page.getByRole('button', { name: 'save' }).tap()
  await page.waitForFunction(() => sent.length === 2)
  const sent = await page.evaluate(() => window.sent)
  assert.match(sent[0], /word2visual#poem-light=/)
  assert.equal(sent[1], 'image/png')
  assert.equal(await page.locator('footer [role=alert]').count(), 0)
  // clear is on the same line as the rest
  const tops = await page.locator('.clear-page, footer button').evaluateAll(all => all.map(el => Math.round(el.getBoundingClientRect().top)))
  assert.equal(tops.length, 4)
  assert.equal(new Set(tops).size, 1, tops.join())
  assert.deepEqual(errors, [])
})

test('every word in the note does something', async t => {
  const { page, errors } = await open(t, '/word2visual')
  await page.getByRole('button', { name: 'About this page' }).click()
  const tips = await page.getByRole('dialog').locator('p').nth(1).innerText()
  const words = tips.replace('Try typing ', '').replace('Then add ', '').replace(/\.$/, '').split(/, | or |\. /)
  assert.equal(words.length, 14)
  await page.keyboard.press('Escape')
  await page.locator('.bio-page').focus()
  await page.keyboard.insertText(words.join('. ') + '. ')
  await settle(page)
  assert.deepEqual(await page.locator('.bio-page [data-key]').allTextContents(), words)
  assert.deepEqual(errors, [])
})

test('the question mark says what the page is, and leaves everything as it was', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 900, height: 560 }, permissions: ['clipboard-read', 'clipboard-write'] })
  const note = page.getByRole('dialog'), ask = page.getByRole('button', { name: 'About this page' })
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Snow over', { delay: 30 })
  await ask.click()
  assert.equal(await note.getByRole('link', { name: 'my website' }).getAttribute('href'), '/')
  // the way out is Escape, the cross or anywhere around it, and the writing goes on where it was
  await page.keyboard.press('Escape')
  await note.waitFor({ state: 'hidden' })
  await page.keyboard.type(' the town', { delay: 30 })
  await settle(page)
  assert.equal((await page.locator('.bio-page').innerText()).trim(), 'Snow over the town')
  await ask.click()
  await note.getByRole('button', { name: 'Close' }).click()
  await note.waitFor({ state: 'hidden' })
  await ask.click()
  await page.mouse.click(20, 20)
  await note.waitFor({ state: 'hidden' })
  // it doesn't end a playback either
  await page.locator('.bio-page').focus()
  await page.keyboard.insertText(', and everyone in it is asleep'.repeat(15))
  await settle(page)
  await page.getByRole('button', { name: 'Copy link' }).click()
  await page.getByRole('button', { name: 'Copied' }).waitFor()
  const sent = await page.context().newPage()
  await sent.goto(await page.evaluate(() => navigator.clipboard.readText()))
  await sent.getByRole('button', { name: 'skip' }).waitFor()
  await sent.getByRole('button', { name: 'About this page' }).click()
  await sent.keyboard.press('Escape')
  await sent.getByRole('dialog').waitFor({ state: 'hidden' })
  assert.equal(await sent.getByRole('button', { name: 'skip' }).count(), 1)
  assert.deepEqual(errors, [])
})

test('every word gets its turn in the playback, even when an earlier one was clicked last', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 640, height: 400 } })
  await page.evaluate(() => { navigator.clipboard.writeText = async link => { window.sent = link } })
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('$1 or congrats', { delay: 40 })
  await settle(page)
  await page.locator('.bio-page').getByRole('button', { name: '$1' }).click()
  await page.getByRole('button', { name: 'Copy link' }).click()
  await page.waitForFunction(() => window.sent)
  const other = await page.context().newPage(), on = name => other.waitForFunction(name => [...document.querySelectorAll('.bio-page [aria-pressed=true]')].map(el => el.textContent).join() === name, name)
  await other.goto(await page.evaluate(() => window.sent))
  await on('$1')
  await on('congrats')
  await other.getByRole('button', { name: 'replay' }).waitFor()
  await on('$1')
  assert.deepEqual(errors, [])
})

test('writing after a mark leaves the mark alone, and a color only changes the color', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1300, height: 900 } })
  const lit = () => page.locator('.bio-page [aria-pressed=true]').allTextContents()
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  // pasted, so the mark was already there
  await page.keyboard.insertText('What is it? hm')
  await settle(page)
  assert.deepEqual(await lit(), [])
  for (let i = 0; i < 3; i++) await page.keyboard.press('ArrowLeft')
  // the size of the pixels changes with the canvas
  const row = () => page.locator('canvas').first().getAttribute('data-row'), before = await row()
  await page.keyboard.type(' pink ', { delay: 40 })
  await settle(page)
  assert.deepEqual(await lit(), ['pink'])
  assert.equal(await row(), before)
  // Attached punctuation stays quiet even before the first scene.
  await page.keyboard.type('really? ', { delay: 40 })
  await settle(page)
  assert.deepEqual(await lit(), ['pink'])
  await page.keyboard.type('??? ', { delay: 40 })
  await settle(page)
  assert.deepEqual((await lit()).sort(), ['???', 'pink'])
  assert.deepEqual(errors, [])
})

test('a letter never lands in the wrong place, however fast it is typed', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 640, height: 400 } })
  const long = 'It was raining all of monday, so I stayed in and drank tea. Then the sun came out.'
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type(long)
  assert.equal(await text(page, '.bio-page'), long)
  assert.deepEqual(errors, [])
})

test('darkness turns off the lights', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 640, height: 400 } })
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('darkness ', { delay: 20 })
  await settle(page)
  assert.equal(await page.locator('main').getAttribute('data-theme'), 'dark')
  assert.deepEqual(errors, [])
})

test('stop lets the rain finish, and the next canvas moves again', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1300, height: 400 } })
  const box = page.locator('.bio-page'), canvas = page.locator('canvas').first(), on = () => box.locator('[aria-pressed=true]').allTextContents()
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  const write = async words => { await page.keyboard.type(words + ' ', { delay: 20 }); await settle(page) }
  // how many cells are painted strongly
  const wet = () => canvas.evaluate(el => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    let n = 0
    for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 330) n++
    return n
  })
  await write('rain')
  await page.waitForFunction(() => { const el = document.querySelector('canvas'), { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height); let n = 0; for (let i = 0; i < data.length; i += 4) if (data[i] + data[i + 1] + data[i + 2] < 330) n++; return n > 500 })
  await write('stop')
  assert.deepEqual([await on(), await canvas.getAttribute('data-pace')], [['rain', 'stop'], '0'])
  // dry for good, not only between the last two drops
  let dry = 0
  for (let i = 0; i < 60 && dry < 4; i++) { dry = await wet() ? 0 : dry + 1; await page.waitForTimeout(250) }
  assert.equal(dry, 4)
  await write('brush')
  assert.deepEqual([await on(), await canvas.getAttribute('data-pace')], [['brush'], '1'])
  await write('stop the snow')
  assert.deepEqual([await on(), await canvas.getAttribute('data-pace')], [['stop', 'snow'], '0'])
  assert.deepEqual(errors, [])
})

test('the last line and caret clear the sticky controls as the page grows', async t => {
  const { page, errors } = await open(t, '/word2visual')
  for (const width of [1440, 390]) {
    await page.setViewportSize({ width, height: 750 })
    await page.locator('.bio-page').focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.insertText('Another line.\n'.repeat(30) + 'Still writing')
    await page.keyboard.press('Enter')
    await page.keyboard.type('again.')
    await settle(page)
    const foot = await page.locator('footer').boundingBox()
    for (const selector of ['.bio-page p:last-child', '.block-caret']) {
      const box = await page.locator(selector).boundingBox()
      assert.ok(box.y > 0 && box.y + box.height <= foot.y + 0.5, selector + ' at ' + width)
    }
  }
  assert.deepEqual(errors, [])
})

test('secret words open their canvas, and the cursor is a block', async t => {
  const { page, errors } = await open(t, '/word2visual')
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  for (const secret of ['puddle', 'tin foil', 'northern lights']) {
    await page.keyboard.type(secret + ' ', { delay: 30 })
    await settle(page)
    assert.deepEqual(await page.locator('.bio-page [aria-pressed=true]').allTextContents(), [secret])
  }
  const caret = page.locator('.block-caret'), line = await page.locator('.bio-page p').boundingBox(), box = await caret.boundingBox()
  assert.ok(box.width > 5 && box.y >= line.y - 2 && box.x > line.x + 200)
  await page.keyboard.press('Home')
  await page.waitForTimeout(100)
  assert.equal(await caret.textContent(), 'p')
  assert.deepEqual(errors, [])
})

test('one space before the letter does nothing, more of them move the canvas over', async t => {
  const { browser, page, errors } = await open(t)
  const place = view => view.locator('article p').evaluateAll(rows => rows.map(row => {
    const box = row.querySelector('.canvas-initial')?.getBoundingClientRect()
    return box && Math.round(box.x - row.getBoundingClientRect().x)
  }))
  const text = () => page.locator('article').evaluate(el => [...el.children].map(row => row.textContent).join('\n'))
  for (const line of ['Rain', ' Rain', '      Rain']) {
    if (line !== 'Rain') await page.keyboard.press('Enter')
    await page.keyboard.type(line + ' on the roof.', { delay: 30 })
  }
  await settle(page)
  assert.equal(await text(), 'Rain on the roof.\n Rain on the roof.\n      Rain on the roof.')
  const [none, one, many] = await place(page)
  assert.deepEqual([none, one], [0, 0])
  assert.ok(many > 50 && many < 80, String(many))
  assert.deepEqual((await looks(page)).map(look => look.pattern), ['Rain', 'Rain', 'Rain'])
  const wait = page.waitForEvent('download', { timeout: 12000 })
  await page.getByRole('button', { name: 'Web page' }).click()
  const offline = await browser.newPage({ offline: true })
  await offline.setContent((await readFile(await (await wait).path())).toString())
  await offline.locator('article canvas').first().waitFor({ timeout: 5000 })
  assert.deepEqual((await place(offline)).slice(0, 2), [0, 0])
  assert.ok((await place(offline))[2] > 50)
  // however many there are, the canvas stays on the page
  await page.locator('article').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type(' '.repeat(120) + 'Rain')
  await settle(page)
  const [far] = await place(page), row = await page.locator('article p').boundingBox(), box = await page.locator('.canvas-initial').boundingBox()
  assert.ok(far > 200 && box.x + box.width <= row.x + row.width && box.y - row.y < 20)
  assert.deepEqual(errors, [])
})

test('the page fits a phone and shows nothing to save before anything is written', async t => {
  const { page, errors } = await open(t, '/drop-caps', { viewport: { width: 390, height: 844 } })
  assert.equal(await page.getByRole('button', { name: 'Picture' }).count(), 0)
  await page.keyboard.type('Huge bigger bigger bigger bigger leaves')
  await settle(page)
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 390)
  assert.ok((await page.locator('.canvas-initial').boundingBox()).width <= 390)
  assert.deepEqual(errors, [])
})

test('the about text on the homepage only offers the weather, a color and the lights', async t => {
  const { page, errors } = await open(t, '/', { viewport: { width: 1300, height: 900 } })
  const story = page.locator('.lab-story'), offered = kind => story.locator('.word-' + kind).first()
  await offered('weather').waitFor()
  assert.match((await story.innerText()).replace(/\s+/g, ' '), /Try to make it \w+, turn the pixels \w+, or go (dark|light)\./)
  // each one is in the weather button's own list, and they come round again
  const made = []
  for (let i = 0; i < 8; i++) {
    made.push(await offered('weather').innerText())
    await offered('weather').click()
    await page.waitForFunction(was => document.querySelector('.word-weather').textContent !== was, made.at(-1))
  }
  assert.deepEqual([...new Set(made)].sort(), ['foggy', 'rain', 'snow', 'stormy', 'sunny'])
  // it is only to be read, so a click doesn't open it for writing
  const last = await story.locator('p').last().boundingBox()
  await page.mouse.click(last.x + 200, last.y + 10)
  await settle(page)
  assert.equal(await page.locator('.bio-page, [contenteditable=true]').count(), 0)
  assert.deepEqual(errors, [])
})

test('the about text names the visitor’s city, and go dark turns into go light', async t => {
  const { browser, page, errors } = await open(t, '/word2visual', { viewport: { width: 700, height: 500 } })
  await page.context().route('https://ipwho.is/**', route => route.fulfill({ json: { success: true, latitude: 40.7, longitude: -74, city: 'New York City', region: 'New York' } }))
  await page.context().route('https://api.open-meteo.com/**', route => route.fulfill({ json: { current: { weather_code: 63, wind_speed_10m: 2, is_day: 1 } } }))
  // the way back is the same page, not a window
  await page.getByRole('link', { name: '← back' }).click()
  await page.setViewportSize({ width: 1300, height: 900 })
  const story = page.locator('.lab-story')
  // where the weather is from is only text
  await page.waitForFunction(() => document.querySelector('.lab-story').textContent.includes('weather in New York City.'))
  assert.equal(await story.getByRole('button', { name: 'New York City' }).count(), 0)

  const theme = () => page.locator('[data-theme]').first().getAttribute('data-theme'), was = await theme(), other = was === 'light' ? 'dark' : 'light'
  await story.getByRole('button', { name: other, exact: true }).click()
  await story.getByRole('button', { name: was, exact: true }).waitFor()
  assert.equal(await theme(), other)

  await page.getByRole('button', { name: /^View Word-to-Visual Canvas/ }).click()
  // straight there, in the same tab
  await page.waitForURL(url => url.pathname === '/word2visual')
  await page.locator('.bio-page').waitFor()
  assert.equal(browser.contexts()[0].pages().length, 1)
  assert.deepEqual(errors, [])
})

test('rain falls over a background in its own color, that never goes away', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1300, height: 900 }, colorScheme: 'light' })
  await page.context().route('https://ipwho.is/**', route => route.fulfill({ json: { success: true, latitude: 40.7, longitude: -74, city: 'New York City', region: 'New York' } }))
  await page.context().route('https://api.open-meteo.com/**', route => route.fulfill({ json: { current: { weather_code: 63, wind_speed_10m: 2, is_day: 1 } } }))
  // how much of the canvas is blue, and how much of it is the gray that old drops leave when frames fade into each other
  const seen = () => page.locator('canvas').first().evaluate(el => {
    // on the homepage the canvas reaches far past the part that is seen
    const from = el.getBoundingClientRect(), box = document.querySelector('.lab-field')?.getBoundingClientRect() ?? from, k = el.width / from.width
    const { data } = el.getContext('2d').getImageData((box.left - from.left) * k, (box.top - from.top) * k, box.width * k, box.height * k)
    let blue = 0, gray = 0, all = 0
    for (let i = 0; i < data.length; i += 28, all++) {
      const [r, , b] = data.slice(i, i + 3)
      if (b - r > 15) blue++
      if (r > 120 && r < 215 && b < 200) gray++
    }
    return { blue: blue / all, gray: gray / all }
  })
  const check = async where => {
    for (let i = 0; i < 4; i++) {
      await page.mouse.move(200 + i * 200, 200, { steps: 5 })
      await page.waitForTimeout(500)
      const { blue, gray } = await seen()
      assert.ok(blue > 0.6 && gray < 0.01, `${where}: ${blue} blue, ${gray} gray`)
    }
  }
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Some rain ', { delay: 30 })
  await settle(page)
  await check('word canvas')
  // the weather outside, before anything is clicked, in the evening
  await page.clock.setFixedTime(new Date(new Date().setHours(19, 0)))
  await page.goto(new URL('/', site).href)
  await page.locator('canvas').first().waitFor()
  await page.waitForTimeout(1500)
  await check('homepage')
  assert.deepEqual(errors, [])
})

test('rain, snow, cloud, metal and threads keep their color, other effects light up in a rainbow, and foil, water and slices only at the cursor', async t => {
  const { page, errors } = await open(t, '/drop-caps', { viewport: { width: 900, height: 600 } })
  const write = async text => { await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.insertText(text); await settle(page); return looks(page) }
  for (const { pattern, hover, spectrum } of await write('Rain\nSnow\nCloud\nSilver\nGold\nPlatinum\nThread\nWind\nWeb')) assert.deepEqual([hover, spectrum], ['mono', undefined], pattern)
  for (const { pattern, hover, spectrum } of await write('Fire\nBlood\nSun\nStorm\nCode\nSmoke\nNight\nBrush\nPurple\nCute\nLoops\nFlame\nMusic\nMirror')) assert.deepEqual([hover, spectrum], ['rainbow', undefined], pattern)
  // whatever color came before. One named with it or after it wins
  for (const { spectrum, color } of await write('Slice\nPurple, then a slice'))
    assert.deepEqual([spectrum, color], ['lit', '#F26A4B'])
  for (const { pattern, spectrum } of await write('Rainbow foil\nRainbow slice\nRainbow peony\nRainbow thread')) assert.equal(spectrum, true, pattern)
  for (const { pattern, spectrum, color } of await write('Purple foil\nFoil, then purple\nPurple peony\nPurple slice\nPurple thread')) assert.deepEqual([spectrum, color], [undefined, '#7a3fd0'], pattern)
  // these are one color, and the cursor's light on them is all of it
  for (const { pattern, spectrum, color } of await write('Foil\nTin foil\nGlossy\nHolographic\nPurple, then foil')) assert.deepEqual([pattern, spectrum, color], ['Foil', 'lit', '#F2B26B'])
  for (const [i, { pattern, spectrum, color }] of (await write('Puddle\nPurple, then fishing\nRainbow water\nPurple splash')).entries())
    assert.deepEqual([pattern, spectrum, color], ['Puddle', ['lit', 'lit', true, undefined][i], i === 3 ? '#7a3fd0' : '#6FD7E8'])
  assert.deepEqual(errors, [])

  // the same on the page with the canvas around it
  await page.goto(new URL('/word2visual', site).href)
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  // how many of the twelve parts of the color wheel are on the canvas
  const hues = () => page.locator('canvas').first().evaluate(el => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height), seen = Array(12).fill(0)
    for (let i = 0; i < data.length; i += 52) {
      const r = data[i], g = data[i + 1], b = data[i + 2], d = Math.max(r, g, b) - Math.min(r, g, b)
      if (d > 40) seen[Math.floor(((Math.atan2(Math.sqrt(3) * (g - b), 2 * r - g - b) / Math.PI / 2 + 1) % 1) * 12)]++
    }
    return seen.filter(n => n > 20).length
  })
  // they are calm until the cursor comes, and calm again once it stops
  const away = () => page.mouse.move(450, 300)   // on the paper, so off the canvas
  for (const w of ['foil', 'puddle', 'slice']) {
    await away()
    await page.keyboard.type('purple, then ' + w + ' ')
    await page.waitForTimeout(1500)
    assert.ok(await hues() < 4, w + ' at rest')
    for (let i = 0, seen = 0; seen <= 7; i++) {
      assert.ok(i < 200, `${w} at the cursor: ${seen} hues`)
      // over the canvas, above the sheet of paper
      await page.mouse.move(100 + i % 60 * 12, 60 - 30 * Math.sin(i / 6))
      if (i % 10 === 9) seen = await hues()
    }
    for (let i = 0; await hues() > 3; i++) {
      assert.ok(i < 40, w + ' once the cursor stops')
      await page.waitForTimeout(500)
    }
  }
  // threads answer the cursor in their own color
  await away()
  await page.keyboard.type('thread ')
  await page.waitForTimeout(1500)
  for (let i = 0; i < 60; i++) {
    await page.mouse.move(100 + i % 60 * 12, 60 - 30 * Math.sin(i / 6))
    if (i % 10 === 9) assert.ok(await hues() < 4, 'thread at the cursor')
  }
  await away()
  await page.keyboard.type('purple ')
  await page.waitForTimeout(1500)
  assert.ok(await hues() < 4, 'purple')
  assert.deepEqual(errors, [])
})

test('a canvas never draws without the cursor', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1300, height: 900 } })
  const canvas = page.locator('canvas').first()
  const picture = () => canvas.evaluate(el => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    return Array.from({ length: Math.floor(data.length / 52) }, (_, i) => data[i * 52] + data[i * 52 + 1] + data[i * 52 + 2])
  })
  // the tiles shimmer a little at rest, and a stroke changes them by far more
  const drawn = (a, b) => a.some((value, i) => Math.abs(value - b[i]) > 40)
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  for (const w of ['paint', 'wind', 'foil']) {
    await page.keyboard.type(w + ' ')
    await page.waitForTimeout(1900)
    const before = await picture()
    await page.waitForTimeout(400)
    assert.equal(drawn(before, await picture()), false, w)
  }
  const before = await picture()
  await page.mouse.move(100, 300)
  await page.mouse.move(180, 500, { steps: 12 })
  await page.waitForTimeout(200)
  assert.equal(drawn(before, await picture()), true)
  assert.deepEqual(errors, [])
})

test('the fast sun fills the frame, then Basement turns its beams red until normal playback', async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: 'dark' })
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  const write = async (line, pace, words) => {
    await page.keyboard.type(line + ' ')
    await settle(page)
    assert.equal(await page.locator('main canvas').first().getAttribute('data-pace'), String(pace))
    assert.deepEqual(await box.locator('[aria-pressed=true]').allTextContents(), words)
  }
  const beamsReachBottom = redOnly => page.locator('main canvas').first().evaluate((el, redOnly) => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    let bright = 0
    for (let i = 0; i < data.length; i += 4) {
      if (redOnly && (data[i + 1] > 80 || data[i + 2] > 80)) return false
      if (i >= data.length * 0.95 && data[i] > 140 && (redOnly || data[i + 1] > 100)) bright++
    }
    return bright > 100
  }, redOnly)
  await write('sun goes hard', 8, ['sun', 'goes hard'])
  assert.ok(await beamsReachBottom(false))
  await write('basement', 8, ['sun', 'basement'])
  assert.ok(await beamsReachBottom(true))
  await write('pause', 0, ['sun', 'pause'])
  await write('action', 1, ['sun', 'action'])
  assert.deepEqual(errors, [])
})

test('deleting or reversing goes hard restores the sun and its previous speed', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page')
  const active = () => box.locator('[aria-pressed=true]').allTextContents()
  const pace = () => page.locator('main canvas').first().getAttribute('data-pace').then(Number)
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Slow sun goes hard ')
  await settle(page)
  assert.equal(await pace(), 8)
  for (const _ of 'goes hard ') await page.keyboard.press('Backspace')
  await settle(page)
  assert.deepEqual(await active(), ['Slow', 'sun'])
  assert.equal(await pace(), 1 / 1.8)
  await page.keyboard.type('goes hard then calms down ')
  await settle(page)
  assert.deepEqual(await active(), ['Slow', 'sun', 'calms down'])
  assert.equal(await pace(), 1 / 1.8)
  await page.keyboard.type('go hard calm down ')
  await settle(page)
  assert.deepEqual(await active(), ['Slow', 'sun', 'calm down'])
  assert.equal(await pace(), 1 / 1.8)
  assert.deepEqual(errors, [])
})

test('a standalone sad face takes over on typing, replay and click', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page')
  const active = (scene, name) => box.locator(`[aria-pressed=true][data-picture="${scene}"]`).filter({ hasText: name }).waitFor({ timeout: 6000 })
  const first = 'bad idea :( it threw up', second = 'many tiny sparks.'
  await box.focus()
  await page.keyboard.type('bad idea ')
  await active('Idea', 'idea')
  await page.keyboard.type(':( ')
  await active('Code', ':(')
  await page.keyboard.type('it threw up')
  await page.keyboard.press('Enter')
  await page.keyboard.type(second)
  await active('Updraft', 'sparks')
  await box.locator('[data-picture=Code]').filter({ hasText: ':(' }).click()
  await active('Code', ':(')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('idea : ( ) " ! idea:( :(abc : ')
  await settle(page)
  await active('Idea', 'idea')
  assert.equal(await box.locator('[aria-pressed=true][data-picture=Code]').count(), 0)
  await page.keyboard.type('midnight.')
  await active('Moon', 'midnight')
  assert.equal(await page.locator('main').getAttribute('data-theme'), 'dark')
  const shared = deflateRawSync(JSON.stringify({ text: first + '\n' + second })).toString('base64url')
  await page.goto('about:blank')
  await page.goto(new URL('/word2visual#poem-dark=' + shared, site).href)
  for (let i = 0; i < 2; i++) {
    if (i) await page.getByRole('button', { name: 'replay' }).click()
    await active('Idea', 'idea')
    await active('Code', ':(')
    await active('Updraft', 'sparks')
  }
  assert.deepEqual(errors, [])
})

test('standalone day lights the house without overriding a later scene', async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: 'dark' })
  const box = page.locator('.bio-page')
  await box.focus()
  for (const [text, theme, scenes] of [
    ['today.', 'dark', []],
    ['night.', 'dark', ['Moon']],
    ['outside.', 'light', ['Day']],
    ['night.', 'dark', ['Moon']],
    ['outsider.', 'dark', []],
    ['outside world.', 'dark', ['Rays']],
    ['outsides.', 'dark', ['Rays']],
    ['DAY,', 'light', ['Day']],
    ['night.', 'dark', ['Moon']],
    ['a day at the house.', 'light', ['Day', 'Moon']],
  ]) {
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(text)
    await settle(page)
    assert.equal(await page.locator('main').getAttribute('data-theme'), theme, text)
    assert.deepEqual(await box.locator('[aria-pressed=true]').evaluateAll(els => els.map(el => el.dataset.picture)), scenes, text)
  }
  assert.deepEqual(errors, [])
})

test('times of day switch the lights, deleting leaves them that way, and fire is never blue', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page'), theme = () => page.locator('main').getAttribute('data-theme')
  const lit = () => box.locator('[aria-pressed=true]').evaluateAll(els => els.map(el => el.textContent))
  const write = async text => { await page.keyboard.type(text, { delay: 20 }); await settle(page) }
  const wipe = async () => { await page.keyboard.press('ControlOrMeta+a'); await page.keyboard.press('Backspace'); await settle(page) }
  await box.focus()
  await wipe()
  for (const [name, mode] of [['evening ', 'dark'], ['morning ', 'light'], ['asleep ', 'dark'], ['awake ', 'light'], ['midnight ', 'dark']]) {
    await write(name)
    assert.equal(await theme(), mode, name)
  }
  await wipe()
  assert.equal(await theme(), 'dark', 'the lights stay the way they were left')
  await page.keyboard.press('ControlOrMeta+z')
  assert.equal(await box.textContent(), 'evening morning asleep awake midnight ')
  assert.equal(await theme(), 'dark')
  await wipe()
  await write('light the sky is blue ')
  assert.deepEqual([await theme(), await lit()], ['light', ['light', 'sky', 'blue']])
  // fire has a color of its own, unless it is called blue
  await write('and fire ')
  assert.deepEqual(await lit(), ['light', 'fire'])
  await write('or blue fire ')
  assert.deepEqual(await lit(), ['light', 'blue', 'fire'])
  // rainbow is instead of a color, and a color is instead of rainbow
  await write('rainbow ')
  assert.deepEqual(await lit(), ['light', 'fire', 'rainbow'])
  await write('pink ')
  assert.deepEqual(await lit(), ['light', 'fire', 'pink'])
  await write('gold shimmer ')
  assert.deepEqual(await lit(), ['light', 'gold', 'shimmer'])
  await write('shimmer in gold ')
  assert.deepEqual(await lit(), ['light', 'shimmer', 'gold'])
  assert.deepEqual(errors, [])
})

/* How much of a canvas changes in a moment. The tiles shimmer a little at rest, far less than anything that falls or strikes. */
const moving = async (page, where = 'canvas') => {
  const picture = () => page.locator(where).first().evaluate(el => {
    const { data } = el.getContext('2d').getImageData(0, 0, el.width, el.height)
    return Array.from({ length: Math.floor(data.length / 52) }, (_, i) => data[i * 52] + data[i * 52 + 1] + data[i * 52 + 2])
  })
  const before = await picture()
  await page.waitForTimeout(250)
  const after = await picture()
  return before.filter((value, i) => Math.abs(value - after[i]) > 40).length
}
const plays = async (page, what) => {
  for (const end = Date.now() + 5000; Date.now() < end;) if (await moving(page) > 20) return
  assert.fail(what + ' plays')
}
// the canvas says when it is over, which takes longer on a slow machine
const stops = async (page, what) => {
  await page.locator('canvas[data-over]').first().waitFor({ timeout: 90_000 })
  await page.waitForTimeout(600)
  for (let i = 0; i < 4; i++) assert.ok(await moving(page) <= 20, what + ' stops')
}

for (const [device, other, offer] of [['light', 'dark', 'Turn off the lights'], ['dark', 'light', 'Turn on the lights']]) test(`on a ${device} device the page is ${device} from the start, until a word says otherwise`, async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: device })
  const box = page.locator('.bio-page'), theme = () => page.locator('main').getAttribute('data-theme')
  const says = async (mode, why) => { await settle(page); assert.equal(await theme(), mode, why) }
  await says(device)
  // The empty editor follows the device.
  await page.emulateMedia({ colorScheme: other })
  await page.locator(`main[data-theme=${other}]`).waitFor()
  assert.equal(await box.textContent(), '')
  assert.equal(await page.getByRole('button', { name: 'copy link' }).count(), 0)
  await page.emulateMedia({ colorScheme: device })
  await page.keyboard.insertText(offer + '. Reset. Clear the page.')
  await box.getByRole('button', { name: offer }).click()
  await says(other, offer)
  // a word wins over the device
  await page.emulateMedia({ colorScheme: other })
  await page.emulateMedia({ colorScheme: device })
  await says(other)
  await box.getByRole('button', { name: 'reset' }).click()
  await says(device, 'reset')
  await box.getByRole('button', { name: offer }).click()
  await box.getByRole('button', { name: 'clear the page' }).click()
  await says(device, 'clear the page')
  await box.focus()
  await page.keyboard.type(other + ' mode ', { delay: 20 })
  await says(other, 'written')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Backspace')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  await says(other, 'deleted')
  assert.deepEqual(errors, [])
})

test('the page is drawn in the right theme before it has loaded, also for a poem', async t => {
  for (const [colorScheme, hash, paper] of [['dark', '', 'rgb(10, 10, 10)'], ['light', '', 'rgb(244, 242, 236)'], ['dark', '#poem=old', 'rgb(244, 242, 236)'], ['light', '#poem-dark=x', 'rgb(10, 10, 10)'], ['dark', '#poem-light=x', 'rgb(244, 242, 236)']]) {
    const browser = await chromium.launch()
    t.after(() => browser.close())
    const page = await (await browser.newContext({ colorScheme })).newPage()
    // without its scripts, it stays the way it is first drawn
    await page.route('**/*.js*', route => route.abort())
    await page.goto(new URL('/word2visual' + hash, site).href)
    assert.equal(await page.locator('main').evaluate(el => getComputedStyle(el).backgroundColor), paper, colorScheme + hash)
    await browser.close()
  }
})

test('a poem opens in the theme it was made in, and an old link in light', async t => {
  for (const [from, to] of [['dark', 'light'], ['light', 'dark']]) {
    const { page, errors } = await open(t, '/word2visual', { colorScheme: from, permissions: ['clipboard-read', 'clipboard-write'] })
    await page.locator('.bio-page').focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type('Rain on the sea ', { delay: 20 })
    await page.getByRole('button', { name: 'copy link' }).click()
    await page.getByRole('button', { name: 'copied' }).waitFor()
    const link = await page.evaluate(() => navigator.clipboard.readText())
    assert.match(link, new RegExp('#poem-' + from + '='))
    await page.emulateMedia({ colorScheme: to })
    for (const [address, theme] of [[link, from], [link.replace('#poem-' + from, '#poem'), 'light']]) {
      const other = await page.context().newPage()
      await other.emulateMedia({ colorScheme: to })
      await other.goto(address)
      await other.locator('.bio-page').waitFor()
      assert.equal(await other.locator('main').getAttribute('data-theme'), theme)
      await other.getByRole('link', { name: 'write yours' }).click()
      await other.locator('.bio-page[contenteditable=true]').waitFor()
      assert.equal(await other.locator('main').getAttribute('data-theme'), to, 'a page of their own is in their own theme')
      await other.close()
    }
    assert.deepEqual(errors, [])
  }
})

test('beach starts its own surf and hands off to waves on the next word', async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: 'dark', viewport: { width: 390, height: 800 } })
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('beachcomber ')
  assert.equal(await box.locator('[data-picture="Beach"]').count(), 0)
  await page.keyboard.type('beach. ')
  await box.locator('[data-picture="Beach"][aria-pressed=true]').waitFor()
  const canvas = await page.locator('main canvas').first().elementHandle()
  await page.keyboard.type('red reverse ')
  await settle(page)
  assert.equal(await canvas.evaluate(c => c.isConnected && c.dataset.reverse), 'true')
  await page.keyboard.type('wave ')
  await box.locator('[data-picture="Waves"][aria-pressed=true]').waitFor()
  assert.deepEqual(errors, [])
})

test('god has its own white-gold beams without changing sunlight or sheen', async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: 'dark' })
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  for (const [name, picture] of [['sun', 'Rays'], ['smile', 'Rays'], ['heaven', 'Rays'], ['godly', 'Sheen'], ['God', 'GodRays']]) {
    await page.keyboard.type(name + ', ')
    await box.locator(`[aria-pressed=true][data-picture="${picture}"]`).filter({ hasText: name }).waitFor()
  }
  await page.keyboard.type('what a lightweight!')
  await box.locator('[aria-pressed=true][data-picture="Feather"]').waitFor()
  assert.deepEqual(errors, [])
})

test('typing each illusion switches the paper as soon as the word ends', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  for (const name of ['trippy', 'dizzy', 'drunk', 'kaleidoscope', 'high']) {
    await page.keyboard.type(name + '. ')
    await box.locator('[aria-pressed=true]').filter({ hasText: name }).waitFor()
    assert.deepEqual(await box.locator('[aria-pressed=true]').allTextContents(), [name])
  }
  assert.deepEqual(errors, [])
})

test('both mirror words work and love gives moving light', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1280, height: 800 } })
  const box = page.locator('.bio-page')
  const word = name => box.getByRole('button', { name, exact: true })
  await page.keyboard.insertText('Find your cursor in the mirror. Fall in love. Turn off the lights.')
  for (const name of ['mirror', 'cursor']) assert.equal(await word(name).getAttribute('data-picture'), 'Mirror')
  await word('Fall in love').click()
  assert.equal(await word('Fall in love').getAttribute('data-picture'), 'Warmth')
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await word('Turn off the lights').click()
    await page.locator('main[data-theme=' + theme + ']').waitFor()
    await page.mouse.move(90, 160)
    await page.mouse.move(220, 480, { steps: 12 })
    await settle(page)
    assert.ok(await moving(page) > 20)
  }
  assert.deepEqual(errors, [])
})

test('the reflected cursor moves across the opposite margin in both themes', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1320, height: 760 } })
  const box = page.locator('.bio-page')
  const names = ['cursor', 'mirror', 'mirrored', 'mirroring', 'reflect', 'reflected', 'reflecting', 'reflective', 'reflection',
    'looking glass', 'glass', 'glassy', 'frosted glass', 'mirror image', 'magnifying mirror', 'funhouse mirror', 'rearview mirror', '🪞']
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText(names.join(', ') + '. Dark. Stop.')
  const click = name => box.getByRole('button', { name, exact: true }).click()
  for (const [name, theme] of [['mirror', 'light'], ['reflection', 'dark']]) {
    if (theme === 'dark') await click('Dark')
    await click(name)
    await click('Stop')
    await page.locator('main[data-theme=' + theme + '] canvas[data-pace="0"]').waitFor()
    assert.deepEqual(await box.locator('[data-picture=Mirror]').allTextContents(), names)
    // Freeze the glass so only the hand can make a reflection move.
    await settle(page)
    const margin = await page.locator('main canvas').evaluateHandle(canvas => {
      const read = () => canvas.getContext('2d').getImageData(990, 0, 330, 760).data
      const before = read()
      return () => {
        const now = read(), count = [0, 0]
        for (let i = 0; i < now.length; i += 4) {
          if (Math.abs(now[i] - before[i]) > 65) count[Number(i >= now.length / 2)]++
        }
        return count
      }
    })
    await page.mouse.move(145, 190)
    await page.waitForFunction(read => read()[0] > 500, margin)
    await page.mouse.move(215, 570, { steps: 8 })
    await page.waitForFunction(read => {
      const [above, below] = read()
      return below > 500 && below > above * 3
    }, margin)
    await margin.dispose()
  }
  assert.deepEqual(errors, [])
})

test('human keeps moving past the original cutoff and replays on click', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 900, height: 500 } })
  const editor = page.locator('.bio-page')
  await editor.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('human ')
  await editor.locator('[data-picture=Human][aria-pressed=true]').waitFor()
  const start = Date.now()
  await plays(page, 'human')
  await page.waitForTimeout(Math.max(0, start + 10000 - Date.now()))
  assert.ok(await moving(page) > 20)
  const first = await page.locator('canvas').first().elementHandle()
  await editor.getByRole('button', { name: 'human' }).click()
  await page.waitForFunction(canvas => !canvas.isConnected, first)
  await plays(page, 'human again')
  assert.deepEqual(errors, [])
})

test('fun throws colored confetti over the gold tiles', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 960, height: 600 } })
  await page.locator('.bio-page').focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('fun ')
  await page.waitForFunction(() => {
    const canvas = document.querySelector('main canvas')
    const { data } = canvas.getContext('2d').getImageData(0, 0, 140, canvas.height)
    let blue = 0, green = 0
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 2] > data[i] + 45) blue++
      if (data[i + 1] > data[i] + 20) green++
    }
    return blue > 10 && green > 10
  })
  assert.deepEqual(errors, [])
})

for (const [first, again] of [['yay', 'congrats'], ['lightning', 'thunder']]) for (const [path, box] of [['/word2visual', '.bio-page'], ['/drop-caps', 'article']]) {
  test(`${first} on ${path} plays once, and again for every click and every time it is written`, async t => {
    const { page, errors } = await open(t, path, { viewport: { width: 900, height: 500 } })
    const button = name => page.locator(box).getByRole('button', { name, exact: true })
    const once = async what => { await plays(page, what); await stops(page, what) }
    await page.locator(box).focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(first)
    await once('written')
    // the space after it is not a second time
    await page.keyboard.type(' ')
    await page.waitForTimeout(500)
    assert.ok(await moving(page) <= 20, 'a space plays nothing')
    // a click never switches it off
    await button(first).click()
    await once('clicked')
    assert.equal(await button(first).getAttribute('aria-pressed'), 'true')
    // coming back to the tab is not asking for it
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
    await page.waitForTimeout(400)
    assert.ok(await moving(page) <= 20, 'coming back plays nothing')
    await page.keyboard.type(again + ' ')
    await once('another')
    for (let i = 0; i <= again.length; i++) await page.keyboard.press('Backspace')
    await settle(page)
    await page.keyboard.type(again)
    await once('written again')
    assert.deepEqual(errors, [])
  })
}

for (const [path, box] of [['/word2visual', '.bio-page'], ['/drop-caps', 'article']]) test(`yay 2x on ${path} pops twice`, async t => {
  const { page, errors } = await open(t, path, { viewport: { width: 700, height: 500 } })
  for (const [written, goes] of [['yay 2x', 2], ['congrats x3', 3], ['hooray 4 times', 4], ['yay x99', 10], ['yay', 1]]) {
    await page.locator(box).focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(written + ' ', { delay: 20 })
    await settle(page)
    const button = page.locator(box).getByRole('button', { name: written, exact: true })
    assert.equal(await button.getAttribute('aria-pressed'), 'true', written)
    assert.equal(await page.locator('canvas').first().evaluate(el => Number(el.dataset.goes) || 1), goes, written)
    await plays(page, written)
  }
  assert.deepEqual(errors, [])
})

for (const [path, box] of [['/word2visual', '.bio-page'], ['/drop-caps', 'article']]) test(`what is written on ${path} stays on its line`, async t => {
  const { page, errors } = await open(t, path, { viewport: { width: 1000, height: 800 } })
  await page.locator(box).focus()
  await page.keyboard.press('ControlOrMeta+a')
  // where every word that is finished sits, from the top left of the page
  const places = () => page.locator(box).evaluate(el => {
    const at = el.getBoundingClientRect(), range = document.createRange(), spots = []
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    while (walker.nextNode()) {
      const node = walker.currentNode
      if (node.parentElement.closest('.canvas-initial, .initial-lead')) continue
      for (let i = 0; i < node.length; i++) {
        range.setStart(node, i); range.setEnd(node, i + 1)
        const { x, y } = range.getBoundingClientRect()
        spots.push([node.data[i], x - at.x, y - at.y])
      }
    }
    return spots
  })
  let before = []
  const words = 'Once there was a very small town by the sea where the northern lights came down, and nobody who lived there could remember a night without them. I wanted to turn off the lights'.split(' ')
  for (const word of [...words, '\n', ...words.slice(0, 24)]) {
    await page.keyboard.type(word === '\n' ? word : word + ' ')
    const now = await places()
    // a space at the end of a line hangs, so only the letters count
    const moved = before.filter(([letter, x, y], i) => letter !== ' ' && (letter !== now[i][0] || Math.hypot(x - now[i][1], y - now[i][2]) > 3))
    assert.deepEqual(moved, [], `${word} moves what was there`)
    before = now
  }
  assert.deepEqual(errors, [])
})

test('switching the lights or scrolling back to a letter doesn’t play it again', async t => {
  for (const name of ['yay', 'lightning']) {
    const { page, errors } = await open(t, '/drop-caps', { viewport: { width: 700, height: 500 } })
    const still = async what => { for (let i = 0; i < 4; i++) assert.ok(await moving(page) <= 20, `${name}: ${what}`) }
    await page.keyboard.type(name + ' ')
    await plays(page, name)
    await stops(page, name)
    await page.keyboard.type('dark ')
    await page.locator('article[data-theme=dark] canvas[data-over]').first().waitFor()
    await page.waitForTimeout(400)
    await still('the lights')
    // far enough down that its canvas is let go
    for (let i = 0; i < 24; i++) await page.keyboard.press('Enter')
    await page.keyboard.type('end')
    await page.waitForFunction(() => !document.querySelector('.initial-art').querySelector('canvas'))
    await page.locator('.initial-art').first().scrollIntoViewIfNeeded()
    await page.locator('.initial-art canvas[data-over]').first().waitFor()
    await page.waitForTimeout(400)
    await still('scrolling back')
    await page.locator('article').getByRole('button', { name, exact: true }).click()
    await plays(page, name + ' clicked')
    assert.deepEqual(errors, [])
  }
})

test('on the word canvas a click on a word that is on does it again', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 1440, height: 900 } })
  const box = page.locator('.bio-page'), button = name => box.getByRole('button', { name, exact: true })
  const lit = () => box.locator('[aria-pressed=true]').allTextContents(), canvas = page.locator('canvas').first()
  const cell = () => canvas.getAttribute('data-row').then(Number), pace = () => canvas.getAttribute('data-pace').then(Number)
  const left = () => page.locator('.bio-page').boundingBox().then(b => b.x)
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('rain faster bigger right left pink dark ', { delay: 30 })
  await settle(page)
  const all = ['rain', 'faster', 'bigger', 'right', 'left', 'pink', 'dark']
  assert.deepEqual(await lit(), all)
  await canvas.evaluate(el => { el.seen = true })
  await button('rain').click()
  assert.ok(await canvas.evaluate(el => !el.seen), 'the rain starts over')
  const was = [await cell(), await pace(), await left()]
  await button('bigger').click()
  await page.waitForFunction(was => Number(document.querySelector('canvas').dataset.row) !== was, was[0])
  await button('faster').click()
  assert.ok(await pace() > was[1] * 1.7)
  // as far as the edge, and one step back always shows
  for (let i = 0; i < 6; i++) await button('right').click()
  await page.waitForTimeout(400)
  const edge = await left()
  assert.ok(edge > was[2] + 100)
  await button('left').click()
  await page.waitForTimeout(400)
  assert.ok(await left() < edge - 100)
  for (const name of ['dark', 'pink']) await button(name).click()
  assert.deepEqual(await lit(), all)
  assert.equal(await page.locator('main').getAttribute('data-theme'), 'dark')
  // deleting another word keeps the clicks
  const fast = await pace()
  await page.keyboard.press('ControlOrMeta+End')
  for (let i = 0; i < 5; i++) await page.keyboard.press('Backspace')
  await settle(page)
  assert.equal(await pace(), fast)
  assert.deepEqual(errors, [])
})

test('the empty editor types examples without changing the document or its history', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.getByRole('textbox')
  assert.equal(await box.evaluate(el => el === document.activeElement), true)
  assert.equal(await box.getAttribute('aria-placeholder'), 'Try typing rain, blood or shine.')
  const tiles = await page.locator('canvas').first().getAttribute('data-row')
  await page.locator('[data-example=rain]').waitFor()
  await page.waitForFunction(tiles => document.querySelector('canvas').dataset.row !== tiles, tiles)
  assert.equal(await box.textContent(), '')
  assert.equal(await page.locator('.gui-tip, .clear-page').count(), 0)
  assert.equal(await page.getByRole('button', { name: 'copy link' }).count(), 0)
  await page.keyboard.type('snow')
  await box.locator('[data-picture=Snow][aria-pressed=true]').waitFor()
  assert.equal(await box.textContent(), 'snow')
  await page.keyboard.press('ControlOrMeta+z')
  assert.equal(await box.textContent(), '')
  assert.equal(await box.getAttribute('data-example'), null)
  assert.deepEqual(errors, [])
})

test('a tap takes over the demo and clear keeps the phone ready to type', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 320, height: 568 }, hasTouch: true, isMobile: true })
  const box = page.getByRole('textbox'), wipe = page.getByRole('button', { name: 'clear', exact: true })
  await page.locator('[data-example=rain]').waitFor()
  await box.tap()
  assert.equal(await box.getAttribute('data-example'), null)
  assert.ok(await box.evaluate(el => parseFloat(getComputedStyle(el).fontSize) >= 16))
  for (const [word, scene] of [['blood', 'Blood'], ['shine', 'Sheen']]) {
    await page.keyboard.type(word)
    await box.locator('[data-picture=' + scene + '][aria-pressed=true]').waitFor()
    assert.equal(await box.textContent(), word)
    await wipe.tap()
    assert.equal(await box.textContent(), '')
    assert.ok(await box.evaluate(el => document.activeElement === el))
  }
  await page.keyboard.press('ControlOrMeta+z')
  assert.equal(await box.textContent(), 'shine')
  await box.locator('[data-picture=Sheen][aria-pressed=true]').waitFor()
  assert.deepEqual(errors, [])
})

test('reduced motion leaves the examples still', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  await page.waitForTimeout(5500)
  assert.equal(await page.locator('[data-example], .gui-tip').count(), 0)
  assert.equal(await page.getByRole('textbox').textContent(), '')
  assert.deepEqual(errors, [])
})

test('a link made to do harm only ever shows its text', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const send = shared => page.evaluate(async shared => {
    const file = new Blob([typeof shared === 'number' ? ' '.repeat(shared) + '{"text":"rain"}' : JSON.stringify(shared)])
    const bytes = new Uint8Array(await new Response(file.stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
    let data = ''
    for (const byte of bytes) data += String.fromCharCode(byte)
    return '#poem-light=' + btoa(data).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  }, shared)
  const harm = `a <img src=x onerror="window.harmed=1"> <script>window.harmed=1</script> javascript:window.harmed=1 https://example.com '"><svg onload=window.harmed=1> rain`
  const more = JSON.stringify(Array(5000).fill('fast 0'))
  const letters = [{ 'data-scene': 'pixels', 'data-index': '-1', 'data-number': 'x', 'data-more': more, 'data-off': '{"a":1}', 'data-field': '{"chars":"harm"}', onclick: 'window.harmed=1', style: 'position:fixed', dangerouslySetInnerHTML: '{}', ref: 'x' }, null, 7]
  for (const path of ['/word2visual', '/drop-caps']) {
    const link = await send({ text: harm, on: ['__proto__#0', 'rain#0', '<b>#0~1'], letters, strokes: [[0, 0, 9e9, [1]]] })
    const view = await page.context().newPage()
    view.on('pageerror', error => errors.push(error.message))
    await view.emulateMedia({ reducedMotion: 'reduce' })
    await view.goto(new URL(path + link, site).href)
    await view.locator('canvas').first().waitFor()
    await settle(view)
    const writing = view.locator('[data-story]')
    assert.equal(await writing.evaluate(el => el.textContent), harm)
    assert.equal(await writing.locator('img, script, svg, iframe, a').count(), 0)
    assert.equal(await writing.locator('[onclick], [onerror], [onload]').count(), 0)
    assert.equal(await view.evaluate(() => window.harmed), undefined)
    // a short link that unpacks into a lot is turned away
    const bomb = await send(30_000_000)
    assert.ok(bomb.length < 60_000)
    await view.goto('about:blank')
    await view.goto(new URL(path + bomb, site).href)
    await view.getByText('Part of this link is missing').waitFor()
    await view.close()
  }
  assert.deepEqual(errors, [])
})

test('blood is red every time, also after a rainbow', async t => {
  const red = '#d0213a'
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page'), on = () => box.locator('[aria-pressed=true]').allTextContents()
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('rainbow blood ', { delay: 30 })
  await settle(page)
  assert.deepEqual(await on(), ['blood'])
  await box.getByRole('button', { name: 'rainbow' }).click()
  assert.deepEqual(await on(), ['rainbow', 'blood'])
  await box.getByRole('button', { name: 'blood' }).click()
  assert.deepEqual(await on(), ['blood'])
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type('mixed color bleeding rainbow peony ', { delay: 30 })
  await settle(page)
  assert.deepEqual(await on(), ['rainbow', 'peony'])

  await page.goto(new URL('/drop-caps', site).href)
  await page.locator('article').focus()
  const look = async () => { await settle(page); const { pattern, color, spectrum } = (await looks(page))[0]; return [pattern, color, spectrum] }
  await page.keyboard.type('Rainbow blood ', { delay: 30 })
  assert.deepEqual(await look(), ['Blood', red, undefined])
  await word(page, 'Rainbow').click()
  assert.deepEqual(await look(), ['Blood', red, true])
  await word(page, 'blood').click()
  assert.deepEqual(await look(), ['Blood', red, undefined])
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Blood rainbow ', { delay: 30 })
  assert.deepEqual(await look(), ['Blood', red, true])
  await word(page, 'Blood').click()
  assert.deepEqual(await look(), ['Blood', red, undefined])
  assert.deepEqual(errors, [])
})

test('go dark stays dark once it is deleted, also in a link', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page'), theme = (view = page) => view.locator('main').getAttribute('data-theme')
  await page.evaluate(() => { navigator.clipboard.writeText = async link => { window.sent = link } })
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('hello go dark', { delay: 30 })
  await page.locator('main[data-theme=dark]').waitFor()
  for (const _ of ' go dark') await page.keyboard.press('Backspace')
  await settle(page)
  assert.deepEqual([await box.textContent(), await theme()], ['hello', 'dark'])
  await page.getByRole('button', { name: 'copy link' }).click()
  await page.waitForFunction(() => window.sent)
  const sent = await page.context().newPage()
  await sent.emulateMedia({ reducedMotion: 'reduce' })
  await sent.goto(await page.evaluate(() => window.sent))
  await sent.locator('main[data-theme=dark] .bio-page').waitFor()
  assert.equal(await sent.locator('.bio-page').textContent(), 'hello')
  // links from before took the lights back
  const older = await page.evaluate(async () => {
    const bytes = new Uint8Array(await new Response(new Blob([JSON.stringify({ text: 'hello', on: ['go dark#0~1'] })]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer())
    return '#poem-light=' + btoa(String.fromCharCode(...bytes)).replaceAll('+', '-').replaceAll('/', '_').replace(/=+$/, '')
  })
  await sent.goto('about:blank')
  await sent.goto(new URL('/word2visual' + older, site).href)
  await sent.locator('main[data-shared] .bio-page').waitFor()
  await settle(sent)
  assert.equal(await theme(sent), 'light')
  await page.bringToFront()
  await box.focus()
  await page.keyboard.type(' go light ', { delay: 30 })
  await settle(page)
  assert.equal(await theme(), 'light')
  assert.deepEqual(errors, [])
})

test('time phrases select direction only while that scene is active', async t => {
  const { page, errors, write } = await maxxed(t)
  const state = () => page.evaluate(() => {
    const canvas = document.querySelector('main canvas')
    return [Array.from(document.querySelectorAll('.bio-page [aria-pressed=true]'), el => el.textContent), canvas.dataset.reverse, Number(canvas.dataset.pace)]
  })
  for (const phrase of ['going back in time', 'go back in time', 'time travel', 'time machine']) {
    await write(phrase + '.')
    await settle(page)
    assert.deepEqual(await state(), [[phrase], String(phrase !== 'time machine'), 1])
  }
  await write('time trave')
  await settle(page)
  assert.deepEqual(await state(), [['time'], 'false', 1])
  await page.keyboard.type('l ')
  await settle(page)
  assert.deepEqual(await state(), [['time travel'], 'true', 1])
  await page.keyboard.press('Backspace')
  await page.keyboard.press('Backspace')
  await settle(page)
  assert.deepEqual(await state(), [['time'], 'false', 1])
  await page.keyboard.press('ControlOrMeta+z')
  await settle(page)
  assert.deepEqual(await state(), [['time travel'], 'true', 1])
  await write('faster time travel ')
  await settle(page)
  assert.deepEqual(await state(), [['faster', 'time travel'], 'true', 1.8])
  await page.keyboard.type('house ')
  await settle(page)
  assert.equal((await state())[1], 'false')
  assert.deepEqual(errors, [])
})

test('moon aliases and time compounds play in initials and offline', async t => {
  const { browser, page, errors } = await open(t)
  const rows = ['night', 'nights', 'nighttime', 'moon', 'moons', 'shadow', 'shadows', 'house', 'houses', 'moonlight', 'time travel', 'time machine', 'love', 'heart']
  await page.keyboard.insertText(rows.map(word => 'A ' + word + '.').join('\n'))
  await settle(page)
  const read = target => target.locator('.initial-art').evaluateAll(els => els.map(el =>
    [el.dataset.pattern, JSON.parse(el.dataset.field).motion, el.dataset.reverse]))
  const initial = await read(page)
  assert.deepEqual(initial.slice(12), Array(2).fill(['Warmth', 'warmth', 'false']))
  assert.deepEqual(initial.slice(0, 10), Array(10).fill(['Moon', 'moon', 'false']))
  assert.deepEqual(initial.slice(10, 12), [['TimeBack', 'passing', 'true'], ['Time', 'passing', 'false']])
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Web page' }).click()
  const offline = await browser.newPage({ offline: true })
  offline.on('pageerror', error => errors.push(error.message))
  await offline.setContent(await readFile(await (await download).path(), 'utf8'))
  await offline.locator('article canvas').first().waitFor({ timeout: 5000 })
  assert.deepEqual(await read(offline), initial)
  assert.deepEqual(errors, [])
})

test('reverse and invert toggle independently without changing the speed or restarting the waves', async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: 'dark' })
  const box = page.locator('.bio-page'), canvas = page.locator('main canvas').first()
  const state = () => canvas.evaluate(c => [c.dataset.reverse, c.style.filter, c.dataset.pace])
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('wavelength 3x louder ')
  await settle(page)
  const waves = await canvas.elementHandle()
  await page.keyboard.type('reverse 3x invert, ')
  await settle(page)
  assert.deepEqual(await state(), ['true', 'invert(1)', '3'])
  assert.equal(await waves.evaluate(c => c.isConnected), true)
  assert.equal(await box.evaluate(el => getComputedStyle(el).filter), 'none')
  await page.keyboard.type('2x reverse invert 3x ')
  await settle(page)
  assert.deepEqual(await state(), ['true', '', '3'])
  await page.keyboard.type('stop reverse ')
  await settle(page)
  assert.deepEqual(await state(), ['false', '', '0'])
  await page.keyboard.type('carry on reverse invert ')
  await settle(page)
  assert.deepEqual(await state(), ['true', 'invert(1)', '1'])
  await page.keyboard.type('reset ')
  await settle(page)
  assert.deepEqual(await state(), ['false', '', '1'])
  assert.deepEqual(errors, [])
})

test('reverse and invert also work on one initial at a time', async t => {
  const { page, errors } = await open(t)
  await page.keyboard.type('A wave reverse 3x invert ')
  await settle(page)
  const art = page.locator('.initial-art').first()
  const state = () => art.evaluate(el => [el.querySelector('canvas').dataset.reverse, el.style.filter])
  assert.deepEqual(await state(), ['true', 'invert(1)'])
  await word(page, 'reverse 3x').click()
  assert.deepEqual(await state(), ['false', 'invert(1)'])
  await word(page, 'invert').click()
  assert.deepEqual(await state(), ['false', ''])
  assert.deepEqual(errors, [])
})

test('falling moves what is on the canvas down, and only that one', async t => {
  const { page, errors, write } = await maxxed(t)
  const canvas = page.locator('main canvas').first()
  const falls = () => canvas.evaluate(c => c.dataset.fall === 'true')
  // How many pixels the picture moved in a few frames: each strip is laid over its earlier self, and most agree
  const moved = () => canvas.evaluate(async c => {
    const read = () => c.getContext('2d').getImageData(0, 0, 60, c.height).data
    const a = read()
    for (let n = 0; n < 4; n++) await new Promise(requestAnimationFrame)
    const b = read(), found = []
    for (let x = 0; x < 60; x += 7) {
      let best = Infinity, at = 0
      for (let by = -9; by <= 9; by++) {
        let off = 0
        for (let y = 20; y < c.height - 20; y++) for (let k = x; k < Math.min(60, x + 7); k++) off += Math.abs(b[(y * 60 + k) * 4 + 1] - a[((y - by) * 60 + k) * 4 + 1])
        if (off < best) { best = off; at = by }
      }
      found.push(at)
    }
    return found.sort((p, q) => p - q)[found.length >> 1]
  })
  await write('ones and zeros ')
  await settle(page)
  const before = await canvas.elementHandle()
  assert.equal(await moved(), 0)
  await page.keyboard.type('falling ')
  await page.waitForTimeout(1500)
  assert.equal(await before.evaluate(c => c.isConnected), true, 'the same ones and zeros')
  assert.ok(await moved() > 0)
  await page.keyboard.type('reverse ')
  await page.waitForTimeout(300)
  assert.ok(await moved() < 0)
  await page.keyboard.type('stop ')
  await settle(page)
  assert.equal(await moved(), 0)
  // clicking the picture again doesn't pick it up
  await page.getByRole('button', { name: 'ones and zeros' }).click()
  assert.equal(await falls(), true)
  // the next picture stays where it is, unless it is the one that falls
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type('ocean ')
  await settle(page)
  assert.equal(await falls(), false)
  await page.keyboard.type('falling in the rain, falling stars ')
  await settle(page)
  assert.equal(await falls(), true)
  await page.keyboard.type('reset ')
  await settle(page)
  assert.equal(await falls(), false)
  // a phrase of its own
  await write('stars, and he falls asleep ')
  await settle(page)
  assert.equal(await falls(), false)
  assert.deepEqual(errors, [])
})

test('doom scrolling is a separate feed and leaves the next scene at its own speed', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 844 }, colorScheme: 'dark' })
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  for (const word of ['scroll', 'scrolled', 'doom scroll', 'doom scrolled', 'doomscrolling', 'doom-scrolled']) {
    await page.keyboard.type(word + ' ')
    const scene = word.startsWith('doom') ? 'Doomscroll' : 'Feed'
    const active = box.locator('[data-picture=' + scene + '][aria-pressed=true]')
    await box.getByRole('button', { name: word, exact: true }).and(active).waitFor()
  }
  await page.keyboard.type('reels ')
  await settle(page)
  assert.equal(await box.locator('[data-picture=Doomscroll][aria-pressed=true]').textContent(), 'doom-scrolled')
  await page.keyboard.type('electricity ')
  await box.locator('[data-picture=Storm][aria-pressed=true]').waitFor()
  assert.equal(await page.locator('main canvas').first().getAttribute('data-pace'), '1')
  assert.deepEqual(errors, [])
})

for (const [size, options] of [['a desktop', { viewport: { width: 1440, height: 900 } }], ['a phone', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) test('maxxing grows what is already playing, letter by letter, on ' + size, async t => {
  const { page, errors } = await open(t, '/word2visual', options)
  const box = page.locator('.bio-page')
  // every start of a field asks its canvas for a context once
  await page.evaluate(() => {
    const get = HTMLCanvasElement.prototype.getContext
    HTMLCanvasElement.prototype.getContext = function (...args) { if (this.dataset.take !== undefined) window.starts = (window.starts ?? 0) + 1; return get.apply(this, args) }
  })
  const state = () => page.locator('main canvas').first().evaluate(c => [window.starts ?? 0, c.dataset.max ?? ''])
  for (const [word, scene] of [['time', 'Time'], ['heart', 'Warmth'], ['glitter', 'Glisten'], ['doom scroll', 'Doomscroll'], ['doomscroll', 'Doomscroll'], ['congrats', 'Confetti']]) {
    await box.focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.press('Backspace')
    await page.keyboard.type(word)
    await box.locator('[data-picture=' + scene + '][aria-pressed=true]').waitFor()
    await page.waitForTimeout(60)
    const [starts, plain] = await state()
    assert.equal(plain, '', word)
    for (const letter of 'maxxing') {
      assert.deepEqual(await state(), [starts, ''], word + ' before ' + letter)
      await page.keyboard.type(letter)
      // a rest in the middle of the word doesn't end it either
      await page.waitForTimeout(letter === 'a' ? 400 : 30)
    }
    await page.waitForFunction(() => document.querySelector('main canvas').dataset.max)
    await settle(page)
    await page.keyboard.type(' ')
    await settle(page)
    assert.deepEqual(await state(), [starts, 'true'], word)
    assert.equal(await box.locator('[data-picture=' + scene + '][aria-pressed=true]').textContent(), word + 'maxxing')
  }
  assert.deepEqual(errors, [])
})

// what is lit and whether it is exaggerated, on a small canvas, since only the words matter here
async function maxxed(t) {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 700, height: 500 } })
  const box = page.locator('.bio-page')
  await box.focus()
  return {
    page, errors,
    write: async text => {
      await page.keyboard.press('ControlOrMeta+a')
      await page.keyboard.press('Backspace')
      await page.keyboard.type(text)
    },
    fresh: async () => { await page.reload(); await box.focus() },
    shows: async (words, max, message) => {
      const read = () => page.evaluate(() => [[...document.querySelectorAll('.bio-page [aria-pressed=true]')].map(el => el.textContent), document.querySelector('main canvas').dataset.max === 'true'])
      await settle(page)
      for (let i = 0; i < 20 && JSON.stringify(await read()) !== JSON.stringify([words, max]); i++) await page.waitForTimeout(100)
      assert.deepEqual(await read(), [words, max], message)
    },
  }
}

test('maxxing is only a whole suffix on a canvas', async t => {
  const { page, errors, write, fresh, shows } = await maxxed(t)
  for (const text of ['maxxing ', 'timemaxxings ', 'timemaxxingmaxxing ', 'timemaxxin ', 'bluemaxxing ', 'fastermaxxing ', 'sometimemaxxing ']) {
    await fresh()
    await write(text)
    await shows([], false, text)
  }
  // a word that only starts like one stops playing once it is finished
  await write('sea')
  await shows(['sea'], false)
  await page.keyboard.type('m ')
  await shows([], false)
  assert.deepEqual(errors, [])
})

test('maxxing leaves colors, other words, deleting and undo as they were', async t => {
  const { page, errors, write, shows } = await maxxed(t)
  await write('blue TimeMaxxing, ')
  await shows(['blue', 'TimeMaxxing'], true)
  await write('gold glittermaxxing in red ')
  await shows(['glittermaxxing', 'red'], true)
  // the next canvas has its own size, and the plain word is plain again
  await page.keyboard.type('and rain ')
  await shows(['red', 'rain'], false)
  await write('heartmaxxing ')
  await shows(['heartmaxxing'], true)
  await page.keyboard.type('heart ')
  await shows(['heart'], false)
  // backspace takes it back to the word inside it, and undo brings a deleted one back
  await write('timemaxxing')
  await shows(['timemaxxing'], true)
  for (let i = 0; i < 7; i++) await page.keyboard.press('Backspace')
  await shows(['time'], false)
  await write('timemaxxing ')
  await shows(['timemaxxing'], true)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.press('Backspace')
  await shows([], true, 'a deleted word leaves its canvas the way it was')
  await page.keyboard.press('ControlOrMeta+z')
  await shows(['timemaxxing'], true)
  assert.deepEqual(errors, [])
})

test('a maxxing word in a link plays back from the word inside it', async t => {
  const { page, errors } = await open(t, '/word2visual', { permissions: ['clipboard-read', 'clipboard-write'] })
  await page.locator('.bio-page').focus()
  await page.keyboard.type('a timemaxxing session ')
  await settle(page)
  await page.getByRole('button', { name: 'copy link' }).click()
  const link = await page.waitForFunction(() => navigator.clipboard.readText()).then(h => h.jsonValue())
  await page.goto('about:blank')
  await page.addInitScript(() => {
    window.seen = []
    const look = () => {
      const text = document.querySelector('.bio-page')?.textContent, canvas = document.querySelector('main canvas')
      if (canvas && text && window.seen.at(-1)?.[0] !== text) window.seen.push([text, document.querySelectorAll('.bio-page [data-picture=Time][aria-pressed=true]').length, canvas.dataset.max ?? ''])
      requestAnimationFrame(look)
    }
    look()
  })
  await page.goto(link)
  await page.locator('.bio-page [data-picture=Time][aria-pressed=true]').waitFor()
  await page.waitForFunction(() => document.querySelector('.bio-page').textContent.trim() === 'a timemaxxing session')
  assert.equal(await page.locator('main canvas').first().getAttribute('data-max'), 'true')
  const seen = await page.evaluate(() => window.seen)
  assert.ok(seen.filter(([text]) => text.length < 13).every(([, , max]) => !max), JSON.stringify(seen))
  assert.deepEqual(errors, [])
})

test('hi dim and hi brighten adjust the same glyphs without switching themes', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport:{width:390,height:800}, colorScheme:'dark' })
  const editor = page.locator('.bio-page')
  await editor.focus()
  await page.keyboard.type('hi ')
  await settle(page)
  const canvas=page.locator('canvas').first()
  await canvas.evaluate(c=>{window.testField=c;c.dataset.pace='0'})
  const metrics=async()=>page.evaluate(()=>{
    const c=document.querySelector('canvas'), g=c.getContext('2d')
    const bytes=g.getImageData(0,0,c.width,160).data
    let sum=0
    for(let i=0;i<bytes.length;i+=4)sum+=Math.abs(bytes[i]-10)
    return {same:c===window.testField,theme:document.querySelector('main').dataset.theme,
      sheet:document.querySelector('.bio-page').parentElement.getBoundingClientRect().toJSON(),
      code:document.querySelector('[data-picture=Code][aria-pressed=true]')?.textContent,sum}
  })
  await settle(page)
  const {sum:base,...initial}=await metrics()
  assert.equal(initial.code,'hi')
  for(const [text,level] of [['dim ',-1],['brighten ',0],['brighter ',1],['dimmer ',0]]){
    await page.keyboard.type(text)
    await settle(page)
    assert.equal(Number(await canvas.getAttribute('data-exposure')),level)
    const {sum,...scene}=await metrics()
    assert.deepEqual(scene,initial)
    if(level<0)assert.ok(sum<base*.8)
    if(level>0)assert.ok(sum>base*1.05)
  }
  for(const [word,theme] of [['light mode','light'],['lights off','dark']]){
    await page.keyboard.type(word+' ')
    await settle(page)
    assert.equal((await metrics()).theme,theme)
  }
  assert.deepEqual(errors,[])
})

test('retired cues stay plain and me respects words and longer phrases', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 740 } })
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.insertText('goose crumb crumbs tulip tulips plants garden gardens theme someone ')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture]').allTextContents(), [])
  await page.keyboard.type('tell “Me,” ')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture=Originality][aria-pressed=true]').allTextContents(), ['Me'])
  await page.keyboard.type('made me fall in love. ')
  await settle(page)
  assert.equal(await box.locator('[data-picture=Warmth][aria-pressed=true]').count(), 1)
  await page.keyboard.type('surprise me. ')
  assert.equal(await box.locator('[data-picture=Originality]').count(), 2)
  assert.deepEqual(errors, [])
})

test('Enter completes a pending cue exactly once, even before its typing pause', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 740 } })
  await page.locator('.bio-page').focus()
  await page.clock.install()
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now() + 1500)))
  const active = () => page.locator('.bio-page [data-picture][aria-pressed=true]').allTextContents()
  for (const cue of ['explosion', 'lonely', 'explosion']) {
    await page.keyboard.type(cue)
    await page.keyboard.press('Enter')
    assert.deepEqual(await active(), [cue])
    const take = await page.locator('canvas').first().getAttribute('data-take')
    await page.clock.fastForward(450)
    assert.equal(await page.locator('canvas').first().getAttribute('data-take'), take)
  }
  await page.keyboard.type('memor')
  await page.keyboard.press('Enter')
  assert.deepEqual(await active(), ['explosion'])
  assert.deepEqual(errors, [])
})

test('specific words use their own fields and retain explicit colors', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 740 } })
  const box = page.locator('.bio-page')
  await box.focus()
  for (const [cue, scene] of Object.entries({
    lonely: 'Rain', memory: 'Time', memories: 'Time', foggy: 'Fog', dreaming: 'Dream',
    seashore: 'Beach', eureka: 'Idea', insane: 'Insanity', pillow: 'Fluffy', romantic: 'Warmth',
    handwriting: 'Writer', poetry: 'Writer', moonlight: 'Moon', cloud: 'Cloud', brush: 'Brush',
  })) {
    await page.keyboard.type(cue + ' ')
    assert.equal(await box.locator('[aria-pressed=true][data-picture="' + scene + '"]').last().textContent(), cue)
  }
  await page.keyboard.type('pink memories ')
  const tint = await box.locator('[data-picture=Time]').last().evaluate(el => el.style.getPropertyValue('--word-color'))
  assert.equal(tint, await box.getByText('pink', { exact: true }).evaluate(el => el.style.getPropertyValue('--word-color')))
  assert.ok(tint)
  assert.deepEqual(errors, [])
})

test('plant and growth grow once, preserve exact words and restart on click', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 } })
  const editor = page.locator('.bio-page[contenteditable=true]').first()
  await editor.focus()
  await page.keyboard.insertText('plants garden replant growths plan')
  const cue = editor.locator('[data-picture=Growth]')
  assert.equal(await cue.count(), 0)
  await page.keyboard.type('t ')
  await settle(page)
  assert.equal(await cue.first().getAttribute('aria-pressed'), 'true')
  await page.keyboard.type('growth ')
  await settle(page)
  assert.deepEqual(await cue.allTextContents(), ['plant', 'growth'])
  const canvas = page.locator('main canvas').first()
  await page.waitForFunction(() => document.querySelector('main canvas')?.hasAttribute('data-over'))
  await cue.last().click()
  await settle(page)
  assert.equal(await canvas.getAttribute('data-over'), null)
  assert.deepEqual(errors, [])
})

test('Growth uses the selected color on both cues, including after a click', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.type('coral plant #248ace growth ')
  await settle(page)
  const colors = box.locator('[data-picture=color]')
  const cues = box.locator('[data-picture=Growth]')
  const ink = word => word.evaluate(el => el.style.getPropertyValue('--word-color'))
  assert.deepEqual(await colors.allTextContents(), ['coral', '#248ace'])
  assert.notEqual(await ink(colors.first()), await ink(colors.last()))
  for (const i of [1, 0, 1]) {
    await cues.nth(i).click()
    await settle(page)
    assert.equal(await cues.nth(i).getAttribute('aria-pressed'), 'true')
    assert.equal(await ink(cues.nth(i)), await ink(colors.nth(i)))
  }
  assert.deepEqual(errors, [])
})


test('grass and field part the same blades only as complete words', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const editor = page.locator('.bio-page[contenteditable=true]').first()
  await editor.focus()
  await page.keyboard.type('grassland fields grassy midfield gras')
  const grass = editor.locator('[data-picture=Grass]')
  assert.equal(await grass.count(), 0)
  await page.keyboard.type('s. field! hair ')
  await settle(page)
  assert.deepEqual(await grass.allTextContents(), ['grass', 'field'])
  assert.equal(await editor.locator('[data-picture=Brush]').count(), 0)
  await grass.first().click()
  await settle(page)
  assert.equal(await grass.first().getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
})

test('wheat is a field on its own and retains its color meaning before a picture', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const editor = page.locator('.bio-page').first()
  await editor.focus()
  await page.keyboard.insertText('buckwheat wheatgrass wheat plant. yellow grass. blue wheat ')
  await settle(page)
  const crop = editor.locator('[data-picture=Wheat]')
  assert.deepEqual(await crop.allTextContents(), ['wheat'])
  assert.deepEqual(await editor.locator('[data-picture=color]').allTextContents(), ['wheat', 'yellow', 'blue'])
  const ink = el => el.evaluate(e => e.style.getPropertyValue('--word-color'))
  for (const [i, scene] of [[0, 'Growth'], [1, 'Grass'], [2, 'Wheat']]) {
    const cue = editor.locator('[data-picture=' + scene + ']')
    await cue.click()
    await settle(page)
    assert.equal(await cue.getAttribute('aria-pressed'), 'true')
    assert.equal(await ink(cue), await ink(editor.locator('[data-picture=color]').nth(i)))
  }
  assert.deepEqual(errors, [])
})

test('botanical aliases select Growth and respect named and hex colors', async t => {
  const { page, errors } = await open(t, '/drop-caps', { reducedMotion: 'reduce' })
  await page.keyboard.insertText('A leaf\nForest\nPeony\nCherry blossoms\nAutumn\nBlue flower\nA #c057a8 tree\nPlant\nGrowth')
  await settle(page)
  const fields = await looks(page)
  assert.deepEqual(fields.map(f => [f.pattern, f.color, !!f.exact]), [
    ...['#4f9e3a', '#4f9e3a', '#e05a8a', '#e05a8a', '#d9702b', '#697cff', '#c057a8'].map(color => ['Growth', color, true]),
    ['Growth', '#e4484a', false], ['Growth', '#e4484a', false],
  ])
  assert.deepEqual(errors, [])
})

test('legacy cues keep intended boundaries and moonlight selects the dark house', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.insertText('Monday tea matcha tulip garden crumb goose plants growths ')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture]').allTextContents(), [])
  await page.keyboard.insertText('meadow genius chaos valentine moonlight ')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture]').evaluateAll(els => els.map(el => el.dataset.picture)), ['Grass', 'Idea', 'Insanity', 'Love', 'Moon'])
  await box.locator('[data-picture=Grass]').click()
  await box.locator('[data-picture=Moon]').click()
  await settle(page)
  assert.equal(await box.locator('[data-picture=Moon]').getAttribute('aria-pressed'), 'true')
  assert.equal(await page.locator('main').first().getAttribute('data-theme'), 'dark')
  assert.deepEqual(errors, [])
})

test('cloud keeps its own weather, legacy glyphs and explicit dyes', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.type('cloudless clou')
  const cues = box.locator('[data-picture=Cumulus]')
  assert.equal(await cues.count(), 0)
  await page.keyboard.type('dy overcast smoke steam blanket bubble foam champagne fizz pink cloud #248ace cloud ')
  await settle(page)
  assert.deepEqual(await cues.allTextContents(), ['cloudy', 'overcast', 'cloud', 'cloud'])
  assert.deepEqual(await box.locator('[data-picture=Cloud]').allTextContents(),
    ['smoke', 'steam'])
  const ink = word => word.evaluate(el => el.style.getPropertyValue('--word-color'))
  for (const i of [2, 3]) {
    await cues.nth(i).click()
    await settle(page)
    assert.equal(await cues.nth(i).getAttribute('aria-pressed'), 'true')
    assert.equal(await ink(cues.nth(i)), await ink(box.locator('[data-picture=color]').nth(i - 2)))
  }
  assert.deepEqual(errors, [])
})

test('retired fillers leave only deliberate phrases, colors and independent cues', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.insertText('Birds dance 💃 🕺 family cities greenhouse hair lake new york champagne bathroom penguins fierce stress trains movies fish coins bees taxes ')
  await settle(page)
  const cues = box.locator('[data-picture]')
  assert.deepEqual(await cues.allTextContents(), [])
  await page.keyboard.insertText('dance party, disco dancing, sea foam green, fishing, hive, tape, swim, swims, swimming, wet, ocean, brush ')
  await settle(page)
  assert.deepEqual(await cues.allTextContents(), ['dance party', 'disco', 'sea foam green', 'fishing', 'hive', 'tape', 'swim', 'swims', 'swimming', 'wet', 'ocean', 'brush'])
  assert.deepEqual(await cues.evaluateAll(els => els.map(e => e.dataset.picture)), ['Confetti', 'Disco', 'color', 'Puddle', 'Cipher', 'Slices', 'Puddle', 'Puddle', 'Puddle', 'Puddle', 'Beach', 'Brush'])
  assert.deepEqual(errors, [])
})

test('light commands leave the scene intact, bare lights select lamps and chess stays plain', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' })
  const editor = page.locator('.bio-page').first()
  await editor.focus()
  await page.keyboard.insertText('chess chesss chessboard ')
  await settle(page)
  assert.equal(await editor.locator('[data-picture]').count(), 0)
  await page.keyboard.insertText('checkerboard square grid tiles rain ')
  await settle(page)
  assert.equal(await editor.locator('[data-picture=Tiles]').count(), 4)
  await editor.locator('[data-picture=Rain]').click()
  await settle(page)
  for (const [cmd, theme] of [['turn off the lights', 'dark'], ['turn on the lights', 'light'], ['lights off', 'dark'], ['lights on', 'light']]) {
    await page.keyboard.insertText(cmd)
    await page.keyboard.press('Space')
    await settle(page)
    assert.equal(await page.locator('main').getAttribute('data-theme'), theme)
    assert.equal(await editor.locator('[data-picture=lights]').last().textContent(), cmd)
    assert.equal(await editor.locator('[data-picture=Rain]').getAttribute('aria-pressed'), 'true')
    assert.equal(await editor.locator('[data-picture=Lamps]').count(), 0)
  }
  await page.keyboard.insertText('lights, the lights')
  await page.keyboard.press('Space')
  await settle(page)
  assert.deepEqual(await editor.locator('[data-picture=Lamps]').allTextContents(), ['lights', 'the lights'])
  assert.equal(await page.locator('canvas[data-lamps]').count(), 1)
  assert.deepEqual(errors, [])
})

test('future runs forward and monster stays separate from the Basement aliases', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 }, reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.insertText('futures monstrous monster monsters memory memories time travel go back in time going back in time future techno berghain berlin basement nyc ')
  await settle(page)
  const words = box.locator('[data-picture]')
  assert.deepEqual(await words.evaluateAll(els => els.map(e => e.dataset.picture)), [
    'Monster', 'Monster', 'Time', 'Time', 'TimeBack', 'TimeBack', 'TimeBack', 'Time',
    'format', 'format', 'format', 'format',
  ])
  const canvas = page.locator('main canvas').first()
  for (const [index, reverse] of [[4, 'true'], [7, 'false']]) {
    await words.nth(index).click()
    await settle(page)
    assert.equal(await canvas.getAttribute('data-reverse'), reverse)
  }
  await words.first().click()
  await settle(page)
  assert.equal(await page.locator('main').getAttribute('data-theme'), 'dark')
  assert.deepEqual(errors, [])
})

test('create is exact and works with space, Enter, ink, selection and shared replay', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 } })
  const editor = page.locator('.bio-page[contenteditable=true]').first()
  const cues = editor.locator('[data-picture=Create]')
  await editor.focus()
  await page.keyboard.type('creat')
  assert.equal(await cues.count(), 0)
  await page.keyboard.type('e ')
  await settle(page)
  assert.equal(await cues.first().getAttribute('aria-pressed'), 'true')
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('create')
  await page.keyboard.press('Enter')
  await settle(page)
  assert.equal(await cues.first().getAttribute('aria-pressed'), 'true')
  await page.keyboard.type('creates recreate idea pink create #248ace create ')
  await settle(page)
  assert.equal(await cues.count(), 3)
  const idea = editor.locator('[data-picture=Idea]')
  await idea.click()
  assert.equal(await idea.getAttribute('aria-pressed'), 'true')
  const ink = cue => cue.evaluate(el => el.style.getPropertyValue('--word-color'))
  for (const i of [1, 2]) {
    await cues.nth(i).click()
    await settle(page)
    assert.equal(await cues.nth(i).getAttribute('aria-pressed'), 'true')
    assert.ok(await ink(cues.nth(i)))
    assert.equal(await ink(cues.nth(i)), await ink(editor.locator('[data-picture=color]').nth(i - 1)))
  }
  await page.evaluate(() => { navigator.clipboard.writeText = async link => { window.sent = link } })
  await page.getByRole('button', { name: 'copy link' }).click()
  await page.waitForFunction(() => window.sent)
  const url = new URL(await page.evaluate(() => window.sent))
  await page.goto(new URL(url.pathname + url.hash, site).href)
  const replay = page.getByRole('button', { name: 'replay' })
  await replay.waitFor()
  await replay.click()
  await page.locator('[data-picture=Create][aria-pressed=true]').last().waitFor()
  assert.deepEqual(errors, [])
})

test('wash, virus and moonlit follow ocean, monster and moonlight at whole word boundaries', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.insertText('washing-machine washes washed washs mouthwash viral antivirus viruss ')
  await settle(page)
  assert.equal(await box.locator('[data-picture=Beach], [data-picture=Monster]').count(), 0)
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('wash ')
  await box.locator('[data-picture=Beach][aria-pressed=true]').waitFor()
  await page.keyboard.insertText('ocean, ocean wave, water, rain, computer bugs, monster, virus, viruses, day, moonlit ')
  await settle(page)
  const cues = box.locator('[data-picture]')
  assert.deepEqual(await cues.evaluateAll(els => els.map(el => el.dataset.picture)),
    ['Beach', 'Beach', 'Waves', 'Puddle', 'Rain', 'Bugs', 'Monster', 'Monster', 'Monster', 'Day', 'Moon'])
  await box.locator('[data-picture=Moon]').click()
  await settle(page)
  assert.equal(await page.locator('main').first().getAttribute('data-theme'), 'dark')
  for (const i of [0, 7]) {
    await cues.nth(i).click()
    await settle(page)
    assert.equal(await cues.nth(i).getAttribute('aria-pressed'), 'true')
  }
  assert.deepEqual(errors, [])
})

test('sipping ends at punctuation and flame words share the ink of love', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  await box.focus()
  await page.keyboard.type('sipping.')
  await box.locator('[data-picture=Puddle][aria-pressed=true]').waitFor()
  await page.keyboard.insertText(' sip sips sippings drink drinking wet swim fire cold. hot. love flame flames flaming flamings ')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture=Puddle]').allTextContents(), ['sipping', 'wet', 'swim'])
  const warm = box.locator('[data-picture=Warmth]')
  assert.deepEqual(await warm.allTextContents(), ['hot', 'love', 'flame', 'flames', 'flaming'])
  assert.equal(new Set(await warm.evaluateAll(els => els.map(el => el.style.getPropertyValue('--word-color')))).size, 1)
  assert.equal(await box.locator('[data-picture=Sunset]').innerText(), 'fire')
  assert.equal(await box.locator('[data-picture=Snow]').innerText(), 'cold')
  assert.deepEqual(errors, [])
})

test('felt shares Feel at word boundaries and yields to the next scene', async t => {
  const { page, errors } = await open(t, '/word2visual', { reducedMotion: 'reduce' })
  const box = page.locator('.bio-page').first()
  const feelings = box.locator('[data-picture=Feel]')
  await box.focus()
  await page.keyboard.insertText('heartfelt felting felts unfelt ')
  await page.keyboard.type('I fel')
  await settle(page)
  assert.equal(await feelings.count(), 0)
  await page.keyboard.type('t warm. ')
  await settle(page)
  assert.equal(await feelings.first().getAttribute('aria-pressed'), 'true')
  await page.keyboard.type('I felt dizzy. ')
  await box.locator('[data-picture=Dizzy][aria-pressed=true]').waitFor()
  assert.deepEqual(await feelings.allTextContents(), ['felt', 'felt'])
  await feelings.first().click()
  await settle(page)
  assert.equal(await feelings.first().getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
})

test('blaring and loud enlarge once while flickering keeps the active symbols', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 } })
  const box = page.locator('.bio-page'), canvas = page.locator('main canvas').first()
  const row = () => canvas.getAttribute('data-row').then(Number)
  await box.focus()
  await page.keyboard.type('symbols its fans ')
  await settle(page)
  const base = await row()
  await page.keyboard.type('blaring.')
  await settle(page)
  const enlarged = await row()
  assert.ok(enlarged > base * 1.5)
  assert.equal(await canvas.getAttribute('data-pace'), '1.8')
  await box.getByRole('button', { name: 'blaring', exact: true }).click()
  await settle(page)
  assert.equal(await row(), enlarged)
  assert.ok(Number(await canvas.getAttribute('data-pace')) > 3)
  await page.keyboard.press('ControlOrMeta+End')
  await page.keyboard.type(' loud flickering ')
  await settle(page)
  assert.equal(await row(), enlarged)
  assert.equal(await canvas.getAttribute('data-flickering'), 'true')
  assert.equal(await box.locator('[data-picture=Cipher]').getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
})

test('keystroke and keystrokes select Typing only as complete words', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.type('typing, a keystroke. two keystrokes! prekeystrokesx ')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture=Typing]').allTextContents(), ['typing', 'keystroke', 'keystrokes'])
  await box.getByRole('button', { name: 'keystroke', exact: true }).click()
  assert.equal(await box.locator('[data-picture=Typing][aria-pressed=true]').innerText(), 'keystroke')
  assert.deepEqual(errors, [])
})

test('standalone hot plays Love while hot phrases keep their original cues', async t => {
  const { page, errors } = await open(t, '/word2visual')
  const box = page.locator('.bio-page')
  await box.focus()
  await page.keyboard.type('it gets hot. ')
  await box.locator('[data-picture=Warmth][aria-pressed=true]').waitFor()
  await page.keyboard.insertText('hot metal, hot heart, hot pink, hot air, hot lava, hotter, heat, cold, shot.')
  await settle(page)
  assert.deepEqual(await box.locator('[data-picture]').evaluateAll(els => els.map(e => [e.textContent, e.dataset.picture])), [
    ['hot', 'Warmth'], ['metal', 'Alloy'], ['heart', 'Warmth'], ['hot pink', 'color'],
    ['hot air', 'Updraft'], ['lava', 'Sunset'], ['heat', 'Sunset'], ['cold', 'Snow'],
  ])
  assert.deepEqual(errors, [])
})

test('silicon keeps hardware, food, board and Storm cues distinct', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 } })
  const box = page.locator('.bio-page[contenteditable=true]').first()
  const write = async text => {
    await box.focus()
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(text)
    await settle(page)
  }
  const chips = box.locator('[data-picture=Silicon]')
  await write('silicon chip, microchip, chip, processor, transistor, silicon ')
  assert.deepEqual(await chips.allTextContents(), ['silicon chip', 'microchip', 'chip', 'processor', 'transistor', 'silicon'])
  await write('CPU chipset chips microprocessor potato chip, chocolate chip, TORTILLA CHIP, corn chip ')
  assert.equal(await chips.count(), 0)
  await write('motherboard circuit board wiring voltage electricity electrical ')
  assert.deepEqual(await box.locator('[data-picture=Circuit]').allTextContents(), ['motherboard', 'circuit board', 'wiring'])
  assert.deepEqual(await box.locator('[data-picture=Storm]').allTextContents(), ['voltage', 'electricity', 'electrical'])
  await write('made of silicon sand ')
  assert.equal(await chips.getAttribute('aria-pressed'), 'true')
  assert.equal(await box.locator('[data-picture=color]').textContent(), 'sand')
  await write('pink silicon rain ')
  assert.equal(await box.locator('[data-picture=Rain]').getAttribute('aria-pressed'), 'true')
  await chips.click()
  assert.equal(await chips.getAttribute('aria-pressed'), 'true')
  assert.deepEqual(errors, [])
})

test('Turing tape keeps Code and compounds, supports ink, Enter, click and replay', async t => {
  const { page, errors } = await open(t, '/word2visual', { viewport: { width: 390, height: 800 } })
  const box = page.locator('.bio-page[contenteditable=true]').first()
  const heads = box.locator('[data-picture=Turing]')
  await box.focus()
  for (const word of ['turing', 'Turing']) for (const key of ['Space', 'Enter']) {
    await page.keyboard.press('ControlOrMeta+a')
    await page.keyboard.type(word)
    await page.keyboard.press(key)
    await settle(page)
    assert.deepEqual(await heads.allTextContents(), [word])
    assert.equal(await heads.first().getAttribute('aria-pressed'), 'true')
  }
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.insertText('machin machinery machine machines computer computers binary computer bugs field dream dreamed time time machine pink turing #248ace Turing ')
  await settle(page)
  const names = scene => box.locator('[data-picture=' + scene + ']').allTextContents()
  assert.deepEqual(await names('Code'), ['machine', 'machines', 'computer', 'computers', 'binary'])
  assert.deepEqual(await names('Bugs'), ['computer bugs'])
  assert.deepEqual(await names('Grass'), ['field'])
  assert.deepEqual(await names('Dream'), ['dream', 'dreamed'])
  assert.deepEqual(await names('Time'), ['time', 'time machine'])
  assert.deepEqual(await names('Turing'), ['turing', 'Turing'])
  const ink = cue => cue.evaluate(el => el.style.getPropertyValue('--word-color'))
  await box.locator('[data-picture=Code]').first().click()
  for (const i of [0, 1]) {
    await heads.nth(i).click()
    await settle(page)
    assert.equal(await heads.nth(i).getAttribute('aria-pressed'), 'true')
    assert.ok(await ink(heads.nth(i)))
    assert.equal(await ink(heads.nth(i)), await ink(box.locator('[data-picture=color]').nth(i)))
  }
  await box.focus()
  await page.keyboard.press('ControlOrMeta+a')
  await page.keyboard.type('Turing ')
  await settle(page)
  await page.evaluate(() => { navigator.clipboard.writeText = async link => { window.sent = link } })
  await page.getByRole('button', { name: 'copy link' }).click()
  await page.waitForFunction(() => window.sent)
  const url = new URL(await page.evaluate(() => window.sent))
  await page.goto(new URL(url.pathname + url.hash, site).href)
  const replay = page.getByRole('button', { name: 'replay' })
  await replay.waitFor()
  await replay.click()
  await page.locator('[data-picture=Turing][aria-pressed=true]').last().waitFor()
  assert.deepEqual(errors, [])
})

test('call and response uses exact Code cues and hands off to the next word', async t => {
  const { page, errors } = await open(t, '/word2visual', { colorScheme: 'dark', viewport: { width: 390, height: 800 } })
  const box = page.locator('.bio-page[contenteditable=true]').first()
  await box.focus()
  await page.keyboard.type('goose duck ducks duckling duck ducks marcos xmarco defnes defnex efendim polo xturing turings ')
  await settle(page)
  assert.equal(await box.locator('[data-picture=Code], [data-picture=Turing]').count(), 0)
  await page.keyboard.press('ControlOrMeta+a')
  const calls = ['Cat.', 'Duck duck!', 'Marco.', 'Defne?']
  const active = box.locator('[aria-pressed=true]')
  for (const text of calls) {
    await page.keyboard.type(text + ' ')
    await settle(page)
    assert.equal(await active.getAttribute('data-picture'), 'Code')
    assert.equal(await active.textContent(), text.slice(0, -1))
  }
  await page.keyboard.type('Turing ')
  await settle(page)
  assert.equal(await active.getAttribute('data-picture'), 'Turing')
  for (const text of calls) {
    await box.getByRole('button', { name: text.slice(0, -1), exact: true }).click()
    assert.equal(await active.textContent(), text.slice(0, -1))
  }
  await box.locator('[data-picture=Turing]').click()
  assert.equal(await active.getAttribute('data-picture'), 'Turing')
  assert.deepEqual(errors, [])
})

test('Turing, Binary and replies carry through to the standalone page', async t => {
  const { browser, page, errors } = await open(t)
  const rows = ['Turing', 'computer', 'cat', 'duck duck', 'marco', 'defne']
  await page.keyboard.insertText(rows.map(word => 'A ' + word + '.').join('\n'))
  await settle(page)
  const read = p => p.locator('.initial-art').evaluateAll(els => els.map(el => {
    const look = JSON.parse(el.dataset.field)
    return [el.dataset.pattern, look.motion, look.repeat || look.chars]
  }))
  const initial = await read(page)
  assert.deepEqual(initial[0], ['Turing', 'machine', '01'])
  assert.deepEqual(initial.slice(1).map(([name, , letters]) => [name, letters]),
    ['01', 'meow', 'goose', 'polo', 'efendim'].map(chars => ['Code', chars]))
  const download = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Web page' }).click()
  const offline = await browser.newPage({ offline: true })
  offline.on('pageerror', error => errors.push(error.message))
  await offline.setContent(await readFile(await (await download).path(), 'utf8'))
  await offline.locator('article canvas').first().waitFor({ timeout: 5000 })
  assert.deepEqual(await read(offline), initial)
  const canvas = offline.locator('article canvas').first()
  const frame = () => canvas.evaluate(el => el.toDataURL())
  const before = await frame()
  await canvas.hover()
  await settle(offline)
  assert.ok(before !== await frame())
  assert.deepEqual(errors, [])
})
