import { childRoute } from '@/lib/branch-page'
import { guideMetadata } from '../../_libs/guide'
import { WIDGETS } from '../../_widgets'

// The second level of the public branch: one page for every folder ../../_pages/<section>/<page>/ (step 11). A catch-all cannot stand here: the twin and the snippet stand under the page.
const route = childRoute({ segments: ['(publicLayer)'], subPath: '', widgets: WIDGETS, metadata: guideMetadata })
type Props = { params: Promise<{ lang: string; slug: string; page: string }> }
const at = async ({ params }: Props) => { const { lang, slug, page } = await params; return { params: Promise.resolve({ lang, slug: [slug, page] }) } }

export const revalidate = 300
export const dynamicParams = true
export function generateStaticParams() {
  return []
}
export const generateMetadata = async (props: Props) => route.generateMetadata(await at(props))
export default async function Page(props: Props) {
  return route.Page(await at(props))
}
