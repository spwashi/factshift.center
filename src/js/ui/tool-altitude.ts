/** Where the node tool is acting. The mode is the open tool; the altitude is what its gestures address. */
export type ToolAltitude = "empty" | "field" | "frame" | "selection";

export function nodeToolPlace(input: { nodes: number; selected: number; frame: string }): { kind: ToolAltitude; expr: string } {
  if (input.nodes === 0) return { kind: "empty", expr: ".node{}" };
  const where = frameTerm(input.frame);
  const held = input.selected > 0 ? heldMarks(input.selected) : "(selection=)";
  const kind: ToolAltitude = input.selected > 0 ? "selection" : where ? "frame" : "field";
  const body = where ? `${where} ${held}` : held;
  const expr = body.startsWith("(") || body.startsWith("@") ? `.node${body}` : `.node ${body}`;
  return { kind, expr };
}

function heldMarks(count: number): string {
  if (count > 4) return `@{# × ${count}}`;
  return `@{${Array.from({ length: count }, () => "#").join(",")}}`;
}

function frameTerm(title: string): string {
  const head = title.split(" · ")[0]?.trim() ?? "";
  if (!head) return "";
  return head.startsWith("#>") ? head : `#>${head}`;
}
