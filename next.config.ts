import path from "node:path"
import type { NextConfig } from "next"

// The node starts this site with the standalone server: it reads PORT and HOSTNAME
// from the environment, which is exactly how the node assigns a port. `next start`
// refuses to run with `output: standalone`, so the passport names the server file.
//
// The ROOT IS THIS FOLDER, named explicitly. Inside a node the site lives in
// WEB4-ITEMS/core/root, and Next, seeing the node's lockfile above, took the node for
// the project root and tried to compile the node's own proxy.ts.
const root = path.resolve(__dirname)

// Step 11: with one language the addresses are plain (`/connect-gmail`). An address with another language, from the time there were two, leads to the plain one; the Markdown twin has the plain address too
// (the language is put here, inside the server: see `languageRouter` of proxy.ts).
const languages = (process.env.NEXT_PUBLIC_SUPPORTED_LANGUAGES ?? "").split(",").map((x) => x.trim()).filter(Boolean)
const only = languages.length === 1 ? languages[0] : null
const notOnly = `(?!${only}(?:/|$))`

const nextConfig: NextConfig = {
  output: "standalone",
  // 280-9: the node builds this site into a NEIGHBOUR folder (.next-a / .next-b) while the running
  // build keeps serving — no downtime. Unset, it is the usual .next.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  outputFileTracingRoot: root,
  // 314-2: данные страниц (JSON дерева) едут в standalone-сборку — запасной источник, когда `ELEMENT_DIR` не задан.
  outputFileTracingIncludes: {
    '/**': ['./app/**/_data/**/*.json', './app/**/_data/*.md', './app/**/_pages/**/*.json', './app/**/_pages/**/*.md'],
    // 458-3: шрифт сниппетов читается с диска (lib/snippet/render.mjs), сборщик сам его не находит.
    '/[lang]/**': ['./node_modules/@fontsource/inter/files/inter-*-normal.woff'],
  },
  turbopack: { root },
  serverExternalPackages: ["better-sqlite3", "imapflow", "nodemailer"],

  // Old addresses live in other people's bookmarks: they answer with a permanent
  // redirect, not a 404.
  async redirects() {
    return [
      // the trial on 200 emails became the groups found in them (28 December 2026)
      ...["", "/index.md"].map((x) => ({ source: `/connect-gmail/trial-run${x}`, destination: `/connect-gmail/sort-200-emails${x}`, permanent: true })),
      { source: "/:lang/architecture", destination: "/:lang/m2m", permanent: true },
      { source: "/:lang/architecture/index.md", destination: "/:lang/m2m/index.md", permanent: true },
      // The architect pages live in the node's core (280), on its own address. The installer
      // writes that address into ARCHITECT_URL; without it the link has nowhere to go and
      // no rule is made, so the page answers 404 instead of pointing at a wrong host.
      ...(process.env.ARCHITECT_URL
        ? [{ source: "/:lang/architect/:path*", destination: process.env.ARCHITECT_URL.replace(/\/+$/, "") + "/:lang/architect/:path*", permanent: false }]
        : []),
      ...(only ? [{ source: `/:lang(${notOnly}[a-z]{2})`, destination: "/", permanent: false }, { source: `/:lang(${notOnly}[a-z]{2})/:path+`, destination: "/:path+", permanent: false }] : []),
    ]
  },
  async rewrites() {
    return only
      ? [
          { source: "/", destination: `/${only}` },
          // a page; an address with a dot is a file, but for the Markdown twin of a page
          { source: `/:path((?!${only}(?:/|$)|api(?:/|$)|_next/)[^.]+)`, destination: `/${only}/:path` },
          { source: "/index.md", destination: `/${only}/index.md` },
          { source: `/:path((?!${only}/)[^.]+)/index.md`, destination: `/${only}/:path/index.md` },
        ]
      : []
  },

  // The build moment is computed once, here: `/api/health` reports when the site
  // was BUILT, not when the process started.
  env: {
    NEXT_PUBLIC_BUILT_AT: new Date().toISOString(),
  },
}

export default nextConfig
