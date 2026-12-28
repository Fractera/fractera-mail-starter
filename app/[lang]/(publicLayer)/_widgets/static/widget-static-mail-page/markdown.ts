import { mailDocument } from "./words"

/** The machine copy is the document itself; without it there is nothing to copy. */
export const markdown = () => mailDocument() ?? ""
