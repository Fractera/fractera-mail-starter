// @api the rules of the mail: which letters go under which label
import { NextRequest, NextResponse } from "next/server"
import { needNodeKey, nodeCaller, NO_STORE } from "@/lib/node-key"
import { handle } from "./mail-rules.mjs"

// DOOR mail-rules (step 6 of this element): the caller is read from its key, never from the request; the work — ./mail-rules.mjs.
export const dynamic = "force-dynamic"

const query = (req: NextRequest) => Object.fromEntries(req.nextUrl.searchParams)
const body = async (req: NextRequest) => { const b = (await req.json().catch(() => null)) as unknown; return { ...query(req), ...(b && typeof b === "object" ? b : {}) } }

export async function GET(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body: said } = await handle(query(req), caller, { method: "GET" })
  return NextResponse.json(said, { status, headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body: said } = await handle(await body(req), caller, { method: "POST" })
  return NextResponse.json(said, { status, headers: NO_STORE })
}

export async function DELETE(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body: said } = await handle(await body(req), caller, { method: "DELETE" })
  return NextResponse.json(said, { status, headers: NO_STORE })
}
