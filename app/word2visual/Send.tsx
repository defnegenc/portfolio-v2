'use client'

import { useState } from 'react'
import { packed, type Shared } from './share'
import css from './drop.module.css'

/** The web app of scripts/submit-inbox.gs, which puts each entry in a private Google Sheet.
    It is safe to be seen: all it can do for anyone is add a row. */
const inbox = process.env.NEXT_PUBLIC_SUBMIT_INBOX ?? 'https://script.google.com/macros/s/AKfycbwHO3dPygoF2Z7yAilChPG5VQa55JVAyxdk8JypfrACkSQaZhd_5_Pb9epn-BhQGgTg1g/exec'
/** About a minute of typing, which is as long as a replay gets. The inbox has the same limit. */
const LONGEST = 1000

async function send(shared: Shared, theme: 'light' | 'dark', email: string) {
  // plain text, so the browser doesn't ask Google for permission first. No cookies, so it can't tell who this is
  const answer = await fetch(inbox, {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({ text: shared.text, email, theme, data: await packed(shared) }),
  })
  const { ok, later } = await answer.json()
  if (!ok) throw new Error(later ? 'later' : 'The inbox didn’t take it')
}

/** What happens to the writing, right beside the button that sends it. */
export default function Send({ text, entry, another }: { text: string; entry: () => [Shared, 'light' | 'dark']; another: () => void }) {
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<'' | 'failed' | 'later'>('')
  const [email, setEmail] = useState('')
  // changing it after it was sent makes it a new one
  const [sent, setSent] = useState<string>()
  const written = !!text.trim(), long = text.length > LONGEST, done = written && sent === text
  async function press(event: React.FormEvent) {
    event.preventDefault()
    const [shared, theme] = entry()
    setSending(true)
    setFailed('')
    try { await send(shared, theme, email.trim()); setSent(shared.text) }
    catch (error) { setFailed((error as Error).message === 'later' ? 'later' : 'failed') }
    finally { setSending(false) }
  }
  return <form className={css.send} data-controls onSubmit={press}>
    <p role="status">{done ? 'Sent. Thank you.'
      : long ? `That’s too long. Keep it under ${LONGEST.toLocaleString('en-US')} characters.`
      : failed === 'later' ? 'You’ve sent a lot today. Try again tomorrow.'
      : failed ? 'Couldn’t send it. Your writing is still here, so try again.'
      : 'I might use snippets of it in my videos. For credit, put your handle at the end. Your email is just so I can tell you if I use it.'}</p>
    {done ? <button type="button" onClick={another}>write another</button>
      : written && !long && <>
        <input type="email" name="email" aria-label="Your email" placeholder="your email" autoComplete="email" required maxLength={200} value={email} onChange={event => setEmail(event.target.value)} />
        <button disabled={sending}>{sending ? 'sending' : 'send'}</button>
      </>}
  </form>
}
