// Inline this factory with the file editor. The checksum detects stale text,
// not authorship. Offsets count UTF-16 units in the textarea's LF text.
export function selectionKit() {
  function digest(source) {
    let h = 2166136261;
    for (let i = 0; i < source.length; i++) h = Math.imul(h ^ source.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
  }
  function valid(source, a, b) {
    const split = (i) => /[\uD800-\uDBFF]/.test(source[i - 1]) && /[\uDC00-\uDFFF]/.test(source[i]);
    return Number.isInteger(a) && Number.isInteger(b) && a >= 0 && a < b && b <= source.length && !split(a) && !split(b);
  }
  function encode(source, start, end, direction, role, reader) {
    if (!valid(source, start, end)) return "";
    const name = /^[a-z][a-z0-9.-]{0,39}$/.test(role || "") ? role : "selection";
    const revision = /^[a-zA-Z0-9.-]{1,64}$/.test(reader || "") ? reader : "local";
    return ["v1", start, end, direction === "backward" ? "b" : "f", digest(source), name, revision].join(":");
  }
  function decode(source, token) {
    const m = /^v1:(\d{1,9}):(\d{1,9}):([bf]):([0-9a-f]{1,8}):([a-z][a-z0-9.-]{0,39}):([a-zA-Z0-9.-]{1,64})$/.exec(token || "");
    if (!m || !valid(source, +m[1], +m[2]) || digest(source) !== m[4]) return null;
    return { start: +m[1], end: +m[2], direction: m[3] === "b" ? "backward" : "forward", role: m[5], reader: m[6] };
  }
  return { encode, decode };
}
