import { markdownRoute } from '@/lib/aio/md-route'

// The Markdown twin of a page of the second level (for agents).
export const revalidate = 300
export const dynamicParams = true
export function generateStaticParams() {
  return []
}
export async function GET(req: Request, ctx: { params: Promise<{ lang: string; slug: string; page: string }> }) {
  const { lang, slug, page } = await ctx.params
  return markdownRoute(`/${slug}/${page}`).GET(req, { params: Promise.resolve({ lang }) })
}
