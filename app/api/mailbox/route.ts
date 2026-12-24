// @api name the mailbox your letters go from, or ask whether it is alive
import { NextRequest, NextResponse } from "next/server"
import { needNodeKey, nodeCaller, NO_STORE } from "@/lib/node-key"
import { name, state } from "./mailbox.mjs"

// DOOR mailbox (core step 1011-7): `POST { address, name? }` — the caller's own box, its servers are found by the address; `GET` — is it alive this minute. The password never comes
// here: a refusal carries the window in which the person types it. The work — ./mailbox.mjs.
export const dynamic = "force-dynamic"

const langOf = (req: NextRequest) => (/^[a-z]{2}$/.test(req.nextUrl.searchParams.get("lang") ?? "") ? (req.nextUrl.searchParams.get("lang") as string) : "en")

export async function GET(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const { status, body } = await state(caller, { lang: langOf(req) })
  return NextResponse.json(body, { status, headers: NO_STORE })
}

export async function POST(req: NextRequest) {
  const caller = nodeCaller(req.headers.get("x-node-key"))
  if (!caller) return needNodeKey()
  const input = (await req.json().catch(() => null)) as unknown
  const { status, body } = await name(input, caller, { lang: langOf(req) })
  return NextResponse.json(body, { status, headers: NO_STORE })
}
