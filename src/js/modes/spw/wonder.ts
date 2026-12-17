// Wondering into a mark: ^, . and ? are ways to wonder into metasyntactic or
// reflective expression (creator, 2026-12-17). Tapping one says how the
// parser reads the expression it marks: the operator, which side it is
// written on, what that makes of the name, and the container it holds.
//
// This module reads only, and imports nothing but the reader build, so the
// tests can load it alone. runtime-card.ts shows it, naming the operator
// from operators.ts.
//
// Workbench relation: harmony. inspectForm is the reader's own form query;
// this puts its answer in words and draws nothing new. Release 2026.12.13
// exports it without declaring it, so it is reached through the module.
import * as reader from "../../vendor/spw-reader/reader.min.js";

/** The marks a tap wonders into. */
export const WONDER_MARKS = new Set(["^", ".", "?"]);

interface Binding { sigil?: string; word?: { text?: string; role?: string } }
interface Inspected {
  status?: string;
  form?: { sigil?: string; frames?: { reg?: string; fixity?: string } };
  bindings?: Binding[];
}

const inspect = (reader as unknown as { inspectForm: (source: string) => Inspected }).inspectForm;

/** What the name holds, as the expression writes it: [29] in spwashi[29]?, (dawn){rain} in ?remember(dawn){rain}. */
function heldOf(text: string, mark: string, name: string, postfix: boolean): string {
  const core = postfix ? text.slice(0, text.lastIndexOf(mark)) : text.slice(text.indexOf(mark) + mark.length);
  const rest = name && core.startsWith(name) ? core.slice(name.length).trim() : "";
  // Only containers are held; marks between the name and this one are other marks.
  return /^[{[(<]/.test(rest) ? rest.replace(/[^\]})>]+$/, "") : "";
}

/**
 * How the parser reads `expression` around its `mark`, in a line: `? after
 * spwashi[29]: wonder, read as probe. spwashi is the subject it observes,
 * holding [29].` Empty when the reader does not read the expression as that
 * mark's form (an ambiguous line, or a mark it reads as something else).
 */
export function wonderAt(expression: string, mark: string, operatorName = ""): string {
  const text = expression.trim();
  if (!text || !mark) return "";
  let inspected: Inspected;
  try {
    inspected = inspect(text);
  } catch {
    return "";
  }
  const form = inspected.form;
  if (inspected.status !== "read" || !form) return "";
  if (form.sigil !== mark) {
    // A mark nearer the name than another (! in ~!x, ~ in x~!, ? in ?x^) is
    // read once the outer mark, on whichever side it is written, is set aside.
    const outer = form.sigil ?? "";
    const inner = !outer ? ""
      : form.frames?.fixity === "postfix" && text.endsWith(outer) ? text.slice(0, -outer.length)
      : text.startsWith(outer) ? text.slice(outer.length)
      : "";
    return inner && inner !== text ? wonderAt(inner, mark, operatorName) : "";
  }
  const own = inspected.bindings?.find(each => each.sigil === mark && each.word?.text);
  const name = own?.word?.text ?? "";
  // The side is where the line writes the mark; the role is the parser's.
  const at = name ? text.indexOf(name) : -1;
  const postfix = at >= 0 ? text.indexOf(mark) > at : form.frames?.fixity === "postfix";
  const subject = own?.word?.role === "subject";
  const reg = form.frames?.reg ?? "";
  const head = `${mark} ${postfix ? "after" : "before"} ${name || "its expression"}: ${operatorName || "a mark"}${reg ? `, read as ${reg}` : ""}.`;
  const role = !name ? "" : subject ? ` ${name} is the subject it observes` : ` ${name} is the label it acts on`;
  const held = heldOf(text, mark, name, postfix);
  const tail = role ? `${role}${held ? `, holding ${held}` : ""}.` : held ? ` It holds ${held}.` : "";
  return head + tail;
}
