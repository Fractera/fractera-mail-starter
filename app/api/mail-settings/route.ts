// @api switch the mail on or off and keep its settings
import { NextRequest, NextResponse } from "next/server"
import { needNodeKey, nodeCaller, NO_STORE } from "@/lib/node-key"
import { handle } from "./mail-settings.mjs"

// DOOR mail-settings (step 2 of this element): the caller is read from its key, never from the request; the work — ./mail-settings.mjs.
export const dynamic = "force-dynamic"

const query = (req: NextRequest) => Object.fromEntries(req.nextUrl.searchParams)
const body = async (req: NextRequest) => { const b = (await req.json().catch(() => null)) as unknown; return { ...query(req), ...(b && typeof b === "object" ? b : {}) } }

export async function POST(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body: said } = await handle(await body(req), caller)
  return NextResponse.json(said, { status, headers: NO_STORE })
}
