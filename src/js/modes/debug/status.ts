export type DebugFace = "happened" | "kept";

/** The face a debug button names. Anything else is the run. */
export function debugFaceOf(raw: string | undefined): DebugFace {
  return raw === "kept" ? "kept" : "happened";
}

/** Which face is showing. */
export function debugStatus(face: DebugFace): string {
  return `$debug[${face}]`;
}

/** The last run, and how many issues it carried. */
export function runHeading(issues: number): string {
  if (!issues) return "$run";
  return `$run[${issues} ${issues === 1 ? "issue" : "issues"}]`;
}
