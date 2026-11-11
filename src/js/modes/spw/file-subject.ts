// Which statement of a file the canvas arrives on, and why. A file's rows are
// not equal: spw.quest's persona loops bind a list of what is ahead before
// they bind the loops, and its calibration writes the two readings before the
// line that says how one became the other. Arriving on the first row with
// structure held the bystander (.spw/caches/reasoned-physics-2026-11.spw).
//
// In order: a line that names what the file is about (&ch2{…}); a binding the
// file's own frame names (gradient in #>gradient_space); a line whose body
// names other statements of the file (%confidence{before ~> after}); then the
// first with structure of its own. The reason is said as the file lands.
import { formOf, isBlockForm } from "./line-forms";

export interface Arrival {
  line: string;
  /** Why this statement, in a few words a reader can check against the file. */
  why: string;
}

/** Rows that say where a file sits and not what it says: its frame, its tags, the files it points to. */
export function isPlacing(expression: string): boolean {
  const form = formOf(expression);
  return form.kind === "header" || form.kind === "tags" || (form.kind === "binding" && formOf(form.value).kind === "reference");
}

const quotedName = (expression: string): string => /^\^"([^"]+)"/.exec(expression)?.[1] ?? "";

/** The name a row answers to: a binding's, or a block's quoted one. */
function nameOf(expression: string): string {
  const form = formOf(expression);
  return form.kind === "binding" ? form.name : quotedName(expression);
}

const bodyOf = (expression: string): string => /\{([^]*)\}/.exec(expression)?.[1] ?? "";

export function frameOf(expressions: string[]): string {
  for (const expression of expressions) {
    const form = formOf(expression);
    if (form.kind === "header") return form.name;
  }
  return "";
}

export function arrivalOf(expressions: string[]): Arrival {
  const content = expressions.filter(expression => !isPlacing(expression));
  const frame = frameOf(expressions);
  const subject = content.find(expression => expression.startsWith("&") && isBlockForm(expression));
  if (subject) return { line: subject, why: "it says what the file is about" };
  const words = frame.split(/[_-]/).filter(word => word.length > 2);
  const named = content.find(expression => {
    const form = formOf(expression);
    return form.kind === "binding" && words.includes(form.name) && isBlockForm(expression);
  });
  if (named) return { line: named, why: `the file is named for it, #>${frame}` };
  const names = new Set(content.map(nameOf).filter(Boolean));
  const joining = content.find(expression => {
    // Every part a bare name, so a sentence that happens to use two of the words does not count.
    const parts = bodyOf(expression).split(/,|;|~>/).map(part => part.trim());
    const said = new Set(parts.filter(part => names.has(part)));
    return parts.every(part => /^[\w.-]+$/.test(part)) && said.size >= 2 && !names.has(nameOf(expression));
  });
  if (joining) return { line: joining, why: "it joins the file's other statements" };
  const first = content.find(isBlockForm);
  if (first) return { line: first, why: "the first with parts of its own" };
  return { line: content[0] ?? expressions[0] ?? "", why: "the first statement" };
}
