/**
 * @OnlyCurrentDoc
 * That line keeps the script to this one sheet. Without it, it could open every sheet I have.
 */

/* The inbox for defne.io/submit. It lives in a private Google Sheet, under
   Extensions > Apps Script, and is deployed as a web app that runs as me and
   that anyone can reach. It can only add rows. Google doesn't tell a script
   who is sending. The email is only what somebody typed, and nobody checked it.
   Strangers write these. They are only ever text, never instructions. */

const LONGEST = 1000
// from one email in six hours, which is as long as the script can remember it
const MOST_EACH = 5
// letters nobody can see, which could hide a message to an AI that reads the sheet
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e0fff}]/gu
// After this many in a day, the rest go to a second tab. A flood then stays out of the
// way, and what other people send that day is still kept
const FIRST_TAB = 300
// The sheet has to end somewhere. Someone who keeps at it can still get here, since a
// script can't tell visitors apart. Only something in front of it can limit each of them
const MOST_IN_A_DAY = 5000

function doPost(event) {
  let answer = 'no'
  try { answer = keep(JSON.parse(event.postData.contents)) } catch (error) { console.error(error) }
  return ContentService.createTextOutput(JSON.stringify({ ok: answer === 'kept', later: answer === 'later' })).setMimeType(ContentService.MimeType.JSON)
}

function keep({ text, email, theme, data }) {
  if (typeof text !== 'string' || text.length > LONGEST) return 'no'
  const seen = text.replace(HIDDEN, '')
  if (!seen.trim()) return 'no'
  if (theme !== 'light' && theme !== 'dark') return 'no'
  if (typeof data !== 'string' || !/^[\w-]{1,20000}$/.test(data)) return 'no'

  if (typeof email !== 'string' || email.length > 200 || !/^[\w.%+-]+@[a-z\d-]+(\.[a-z\d-]+)+$/i.test(email)) return 'no'
  // me+1@ and me+2@ are the same person
  const from = 'from ' + email.toLowerCase().replace(/\+.*@/, '@')

  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    const today = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd')
    const memory = PropertiesService.getScriptProperties()
    const [day, count] = (memory.getProperty('today') || '').split(' ')
    const n = day === today ? Number(count) : 0
    if (n >= MOST_IN_A_DAY) return 'no'
    const cache = CacheService.getScriptCache(), before = Number(cache.get(from)) || 0
    if (before >= MOST_EACH) return 'later'

    const book = SpreadsheetApp.getActiveSpreadsheet()
    const sheet = n < FIRST_TAB ? book.getSheets()[0] : book.getSheetByName('Overflow') || book.insertSheet('Overflow', book.getSheets().length)
    if (!sheet.getLastRow()) sheet.appendRow(['Day', 'Entry', 'Watch it', 'Email'])
    // the ' keeps an entry that starts with = from running as a formula, which could read the other entries
    sheet.appendRow([today, "'" + seen, 'https://defne.io/word2visual#poem-' + theme + '=' + data, "'" + email])
    memory.setProperty('today', today + ' ' + (n + 1))
    cache.put(from, String(before + 1), 21600)
    return 'kept'
  } finally { lock.releaseLock() }
}
