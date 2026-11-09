// A node's title as the lines it is drawn in, shared by the renderer
// (ui/text.ts) and the layout that makes room for it (line-anatomy.ts), so a
// wrapped title is measured as it is drawn.
//
// A node that does not ask to wrap keeps each written line, cut with an
// ellipsis past `chars`. A node that does (a sentence, a field, a dated
// entry) wraps at spaces to `chars` a line, up to `lines` in all, the last cut
// with an ellipsis; shown whole (selected, or titles being named), it wraps
// without a limit.

export const TITLE_CHARS = 18;

export interface Wrap {
  chars: number;
  lines: number;
}

const cut = (line: string, chars: number): string => (line.length <= chars ? line : `${line.slice(0, chars - 1)}…`);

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
  return whole ? out : out.map(each => cut(each, chars));
}

export function titleLines(text: string, wrap?: Wrap | null, whole = false): string[] {
  const written = text.split("\n");
  if (!wrap) return written.map(line => (whole ? line : cut(line, TITLE_CHARS)));
  const lines = written.flatMap(line => wrapLine(line, wrap.chars, whole));
  if (whole || lines.length <= wrap.lines) return lines;
  const kept = lines.slice(0, wrap.lines);
  const last = kept[kept.length - 1];
  kept[kept.length - 1] = last.length < wrap.chars ? `${last}…` : `${last.slice(0, wrap.chars - 1)}…`;
  return kept;
}

/** The widest line's length, in characters, of a title drawn this way. */
export const titleChars = (text: string, wrap?: Wrap | null): number =>
  Math.max(0, ...titleLines(text, wrap).map(line => line.length));
