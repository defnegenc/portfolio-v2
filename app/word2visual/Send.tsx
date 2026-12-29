'use client'

import { useState } from 'react'
import { packed, type Shared } from './share'
import css from './drop.module.css'

/** The web app of scripts/submit-inbox.gs, which puts each entry in a private Google Sheet.
    It is safe to be seen: all it can do for anyone is add a row. */
const inbox = process.env.NEXT_PUBLIC_SUBMIT_INBOX ?? 'https://script.google.com/macros/s/AKfycbwHO3dPygoF2Z7yAilChPG5VQa55JVAyxdk8JypfrACkSQaZhd_5_Pb9epn-BhQGgTg1g/exec'
/** About a minute of typing, which is as long as a replay gets. The inbox has the same limit. */
const LONGEST = 1000

async function send(shared: Shared, theme: 'light' | 'dark') {
  // plain text, so the browser doesn't ask Google for permission first. No cookies, so it can't tell who this is
  const answer = await fetch(inbox, {
    method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(30_000),
    body: JSON.stringify({ text: shared.text, theme, data: await packed(shared) }),
  })
  if (!(await answer.json()).ok) throw new Error('The inbox didn’t take it')
}

/** What happens to the writing, right beside the button that sends it. */
export default function Send({ text, entry, another }: { text: string; entry: () => [Shared, 'light' | 'dark']; another: () => void }) {
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)
  // changing it after it was sent makes it a new one
  const [sent, setSent] = useState<string>()
  const written = !!text.trim(), long = text.length > LONGEST, done = written && sent === text
  async function press() {
    const [shared, theme] = entry()
    setSending(true)
    setFailed(false)
    try { await send(shared, theme); setSent(shared.text) }
    catch { setFailed(true) }
    finally { setSending(false) }
  }
  return <div className={css.send} data-controls>
    <p role="status">{done ? 'Sent. Thank you.'
      : long ? `That’s too long. Keep it under ${LONGEST.toLocaleString('en-US')} characters.`
      : failed ? 'Couldn’t send it. Your writing is still here, so try again.'
      : 'I might use snippets of it in my videos. It’s anonymous, unless you put your handle at the end for credit.'}</p>
    {done ? <button onClick={another}>write another</button>
      : written && !long && <button disabled={sending} onClick={press}>{sending ? 'sending' : 'send'}</button>}
  </div>
}
