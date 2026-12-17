// A node's title as the lines it is drawn in, shared by the renderer
// (ui/text.ts) and the layout that makes room for it (line-anatomy.ts), so a
// wrapped title is measured as it is drawn.
//
// A node that does not ask to wrap keeps each written line, cut past
// `chars`. A node that does (a sentence, a field, a dated entry) wraps at
// spaces to `chars` a line, up to `lines` in all, the last saying as much of
// the rest as fits; shown whole (selected, or titles being named), it wraps
// without a limit. A cut keeps what tells one title from another
// (util/fit-text.ts): a phrase its whole words, a joined name its head and
// tail (seedlings…meadow), a ( ) or [ ] both of its ends.

import { clip } from "../../../util/fit-text";

export const TITLE_CHARS = 18;

export interface Wrap {
  chars: number;
  lines: number;
}

/** Wrap one written line at spaces to `chars`; a word longer than that is cut unless `whole`. */
function wrapLine(text: string, chars: number, whole: boolean): string[] {
  const out: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/).filter(Boolean)) {
    const next = line ? `${line} ${word}` : word;
    if (next.length <= chars || !line) {
      line = next;
      continue;
    }
    out.push(line);
    line = word;
  }
  if (line) out.push(line);
  return whole ? out : out.map(each => clip(each, chars));
}

export function titleLines(text: string, wrap?: Wrap | null, whole = false): string[] {
  const written = text.split("\n");
  if (!wrap) return written.map(line => (whole ? line : clip(line, TITLE_CHARS)));
  const lines = written.flatMap(line => wrapLine(line, wrap.chars, whole));
  if (whole || lines.length <= wrap.lines) return lines;
  // The last line says as much of what is left as fits, ending after a whole word.
  const kept = lines.slice(0, wrap.lines - 1);
  const rest = lines.slice(wrap.lines - 1).join(" ");
  kept.push(clip(rest, wrap.chars));
  return kept;
}

/** The widest line's length, in characters, of a title drawn this way. */
export const titleChars = (text: string, wrap?: Wrap | null): number =>
  Math.max(0, ...titleLines(text, wrap).map(line => line.length));
