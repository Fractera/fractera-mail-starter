// @api take a job for an instrument that this element gives
import { NextRequest, NextResponse } from "next/server"
import { jobs, nameOf } from "@/lib/jobs/here"
import { needNodeKey, nodeCaller, NO_STORE } from "@/lib/node-key"

// DOOR jobs (core step 1011-4): `POST { tool, key, input, lang? }` → the job, the same key is the same job (another input under it — 409); a tool may
// have the door wait for its end some seconds; `GET` → the instruments this element
// gives. A caller of this node only, by its key; its name comes from the key, never from the body. The rules — lib/jobs/jobs.mjs.
export const dynamic = "force-dynamic"

export async function GET(req: NextRequest) {
  if (!nodeCaller(req.headers.get("x-node-key"))) return needNodeKey()
  return NextResponse.json({ ok: true, tools: jobs().names() }, { headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const input = (await req.json().catch(() => null)) as unknown
  const { status, body } = await jobs().take(nameOf(caller), input)
  return NextResponse.json(body, { status, headers: NO_STORE })
}
