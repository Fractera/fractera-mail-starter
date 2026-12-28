import { guide, pageOf } from "../../../_libs/guide"
import { twin } from "../../../_libs/guide-texts.mjs"

/** The whole Markdown twin of a page of the guide; `lib/aio/surfaces.ts` gives it as it is. */
export const markdown = (_lang: string, slug = "") => { const s = guide(), p = pageOf(s, slug); return p ? twin(s, p) : "" }
