/** How far a node reaches.
 *  `painted` is the circle. `collision` is the body other nodes must clear.
 *  The stage holds the larger of the two, so a halo is not left outside the frame
 *  and a circle is not clipped because its body was drawn tighter.
 *  A label's readable width is not either of these. A figure measures that
 *  when it places nodes (arrange.ts).
 */
export function stageExtent(node: { r?: number; collisionRadius?: number | null }): number {
  const painted = typeof node.r === "number" && Number.isFinite(node.r) && node.r > 0 ? node.r : 5;
  const body = node.collisionRadius;
  if (typeof body !== "number" || !Number.isFinite(body) || body <= 0) return painted;
  return Math.max(painted, body);
}
