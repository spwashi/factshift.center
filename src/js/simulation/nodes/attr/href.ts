import type { FactshiftSimulationNode } from "../../../../ts/types/global";

const SAFE_DATA_IMAGE_RE = /^data:image\/(?:png|jpe?g|webp|gif|avif|svg\+xml);/i;
const SAFE_RELATIVE_RE = /^(?:\/(?!\/)|\.{1,2}\/)/;

/** True when an image href is a safe local source (data:image/*, blob:, or relative path). */
export function isSafeLocalImageHref(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const trimmed = value.trim();
  if (!trimmed) return false;
  return (
    SAFE_DATA_IMAGE_RE.test(trimmed) ||
    trimmed.startsWith("blob:") ||
    SAFE_RELATIVE_RE.test(trimmed)
  );
}

/** Return the node's local image href when present and safe to render. */
export function getNodeImageHref(
  node: FactshiftSimulationNode,
): string | undefined {
  const href = node?.image?.href;
  return isSafeLocalImageHref(href) ? href.trim() : undefined;
}
