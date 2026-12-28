import Link from "next/link"
import { hasDocument } from "../widget-static-mail-page/words"

/** The working document of the node: a link that is there only where its words are, in the data folder. */
export function WorkingDocument() {
  return hasDocument() ? <Link href="/working-document">Working document</Link> : null
}
