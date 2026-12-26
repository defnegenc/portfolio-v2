// Start the site with npm run dev and install Chromium with npx playwright install chromium.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const base = process.env.PORTFOLIO_URL ?? 'http://localhost:3000'
const projects = ['bloom', 'catching-my-drift', 'learning-et-al', 'dishcovery']

for (const mode of ['cli', 'gui']) {
  test(`${mode} terminal`, async t => {
    const browser = await chromium.launch()
    t.after(() => browser.close())
    const page = await browser.newPage()
    page.setDefaultTimeout(15000)
    const errors = []
    page.on('pageerror', error => errors.push(error.message))
    await page.route('https://**', route => route.fulfill({ body: 'External preview' }))
    await page.route('https://ipwho.is/**', route => route.fulfill({ json: { success: true, latitude: 40.7, longitude: -74, city: 'New York' } }))
    await page.route('https://api.open-meteo.com/**', route => route.fulfill({ json: { current: { weather_code: 2, wind_speed_10m: 2, is_day: 1 } } }))
    await page.addInitScript(() => {
      Object.defineProperty(window, 'speechSynthesis', { value: { cancel() {}, speak() {} } })
      sessionStorage.setItem('lab-tip-gui-closed', 'seen')
      sessionStorage.setItem('lab-tip-write', 'seen')
    })
    await page.goto(new URL('/' + mode, base).href)
    const desktop = mode === 'gui'
    const icon = page.locator('[data-icon=site]')
    if (desktop) await icon.click()
    const root = desktop ? page.frameLocator('iframe[title="Terminal"]') : page
    const input = root.locator(desktop ? '.term-only .lab-input' : '.lab-input')
    const entries = root.locator('.term-entry')
    const latest = entries.last()
    const run = async (cmd, expected) => {
      await input.fill(cmd)
      await input.press('Enter')
      if (expected) assert.match(await latest.locator('.term-out').innerText(), expected, cmd)
    }

    // the site text says you are on the side you are on
    const here = desktop ? /the CLI, and the GUI \(you are here\)\./ : /the CLI \(you are here\), and the GUI\./
    for (const cmd of ['about', 'cat about', 'cat ~/about']) await run(cmd, here)
    await run('hi', /^heyyyy$/)
    await run('Hi!', /^heyyyy$/)
    await run('hello', /type help for the tour, or ls to look around/)
    const greeting = latest.locator('.term-hint')
    assert.deepEqual(await greeting.allTextContents(), ['help', 'ls'])
    await greeting.last().click()
    assert.match(await latest.innerText(), /projects\//)
    await run('cool', /^i appreciate it$/)
    await run('ls ~/tidbits', /word-to-visual-canvas/)
    await run('cat ~/tidbits/word-to-visual-canvas', /responds to your words/)
    await run('hello | grep tour', /type help for the tour/)
    await run('echo help', /help/)
    assert.equal(await latest.locator('button').count(), 0)
    await input.fill('we')
    await input.press('Tab')
    assert.equal(await input.inputValue(), 'weather ')
    await input.press('Tab')
    await latest.getByRole('button', { name: 'rain', exact: true }).click()
    assert.equal(await input.inputValue(), 'weather rain ')
    await run('what', /type help/)
    await latest.getByRole('button', { name: 'help', exact: true }).click()
    assert.match(await latest.innerText(), /cat about-me/)
    assert.doesNotMatch(await latest.innerText(), /neofetch|pmset|caffeinate|resume|résumé/)
    await root.getByRole('button', { name: 'ls projects', exact: true }).click()
    assert.match(await latest.innerText(), /catching-my-drift/)
    await input.fill('cd projects/cat')
    await input.press('Tab')
    assert.equal(await input.inputValue(), 'cd projects/catching-my-drift/')
    await input.press('Enter')
    await run('ls', /drift-welcome.png/)
    await run('cat description-txt', /I think you mean cat description\.txt/)
    const suggestion = root.locator('.term-meant').first()
    await run('cd ../bloom')
    await suggestion.click()
    assert.match(await latest.innerText(), /catchingmydrift.com/)
    for (const folder of projects) {
      await run('cd ~/projects/' + folder)
      await run('ls description.txt', /description\.txt/)
      await run('cat description-txt', /I think you mean cat description\.txt/)
      await latest.locator('.term-meant').click()
      assert.ok((await latest.locator('.cat-doc').innerText()).length > 20)
      assert.ok((await latest.innerText()).includes('~/projects/' + folder + '/description.txt'))
    }
    await run('cd ~/projects/catching-my-drift')
    await run('cat site.url', /catchingmydrift.com/)
    await run('cat ../dishcovery/case-study.url', /project\/dishcovery/)
    await run('imgcat drift-welcome.png')
    await latest.locator('img').evaluate(image => image.decode())
    await input.fill('pwd')
    await input.press('Control+c')
    if (desktop) {
      await page.locator('.desk-terminal').waitFor({ state: 'hidden' })
      await icon.click()
    } else await page.locator('.lab-work .lab-input').waitFor()
    assert.equal(await input.inputValue(), 'pwd')
    await input.press('Enter')
    assert.match(await latest.innerText(), /Defne-Portfolio\/projects\/catching-my-drift/)
    await input.press('ArrowUp')
    assert.equal(await input.inputValue(), 'pwd')
    await run('cd ~')
    for (const laugh of ['lmao', 'lmaoo', 'lmaooo', 'LMAOOOO!']) {
      await run(laugh, /^ik I'm pretty funny$/)
    }
    for (const [cmd, expected] of [
      ['ls projects | wc -l', /4/], ['ls -a', /\.secret/], ['ls -R', /description.txt/],
      ['tree -L 3', /drift-welcome.png/], ['cat about-me | grep Istanbul', /Istanbul/],
      ['cat about-me', /I grew up in Istanbul, Turkey\.[\s\S]*play more with our software\.$/],
      ['about-me', /Istanbul[\s\S]*play more with our software\.$/],
      ['cat about', /^As a chronic weather checker[\s\S]*two versions[\s\S]*not its final interface!\)[\s\S]*AI’s GUI\?$/], ['about', /two versions/], ['ls', /about\s+about-me/], ['git log', /messy word dumps/],
      ['git status', /working tree clean/], ['neofetch', /Stanford[\s\S]*4 projects, 4 tidbits/],
      ['weather rain night', /make it rain/], ['weather', /night/],
      ['curl wttr.in', /night/], ['weather --reset', /back to your weather/],
      ['pmset displaysleepnow', /asleep/], ['caffeinate -d', /awake/],
      ['whoami', /defne/], ['who', /ttys/], ['date', /\d{4}/], ['finger', /Login/],
      ['echo $USER', /defne/], ['uname', /Darwin/], ['hostname', /defne.io/],
      ['cal', /Su Mo Tu/], ['uptime', /Istanbul/], ['which ls', /bin\/ls/],
      ['env', /USER/], ['ps', /PID/], ['ping localhost', /0.0% packet loss/],
      ['ssh localhost', /already here/], ['sudo ls', /sudoers/], ['vim .secret', /readonly/],
      ['cowsay hi', /hi/], ['lolcat hi', /hi/], ['say hi'], ['history', /cowsay hi/],
    ]) await run(cmd, expected)

    const accent = () => root.locator(desktop ? '.lab-floating' : '.root-frame')
      .evaluate((el, key) => el.style.getPropertyValue(key), desktop ? '--terminal-accent' : '--award')
    await run('weather rain day', /make it rain/)
    let previous = await accent()
    for (let i = 0; i < 6; i++) {
      await run('weather rain', /make it rain/)
      const current = await accent()
      assert.notEqual(current, previous, 'Repeated rain should change the palette')
      previous = current
    }
    await run('weather', /Rain/)
    await run('weather --reset')
    // the secret words open a canvas quietly and keep its color
    const before = await accent()
    for (const word of ['puddle', 'Water', 'droplets', 'tin foil', 'crinkled', 'northern lights', 'sky']) {
      await run(word)
      assert.match(await latest.innerText(), new RegExp(word + '$'))
      assert.equal(await accent(), before, word)
    }
    await run('drop', /command not found/)
    await run('help')
    assert.doesNotMatch(await latest.innerText(), /puddle|foil|aurora/)
    await run('weather --reset', /back to your weather/)
    await run('clear')
    assert.equal(await entries.count(), 0)
    await run('weather --pick')
    await page.locator(desktop ? '.sheet' : '.wt-body').waitFor()
    if (desktop) {
      await page.getByText('Done', { exact: true }).click()
      await icon.click()
    } else await input.press('Escape')
    await run('mail')
    await root.locator('form textarea').waitFor()
    await page.keyboard.press('Escape')
    if (!desktop) {
      // projects take the canvas's place, right away, and hand the keys back when they close
      const open = root.locator('.lab-fill')
      await run('open projects/dishcovery')
      await open.getByRole('heading', { name: 'Dishcovery' }).waitFor()
      assert.equal(await root.locator('.retro-win').count(), 0)
      await page.keyboard.press('n')
      await open.getByRole('heading', { name: 'Word-to-Visual Canvas' }).waitFor()
      await page.keyboard.press('q')
      await open.waitFor({ state: 'detached' })
      const row = root.locator('[data-slug=bloom]')
      await row.click()
      assert.equal(await row.getAttribute('aria-current'), 'true')
      await row.click()
      assert.equal(await open.count(), 0)
    }
    for (const [cmd, url] of [['resume', '/defne-genc-resume.pdf'], ...desktop ? [['open projects/dishcovery', '/project/dishcovery']] : []]) {
      await run(cmd)
      const frame = root.locator('.retro-frame')
      assert.equal((await frame.getAttribute('src')).split('#')[0], url)
      await input.press('Escape')
      assert.ok(await frame.isVisible())
      await root.locator('.retro-win:has(.retro-frame) .window-close').click()
      await frame.waitFor({ state: 'detached' })
    }
    if (desktop) {
      await run('cd projects/catching-my-drift')
      await run('open .')
      await page.locator('.folder').getByText('Description', { exact: true }).waitFor()
      await page.getByRole('button', { name: 'Close Catching My Drift' }).click()
    }
    await run('exit')
    await page.locator(desktop ? '.desk-terminal' : '.lab-results').waitFor({ state: 'detached' })
    assert.deepEqual(errors, [])
  })
}

test('compact CLI keeps command history inside the project column', async t => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1360, height: 850 } })
  page.setDefaultTimeout(10000)
  await page.addInitScript(() => {
    sessionStorage.setItem('lab-tip-gui-closed', 'seen')
    sessionStorage.setItem('lab-tip-write', 'seen')
  })
  await page.route('https://**', route => route.abort())
  await page.goto(new URL('/cli', base).href)
  const input = page.locator('.lab-input')
  const history = page.locator('.lab-history')
  const prompt = page.getByRole('region', { name: 'Command line' })
  const bio = page.locator('.lab-intro')
  await input.waitFor()
  await page.evaluate(() => document.fonts.ready)
  const before = [await bio.boundingBox(), await prompt.boundingBox()]
  await input.fill('help')
  await input.press('Enter')
  await history.locator('.help-cmd').first().waitFor()
  assert.equal(await page.locator('.lab-floating').count(), 0)
  const back = history.locator('.lab-return')
  const box = async locator => {
    const { y, height } = await locator.boundingBox()
    return { top: y, bottom: y + height }
  }
  const last = history.locator('.term-entry').last()
  const column = await box(history)
  let shown = await box(last)
  assert.ok(shown.top >= (await box(back)).bottom - 1 && shown.bottom <= column.bottom + 1, 'help fits without scrolling')
  await input.fill('whoami')
  await input.press('Enter')
  shown = await box(last)
  assert.ok(Math.abs(shown.bottom - column.bottom) < 2, 'new output ends at the prompt')
  assert.ok((await box(history.locator('.help-more'))).top > (await box(back)).bottom, 'the output before it stays in view')
  assert.deepEqual([await bio.boundingBox(), await prompt.boundingBox()], before)
  await input.fill('pwd')
  await input.press('Control+c')
  await history.locator('.term-log').waitFor({ state: 'detached' })
  assert.equal(await input.inputValue(), 'pwd')
  await input.press('Enter')
  assert.match(await history.locator('.term-entry').last().innerText(), /Defne-Portfolio/)
  const files = history.getByRole('button', { name: /View Bloom/ })
  await page.getByRole('button', { name: 'back to projects' }).click()
  await files.click({ trial: true })
  await input.fill('help')
  await input.press('Enter')
  await page.keyboard.press('Escape')
  await files.click({ trial: true })
})

test('on a phone, projects and the about text take turns', async t => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 390, height: 664 }, isMobile: true, hasTouch: true })
  await page.goto(base)
  const [projects, about] = await page.locator('.lab-halves button').all()
  await page.locator('[data-slug=bloom]').waitFor()
  assert.equal(await page.locator('.lab-story').isVisible(), false)
  const top = (await projects.boundingBox()).y
  await about.tap()
  await page.locator('.lab-story').waitFor()
  assert.equal(await page.locator('[data-slug=bloom]').isVisible(), false)
  assert.equal((await projects.boundingBox()).y, top)
  // an answer brings the lists back, since it shows under them
  await page.locator('.lab-input').fill('whoami')
  await page.locator('.lab-input').press('Enter')
  await page.locator('.lab-results').waitFor()
  assert.equal(await projects.getAttribute('aria-pressed'), 'true')
})
