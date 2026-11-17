// What ↑ and ↓ will do in the Spw prompt. The keys walk the thread only at an
// edge, while the prompt still says the held line and the thread has another
// line. Anywhere else they move the caret. A line that wraps steps from its
// very start or its very end, so the caret can still travel inside it.

export type ArrowRead = "lines" | "caret";

export type ArrowState = {
  /** How many lines a step can land on. */
  of: number;
  prompt: string;
  held: string;
  start: number;
  end: number;
  /** The prompt paints onto more rows than it has line breaks. */
  wrapped: boolean;
};

/** Whether this arrow changes the line, or moves the caret. */
export function arrowRead(state: ArrowState & { key: "up" | "down" }): ArrowRead {
  if (state.of < 2) return "caret";
  if (state.start !== state.end) return "caret";
  if (state.prompt.trim() !== state.held.trim()) return "caret";
  const atEdge = state.wrapped
    ? (state.key === "up" ? state.start === 0 : state.end === state.prompt.length)
    : (state.key === "up"
      ? !state.prompt.slice(0, state.start).includes("\n")
      : !state.prompt.slice(state.end).includes("\n"));
  return atEdge ? "lines" : "caret";
}

/** The hint beside the keys. It names the job ↑ and ↓ will do from here. */
export function arrowHint(state: ArrowState): string {
  const tail = "Cmd/Ctrl+Enter run · Esc canvas";
  if (state.of < 2) return tail;
  const up = arrowRead({ ...state, key: "up" });
  const down = arrowRead({ ...state, key: "down" });
  const word = up === "lines" && down === "lines" ? "↑ ↓ lines"
    : up === "lines" ? "↑ lines · ↓ caret"
    : down === "lines" ? "↑ caret · ↓ lines"
    : state.prompt.trim() === state.held.trim() ? "↑ ↓ in the line"
    : "↑ ↓ caret";
  return `${word} · ${tail}`;
}
