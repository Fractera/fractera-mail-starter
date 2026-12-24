// ONE THOUGHT ABOUT A LETTER (core step 1011-7), where code cannot know: does our letter sell something (`mail-out`), may a stranger's letter be an answer we wait for (`mail-in`). A bare call of the
// core by the pack's name — no tools, a form to fill in; the core chooses the model, on this node's own account. The core is silent or has no such pack — null, and nothing leans on it.
import { coreUrlOf } from '../neighbour.mjs'

export async function think(pack, input, { env = process.env } = {}) {
  const core = coreUrlOf(env), own = String(env.SETTINGS_SECRET ?? '').trim()
  if (!core || !own) return null
  try {
    const r = await fetch(`${core}/api/agents/decide`, { method: 'POST', headers: { 'X-Node-Key': own, 'Content-Type': 'application/json' }, body: JSON.stringify({ pack, input: input.slice(0, 18_000) }), signal: AbortSignal.timeout(110_000) })
    const b = await r.json().catch(() => null)
    return b?.ok && b.decision && typeof b.decision === 'object' ? b.decision : null
  } catch { return null }
}
