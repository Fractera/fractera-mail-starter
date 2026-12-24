import { join } from "node:path"
import { callerName } from "@/lib/callers/callers.mjs"
import { neighbourFetch } from "@/lib/neighbour.mjs"
import type { NodeCaller } from "@/lib/node-key"
import { createJobs } from "./jobs.mjs"
import { TOOLS } from "./tools.mjs"

// The jobs of this element's server: one keeper for the doors and the start (they are bundled apart, so it stands on globalThis). An element
// that gives no instrument keeps none and reads nothing. The rules — ./jobs.mjs.
const box = globalThis as { __elementJobs?: ReturnType<typeof createJobs> }

export function jobs(): ReturnType<typeof createJobs> {
  return (box.__elementJobs ??= createJobs({
    dir: join(process.env.SERVICE_DATA_DIR?.trim() || join(process.cwd(), "data"), "jobs"),
    tools: TOOLS,
    // «look now»: an element alone has this door; the core and a native ask by themselves
    call: async (caller, key) => {
      if (caller === "node") return
      const r = await neighbourFetch(caller, "/api/job-done", { method: "POST", body: JSON.stringify({ key }), signal: AbortSignal.timeout(10_000) })
      if (!r.ok) throw new Error(`HTTP ${r.status}`)
    },
  }))
}

export const nameOf = (caller: NodeCaller): string => callerName(caller) ?? ""

/** The server began: what a stop left in the middle goes on. */
export function resumeJobs(): void {
  if (!Object.keys(TOOLS).length) return
  const began = jobs().pump()
  if (began) console.log(`[jobs] ${began} job(s) go on after a stop`)
}
