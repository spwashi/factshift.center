import { selectionKit } from "./selection.js";

import { readLine } from "../../vendor/spw-reader/reader.min.js";

const kit = selectionKit();

// Keep the range in the original file. The thread trims and joins lines,
// and may represent several identical expressions with a single row.
export function questFocus(source, token, expressions) {
  const range = kit.decode(source, token);
  if (!range) return null;
  const { start, end } = range;
  const before = source.slice(0, start);
  const left = before.lastIndexOf("\n") + 1;
  const right = source.indexOf("\n", start);
  const raw = source.slice(left, right < 0 ? source.length : right);
  const line = raw.trim();
  const offset = left + raw.length - raw.trimStart().length;
  const inRow = start >= offset && end <= offset + line.length && expressions.includes(line);
  return { ...range, source, token, line: inRow ? line : "", number: before.split("\n").length };
}

export function editFocus(line, field, reader) {
  if (!field || field.value !== line) return "";
  const { selectionStart: start, selectionEnd: end, selectionDirection } = field;
  if (!(end > start)) return "";
  const reading = readLine(line);
  const parts = { word: reading?.word, ...reading?.slots };
  const role = Object.keys(parts).find(key => {
    const part = parts[key];
    return part && ((part.start === start && part.end === end) || (part.innerStart === start && part.innerEnd === end));
  });
  const token = kit.encode(line, start, end, selectionDirection, role, reader);
  return token ? "&focus=" + token : "";
}
