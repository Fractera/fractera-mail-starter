import { branchChild, wordsIn } from '@/lib/page-tree'
import { brand } from '@/lib/brand'
import { fillSite, snippetResponse } from '@/lib/snippet/page-snippet'

// The snippet of a page of the second level, drawn at the first request, like that of a child.
export const revalidate = 300
export const dynamicParams = true
export function generateStaticParams() {
  return []
}
export async function GET(_req: Request, ctx: { params: Promise<{ lang: string; slug: string; page: string }> }) {
  const { lang, slug, page: name } = await ctx.params
  const page = branchChild(['(publicLayer)'], `${slug}/${name}`)
  if (!page) return new Response('Not found', { status: 404 })
  const w = wordsIn(page, lang), site = brand().name
  return snippetResponse(fillSite(w.title, site), fillSite(w.description, site))
}
