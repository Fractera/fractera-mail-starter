// THE ONE FILE THERE WAS (step 10.4): the version before the base kept a box in `mail/<caller>/box.json` of the element's data folder. Read once, at the first call of the base in the life of a server (store.mjs, `bring`): it becomes a
// row, and the file is named `box.json.moved`: a version that was rolled back gets its box again by one rename. The second start finds no `box.json`. A box that is taken away takes this file too. 🔒 One that cannot be read stays where it is, and the log names its caller alone.
import { existsSync, readdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join } from 'node:path'

/** @returns {{ caller: string, address: string, account: any, at: number, moved: () => void }[]} */
export function oldBoxes(env = process.env) {
  const root = env.SERVICE_DATA_DIR ? join(/*turbopackIgnore: true*/ env.SERVICE_DATA_DIR, 'mail') : null
  if (!root || !existsSync(root)) return []
  return readdirSync(root, { withFileTypes: true }).filter((d) => d.isDirectory()).flatMap(({ name: caller }) => {
    const file = join(root, caller, 'box.json')
    if (!existsSync(file)) return []
    try {
      const { address, ...account } = JSON.parse(readFileSync(file, 'utf8'))
      if (typeof address !== 'string' || !address.includes('@') || !account.imap?.host || !account.since) throw new Error('no box')
      return [{ caller, address, account, at: Number.isInteger(account.at) ? account.at : Math.floor(Date.now() / 1000), moved: () => renameSync(file, `${file}.moved`) }]
    } catch { console.warn(`[mail] the old file of the box of ${caller} cannot be read: it stays, and its box is to be connected again`); return [] }
  })
}
/** The person's box is gone: the address does not stay in the file that was moved. */
export const dropMoved = (caller, env = process.env) => { if (env.SERVICE_DATA_DIR) rmSync(join(/*turbopackIgnore: true*/ env.SERVICE_DATA_DIR, 'mail', caller, 'box.json.moved'), { force: true }) }
