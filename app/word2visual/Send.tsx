'use client'

import { useState } from 'react'
import { packed, type Shared } from './share'
import css from './drop.module.css'

/** About a minute of typing, which is as long as a replay gets. The inbox has the same limit. */
const LONGEST = 1000

async function send(shared: Shared, theme: 'light' | 'dark') {
  const answer = await fetch('/api/submit', {
    method: 'POST', signal: AbortSignal.timeout(40_000),
    body: JSON.stringify({ text: shared.text, theme, data: await packed(shared) }),
  })
  const { ok, later } = await answer.json()
  if (!ok) throw new Error(later ? 'later' : 'The inbox didn’t take it')
}

/** What happens to the writing, right beside the button that sends it. */
export default function Send({ text, entry, another }: { text: string; entry: () => [Shared, 'light' | 'dark']; another: () => void }) {
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState<'' | 'failed' | 'later'>('')
  // changing it after it was sent makes it a new one
  const [sent, setSent] = useState<string>()
  const written = !!text.trim(), long = text.length > LONGEST, done = written && sent === text
  async function press() {
    const [shared, theme] = entry()
    setSending(true)
    setFailed('')
    try { await send(shared, theme); setSent(shared.text) }
    catch (error) { setFailed((error as Error).message === 'later' ? 'later' : 'failed') }
    finally { setSending(false) }
  }
  return <div className={css.send} data-controls>
    <p role="status">{done ? 'Sent. Thank you.'
      : long ? `That’s too long. Keep it under ${LONGEST.toLocaleString('en-US')} characters.`
      : failed === 'later' ? 'You’ve sent a lot today. Try again tomorrow.'
      : failed ? 'Couldn’t send it. Your writing is still here, so try again.'
      : 'I might use snippets of it in my videos. It’s anonymous, unless you put your handle at the end for credit.'}</p>
    {done ? <button onClick={another}>write another</button>
      : written && !long && <button disabled={sending} onClick={press}>{sending ? 'sending' : 'send'}</button>}
  </div>
}
