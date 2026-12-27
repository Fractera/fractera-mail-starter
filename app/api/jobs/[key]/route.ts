// @api say how one job goes, or stop it
import { NextRequest, NextResponse } from "next/server"
import { jobs, nameOf } from "@/lib/jobs/here"
import { needNodeKey, nodeCaller, NO_STORE } from "@/lib/node-key"

// DOOR jobs/<key> (core step 1011-4): GET — how the caller's own job goes; DELETE — it is stopped. Another caller's key is «no such job».
export const dynamic = "force-dynamic"

type Ctx = { params: Promise<{ key: string }> }

export async function GET(req: NextRequest, { params }: Ctx) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body } = await jobs().see(nameOf(caller), (await params).key)
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function DELETE(req: NextRequest, { params }: Ctx) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const me = nameOf(caller), { key } = await params, { status, body } = await jobs().see(me, key, jobs().stop(me, key))
  return NextResponse.json(body, { status, headers: NO_STORE })
}
