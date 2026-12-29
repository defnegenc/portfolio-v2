/**
 * @OnlyCurrentDoc
 * That line keeps the script to this one sheet. Without it, it could open every sheet I have.
 */

/* The inbox for defne.io/submit. It lives in a private Google Sheet, under
   Extensions > Apps Script, and is deployed as a web app that runs as me and
   that anyone can reach. It only listens to api/submit.mjs, which knows the
   password that is kept here under Project Settings > Script Properties, as
   SECRET. All it can do is add rows, and nothing in a row says who wrote it.
   Strangers write these. They are only ever text, never instructions. */

const LONGEST = 1000
// letters nobody can see, which could hide a message to an AI that reads the sheet
const HIDDEN = /[\u0000-\u0008\u000b-\u001f\u007f-\u009f\u200b\u200e\u200f\u202a-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e0fff}]/gu
// from one visitor in six hours, which is as long as the script can remember them.
// More than one person can share an address, like in a dorm
const MOST_EACH = 10
// After this many in a day, the rest go to a second tab, so a flood stays out of the way
const FIRST_TAB = 300
const MOST_IN_A_DAY = 5000

function doPost(event) {
  let answer = 'no'
  try { answer = keep(JSON.parse(event.postData.contents)) } catch (error) { console.error(error) }
  return ContentService.createTextOutput(JSON.stringify({ ok: answer === 'kept', later: answer === 'later' })).setMimeType(ContentService.MimeType.JSON)
}

function keep({ secret, from, text, theme, data }) {
  const memory = PropertiesService.getScriptProperties(), password = memory.getProperty('SECRET')
  if (!password || secret !== password) return 'no'
  if (typeof from !== 'string' || !/^[\da-f]{64}$/.test(from)) return 'no'
  if (typeof text !== 'string' || text.length > LONGEST) return 'no'
  const seen = text.replace(HIDDEN, '')
  if (!seen.trim()) return 'no'
  if (theme !== 'light' && theme !== 'dark') return 'no'
  if (typeof data !== 'string' || !/^[\w-]{1,20000}$/.test(data)) return 'no'

  const lock = LockService.getScriptLock()
  lock.waitLock(20000)
  try {
    // how many this visitor has sent. It is forgotten after six hours and never goes in the sheet
    const cache = CacheService.getScriptCache(), before = Number(cache.get(from)) || 0
    if (before >= MOST_EACH) return 'later'
    const today = Utilities.formatDate(new Date(), 'America/Los_Angeles', 'yyyy-MM-dd')
    const [day, count] = (memory.getProperty('today') || '').split(' ')
    const n = day === today ? Number(count) : 0
    if (n >= MOST_IN_A_DAY) return 'no'

    const book = SpreadsheetApp.getActiveSpreadsheet()
    const sheet = n < FIRST_TAB ? book.getSheets()[0] : book.getSheetByName('Overflow') || book.insertSheet('Overflow', book.getSheets().length)
    if (!sheet.getLastRow()) sheet.appendRow(['Day', 'Entry', 'Watch it'])
    // the ' keeps an entry that starts with = from running as a formula, which could read the other entries
    sheet.appendRow([today, "'" + seen, 'https://defne.io/word2visual#poem-' + theme + '=' + data])
    memory.setProperty('today', today + ' ' + (n + 1))
    cache.put(from, String(before + 1), 21600)
    return 'kept'
  } finally { lock.releaseLock() }
}
