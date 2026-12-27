// The work of the door /api/mail-topics (screen 28): GET — the mail by topics and states; POST { name } — a topic of the person's own.
import { callerName } from '../../../lib/callers/callers.mjs'
import { door, refuse } from '../../../lib/mail/box.mjs'
import { topics } from '../../../lib/mail/lists.mjs'
import { ownTopics, readBox, teach } from '../../../lib/mail/store.mjs'
import { langOf, wordsOf } from '../../../lib/mail/words.mjs'

async function work(input, caller, { method = 'GET', env = process.env } = {}) {
  const me = callerName(caller), box = await readBox(me, env), lang = langOf(input?.lang ?? box?.lang)
  if (!box) return refuse(404, 'no_box', lang)
  if (method === 'POST') {
    const name = typeof input?.name === 'string' ? input.name.replace(/[\s/\\*%",=|>]+/g, ' ').trim() : '', own = await ownTopics(me, env), w = wordsOf(box.lang)
    if (!name || name.length > 40 || own.length >= 20 || [...own.map((t) => t.name), ...Object.values(w.topics), ...Object.values(w.states)].some((n) => n.toLowerCase() === name.toLowerCase())) return refuse(422, 'bad_input', lang, 'name')
    await teach(me, { id: `c${Math.max(0, ...own.map((t) => Number(t.id.slice(1)))) + 1}`, sort: 'topic', body: { name } }, env)
  }
  return { status: 200, body: await topics(me, lang, env) }
}
export const handle = door(work)
