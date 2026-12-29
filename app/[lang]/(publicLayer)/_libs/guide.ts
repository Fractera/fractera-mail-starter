import type { Metadata } from "next"
import { getAppConfig } from "@/config/app-config"
import { branchDir } from "@/lib/page-tree"
import { questions } from "./doc.mjs"
import { figure, loadGuide, PICTURE } from "./guide-load.mjs"
import type { Guide, GuidePage } from "./guide-types"

// THE GUIDE OF THE MAIL AS THIS SITE GIVES IT (step 11): its pages, what a page says of itself to search and to a messenger, and THE SWITCH OF SEARCH. This element stands on many servers with the same
// pages: they are open to search only where the address of the element is the one that `_data/meta.json` names as `canonical`. Anywhere else people read them, and search is told whose they are.
/** Read when a page is drawn: a corrected text needs no build. */
export const guide = (): Guide => loadGuide(branchDir("(publicLayer)"))
export const pageOf = (s: Guide, slug: string): GuidePage | null => s.by.get(slug) ?? null

/** Is this the server whose address the pages name as their own? */
export const isCanonicalHere = (canonical: string | undefined): boolean => !canonical || (getAppConfig().url ?? "").replace(/\/+$/, "") === canonical.replace(/\/+$/, "")

export function guideMetadata(slug: string): Metadata | null {
  const s = guide(), p = pageOf(s, slug)
  if (!p) return null
  const url = s.url(p.path), image = { url: s.url(PICTURE.snippet(p.snippetFrom.snippetName).slice(1)), width: 1200, height: 630, alt: `${s.site}: ${p.snippetFrom.meta.h1}` }, on = isCanonicalHere(s.canonical)
  return { // the name of the site stands behind the title of a chapter alone: a longer title of a page would be cut in the results
    title: { absolute: p.level === 1 ? `${p.meta.title} | ${s.brand}` : p.meta.title }, description: p.meta.description, applicationName: s.brand, authors: [{ name: s.maker.name, url: s.maker.href }], creator: s.maker.name, publisher: s.maker.name,
    robots: on ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } } : { index: false, follow: true },
    alternates: { canonical: url, types: { "text/markdown": s.url(p.path ? `${p.path}/index.md` : "index.md") } },
    openGraph: { type: p.path ? "article" : "website", url, siteName: s.site, title: p.meta.title, description: p.meta.description, images: [image], locale: "en_US" },
    twitter: { card: "summary_large_image", site: s.social.find((x) => x.handle)?.handle, title: p.meta.title, description: p.meta.description, images: [image.url] },
  }
}

/** What a search engine reads as data. */
export function structured(s: Guide, p: GuidePage): object[] {
  const url = s.url(p.path), at = (a: string) => s.url(a.slice(1)), maker = { "@type": "Organization", name: s.maker.name, url: s.maker.href, logo: at(PICTURE.logo), sameAs: s.social.map((x) => x.href) }, home = { "@type": "WebSite", name: s.site, url: s.url(), isPartOf: { "@type": "WebSite", ...s.partOf } }
  const cover = p.coverName ? [{ "@type": "ImageObject", contentUrl: at(PICTURE.cover(p.coverName)), width: 1280, height: 720, caption: p.coverAlt }] : []
  const pictures = p.parts.flatMap((b) => (b.kind === "screens" ? b.names : [])).map((n) => ({ "@type": "ImageObject", contentUrl: at(PICTURE.screen(n)), width: s.screens[n].width, height: s.screens[n].height, name: s.screens[n].label, caption: s.screens[n].answer, description: figure(s.screens[n]) }))
  const out: object[] = p.path
    ? [{ "@type": "TechArticle", headline: p.meta.h1, description: p.meta.description, url, dateModified: p.meta.updated, inLanguage: "en", author: maker, publisher: maker, isPartOf: home, image: [...cover, ...pictures] },
      { "@type": "BreadcrumbList", itemListElement: [{ name: s.name, item: s.url() }, ...p.crumbs.map((c) => ({ name: c.menu, item: s.url(c.path) })), { name: p.menu, item: url }].map((x, i) => ({ "@type": "ListItem", position: i + 1, ...x })) }]
    : [{ ...home, description: s.front.meta.description, inLanguage: "en", publisher: maker, image: cover }, { "@type": "SoftwareApplication", name: s.brand, description: `${s.summary} ${s.own.product}`, url, applicationCategory: "BusinessApplication", operatingSystem: "macOS, Linux, Windows", isAccessibleForFree: true, offers: { "@type": "Offer", price: "0", priceCurrency: "USD" }, publisher: maker, sameAs: [s.starter.href, s.code.href] }]
  const faq = questions(p.parts)
  if (faq.length) out.push({ "@type": "FAQPage", mainEntity: faq.map((x) => ({ "@type": "Question", name: x.q, acceptedAnswer: { "@type": "Answer", text: x.a } })) })
  return out.map((x) => ({ "@context": "https://schema.org", ...x }))
}
