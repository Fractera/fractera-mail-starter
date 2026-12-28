// @api give one picture of the working document from the data folder
import { readFile } from "node:fs/promises"
import { join } from "node:path"
import { documentDir } from "@/app/[lang]/(publicLayer)/_widgets/static/widget-static-mail-page/words"

// A picture of the working document (step 11): it lies beside the document in the data folder, outside git. A picture of a page that is open, so it is open too; one name of a file and nothing else is taken.
export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params, dir = documentDir()
  const bytes = dir && /^[a-z0-9-]+\.webp$/.test(file) ? await readFile(join(/*turbopackIgnore: true*/ dir, "gallery", file)).catch(() => null) : null
  return bytes ? new Response(new Uint8Array(bytes), { headers: { "Content-Type": "image/webp", "Cache-Control": "public, max-age=86400" } }) : new Response("Not found", { status: 404 })
}
