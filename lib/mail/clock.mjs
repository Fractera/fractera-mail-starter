// EVERY TEN MINUTES (step 2.6). The one-minute clock of the element (lib/cron/runner.ts) calls this; there is no timer of its own. Nobody has a box that is on — nothing is opened, no library is loaded.
import { view } from './box.mjs'
import { isLooking, lookNow } from './look.mjs'
import { eraseGone } from './meaning.mjs'
import { callers, keepAwake, now } from './store.mjs'
import { trialTick } from './trial.mjs'

const one = (globalThis.__mailClock ??= { on: false })
/** Whose box is it time to look into. One after another: a small server reads one box at a time. → who was looked at */
export async function tick(deps = {}) {
  const env = deps.env ?? process.env, seen = []
  if (one.on) return seen
  one.on = true
  try {
    await keepAwake(env)
    for (const caller of await callers(env)) {
      try {
        const { next } = await view(caller, 'en', env)
        if (next == null || next > now() || isLooking(caller)) continue
        seen.push(caller)
        await lookNow(caller, deps)
      } catch (e) { console.warn(`[mail] the look of ${caller} broke: ${String(e?.name)} ${String(e?.code ?? '')}`) }
    }
    await trialTick(deps).catch((e) => console.warn(`[mail] the trials: ${String(e?.name)} ${String(e?.code ?? '')}`))
    // of a box that was taken away no look comes any more: its vectors are forgotten from here
    await eraseGone(env)
  } finally { one.on = false }
  return seen
}
