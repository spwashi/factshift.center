// A cast names one slot and what it becomes: [body]{from ~> to}. * is the whole slot.
import { editLine, joinParts, partsOf, readLineSlots, separatorOf } from "../spw/line-slots";
import type { SlotKey } from "../../vendor/spw-reader/reader.min.js";

export type Cast = {
  slot: SlotKey;
  from: string;
  to: string;
};

const CAST = /^~?\s*(?:map\s*)?\[\s*(word|mode|body|scene|concept)\s*\]\s*\{([\s\S]*)\}\s*$/;

export function parseCast(source: string): Cast | null {
  const match = source.trim().match(CAST);
  if (!match) return null;
  const slot = match[1] as SlotKey;
  const pieces = match[2].split("~>");
  if (pieces.length > 2) return null;
  if (pieces.length === 1) return { slot, from: "*", to: pieces[0].trim() };
  const from = pieces[0].trim() || "*";
  return { slot, from, to: pieces[1].trim() };
}

/** The line with that one slot rewritten, or null when the cast does not land. */
export function castLine(line: string, cast: Cast): string | null {
  const source = line.trim();
  if (!source) return null;
  const slots = readLineSlots(source);
  if (slots.rest) return null;
  const value = slots[cast.slot] ?? "";
  const nextValue = replaceSlot(cast.slot, value, cast.from, cast.to);
  if (nextValue === null || nextValue === value) return null;
  const next = editLine(source, [], (_target, edited) => {
    edited[cast.slot] = nextValue;
  });
  return next !== source ? next : null;
}

function replaceSlot(slot: SlotKey, value: string, from: string, to: string): string | null {
  if (!from || from === "*") return to;
  if (!value) return null;
  if (slot === "body") {
    const parts = partsOf(value);
    if (parts.length) {
      let hit = false;
      const next = parts.map(part => {
        if (part === from || part.toLowerCase().startsWith(from.toLowerCase())) {
          hit = true;
          return to;
        }
        return part;
      });
      if (hit) return joinParts(next.filter(part => part !== ""), separatorOf(value) || ".");
    }
  }
  if (value === from) return to;
  const at = value.toLowerCase().indexOf(from.toLowerCase());
  if (at < 0) return null;
  return value.slice(0, at) + to + value.slice(at + from.length);
}
