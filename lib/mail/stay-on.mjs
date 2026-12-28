// A BOX THAT IS ON KEEPS THE ELEMENT AWAKE (step 12; the core's step 1030). The mail is asleep until a call, and an update of the node puts such an element to sleep at the install: a box that is on would be read no more. So while any
// caller has one, `stay-on.json` { "why" } stands in the element's data folder; the core reads it at the install, a person's «off» is above it. Called by the one writer of the boxes (store.mjs) and by the clock, whose first passage
// is the start of the process. 🔒 A silent base says nothing of the boxes: the file stays as it was. No word of a box is in it.
import { existsSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

export const STAY_ON = 'stay-on.json'
// one after another, for the doors and the clock are bundled apart and live in one process: the last to write has read the base last
const line = (globalThis.__mailStayOn ??= { tail: Promise.resolve() })

/** @param {(env: NodeJS.ProcessEnv) => Promise<boolean>} anyOn is there a box that is on @param {NodeJS.ProcessEnv} env It never breaks the work that called it. */
export function stayOn(anyOn, env) {
  const root = String(env.SERVICE_DATA_DIR ?? '').trim()
  if (!root) return Promise.resolve()
  return (line.tail = line.tail.then(async () => {
    const on = await anyOn(env), file = join(/*turbopackIgnore: true*/ root, STAY_ON), there = existsSync(file)
    if (!on) { if (there) rmSync(file, { force: true }) } else if (!there) { writeFileSync(`${file}.tmp`, `${JSON.stringify({ why: 'a connected mailbox is being read' })}\n`); renameSync(`${file}.tmp`, file) }
  }).catch((e) => console.warn(`[mail] ${STAY_ON} stays as it was: ${String(e?.name)} ${String(e?.code ?? '')}`)))
}
