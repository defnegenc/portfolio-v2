/* What defne.io/submit sends to. It stands in front of the inbox script, whose
   address and password are only known here (SUBMIT_INBOX and SUBMIT_SECRET in
   Vercel). The script needs to know how much each visitor has sent, but not who
   they are, so it gets a code that can't be turned back into an address and is
   a different one each day. */
import { createHmac } from 'node:crypto'

const MOST = 30_000

/** The visitor's address. A home gets a whole block of the long kind, so only the block counts. */
export function visitor(address) {
  if (!address.includes(':') || address.includes('.')) return address.split(':').pop()
  const [start, end] = address.toLowerCase().split('::').map(half => half ? half.split(':') : [])
  const groups = end ? [...start, ...Array(Math.max(0, 8 - start.length - end.length)).fill('0'), ...end] : start
  return groups.slice(0, 4).map(group => group.replace(/^0+(?=.)/, '')).join(':')
}

const answer = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })

export async function POST(request) {
  const { SUBMIT_INBOX: inbox, SUBMIT_SECRET: secret } = process.env
  // Vercel writes this header itself, so a visitor can't make one up
  const address = request.headers.get('x-vercel-forwarded-for')?.split(',')[0].trim()
  if (!inbox || !secret || !address) return answer({ ok: false }, 503)
  // only from the page itself, so other sites can't make their visitors send things
  const site = request.headers.get('sec-fetch-site') ?? (request.headers.get('origin') === new URL(request.url).origin ? 'same-origin' : 'unknown')
  if (site !== 'same-origin') return answer({ ok: false }, 403)
  try {
    const body = await request.text()
    if (body.length > MOST) return answer({ ok: false }, 413)
    const { text, theme, data } = JSON.parse(body)
    const day = new Date().toISOString().slice(0, 10)
    const from = createHmac('sha256', secret).update(day + ' ' + visitor(address)).digest('hex')
    const reply = await fetch(inbox, { method: 'POST', body: JSON.stringify({ secret, from, text, theme, data }), signal: AbortSignal.timeout(25_000) })
    const { ok, later } = await reply.json()
    return answer({ ok: ok === true, later: later === true }, ok ? 200 : later ? 429 : 400)
  } catch {
    return answer({ ok: false }, 502)
  }
}
