// @api name the caller's mailbox, sign in, tell its state
import { NextRequest, NextResponse } from "next/server"
import { needNodeKey, nodeCaller, NO_STORE } from "@/lib/node-key"
import { handle, state } from "./mailbox.mjs"

// DOOR mailbox (step 2 of this element): the caller is read from its key, never from the request; the work — ./mailbox.mjs.
export const dynamic = "force-dynamic"

const query = (req: NextRequest) => Object.fromEntries(req.nextUrl.searchParams)
const body = async (req: NextRequest) => { const b = (await req.json().catch(() => null)) as unknown; return { ...query(req), ...(b && typeof b === "object" ? b : {}) } }

export async function GET(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body: said } = await state(caller, req.nextUrl.searchParams.get("lang"))
  return NextResponse.json(said, { status, headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body: said } = await handle(await body(req), caller)
  return NextResponse.json(said, { status, headers: NO_STORE })
}
