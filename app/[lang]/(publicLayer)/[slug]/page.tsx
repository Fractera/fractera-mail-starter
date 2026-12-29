import type { Metadata } from 'next'
import { childRoute } from '@/lib/branch-page'
import { guide, guideMetadata, isCanonicalHere } from '../_libs/guide'
import { WIDGETS } from '../_widgets'

// Ребёнок публичной ветки: одна страница на все папки ../_pages/<slug>/. Рисуется при первом заходе, 5 минут готовый.
const route = childRoute({ segments: ['(publicLayer)'], subPath: '', widgets: WIDGETS, metadata: guideMetadata, closed: () => !isCanonicalHere(guide().canonical) })

export const revalidate = 300
export const dynamicParams = true
export const generateStaticParams = route.generateStaticParams
/** The legal pages are the template's; the name of the site is ours on them too. */
export async function generateMetadata(props: Parameters<typeof route.generateMetadata>[0]): Promise<Metadata> {
  const m = await route.generateMetadata(props)
  return m.openGraph ? { ...m, openGraph: { ...m.openGraph, siteName: guide().site } } : m
}
export default route.Page
